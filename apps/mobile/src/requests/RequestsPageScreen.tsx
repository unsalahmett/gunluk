import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { RENK } from '../giris/tema';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useNotificationPrompt } from '../notifications/NotificationPromptProvider';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';
import { showToast } from '../ui/toast';
import OwnRequestCard, { closeOpenRequestCard } from './OwnRequestCard';
import { splitByTab, type OwnRequest, type RequestAction } from './own-requests-model';
import { fetchOwnRequests } from './own-requests-query';
import { cancelRequest } from './request-cancel';
import { closeRequest, reopenRequest } from './request-outcome';
import RequestComposer from './RequestComposer';
import type { RequestType } from './request-types';
import { fetchRequestTypes } from './request-types-query';
import { createDeviceRequestSubmitter } from './submit';

type ListState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; requests: OwnRequest[] };

const TABS = [
  { key: 'open', label: 'Açık' },
  { key: 'closed', label: 'Kapanan' },
] as const;

/** İşlemden sonraki bildirim (35 · GNL-2.R3 metinleri). Yeniden açmada metin talebin önceki durumuna bağlı. */
function doneToast(action: RequestAction, previousStatus: string): string {
  if (action === 'withdraw') return 'Talebin geri çekildi.';
  if (action === 'resolve') return 'Talebin kapandı.';
  return previousStatus === 'answered' ? 'Talebin yeniden açıldı, sorumluya iletildi.' : 'Talebin yeniden açıldı.';
}

/**
 * 34 · GNL-2.R2 · Talep ve Geri Bildirimler (PO revizesi 20 Aralık, Eda'nın demosu 21 Aralık). Profil'deki karttan
 * açılan yığın ekranı; alt menüde yok, geri düğmesi Profil'e döner.
 * - Üstte katlanır yazma kutusu (RequestComposer; 33 · GNL-2.R1).
 * - Altında yana kaydırılan iki sayfa: Açık (Açık, Üstlenildi, Yanıtlandı) ve Kapanan (Kapandı). Sekmeye dokunmak da
 *   sayfayı değiştirir. Yalnız kişinin kendi talepleri; arama ve filtre yok; iptal edilenler yok.
 * - Kartlar yerinde açılır (OwnRequestCard); işlemler veritabanının durum geçişlerinden (transition_request).
 * Ekran her öne gelişte listeyi yeniden okur (ör. bildirime dokunup dönünce).
 */
