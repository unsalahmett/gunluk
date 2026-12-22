import type { CoverageRow } from "@/lib/coverage-query";

// Ekip karşılaştırma özeti; hem sunucu (araç çubuğundaki özet) hem tablo (ortalama çizgisi) kullanır.

/** Program ortalaması: oranı olan ekiplerin toplam kayıtlı günü / toplam katılımcı-günü. */
export function coverageAverage(rows: CoverageRow[]): number | null {
  const rated = rows.filter((r) => r.coverage !== null);
  const member = rated.reduce((s, r) => s + r.member_days, 0);
  return member > 0 ? rated.reduce((s, r) => s + r.entry_days, 0) / member : null;
}

/** En yüksek oranlı ekip; oranı olan ekip yoksa null. */
export function coverageTop(rows: CoverageRow[]): (CoverageRow & { coverage: number }) | null {
  let top: (CoverageRow & { coverage: number }) | null = null;
  for (const r of rows) {
    if (r.coverage !== null && (top === null || r.coverage > top.coverage)) top = { ...r, coverage: r.coverage };
  }
  return top;
}
