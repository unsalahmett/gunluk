import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  LayoutAnimation,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl as NativeRefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { GestureDetector, RefreshControl, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  addMonths,
  buildMonthCells,
  dateKey,
  defaultSelectedDay,
  formatDayMonth,
  formatMonthTitle,
  monthOf,
  WEEKDAY_HEADERS,
  type MonthRef,
} from '../calendar/calendar-grid';
import { fetchEvents, type CalendarEvent } from '../calendar/events-query';
import { RENK } from '../giris/tema';
import { MONTHS } from '../records/record-date';
import DraftSection from '../today/DraftSection';
import GreetingSection from '../today/GreetingSection';
import RecordTodaySection from '../today/RecordTodaySection';
import StatusSection from '../today/StatusSection';
import { TodayRefreshProvider } from '../today/today-refresh';
import { pageTurnHaptic } from '../lib/haptics';
import { useAsyncData } from '../lib/use-async-data';
import { useDoubleBackToExit } from '../lib/use-double-back-exit';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useMembership } from '../oturum/membership';
import { useOturum } from '../oturum/OturumSaglayici';
import PassiveNotice from '../records/PassiveNotice';
import { useRecordImages } from '../records/use-record-images';
import type { RecordSummary } from '../records/record-types';
import { useToday } from '../records/use-today';
import { FONT } from '../theme/fonts';
import { useBlurTarget } from '../ui/glass/GlassTarget';
import { useBottomBarSpace } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import StatusMessage from '../ui/StatusMessage';
import TabScene from '../ui/TabScene';
import {
  canGoToPreviousMonth,
  fetchEntryCalendar,
  isBeforeProgram,
  programStartInMonth,
} from './entry-calendar-query';
import { ATTENDANCE_LABEL, fetchEventAttendance, type AttendanceStatus } from './event-attendance-query';
import { fetchMonthRecords, hasAnyRecord } from './month-records-query';
import MonthYearPicker from './MonthYearPicker';
import LayeredRecordCard, { LAYER_GAP } from './LayeredRecordCard';
import Text from '../ui/AppText';

const CELL_HEIGHT = 46;
/** Kartın alt kenarı ekranın üstüne bu kadar yaklaşınca (gün satırı çıkmak üzereyken) yapışkan şerit belirir. */
const STICKY_TRIGGER = 24;
/** Yapışkan şeridin kapladığı yükseklik: şeritten gün seçilince içerik bunun altında başlar. */
const STICKY_STRIP_SPACE = 104;
/** Sayfa çevirme ipucu bu cihazda gösterildi mi (bir kez gösterilir). */
const TURN_HINT_KEY = 'gunluk.calendarTurnHintShown';
/** Takvim kayarken iki sayfa arasındaki boşluk. */
const PAGE_GAP = 16;
// Takvim yaprağının altından görünen arka sayfa kenarının yüksekliği.
const BACK_SHEET = 8;
const SPIRAL_RINGS = 13;
// Dikey çevirmede sayfanın tamamen kalkması için gereken parmak yolu (px).
const LIFT_DISTANCE = 110;
/** Görselli günlerin kapak eğimi; günden güne değişir, takvim elle yapıştırılmış fotoğraflar gibi görünür. */
const COVER_TILTS = ['-5deg', '3deg', '-2deg', '5deg', '-3deg'];

/** Kapalı kat, ekranın bu oranındaki çizgiye çıkınca açılır. */
const OPEN_LINE_RATIO = 0.6;
/** Henüz ölçülmemiş kartın tahmini yüksekliği. */
const ESTIMATED_HEIGHT = 140;
/** Katın açılıp kapanması: tasarım kurallarındaki yaylı dönüşe yakın (§6). */
// Yalnız yeni beliren öğeler (nokta, kart) solarak gelir. `update` yok: yer değiştiren öğeler animasyonla kaymaz;
// `LayoutAnimation.create` bunu da ekliyordu ve yenilemeden sonra her ay değişiminde sayfa kayıyordu.
const DATA_FADE = {
  duration: 220,
  create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
};
const LAYER_SPRING = { duration: 450, update: { type: LayoutAnimation.Types.spring, springDamping: 0.78 } };

/**
 * GÜNLÜK (açılış ekranı, docs/tasarim/design-rules.md §8): takvimde yalnız kendi kayıtların ve program etkinlikleri;
 * seçili günün etkinlikleri ve kayıtları altında. Ana eylem "Kayıt ekle", alt barda Profil'in üstündeki yuvarlak + düğmesidir.
 * Etkinlik yeri ve "etkinlikten kayıt" bilgisi veritabanında henüz yok; etkinlik ayrıntı ekranı ayrı iş (K-09).
 */
