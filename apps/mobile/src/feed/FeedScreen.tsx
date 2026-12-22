import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useMembership } from '../oturum/membership';
import { formatLongDate } from '../records/record-date';
import { KIND_LABELS } from '../records/record-labels';
import { PICKABLE_KINDS, type RecordKind } from '../records/record-types';
import { useToday } from '../records/use-today';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassSearchBar from '../ui/glass/GlassSearchBar';
import GlassView from '../ui/glass/GlassView';
import { useBottomBarSpace } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import ScreenHeader from '../ui/ScreenHeader';
import SkeletonCard from '../ui/SkeletonCard';
import StatusMessage from '../ui/StatusMessage';
import TabScene from '../ui/TabScene';
import FeedCard from './FeedCard';
import { fetchFeed, MIN_SEARCH_LENGTH, type FeedCursor, type FeedEntry, type FeedPage } from './feed-query';

type KindFilter = RecordKind | 'all';

const NO_PAGE: FeedPage = { entries: [], nextCursor: null };

/** Yazma bittikten sonra aramanın gönderilmesi için beklenen süre (08 · GNL-4.3-T2, AC2). */
const SEARCH_DELAY_MS = 400;

/** Menüdeki "Tümü" sorguda süzgeç yok demektir. */
function kindParam(kind: KindFilter): RecordKind | null {
  return kind === 'all' ? null : kind;
}

// 02 · GNL-5.1-T2 (revize, 20 Aralık): filtre çubuğu Tümü + üç kayıt türü, tek seçim. Her tür, eski Anı ve Öğrenme
// kayıtlarını da süzer (kindsInGroup).
const KIND_CHIPS: readonly { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  ...PICKABLE_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] })),
];

const EMPTY_MESSAGE = { title: 'Henüz kayıt yok', body: "İlk kaydı Günlük'ten sen ekleyebilirsin." };

/**
 * TOPLULUK: programdaki kayıtlar yeniden eskiye listelenir. Süzgeç ve arama yokken Anlık Akış paylaşımları da aynı
 * sırada görünür (R · T-12); silinen paylaşım sekmeye dönünce yenilemeyle kalkar. Tür süzgeci (Tümü + üç tür, tek seçim)
 * ve arama sorguyu sunucuda daraltır; ikisi birlikte çalışır (02 · GNL-5.1-T2 revize 20 Aralık, 34 · GNL-1.11-T1,
 * 08 · GNL-4.3-T2). Herkes / Ekibim seçimi kalktı. Tasarımdaki "Gün N", görsel küçük resimleri ve yorum sayısı için
 * bu ekranda veri yok; eklenmedi.
 */
