// 07 · GNL-3.2-T1 · Kayıt listesinin arama ve filtreleri. Filtreler URL'de tutulur:
//   /records?q=ayşe&squad=3&sprint=2&kind=work_done&from=2026-12-01&to=2026-12-05&page=2
// squad ve kind birden çok kez verilebilir (?kind=work_done&kind=interaction). kind grup adıdır; eski değer
// (memory, learning) gelirse grubuna genişler.
// Sunucuya özel değil: arama formu (GNL-3.2-T2) da bu dosyayı kullanır.

/** Değerler gunluk.entry_kind'den (20261208130200_gunluk_kayit; interaction ve memory divizyon-veri #84 ile eklendi). Sıra veritabanındaki gibi (GNL-1.3). */
export const RECORD_KINDS = ["work_done", "experience", "interaction", "memory", "learning"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/**
 * Ekranda üç tür var (mobildeki revizyonla aynı, record-types.ts): veritabanında beş değer duruyor, eski değerler
 * gruplarına eşlenir: Anı → Etkileşim ve anı, Öğrenme → Deneyim ve öğrenme. Her grup yeni kayıtta yazılan değeriyle
 * anılır. Sıra kayıt formundaki gibi.
 */
export const KIND_GROUPS = ["interaction", "experience", "work_done"] as const satisfies readonly RecordKind[];
export type KindGroup = (typeof KIND_GROUPS)[number];

const KIND_GROUP: Record<RecordKind, KindGroup> = {
  interaction: "interaction",
  memory: "interaction",
  experience: "experience",
  learning: "experience",
  work_done: "work_done",
};

export function kindGroupOf(kind: RecordKind): KindGroup {
  return KIND_GROUP[kind];
}

/** Bir grubun veritabanındaki bütün değerleri (süzgeç için). */
export function kindsInGroup(group: KindGroup): RecordKind[] {
  return RECORD_KINDS.filter((kind) => KIND_GROUP[kind] === group);
}

/** Süzgeçteki türlerin grupları, tekrarsız ve ekran sırasında. */
export function kindGroupsOf(kinds: readonly RecordKind[]): KindGroup[] {
  return KIND_GROUPS.filter((group) => kinds.some((kind) => KIND_GROUP[kind] === group));
}

/** Süzgeç tam olarak tek bir grubu kapsıyorsa o grup (tür sekmesinin seçili görünmesi için). */
export function selectedKindGroup(kinds: readonly RecordKind[] | null): KindGroup | null {
  if (!kinds) return null;
  const groups = kindGroupsOf(kinds);
  return groups.length === 1 && kindsInGroup(groups[0]).every((kind) => kinds.includes(kind)) ? groups[0] : null;
}

/** Arama metninin en uzun hali; daha uzunu kesilir. */
export const QUERY_MAX_LENGTH = 100;

export type RecordsFilters = {
  /** Ad soyadda ve kayıt metninde aranır; boşsa null. */
  query: string | null;
  squadIds: number[] | null;
  sprintId: number | null;
  kinds: RecordKind[] | null;
  /** YYYY-MM-DD, İstanbul günü; iki uç dahil. */
  from: string | null;
  to: string | null;
};

export const EMPTY_FILTERS: RecordsFilters = {
  query: null,
  squadIds: null,
  sprintId: null,
  kinds: null,
  from: null,
  to: null,
};

type SearchParams = Record<string, string | string[] | undefined>;

function all(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function first(value: string | string[] | undefined): string | undefined {
  return all(value)[0];
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parseIds(value: string | string[] | undefined): number[] | null {
  const ids = [...new Set(all(value).map(parseId).filter((id) => id !== null))];
  return ids.length > 0 ? ids : null;
}

/** URL'deki her tür grubuyla genişler: ?kind=interaction eski Anı kayıtlarını da getirir. */
function parseKinds(value: string | string[] | undefined): RecordKind[] | null {
  const groups = new Set(RECORD_KINDS.filter((kind) => all(value).includes(kind)).map(kindGroupOf));
  const kinds = RECORD_KINDS.filter((kind) => groups.has(kindGroupOf(kind)));
  return kinds.length > 0 ? kinds : null;
}

/** "2026-12-05" gibi gerçek bir günse aynen döner, değilse null (ör. "2026-02-30"). */
function parseDate(value: string | string[] | undefined): string | null {
  const raw = first(value);
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const date = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(raw) ? raw : null;
}

function parseQuery(value: string | string[] | undefined): string | null {
  const query = (first(value) ?? "").trim().slice(0, QUERY_MAX_LENGTH);
  return query === "" ? null : query;
}

/** URL'deki filtreleri okur. Geçersiz değerler yok sayılır; liste hata vermek yerine o filtre olmadan açılır. */
export function parseRecordsFilters(params: SearchParams): RecordsFilters {
  const sprintId = first(params.sprint);
  return {
    query: parseQuery(params.q),
    squadIds: parseIds(params.squad),
    sprintId: sprintId === undefined ? null : parseId(sprintId),
    kinds: parseKinds(params.kind),
    from: parseDate(params.from),
    to: parseDate(params.to),
  };
}

export function hasActiveFilters(filters: RecordsFilters): boolean {
  return Object.values(filters).some((value) => value !== null);
}

/** Filtreleri ve sayfayı URL sorgusuna çevirir. 1. sayfa ve boş filtreler yazılmaz. */
export function recordsSearchParams(filters: RecordsFilters, page = 1): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  filters.squadIds?.forEach((id) => params.append("squad", String(id)));
  if (filters.sprintId !== null) params.set("sprint", String(filters.sprintId));
  if (filters.kinds) kindGroupsOf(filters.kinds).forEach((group) => params.append("kind", group));
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (page > 1) params.set("page", String(page));
  return params;
}
