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
  RefreshControl,
  ScrollView,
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
import EventCheckInCard from '../attendance/EventCheckInCard';
import DraftSection from '../today/DraftSection';
import GreetingSection from '../today/GreetingSection';
import RecordTodaySection from '../today/RecordTodaySection';
import StatusSection from '../today/StatusSection';
import { TodayRefreshProvider } from '../today/today-refresh';
import { pageTurnHaptic } from '../lib/haptics';
import { useAsyncData } from '../lib/use-async-data';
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
/** Görselli günlerin kapak eğimi; günden güne değişir, takvim elle yapıştırılmış fotoğraflar gibi görünür. */
const COVER_TILTS = ['-5deg', '3deg', '-2deg', '5deg', '-3deg'];

/** Kapalı kat, ekranın bu oranındaki çizgiye çıkınca açılır. */
const OPEN_LINE_RATIO = 0.6;
/** Henüz ölçülmemiş kartın tahmini yüksekliği. */
const ESTIMATED_HEIGHT = 140;
/** Katın açılıp kapanması: tasarım kurallarındaki yaylı dönüşe yakın (§6). */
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
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  // Takvim varsayılan olarak haftalık; sağ üstteki ok aylığa açar, tekrar dokununca haftaya döner.
  const [expanded, setExpanded] = useState(false);
  // Ay başlığına dokununca kartın içinde ay/yıl seçici açılır: ay ay geri gitmeden doğrudan istenen aya atlanır.
  const [picking, setPicking] = useState(false);

  const monthKey = `${month.year}-${month.month}`;
  // Sonuç hangi aya ait olduğunu da taşır; ay değişince eski ayın verisi yenisi gelene dek gösterilmez.
  const load = useCallback(
    async () => {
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
    },
    [month, monthKey],
  );
  const { data, failed, loading, refreshing, reload, refresh } = useAsyncData(load);
  // Aşağı çekince takvim ve Bugün'ün diğer bölümleri birlikte yenilenir; bölümler birbirini beklemez (task 04).
  const [refreshToken, setRefreshToken] = useState(0);
  const onRefresh = useCallback(() => {
    refresh();
    setRefreshToken((token) => token + 1);
  }, [refresh]);
  useReloadOnFocus(reload);

  const current = data && data.monthKey === monthKey ? data : null;
  const calendar = current?.calendar ?? null;

  const eventsByDay = useMemo(() => groupByDay(current?.events ?? [], (event) => event.day), [current]);
  const recordsByDay = useMemo(() => groupByDay(current?.records ?? [], (record) => record.recordDate), [current]);

  // Program başlangıcı ay verisiyle gelir; ay değişip yeni veri gelene dek bilinen değer kullanılır.
  const [knownStart, setKnownStart] = useState<string | null>(null);
  if (calendar?.programStart && calendar.programStart !== knownStart) setKnownStart(calendar.programStart);

  // Seçili günü ve ayı birlikte değiştirir (tarih seçici, komşu ay günü, hafta kaydırma).
  const jumpTo = (date: string) => {
    setSelected(date);
    const nextMonth = monthOf(date);
    if (nextMonth.year !== month.year || nextMonth.month !== month.month) setMonth(nextMonth);
  };

  // Bir hafta geri: o hafta tümüyle program öncesindeyse gidilmez; program başlangıcını içeriyorsa başlangıç günü seçilir.
  const previousWeekDay = (): string | null => {
    const next = addDays(selected, -7);
    if (!isBeforeProgram(next, calendar)) return next;
    const start = calendar?.programStart;
    return start != null && mondayOf(start) === mondayOf(next) ? start : null;
  };

  // Haftalık görünümde sayfa çevirmek seçili günü bir hafta kaydırır; ay değişirse takvim de o aya geçer.
  const goToWeek = (delta: number) => {
    const next = delta < 0 ? previousWeekDay() : addDays(selected, 7);
    if (next !== null) jumpTo(next);
  };

  const goToMonth = (delta: number) => {
    const next = addMonths(month, delta);
    setMonth(next);
    setSelected(defaultSelectedDay(next, today));
  };

  const cells = useMemo(() => buildMonthCells(month), [month]);
  const rows = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  // Ay değişince seçilen gün ayın 1'i olur; program o ay başladıysa 1'i gösterilmez, seçim başlangıç gününe kayar.
  const startInMonth = programStartInMonth(month, calendar);
  const shownSelected = isBeforeProgram(selected, calendar) && startInMonth !== null ? startInMonth : selected;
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
  // Ay verisi gelmeden önceki aya geçilmez: program başlangıcı o veriden okunur.
  const previousEnabled = current !== null && canGoToPreviousMonth(month, calendar);
  // Haftalık görünümde yalnız seçili günün haftası çizilir.
  const selectedDayNumber = Number(shownSelected.slice(8, 10));
  const selectedRow = Math.max(0, rows.findIndex((row) => row.includes(selectedDayNumber)));
  const visibleRows = expanded ? rows.map((_, index) => index) : [selectedRow];
  // Ayın ilk satırındaki Pazartesi: komşu ayın günleri de bu tarihten sayılarak soluk çizilir.
  const gridStart = addDays(dateKey(month, 1), -cells.findIndex((cell) => cell !== null));

  // Sayfa çevirme: takvim parmakla sağa sola itilir, bırakınca kayıp çıkar ve bir hafta (aylıkta bir ay)
  // ilerler ya da geri gider. Geri gidilemiyorsa takvim direnir ve yerine oturur.
  const canTurn = (delta: number) => delta > 0 || (expanded ? previousEnabled : previousWeekDay() !== null);
  const turnPage = (delta: number) => (expanded ? goToMonth(delta) : goToWeek(delta));
  const { width: screenWidth } = useWindowDimensions();
  // Sürükleme işleyicileri bir kez kurulur; güncel durumu bu kutudan okur.
  // Yandaki sayfanın yönü: sürükleme hangi yöne başladıysa o yöndeki hafta/ay.
  const [peek, setPeek] = useState(1);
  const [pager] = useState(() => createPageTurner(setPeek));
  const turn = pager.turn;
  // Sayfa genişliği ölçülür: kaydırma eşiği ve komşu sayfanın yeri bundan hesaplanır.
  const [pageWidth, setPageWidth] = useState(() => screenWidth - 48);
  const W = pageWidth;
  // Sade kaydırma: takvim parmağı izler, gidilen hafta/ay yanından gelir. Kenara yaklaşan sayfa hafifçe solar.
  const pageStyle = {
    opacity: turn.interpolate({ inputRange: [-W, 0, W], outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' }),
    transform: [{ translateX: turn }],
  };
  // Komşu sayfa bir sayfa genişliği (ve küçük bir ara) ötede durur, takvimle birlikte kayar.
  const nextStyle = {
    opacity: turn.interpolate({ inputRange: [-W, 0, W], outputRange: [1, 0.4, 1], extrapolate: 'clamp' }),
    transform: [{ translateX: Animated.add(turn, peek * (W + PAGE_GAP)) }],
  };

  // Katmanlı kayıtlar: ilk kayıt açık, altındakiler kapalı kat. Kaydırınca çizgiye çıkan kat açılır, kapalı kata
  // dokununca da açılır; açılan kat yukarı kaydırınca geri kapanmaz. Gün değişince yine yalnız ilk kat açık başlar.
  const reduced = useReducedMotion();
  // "Bugün" çipi yalnız bugünden uzaklaşınca görünür: seçici açıkken, başka bir haftada ya da başka bir ayda.
  const awayFromToday =
    picking || (expanded ? monthOf(today).month !== month.month || monthOf(today).year !== month.year : mondayOf(shownSelected) !== mondayOf(today));
  useEffect(() => {
    pager.setState({ canTurn, turnPage, reduced, width: pageWidth });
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
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RENK.metin} colors={[RENK.metin]} />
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

          {/* 28 · Etkinlik günü: QR ile katılım (bugün etkinlik yoksa yer kaplamaz; katılım yalnız etkin üyede). */}
          {membership === 'active' ? <EventCheckInCard today={today} /> : null}

          <View
            style={styles.calendarCard}
            onLayout={(event: LayoutChangeEvent) => {
              const { y, height } = event.nativeEvent.layout;
              calendarBottom.current = y + height;
              updateStuck();
            }}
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
                  setSelected(defaultSelectedDay(next, today));
                }}
              />
            ) : (
            <View style={styles.pager}>
            {canTurn(peek) ? (
              <Animated.View pointerEvents="none" style={[styles.neighborPage, nextStyle]}>
                <NeighborPage expanded={expanded} month={month} selected={shownSelected} delta={peek} />
              </Animated.View>
            ) : null}
            <Animated.View
              {...pager.panHandlers}
              onLayout={(event: LayoutChangeEvent) => {
                const next = Math.round(event.nativeEvent.layout.width);
                if (next > 0 && next !== pageWidth) setPageWidth(next);
              }}
              style={pageStyle}
              accessible
              accessibilityLabel={expanded ? 'Aylık takvim' : 'Haftalık takvim'}
              accessibilityHint="Sağa ya da sola kaydırarak sayfayı çevir"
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
                      onPress={() => setSelected(date)}
                    />
                  );
                })}
              </View>
            ))}
            </Animated.View>
            </View>
            )}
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
  reduced: boolean;
  width: number;
};

