// 10 · GNL-4.7-T1 (revize 20 Aralık): Profil'deki "son 6 ayın katılım grafiği". Ayrı bir toplu sorgu yok; her ay için
// gunluk.my_event_attendance(p_month) (#251) çağrılır (6 istek). Yavaş kalırsa tek sorguya divizyon-veri'de çevrilir.
import { fetchEventAttendance } from '../gunluk/event-attendance-query';
import { istanbulDateOf } from '../lib/istanbul-time';
import { attendancePercent, countAttended, lastMonths, monthShortName } from './profile-stats';

export type AttendanceMonth = { key: string; label: string; attended: number; events: number; percent: number | null };

export const CHART_MONTHS = 6;

export async function fetchAttendanceMonths(): Promise<AttendanceMonth[]> {
  const today = istanbulDateOf(new Date().toISOString());
  return Promise.all(
    lastMonths(today, CHART_MONTHS).map(async (month) => {
      const statuses = [...(await fetchEventAttendance(month)).values()];
      const attended = countAttended(statuses);
      return {
        key: `${month.year}-${month.month}`,
        label: monthShortName(month.month),
        attended,
        events: statuses.length,
        percent: attendancePercent(attended, statuses.length),
      };
    }),
  );
}
