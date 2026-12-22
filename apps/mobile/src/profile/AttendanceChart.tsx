import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import type { AttendanceMonth } from './attendance-chart-query';

const BAR_AREA = 96;

/** Son 6 ayın katılımı: ay başına katılınan / toplam etkinlik oranı. Etkinliği olmayan ay boş çubukla ve "–" ile görünür. */
export default function AttendanceChart({ months }: { months: readonly AttendanceMonth[] }) {
  const summary = months
    .map((month) => `${month.label} ${month.percent === null ? 'etkinlik yok' : `yüzde ${month.percent}`}`)
    .join(', ');
  return (
    <View style={styles.card} accessible accessibilityLabel={`Son 6 ayın katılımı: ${summary}`}>
      <Text style={styles.title}>Son 6 ayın katılımı</Text>
      <View style={styles.bars}>
        {months.map((month) => (
          <View key={month.key} style={styles.column}>
            <Text style={styles.value}>{month.percent === null ? '–' : `%${month.percent}`}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { height: Math.max(month.percent ?? 0, month.percent === null ? 0 : 4) * (BAR_AREA / 100) }]} />
            </View>
            <Text style={styles.label}>{month.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 18, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
  title: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  bars: { flexDirection: 'row', gap: 8 },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  value: { fontFamily: FONT.bold, fontSize: 12, lineHeight: 16, color: RENK.pasifIkon },
  track: { width: '70%', height: BAR_AREA, justifyContent: 'flex-end', borderRadius: 8, backgroundColor: RENK.bgMuted, overflow: 'hidden' },
  fill: { width: '100%', borderRadius: 8, backgroundColor: RENK.turuncuKoyu },
  label: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
});