export default function FeedScreen() {
  const today = useToday();
  const bottomSpace = useBottomBarSpace();
  // 11 · GNL-5.1-T5: pasif katılımcı akışı görmez. Üyelik okunurken ya da pasifken sorgu atılmaz (başkasının kaydı
  // ne çekilir ne bir an görünür); asıl koruma veritabanındaki okuma kuralıdır.
  const membership = useMembership();
  const [kind, setKind] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');
  // 08 · GNL-4.3-T2: arama sunucuda yapılır. Yazma bitince (SEARCH_DELAY_MS) ve en az 2 karakterle istek gider;
  // her harfte ayrı istek gitmez. Tek harfte ya da alan temizlenince tüm liste hemen geri gelir (AC2, AC6).
  const [search, setSearch] = useState('');
  useEffect(() => {
    const term = query.trim();
    const next = term.length >= MIN_SEARCH_LENGTH ? term : '';
    const timer = setTimeout(() => setSearch(next), next === '' ? 0 : SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Sonuç hangi aramanın ve türün olduğunu da taşır; süzgeç değişince eski liste yenisi gelene dek gösterilmez.
  const load = useCallback(
    async () => ({
      search,
      kind,
      page: membership === 'active' ? await fetchFeed(null, search, kindParam(kind)) : NO_PAGE,
      at: new Date().toISOString(),
    }),
    [search, kind, membership],
  );
  const { data, failed, loading, refreshing, reload, refresh } = useAsyncData(load);
  useReloadOnFocus(reload);

  // İlk sayfadan sonra gelen 20'şerli sayfalar. İlk sayfa (data) her yenilenişte yeni nesne olur; `base` eşleşmeyince
  // eski ek sayfalar atılır, yani yenileme ve süzgeç değişimi listeyi baştan kurar.
  const [more, setMore] = useState<{
    base: unknown;
    entries: FeedEntry[];
    cursor: FeedCursor | null;
    loading: boolean;
    failed: boolean;
  } | null>(null);
  const extra = more && more.base === data ? more : null;
  const nextCursor = extra ? extra.cursor : (data?.page.nextCursor ?? null);
  const loadingMore = extra?.loading ?? false;

  const loadMore = useCallback(() => {
    if (!data || data.search !== search || data.kind !== kind || !nextCursor || loadingMore) return;
    const base = data;
    const known = extra?.entries ?? [];
    setMore({ base, entries: known, cursor: nextCursor, loading: true, failed: false });
    fetchFeed(nextCursor, search, kindParam(kind)).then(
      (page) =>
        setMore((current) => {
          if (current?.base !== base) return current;
          // Aynı kayıt iki kez görünmesin (sayfalar arasında yeni kayıt gelmiş olabilir).
          const seen = new Set(current.entries.map((entry) => entry.id));
          const fresh = page.entries.filter((entry) => !seen.has(entry.id));
          return { base, entries: [...current.entries, ...fresh], cursor: page.nextCursor, loading: false, failed: false };
        }),
      (error: unknown) => {
        console.error('Topluluğun devamı yüklenemedi', error);
        setMore((current) => (current?.base === base ? { ...current, loading: false, failed: true } : current));
      },
    );
  }, [data, search, kind, nextCursor, loadingMore, extra]);

  const visible = useMemo(() => {
    if (!data || data.search !== search || data.kind !== kind) return null;
    return [...data.page.entries, ...(extra?.entries ?? [])];
  }, [data, search, kind, extra]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={refresh}
      tintColor={RENK.metin}
      colors={[RENK.metin]}
    />
  );

  if (membership === 'passive') {
    return (
      <TabScene>
        <SafeAreaView style={styles.screen} edges={['top']}>
          <View style={styles.header}>
            <ScreenHeader title="Divizyon Günlüğü" subtitle={formatLongDate(today)} subtitleTestID="feed-date" />
          </View>
          <View style={styles.centered}>
            <StatusMessage
              testID="feed-passive"
              title="Aktif bir programda olmadığın için Topluluğu göremezsin"
              body="Kendi eski kayıtlarına Günlük'ten ulaşabilirsin."
              actionLabel="Günlük'e geç"
              onAction={() => router.replace('/')}
            />
          </View>
        </SafeAreaView>
      </TabScene>
    );
  }

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.header}>
          <ScreenHeader title="Topluluk" subtitle={formatLongDate(today)} subtitleTestID="feed-date" />
          <GlassSearchBar testID="feed-search" value={query} onChangeText={setQuery} placeholder="Toplulukta ara" />
          <View testID="feed-kind-chips" accessibilityRole="radiogroup" style={styles.chips}>
            {KIND_CHIPS.map((chip) => {
              const selected = kind === chip.value;
              return (
                <Pressable
                  key={chip.value}
                  testID={`feed-kind-${chip.value}`}
                  onPress={() => setKind(chip.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={chip.label}
                  accessibilityState={{ checked: selected }}
                  style={({ pressed }) => [styles.chipHit, pressed && styles.pressed]}
                >
                  <GlassView variant={selected ? 'orange' : 'clear'} radius={999} style={styles.chip}>
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{chip.label}</Text>
                  </GlassView>
                </Pressable>
              );
            })}
          </View>
        </View>

        {visible === null && !loading && failed ? (
          <View style={styles.centered}>
            <StatusMessage
              testID="feed-error"
              title="Kayıtlar yüklenemedi"
              body="Bağlantını kontrol edip tekrar dene."
              actionLabel="Tekrar dene"
              onAction={reload}
              icon="wifi-off"
            />
          </View>
        ) : visible === null || membership === 'loading' ? (
          <View testID="feed-loading" style={styles.list}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : (
          <FlatList
            testID="feed-list"
            data={visible}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item }) => <FeedCard entry={item} today={today} />}
            ItemSeparatorComponent={Separator}
            ListHeaderComponent={
              failed ? (
                <GlassView variant="flat" radius={18} style={styles.stale}>
                  <View accessibilityRole="alert" style={styles.staleRow}>
                    <Icon name="wifi-off" color={RENK.pasifIkon} size={20} />
                    <Text style={styles.staleText}>
                      Bağlantı yok.
                      {data ? ` Topluluk en son ${istanbulTimeOf(data.at)}'de güncellendi,` : ''} Aşağı çekip tekrar dene.
                    </Text>
                  </View>
                </GlassView>
              ) : undefined
            }
            ListEmptyComponent={
              search !== '' ? (
                // AC5 (GNL-4.3)
                <StatusMessage testID="feed-empty" title="Sonuç bulunamadı" body="Başka bir kelimeyle ya da süzgeçle tekrar dene." />
              ) : kind !== 'all' ? (
                // AC3 (GNL-1.11)
                <StatusMessage testID="feed-empty" title="Bu türde kayıt yok" body="Başka bir tür seçip tekrar dene." />
              ) : (
                <StatusMessage testID="feed-empty" title={EMPTY_MESSAGE.title} body={EMPTY_MESSAGE.body} />
              )
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              loadingMore ? (
                <View testID="feed-loading-more" style={styles.footer}>
                  <ActivityIndicator color={RENK.metin} />
                </View>
              ) : extra?.failed ? (
                <Pressable testID="feed-more-retry" onPress={loadMore} accessibilityRole="button" style={styles.footer}>
                  <Text style={styles.staleText}>Devamı yüklenemedi. Tekrar dene.</Text>
                </Pressable>
              ) : undefined
            }
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          />
        )}
      </SafeAreaView>
    </TabScene>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

// Ölçüler tasarımdan: liste ekranı kenarı 16, bölümler arası 16, kartlar arası 12.
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipHit: { minHeight: 44, justifyContent: 'center' },
  chip: { paddingHorizontal: 16, paddingVertical: 10 },
  chipText: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20, color: RENK.metin },
  chipTextSelected: { color: RENK.turuncuUstu },
  pressed: { opacity: 0.7 },
  list: { paddingHorizontal: 16, gap: 12 },
  listContent: { paddingHorizontal: 16, flexGrow: 1 },
  separator: { height: 12 },
  footer: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  centered: { flex: 1, justifyContent: 'center' },
  stale: { marginBottom: 12 },
  staleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  staleText: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, lineHeight: 19, color: RENK.metin },
});
