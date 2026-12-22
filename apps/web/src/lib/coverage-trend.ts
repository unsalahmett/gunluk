import { istanbulToday } from "@/lib/attendance-grid";
import { type DateRange, fetchAttendance } from "@/lib/attendance-query";
import { checkRecordsAccess } from "@/lib/panel-access";

// Ekip karşılaştırma · günlük kapsama eğrisi. Her program günü, her ekip için: kayıt bırakan katılımcı / o gün
// ekipte olan katılımcı. Kaynak katılım tablosu (gunluk.squad_attendance, kişi × gün); toplama SUNUCUDA yapılır,
// tarayıcıya yalnız ekip başına günlük oranlar gider (kişi bazlı veri gitmez).
// squad_attendance kişi bazlı olduğu için yalnız kayıtları görebilen (program ekibi, mentor) bu eğriyi alır;
// Direktörlük için null döner ve grafik çizilmez (PO, 7 Aralık: Direktörlük yalnız toplu sonucu görür).

export type TrendSeries = {
  squad_id: number;
  squad_name: string;
  /** days ile aynı sırada; o gün ekipte kimse yoksa null (çizgide boşluk). */
  values: (number | null)[];
};

export type CoverageTrend = {
  /** Program günleri, YYYY-MM-DD, artan. */
  days: string[];
  series: TrendSeries[];
  /** Seçili ekiplerin toplamı üzerinden günlük oran (program ortalaması çizgisi). */
  average: (number | null)[];
};

const DAY_MS = 86_400_000;
/** Aralığın başı boşsa son bu kadar gün gösterilir. */
const DEFAULT_SPAN_DAYS = 14;

export async function fetchCoverageTrend(range: DateRange, squadIds: number[] | null): Promise<CoverageTrend | null> {
  const access = await checkRecordsAccess();
  if (access.status === "denied") return null;

  // Gelecek günler henüz yaşanmadı: bitiş en geç bugün.
  const today = istanbulToday();
  const to = range.to && range.to < today ? range.to : today;
  const from =
    range.from ?? new Date(Date.parse(`${to}T00:00:00Z`) - (DEFAULT_SPAN_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  if (from > to) return { days: [], series: [], average: [] };

  let rows;
  try {
    rows = await fetchAttendance(null, { from, to });
  } catch {
    return null;
  }

  const wanted = squadIds ? new Set(squadIds) : null;
  const daySet = new Set<string>();
  // ekip → gün → [kayıtlı, toplam]
  const bySquad = new Map<number, { name: string; days: Map<string, [number, number]> }>();
  const total = new Map<string, [number, number]>();
  for (const r of rows) {
    if (wanted && !wanted.has(r.squad_id)) continue;
    daySet.add(r.program_day);
    let squad = bySquad.get(r.squad_id);
    if (!squad) {
      squad = { name: r.squad_name, days: new Map() };
      bySquad.set(r.squad_id, squad);
    }
    const cell = squad.days.get(r.program_day) ?? [0, 0];
    const sum = total.get(r.program_day) ?? [0, 0];
    if (r.has_entry) {
      cell[0] += 1;
      sum[0] += 1;
    }
    cell[1] += 1;
    sum[1] += 1;
    squad.days.set(r.program_day, cell);
    total.set(r.program_day, sum);
  }

  const days = [...daySet].sort();
  const rate = (c: [number, number] | undefined) => (c && c[1] > 0 ? c[0] / c[1] : null);
  const series = [...bySquad.entries()]
    .map(([squad_id, s]) => ({ squad_id, squad_name: s.name, values: days.map((d) => rate(s.days.get(d))) }))
    .sort((a, b) => a.squad_name.localeCompare(b.squad_name, "tr"));
  return { days, series, average: days.map((d) => rate(total.get(d))) };
}
