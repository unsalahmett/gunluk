// 34 · GNL-2.R2 · Talepler listesinin arama ve filtreleri (31 · GNL-2.7-T1'in revizesi bu task'a taşındı).
//
// Arama ve üç filtre birlikte "ve" ile çalışır; filtrelerde varsayılan "Tümü".
// - Tür: seçenekler gunluk.request_types'tan, koda yazılmaz; tabloya yeni tür eklenince menüde kendiliğinden çıkar.
// - Kimin: Tümü ya da Benim (yalnız kişinin kendi talepleri).
// - Durum: seçenekler gunluk.request_statuses'tan; İptal edildi menüde yok, çünkü iptal edilen talepler listede
//   hiç görünmez (Tümü, Açık, Üstlenildi, Yanıtlandı, Kapandı).
// - Arama: başlık, açıklama, talep numarası ve tür; en az 2 harf, yazma bitince (veritabanında
//   gunluk.search_requests, Türkçe harf duyarsız).
// Sorgu tarafı my-requests-query.ts'de.

import { supabase } from '../lib/supabase';

/** Arama en az bu kadar harfle başlar; daha kısası arama yokmuş gibi davranır. */
export const MIN_SEARCH_LENGTH = 2;

/** Yazma bittikten bu kadar sonra arama kendiliğinden yapılır (ms). */
export const SEARCH_DELAY_MS = 400;

/** Listede hiç görünmeyen durum (34: iptal edilen talepler listede görünmez). */
export const HIDDEN_STATUS = 'cancelled';

export type OwnerFilter = 'all' | 'mine';

export type MyRequestsFilters = {
  /** gunluk.request_statuses.code; null: Tümü. */
  status: string | null;
  /** gunluk.request_types.id; null: Tümü. */
  typeId: string | null;
  /** Kimin: Tümü ya da yalnız kişinin kendi talepleri. */
  owner: OwnerFilter;
  /** Sorguya giden arama (kırpılmış); MIN_SEARCH_LENGTH'ten kısaysa boş. */
  query: string;
};

export const ALL_FILTERS: MyRequestsFilters = { status: null, typeId: null, owner: 'all', query: '' };

export type FilterOption = { value: string; label: string };

export type MyRequestsFilterOptions = {
  statuses: FilterOption[];
  types: FilterOption[];
};

/** Yazılan metinden sorguya gidecek arama: kırpılır, 2 harften kısaysa arama yok sayılır. */
export function searchQueryOf(text: string): string {
  const trimmed = text.trim();
  return trimmed.length >= MIN_SEARCH_LENGTH ? trimmed : '';
}

/** Tür, kimin ya da durum filtresi seçili mi (arama hariç; boş liste mesajı ikisini ayırır). */
export function isFiltered(filters: MyRequestsFilters): boolean {
  return filters.status !== null || filters.typeId !== null || filters.owner !== 'all';
}

export function isSearching(filters: MyRequestsFilters): boolean {
  return filters.query !== '';
}

export function sameFilters(a: MyRequestsFilters, b: MyRequestsFilters): boolean {
  return a.status === b.status && a.typeId === b.typeId && a.owner === b.owner && a.query === b.query;
}

type StatusRow = { code: string; name: string };
type TypeRow = { id: string; name: string };

/**
 * Filtre seçenekleri: durumlar ve türler, tablodaki sırayla (sort_order, sonra ad).
 * İptal edildi durumu çıkarılır. Pasif türler de listelenir: eski talepler pasife alınmış bir türde olabilir.
 * İki tablo da oturum açan herkese okunur (RLS "okur" politikaları). Hata olursa fırlatır.
 */
export async function fetchMyRequestsFilterOptions(): Promise<MyRequestsFilterOptions> {
  const [statusesResult, typesResult] = await Promise.all([
    supabase
      .schema('gunluk')
      .from('request_statuses')
      .select('code, name')
      .neq('code', HIDDEN_STATUS)
      .order('sort_order')
      .overrideTypes<StatusRow[], { merge: false }>(),
    supabase
      .schema('gunluk')
      .from('request_types')
      .select('id, name')
      .order('sort_order')
      .order('name')
      .overrideTypes<TypeRow[], { merge: false }>(),
  ]);

  if (statusesResult.error) {
    throw statusesResult.error;
  }
  if (typesResult.error) {
    throw typesResult.error;
  }

  return {
    statuses: statusesResult.data.map((row) => ({ value: row.code, label: row.name })),
    types: typesResult.data.map((row) => ({ value: row.id, label: row.name })),
  };
}
