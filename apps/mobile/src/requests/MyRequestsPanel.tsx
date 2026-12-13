import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import type { RequestSummary } from './my-requests';
import {
  ALL_FILTERS,
  fetchMyRequestsFilterOptions,
  isFiltered,
  sameFilters,
  type MyRequestsFilterOptions,
  type MyRequestsFilters,
} from './my-requests-filters';
import { fetchMyRequests } from './my-requests-query';
import MyRequestsFilterBar from './MyRequestsFilterBar';
import MyRequestsList from './MyRequestsList';
import Text from '../ui/AppText';

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; requests: RequestSummary[]; nextCursor: string | null };

// Taleplerim listesi (GNL-2.6-T2), veri 09 · Taleplerim sorgusundan (GNL-2.6-T1).
// "Talep oluştur" formu ayrı ekranda açar (requests/new.tsx, GNL-2.1-T4); detay requests/[id].tsx.
// Durum ve tür filtresi (31 · GNL-2.7-T1): varsayılan Tümü; değişince liste ilk sayfadan yeniden istenir.
// Arama (tasarım §7) istemci tarafındadır: yüklenmiş taleplerin başlığı ve takip numarasında süzer.
export default function MyRequestsPanel({ onSummary }: { onSummary?: (summary: string | null) => void }) {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  const [query, setQuery] = useState('');

  // Her artışta ilk sayfa yeniden istenir ("Tekrar dene" ve aşağı çekip yenileme).
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  // 31 · GNL-2.7-T1: seçili filtreler ve tablodan okunan seçenekler. Seçenekler okunamazsa filtre çubuğu
  // gösterilmez, liste yine açılır (hata yutulmaz, kaydedilir).
  const [filters, setFilters] = useState<MyRequestsFilters>(ALL_FILTERS);
  const [filterOptions, setFilterOptions] = useState<MyRequestsFilterOptions | null>(null);
  // Sonraki sayfa beklenirken filtre değişirse geç gelen sayfa yeni listeye eklenmesin diye güncel filtre.
  // Yalnız changeFilters günceller (render sırasında değil).
  const filtersRef = useRef<MyRequestsFilters>(ALL_FILTERS);

  // Ekrana her dönüldüğünde de ilk sayfa yeniden okunur: detayda iptal edilen talep listede
  // "İptal edildi" görünür. Bu sırada eski liste ekranda kalır.
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused) return;
    // Ekrandan çıkıldıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchMyRequests({ filters }).then(
      (page) => {
        if (stale) return;
        setState({ status: 'ready', requests: page.requests, nextCursor: page.nextCursor });
        setMoreFailed(false);
        setRefreshing(false);
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Taleplerim okunamadı', error);
        if (stale) return;
        setState({ status: 'error' });
        setRefreshing(false);
      },
    );
    return () => {
      stale = true;
    };
  }, [focused, attempt, filters]);

  // Başlığın altındaki özet ("3 talep · 2 açık"): yalnız tüm talepler yüklendiyse ve filtre yokken doğrudur.
  useEffect(() => {
    if (!onSummary) return;
    if (state.status !== 'ready' || state.nextCursor !== null || isFiltered(filters)) {
      onSummary(null);
      return;
    }
    const open = state.requests.filter((r) => r.status !== 'closed' && r.status !== 'cancelled').length;
    onSummary(`${state.requests.length} talep · ${open} açık`);
  }, [state, filters, onSummary]);

  // Seçenekler de ekrana her dönüşte ve yenilemede okunur: tabloya eklenen tür kendiliğinden çıkar.
  useEffect(() => {
    if (!focused) return;
    let stale = false;
    fetchMyRequestsFilterOptions().then(
      (options) => {
        if (!stale) setFilterOptions(options);
      },
      (error: unknown) => {
        console.error('Taleplerim filtre seçenekleri okunamadı', error);
      },
    );
    return () => {
      stale = true;
    };
  }, [focused, attempt]);

  // Liste ekranda kalır, üstte yenileme göstergesi döner; ilk sayfa yeni filtreyle gelir.
  function changeFilters(next: MyRequestsFilters) {
    if (sameFilters(next, filters)) return;
    setRefreshing(true);
    setMoreFailed(false);
    filtersRef.current = next;
    setFilters(next);
  }

  function retry() {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  // Liste ekranda kalır, üstte yenileme göstergesi döner.
  function refresh() {
    setRefreshing(true);
    setAttempt((n) => n + 1);
  }

  // retry: "Tekrar dene" düğmesi önceki hatayı yok sayıp yeniden dener.
  async function loadMore(retryAfterError = false) {
    if (state.status !== 'ready' || state.nextCursor === null || loadingMore || refreshing) return;
    if (moreFailed && !retryAfterError) return;
    const cursor = state.nextCursor;
    const requestedFilters = filters;
    setMoreFailed(false);
    setLoadingMore(true);
    try {
      const page = await fetchMyRequests({ cursor, filters: requestedFilters });
      // Bu arada liste yenilendiyse (imleç değiştiyse) ya da filtre değiştiyse eski sayfa eklenmez.
      if (!sameFilters(requestedFilters, filtersRef.current)) return;
      setState((prev) =>
        prev.status === 'ready' && prev.nextCursor === cursor
          ? {
              status: 'ready',
              requests: [...prev.requests, ...page.requests],
              nextCursor: page.nextCursor,
            }
          : prev,
      );
    } catch (error: unknown) {
      console.error('Taleplerim sonraki sayfa okunamadı', error);
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  // Arama ve filtre düğmeleri liste dışında, sabit durur: liste yüklenirken ya da boşken de görünür.
  const toolbar = (
    <View style={styles.toolbar}>
      <MyRequestsFilterBar
        options={filterOptions}
        value={filters}
        onChange={changeFilters}
        query={query}
        onQueryChange={setQuery}
      />
    </View>
  );

  if (state.status === 'loading') {
    return (
      <View style={styles.screen}>
        {toolbar}
        <View style={styles.centered}>
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Talepler yükleniyor" />
        </View>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.screen}>
        {toolbar}
        <View style={[styles.centered, styles.error]}>
          <Text style={styles.errorTitle}>Talepler yüklenemedi</Text>
          <Text style={styles.errorText}>Bağlantını kontrol edip tekrar dene.</Text>
          <GlassButton label="Tekrar dene" variant="clear" height={48} onPress={retry} style={styles.retry} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {toolbar}
      <MyRequestsList
        requests={state.requests}
        query={query}
        onCreateRequest={() => router.push('/requests/new')}
        onSelectRequest={(request) =>
          router.push({ pathname: '/requests/[id]', params: { id: request.id } })
        }
        refreshing={refreshing}
        onRefresh={refresh}
        onEndReached={() => void loadMore()}
        filtered={isFiltered(filters)}
        footer={
          loadingMore ? (
            <ActivityIndicator color={RENK.metin} style={styles.footer} />
          ) : moreFailed ? (
            <View style={styles.footer}>
              <Text style={styles.errorText}>Devamı yüklenemedi.</Text>
              <GlassButton
                label="Tekrar dene"
                variant="clear"
                height={48}
                onPress={() => void loadMore(true)}
                style={styles.retry}
              />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { paddingHorizontal: 16, paddingTop: 16 },
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  error: { gap: 12, alignItems: 'center' },
  errorTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  errorText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  footer: { paddingVertical: 16, gap: 8, alignItems: 'center' },
  retry: { alignSelf: 'center' },
});
