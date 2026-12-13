import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { CARD_SHADOW } from './card-shadow';

/** İlk yüklemede kayıt kartının iskeleti: avatar dairesi, iki satır, bir blok (docs/tasarim/design-rules.md §7). */
export default function SkeletonCard() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar} />
        <View style={styles.lines}>
          <View style={[styles.line, { width: '45%' }]} />
          <View style={[styles.line, { width: '30%' }]} />
        </View>
      </View>
      <View style={styles.block} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: RENK.bgMuted },
  lines: { flex: 1, gap: 6 },
  line: { height: 10, borderRadius: 5, backgroundColor: RENK.bgMuted },
  block: { height: 44, borderRadius: 10, backgroundColor: RENK.bgMuted },
});
