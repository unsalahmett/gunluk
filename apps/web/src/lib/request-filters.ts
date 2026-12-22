// 10 · GNL-3.6-T3 · Talep kutusu filtreleri (AC3): tür, durum, atanan grup ve tarih aralığı.
//
// Filtreler adreste durur (?type=&status=&group=&iteration=&from=&to=); sayfa yenilenince ya da bağlantı paylaşılınca kaybolmaz.
// Sekmelerle birlikte çalışır: sekme (?tab=) ile filtreler "ve" ile birleşir, sekme değişince filtreler korunur.
// Bu dosya yalnız adresle filtre arasındaki dönüşümü yapar; sunucuda ve tarayıcıda kullanılabilir.
//
// 05 · GNL-8.3-T1: "Yalnız gecikenler" (?overdue=1). Gecikme kuralı veritabanında (gunluk.is_overdue,
// divizyon-veri 20261212200000_gunluk_geciken_talep.sql); burada yalnız adres ↔ filtre dönüşümü var.
//
// 27 · GNL-3.6-T4 · İterasyon filtresi (?iteration=): gunluk.requests.program_id, ortak.iterations.id'ye bağlı (bigint).
// create_request 11 Aralık'tan beri doldurur; daha eski taleplerde boş, bu yüzden bir iterasyon seçilince görünmezler.

export type RequestFilters = {
  /** gunluk.request_types.id; null: tüm türler. */
  typeId: string | null;
  /** gunluk.request_statuses.code; null: tüm durumlar. */
  status: string | null;
  /** gunluk.groups.id; null: tüm gruplar. */
  groupId: string | null;
  /** ortak.iterations.id (gunluk.requests.program_id); null: tüm iterasyonlar. */
  iterationId: string | null;
  /** Oluşturulma tarihi, YYYY-MM-DD (İstanbul günü); null: alt sınır yok. */
  from: string | null;
  /** Oluşturulma tarihi, YYYY-MM-DD (İstanbul günü, dahil); null: üst sınır yok. */
  to: string | null;
  /** true: yalnız geciken talepler (GNL-8.3-T1). */
  overdue: boolean;
};

export const NO_FILTERS: RequestFilters = {
  typeId: null,
  status: null,
  groupId: null,
  iterationId: null,
  from: null,
  to: null,
  overdue: false,
};

type SearchParamValue = string | string[] | undefined;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS_PATTERN = /^[a-z_]{1,40}$/;
/** bigint kimlik: başında sıfır olmayan, en çok 18 basamak (bigint sınırını aşmaz). */
const BIGINT_ID_PATTERN = /^[1-9]\d{0,17}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function first(value: SearchParamValue): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === undefined || raw === "" ? null : raw;
}

/** Gerçek bir takvim günü mü (ör. 2026-02-30 değil)? */
function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Adresteki filtreleri okur. Bozuk değer (elle değiştirilmiş adres) yok sayılır, veritabanına gönderilmez:
 * böylece "geçersiz uuid" gibi bir hata sayfayı düşürmez.
 */
export function parseRequestFilters(params: Record<string, SearchParamValue>): RequestFilters {
  const typeId = first(params.type);
  const status = first(params.status);
  const groupId = first(params.group);
  const iterationId = first(params.iteration);
  const from = first(params.from);
  const to = first(params.to);

  return {
    typeId: typeId !== null && UUID_PATTERN.test(typeId) ? typeId : null,
    status: status !== null && STATUS_PATTERN.test(status) ? status : null,
    groupId: groupId !== null && UUID_PATTERN.test(groupId) ? groupId : null,
    iterationId: iterationId !== null && BIGINT_ID_PATTERN.test(iterationId) ? iterationId : null,
    from: from !== null && isValidDate(from) ? from : null,
    to: to !== null && isValidDate(to) ? to : null,
    // Yalnız "1" açar; başka her değer filtre yok sayılır.
    overdue: first(params.overdue) === "1",
  };
}

/** Filtreleri adres parametrelerine yazar; boş filtre adrese girmez. */
export function writeRequestFilters(params: URLSearchParams, filters: RequestFilters): URLSearchParams {
  if (filters.typeId) params.set("type", filters.typeId);
  if (filters.status) params.set("status", filters.status);
  if (filters.groupId) params.set("group", filters.groupId);
  if (filters.iterationId) params.set("iteration", filters.iterationId);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.overdue) params.set("overdue", "1");
  return params;
}

export function hasAnyFilter(filters: RequestFilters): boolean {
  return Object.values(filters).some((value) => value !== null && value !== false);
}

/**
 * İstanbul gününün başlangıcı, veritabanının anlayacağı biçimde. Türkiye 2016'dan beri yaz saati uygulamıyor,
 * fark her zaman +03:00.
 */
function istanbulDayStart(date: string): string {
  return `${date}T00:00:00+03:00`;
}

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Tarih aralığının created_at sınırları: başlangıç gününün 00:00'ı (dahil) ve bitiş gününden sonraki günün 00:00'ı
 * (hariç). Böylece bitiş günü bütünüyle aralığa girer.
 */
export function createdAtBounds(filters: Pick<RequestFilters, "from" | "to">): {
  gte: string | null;
  lt: string | null;
} {
  return {
    gte: filters.from ? istanbulDayStart(filters.from) : null,
    lt: filters.to ? istanbulDayStart(nextDay(filters.to)) : null,
  };
}

// ---------------------------------------------------------------------------------------------
// 10 · GNL-3.6-T3 (revize, PO 20 Aralık) · Panelde tür filtresi yalnız etkin türleri gösterir: talep türleri
// Destek ve Geri bildirim olarak sadeleşince (01 · GNL-2.1-T1) eski türler pasif kalır ve filtrede görünmez.
// Eski talepler silinmez; "Tüm türler" seçiliyken listede durur. Adresteki filtre pasif bir türü gösteriyorsa o tür
// "(pasif)" etiketiyle kalır, seçim kendiliğinden "Tüm türler"e düşmesin. Gruplar da aynı kuralla süzülür (GNL-8.1-T2).
// ---------------------------------------------------------------------------------------------

export type ActiveRow = { id: string; name: string; is_active: boolean };

/** Etkin satırlar ve (pasif olsa bile) seçili satır; pasif seçili satırın adına `inactiveSuffix` eklenir. */
export function activeFilterOptions(
  rows: readonly ActiveRow[],
  selectedId: string | null,
  inactiveSuffix: string,
): { value: string; label: string }[] {
  return rows
    .filter((row) => row.is_active || row.id === selectedId)
    .map((row) => ({ value: row.id, label: row.is_active ? row.name : `${row.name} ${inactiveSuffix}` }));
}
