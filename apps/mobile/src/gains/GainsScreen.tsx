import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { formatDayHeading } from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { istanbulDateOf, istanbulTimeOf } from '../lib/istanbul-time';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { KIND_STYLES } from '../records/EntryKindBadge';
import { kindLabel } from '../records/record-labels';
import { kindGroupOf } from '../records/record-types';
import { ALL_PERIOD_KEY, buildPeriods, type Period } from '../summary/period-options';
import { fetchStartedSprints, todayIstanbul } from '../summary/period-summary-query';
import { FONT } from '../theme/fonts';
import { fetchAllGains, type SavedGain } from './gains-query';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';

// Squad rengi (Profil'in yeni düzeni gelince oradan okunur); şimdilik uygulamanın vurgu rengi.
const squad = { color: RENK.turuncuKoyu, soft: RENK.yumusak };

/** Sprintler okunamazsa yalnız "Tümü" kalır; kazanımlar yine görünür. */
const ONLY_ALL: Period = {
  key: ALL_PERIOD_KEY,
  name: 'Programın tamamı',
  label: 'Programın tamamı',
  title: 'Programın tamamı',
  emptyTitle: '',
  from: null,
  to: null,
};

/**
 * KAZANIMLAR (R · T-09): kişinin bütün kazanımları, en yeniden eskiye ve gün gün. Üstte dönem çipleri: Tümü
 * (varsayılan), bu sprint ve geçmiş sprintler. Kaynağı olan kayıt biliniyorsa satıra dokununca kayıt açılır.
 * En altta dönem sonu "Kişisel Gelişim ve Kazanım Özeti"ne geçiş. Puan, rozet ya da sıralama yok (PDF notu).
 * Kazanımlar kayıtların kazanım alanından okunur (gunluk.entries.gain).
 */
