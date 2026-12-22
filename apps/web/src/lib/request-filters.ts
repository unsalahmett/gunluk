// Talepler sayfasının adres ↔ süzme dönüşümü. Sunucuda ve tarayıcıda kullanılabilir.
//
// Sayfa açılınca hiçbir süzme yoktur: kişinin görebildiği bütün talepler listelenir (21 Aralık revizesi; sekmeler ve
// tür / grup / iterasyon / tarih / "yalnız gecikenler" filtreleri kaldırıldı). Kalan iki daraltma:
// - Durum (?status=): üstteki durum kartına basınca. Karta yeniden basınca kalkar.
// - Arama (?q=): üst çubuktaki arama kutusu Talepler sayfasındayken takip numarası ve başlıkta arar.
// Eski bağlantılardaki ?tab=, ?type=, ?group=, ?iteration=, ?from=, ?to=, ?overdue= yok sayılır.

export type RequestFilters = {
  /** gunluk.request_statuses.code; null: tüm durumlar. */
  status: string | null;
  /** Takip numarası ya da başlıkta geçen metin (?q=); null: arama yok. */
  query: string | null;
};

export const NO_FILTERS: RequestFilters = {
  status: null,
  query: null,
};

/** Arama metninin en uzun hâli (kayıt aramasıyla aynı sınır). */
export const REQUEST_QUERY_MAX_LENGTH = 100;

type SearchParamValue = string | string[] | undefined;

const STATUS_PATTERN = /^[a-z_]{1,40}$/;

function first(value: SearchParamValue): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === undefined || raw === "" ? null : raw;
}

/**
 * Arama metnini sadeleştirir: PostgREST filtre sözdiziminde anlamı olan (virgül, parantez, tırnak, ters bölü) ve LIKE
 * joker karakterleri (%, _, *) boşluğa çevrilir; böylece kullanıcı metni sorgunun yapısını değiştiremez.
 */
function parseQuery(raw: string | null): string | null {
  if (raw === null) return null;
  const clean = raw.replace(/[%_*,()"'\\:]/g, " ").replace(/\s+/g, " ").trim().slice(0, REQUEST_QUERY_MAX_LENGTH);
  return clean === "" ? null : clean;
}

/**
 * Adresteki süzmeyi okur. Bozuk değer (elle değiştirilmiş adres) yok sayılır, veritabanına gönderilmez.
 */
export function parseRequestFilters(params: Record<string, SearchParamValue>): RequestFilters {
  const status = first(params.status);
  return {
    status: status !== null && STATUS_PATTERN.test(status) ? status : null,
    query: parseQuery(first(params.q)),
  };
}

/** Süzmeyi adres parametrelerine yazar; boş değer adrese girmez. */
export function writeRequestFilters(params: URLSearchParams, filters: RequestFilters): URLSearchParams {
  if (filters.status) params.set("status", filters.status);
  if (filters.query) params.set("q", filters.query);
  return params;
}

export function hasAnyFilter(filters: RequestFilters): boolean {
  return filters.status !== null || filters.query !== null;
}

/** Talepler sayfasının adresi: süzme ve sayfa (1. sayfa adrese yazılmaz). */
export function requestsHref(filters: RequestFilters = NO_FILTERS, page = 1): string {
  const params = writeRequestFilters(new URLSearchParams(), filters);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/requests?${query}` : "/requests";
}
