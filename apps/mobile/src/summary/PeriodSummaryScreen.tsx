import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import RecordCard from '../records/RecordCard';
import { kindLabel } from '../records/record-labels';
import type { RecordSummary } from '../records/record-types';
import { useRecordImages } from '../records/use-record-images';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import GlassButton from '../ui/glass/GlassButton';
import GlassMenu, { type GlassMenuOption } from '../ui/glass/GlassMenu';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';
import { buildPeriods, dayCounterSentence, type Period } from './period-options';
import { fetchPeriodSummary, fetchStartedSprints, todayIstanbul } from './period-summary-query';
import { featuredBadge, splitFeatured } from '../featured/featured';
import { fetchFeatured } from '../featured/featured-api';

/**
 * 03 · GNL-9.1-T2 · KAZANIM ÖZETİ (tasarım: GNL-9/10-T0, Şamil). Profil'den açılır.
 * Üstte dönem seçici (varsayılan bu sprint; geçmiş sprintler ve programın tamamı), altında dönem adı, kayıt sayısı ve
 * "Program günlerinin X / Y'sinde kayıt bıraktın"; sonra tür grupları (başlıkta sayı) ve kayıt kartları.
 * Karta dokununca kayıt detayı açılır. Dönemde kayıt yoksa bilgi mesajı ve sağ üstte "Günlük" düğmesi.
 * 05 · GNL-9.2-T2: dönemin öne çıkan kayıtları özet kartı ile tür gruplarının arasında "Öne çıkanlar" bölümünde;
 * gruplarda tekrar edilmez (kaldırınca normal gruba döner). Öne çıkanlar okunamazsa bölüm gösterilmez, özet açılır.
 * "Paylaş" düğmesi 06 · GNL-9.3-T1'de eklenecek.
 */