export default function GainsScreen() {
  const [today] = useState(todayIstanbul);
  const sprints = useAsyncData(useCallback(() => fetchStartedSprints(today), [today]));
  // Kazanım özetinin tersine "Tümü" önde ve varsayılan: sayfa kişinin bütün kazanımlarıyla açılır, sprintler süzgeçtir.
  const periods = useMemo(() => {
    if (!sprints.data) return sprints.failed ? [ONLY_ALL] : null;
    const built = buildPeriods(sprints.data, today);
    return [...built.filter((item) => item.key === ALL_PERIOD_KEY), ...built.filter((item) => item.key !== ALL_PERIOD_KEY)];
  }, [sprints.data, sprints.failed, today]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const period = periods ? (periods.find((item) => item.key === selectedKey) ?? periods[0]) : null;

  const gains = useAsyncData(fetchAllGains);
  const reloadGains = gains.reload;
  useReloadOnFocus(reloadGains);

  const days = useMemo(() => {
    if (!gains.data || !period) return null;
    const inPeriod = gains.data.filter((gain) => {
      const day = istanbulDateOf(gain.createdAt);
      return (period.from === null || day >= period.from) && (period.to === null || day <= period.to);
    });
    const groups: { day: string; items: SavedGain[] }[] = [];
    for (const gain of inPeriod) {
      const day = istanbulDateOf(gain.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(gain);
      else groups.push({ day, items: [gain] });
    }
    return groups;
  }, [gains.data, period]);
  const count = days?.reduce((sum, group) => sum + group.items.length, 0) ?? 0;

  return (
    <StackScene>
      <View style={styles.topBar}>
        <GlassButton
          testID="top-bar-back"
          variant="clear"
          height={44}
          accessibilityLabel="Geri"
          onPress={() => router.back()}
          icon={<Icon name="chevron-left" color={RENK.metin} size={20} />}
          style={styles.round}
        />
        <View style={styles.titleBlock} accessible accessibilityRole="header">
          <Text style={styles.title}>Kazanımlar</Text>
          {period ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {period.title}
            </Text>
          ) : null}
        </View>
        <View style={styles.round} />
      </View>

      {period === null || periods === null || days === null ? (
        gains.failed ? (
          <StatusMessage
            testID="gains-error"
            title="Kazanımların şu an gelmedi"
            body="Birazdan bir daha dener misin?"
            actionLabel="Tekrar dene"
            onAction={reloadGains}
          />
        ) : (
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Kazanımlar yükleniyor" style={styles.loading} />
        )
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={gains.refreshing} onRefresh={gains.refresh} tintColor={RENK.metin} colors={[RENK.metin]} />}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Dönem"
            testID="gains-period"
          >
            {periods.map((item) => {
              const active = item.key === period.key;
              const label = item.key === ALL_PERIOD_KEY ? 'Tümü' : item.label === 'Bu sprint' ? 'Bu sprint' : item.name;
              return (
                <Pressable
                  key={item.key}
                  testID={`gains-period-${item.key}`}
                  onPress={() => setSelectedKey(item.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={item.label}
                  style={[styles.chip, active && { backgroundColor: squad.soft, borderColor: squad.color }]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {days.length === 0 ? (
            <GlassView variant="flat" radius={28} style={styles.emptyCard}>
              <View style={[styles.emptyIcon, { backgroundColor: KIND_STYLES.experience.background }]}>
                <Icon name="star" color={KIND_STYLES.experience.color} size={24} bold />
              </View>
              <Text style={styles.emptyTitle}>{period.key === ALL_PERIOD_KEY ? 'Kazanımların burada birikecek' : 'Bu dönemde kazanım yok'}</Text>
              <Text style={styles.emptyBody}>Kaydına “Bu kayıttan ne kazandın?” satırını ekledikçe burada toplanır.</Text>
            </GlassView>
          ) : (
            <>
              <Text style={styles.count}>{`${count} kazanım`}</Text>
              {days.map((group) => (
                <View key={group.day} style={styles.dayGroup}>
                  <Text style={styles.dayTitle} accessibilityRole="header">
                    {group.day === today ? 'Bugün' : formatDayHeading(group.day)}
                  </Text>
                  <GlassView variant="flat" radius={22} style={styles.card}>
                    {group.items.map((gain, index) => (
                      <GainRow key={gain.id} gain={gain} last={index === group.items.length - 1} />
                    ))}
                  </GlassView>
                </View>
              ))}
            </>
          )}

          {/* Dönem sonu özeti: Kazanım özeti ekranı (dönem seçici ve sayaç). */}
          <Pressable
            testID="gains-open-summary"
            onPress={() => router.push('/period-summary')}
            accessibilityRole="button"
            accessibilityLabel="Kişisel Gelişim ve Kazanım Özeti"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <GlassView variant="flat" radius={22} style={styles.summaryLink}>
              <View style={[styles.summaryIcon, { backgroundColor: squad.soft }]}>
                <Icon name="journal" color={squad.color} size={20} />
              </View>
              <View style={styles.summaryText}>
                <Text style={styles.summaryTitle}>Kişisel Gelişim ve Kazanım Özeti</Text>
                <Text style={styles.summaryBody} numberOfLines={2}>
                  Dönemin kayıtları, türleri ve program günü sayacı
                </Text>
              </View>
              <Icon name="chevron-right" color={RENK.ikincil} size={18} />
            </GlassView>
          </Pressable>
        </ScrollView>
      )}
    </StackScene>
  );
}

function GainRow({ gain, last }: { gain: SavedGain; last: boolean }) {
  const tone = KIND_STYLES[gain.kind ? kindGroupOf(gain.kind) : 'experience'];
  const recordId = gain.recordId ?? null;
  const meta = [gain.kind ? kindLabel(gain.kind) : null, istanbulTimeOf(gain.createdAt)].filter(Boolean).join(' · ');
  return (
    <Pressable
      testID={`gain-${gain.id}`}
      onPress={recordId ? () => router.push({ pathname: '/my-records/[id]', params: { id: recordId } }) : undefined}
      disabled={!recordId}
      accessibilityRole={recordId ? 'button' : undefined}
      accessibilityHint={recordId ? 'Kazanımın yazıldığı kaydı açar' : undefined}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && styles.pressed]}
    >
      <View style={[styles.rowIcon, { backgroundColor: tone.background }]}>
        <Icon name="star" color={tone.color} size={15} bold />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.gainText}>{gain.text}</Text>
        <Text style={styles.gainMeta}>{meta}</Text>
      </View>
      {recordId ? <Icon name="chevron-right" color={RENK.ikincil} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  round: { width: 44 },
  titleBlock: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  loading: { marginTop: 32 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 16 },
  chipScroll: { marginHorizontal: -16, flexGrow: 0 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(33,33,33,0.08)',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  chipText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18, color: RENK.ikincil },
  chipTextActive: { color: RENK.metin, fontFamily: FONT.bold },
  count: { fontFamily: FONT.semibold, fontSize: 13, color: RENK.ikincil, marginBottom: -6 },
  dayGroup: { gap: 8 },
  dayTitle: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  card: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(33,33,33,0.12)' },
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  gainText: { fontFamily: FONT.medium, fontSize: 15, lineHeight: 21, color: RENK.metin },
  gainMeta: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  pressed: { opacity: 0.7 },
  emptyCard: { alignItems: 'center', gap: 8, paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin, textAlign: 'center' },
  emptyBody: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil, textAlign: 'center' },
  summaryLink: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  summaryIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, minWidth: 0, gap: 2 },
  summaryTitle: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  summaryBody: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
});
