import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { formatDayMonth } from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import LiveMasonry from '../live/LiveMasonry';
import LiveDayPicker, { previousDay } from '../live/LiveDayPicker';
import { loadLivePostDays, loadLivePostsOnDay, onLivePostsChange, type LivePost } from '../live/live-store';
import { fetchProfile } from '../profile/profile-query';
import { todayInIstanbul } from '../records/record-date';
import { BOTTOM_BAR_SPACE } from '../ui/glass/layout';
import StatusMessage from '../ui/StatusMessage';

/** Bir sayfada gelen paylaşım sayısı; listenin sonuna yaklaşınca bir sonraki sayfa eklenir. */
const PAGE_SIZE = 12;
/** Listenin sonuna bu kadar kala (pt) sıradaki sayfa istenir. */
const PREFETCH_DISTANCE = 600;
/** Ekranın iki yanındaki boşluk; ızgara sütunları buna göre hesaplanır. */
const SIDE = 16;

// Anlık Akış sekmesi (revizyon task 14, 17, 18). Üstte gün seçici (paylaşım kartı 20 Aralık'ta alt bardaki + seçimine taşındı) (Bugün, Dün, tarih; varsayılan Bugün),
// altında o günün paylaşımları en yeniden eskiye iki sütunlu ızgarada (LiveMasonry; 20 Aralık: kart destesi kaldırıldı).
// Aşağı kaydırdıkça sıradaki sayfa eklenir, aşağı çekince yenilenir, paylaşıma dokununca ayrıntısı alttan açılır. Gün sınırı İstanbul saatine göre.
// Paylaşımlar `live_posts_on_day` ile imleçli sayfalarla gelir (live-store). Kendi kaydırma alanı var; Topluluk sekmesinden bağımsız.
export default function LiveFeedPage() {
  const [today] = useState(() => todayInIstanbul());
  const [day, setDay] = useState(today);
  const [posts, setPosts] = useState<LivePost[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Gün değişince ya da yenilenince eski isteğin sonucu yok sayılır.
  const requestSeq = useRef(0);
  const loadingMoreRef = useRef(false);

  const days = useAsyncData(useCallback(() => loadLivePostDays(today), [today]));
  const me = useAsyncData(fetchProfile);
  const reloadDays = days.reload;

  // İlk sayfa: gün seçilince, odağa dönünce, paylaşım eklenip silinince. Eldeki liste yenisi gelene kadar durur.
  const loadFirst = useCallback(() => {
    const seq = ++requestSeq.current;
    loadingMoreRef.current = false;
    loadLivePostsOnDay(day, PAGE_SIZE).then(
      (page) => {
        if (seq !== requestSeq.current) return;
        setPosts(page.posts);
        setHasMore(page.hasMore);
        setStatus('ready');
        setLoadingMore(false);
        setRefreshing(false);
      },
      (error: unknown) => {
        console.error('Anlık akış yüklenemedi', error);
        if (seq !== requestSeq.current) return;
        setStatus('failed');
        setRefreshing(false);
      },
    );
  }, [day]);

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  const reloadAll = useCallback(() => {
    loadFirst();
    reloadDays();
  }, [loadFirst, reloadDays]);
  useReloadOnFocus(reloadAll);
  useEffect(() => onLivePostsChange(reloadAll), [reloadAll]);

  const pickDay = useCallback((next: string) => {
    // Önceki günün paylaşımları yeni günde görünmesin.
    setPosts([]);
    setHasMore(false);
    setStatus('loading');
    setDay(next);
  }, []);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadFirst();
    reloadDays();
  }, [loadFirst, reloadDays]);
  const loadMore = useCallback(async () => {
    const last = posts[posts.length - 1];
    if (!hasMore || !last || loadingMoreRef.current || status !== 'ready') return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const seq = requestSeq.current;
    try {
      const page = await loadLivePostsOnDay(day, PAGE_SIZE, { createdAt: last.createdAt, id: last.id });
      if (seq !== requestSeq.current) return;
      setPosts((current) => {
        const known = new Set(current.map((post) => post.id));
        return [...current, ...page.posts.filter((post) => !known.has(post.id))];
      });
      setHasMore(page.hasMore);
    } catch (error) {
      // Mevcut liste durur; kullanıcı yeniden kaydırınca sıradaki sayfa tekrar denenir.
      console.error('Anlık akışın sonraki sayfası yüklenemedi', error);
    } finally {
      if (seq === requestSeq.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [day, hasMore, posts, status]);
  const openShare = useCallback(() => router.push('/live-share'), []);


  return (
    <>
      <ScrollView
        testID="live-feed"
        contentContainerStyle={styles.content}
        scrollEventThrottle={200}
        onScroll={({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - PREFETCH_DISTANCE) void loadMore();
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RENK.metin} colors={[RENK.metin]} />}
      >
        <View style={styles.header}>
          <LiveDayPicker value={day} today={today} daysWithPosts={days.data ?? EMPTY_DAYS} onChange={pickDay} />
        </View>
        {posts.length > 0 ? (
          <LiveMasonry posts={posts} me={me.data ?? null} horizontalPadding={SIDE} />
        ) : status === 'loading' ? (
          <ActivityIndicator style={styles.spinner} color={RENK.ikincil} />
        ) : status === 'failed' ? (
          <View style={styles.empty}>
            <StatusMessage testID="live-feed-error" title="Paylaşımlar şu an gelmedi" body="İnternetine bir bakıp tekrar dener misin?" actionLabel="Tekrar dene" onAction={reloadAll} />
          </View>
        ) : (
          <View style={styles.empty}>
            <EmptyDay day={day} today={today} onShare={openShare} />
          </View>
        )}
        {loadingMore ? <ActivityIndicator style={styles.footer} color={RENK.ikincil} /> : null}
      </ScrollView>
    </>
  );
}

const EMPTY_DAYS: ReadonlySet<string> = new Set();

function EmptyDay({ day, today, onShare }: { day: string; today: string; onShare: () => void }) {
  if (day === today) {
    return (
      <StatusMessage
        testID="live-feed-empty"
        icon="camera"
        title="Bugünün ilk anını sen paylaş"
        body="Bir fotoğraf ve birkaç kelime yeter."
        actionLabel="Anlık paylaş"
        onAction={onShare}
      />
    );
  }
  const label = day === previousDay(today) ? 'Dün' : formatDayMonth(day);
  return <StatusMessage testID="live-feed-empty" icon="calendar" title={`${label} · paylaşım yok`} body="O gün kimse paylaşmamış. Başka bir güne bakabilirsin." />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SIDE, paddingBottom: BOTTOM_BAR_SPACE, flexGrow: 1 },
  header: { gap: 12, marginBottom: 14 },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  spinner: { marginTop: 40 },
  footer: { marginVertical: 16 },
});
