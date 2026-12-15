// 09 · GNL-4.6-T1: #251'deki fonksiyonların dönüşünü uygulama tiplerine çevirir. Supabase'e bağlı değil; birim testi
// (event-attendance-parse.test.ts) cihazsız çalışsın diye event-attendance-query.ts'ten ayrıldı.

export type AttendanceStatus = 'attended' | 'online' | 'excused' | 'absent';
const ATTENDANCE_STATUSES: readonly string[] = ['attended', 'online', 'excused', 'absent'] satisfies AttendanceStatus[];

export type AttendanceSummary = {
  /** Bu sprintte katıldığı (Katıldı + Online) etkinlik; bugün hiçbir sprintte değilse null. */
  sprintAttended: number | null;
  sprintEvents: number | null;
  /** Programın başından beri. */
  totalAttended: number;
  totalEvents: number;
};

// Üretilen veritabanı tipleri henüz yok (record-types.ts); satır biçimleri #251'deki fonksiyonların dönüşü.
export type AttendanceRow = { event_id: number; status: string };
export type SummaryRow = {
  sprint_attended: number | null;
  sprint_events: number | null;
  total_attended: number;
  total_events: number;
};

function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ATTENDANCE_STATUSES.includes(value);
}

/** gunluk.my_event_attendance satırları → etkinlik kimliğine göre durum. Bilinmeyen durum hatadır. */
export function parseAttendanceRows(rows: readonly AttendanceRow[] | null): Map<number, AttendanceStatus> {
  const byEvent = new Map<number, AttendanceStatus>();
  for (const row of rows ?? []) {
    if (!isAttendanceStatus(row.status)) throw new Error(`Bilinmeyen katılım durumu: ${row.status}`);
    byEvent.set(row.event_id, row.status);
  }
  return byEvent;
}

/** gunluk.my_event_attendance_summary satırı → sayaç. Fonksiyon oturum varken hep tek satır döner; satır yoksa hatadır. */
export function parseSummaryRows(rows: readonly SummaryRow[] | null): AttendanceSummary {
  const row = (rows ?? [])[0];
  if (!row) throw new Error('Katılım sayacı okunamadı: oturum yok.');
  return {
    sprintAttended: row.sprint_attended,
    sprintEvents: row.sprint_events,
    totalAttended: row.total_attended,
    totalEvents: row.total_events,
  };
}
