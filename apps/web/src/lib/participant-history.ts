// 20 · GNL-3.4-T3 · Katılımcı kayıt geçmişi: tarih aralığını sorgu sınırlarına çevirir, kayıtları güne göre
// gruplar. Saf fonksiyonlar; sunucuya ve Supabase'e bağlı değil.

import type { DateRange } from "@/lib/attendance-query";
import type { RecordKind } from "@/lib/records-filters";

/** gunluk.panel_entries'ten geçmiş paneli için okunan kolonlar. */
export type ParticipantEntry = {
  id: string;
  kind: RecordKind;
  created_at: string;
  body_excerpt: string;
  body_truncated: boolean;
  user_name: string;
  user_surname: string;
  /** 04 · GNL-8.2-T2: yayından kaldırılma zamanı; yayındaysa null. */
  removed_at: string | null;
};

export type EntryDay = {
  /** YYYY-MM-DD (İstanbul günü). */
  day: string;
  entries: ParticipantEntry[];
};

// Türkiye 2016'dan beri yıl boyu UTC+3 (yaz saati yok). Katılım sorgusu da günü Europe/Istanbul'a göre
// hesaplıyor (divizyon-veri #86); aynı gün sınırları kullanılır.
const ISTANBUL_OFFSET = "+03:00";

/**
 * Seçili aralığı created_at sınırlarına çevirir: başlangıç gününün İstanbul 00:00'ı (dahil),
 * bitiş gününden sonraki günün İstanbul 00:00'ı (hariç). Uç verilmezse o yönde sınır yok.
 */
export function rangeToTimestamps(range: DateRange): { gte: string | null; lt: string | null } {
  return {
    gte: range.from ? `${range.from}T00:00:00${ISTANBUL_OFFSET}` : null,
    lt: range.to ? `${nextDay(range.to)}T00:00:00${ISTANBUL_OFFSET}` : null,
  };
}

/** "2026-12-31" → "2027-01-01". */
export function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const istanbulDayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });

/** Kaydın İstanbul günü: "2026-12-05T21:30:00Z" → "2026-12-06". */
export function istanbulDay(timestamp: string): string {
  return istanbulDayFormat.format(new Date(timestamp));
}

/** Kayıtları İstanbul gününe göre gruplar. Gelen sıra (eskiden yeniye) korunur. */
export function groupByDay(entries: ParticipantEntry[]): EntryDay[] {
  const days = new Map<string, ParticipantEntry[]>();
  for (const entry of entries) {
    const day = istanbulDay(entry.created_at);
    const list = days.get(day);
    if (list) {
      list.push(entry);
    } else {
      days.set(day, [entry]);
    }
  }
  return [...days].map(([day, list]) => ({ day, entries: list }));
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Adresteki ?participant değeri geçerli bir kullanıcı kimliği mi? Bozuk değer sorguya gitmez. */
export function isUserId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