export default function PeriodSummaryScreen() {
  const [today] = useState(todayIstanbul);
  const sprints = useAsyncData(useCallback(() => fetchStartedSprints(today), [today]));
  const periods = useMemo(() => (sprints.data ? buildPeriods(sprints.data, today) : null), [sprints.data, today]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const period = periods ? (periods.find((item) => item.key === selectedKey) ?? periods[0]) : null;

  const load = useCallback(async () => {
    if (!period) return null;
    const [summaryData, featuredIds] = await Promise.all([
      fetchPeriodSummary(period, today),
      fetchFeatured()
        .then(({ rows }) => new Set(rows.filter((row) => !row.removed).map((row) => row.entryId)))
        .catch((error: unknown) => {
          console.error('Kazanım özeti: öne çıkanlar okunamadı', error);
          return new Set<string>();
        }),
    ]);
    return { key: period.key, summary: summaryData, featuredIds };
  }, [period, today]);
  const summary = useAsyncData(load);
  useReloadOnFocus(summary.reload);
  const current = summary.data && period && summary.data.key === period.key ? summary.data.summary : null;
  const featuredIds = summary.data?.featuredIds;
  const sections = useMemo(
    () => (current ? splitFeatured(current.groups, featuredIds ?? new Set<string>()) : null),
    [current, featuredIds],
  );
  const empty = current !== null && current.entryCount === 0;

  const allRecords = useMemo(() => current?.groups.flatMap((group) => group.records) ?? [], [current]);
  const images = useRecordImages(allRecords.map((record) => record.id));

  const options: GlassMenuOption<string>[] = (periods ?? []).map((item) => ({ value: item.key, label: item.label }));
  const openRecord = (record: RecordSummary) => router.push({ pathname: '/my-records/[id]', params: { id: record.id } });

  return (
    <StackScene>
      <ScreenTopBar
        title="Kazanım özeti"
        right={
          empty ? (
            <GlassButton
              testID="summary-open-gunluk"
              label="Günlük"
              height={44}
              accessibilityLabel="Günlük'e git"
              icon={<Icon name="calendar" color={RENK.turuncuUstu} size={18} />}
              onPress={() => router.navigate('/')}
            />
          ) : undefined
        }
      />
      {sprints.data === null && sprints.failed ? (
        <StatusMessage
          testID="summary-error"
          title="Kazanım özetin yüklenemedi"
          body="Bağlantını kontrol edip tekrar dene."
          actionLabel="Tekrar dene"
          onAction={sprints.reload}
        />
      ) : period === null ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Kazanım özeti yükleniyor" style={styles.loading} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={summary.refreshing} onRefresh={summary.refresh} tintColor={RENK.metin} colors={[RENK.metin]} />
          }
        >
          <GlassMenu
            testID="summary-period"
            menuTestID="summary-period-menu"
            variant="field"
            options={options}
            value={period.key}
            onChange={setSelectedKey}
            dotColor={RENK.turuncuKoyu}
            accessibilityLabel={`Dönem: ${period.label}`}
          />

          {current === null && !summary.loading && summary.failed ? (
            <StatusMessage
              testID="summary-error"
              title="Kazanım özetin yüklenemedi"
              body="Bağlantını kontrol edip tekrar dene."
              actionLabel="Tekrar dene"
              onAction={summary.reload}
            />
          ) : current === null ? (
            <ActivityIndicator color={RENK.metin} accessibilityLabel="Kazanım özeti yükleniyor" style={styles.loading} />
          ) : empty ? (
            <View testID="summary-empty" style={[styles.card, styles.emptyCard]}>
              <View style={styles.emptyTitleRow}>
                <Icon name="flag" color={RENK.pasifIkon} size={20} />
                <Text style={styles.emptyTitle}>{period.emptyTitle}</Text>
              </View>
              <Text style={styles.emptyBody}>Kayıt bıraktıkça burada türlere göre ve öne çıkardıklarınla görünecek.</Text>
            </View>
          ) : (
            <>
              <SummaryCard period={period} entryCount={current.entryCount} entryDays={current.entryDays} programDays={current.programDays} />
              {sections && sections.featured.length > 0 ? (
                <View style={styles.group} testID="summary-featured">
                  <View style={styles.groupHeader} accessible accessibilityRole="header" accessibilityLabel={`Öne çıkanlar, ${sections.featured.length} kayıt`}>
                    <Icon name="star" color={RENK.gunlukVurgu} size={18} />
                    <Text style={styles.groupTitle}>Öne çıkanlar</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countText}>{featuredBadge(sections.featured.length, period.key.startsWith('sprint:'))}</Text>
                    </View>
                  </View>
                  {sections.featured.map((record) => (
                    <RecordCard key={record.id} record={record} images={images.get(record.id)} onPress={openRecord} showDate featured />
                  ))}
                </View>
              ) : null}
              {(sections?.groups ?? current.groups).map((group) => (
                <View key={group.kind} style={styles.group} testID={`summary-group-${group.kind}`}>
                  <View style={styles.groupHeader} accessible accessibilityRole="header" accessibilityLabel={`${kindLabel(group.kind)}, ${group.count} kayıt`}>
                    <Text style={styles.groupTitle}>{kindLabel(group.kind)}</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countText}>{group.count}</Text>
                    </View>
                  </View>
                  {group.records.map((record) => (
                    <RecordCard key={record.id} record={record} images={images.get(record.id)} onPress={openRecord} showDate />
                  ))}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </StackScene>
  );
}

/** Dönem adı, kayıt sayısı, X / Y cümlesi ve ilerleme çubuğu. Sayaç okunamazsa cümle ve çubuk gösterilmez. */
function SummaryCard({
  period,
  entryCount,
  entryDays,
  programDays,
}: {
  period: Period;
  entryCount: number;
  entryDays: number | null;
  programDays: number | null;
}) {
  const hasCounter = entryDays !== null && programDays !== null && programDays > 0;
  const ratio = hasCounter ? Math.min(1, entryDays / programDays) : 0;
  return (
    <View testID="summary-card" style={[styles.card, styles.summaryCard]}>
      <Text style={styles.periodTitle}>{period.title}</Text>
      <View style={styles.countRow} accessible accessibilityLabel={`${entryCount} kayıt`}>
        <Text style={styles.bigCount}>{entryCount}</Text>
        <Text style={styles.countUnit}>kayıt</Text>
      </View>
      {hasCounter ? (
        <>
          <Text testID="summary-day-counter" style={styles.counterText}>
            {dayCounterSentence(entryDays, programDays)}
          </Text>
          <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%` }]} />
          </View>
        </>
      ) : null}
    </View>
  );
}

// Ölçüler tasarımdan (GNL-9/10-T0): 16 px kenar, kartlar köşe 18; özet kartı sıcak zeminli, büyük sayı 40 px.
const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 14 },
  loading: { marginTop: 32 },
  card: { borderRadius: 18, padding: 18, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
  summaryCard: { backgroundColor: '#FFF8EC', gap: 6 },
  periodTitle: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.pasifIkon },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bigCount: { fontFamily: FONT.bold, fontSize: 40, lineHeight: 48, color: RENK.metin },
  countUnit: { fontFamily: FONT.medium, fontSize: 17, lineHeight: 22, color: RENK.pasifIkon },
  counterText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
  track: { height: 8, borderRadius: 4, backgroundColor: RENK.cizgi, overflow: 'hidden', marginTop: 6 },
  fill: { height: 8, borderRadius: 4, backgroundColor: RENK.turuncuKoyu },
  group: { gap: 10, marginTop: 6 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  countBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.pasifIkon,
  },
  countText: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
  emptyCard: { backgroundColor: '#FFF8EC', gap: 8 },
  emptyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emptyTitle: { flex: 1, fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  emptyBody: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
});
