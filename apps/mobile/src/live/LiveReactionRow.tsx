import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import type { ReactionState } from '../reactions/reaction-state';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { LIVE_REACTIONS, liveReactionsOf, toggleLiveReaction } from './live-reactions';
import type { LivePost } from './live-store';

/**
 * Anlık Akış kartının altındaki tepki satırı. Dört hızlı emoji tek satırda; kişinin tepkisi vurgulu,
 * bırakılmış tepkiler sayısıyla. Dokununca ekler, başka emojide değiştirir, aynı emojide geri alır.
 */
export default function LiveReactionRow({ post }: { post: LivePost }) {
  const [state, setState] = useState<ReactionState>(() => liveReactionsOf(post));


  const countOf = new Map(state.counts.map((item) => [item.emoji, item.count]));

  async function onTap(emoji: string) {
    try {
      const next = await toggleLiveReaction(post, emoji);
      setState(next);
      AccessibilityInfo.announceForAccessibility(next.mine ? `${next.mine} tepkisi bırakıldı` : 'Tepki geri alındı');
    } catch (error) {
      console.warn('[live-reactions] kaydedilemedi', error);
      AccessibilityInfo.announceForAccessibility('Tepkin kaydedilemedi, tekrar dener misin?');
    }
  }

  return (
    <View style={styles.row} accessibilityLabel="Tepkiler">
      {LIVE_REACTIONS.map((emoji) => {
        const mine = state.mine === emoji;
        const count = countOf.get(emoji) ?? 0;
        return (
          <Pressable
            key={emoji}
            testID={`live-reaction-${emoji}`}
            onPress={() => void onTap(emoji)}
            accessibilityRole="button"
            accessibilityLabel={`${emoji} tepkisi${count > 0 ? `, ${count}` : ''}`}
            accessibilityState={{ selected: mine }}
            style={({ pressed }) => [styles.chip, mine && styles.chipMine, pressed && styles.pressed]}
          >
            <Text style={styles.emoji}>{emoji}</Text>
            {count > 0 ? <Text style={[styles.count, mine && styles.countMine]}>{count}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    minHeight: 40,
    minWidth: 52,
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
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 18, lineHeight: 28, includeFontPadding: false },
  count: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 16, color: RENK.ikincil },
  countMine: { color: RENK.baglanti },
});
