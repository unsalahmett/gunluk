// 19 · GNL-3.4-T2 · Katılım tablosu: sorgu sonucunu satır (katılımcı + ekip) × sütun (program günü)
// tablosuna çevirir. Saf fonksiyonlar; sunucuya ve Supabase'e bağlı değil.

/** gunluk.squad_attendance satırı (divizyon-veri #86, GNL-3.4-T1). */
export type AttendanceRow = {
  user_id: string;
  name: string;
  surname: string;
  squad_id: number;
  squad_name: string;
  /** YYYY-MM-DD (İstanbul günü). */
  program_day: string;
  has_entry: boolean;
  /**
   * 04 · GNL-8.2-T2: o günün bütün kayıtları yayından kaldırılmış ("girdi, kaldırıldı"); has_entry yine true.
   * divizyon-veri #233 dev'e uygulanana kadar satırda yok.
   */
  entry_removed?: boolean;
};

/**
 * Hücre değeri: true = kayıt var, false = kayıt yok, "removed" = kayıt girdi ama yayından kaldırıldı (GNL-8.2-T2),
 * null = kişi o gün bu ekipte değildi (sonradan katıldı ya da ayrıldı). null hücre boş bırakılır, "kayıt yok" sayılmaz.
 */
export type AttendanceCell = boolean | "removed" | null;

export type AttendanceGridRow = {
  key: string;
  userId: string;
  name: string;
  squadName: string;
  cells: AttendanceCell[];
};

export type AttendanceGrid = {
  /** Sütunlar: program günleri, eskiden yeniye. */
  days: string[];
  rows: AttendanceGridRow[];
};

export function buildAttendanceGrid(source: AttendanceRow[]): AttendanceGrid {
  const days = [...new Set(source.map((r) => r.program_day))].sort();
  const dayIndex = new Map(days.map((d, i) => [d, i]));

  // Aynı kişi gün içinde ekip değiştirdiyse iki ekipte de ayrı satırı olur.
  const rows = new Map<string, AttendanceGridRow>();
  for (const r of source) {
    const key = `${r.squad_id}:${r.user_id}`;
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        userId: r.user_id,
        name: `${r.name} ${r.surname}`.trim(),
        squadName: r.squad_name,
        cells: days.map(() => null),
      };
      rows.set(key, row);
    }
    row.cells[dayIndex.get(r.program_day)!] = r.has_entry && r.entry_removed === true ? "removed" : r.has_entry;
  }

  // Sorgu ekip ve soyada göre sıralı döner; Map ekleme sırasını korur.
  return { days, rows: [...rows.values()] };
}

const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** "2026-12-05" → "5 Ara". */
export function formatDayLabel(day: string): string {
  const [, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]}`;
}

/** YYYY-MM-DD biçiminde geçerli bir tarih mi? URL'den gelen değeri süzmek için. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** İstanbul'da bugünün tarihi, YYYY-MM-DD. */
export function istanbulToday(now: Date = new Date()): string {
  // en-CA biçimi YYYY-MM-DD verir.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(now);
}
