import type { CoverageRow } from "@/lib/coverage-query";

// Ekip karşılaştırma · oran eşikleri ve ortak biçimler. Sunucu bileşenleri (özet kartları, kürsü) ve istemci
// tablosu aynı eşikleri kullanır; "use client" dosyasından sabit alınamadığı için burada durur.

/** Oran eşikleri: %70 ve üstü iyi, %40 altı düşük (dikkat ister); arası orta. */
export const GOOD = 0.7;
export const LOW = 0.4;

export type Level = "good" | "mid" | "low";
export const level = (rate: number): Level => (rate >= GOOD ? "good" : rate < LOW ? "low" : "mid");
export const LEVEL_LABEL: Record<Level, string> = { good: "İyi", mid: "Orta", low: "Düşük" };

export type Rated = CoverageRow & { coverage: number };

export const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
export const number = new Intl.NumberFormat("tr-TR");
const points = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

/** Ortalamaya göre fark, yüzde puanı olarak ("+5,2 puan"). */
export const pointsDelta = (rate: number, average: number) => `${points.format((rate - average) * 100)} puan`;

/** Oranı olan ekipler, orandan büyükten küçüğe (eşitlikte ada göre); sıra numarası bu dizideki yer. */
export function ranked(rows: CoverageRow[]): Rated[] {
  return rows
    .filter((r): r is Rated => r.coverage !== null)
    .toSorted((a, b) => b.coverage - a.coverage || a.squad_name.localeCompare(b.squad_name, "tr"));
}

/** Satırdan katılım tablosuna geçiş: aynı ekip, aynı dönem. */
export function attendanceHref(squadId: number, range: { from: string | null; to: string | null }) {
  const p = new URLSearchParams({ squad: String(squadId) });
  if (range.from) p.set("from", range.from);
  if (range.to) p.set("to", range.to);
  return `/attendance?${p.toString()}`;
}