/**
 * Takvim sayfasını parmakla çevirme. Ek paket yok: React Native'in kendi PanResponder'ı (ZoomableImage ile aynı yol).
 * İşleyiciler bir kez kurulur, güncel durumu `setState` ile alır. `turn` yatay kaymadır; görünüm dönüş ve saydamlığı
 * bundan türetir.
 */
/** `onPeek`: sürükleme yönü değişince çağrılır; yandaki sayfa o yöndeki haftayı/ayı gösterir. */
function createPageTurner(onPeek: (delta: number) => void) {
  const turn = new Animated.Value(0);
  let state: PageTurnState = {
    canTurn: () => false,
    turnPage: () => undefined,
    reduced: false,
    width: 390,
  };
  let peek = 0;

  const settle = () => Animated.spring(turn, { toValue: 0, damping: 18, stiffness: 260, useNativeDriver: true }).start();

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
    Animated.timing(turn, {
      toValue: -delta * (width + PAGE_GAP),
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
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

  const responder = PanResponder.create({
    // Yalnız belirgin yatay hareket sahiplenilir; dikey kaydırma sayfaya kalır.
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_event, gesture) => {
      const direction = gesture.dx < 0 ? 1 : -1;
      if (direction !== peek) {
        peek = direction;
        onPeek(direction);
      }
      // Gidilemeyen yöne çekince sayfa ağırlaşır.
      turn.setValue(state.canTurn(direction) ? gesture.dx : gesture.dx * 0.25);
    },
    onPanResponderRelease: (_event, gesture) => {
      const passed = Math.abs(gesture.dx) > 64 || Math.abs(gesture.vx) > 0.45;
      if (!passed || gesture.dx === 0) settle();
      else finishTurn(gesture.dx < 0 ? 1 : -1);
    },
    onPanResponderTerminate: settle,
  });

  return {
    turn,
    hint,
    panHandlers: responder.panHandlers,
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
        <View style={styles.legendSwatch}>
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
    paddingTop: 10,
    paddingHorizontal: 8,
    paddingBottom: 10,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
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
  neighborPage: { position: 'absolute', top: 0, left: 0, right: 0 },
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
