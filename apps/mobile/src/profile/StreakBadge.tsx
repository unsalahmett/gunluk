import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import type { Streak } from './streak-query';

/**
 * Sol üstteki seri rozeti (Snapchat'teki gibi): ateş ve kesintisiz kayıtlı gün sayısı. Bugün henüz kayıt yoksa ateş
 * soluk görünür: kayıt bırakılırsa seri sürer.
 */
export default function StreakBadge({ streak }: { streak: Streak | null }) {
  const days = streak?.days ?? 0;
  const lit = days > 0 && streak?.recordedToday === true;
  const label =
    days === 0
      ? 'Seri yok. Bugün kayıt bırakırsan başlar.'
      : `${days} gün üst üste kayıt${lit ? '' : '. Bugün kayıt bırakırsan seri sürer.'}`;
  return (
    <GlassView variant="clear" radius={22} style={styles.pill}>
      <View style={styles.row} accessible accessibilityLabel={label}>
        <Flame lit={lit} />
        <Text style={styles.count}>{days}</Text>
      </View>
    </GlassView>
  );
}

/** Ateş ikonu (seri). Lider tablosunda da kullanılır. */
export function Flame({ lit, size = 22 }: { lit: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={lit ? undefined : styles.dim}>
      <Path
        d="M12.6 2.2c.4 2.6-.6 4.3-1.9 5.8-1.4 1.6-3.3 3.2-3.3 6.3a4.6 4.6 0 0 0 9.2.2c0-1.6-.6-2.8-1.4-3.9.1 1.3-.4 2.4-1.4 2.9.4-2.9-.8-5.1-2.2-6.6 1.4-.4 1.9-2.4 1-4.7Z"
        fill={lit ? '#FF7A1A' : '#F2A15E'}
      />
      <Path d="M12 21.8c-3.3 0-6.2-2.6-6.2-6.4 0-2.9 1.6-4.8 3-6.3-.2 2.6.9 4 2 4.6-.5-2.4.5-4.3 2-5.6.1 2.4 1.7 3.6 2.9 5 .8 1 1.5 2.2 1.5 3.9 0 3-2.4 4.8-5.2 4.8Z" fill={lit ? '#FFB23F' : '#F7C38A'} />
      <Path d="M12.1 21.6c-1.6 0-2.8-1.2-2.8-2.9 0-1.6 1-2.6 2.2-3.6.1 1.3.8 2 1.6 2.4.6.4 1.1 1 1.1 1.8 0 1.4-.9 2.3-2.1 2.3Z" fill="#FFE27A" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  pill: { height: 44, paddingLeft: 10, paddingRight: 14, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { fontFamily: FONT.bold, fontSize: 17, color: RENK.metin },
  dim: { opacity: 0.55 },
});
