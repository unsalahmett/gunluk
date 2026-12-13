import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useMembership } from '../oturum/membership';
import { FONT } from '../theme/fonts';
import { QUICK_REACTIONS, sortedCounts, totalReactions, type ReactionState } from './reaction-state';
import ReactorsSheet from './ReactorsSheet';
import { useEntryReactions } from './use-entry-reactions';
import Text from '../ui/AppText';

type ReactionBarProps = {
  entryId: string;
  /** Oturumdaki kişi; kendi tepkisi vurgulanır. */
  viewerId: string;
  /** Akıştan ya da detay sorgusundan gelen tepkiler. */
  initial: ReactionState;
  /** Detayda true: "N kişi tepki bıraktı" görünür, dokununca tepki bırakanlar listesi açılır (GNL-5.4-T1). */
  showReactors?: boolean;
};

/**
 * 07 · GNL-5.3-T2 · Kart ve detaydaki tepki çubuğu.
 * Hızlı emojiler her zaman görünür, bırakılmışsa sayısıyla; hızlı listede olmayan bırakılmış emojiler sayısıyla
 * arkalarından gelir (AC3: her emoji sayısıyla gruplu). Kişinin kendi tepkisi vurgulanır.
 * Dokununca ekler, başka emojide değiştirir, aynı emojide geri alır (AC2); sayılar hemen değişir, kayıt
 * başarısız olursa geri alınır ve mesaj çıkar (AC6).
 * "+" emoji klavyesini açar; seçilen herhangi bir emoji tepki olur (08 · GNL-5.3-T3).
 * Detayda tepki sayısına dokununca tepki bırakanlar listelenir (10 · GNL-5.4-T1).
 * 11 · GNL-5.1-T5 (AC5): pasif katılımcı mevcut tepkileri görür ama tepki bırakamaz; emojiler pasif görünür. Asıl
 * engel veritabanındadır (entry_reactions yazma politikaları).
 */
export default function ReactionBar({ entryId, viewerId, initial, showReactors = false }: ReactionBarProps) {
  const { state, error, toggle } = useEntryReactions(entryId, viewerId, initial);
  // Durum okunurken çubuk açık kalır (etkin kişide titreme olmasın); okunamazsa kişi etkin sayılır.
  const readOnly = useMembership() === 'passive';
  const [reactorsOpen, setReactorsOpen] = useState(false);
  const total = totalReactions(state);

  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const countOf = new Map(state.counts.map((item) => [item.emoji, item.count]));
  const quick: readonly string[] = QUICK_REACTIONS;
  const others = sortedCounts(state).filter((item) => !quick.includes(item.emoji));
  const chips = [
    ...QUICK_REACTIONS.map((emoji) => ({ emoji, count: countOf.get(emoji) ?? 0 })),
    ...others,
  ];

  return (
    <View style={styles.wrapper}>
      <View style={styles.row} accessibilityLabel="Tepkiler">
        {chips.map(({ emoji, count }) => {
          const mine = state.mine === emoji;
          return (
            <Pressable
              key={emoji}
              testID={`reaction-${emoji}`}
              onPress={() => toggle(emoji)}
              disabled={readOnly}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityState={{ selected: mine, disabled: readOnly }}
              accessibilityLabel={`${emoji} tepkisi, ${count} kişi`}
              accessibilityHint={readOnly ? 'Aktif bir programda olmadığın için tepki bırakamazsın' : mine ? 'Tepkini geri alır' : 'Bu tepkiyi bırakır'}
              style={({ pressed }) => [styles.chip, mine && styles.chipMine, readOnly && styles.chipReadOnly, pressed && styles.pressed]}
            >
              <Text style={styles.emoji}>{emoji}</Text>
              {count > 0 ? <Text style={[styles.count, mine && styles.countMine]}>{count}</Text> : null}
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text testID="reaction-error" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {showReactors && total > 0 ? (
        <Pressable
          testID="reactions-who"
          onPress={() => setReactorsOpen(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityHint="Tepki bırakanları listeler"
          style={({ pressed }) => [styles.who, pressed && styles.pressed]}
        >
          <Text style={styles.whoText}>{total} kişi tepki bıraktı</Text>
        </Pressable>
      ) : null}
      {showReactors ? (
        <ReactorsSheet
          entryId={entryId}
          viewerId={viewerId}
          visible={reactorsOpen}
          onClose={() => setReactorsOpen(false)}
        />
      ) : null}
    </View>
  );
}

// Yazı tipi: kalınlık fontWeight değil aile adıyla (DESIGN.md §4, theme/fonts.ts). Emoji sistem yazı tipinde kalır.
// Dokunma alanı: 36 yükseklik + 4 hitSlop her yönde = 44 (dokunma tabanı).
const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    minWidth: 48,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: RENK.kenar,
    backgroundColor: RENK.yuzey,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  chipMine: { backgroundColor: RENK.yumusak, borderColor: RENK.vurgu },
  // Pasif kişi: emojiler soluk, dokunulamaz; bırakılmış tepkiler ve sayıları okunur kalır.
  chipReadOnly: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  // Emoji sistem yazı tipinde çizilir; satır yüksekliği dar olunca üstü kesilir. Geniş satır + dikey ortalama.
  emoji: { fontSize: 18, lineHeight: 28, textAlignVertical: 'center', includeFontPadding: false },
  count: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 16, color: RENK.ikincil },
  countMine: { color: RENK.baglanti },
  who: { alignSelf: 'flex-start', minHeight: 28, justifyContent: 'center' },
  whoText: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.baglanti },
  error: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
});
