// 26 · GNL-3.5-T2 · Ekip karşılaştırma ekranının dönem ve ekip seçimi. Seçimler URL'de tutulur:
//   /team-comparison?sprint=3&squad=1&squad=2          dönem sprint (AC2)
//   /team-comparison?sprint=&from=2026-12-01&to=2026-12-05&squad=1   dönem tarih aralığı (AC2)
// squad birden çok kez verilebilir (AC3); hiç verilmezse bütün ekipler.
// Sunucuya özel değil: seçim formu da bu dosyayı kullanır.

import type { SprintOption } from "@/lib/filter-options";

/** Seçilen dönem: sprint ya da tarih aralığı (uçlar dahil, YYYY-MM-DD). Aralığın iki ucu da boşsa bütün program günleri. */
export type CoveragePeriod =
  | { kind: "sprint"; sprintId: number }
  | { kind: "range"; from: string | null; to: string | null };

export type CoverageFilters = {
  period: CoveragePeriod;
  /** Seçilen ekipler; null ise bütün ekipler. */
  squadIds: number[] | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

function all(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return raw !== undefined && raw !== "" && Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** "2026-12-05" gibi gerçek bir günse aynen döner, değilse null (ör. "2026-02-30"). */
function parseDate(value: string | string[] | undefined): string | null {
  const raw = all(value)[0];
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const date = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(raw) ? raw : null;
}

/**
 * Varsayılan dönem: bugünü kapsayan sprint; yoksa en son başlamış sprint; hiç sprint yoksa bütün program günleri.
 * Katılım ekranındaki varsayılanla aynı (GNL-3.4-T2).
 */
export function defaultPeriod(sprints: SprintOption[], today: string): CoveragePeriod {
  const started = sprints.filter((s) => s.startsOn <= today).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const current = started.find((s) => s.endsOn >= today) ?? started[0];
  return current ? { kind: "sprint", sprintId: current.id } : { kind: "range", from: null, to: null };
}

/**
 * URL'deki seçimi okur. Adreste hiç dönem yoksa (ilk açılış) varsayılan dönem kullanılır. sprint boş gönderildiyse
 * (formda "Tarih aralığı" seçili) dönem tarih aralığıdır. Geçersiz değerler yok sayılır.
 */
export function parseCoverageFilters(params: SearchParams, fallback: CoveragePeriod): CoverageFilters {
  const ids = [...new Set(all(params.squad).map(parseId).filter((id) => id !== null))];
  const squadIds = ids.length > 0 ? ids : null;

  const hasPeriod = params.sprint !== undefined || params.from !== undefined || params.to !== undefined;
  if (!hasPeriod) return { period: fallback, squadIds };

  const sprintId = parseId(all(params.sprint)[0]);
  const period: CoveragePeriod =
    sprintId !== null
      ? { kind: "sprint", sprintId }
      : { kind: "range", from: parseDate(params.from), to: parseDate(params.to) };
  return { period, squadIds };
}
