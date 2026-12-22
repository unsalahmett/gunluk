import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { squadIdentity } from '../feed/squad-identity';
import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import RecordCard from '../records/RecordCard';
import { kindLabel } from '../records/record-labels';
import { kindGroupOf, PICKABLE_KINDS, type PickableKind, type RecordSummary } from '../records/record-types';
import { useRecordImages } from '../records/use-record-images';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import GlassButton from '../ui/glass/GlassButton';
import { fetchProfile } from '../profile/profile-query';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';
import { ALL_PERIOD_KEY, buildPeriods } from './period-options';
import { fetchPeriodSummary, fetchStartedSprints, todayIstanbul } from './period-summary-query';
import { featuredBadge } from '../featured/featured';
import { fetchFeatured } from '../featured/featured-api';
import SharePreview from '../share/SharePreview';
import { buildShareCard } from '../share/share-card';

// Kişinin squad'ı okunamazsa uygulamanın turuncusu (Profil ile aynı).
const FALLBACK_SQUAD = { color: RENK.turuncuKoyu, soft: RENK.yumusak };

/**
 * 03 · GNL-9.1-T2 · KAZANIM ÖZETİ (revize 20 Aralık, tasarım: #189). Profil'deki "Kazanım özeti" kartından açılır ve her
 * zaman programın tamamını gösterir: dönem seçici ve sayı kartı yok. Üstte tür filtresi (Tümü + üç tür; eski Anı ve
 * Öğrenme kayıtları kendi grubunda süzülür), altında kayıt kartları tarih sırasıyla; karta dokununca detay açılır.
 * Kayıt yoksa bilgi metni ve sağ üstte "Günlük" düğmesi. Rozet ya da puan yok.
 * 05 · GNL-9.2-T2: öne çıkan kayıtlar listenin üstünde "Öne çıkanlar" bölümünde; öne çıkanlar okunamazsa bölüm gösterilmez.
 * 06 · GNL-9.3-T1: kayıt varken sağ üstte "Paylaş"; paylaşım önizlemesi tür filtresinden bağımsız, programın tamamını gösterir.
 */
export default function PeriodSummaryScreen() {
  const [today] = useState(todayIstanbul);
  const sprints = useAsyncData(useCallback(() => fetchStartedSprints(today), [today]));
  const periods = useMemo(() => (sprints.data ? buildPeriods(sprints.data, today) : null), [sprints.data, today]);
  // Dönem seçimi yok: özet her zaman programın tamamını gösterir.
  const period = periods ? (periods.find((item) => item.key === ALL_PERIOD_KEY) ?? periods[0]) : null;
  const [kindFilter, setKindFilter] = useState<PickableKind | null>(null);
  const profile = useAsyncData(fetchProfile);
  const squad = squadIdentity(profile.data?.squadName ?? null) ?? FALLBACK_SQUAD;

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
  const empty = current !== null && current.entryCount === 0;

  const allRecords = useMemo(() => current?.groups.flatMap((group) => group.records) ?? [], [current]);
  // Seçili türün kayıtları, tarihe göre (en yeni üstte; aynı günde sonra yazılan üstte). Öne çıkanlar ayrı bölümde, listede tekrar edilmez.
  const sections = useMemo(() => {
    const visible = allRecords
      .filter((record) => kindFilter === null || kindGroupOf(record.kind) === kindFilter)
      .sort((a, b) => b.recordDate.localeCompare(a.recordDate) || b.createdAt.localeCompare(a.createdAt));
    const ids = featuredIds ?? new Set<string>();
    return { featured: visible.filter((record) => ids.has(record.id)), rest: visible.filter((record) => !ids.has(record.id)) };
  }, [allRecords, kindFilter, featuredIds]);
  const images = useRecordImages(allRecords.map((record) => record.id));

  // Paylaşım görseli: tür filtresinden bağımsız, dönemin bütün sayıları ve öne çıkanları (en yeni üstte).
  const [shareOpen, setShareOpen] = useState(false);
  const shareData = useMemo(() => {
    if (!current || !period || current.entryCount === 0) return null;
    const ids = featuredIds ?? new Set<string>();
    const featured = allRecords
      .filter((record) => ids.has(record.id))
      .sort((a, b) => b.recordDate.localeCompare(a.recordDate) || b.createdAt.localeCompare(a.createdAt));
    return buildShareCard({
      periodTitle: period.title,
      entryCount: current.entryCount,
      entryDays: current.entryDays,
      programDays: current.programDays,
      featuredBodies: featured.map((record) => record.body),
      groups: current.groups,
    });
  }, [allRecords, current, featuredIds, period]);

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
          ) : shareData !== null ? (
            <GlassButton
              testID="summary-share"
              label="Paylaş"
              height={44}
              accessibilityLabel="Kazanım özetini paylaş"
              icon={<Icon name="share" color={RENK.turuncuUstu} size={18} />}
              onPress={() => setShareOpen(true)}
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
          {/* Tür filtresi: kayıt editöründeki tür çipleriyle aynı dil. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Kayıt türü"
            testID="summary-kind-filter"
          >
            {[null, ...PICKABLE_KINDS].map((kind) => {
              const active = kind === kindFilter;
              const label = kind === null ? 'Tümü' : kindLabel(kind);
              return (
                <Pressable
                  key={kind ?? 'all'}
                  testID={`summary-kind-${kind ?? 'all'}`}
                  onPress={() => setKindFilter(kind)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={label}
                  style={[styles.chip, active && { backgroundColor: squad.soft, borderColor: squad.color }]}
                >
                  <Text style={[styles.chipText, active && { color: RENK.metin, fontFamily: FONT.bold }]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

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
              {sections.featured.length > 0 ? (
                <View style={styles.group} testID="summary-featured">
                  <View style={styles.groupHeader} accessible accessibilityRole="header" accessibilityLabel={`Öne çıkanlar, ${sections.featured.length} kayıt`}>
                    <Icon name="star" color={RENK.gunlukVurgu} size={18} />
                    <Text style={styles.groupTitle}>Öne çıkanlar</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countText}>{featuredBadge(sections.featured.length, false)}</Text>
                    </View>
                  </View>
                  {sections.featured.map((record) => (
                    <RecordCard key={record.id} record={record} images={images.get(record.id)} onPress={openRecord} showDate featured />
                  ))}
                </View>
              ) : null}
              {sections.featured.length + sections.rest.length === 0 ? (
                <Text style={styles.filterEmpty}>Bu türde henüz kaydın yok.</Text>
              ) : sections.rest.length > 0 ? (
                <View style={styles.group} testID="summary-records">
                  {sections.rest.map((record) => (
                    <RecordCard key={record.id} record={record} images={images.get(record.id)} onPress={openRecord} showDate />
                  ))}
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      )}
      <SharePreview visible={shareOpen} data={shareData} onClose={() => setShareOpen(false)} />
    </StackScene>
  );
}

// Ölçüler tasarımdan (GNL-9/10-T0): 16 px kenar, kartlar köşe 18; özet kartı sıcak zeminli, büyük sayı 40 px.
const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 14 },
  loading: { marginTop: 32 },
  card: { borderRadius: 18, padding: 18, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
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
  filterEmpty: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.ikincil, textAlign: 'center', marginTop: 16 },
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
