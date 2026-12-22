import { router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { fetchDayTaskCounts, type DayTaskCounts } from './day-tasks-query';
import { fetchTodayStatus, type TodayStatus } from './status-query';
import { useSectionData } from './today-refresh';
import TodaySection from './TodaySection';

/**
 * Bugün · durum (R · T-04, revizyon R-09): görev kartı (R · T-04b) ve sprint ilerlemesi yan yana. Seri kartı tasarım
 * sistemi kararıyla kalktı (20 Aralık); seri Profil'de görünür. İki kart ayrı yüklenir; biri okunamazsa diğeri görünür.
 */
export default function StatusSection() {
  const loadStatus = useCallback(() => fetchTodayStatus(), []);
  const status = useSectionData(loadStatus);
  const loadCounts = useCallback(() => fetchDayTaskCounts(), []);
  const counts = useSectionData(loadCounts);
  const { reload: reloadStatus } = status;
  const { reload: reloadCounts } = counts;
  const reload = useCallback(() => {
    reloadStatus();
    reloadCounts();
  }, [reloadStatus, reloadCounts]);
  // Görev listesinden dönünce kart yeni sayıyı gösterir.
  useReloadOnFocus(reload);

  const nothing = !status.data && !counts.data;
  return (
    <TodaySection
      testID="today-status"
      title="Durum"
      loading={nothing && (status.loading || counts.loading)}
      failed={nothing && status.failed && counts.failed}
      onRetry={reload}
    >
      {nothing ? null : (
        <View style={styles.row}>
          <TasksCard counts={counts.data} failed={counts.failed && !counts.data} />
          {status.data ? <SprintCard sprint={status.data.sprint} /> : null}
        </View>
      )}
    </TodaySection>
  );
}

/** "Bugünkü görevler X / Y": dokununca günün görev listesi açılır. Görev yoksa sade bir davet. */
function TasksCard({ counts, failed }: { counts: DayTaskCounts | null; failed: boolean }) {
  const empty = counts !== null && counts.total === 0;
  const label = failed
    ? 'Bugünkü görevler okunamadı, listeyi aç'
    : counts === null
      ? 'Bugünkü görevler'
      : empty
        ? 'Bugünkü görevler: henüz görev yok, görev ekle'
        : `Bugünkü görevler: ${counts.completed} / ${counts.total} tamamlandı`;
  return (
    <Pressable
      testID="today-tasks-card"
      onPress={() => router.push('/day-tasks')}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
    >
      <GlassView variant="clear" radius={22} style={styles.card}>
        <View style={styles.head}>
          <Icon name="check" color={RENK.turuncuKoyu} size={18} />
          <Text style={styles.label} numberOfLines={1}>
            Bugünkü görevler
          </Text>
        </View>
        {failed ? (
          <Text style={styles.note}>Şu an okunamadı; listeyi açıp tekrar dene.</Text>
        ) : counts === null ? null : empty ? (
          <Text style={styles.note} testID="today-tasks-empty">
            Bugün için görev ekleyebilirsin.
          </Text>
        ) : (
          <>
            <View style={styles.valueRow}>
              <Text style={styles.value} testID="today-tasks-progress">
                {counts.completed}
                <Text style={styles.unit}> / {counts.total}</Text>
              </Text>
              <Icon name="chevron-right" color={RENK.ikincil} size={18} />
            </View>
            <View
              style={styles.track}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <View style={[styles.fill, { width: `${Math.min(100, (counts.completed / counts.total) * 100)}%` }]} />
            </View>
          </>
        )}
      </GlassView>
    </Pressable>
  );
}

function SprintCard({ sprint }: { sprint: TodayStatus['sprint'] }) {
  return (
    <GlassView variant="clear" radius={22} style={[styles.card, styles.sprintCard]}>
      <View style={styles.head}>
        <Icon name="flag" color={RENK.turuncuKoyu} size={18} />
        <Text style={styles.label} numberOfLines={1}>
          {sprint?.name ?? 'Sprint'}
        </Text>
      </View>
      {sprint ? (
        <>
          <Text style={styles.value} testID="today-sprint-progress">
            {sprint.day}
            <Text style={styles.unit}> / {sprint.total} gün</Text>
          </Text>
          <View
            style={styles.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: sprint.total, now: sprint.day }}
          >
            <View style={[styles.fill, { width: `${Math.min(100, (sprint.day / sprint.total) * 100)}%` }]} />
          </View>
        </>
      ) : (
        <Text style={styles.note}>Şu an bir sprint yok; biraz soluklan.</Text>
      )}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  pressable: { flex: 1 },
  pressed: { opacity: 0.85 },
  card: { flex: 1, padding: 14, gap: 6 },
  sprintCard: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flex: 1, fontFamily: FONT.semibold, fontSize: 13, color: RENK.ikincil },
  valueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, color: RENK.metin, letterSpacing: -0.5 },
  unit: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.ikincil, letterSpacing: 0 },
  note: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  track: { height: 8, borderRadius: 4, backgroundColor: RENK.yumusak, overflow: 'hidden', marginTop: 6 },
  fill: { height: 8, borderRadius: 4, backgroundColor: RENK.turuncuKoyu },
});