export default function GunlukScreen() {
  const today = useToday();
  const bottomSpace = useBottomBarSpace();
  const { kullanici } = useOturum();
  // 04 · GNL-4.2-T1: pasif katılımcı eski kayıtlarını görür, "Kayıt ekle" yoktur (AC2); ilk açılışta bir kez bilgi çıkar (AC4).
  // Durum okunurken düğme çizilmez, sonradan kaybolmasın.
  const membership = useMembership();
  // Android: açılış ekranında geri tuşu iki kez basılınca çıkar.
  useDoubleBackToExit();
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  // Revize (Ahmet, 23 Aralık): takvimde yalnız seçilen gün etkin görünür. Hafta/ay çevirmek seçimi taşımaz; görülen
  // hafta ayrı tutulur (view). Seçim yalnız güne dokununca (ya da tarih seçici, "Bugün") değişir.
  const [view, setView] = useState(today);
  // Takvim varsayılan olarak haftalık; sağ üstteki ok aylığa açar, tekrar dokununca haftaya döner.
  const [expanded, setExpanded] = useState(false);
  // Ay başlığına dokununca kartın içinde ay/yıl seçici açılır: ay ay geri gitmeden doğrudan istenen aya atlanır.
  const [picking, setPicking] = useState(false);

  const monthKey = `${month.year}-${month.month}`;
  // Sonuç hangi aya ait olduğunu da taşır; ay değişince eski ayın verisi yenisi gelene dek gösterilmez.
  // Revize (Şükran, 22 Aralık): ay çevrilince veriler hazır olsun. Gösterilen ay yüklenince önceki ve sonraki ayın
  // verisi arkadan okunur; o aya geçince bekleyen sonuç kullanılır (bir kez, en fazla bir dakikalık).
  const prefetched = useRef(new Map<string, { at: number; promise: Promise<MonthData> }>());
  const reduced = useReducedMotion();
  // Ayın verisi (etkinlik noktaları, kayıtlar, seçili günün kartları) gelince yumuşakça belirsin, birden düşmesin.
  const load = useCallback(() => {
    const cached = prefetched.current.get(monthKey);
    prefetched.current.delete(monthKey);
    // Önden okunmuş veri yaprak çevrilirken hemen gelir: o zaman ayrıca belirme animasyonu yok (geçişte sayfa
    // düzeni bir de LayoutAnimation ile oynayınca kesik kesik görünüyordu). Yalnız ağdan beklenen veri yumuşak belirir.
    if (cached && Date.now() - cached.at < 60_000) return cached.promise;
    return fetchMonthData(month).then((result) => {
      if (!reduced) LayoutAnimation.configureNext(DATA_FADE);
      return result;
    });
  }, [month, monthKey, reduced]);
  const { data, failed, loading, refreshing, reload, refresh } = useAsyncData(load);
  // Aşağı çekince takvim ve Bugün'ün diğer bölümleri birlikte yenilenir; bölümler birbirini beklemez (task 04).
  const [refreshToken, setRefreshToken] = useState(0);
  const onRefresh = useCallback(() => {
    refresh();
    setRefreshToken((token) => token + 1);
  }, [refresh]);
  useReloadOnFocus(reload);

  // Önden okunup gelmiş aylar: yaprak çevrilince yeni ay aynı karede çizilir. Yoksa yükleme bitene dek takvimin
  // altı bir an çarka dönüp çöküyor, sonra açılıyordu; her ay değişimi sayfa yenileniyormuş gibi görünüyordu.
  // Eldeki ay eskiyse bile önce o çizilir, ayın asıl yüklemesi bitince güncel veri yerine geçer.
  const [ready, setReady] = useState<Readonly<Record<string, MonthData>>>({});
  const current = data && data.monthKey === monthKey ? data : (ready[monthKey] ?? null);
  useEffect(() => {
    if (!current) return;
    for (const delta of [-1, 1]) {
      const neighbor = addMonths(month, delta);
      const key = `${neighbor.year}-${neighbor.month}`;
      const cached = prefetched.current.get(key);
      if (cached && Date.now() - cached.at < 60_000) continue;
      const at = Date.now();
      const promise = fetchMonthData(neighbor);
      // Önden okuma başarısızsa sessiz kalır; o aya geçince normal yükleme hatayı gösterir.
      promise.then(
        (result) => setReady((previous) => ({ ...previous, [key]: result })),
        () => prefetched.current.delete(key),
      );
      prefetched.current.set(key, { at, promise });
    }
  }, [current, month]);
  const calendar = current?.calendar ?? null;

  const eventsByDay = useMemo(() => groupByDay(current?.events ?? [], (event) => event.day), [current]);
  const recordsByDay = useMemo(() => groupByDay(current?.records ?? [], (record) => record.recordDate), [current]);

  // Program başlangıcı ay verisiyle gelir; ay değişip yeni veri gelene dek bilinen değer kullanılır.
  const [knownStart, setKnownStart] = useState<string | null>(null);
  if (calendar?.programStart && calendar.programStart !== knownStart) setKnownStart(calendar.programStart);

  // Seçili günü ve ayı birlikte değiştirir (tarih seçici, komşu ay günü, hafta kaydırma).
  const jumpTo = (date: string) => {
    setSelected(date);
    setView(date);
    const nextMonth = monthOf(date);
    if (nextMonth.year !== month.year || nextMonth.month !== month.month) setMonth(nextMonth);
  };

  // Bir hafta geri: o hafta tümüyle program öncesindeyse gidilmez; program başlangıcını içeriyorsa başlangıç gününe gidilir.
  const previousWeekDay = (): string | null => {
    const next = addDays(view, -7);
    if (!isBeforeProgram(next, calendar)) return next;
    const start = calendar?.programStart;
    return start != null && mondayOf(start) === mondayOf(next) ? start : null;
  };

  // Haftalık görünümde sayfa çevirmek görülen haftayı kaydırır (seçim yerinde kalır); ay değişirse takvim de o aya geçer.
  const goToWeek = (delta: number) => {
    const next = delta < 0 ? previousWeekDay() : addDays(view, 7);
    if (next === null) return;
    setView(next);
    const nextMonth = monthOf(next);
    if (nextMonth.year !== month.year || nextMonth.month !== month.month) setMonth(nextMonth);
  };

  const goToMonth = (delta: number) => {
    const next = addMonths(month, delta);
    setMonth(next);
    setView(defaultSelectedDay(next, today));
  };

  const cells = useMemo(() => buildMonthCells(month), [month]);
  const rows = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  // Ay değişince seçilen gün ayın 1'i olur; program o ay başladıysa 1'i gösterilmez, seçim başlangıç gününe kayar.
  const startInMonth = programStartInMonth(month, calendar);
  const shownSelected = isBeforeProgram(selected, calendar) && startInMonth !== null ? startInMonth : selected;
  // Görülen hafta: ay değişip görülen gün o aydan değilse (ör. veri gelmeden) ayın varsayılan gününe düşülür.
  const viewInMonth = monthOf(view).year === month.year && monthOf(view).month === month.month ? view : defaultSelectedDay(month, today);
  const shownView = isBeforeProgram(viewInMonth, calendar) && startInMonth !== null ? startInMonth : viewInMonth;
  const selectedEvents = eventsByDay.get(shownSelected) ?? [];
  const selectedRecords = recordsByDay.get(shownSelected) ?? [];
  const selectedDay = calendar?.days.get(shownSelected) ?? null;
  // Kart görselleri yalnız gösterilen günün kayıtları için okunur (03 · GNL-4.1-T2 AC3).
  const selectedImages = useRecordImages(selectedRecords.map((record) => record.id));
  // Takvimde görselli günler küçük kapak görseliyle çizilir (yerel deneme): ayın kayıtlarının ilk görselleri.
  const monthImages = useRecordImages((current?.records ?? []).map((record) => record.id));
  const coverOf = (date: string): string | null => {
    for (const record of recordsByDay.get(date) ?? []) {
      const cover = monthImages.get(record.id)?.coverUri;
      if (cover) return cover;
    }
    return null;
  };
  // Program başlangıcı bir kez öğrenildiyse ay verisi beklenmez: ağ yavaşken (yenileme sürerken) yaprak aşağı
  // çekilince önceki aya geçilmiyordu. Başlangıç hiç bilinmiyorsa eskisi gibi ayın verisi beklenir.
  const previousEnabled =
    knownStart !== null ? knownStart < dateKey(month, 1) : current !== null && canGoToPreviousMonth(month, calendar);
  // Haftalık görünümde yalnız görülen haftası çizilir.
  const selectedDayNumber = Number(shownView.slice(8, 10));
  const selectedRow = Math.max(0, rows.findIndex((row) => row.includes(selectedDayNumber)));
  const visibleRows = expanded ? rows.map((_, index) => index) : [selectedRow];
  // Ayın ilk satırındaki Pazartesi: komşu ayın günleri de bu tarihten sayılarak soluk çizilir.
  const gridStart = addDays(dateKey(month, 1), -cells.findIndex((cell) => cell !== null));

  // Sayfa çevirme: takvim parmakla sağa sola itilir, bırakınca kayıp çıkar ve bir hafta (aylıkta bir ay)
  // ilerler ya da geri gider. Geri gidilemiyorsa takvim direnir ve yerine oturur.
  const canTurn = (delta: number) => delta > 0 || (expanded ? previousEnabled : previousWeekDay() !== null);
  const turnPage = (delta: number) => (expanded ? goToMonth(delta) : goToWeek(delta));
  // Dikey çevirme (yaprak) her görünümde ay değiştirir.
  const canTurnMonth = (delta: number) => !picking && (delta > 0 || previousEnabled);
  const { width: screenWidth } = useWindowDimensions();
  // Sürükleme işleyicileri bir kez kurulur; güncel durumu bu kutudan okur.
  // Yandaki sayfanın yönü: sürükleme hangi yöne başladıysa o yöndeki hafta/ay.
  const [peek, setPeek] = useState(1);
  const [turnAxis, setTurnAxis] = useState<'x' | 'y'>('x');
  const [pager] = useState(() => createPageTurner(setPeek, setTurnAxis));
  const turn = pager.turn;
  const lift = pager.lift;
  // Sayfa genişliği ölçülür: kaydırma eşiği ve komşu sayfanın yeri bundan hesaplanır.
  const [pageWidth, setPageWidth] = useState(() => screenWidth - 48);
  const W = pageWidth;
  // Sade kaydırma: takvim parmağı izler, gidilen hafta/ay yanından gelir. Kenara yaklaşan sayfa hafifçe solar.
  // Sade kaydırma (yatay): takvim parmağı izler, gidilen hafta/ay yanından gelir.
  const pageStyle = {
    opacity: turn.interpolate({ inputRange: [-W, 0, W], outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' }),
    transform: [{ translateX: turn }],
  };
  // Yaprak (dikey): kart üst kenarından, spiralden kalkar. Yukarı çekince öne katlanıp solar (sonraki ay);
  // aşağı çekince ters yöne eğilir (önceki ay). Ay değişince yeni yaprak hafifçe oturur.
  // Stiller bir kez kurulur: her çizimde yeni interpolasyon kurmak, ay değişirken çalışan native animasyonu kesip
  // yaprağı kalkık ya da görünmez bırakıyordu (iPhone'da takvim boş kaldı).
  const leafStyle = useMemo(
    () => ({
      opacity: lift.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.5, 0], extrapolate: 'clamp' }),
      transformOrigin: 'top' as const,
      transform: [
        { perspective: 900 },
        { rotateX: lift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '85deg'], extrapolate: 'clamp' }) },
      ],
    }),
    [lift],
  );
  // Önceki ay (aşağı çekince): bu ay yerinde durur, önceki ayın yaprağı spiralden aşağı inip üstüne kapanır.
  const dropStyle = useMemo(
    () => ({
      opacity: lift.interpolate({ inputRange: [-1, -0.08, 0], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
      transformOrigin: 'top' as const,
      transform: [
        { perspective: 900 },
        { rotateX: lift.interpolate({ inputRange: [-1, 0], outputRange: ['0deg', '88deg'], extrapolate: 'clamp' }) },
      ],
    }),
    [lift],
  );
  const previousMonth = addMonths(month, -1);
  // İnen yaprakta, ay değişince gösterilecek hafta (programın başladığı ayda başlangıç haftası).
  const previousDefault = defaultSelectedDay(previousMonth, today);
  const previousStart = programStartInMonth(previousMonth, calendar);
  const previousSelected = isBeforeProgram(previousDefault, calendar) && previousStart !== null ? previousStart : previousDefault;
  // Komşu sayfa bir sayfa genişliği (ve küçük bir ara) ötede durur, takvimle birlikte kayar.
  const nextStyle = {
    opacity: turn.interpolate({ inputRange: [-W, 0, W], outputRange: [1, 0.4, 1], extrapolate: 'clamp' }),
    transform: [{ translateX: Animated.add(turn, peek * (W + PAGE_GAP)) }],
  };

  // Katmanlı kayıtlar: ilk kayıt açık, altındakiler kapalı kat. Kaydırınca çizgiye çıkan kat açılır, kapalı kata
  // dokununca da açılır; açılan kat yukarı kaydırınca geri kapanmaz. Gün değişince yine yalnız ilk kat açık başlar.
  // "Bugün" çipi yalnız bugünden uzaklaşınca görünür: seçici açıkken, başka bir haftada ya da başka bir ayda.
  const awayFromToday =
    picking || (expanded ? monthOf(today).month !== month.month || monthOf(today).year !== month.year : mondayOf(shownView) !== mondayOf(today));
  useEffect(() => {
    pager.setState({
      canTurn,
      turnPage,
      canTurnMonth,
      turnMonth: goToMonth,
      expanded,
      expand: () => {
        if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
        setExpanded(true);
      },
      reduced,
      width: pageWidth,
    });
  });
  // Sayfa çevirme ipucu: takvim ilk kez yüklenince bir kez. Veri sonradan yeniden yüklense de başlamış ipucu iptal
  // olmaz; "gösterildi" ipucu oynayınca yazılır. Hareket azaltılmışsa gösterilmez.
  const calendarReady = current !== null;
  const hintStarted = useRef(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!calendarReady || reduced || hintStarted.current) return;
    hintStarted.current = true;
    AsyncStorage.getItem(TURN_HINT_KEY)
      .then((shown) => {
        if (shown !== null) return;
        hintTimer.current = setTimeout(() => {
          pager.hint();
          AsyncStorage.setItem(TURN_HINT_KEY, new Date().toISOString()).catch((error: unknown) => {
            console.warn('Günlük: ipucu durumu kaydedilemedi', error);
          });
        }, 900);
      })
      .catch((error: unknown) => console.warn('Günlük: ipucu durumu okunamadı', error));
  }, [calendarReady, reduced, pager]);
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );
  const [layers, setLayers] = useState({ day: '', scrolled: 0, tapped: 0 });
  const dayLayers = layers.day === shownSelected ? layers : { day: shownSelected, scrolled: 0, tapped: 0 };
  const openUpTo = Math.max(dayLayers.scrolled, dayLayers.tapped);
  const heights = useRef(new Map<string, number>());
  const listY = useRef(0);
  const recordsY = useRef(0);
  const viewport = useRef(0);

  const changeLayers = (next: { day: string; scrolled: number; tapped: number }) => {
    if (Math.max(next.scrolled, next.tapped) !== openUpTo && !reduced) LayoutAnimation.configureNext(LAYER_SPRING);
    setLayers(next);
  };

  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Takvim yaprağı hareketi (react-native-gesture-handler): sayfa kaydırması ve aşağı çekip yenileme, takvimde başlayan
  // bir çekişte bu hareketin başarısız olmasını bekler. PanResponder ile ScrollView yarışıyor, hızlı çekişte sayfa
  // kayıyor ya da yenileniyordu (iOS'ta RefreshControl'ün `enabled` ayarı da yok).
  // Parmak takvimdeyken sayfa yenilenmez: iOS'ta yenileme sayfanın üstten esnemesiyle tetiklenir, takvim tutulurken
  // esneme kapanır; yine de gelirse yenileme isteği yok sayılır. Yenileme bileşeni sökülmez (iOS'ta söküp takmak
  // sayfanın üst boşluğunu oynatıyordu).
  const [calendarTouch, setCalendarTouch] = useState(false);
  const calendarTouchRef = useRef(false);
  // Revize (Eda, 23 Aralık): tutamaç takvimin içinde; tutamaçtan başlayan çekişi takvim de algılıyor, aylık açılırken
  // önceki ayın yaprağını da indiriyordu, yaprak yarıda kalıyordu. Tutamaç tutulurken takvimin hareketi yok sayılır.
  const grabberTouchRef = useRef(false);
  const calendarPan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-10, 10],
    activeOffsetY: [-8, 8],
    onBegin: () => {
      calendarTouchRef.current = true;
      setCalendarTouch(true);
    },
    onFinalize: () => {
      calendarTouchRef.current = false;
      setCalendarTouch(false);
      // Bırakma olayı aynı anda işlenir; ardından yaprak boşta kaldıysa yerine oturur.
      setTimeout(pager.ensureRest, 60);
    },
    onActivate: () => pager.begin(),
    onUpdate: (event) => {
      if (grabberTouchRef.current) return;
      pager.move(event.translationX, event.translationY);
    },
    onDeactivate: (event) => {
      if (event.canceled || grabberTouchRef.current) pager.cancel();
      else pager.release(event.translationX, event.translationY, event.velocityX / 1000, event.velocityY / 1000);
    },
  });
  // Revize (Şükran, 23 Aralık): takvimin altındaki tutamaç. Aşağı sürükleyince aylık takvim açılır, yukarı sürükleyince
  // haftalığa döner. Kendi hareketi var: takvimin yaprak çevirme hareketinden önce yakalar (daha küçük eşik).
  const expandedRef = useRef(expanded);
  useEffect(() => {
    expandedRef.current = expanded;
  }, [expanded]);
  const grabberPan = usePanGesture({
    runOnJS: true,
    activeOffsetY: [-4, 4],
    onBegin: () => {
      grabberTouchRef.current = true;
    },
    onFinalize: () => {
      // Takvimin bırakma olayı aynı karede gelebilir; önce o okusun.
      requestAnimationFrame(() => {
        grabberTouchRef.current = false;
      });
    },
    onDeactivate: (event) => {
      if (event.canceled) return;
      const dy = event.translationY;
      const vy = event.velocityY / 1000;
      const open = dy > 24 || vy > 0.3;
      const close = dy < -24 || vy < -0.3;
      if ((open && !expandedRef.current) || (close && expandedRef.current)) {
        if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
        setExpanded(open);
      }
    },
  });
  // Günün içeriği (etkinlik ve kayıt listesi) sayfada nerede başlıyor; yapışkan şeritten gün seçilince oraya kayılır.
  const dayBlockY = useRef(0);
  // Takvim kartının alt kenarı: gün satırı ekrandan çıkınca yapışkan hafta şeridi belirir.
  const calendarBottom = useRef(Number.POSITIVE_INFINITY);
  const [stuck, setStuck] = useState(false);
  const updateStuck = () => {
    const next = scrollY.current > calendarBottom.current - STICKY_TRIGGER;
    if (next !== stuck) setStuck(next);
  };

  // Çizgiye çıkan katlar açılır. Sayfa daha fazla kaymıyorsa (içerik ekrana sığıyor ya da en alta gelindi)
  // kalan katlar da açılır; yoksa çizgiye hiç ulaşamayan kat kapalı kalır, altında boşluk görünür.
  const updateLayers = () => {
    const last = selectedRecords.length - 1;
    const atEnd = scrollY.current + viewport.current >= contentHeight.current - 1;
    let next = 0;
    if (atEnd) {
      next = Math.max(0, last);
    } else {
      const line = scrollY.current + viewport.current * OPEN_LINE_RATIO;
      let top = dayBlockY.current + listY.current + recordsY.current;
      for (let index = 0; index < last; index += 1) {
        top += (heights.current.get(selectedRecords[index].id) ?? ESTIMATED_HEIGHT) + LAYER_GAP;
        if (top > line) break;
        next = index + 1;
      }
    }
    // Açılan kat aynı günde geri kapanmaz. Kapanabilseydi en altta açılan kat içeriği uzatır, sayfa en altta olmaz,
    // kat kapanır, içerik kısalır, yine en altta olunur: kart sürekli açılıp kapanıp titrerdi.
    if (next > dayLayers.scrolled) changeLayers({ ...dayLayers, scrolled: next });
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
    updateLayers();
    updateStuck();
  };

  // Yapışkan şeritten gün seçilince (dokunarak ya da haftayı kaydırarak) sayfa o günün içeriğinin başına kayar;
  // içerik şeridin altında başlar.
  const showDayFromStrip = () => {
    scrollRef.current?.scrollTo({ y: Math.max(0, dayBlockY.current - STICKY_STRIP_SPACE), animated: !reduced });
  };
  const stripWeek = Array.from({ length: 7 }, (_, index) => addDays(mondayOf(shownSelected), index));
  const monthPrefix = dateKey(month, 1).slice(0, 7);

  const onOpenLayer = (id: string) => {
    const index = selectedRecords.findIndex((record) => record.id === id);
    if (index > openUpTo) changeLayers({ ...dayLayers, tapped: index });
  };

  const onMeasure = useCallback((id: string, height: number) => {
    heights.current.set(id, height);
  }, []);

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.screen}>
        <ScrollView
          requireToFail={calendarPan}
          // iOS: takvim çekilirken sayfa üstten esneyip birlikte inmesin.
          bounces={!calendarTouch}
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_width: number, height: number) => {
            contentHeight.current = height;
            updateLayers();
          }}
          onLayout={(event: LayoutChangeEvent) => {
            viewport.current = event.nativeEvent.layout.height;
          }}
          contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
          refreshControl={
            // Takvim yaprağı aşağı çekilirken sayfa yenilenmesin. Android'de yenileme ayrı bir native katman, hareket
            // paketinin sarmalayıcısıyla takvimi bekler. iOS'ta yenileme sayfa kaydırmasının parçası (kaydırma zaten
            // takvimi bekliyor); sarmalayıcı orada aşağı çekişi takvimden önce alıyordu.
            Platform.OS === 'android' ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                requireToFail={calendarPan}
                colors={[RENK.metin]}
              />
            ) : (
              <NativeRefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  if (!calendarTouchRef.current) onRefresh();
                }}
                tintColor={RENK.metin}
              />
            )
          }
        >
          <TodayRefreshProvider token={refreshToken}>
          {/* BUGÜN (revizyon task 04): bölümler sırasıyla selamlama (05), takvim (06), son kaldığın nokta (07),
              bugünü kaydet (08), durum (09), kazanımlar (10). Her bölüm src/today/TodaySection ile kendi yükleniyor
              ve hata durumunu taşır; gösterecek bir şeyi olmayan bölüm yer kaplamaz. */}
          {/* 05 · Selamlama: ekranın başlığı da budur (ayrı "Bugün" başlığı ve tarih yok; tarih takvimde görünür).
              Zil ve profil selamlamanın sağında durur. */}
          <GreetingSection />

          {membership === 'passive' && kullanici ? <PassiveNotice userId={kullanici.id} /> : null}

          {/* Revize (Şükran, 22 Aralık): takvim duvar takvimi gibi. Kart bir yapraktır: yukarı çekince spiralden kalkar
              ve sonraki ay gelir, aşağı çekince önceki ay. Yana kaydırınca hafta (aylıkta ay) değişir. Yaprak kalkınca
              arkadaki sayfa görünür; spiral yerinde kalır. */}
          <View
            style={styles.calendarStack}
            onLayout={(event: LayoutChangeEvent) => {
              const { y, height } = event.nativeEvent.layout;
              calendarBottom.current = y + height;
              updateStuck();
            }}
          >
          {/* Android'de gölge ayrı, sabit katmanda (yaprak dönerken gölgesi dönmesin). iOS'ta yaprağın üstüne binen
              hiçbir katman yok: 3B dönüşte iOS kardeş katmanları derinliğe göre sıralıyor, arka katman yaprağı örtüyordu. */}
          {Platform.OS === 'android' ? <View pointerEvents="none" style={styles.calendarShadow} /> : null}
          {/* Hareket dönmeyen bir kapta dinlenir: yaprak çekildikçe döndüğü için onun koordinatları da dönüyor,
              yukarı çekiş aşağı gibi okunuyordu. */}
          <GestureDetector gesture={calendarPan}>
          <View style={styles.leaf}>
          <Animated.View
            style={[styles.calendarCard, Platform.OS === 'ios' && styles.leafShadowIOS, leafStyle]}
          >
            <View style={styles.monthRow}>
              {/* Yıl küçük üst satırda, ay büyük: başlık bir sayfa başlığı gibi okunur; yanındaki şeftali rozet dokunulabilir
                  olduğunu gösterir ve seçici açıkken döner. */}
              <Pressable
                testID="calendar-date-picker"
                onPress={() => {
                  if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
                  setPicking((value) => !value);
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${formatMonthTitle(month)}, ay ve yıl seç`}
                accessibilityState={{ expanded: picking }}
                style={({ pressed }) => [styles.monthTrigger, pressed && styles.togglePressed]}
              >
                <Text style={styles.yearCaption}>{picking ? 'AY SEÇ' : month.year}</Text>
                {/* Dokunulabilirliği ok yerine ayın altındaki turuncu çizgi gösterir; seçici açıkken çizgi ay boyunca uzar. */}
                <View style={styles.monthLine}>
                  <Text style={styles.monthName}>{MONTHS[month.month - 1]}</Text>
                  <View style={[styles.accent, picking && styles.accentOpen]} />
                </View>
              </Pressable>
              <View style={styles.monthActions}>
                {awayFromToday ? (
                  <Pressable
                    testID="calendar-today"
                    onPress={() => {
                      if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
                      setPicking(false);
                      jumpTo(today);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Bugüne dön"
                    style={({ pressed }) => [styles.todayChip, pressed && styles.togglePressed]}
                  >
                    <Text style={styles.todayText}>Bugün</Text>
                  </Pressable>
                ) : null}
                {picking ? null : (
                  <Pressable
                    testID="calendar-toggle"
                    onPress={() => {
                      if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
                      setExpanded((value) => !value);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={expanded ? 'Haftalık görünüme dön' : 'Aylık takvimi aç'}
                    accessibilityState={{ expanded }}
                    style={({ pressed }) => [styles.expandButton, pressed && styles.togglePressed]}
                  >
                    <View style={expanded ? styles.chevronUp : null}>
                      <Icon name="chevron-down" color={RENK.metin} size={18} />
                    </View>
                  </Pressable>
                )}
              </View>
            </View>
            {picking ? (
              <MonthYearPicker
                month={month}
                today={today}
                programStart={knownStart}
                onSelect={(next) => {
                  if (!reduced) LayoutAnimation.configureNext(LAYER_SPRING);
                  setPicking(false);
                  setExpanded(true);
                  setMonth(next);
                  setView(defaultSelectedDay(next, today));
                }}
              />
            ) : (
            <View style={styles.pager}>
            {turnAxis === 'x' && canTurn(peek) ? (
              <Animated.View pointerEvents="none" style={[styles.neighborPage, nextStyle]}>
                <NeighborPage expanded={expanded} month={month} selected={shownView} delta={peek} />
              </Animated.View>
            ) : null}
            <Animated.View
              onLayout={(event: LayoutChangeEvent) => {
                const next = Math.round(event.nativeEvent.layout.width);
                if (next > 0 && next !== pageWidth) setPageWidth(next);
              }}
              style={pageStyle}
              accessible
              accessibilityLabel={expanded ? 'Aylık takvim' : 'Haftalık takvim'}
              accessibilityHint="Yana kaydırınca hafta, yukarı aşağı çekince ay değişir"
              accessibilityActions={[
                { name: 'increment', label: expanded ? 'Sonraki ay' : 'Sonraki hafta' },
                { name: 'decrement', label: expanded ? 'Önceki ay' : 'Önceki hafta' },
              ]}
              onAccessibilityAction={(event: AccessibilityActionEvent) => {
                const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
                if (canTurn(delta)) turnPage(delta);
              }}
            >
            <View style={styles.weekRow}>
              {WEEKDAY_HEADERS.map((weekday) => (
                <Text key={weekday} style={styles.weekday}>
                  {weekday}
                </Text>
              ))}
            </View>
            {visibleRows.map((rowIndex) => (
              <View key={`${expanded ? 'm' : 'w'}-${rowIndex}`} style={styles.weekRow}>
                {rows[rowIndex].map((day, columnIndex) => {
                  const date = day === null ? addDays(gridStart, rowIndex * 7 + columnIndex) : dateKey(month, day);
                  // Komşu ayın günleri soluk çizilir, dokununca o aya geçilir. Program öncesi günler soluk ve seçilemez
                  // (yerel deneme: AC6 "gösterilmez" diyor, PO kararı gerekir).
                  const beforeProgram = isBeforeProgram(date, calendar);
                  if (day === null || beforeProgram) {
                    return (
                      <DayCell
                        key={columnIndex}
                        day={Number(date.slice(8, 10))}
                        date={date}
                        eventCount={0}
                        recordCount={0}
                        isToday={date === today}
                        isPast={date < today}
                        isSelected={false}
                        muted={day === null}
                        disabled={beforeProgram}
                        onPress={() => jumpTo(date)}
                      />
                    );
                  }
                  return (
                    <DayCell
                      key={columnIndex}
                      day={day}
                      date={date}
                      eventCount={eventsByDay.get(date)?.length ?? 0}
                      recordCount={recordsByDay.get(date)?.length ?? 0}
                      isToday={date === today}
                      isPast={date < today}
                      isSelected={date === shownSelected}
                      coverUri={coverOf(date)}
                      missed={date < today && calendar?.days.get(date)?.status === 'missed'}
                      onPress={() => {
                        setSelected(date);
                        setView(date);
                      }}
                    />
                  );
                })}
              </View>
            ))}
            </Animated.View>
            </View>
            )}
            {picking ? null : (
              <GestureDetector gesture={grabberPan}>
                <View
                  testID="calendar-grabber"
                  style={styles.grabberArea}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <View style={styles.grabber} />
                </View>
              </GestureDetector>
            )}
          </Animated.View>
          </View>
          </GestureDetector>
          {/* Arkadaki sayfanın kenarı: yaprağın altından görünür, yaprakla üst üste binmez. */}
          <View pointerEvents="none" style={styles.backSheet} />
          {!picking && previousEnabled ? (
            <Animated.View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              style={[styles.calendarCard, styles.dropLeaf, dropStyle]}
            >
              <View style={styles.monthRow}>
                <View style={styles.monthTrigger}>
                  <Text style={styles.yearCaption}>{previousMonth.year}</Text>
                  <View style={styles.monthLine}>
                    <Text style={styles.monthName}>{MONTHS[previousMonth.month - 1]}</Text>
                    <View style={styles.accent} />
                  </View>
                </View>
                <View style={styles.monthActions}>
                  <View style={styles.todayChip}>
                    <Text style={styles.todayText}>Bugün</Text>
                  </View>
                  <View style={styles.expandButton}>
                    <View style={expanded ? styles.chevronUp : null}>
                      <Icon name="chevron-down" color={RENK.metin} size={18} />
                    </View>
                  </View>
                </View>
              </View>
              <NeighborPage
                expanded={expanded}
                month={previousMonth}
                selected={previousSelected}
                delta={0}
              />
            </Animated.View>
          ) : null}
          <View pointerEvents="none" style={styles.spiral} importantForAccessibility="no-hide-descendants">
            {Array.from({ length: SPIRAL_RINGS }, (_, index) => (
              <View key={index} style={styles.ring} />
            ))}
          </View>
          </View>

          <Legend />

          {/* Sıra revizyondaki gibi (task 04): son kaldığın nokta (R · T-06), bugünü kaydet (R · T-07), durum, günün
              kazanımları (R · T-09). T-09 kendi PR'ında bu yere eklenir. */}

          {/* 07 · Son kaldığın nokta (R · T-06): taslak yoksa yer kaplamaz. */}
          <DraftSection userId={membership === 'active' ? (kullanici?.id ?? null) : null} />

          {/* 08 · Bugünün sayfası (R · T-07): bugün kayıt varsa yer kaplamaz; program dışı günde yalnız metin değişir. */}
          <RecordTodaySection today={today} canRecord={membership === 'active'} />

          {/* 09 · Durum: sprint kartı (R · T-04); görev kartı R · T-04b ile gelir. Seri kartı yok (seri Profil'de). */}
          <StatusSection />

          <View
            onLayout={(event: LayoutChangeEvent) => {
              dayBlockY.current = event.nativeEvent.layout.y;
            }}
          >
          {current === null && !loading && failed ? (
            <StatusMessage
              testID="calendar-error"
              title="Günlüğün yüklenemedi"
              body="Bağlantını kontrol edip tekrar dene."
              actionLabel="Tekrar dene"
              onAction={reload}
            />
          ) : current === null ? (
            <ActivityIndicator
              testID="calendar-loading"
              color={RENK.metin}
              accessibilityLabel="Günlük yükleniyor"
              style={styles.loading}
            />
          ) : selectedEvents.length === 0 && selectedRecords.length === 0 ? (
            // Kayıtsız program günü: mesaj, "Kayıt oluştur" yok (kayıt formu tarihi bugüne sabit, GNL-4.5 AC2).
            // Program dışı ya da gelecek gün: liste açılmaz (GNL-4.5 AC3). Durum okunamadıysa "Henüz kaydın yok."
            // Hiç kaydı olmayan kişiye program dışı günde de "Henüz kaydın yok." (AC6, PO 16 Aralık).
            selectedDay?.status === 'missed' ? (
              <Text testID="calendar-missed" style={styles.emptyDay}>
                {MISSED_DAY_MESSAGE}
              </Text>
            ) : shownSelected > today ? (
              // Gelecek gün: ileri tarihli etkinlikler burada görünür; kayıt yine bugüne bırakılır (yerel deneme).
              <Text testID="calendar-upcoming" style={styles.emptyDay}>
                Bu gün için planlı etkinlik yok.
              </Text>
            ) : selectedDay === null || (selectedDay.status === 'off_program' && current.anyRecord === false) ? (
              <Text testID="calendar-empty" style={styles.emptyDay}>
                Henüz kaydın yok.
              </Text>
            ) : null
          ) : (
            <View
              style={styles.list}
              onLayout={(event: LayoutChangeEvent) => {
                listY.current = event.nativeEvent.layout.y;
              }}
            >
              {selectedEvents.map((event) => (
                <EventCard
                  key={`event-${event.id}`}
                  event={event}
                  attendance={current.attendance?.get(event.id) ?? null}
                />
              ))}
              {selectedDay?.status === 'missed' && selectedRecords.length === 0 ? (
                <Text testID="calendar-missed" style={styles.emptyDay}>
                  {MISSED_DAY_MESSAGE}
                </Text>
              ) : null}
              {selectedRecords.length > 0 ? (
                <View
                  onLayout={(event: LayoutChangeEvent) => {
                    recordsY.current = event.nativeEvent.layout.y;
                  }}
                >
                  {selectedRecords.map((record, index) => (
                    <LayeredRecordCard
                      key={record.id}
                      record={record}
                      images={selectedImages.get(record.id)}
                      first={index === 0}
                      folded={index > openUpTo}
                      afterFolded={index - 1 > openUpTo}
                      onMeasure={onMeasure}
                      onOpen={onOpenLayer}
                      onPress={(item: RecordSummary) => router.push({ pathname: '/my-records/[id]', params: { id: item.id } })}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          )}
          </View>

          {/* 28 · QR ile katılım: revize (Şükran, 22 Aralık) ile kart kalktı; QR üstte zilin yanında (HeaderActions). */}
          </TodayRefreshProvider>
        </ScrollView>

        {/* Yapışkan hafta şeridi: takvimin gün satırı ekrandan çıkınca üstte kalır. Sağa sola kaydırınca hafta değişir,
            güne dokununca sayfa o günün içeriğine kayar. Ay başlığı, spiral ve aylık görünüm yalnız kartta. */}
        <StickyWeekStrip
          visible={stuck}
          reduced={reduced}
          canTurn={(delta) => delta > 0 || previousWeekDay() !== null}
          onTurn={(delta) => {
            goToWeek(delta);
            showDayFromStrip();
          }}
        >
          {stripWeek.map((date) => {
            const inMonth = date.startsWith(monthPrefix);
            const beforeProgram = isBeforeProgram(date, calendar);
            return (
              <DayCell
                key={date}
                day={Number(date.slice(8, 10))}
                date={date}
                eventCount={inMonth ? (eventsByDay.get(date)?.length ?? 0) : 0}
                recordCount={inMonth ? (recordsByDay.get(date)?.length ?? 0) : 0}
                isToday={date === today}
                isPast={date < today}
                isSelected={date === shownSelected}
                coverUri={inMonth ? coverOf(date) : null}
                missed={inMonth && date < today && calendar?.days.get(date)?.status === 'missed'}
                disabled={beforeProgram}
                onPress={() => {
                  jumpTo(date);
                  showDayFromStrip();
                }}
              />
            );
          })}
        </StickyWeekStrip>
        </View>
      </SafeAreaView>
    </TabScene>
  );
}

/** "2026-12-17" + 7 → "2026-12-24" (UTC ile, saat dilimi kayması olmadan). */
function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Kayıt bırakılmamış program gününe dokununca (GNL-4.5 AC2, GNL-4.6 AC2). */
type PageTurnState = {
  canTurn: (delta: number) => boolean;
  turnPage: (delta: number) => void;
  canTurnMonth: (delta: number) => boolean;
  turnMonth: (delta: number) => void;
  /** Haftalık görünümde aşağı çekiş aylık takvimi açar (Revize, Şükran 23 Aralık). */
  expanded: boolean;
  expand: () => void;
  reduced: boolean;
  width: number;
};

/**
 * Takvim sayfasını parmakla çevirme. Hareketi ekran react-native-gesture-handler ile yakalar, olayları buraya verir.
 * İşleyiciler bir kez kurulur, güncel durumu `setState` ile alır. `turn` yatay kaymadır; görünüm dönüş ve saydamlığı
 * bundan türetir.
 */
/** `onPeek`: sürükleme yönü değişince çağrılır; yandaki sayfa o yöndeki haftayı/ayı gösterir. */
function createPageTurner(onPeek: (delta: number) => void, onAxis: (axis: 'x' | 'y') => void) {
  const turn = new Animated.Value(0);
  // Revize (Şükran, 22 Aralık): duvar takvimi gibi dikey çevirme. Yukarı çekince sayfa üst kenarından kalkar
  // (lift 0 → 1) ve sonraki hafta/ay görünür; aşağı çekince önceki sayfa üstten iner (lift 0 → -1).
  const lift = new Animated.Value(0);
  let axis: 'x' | 'y' | null = null;
  // Hareket başladığında takvim aylık mıydı: çekiş sürerken görünüm değişirse bırakış yanlış işe (ay çevirme) dönmesin.
  let startExpanded = false;
  // Yaprak çevirme ya da sayfa kaydırma animasyonu sürüyor mu (bitince yerine oturmayı o yapar).
  let busy = false;
  let state: PageTurnState = {
    canTurn: () => false,
    turnPage: () => undefined,
    canTurnMonth: () => false,
    turnMonth: () => undefined,
    expanded: false,
    expand: () => undefined,
    reduced: false,
    width: 390,
  };
  let peek = 0;

  const settle = () => Animated.spring(turn, { toValue: 0, damping: 18, stiffness: 260, useNativeDriver: true }).start();
  // Yarıda kesilen bir yaprak animasyonu yaprağı kalkık bırakmasın: bitmezse yerine oturtulur.
  const restLift = ({ finished }: { finished: boolean }) => {
    if (!finished) lift.setValue(0);
  };
  const settleLift = () =>
    Animated.spring(lift, { toValue: 0, damping: 18, stiffness: 260, overshootClamping: true, useNativeDriver: true }).start(restLift);

  const finishLift = (delta: number) => {
    const { canTurnMonth, turnMonth, reduced } = state;
    if (!canTurnMonth(delta)) {
      settleLift();
      return;
    }
    if (reduced) {
      lift.setValue(0);
      turnMonth(delta);
      pageTurnHaptic();
      return;
    }
    // İleri: bu yaprak kalkar, ay değişir, yeni yaprak hafif eğimden oturur.
    // Geri: önceki ayın yaprağı inip kapanır; kapandığı an ay değişir (görüntü aynı kalır).
    busy = true;
    Animated.timing(lift, {
      toValue: delta,
      duration: 170,
      easing: delta > 0 ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      busy = false;
      turnMonth(delta);
      pageTurnHaptic();
      if (delta < 0) {
        // İnen yaprak, alttaki takvim önceki aya çizilene dek yerinde kalır; yoksa bir an eski ay görünüyordu.
        requestAnimationFrame(() => requestAnimationFrame(() => lift.setValue(0)));
        return;
      }
      // Yeni ay çizildikten sonra yaprak oturur; aynı karede başlarsa ağır çizim animasyonu kesiyordu.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          lift.setValue(0.12);
          Animated.timing(lift, { toValue: 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(restLift);
        }),
      );
    });
  };

  const finishTurn = (delta: number) => {
    const { canTurn, turnPage, reduced, width } = state;
    if (!canTurn(delta)) {
      settle();
      return;
    }
    if (reduced) {
      turn.setValue(0);
      turnPage(delta);
      pageTurnHaptic();
      return;
    }
    // Takvim kayıp çıkar, yanından gelen sayfa yerine oturur. Gelen sayfa zaten gidilen haftadır/aydır: gerçek takvim
    // onun yerine geçer, geçişte zıplama olmaz.
    busy = true;
    Animated.timing(turn, {
      toValue: -delta * (width + PAGE_GAP),
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      busy = false;
      turnPage(delta);
      turn.setValue(0);
      peek = 0;
      pageTurnHaptic();
    });
  };

  // İlk açılış ipucu: takvim bir kez hafifçe sola kayar, yanında sonraki haftanın kenarı görünür, sonra geri gelir.
  const hint = () => {
    if (peek !== 1) {
      peek = 1;
      onPeek(1);
    }
    Animated.sequence([
      Animated.timing(turn, { toValue: -state.width * 0.18, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(180),
      Animated.spring(turn, { toValue: 0, damping: 14, stiffness: 170, useNativeDriver: true }),
    ]).start();
  };

  // Hareket olayları (takvimdeki pan hareketinden): kaydırma ve hız piksel / piksel-ms cinsinden.
  const begin = () => {
    axis = null;
    startExpanded = state.expanded;
  };
  const move = (dx: number, dy: number) => {
    if (axis === null) {
      // İlk güncelleme (0, 0) gelebiliyor: yön ancak belirgin bir hareket olunca seçilir.
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      onAxis(axis);
    }
    if (axis === 'y') {
      const direction = dy < 0 ? 1 : -1;
      const progress = Math.max(-1, Math.min(1, -dy / LIFT_DISTANCE));
      // Haftalıkta aşağı çekiş yaprağı çevirmez, bırakınca aylık takvim açılır: yaprak yalnız hafifçe esner.
      if (!startExpanded && direction < 0) {
        lift.setValue(progress * 0.15);
        return;
      }
      lift.setValue(state.canTurnMonth(direction) ? progress : progress * 0.25);
      return;
    }
    const direction = dx < 0 ? 1 : -1;
    if (direction !== peek) {
      peek = direction;
      onPeek(direction);
    }
    // Gidilemeyen yöne çekince sayfa ağırlaşır.
    turn.setValue(state.canTurn(direction) ? dx : dx * 0.25);
  };
  const release = (dx: number, dy: number, vx: number, vy: number) => {
    if (axis === null) axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
    if (axis === 'y') {
      const lifted = Math.abs(dy) > 36 || Math.abs(vy) > 0.35;
      if (dy > 0 && !startExpanded) {
        settleLift();
        if (lifted && !state.expanded) state.expand();
        return;
      }
      if (!lifted || dy === 0) settleLift();
      else finishLift(dy < 0 ? 1 : -1);
      return;
    }
    const passed = Math.abs(dx) > 64 || Math.abs(vx) > 0.45;
    if (!passed || dx === 0) settle();
    else finishTurn(dx < 0 ? 1 : -1);
  };
  const cancel = () => {
    settle();
    settleLift();
  };
  // Revize (Eda/Ahmet, 23 Aralık): iOS'ta hareket bırakma olayı gelmeden bitebiliyor, yaprak yarı kalkık kalıyordu.
  // Parmak kalkınca çevirme animasyonu yoksa yaprak ve sayfa her durumda yerine oturur.
  const ensureRest = () => {
    if (!busy) cancel();
  };

  return {
    turn,
    lift,
    hint,
    begin,
    move,
    release,
    cancel,
    ensureRest,
    setState: (next: PageTurnState) => {
      state = next;
    },
  };
}

/** Günün haftasının Pazartesi'si. */
function mondayOf(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

const MISSED_DAY_MESSAGE = 'Bu gün kayıt bırakmadın.';

function groupByDay<T>(items: T[], dayOf: (item: T) => string): Map<string, T[]> {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const day = dayOf(item);
    byDay.set(day, [...(byDay.get(day) ?? []), item]);
  }
  return byDay;
}

type DayCellProps = {
  day: number;
  date: string;
  eventCount: number;
  recordCount: number;
  isToday: boolean;
  /** Bugünden önceki gün; içeriği olmayan gelecek günler soluk görünür. */
  isPast: boolean;
  isSelected: boolean;
  /** Komşu ayın günü: en soluk tonda çizilir. */
  muted?: boolean;
  /** Seçilemez (program öncesi). */
  disabled?: boolean;
  /** Günün kayıtlarından ilk görsel: varsa gün kapak görseliyle, tarih sağ altta küçük çizilir. */
  coverUri?: string | null;
  /**
   * Kaçırılan program günü (task 06): geçmiş bir program gününde kayıt yok. Kesik çizgili çerçeveyle çizilir; program dışı
   * günler (hafta sonu, tatil) ve henüz bitmemiş bugün kaçırılmış sayılmaz.
   */
  missed?: boolean;
  onPress: () => void;
};

function DayCell({
  day,
  date,
  eventCount,
  recordCount,
  isToday,
  isPast,
  isSelected,
  muted = false,
  disabled = false,
  coverUri = null,
  missed = false,
  onPress,
}: DayCellProps) {
  const faded = muted || disabled || (!isPast && !isToday && eventCount === 0 && recordCount === 0);
  // Renk tek başına anlam taşımaz: bugün = halka + kalın yazı, seçili = dolgu, kayıt/etkinlik = nokta + ekran okuyucu etiketi.
  const label = [
    formatDayMonth(date),
    recordCount > 0 ? `${recordCount} kayıt` : null,
    missed ? 'kayıt bırakılmadı' : null,
    eventCount > 0 ? `${eventCount} etkinlik` : null,
    isToday ? 'bugün' : null,
    isSelected ? 'seçili' : null,
    disabled ? 'program öncesi' : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected, disabled }}
      style={styles.cell}
    >
      {coverUri ? (
        // Görselli gün: kapak hafif eğik bir fotoğraf gibi durur, tarih sağ altta küçük etikette okunur kalır.
        <View style={styles.coverStage}>
          <View
            style={[
              styles.coverBox,
              { transform: [{ rotate: COVER_TILTS[day % COVER_TILTS.length] }] },
              isToday && !isSelected && styles.coverToday,
              isSelected && styles.coverSelected,
            ]}
          >
            <Image source={{ uri: coverUri }} style={styles.coverImage} />
          </View>
          <View style={[styles.coverDate, isSelected && styles.coverDateSelected]}>
            <Text style={[styles.coverDateText, isSelected && styles.dayNumberSelected]}>{day}</Text>
          </View>
          {eventCount > 0 ? <View style={[styles.dot, styles.coverDot]} /> : null}
        </View>
      ) : (
      <>
      {/* Kaydı olan gün şeftali zeminli; seçili gün siyah zemin + turuncu çerçeve; bugün çerçeveli. Etkinlik varsa kahverengi
          nokta (seçiliyken beyaz) günün içinde, rakamın altında durur. */}
      <View
        style={[
          styles.dayBox,
          recordCount > 0 && styles.dayBoxRecord,
          missed && !isSelected && styles.dayBoxMissed,
          isToday && !isSelected && styles.dayBoxToday,
          isSelected && styles.dayBoxSelected,
        ]}
      >
        <Text style={[styles.dayNumber, faded && styles.dayNumberFaded, muted && styles.dayNumberMuted, (isSelected || recordCount > 0) && styles.dayNumberStrong, isSelected && styles.dayNumberSelected]}>
          {day}
        </Text>
        {eventCount > 0 ? <View style={[styles.dot, styles.dayDot, isSelected && styles.dotSelected]} /> : null}
        {/* Renk tek başına anlam taşımasın: kayıt bırakılan gün köşede ✓ rozeti de taşır. */}
        {recordCount > 0 && !isSelected ? (
          <View style={styles.checkBadge}>
            <Icon name="check" color="#FFFFFF" size={9} bold />
          </View>
        ) : null}
      </View>
      </>
      )}
    </Pressable>
  );
}

/**
 * Takvim kayarken yanından gelen sayfa: gidilecek haftanın (aylıkta ayın) yalnız gün numaraları. Veri beklemez, tarihten
 * hesaplanır; kayma bitince gerçek takvim aynı yere gelir.
 */
type MonthData = Awaited<ReturnType<typeof fetchMonthData>>;

// Sonuç hangi aya ait olduğunu da taşır; ay değişince eski ayın verisi yenisi gelene dek gösterilmez.
async function fetchMonthData(month: MonthRef) {
  const monthKey = `${month.year}-${month.month}`;
  // Günlerin program durumu okunamazsa takvim yine açılır: program öncesi kısıtı, "Gün N" ve "Bu gün kayıt
  // bırakmadın" gösterilmez, hata kaydedilir.
  // Katılım okunamazsa etkinlik kartları etiketsiz açılır (GNL-4.6-T1).
  // Hiç kayıt olup olmadığı okunamazsa program dışı gün eskisi gibi boş kalır.
  const [events, records, calendar, attendance, anyRecord] = await Promise.all([
    fetchEvents(month),
    fetchMonthRecords(month),
    fetchEntryCalendar(month).catch((error: unknown) => {
      console.error('Günlük: takvim durumu okunamadı', error);
      return null;
    }),
    fetchEventAttendance(month).catch((error: unknown) => {
      console.error('Günlük: etkinlik katılımı okunamadı', error);
      return null;
    }),
    hasAnyRecord().catch((error: unknown) => {
      console.error('Günlük: kayıt varlığı okunamadı', error);
      return null;
    }),
  ]);
  return { monthKey, events, records, calendar, attendance, anyRecord };
}

function NeighborPage({ expanded, month, selected, delta }: { expanded: boolean; month: MonthRef; selected: string; delta: number }) {
  let rows: { date: string; muted: boolean }[][];
  if (expanded) {
    const next = addMonths(month, delta);
    const cells = buildMonthCells(next);
    const start = addDays(dateKey(next, 1), -cells.findIndex((cell) => cell !== null));
    rows = Array.from({ length: cells.length / 7 }, (_, row) =>
      cells.slice(row * 7, row * 7 + 7).map((cell, column) => ({ date: addDays(start, row * 7 + column), muted: cell === null })),
    );
  } else {
    const start = addDays(mondayOf(selected), delta * 7);
    rows = [Array.from({ length: 7 }, (_, column) => ({ date: addDays(start, column), muted: false }))];
  }
  return (
    <>
      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((weekday) => (
          <Text key={weekday} style={styles.weekday}>
            {weekday}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row[0].date} style={styles.weekRow}>
          {row.map((cell) => (
            <View key={cell.date} style={styles.cell}>
              <View style={styles.dayBox}>
                <Text style={[styles.dayNumber, cell.muted && styles.dayNumberMuted]}>{Number(cell.date.slice(8, 10))}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

/**
 * Bugün sayfası aşağı kaydırılınca üstte kalan hafta şeridi (yerel deneme). Takvimin yalnız gün satırıdır; hafta,
 * şerit sola itilince ileri, sağa itilince geri gider. Gidilemeyen yöne (program öncesi) çekince ağırlaşıp yerine döner.
 */
function StickyWeekStrip({
  visible,
  reduced,
  canTurn,
  onTurn,
  children,
}: {
  visible: boolean;
  reduced: boolean;
  canTurn: (delta: number) => boolean;
  onTurn: (delta: number) => void;
  children: ReactNode;
}) {
  const [shown] = useState(() => new Animated.Value(0));
  const width = useWindowDimensions().width;
  const [slider] = useState(createWeekSlider);
  const slide = slider.slide;
  useEffect(() => {
    slider.setState({ canTurn, onTurn, reduced, width });
  });

  useEffect(() => {
    Animated.timing(shown, {
      toValue: visible ? 1 : 0,
      duration: reduced ? 0 : 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [visible, reduced, shown]);

  const [stripHeight, setStripHeight] = useState(STICKY_STRIP_FALLBACK_HEIGHT);
  const blurTarget = useBlurTarget();
  // Alt bardaki gibi: Android'de gerçek bulanıklık yalnız hedef varken olur; yoksa yarı saydam kalır.
  const androidBlur =
    Platform.OS === 'android'
      ? blurTarget
        ? ({ blurTarget, blurMethod: 'dimezisBlurViewSdk31Plus' } as const)
        : ({ blurMethod: 'none' } as const)
      : {};
  const blurHeight = STICKY_STRIP_TOP + stripHeight * STRIP_BLUR_TO;

  return (
    <>
    {/* Şeridin üstündeki boşluk: arkadan kayan içerik bulanıklaşır (alt barın tersi). Bulanıklık ekranın üstünde en
        güçlü, şeridin ortasına doğru üst üste binen ince katmanlarla azalır; alt kenarı şeridin arkasında kalır. */}
    <Animated.View pointerEvents="none" style={[styles.stickyBackdrop, { height: blurHeight, opacity: shown }]}>
      {STRIP_BLUR_BANDS.map((start) => (
        <BlurView
          key={start}
          pointerEvents="none"
          intensity={STRIP_BLUR_STEP}
          tint="light"
          style={[styles.stickyBackdropBand, { height: blurHeight * (1 - start) }]}
          {...androidBlur}
        />
      ))}
    </Animated.View>
    <Animated.View
      onLayout={(event: LayoutChangeEvent) => setStripHeight(event.nativeEvent.layout.height)}
      pointerEvents={visible ? 'box-none' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.stickyStrip,
        {
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
        },
      ]}
    >
      <View
        {...slider.panHandlers}
        accessible
        accessibilityLabel="Hafta"
        accessibilityHint="Sağa ya da sola kaydırarak haftayı değiştir"
        accessibilityActions={[
          { name: 'increment', label: 'Sonraki hafta' },
          { name: 'decrement', label: 'Önceki hafta' },
        ]}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
          if (canTurn(delta)) onTurn(delta);
        }}
        style={styles.stickyClip}
      >
        <Animated.View style={{ transform: [{ translateX: slide }] }}>
          <View style={styles.weekRow}>
            {WEEKDAY_HEADERS.map((weekday) => (
              <Text key={weekday} style={[styles.weekday, styles.stickyWeekday]}>
                {weekday}
              </Text>
            ))}
          </View>
          <View style={styles.weekRow}>{children}</View>
        </Animated.View>
      </View>
    </Animated.View>
    </>
  );
}

/** Şeridin ekranın üstünden uzaklığı (styles.stickyStrip.top ile aynı). */
const STICKY_STRIP_TOP = 6;
/** Şerit ölçülene kadar kullanılan yükseklik. */
const STICKY_STRIP_FALLBACK_HEIGHT = 80;
/** Bulanıklığın bittiği yer: şeridin üstten yarısı; bitiş çizgisi şeridin arkasında görünmez kalır. */
const STRIP_BLUR_TO = 0.5;
/** Katmanların bittiği yükseklik oranı (0 = en alt); her katman STRIP_BLUR_STEP kadar ekler, üst en bulanık. */
const STRIP_BLUR_BANDS = [0, 0.35, 0.65];
const STRIP_BLUR_STEP = 5;

type WeekSliderState = {
  canTurn: (delta: number) => boolean;
  onTurn: (delta: number) => void;
  reduced: boolean;
  width: number;
};

/** Yapışkan şeridin kaydırması: işleyiciler bir kez kurulur, güncel durumu `setState` ile alır (createPageTurner gibi). */
function createWeekSlider() {
  const slide = new Animated.Value(0);
  let state: WeekSliderState = { canTurn: () => false, onTurn: () => undefined, reduced: false, width: 390 };
  const back = () => Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 260, useNativeDriver: true }).start();

  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_event, gesture) => {
      const delta = gesture.dx < 0 ? 1 : -1;
      slide.setValue(state.canTurn(delta) ? gesture.dx : gesture.dx * 0.25);
    },
    onPanResponderRelease: (_event, gesture) => {
      const delta = gesture.dx < 0 ? 1 : -1;
      const passed = Math.abs(gesture.dx) > 56 || Math.abs(gesture.vx) > 0.45;
      if (!passed || gesture.dx === 0 || !state.canTurn(delta)) {
        back();
        return;
      }
      if (state.reduced) {
        slide.setValue(0);
        state.onTurn(delta);
        pageTurnHaptic();
        return;
      }
      // Eski hafta itildiği yönde çıkar, yenisi karşı kenardan girer.
      const { width } = state;
      Animated.timing(slide, { toValue: -delta * width, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
        () => {
          state.onTurn(delta);
          pageTurnHaptic();
          slide.setValue(delta * width * 0.6);
          Animated.spring(slide, { toValue: 0, damping: 20, stiffness: 240, useNativeDriver: true }).start();
        },
      );
    },
    onPanResponderTerminate: back,
  });

  return {
    slide,
    panHandlers: responder.panHandlers,
    setState: (next: WeekSliderState) => {
      state = next;
    },
  };
}

function Legend() {
  return (
    <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.legendItem}>
        <View style={[styles.dot, { backgroundColor: RENK.baglanti }]} />
        <Text style={styles.legendText}>Etkinlik</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendSwatch, styles.legendSwatchChecked]}>
          <View style={[styles.checkBadge, styles.legendCheck]}>
            <Icon name="check" color="#FFFFFF" size={7} bold />
          </View>
        </View>
        <Text style={styles.legendText}>Kayıt var</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendSwatch, styles.dayBoxMissed]} />
        <Text style={styles.legendText}>Kayıt bırakılmadı</Text>
      </View>
    </View>
  );
}

/**
 * Etkinlik kartı. 09 · GNL-4.6-T1: durumu belliyse altında katılım etiketi (Katıldı, Online, Mazeretli, Katılmadı).
 * Renk tek başına anlam taşımaz: etiket yazıyla okunur.
 */
function EventCard({ event, attendance }: { event: CalendarEvent; attendance: AttendanceStatus | null }) {
  return (
    <View style={styles.eventCard}>
      <View style={styles.eventIcon}>
        <Icon name="calendar" color={RENK.baglanti} size={18} />
      </View>
      <View style={styles.eventBody}>
        <Text style={styles.eventText}>{`${event.timeRange} · ${event.title}`}</Text>
        {attendance ? (
          <Text
            testID={`event-attendance-${event.id}`}
            style={[styles.attendanceTag, attendance === 'absent' ? styles.attendanceAbsent : styles.attendancePresent]}
          >
            {ATTENDANCE_LABEL[attendance]}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// Ölçüler tasarımdan: yan boşluk 16, başlık 28/32, kart köşesi 18, hücre 46, gün dairesi 38, nokta 6.
const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
  monthTrigger: { paddingLeft: 8, paddingRight: 4, minHeight: 44, justifyContent: 'center' },
  yearCaption: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6, color: RENK.ikincil },
  monthLine: { alignSelf: 'flex-start' },
  monthName: { fontFamily: FONT.bold, fontSize: 24, lineHeight: 30, color: RENK.metin },
  accent: { width: 22, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: RENK.turuncuKoyu },
  accentOpen: { width: undefined, alignSelf: 'stretch' },
  monthActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  todayChip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: RENK.bgMuted },
  todayText: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 18, color: RENK.metin },
  expandButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.bgMuted,
  },
  togglePressed: { opacity: 0.6 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  calendarCard: {
    backgroundColor: RENK.yuzey,
    borderRadius: 22,
    paddingTop: 18,
    paddingHorizontal: 8,
    paddingBottom: 10,
    // Gölge yaprakta değil, sabit katmanda (calendarShadow): yaprak kalkarken gölgesi onunla birlikte dönmesin.
  },
  // Katman sırası açıkça verilir: iOS'ta yaprağın 3B dönüşü (perspective) katmanları derinliğe göre sıralıyor, aynı
  // düzlemdeki arka sayfa yaprağın önüne geçip takvimi örtüyordu. zIndex iOS'ta katman derinliği (zPosition) olur.
  leaf: { zIndex: 2 },
  // Alt kenardaki tutamaç: iOS sayfalarındaki gibi kısa, yuvarlak çizgi; dokunma alanı çizgiden geniş.
  grabberArea: { alignItems: 'center', justifyContent: 'center', height: 22, marginTop: 2, marginBottom: -6 },
  grabber: { width: 40, height: 5, borderRadius: 2.5, backgroundColor: RENK.cizgi },
  dropLeaf: { position: 'absolute', top: 0, left: 0, right: 0, bottom: BACK_SHEET, overflow: 'hidden', zIndex: 3 },
  calendarShadow: {
    position: 'absolute',
    zIndex: 1,
    top: 0,
    left: 0,
    right: 0,
    bottom: BACK_SHEET,
    borderRadius: 22,
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  spiral: {
    position: 'absolute',
    top: -11,
    left: 18,
    right: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 5,
  },
  // Halka: altı açık oval tel; alt yarısı kartın içine girer gibi görünür.
  ring: {
    width: 9,
    height: 22,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: RENK.ikincil,
    borderBottomColor: 'transparent',
    backgroundColor: RENK.bgMuted,
  },
  stickyBackdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  stickyBackdropBand: { position: 'absolute', top: 0, left: 0, right: 0 },
  stickyStrip: {
    position: 'absolute',
    top: STICKY_STRIP_TOP,
    left: 16,
    right: 16,
    backgroundColor: RENK.yuzey,
    borderRadius: 22,
    shadowColor: '#1E2228',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  // Kayan hafta kartın dışına taşmasın; gölge dıştaki katmanda kalır.
  stickyClip: { overflow: 'hidden', borderRadius: 22, paddingTop: 8, paddingBottom: 8, paddingHorizontal: 8 },
  stickyWeekday: { marginBottom: 2 },
  neighborPage: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: RENK.yuzey },
  calendarStack: { position: 'relative' },
  // Yaprağın arkasındaki sayfa: yaprak kalkınca görünür, hafif eğik (prototipteki gibi).
  backSheet: {
    height: BACK_SHEET,
    marginHorizontal: 12,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    backgroundColor: RENK.bgMuted,
  },
  leafShadowIOS: {
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
  },
  pager: { overflow: 'hidden' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  weekRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONT.semibold,
    fontSize: 12,
    lineHeight: 20,
    color: RENK.ikincil,
    marginBottom: 6,
  },
  cell: { flex: 1, height: CELL_HEIGHT, alignItems: 'center' },
  dayBox: {
    width: 42,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  dayBoxRecord: { backgroundColor: RENK.yumusak },
  // Kaçırılan program günü: dolgu yok, gri kesik çizgili çerçeve (şekil farkı; renk tek başına anlam taşımaz).
  dayBoxMissed: { borderColor: '#C4C9D4', borderStyle: 'dashed', borderWidth: 1.5 },
  checkBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: RENK.turuncuKoyu,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendCheck: { top: -5, right: -5, width: 11, height: 11, borderWidth: 1 },
  dayBoxToday: { borderColor: RENK.metin },
  dayBoxSelected: { backgroundColor: RENK.metin, borderColor: RENK.turuncuKoyu },
  dayNumber: { fontFamily: FONT.medium, fontSize: 16, lineHeight: 20, color: RENK.metin },
  dayNumberFaded: { color: '#B8BDC9' },
  dayNumberMuted: { color: '#D3D7DF' },
  dayNumberStrong: { fontFamily: FONT.bold },
  dayNumberSelected: { color: '#FFFFFF' },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: RENK.baglanti },
  dayDot: { position: 'absolute', bottom: 4 },
  dotSelected: { backgroundColor: '#FFFFFF' },
  coverStage: { width: 44, height: 46, alignItems: 'center', justifyContent: 'center' },
  coverBox: {
    width: 40,
    height: 42,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: RENK.bgMuted,
    shadowColor: '#212121',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  coverImage: { width: '100%', height: '100%', borderRadius: 10 },
  coverToday: { borderColor: RENK.metin },
  coverSelected: { borderColor: RENK.turuncuKoyu, borderWidth: 2.5 },
  coverDate: {
    position: 'absolute',
    right: -2,
    bottom: 0,
    minWidth: 18,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#212121',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  coverDateSelected: { backgroundColor: RENK.metin },
  coverDateText: { fontFamily: FONT.bold, fontSize: 11, lineHeight: 14, color: RENK.metin },
  coverDot: { position: 'absolute', top: 1, left: 1, borderWidth: 1, borderColor: '#FFFFFF', width: 7, height: 7, borderRadius: 3.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 14, height: 14, borderRadius: 5, backgroundColor: RENK.yumusak },
  // Revize (Ahmet, 23 Aralık): onay rozeti kutunun köşesinden taşıp yazının üstüne biniyordu; taşan kadar boşluk bırakılır.
  legendSwatchChecked: { marginRight: 5 },
  legendText: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  loading: { paddingVertical: 24 },
  emptyDay: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  list: { gap: 12 },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    padding: 14,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  eventIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.yumusak },
  eventBody: { flex: 1, minWidth: 0, gap: 6 },
  eventText: { fontFamily: FONT.semibold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  // Kayıt kartındaki "Program dışı gün" etiketiyle aynı ölçüler (records/OffProgramTag.tsx).
  attendanceTag: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONT.bold,
  },
  attendancePresent: { backgroundColor: RENK.yumusak, color: RENK.baglanti },
  attendanceAbsent: { backgroundColor: RENK.bgMuted, color: RENK.pasifIkon },
});
