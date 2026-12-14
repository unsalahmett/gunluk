// 05 · GNL-4.4-T2 ve 06 · GNL-4.5-T1: Günlük takviminde günlerin program durumu.
// Kaynak divizyon-veri #227: gunluk.my_entry_calendar(p_month). Yalnız oturumdaki kişinin günleri döner; ayın her günü
// için bir satır, program başlangıcından önceki günler hariç (AC6). Kurallar: divizyon-veri docs/gunluk/takvim-sayaci.md.
// Bugün de geçen günlerden sayılır: bugün kayıt yoksa "missed" döner (ekip kararı, 12 Aralık).
// Fonksiyonun sayaç kolonları burada okunmaz: sayaç Profil'de (GNL-4.6 AC1, revize).

import { dateKey, type MonthRef } from '../calendar/calendar-grid';
import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';

/** entry: kayıt bırakılmış program günü · missed: kayıt bırakılmamış geçmiş program günü · off_program · future */
export type DayStatus = 'entry' | 'missed' | 'off_program' | 'future';

const DAY_STATUSES: readonly string[] = ['entry', 'missed', 'off_program', 'future'] satisfies DayStatus[];

export type CalendarDay = {
  status: DayStatus;
  /** Program günüyse "Gün N"deki N (programın ilk günü 1, PO 7 Aralık); değilse null. */
  programDayNo: number | null;
};

export type MonthCalendar = {
  /** Gün ("YYYY-MM-DD") → durum. */
  days: Map<string, CalendarDay>;
  /**
   * Programın ilk günü ("YYYY-MM-DD"): ilk program günü (#227'deki fonksiyonla aynı tanım). Hiç program günü yoksa
   * null; o zaman takvim kısıtlanmaz. Ayın satırlarından çıkarılmaz: program ayın 1'inde başladığında da, ay tamamen
   * program öncesindeyken de doğru olsun diye ayrıca okunur (Tech Lead, #147 incelemesi).
   */
  programStart: string | null;
};

type CalendarRow = { calendar_day: string; status: string; program_day_no: number | null };

function isDayStatus(value: string): value is DayStatus {
  return DAY_STATUSES.includes(value);
}

/** İlk program günü (ortak.events, kind = 'program_gunu'), İstanbul günü. Oturum açan herkes okur. */
async function fetchProgramStart(): Promise<string | null> {
  const { data, error } = await supabase
    .schema('ortak')
    .from('events')
    .select('starts_at')
    .eq('kind', 'program_gunu')
    .order('starts_at', { ascending: true })
    .limit(1)
    .overrideTypes<{ starts_at: string }[], { merge: false }>();
  if (error) throw error;
  const first = data[0];
  return first ? istanbulDateOf(first.starts_at) : null;
}

export async function fetchEntryCalendar(month: MonthRef): Promise<MonthCalendar> {
  const [calendarResult, programStart] = await Promise.all([
    supabase.schema('gunluk').rpc('my_entry_calendar', { p_month: dateKey(month, 1) }),
    fetchProgramStart(),
  ]);
  if (calendarResult.error) throw calendarResult.error;
  // Üretilen veritabanı tipleri henüz yok (record-types.ts); satır biçimi #227'deki fonksiyonun dönüşü.
  const rows = (calendarResult.data ?? []) as CalendarRow[];

  const days = new Map<string, CalendarDay>();
  for (const row of rows) {
    if (!isDayStatus(row.status)) throw new Error(`Bilinmeyen takvim durumu: ${row.status}`);
    days.set(row.calendar_day, { status: row.status, programDayNo: row.program_day_no });
  }
  return { days, programStart };
}

/**
 * Önceki aya geçilebilir mi? Yalnız program bu aydan önce başladıysa (AC6: program öncesine gidilemez). Program ayın
 * 1'inde başladıysa da geçilmez.
 * calendar null ya da hiç program günü yok: geçiş kısıtlanmaz, takvim durum bilgisi olmadan çalışmaya devam eder.
 */
export function canGoToPreviousMonth(month: MonthRef, calendar: MonthCalendar | null): boolean {
  return calendar?.programStart == null || calendar.programStart < dateKey(month, 1);
}

/** Gün program başlangıcından önce mi? Takvimde gösterilmez (AC6). */
export function isBeforeProgram(date: string, calendar: MonthCalendar | null): boolean {
  return calendar?.programStart != null && date < calendar.programStart;
}

/**
 * Program bu ay başladıysa başlangıç günü, değilse null. Ay değişince seçilen gün ayın 1'i olur; 1'i program öncesindeyse
 * seçim bu güne kayar.
 */
export function programStartInMonth(month: MonthRef, calendar: MonthCalendar | null): string | null {
  const start = calendar?.programStart;
  return start != null && start.startsWith(dateKey(month, 1).slice(0, 8)) ? start : null;
}
