// 09 · GNL-4.6-T1: Takvimde etkinlik katılımı ve "Etkinliklerin X / Y'sine katıldın" sayısı.
// Kaynak divizyon-veri #251: gunluk.my_event_attendance(p_month) ve gunluk.my_event_attendance_summary().
// İkisi de yalnız oturumdaki kişinin verisini döner (Program İzleme görünümü katılımcıya kapalı, Tech Lead 13 Aralık).
// Durumu belli olmayan etkinlik (başlamamış, sürmekte olup kaydı olmayan, katılım alınmayan) dönmez; kartında etiket yok.
// X: Katıldı + Online; Mazeretli Y'de kalır (PO, 13 Aralık).

import { dateKey, type MonthRef } from '../calendar/calendar-grid';
import { supabase } from '../lib/supabase';
import {
  parseAttendanceRows,
  parseSummaryRows,
  type AttendanceRow,
  type AttendanceStatus,
  type AttendanceSummary,
  type SummaryRow,
} from './event-attendance-parse';

export type { AttendanceStatus, AttendanceSummary } from './event-attendance-parse';

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  attended: 'Katıldı',
  online: 'Online',
  excused: 'Mazeretli',
  absent: 'Katılmadı',
};

/** Ayın etkinliklerinin durumu, etkinlik kimliğine göre. */
export async function fetchEventAttendance(month: MonthRef): Promise<Map<number, AttendanceStatus>> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_event_attendance', { p_month: dateKey(month, 1) });
  if (error) throw error;
  return parseAttendanceRows(data as AttendanceRow[] | null);
}

export async function fetchAttendanceSummary(): Promise<AttendanceSummary> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_event_attendance_summary');
  if (error) throw error;
  return parseSummaryRows(data as SummaryRow[] | null);
}