export default function RequestsPageScreen() {
  const { width } = useWindowDimensions();
  const { requestNotificationPrompt } = useNotificationPrompt();
  const [submitter] = useState(createDeviceRequestSubmitter);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [types, setTypes] = useState<RequestType[] | null | 'loading'>('loading');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Bir talep kartı sola çekilirken sayfa Açık/Kapanan arasında kaymasın (OwnRequestCard onSwipeLock).
  const [cardSwipe, setCardSwipe] = useState(false);
  const [tab, setTab] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const pager = useRef<ScrollViewInstance>(null);
  const [scrollX] = useState(() => new Animated.Value(0));
  const [tabLayouts, setTabLayouts] = useState<{ x: number; width: number }[]>([]);
  const loadId = useRef(0);

  const loadList = useCallback(() => {
    const current = ++loadId.current;
    fetchOwnRequests().then(
      (requests) => {
        if (current !== loadId.current) return;
        setNow(Date.now());
        setList({ status: 'ready', requests });
      },
      (cause: unknown) => {
        console.error('Talepler okunamadı', cause);
        if (current === loadId.current) setList((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      },
    );
  }, []);

  const loadTypes = useCallback(() => {
    fetchRequestTypes().then(
      (loaded) => setTypes(loaded),
      (cause: unknown) => {
        console.error('Talep türleri okunamadı', cause);
        setTypes(null);
      },
    );
  }, []);

  useEffect(() => {
    loadTypes();
  }, [loadTypes]);
  // Revize (Eda, 23 Aralık): liste yalnız useReloadOnFocus'a bağlıydı; o ilk odaklanmada çalışmadığı için sayfa ilk
  // açılışta sonsuza kadar yükleniyor, ancak talep gönderince (loadList) doluyordu. İlk yükleme burada yapılır.
  useEffect(() => {
    loadList();
  }, [loadList]);
  useReloadOnFocus(loadList);

  const goTab = (index: number) => {
    closeOpenRequestCard();
    pager.current?.scrollTo({ x: index * width, animated: true });
    setTab(index);
  };

  const onPageEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setTab(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  async function act(request: OwnRequest, action: RequestAction, reason?: string): Promise<boolean> {
    try {
      if (action === 'withdraw') await cancelRequest(request.id);
      else if (action === 'resolve') await closeRequest(request.id);
      else await reopenRequest(request.id, reason ?? '');
      showToast(doneToast(action, request.status));
      if (action !== 'reopen' || request.status === 'closed') setExpandedId(null);
      if (action === 'reopen') goTab(0);
      loadList();
      return true;
    } catch (cause) {
      // Kullanıcıya iç ayrıntı gösterilmez; hata kaydedilir. Talep bu arada değişmiş olabilir: liste yenilenir.
      console.error('Talep işlemi yapılamadı', action, cause);
      loadList();
      return false;
    }
  }

  const { open, closed } = list.status === 'ready' ? splitByTab(list.requests) : { open: [], closed: [] };
  const pages = [open, closed];

  const indicatorLeft =
    tabLayouts.length === 2
      ? scrollX.interpolate({ inputRange: [0, width], outputRange: [tabLayouts[0].x, tabLayouts[1].x], extrapolate: 'clamp' })
      : 0;
  const indicatorWidth =
    tabLayouts.length === 2
      ? scrollX.interpolate({ inputRange: [0, width], outputRange: [tabLayouts[0].width, tabLayouts[1].width], extrapolate: 'clamp' })
      : 0;

  return (
    <StackScene>
      <View style={styles.screen}>
        <View style={styles.topRow}>
          <GlassButton
            testID="requests-back"
            variant="clear"
            height={44}
            accessibilityLabel="Profil'e dön"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            icon={<Icon name="chevron-left" color={RENK.metin} size={20} />}
            style={styles.back}
          />
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            Talep ve Geri Bildirimler
          </Text>
        </View>

        <View style={styles.composer}>
          <RequestComposer
            types={types}
            onRetryTypes={() => {
              setTypes('loading');
              loadTypes();
            }}
            submit={submitter}
            onSubmitted={({ trackingNo }) => {
              showToast(`Talebin gönderildi · ${trackingNo}`, 4000);
              goTab(0);
              loadList();
              // 01 · GNL-7.2-T1: başarıda bildirim izni penceresi tetiklenir.
              requestNotificationPrompt();
            }}
          />
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((item, index) => {
            const count = list.status === 'ready' ? pages[index].length : null;
            const selected = tab === index;
            return (
              <Pressable
                key={item.key}
                testID={`requests-tab-${item.key}`}
                onPress={() => goTab(index)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={count === null ? item.label : `${item.label}, ${count} talep`}
                onLayout={(event) => {
                  const { x, width: w } = event.nativeEvent.layout;
                  setTabLayouts((prev) => {
                    const next = [...prev];
                    next[index] = { x, width: w };
                    return next;
                  });
                }}
                style={styles.tab}
              >
                <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{item.label}</Text>
                {count !== null ? (
                  <View style={[styles.count, selected && styles.countSelected]}>
                    <Text style={[styles.countText, selected && styles.countTextSelected]}>{count}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
          <Animated.View style={[styles.indicator, { left: indicatorLeft, width: indicatorWidth }]} />
        </View>

        {list.status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator color={RENK.metin} accessibilityLabel="Talepler yükleniyor" />
          </View>
        ) : list.status === 'error' ? (
          <View style={styles.center}>
            <Text style={styles.emptyText}>Talepler yüklenemedi.</Text>
            <GlassButton
              label="Tekrar dene"
              variant="clear"
              height={44}
              onPress={() => {
                setList({ status: 'loading' });
                loadList();
              }}
            />
          </View>
        ) : (
          <Animated.ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            scrollEnabled={!cardSwipe}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onPageEnd}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
            scrollEventThrottle={16}
            style={styles.pager}
          >
            {pages.map((items, index) => (
              <ScrollView
                key={TABS[index].key}
                style={{ width }}
                contentContainerStyle={styles.page}
                keyboardShouldPersistTaps="handled"
                // Liste kayınca açık duran talep kartı kapanır (Eda, 23 Aralık).
                onScrollBeginDrag={closeOpenRequestCard}
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets
                accessibilityLabel={index === 0 ? 'Açık talepler' : 'Kapanan talepler'}
              >
                {items.length === 0 ? (
                  <Text style={styles.emptyText}>
                    {index === 0
                      ? 'Açık talebin yok. Bir şey söylemek istersen yukarıdan yazabilirsin.'
                      : 'Kapanan talebin yok.'}
                  </Text>
                ) : (
                  items.map((request) => (
                    <OwnRequestCard
                      key={request.id}
                      request={request}
                      now={now}
                      expanded={expandedId === request.id}
                      onToggle={() => setExpandedId((current) => (current === request.id ? null : request.id))}
                      onAction={(action, reason) => act(request, action, reason)}
                      onSwipeLock={setCardSwipe}
                    />
                  ))
                )}
              </ScrollView>
            ))}
          </Animated.ScrollView>
        )}
      </View>
    </StackScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  back: { width: 44, paddingHorizontal: 0 },
  title: { flex: 1, fontFamily: FONT.bold, fontSize: 19, lineHeight: 24, color: RENK.metin },
  composer: { paddingHorizontal: 16 },
  tabs: {
    flexDirection: 'row',
    gap: 22,
    marginTop: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(33,33,33,0.12)',
  },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  tabText: { fontFamily: FONT.bold, fontSize: 15, color: '#8C93A1' },
  tabTextSelected: { color: RENK.metin },
  count: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1, backgroundColor: '#EEE7DF' },
  countSelected: { backgroundColor: '#FFE3C8' },
  countText: { fontFamily: FONT.bold, fontSize: 11, color: RENK.ikincil },
  countTextSelected: { color: '#B85A0C' },
  indicator: { position: 'absolute', bottom: -1, height: 3, borderRadius: 3, backgroundColor: RENK.turuncuKoyu },
  pager: { flex: 1 },
  // Klavye açıkken son karttaki gerekçe kutusu da klavyenin üstüne kayabilsin diye altta boşluk.
  page: { padding: 16, paddingBottom: 160 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  emptyText: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil, textAlign: 'center', paddingVertical: 32 },
});
