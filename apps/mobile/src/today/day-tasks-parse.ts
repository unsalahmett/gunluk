// R · T-04b · Bugün: görevler kartı. divizyon-veri #328'deki gunluk.my_day_tasks ve my_day_task_counts dönüşünü
// uygulama tiplerine çevirir. Supabase'e bağlı değil; cihazsız birim testi yazılabilsin diye day-tasks-query.ts'ten ayrı.
// Kurallar (docs/gunluk/bugun-gorevler.md, PO 21 Aralık):
//   - Etkinlik Katıldı ya da Online ise tamamlanmış; kişi işaretleyemez, silemez.
//   - Katılımı ölçülmeyen etkinlik (counted = false) listede yalnız saat ve adıyla görünür, X / Y'ye girmez.
//   - Tamamlanmayan kişisel görev sonraki günlere taşınır (carried_over, "dünden" etiketi).

import type { AttendanceStatus } from '../gunluk/event-attendance-parse';

const ATTENDANCE_STATUSES: readonly string[] = ['attended', 'online', 'excused', 'absent'] satisfies AttendanceStatus[];

// Üretilen veritabanı tipleri henüz yok; satır biçimi #328'deki fonksiyonun dönüşü.
export type DayTaskRow = {
  kind: string;
  event_id: number | null;
  task_id: string | null;
  title: string;
  starts_at: string | null;
  ends_at: string | null;
  due_on: string;
  carried_over: boolean;
  attendance_status: string | null;
  completed: boolean;
  completed_at: string | null;
  removable: boolean;
  counted: boolean;
};
export type DayTaskCountRow = { completed_count: number; total_count: number };

export type DayEvent = {
  kind: 'event';
  key: string;
  eventId: number;
  title: string;
  startsAt: string;
  endsAt: string | null;
  /** Katılım durumu; etkinlik başlamadıysa ya da katılımı ölçülmüyorsa yok. */
  attendance: AttendanceStatus | null;
  completed: boolean;
  /** false: katılımı ölçülmüyor (duyuru, serbest etkinlik); durum ve işaret gösterilmez. */
  counted: boolean;
};

export type PersonalTask = {
  kind: 'personal';
  key: string;
  taskId: string;
  title: string;
  dueOn: string;
  carriedOver: boolean;
  completed: boolean;
};

export type DayTask = DayEvent | PersonalTask;
export type DayTaskCounts = { completed: number; total: number };

function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ATTENDANCE_STATUSES.includes(value);
}

/** gunluk.my_day_tasks satırları → liste (sıra sunucudan: önce etkinlikler, sonra görevler). Bozuk satır hatadır. */
export function parseDayTasks(rows: readonly DayTaskRow[] | null): DayTask[] {
  return (rows ?? []).map((row): DayTask => {
    if (row.kind === 'event') {
      if (row.event_id === null || row.starts_at === null) throw new Error('Etkinlik satırında kimlik ya da saat yok');
      const status = row.attendance_status;
      if (status !== null && !isAttendanceStatus(status)) throw new Error(`Bilinmeyen katılım durumu: ${status}`);
      return {
        kind: 'event',
        key: `event-${row.event_id}`,
        eventId: row.event_id,
        title: row.title,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        attendance: row.counted ? status : null,
        completed: row.counted && row.completed,
        counted: row.counted,
      };
    }
    if (row.kind === 'personal') {
      if (row.task_id === null) throw new Error('Görev satırında kimlik yok');
      return {
        kind: 'personal',
        key: `task-${row.task_id}`,
        taskId: row.task_id,
        title: row.title,
        dueOn: row.due_on,
        carriedOver: row.carried_over,
        completed: row.completed,
      };
    }
    throw new Error(`Bilinmeyen görev türü: ${row.kind}`);
  });
}

/** gunluk.my_day_task_counts satırı → X / Y. Fonksiyon oturum varken hep tek satır döner. */
export function parseDayTaskCounts(rows: readonly DayTaskCountRow[] | null): DayTaskCounts {
  const row = rows?.[0];
  if (!row) throw new Error('Görev sayısı dönmedi');
  return { completed: row.completed_count, total: row.total_count };
}

/** Listeden X / Y (kart, liste değişince sunucuyu beklemeden güncellensin diye): yalnız sayılan satırlar. */
export function countDayTasks(tasks: readonly DayTask[]): DayTaskCounts {
  const counted = tasks.filter((task) => task.kind === 'personal' || task.counted);
  return { completed: counted.filter((task) => task.completed).length, total: counted.length };
}

/** "YYYY-AA-GG" günden önceki gün. */
function previousDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** Taşınan görevin etiketi: dünden geldiyse "Dünden", daha eskiyse ait olduğu gün ("12 Ara'dan" yerine ek derdi yok). */
export function carriedLabel(dueOn: string, day: string): string {
  if (dueOn === previousDay(day)) return 'Dünden';
  return `Taşındı · ${Number(dueOn.slice(8, 10))} ${MONTHS_SHORT[Number(dueOn.slice(5, 7)) - 1]}`;
}
