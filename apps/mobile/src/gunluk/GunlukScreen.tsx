import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useMembership } from '../oturum/membership';
import { useOturum } from '../oturum/OturumSaglayici';
import PassiveNotice from '../records/PassiveNotice';
import RecordCard from '../records/RecordCard';
import { useRecordImages } from '../records/use-record-images';
import type { RecordSummary } from '../records/record-types';
import { useToday } from '../records/use-today';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import { BOTTOM_BAR_SPACE } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import ScreenHeader from '../ui/ScreenHeader';
import StatusMessage from '../ui/StatusMessage';
import TabScene from '../ui/TabScene';
import {
  canGoToPreviousMonth,
  fetchEntryCalendar,
  isBeforeProgram,
  programStartInMonth,
  type CalendarDay,
} from './entry-calendar-query';
import { ATTENDANCE_LABEL, fetchEventAttendance, type AttendanceStatus } from './event-attendance-query';
import { fetchMonthRecords, hasAnyRecord } from './month-records-query';
import Text from '../ui/AppText';

const CELL_HEIGHT = 46;

/**
 * GÜNLÜK (açılış ekranı, docs/tasarim/design-rules.md §8): takvimde yalnız kendi kayıtların ve program etkinlikleri;
 * seçili günün etkinlikleri ve kayıtları altında. Ana eylem "Kayıt ekle" sağ üstte turuncu cam düğmedir.
 * Etkinlik yeri ve "etkinlikten kayıt" bilgisi veritabanında henüz yok; etkinlik ayrıntı ekranı ayrı iş (K-09).
 */
