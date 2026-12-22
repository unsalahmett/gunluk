import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { fetchTodayStatus } from './status-query';
import { useSectionData } from './today-refresh';
import TodaySection from './TodaySection';

/**
 * Bugün · durum (R · T-04, revizyon R-09): sprint ilerlemesi. Seri kartı tasarım sistemi kararıyla kalktı (20 Aralık); seri
 * Profil'de görünür. Görev kartı ("Bugünkü görevler X / Y") R · T-04b ile bu satıra eklenir.
 */
export default function StatusSection() {
  const load = useCallback(() => fetchTodayStatus(), []);
  const { data, failed, loading, reload } = useSectionData(load);
  useReloadOnFocus(reload);

  return (
    <TodaySection testID="today-status" title="Durum" loading={loading && !data} failed={failed && !data} onRetry={reload}>
      {data ? (
        <View style={styles.row}>
          <GlassView variant="clear" radius={22} style={styles.card}>
            <View style={styles.head}>
              <Icon name="flag" color={RENK.turuncuKoyu} size={18} />
              <Text style={styles.label} numberOfLines={1}>
                {data.sprint?.name ?? 'Sprint'}
              </Text>
            </View>
            {data.sprint ? (
              <>
                <Text style={styles.value} testID="today-sprint-progress">
                  {data.sprint.day}
                  <Text style={styles.unit}> / {data.sprint.total} gün</Text>
                </Text>
                <View
                  style={styles.track}
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: data.sprint.total, now: data.sprint.day }}
                >
                  <View style={[styles.fill, { width: `${Math.min(100, (data.sprint.day / data.sprint.total) * 100)}%` }]} />
                </View>
              </>
            ) : (
              <Text style={styles.note}>Şu an bir sprint yok; biraz soluklan.</Text>
            )}
          </GlassView>
        </View>
      ) : null}
    </TodaySection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  card: { flex: 1, padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flexShrink: 1, fontFamily: FONT.semibold, fontSize: 13, color: RENK.ikincil },
  value: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, color: RENK.metin, letterSpacing: -0.5 },
  unit: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.ikincil, letterSpacing: 0 },
  note: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  track: { height: 8, borderRadius: 4, backgroundColor: RENK.yumusak, overflow: 'hidden', marginTop: 6 },
  fill: { height: 8, borderRadius: 4, backgroundColor: RENK.turuncuKoyu },
});
