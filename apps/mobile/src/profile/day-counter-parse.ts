// GNL-9.1-T1: Profil'deki "X / Y Program günü" ortak sayaçtan (gunluk.my_day_counter) okunur; takvim, Kazanım özeti
// ve İstatistiklerim ile aynı değer. Supabase import'u yok: birim testi node --test ile çalışır.

/** my_day_counter'ın tek satırı: X kayıt bırakılan program günü, Y bugüne kadar geçen program günü. */
export type DayCounterRow = { entry_days: number | null; program_days: number | null };

export type DayCounter = { recordedDays: number; programDays: number };

/** Satır gelmezse ya da alan boşsa 0 sayılır. */
export function parseDayCounter(rows: readonly DayCounterRow[] | null): DayCounter {
  const row = rows?.[0];
  return { recordedDays: row?.entry_days ?? 0, programDays: row?.program_days ?? 0 };
}
