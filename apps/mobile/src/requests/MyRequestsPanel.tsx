import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import type { RequestListItem } from './my-requests';
import {
  ALL_FILTERS,
  fetchMyRequestsFilterOptions,
  isFiltered,
  isSearching,
  sameFilters,
  searchQueryOf,
  SEARCH_DELAY_MS,
  type MyRequestsFilterOptions,
  type MyRequestsFilters,
} from './my-requests-filters';
import { appendPage } from './my-requests-pages';
import { fetchRequestCounts, fetchRequests, PAGE_SIZE, SearchUnavailableError } from './my-requests-query';
import MyRequestsFilterBar from './MyRequestsFilterBar';
import MyRequestsList from './MyRequestsList';
import { useRequestChanges } from './use-request-changes';
import { useOturum } from '../oturum/OturumSaglayici';
import Text from '../ui/AppText';

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'search-unavailable' }
  | { status: 'ready'; requests: RequestListItem[]; nextCursor: string | null };

// Talepler listesi (34 · GNL-2.R2; önceden Taleplerim, GNL-2.6-T2): kişinin görebildiği bütün talepler, kendi
// talepleri dahil; iptal edilenler hariç. "Talep oluştur" formu requests/new.tsx'te, detay requests/[id].tsx.
// - Arama (başlık, açıklama, talep numarası, tür) veritabanında; en az 2 harf, yazma bitince kendiliğinden.
// - Tür, Kimin ve Durum filtreleri; varsayılan Tümü. Arama ya da filtre değişince liste ilk sayfadan istenir.
// - Detaydan dönünce bu panel sekmede açık kaldığı için filtreler ve arama korunur; liste ekranda kaç talep varsa
//   o kadarıyla tazelenir, listedeki yer kaybolmaz. Sayfa eklenirken aynı talep iki kez eklenmez.
export default function MyRequestsPanel({ onSummary }: { onSummary?: (summary: string | null) => void }) {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  // Arama kutusundaki metin hemen değişir; sorguya giden filters.query yazma bitince.
  const [searchText, setSearchText] = useState('');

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
  // Ekranda kaç talep var: ekrana dönülünce liste bu kadarıyla tazelenir. Filtre değişince sıfırlanır.
  const loadedCountRef = useRef(0);

  // Ekrana her dönüldüğünde de ilk sayfa yeniden okunur: detayda iptal edilen talep listede
  // "İptal edildi" görünür. Bu sırada eski liste ekranda kalır.
  const focused = useIsFocused();

  // Anlık güncelleme (GNL-2.6-T4): ekran odaktayken görülebilen bir talep değişince liste, ekranda kaç talep
  // varsa o kadarıyla sessizce yeniden okunur. Liste created_at sıralı olduğu için değişen eski talep ilk sayfaya
  // çıkmaz; bu yüzden yalnız ilk sayfa okunmaz. Filtre seçenekleri yeniden okunmaz; okuma başarısızsa liste kalır.
  const userId = useOturum().kullanici?.id ?? null;
  // Üst üste gelen olaylarda geç dönen eski cevap yenisinin üstüne yazmasın diye sıra numarası.
  const liveSeq = useRef(0);
  // Her artışta başlıktaki talep sayıları yeniden okunur.
  const [liveChange, setLiveChange] = useState(0);
  function refreshLive() {
    const seq = ++liveSeq.current;
    const requestedFilters = filtersRef.current;
    const limit = Math.max(PAGE_SIZE, loadedCountRef.current);
    fetchRequests({ filters: requestedFilters, limit }).then(
      (page) => {
        if (seq !== liveSeq.current || !sameFilters(requestedFilters, filtersRef.current)) return;
        // Bu arada sonraki sayfa yüklendiyse liste kısalmasın; yeni uzunluğuyla yeniden okunur.
        if (loadedCountRef.current > limit) {
          refreshLive();
          return;
        }
        setState((prev) =>
          prev.status === 'ready' ? { status: 'ready', requests: page.requests, nextCursor: page.nextCursor } : prev,
        );
      },
      (error: unknown) => {
        console.error('Talepler anlık güncellemede okunamadı', error);
      },
    );
  }
  // "Kimin: Benim" seçiliyken yalnız kişinin talepleri, yoksa görebildiği bütün talepler dinlenir (RLS süzer).
  const liveFilter = filters.owner === 'mine' ? `user_id=eq.${userId}` : undefined;
  useRequestChanges(focused && userId ? liveFilter : null, () => {
    refreshLive();
    setLiveChange((n) => n + 1);
  });

  useEffect(() => {
    if (!focused) return;
    // Ekrandan çıkıldıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    // Süren anlık okuma bu istekten eski; cevabı yok sayılır.
    liveSeq.current += 1;
    fetchRequests({ filters, limit: Math.max(PAGE_SIZE, loadedCountRef.current) }).then(
      (page) => {
        if (stale) return;
        setState({ status: 'ready', requests: page.requests, nextCursor: page.nextCursor });
        setMoreFailed(false);
        setRefreshing(false);
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talepler okunamadı', error);
        if (stale) return;
        setState({ status: error instanceof SearchUnavailableError ? 'search-unavailable' : 'error' });
        setRefreshing(false);
      },
    );
    return () => {
      stale = true;
    };
  }, [focused, attempt, filters]);

  useEffect(() => {
    if (state.status === 'ready') loadedCountRef.current = state.requests.length;
  }, [state]);

  // Başlığın altındaki özet ("12 talep · 5 açık"): görülebilen bütün talepler, filtreden bağımsız. Okunamazsa
  // özet gösterilmez, liste yine açılır.
  useEffect(() => {
    if (!focused || !onSummary) return;
    let stale = false;
    fetchRequestCounts().then(
      ({ total, open }) => {
        if (!stale) onSummary(`${total} talep · ${open} açık`);
      },
      (error: unknown) => {
        console.error('Talep sayıları okunamadı', error);
        if (!stale) onSummary(null);
      },
    );
    return () => {
      stale = true;
    };
  }, [focused, attempt, liveChange, onSummary]);

  // Seçenekler de ekrana her dönüşte ve yenilemede okunur: tabloya eklenen tür kendiliğinden çıkar.
  useEffect(() => {
    if (!focused) return;
    let stale = false;
    fetchMyRequestsFilterOptions().then(
      (options) => {
        if (!stale) setFilterOptions(options);
      },
      (error: unknown) => {
        console.error('Talepler filtre seçenekleri okunamadı', error);
      },
    );
    return () => {
      stale = true;
    };
  }, [focused, attempt]);

  // Liste ekranda kalır, üstte yenileme göstergesi döner; ilk sayfa yeni filtreyle gelir.
  const changeFilters = useCallback((next: MyRequestsFilters) => {
    if (sameFilters(next, filtersRef.current)) return;
    setRefreshing(true);
    setMoreFailed(false);
    filtersRef.current = next;
    loadedCountRef.current = 0;
    setFilters(next);
  }, []);

  // Arama yazma bitince kendiliğinden yapılır; 2 harften kısası arama sayılmaz. Silinince hemen döner.
  useEffect(() => {
    const query = searchQueryOf(searchText);
    if (query === filtersRef.current.query) return;
    const timer = setTimeout(
      () => changeFilters({ ...filtersRef.current, query }),
      query === '' ? 0 : SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [searchText, changeFilters]);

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
      const page = await fetchRequests({ cursor, filters: requestedFilters });
      // Bu arada liste yenilendiyse (imleç değiştiyse) ya da filtre değiştiyse eski sayfa eklenmez.
      if (!sameFilters(requestedFilters, filtersRef.current)) return;
      setState((prev) =>
        prev.status === 'ready' && prev.nextCursor === cursor
          ? {
              status: 'ready',
              requests: appendPage(prev.requests, page.requests),
              nextCursor: page.nextCursor,
            }
          : prev,
      );
    } catch (error: unknown) {
      console.error('Talepler sonraki sayfa okunamadı', error);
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
        query={searchText}
        onQueryChange={setSearchText}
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

  // Arama fonksiyonu veritabanında yoksa: filtreler ve arama kutusu kalır, aramayı temizleyince liste döner.
  if (state.status === 'search-unavailable') {
    return (
      <View style={styles.screen}>
        {toolbar}
        <View style={[styles.centered, styles.error]}>
          <Text style={styles.errorTitle}>Arama şu an kullanılamıyor</Text>
          <Text style={styles.errorText}>Filtreler çalışıyor. Aramayı temizleyip listeye dönebilirsin.</Text>
          <GlassButton
            label="Aramayı temizle"
            variant="clear"
            height={48}
            onPress={() => setSearchText('')}
            style={styles.retry}
          />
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
        searching={isSearching(filters)}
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