export default function GunlukScreen() {
  const today = useToday();
  const { kullanici } = useOturum();
  // 04 · GNL-4.2-T1: pasif katılımcı eski kayıtlarını görür, "Kayıt ekle" yoktur (AC2); ilk açılışta bir kez bilgi çıkar (AC4).
  // Durum okunurken düğme çizilmez, sonradan kaybolmasın.
  const membership = useMembership();
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const [selected, setSelected] = useState(today);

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
  useReloadOnFocus(reload);

  const current = data && data.monthKey === monthKey ? data : null;
  const calendar = current?.calendar ?? null;

  const eventsByDay = useMemo(() => groupByDay(current?.events ?? [], (event) => event.day), [current]);
  const recordsByDay = useMemo(() => groupByDay(current?.records ?? [], (record) => record.recordDate), [current]);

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
  // Ay verisi gelmeden önceki aya geçilmez: program başlangıcı o veriden okunur.
  const previousEnabled = current !== null && canGoToPreviousMonth(month, calendar);

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={RENK.metin} colors={[RENK.metin]} />
          }
        >
          <ScreenHeader
            title="Divizyon Günlüğü"
            subtitle={formatMonthTitle(month)}
            subtitleTestID="calendar-month"
            right={
              membership === 'active' ? (
                <GlassButton
                  testID="add-record-button"
                  label="Kayıt ekle"
                  accessibilityLabel="Kayıt ekle"
                  height={60}
                  onPress={() => router.push('/create-record')}
                  icon={
                    <View style={styles.plusBox}>
                      <Icon name="plus" color={RENK.turuncuUstu} size={22} />
                    </View>
                  }
                  style={styles.addButton}
                />
              ) : undefined
            }
          />

          {membership === 'passive' && kullanici ? <PassiveNotice userId={kullanici.id} /> : null}

          <View style={styles.calendarCard}>
            <View style={styles.monthRow}>
              <MonthButton
                label="Önceki ay"
                icon="chevron-left"
                disabled={!previousEnabled}
                onPress={() => goToMonth(-1)}
              />
              <Text style={styles.monthTitle}>{formatMonthTitle(month)}</Text>
              <MonthButton label="Sonraki ay" icon="chevron-right" onPress={() => goToMonth(1)} />
            </View>
            <View style={styles.weekRow}>
              {WEEKDAY_HEADERS.map((weekday) => (
                <Text key={weekday} style={styles.weekday}>
                  {weekday}
                </Text>
              ))}
            </View>
            {rows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.weekRow}>
                {row.map((day, columnIndex) => {
                  if (day === null) return <View key={columnIndex} style={styles.cell} />;
                  const date = dateKey(month, day);
                  // Program başlangıcından önceki günler gösterilmez (AC6).
                  if (isBeforeProgram(date, calendar)) return <View key={columnIndex} style={styles.cell} />;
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
                      onPress={() => setSelected(date)}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          <Legend />

          <Text style={styles.dayHeading} accessibilityRole="header" testID="selected-day-heading">
            {formatSelectedDayHeading(shownSelected, today, selectedDay)}
          </Text>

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
            ) : selectedDay === null || (selectedDay.status === 'off_program' && current.anyRecord === false) ? (
              <Text testID="calendar-empty" style={styles.emptyDay}>
                Henüz kaydın yok.
              </Text>
            ) : null
          ) : (
            <View style={styles.list}>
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
              {selectedRecords.map((record) => (
                <RecordCard
                  key={record.id}
                  record={record}
                  images={selectedImages.get(record.id)}
                  onPress={(item: RecordSummary) => router.push({ pathname: '/my-records/[id]', params: { id: item.id } })}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </TabScene>
  );
}

/** Kayıt bırakılmamış program gününe dokununca (GNL-4.5 AC2, GNL-4.6 AC2). */
const MISSED_DAY_MESSAGE = 'Bu gün kayıt bırakmadın.';

/** "10 Aralık · Gün 8 · Bugün": tarih, program günüyse "Gün N" (GNL-4.5 AC1), bugünse "Bugün". */
function formatSelectedDayHeading(date: string, today: string, day: CalendarDay | null): string {
  return [
    formatDayMonth(date),
    day?.programDayNo != null ? `Gün ${day.programDayNo}` : null,
    date === today ? 'Bugün' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function groupByDay<T>(items: T[], dayOf: (item: T) => string): Map<string, T[]> {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const day = dayOf(item);
    byDay.set(day, [...(byDay.get(day) ?? []), item]);
  }
  return byDay;
}

function MonthButton({
  label,
  icon,
  disabled = false,
  onPress,
}: {
  label: string;
  icon: 'chevron-left' | 'chevron-right';
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <GlassButton
      variant="clear"
      accessibilityLabel={label}
      disabled={disabled}
      height={44}
      onPress={onPress}
      icon={<Icon name={icon} color={RENK.metin} size={20} />}
      style={styles.monthButton}
    />
  );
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
  onPress: () => void;
};

function DayCell({ day, date, eventCount, recordCount, isToday, isPast, isSelected, onPress }: DayCellProps) {
  const faded = !isPast && !isToday && eventCount === 0 && recordCount === 0;
  // Renk tek başına anlam taşımaz: bugün = halka + kalın yazı, seçili = dolgu, kayıt/etkinlik = nokta + ekran okuyucu etiketi.
  const label = [
    formatDayMonth(date),
    recordCount > 0 ? `${recordCount} kayıt` : null,
    eventCount > 0 ? `${eventCount} etkinlik` : null,
    isToday ? 'bugün' : null,
    isSelected ? 'seçili' : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      style={styles.cell}
    >
      {/* Kaydı olan gün şeftali zeminli; seçili gün siyah zemin + turuncu çerçeve; bugün çerçeveli. Etkinlik varsa kahverengi
          nokta (seçiliyken beyaz) günün içinde, rakamın altında durur. */}
      <View
        style={[
          styles.dayBox,
          recordCount > 0 && styles.dayBoxRecord,
          isToday && !isSelected && styles.dayBoxToday,
          isSelected && styles.dayBoxSelected,
        ]}
      >
        <Text style={[styles.dayNumber, faded && styles.dayNumberFaded, (isSelected || recordCount > 0) && styles.dayNumberStrong, isSelected && styles.dayNumberSelected]}>
          {day}
        </Text>
        {eventCount > 0 ? <View style={[styles.dot, styles.dayDot, isSelected && styles.dotSelected]} /> : null}
      </View>
    </Pressable>
  );
}

function Legend() {
  return (
    <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.legendItem}>
        <View style={[styles.dot, { backgroundColor: RENK.baglanti }]} />
        <Text style={styles.legendText}>Etkinlik</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={styles.legendSwatch} />
        <Text style={styles.legendText}>Kayıt var</Text>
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
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: BOTTOM_BAR_SPACE, gap: 14 },
  addButton: { flexShrink: 0 },
  plusBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    marginLeft: -12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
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
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
  monthButton: { width: 44 },
  monthTitle: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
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
  dayBoxToday: { borderColor: RENK.metin },
  dayBoxSelected: { backgroundColor: RENK.metin, borderColor: RENK.turuncuKoyu },
  dayNumber: { fontFamily: FONT.medium, fontSize: 16, lineHeight: 20, color: RENK.metin },
  dayNumberFaded: { color: '#B8BDC9' },
  dayNumberStrong: { fontFamily: FONT.bold },
  dayNumberSelected: { color: '#FFFFFF' },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: RENK.baglanti },
  dayDot: { position: 'absolute', bottom: 4 },
  dotSelected: { backgroundColor: '#FFFFFF' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 14, height: 14, borderRadius: 5, backgroundColor: RENK.yumusak },
  legendText: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  dayHeading: { marginTop: 2, fontFamily: FONT.semibold, fontSize: 17, lineHeight: 24, color: RENK.metin },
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
