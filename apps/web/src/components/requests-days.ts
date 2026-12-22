// Talepler ekranının gün hesapları. Günler hep İstanbul takvimine göre "YYYY-AA-GG" metnidir; "bugün" sunucu
// sayfasında istanbulToday() ile bir kez alınır ve aşağı aktarılır (render saf kalır, saat okunmaz).

const DAY_MS = 86_400_000;
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });

/** Zaman damgasının İstanbul'daki günü (YYYY-AA-GG). */
export function istanbulDay(iso: string): string {
  return dayKey.format(new Date(iso));
}

/** Günü `delta` gün kaydırır (YYYY-AA-GG → YYYY-AA-GG). */
export function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * DAY_MS).toISOString().slice(0, 10);
}

/** İki gün arasındaki tam gün farkı (to - from). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}
