import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { draftFirstLine, draftLeftLabel } from '../records/block-editor/draft-data';
import { clearDraft, loadDraft, onDraftChange } from '../records/block-editor/draft-store';
import EntryKindBadge from '../records/EntryKindBadge';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassSheet from '../ui/glass/GlassSheet';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { showToast } from '../ui/toast';
import { useSectionData } from './today-refresh';
import TodaySection from './TodaySection';

/**
 * Bugün · "Son kaldığın nokta" (R · T-06, revizyon R-07): yeni kayıttan kaydetmeden çıkılınca bırakılan taslak.
 * Türü, ilk satırı ve ne zaman bırakıldığı görünür; "Devam et" editörü kaldığı yerden açar, "Sil" taslağı kaldırır.
 * Taslak yoksa bölüm yer kaplamaz. Taslak yalnız bu telefonda durur (draft-store). `userId` null: kayıt bırakamayan
 * (pasif) kişi, kart çıkmaz.
 */
export default function DraftSection({ userId }: { userId: string | null }) {
  // "Ne zaman bırakıldı" taslak okunduğu an hesaplanır (render sırasında saat okunmaz).
  const load = useCallback(
    async () => ({ draft: userId === null ? null : await loadDraft(userId), userId, readAt: Date.now() }),
    [userId],
  );
  const { data, failed, reload } = useSectionData(load);
  // Silme onayı alttan açılan çekmecede (Ahmet, 23 Aralık: sistem penceresi yerine).
  const [confirming, setConfirming] = useState(false);
  // Hesap değişince önceki kişinin taslağı bir an bile görünmez.
  const draft = data && data.userId === userId ? data.draft : null;
  const now = data?.readAt ?? 0;
  useEffect(() => onDraftChange(reload), [reload]);
  // Ekrana ya da uygulamaya dönülünce "Az önce bıraktın" eskimesin.
  useReloadOnFocus(reload);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  if (!draft || userId === null) return <TodaySection testID="today-draft" hidden={!failed} failed={failed} onRetry={reload} title="Son kaldığın nokta" />;

  const firstLine = draftFirstLine(draft);
  const imageCount = draft.blocks.filter((block) => block.type === 'image').length;

  const discard = () => setConfirming(true);
  const confirmDiscard = () => {
    setConfirming(false);
    clearDraft(userId).catch((error: unknown) => {
      console.error('Taslak silinemedi', error);
      showToast('Taslak silinemedi. Tekrar dener misin?');
    });
  };

  return (
    <TodaySection testID="today-draft" title="Son kaldığın nokta">
      <GlassView variant="clear" radius={24} style={styles.card}>
        <View style={styles.top}>
          {draft.kind ? <EntryKindBadge kind={draft.kind} /> : <Text style={styles.noKind}>Tür seçilmedi</Text>}
          <Text style={styles.when}>{draftLeftLabel(draft.savedAt, now)}</Text>
        </View>
        <Text style={[styles.line, !firstLine && styles.lineMuted]} numberOfLines={2}>
          {firstLine ?? 'Yalnız görsel eklemiştin.'}
        </Text>
        {imageCount > 0 ? (
          <View style={styles.meta}>
            <Icon name="image" color={RENK.ikincil} size={14} />
            <Text style={styles.metaText}>{imageCount} görsel</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Pressable
            testID="today-draft-continue"
            onPress={() => router.push({ pathname: '/create-record', params: { draft: '1' } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.continue, pressed && styles.pressed]}
          >
            <Icon name="pencil" color="#FFFFFF" size={16} />
            <Text style={styles.continueText}>Devam et</Text>
          </Pressable>
          <Pressable testID="today-draft-discard" onPress={discard} accessibilityRole="button" hitSlop={8} style={styles.discard}>
            <Text style={styles.discardText}>Sil</Text>
          </Pressable>
        </View>
      </GlassView>
      <GlassSheet
        visible={confirming}
        title="Taslağı sil"
        description="Yazdıkların geri gelmez."
        confirmLabel="Sil"
        onConfirm={confirmDiscard}
        onCancel={() => setConfirming(false)}
      />
    </TodaySection>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  noKind: { fontFamily: FONT.semibold, fontSize: 13, color: RENK.ikincil },
  when: { fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  line: { fontFamily: FONT.medium, fontSize: 16, lineHeight: 22, color: RENK.metin },
  lineMuted: { color: RENK.ikincil },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontFamily: FONT.medium, fontSize: 13, color: RENK.ikincil },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 },
  continue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: RENK.turuncuKoyu,
  },
  pressed: { opacity: 0.85 },
  continueText: { fontFamily: FONT.semibold, fontSize: 15, color: '#FFFFFF' },
  discard: { height: 44, justifyContent: 'center' },
  discardText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.hata },
});
