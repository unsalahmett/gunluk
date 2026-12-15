// 34 · GNL-2.R2 · Talepler sorgusu: kişinin görebildiği bütün talepler (kendi talepleri dahil), iptal edilenler
// hariç, en yeni önce (created_at), 50'lik imleçle. Önceden (09 · GNL-2.6-T1) yalnız kendi talepleriydi.
// Ekran (MyRequestsPanel) fetchRequests'i ve fetchRequestCounts'u çağırır.
//
// Görme kuralı değişmez: RLS "requests: gorebilen okur" (can_see_request) kişiye görebildiği talepleri açar; burada
// user_id filtresi yalnız "Kimin: Benim" seçiliyken eklenir. Arama varsa satırlar gunluk.search_requests'ten
// (divizyon-veri, security invoker: aynı RLS) gelir.
//
// Sütunlar divizyon-veri'deki 20261208095000_gunluk_talep_sema.sql migration'ına göre.
// Üretilen DB tipleri henüz yok; satır tipi elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../lib/supabase';
import { createCursor, cursorFilter } from './my-requests-cursor';
import type { RequestListItem, RequestSummary } from './my-requests';
import { ALL_FILTERS, HIDDEN_STATUS, type MyRequestsFilters } from './my-requests-filters';
import { formatUserName, type UserNameRow } from './request-assignment-query';
import { UNKNOWN_CLAIMER } from './request-detail-query';

/** Bir sayfadaki talep sayısı. Kabul kriterinde sayı yok; Kayıtlarım'la (GNL-1.10) aynı tutuldu. */
export const PAGE_SIZE = 50;

/**
 * gunluk.requests'ten okunan sütunlar. Tür adı request_types, durum adı ve kısa açıklaması
 * request_statuses ilişkisinden gelir (GNL-2.6-T2: "durum isimleri tablodan gelsin").
 */
export const REQUEST_COLUMNS =
  'id, tracking_no, title, status, updated_at, type:request_types(name), ' +
  'status_info:request_statuses(name, description)';

export type RequestRow = {
  id: string;
  tracking_no: string;
  title: string;
  status: string;
  updated_at: string;
  type: { name: string } | null;
  status_info: { name: string; description: string } | null;
};

/** Listenin okuduğu sütunlar: özet sütunları, talep sahibi ve açılma zamanı. */
const LIST_COLUMNS = `${REQUEST_COLUMNS}, user_id, created_at`;

export type RequestListRow = RequestRow & { user_id: string; created_at: string };
export type ClaimRow = { request_id: string; user_id: string };

export type MyRequestsPage = {
  requests: RequestListItem[];
  /** Sonraki sayfa için fetchMyRequests'e verilecek değer; son sayfadaysa null. */
  nextCursor: string | null;
};

export function toSummary(row: RequestRow): RequestSummary {
  // status ve type_id zorunlu, katalog tabloları oturum açan herkese okunur;
  // ilişki boş gelirse veri ya da izin bozuktur.
  if (!row.status_info) {
    throw new Error(`Talep durumu okunamadı: ${row.tracking_no}`);
  }
  // type_id zorunlu ve request_types herkese okunur; ilişki boş gelirse veri ya da izin bozuktur.
  if (!row.type) {
    throw new Error(`Talep türü okunamadı: ${row.tracking_no}`);
  }
  return {
    id: row.id,
    trackingNo: row.tracking_no,
    title: row.title,
    typeName: row.type.name,
    status: row.status,
    statusLabel: row.status_info.name,
    statusDescription: row.status_info.description,
    updatedAt: row.updated_at,
  };
}

/**
 * Satırları, üstlenmeleri ve kişi adlarını kartın biçimine çevirir. Üstlenmeler üstlenme sırasıyla gelir.
 * Adı okunamayan kişi atlanmaz, yerine "—" yazılır; liste hataya düşmez.
 */
export function toListItems(
  rows: RequestListRow[],
  claims: ClaimRow[],
  users: UserNameRow[],
  me: string,
): RequestListItem[] {
  const nameOf = (userId: string): string => {
    const user = users.find((candidate) => candidate.id === userId);
    return user ? formatUserName(user) : UNKNOWN_CLAIMER;
  };
  return rows.map((row) => ({
    ...toSummary(row),
    createdAt: row.created_at,
    isMine: row.user_id === me,
    ownerName: nameOf(row.user_id),
    claimedBy: claims.filter((claim) => claim.request_id === row.id).map((claim) => nameOf(claim.user_id)),
  }));
}

async function currentUserId(): Promise<string> {
  // Oturum yalnız "Kimin: Benim" filtresi ve "Senin talebin" işareti için okunur; yetkiyi RLS korur.
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw error;
  }
  const userId = data.session?.user.id;
  if (!userId) {
    throw new Error('Talepler için oturum gerekli.');
  }
  return userId;
}

type MyRequestsOptions = {
  /** Önceki sayfanın `nextCursor` değeri; ilk sayfa için verilmez. */
  cursor?: string | null;
  /**
   * Arama, tür, kimin ve durum; verilmezse Tümü. İmleç yalnız aynı filtreyle üretildiği sorguda geçerlidir:
   * filtre değişince liste ilk sayfadan (imleçsiz) yeniden istenir.
   */
  filters?: MyRequestsFilters;
  /**
   * İlk sayfadan kaç talep getirileceği; verilmezse PAGE_SIZE. Detaydan dönünce liste, ekranda o an kaç talep
   * varsa o kadarıyla tazelenir: listedeki yer kaybolmaz (34).
   */
  limit?: number;
};

/**
 * Görülebilen taleplerden bir sayfa getirir (en yeni önce), kart için talep sahibi ve üstlenen adlarıyla.
 * Hata olursa fırlatır; ekran hata durumunu ve "Tekrar dene"yi gösterir.
 */
// Arama gunluk.search_requests'e bağlı (divizyon-veri#254). Fonksiyon veritabanında yoksa PostgREST
// PGRST202 döner; liste bu durumda "yüklenemedi" yerine aramanın kullanılamadığını söyler, filtreler çalışır.
export class SearchUnavailableError extends Error {
  constructor(cause: unknown) {
    super('Talep araması kullanılamıyor (search_requests yok).', { cause });
    this.name = 'SearchUnavailableError';
  }
}

export function isMissingSearchFunction(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'PGRST202';
}

export async function fetchRequests({
  cursor = null,
  filters = ALL_FILTERS,
  limit = PAGE_SIZE,
}: MyRequestsOptions = {}): Promise<MyRequestsPage> {
  const me = await currentUserId();
  const gunluk = supabase.schema('gunluk');

  const table = gunluk.from('requests').select(LIST_COLUMNS);
  // search_requests `setof gunluk.requests` döner: satırlar ve süzme/sıralama aynıdır. Üretilen DB tipleri
  // olmadığından supabase-js rpc sonucunu tek nesne sanar; tipi tablo sorgusununkiyle aynı kabul ediyoruz.
  const source =
    filters.query !== ''
      ? (gunluk.rpc('search_requests', { p_query: filters.query }).select(LIST_COLUMNS) as unknown as typeof table)
      : table;
  // İptal edilen talepler listede görünmez (34).
  let query = source.neq('status', HIDDEN_STATUS);

  // Filtreler sıralamayı değiştirmez; imleç (created_at, id) filtreli listede de aynı şekilde çalışır.
  if (filters.owner === 'mine') {
    query = query.eq('user_id', me);
  }
  if (filters.status !== null) {
    query = query.eq('status', filters.status);
  }
  if (filters.typeId !== null) {
    query = query.eq('type_id', filters.typeId);
  }
  if (cursor !== null) {
    query = query.or(cursorFilter(cursor));
  }

  // Bir fazlasını isteyip sonraki sayfa olup olmadığını ek sorgu yapmadan anlarız.
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1)
    .overrideTypes<RequestListRow[], { merge: false }>();

  if (error) {
    if (filters.query !== '' && isMissingSearchFunction(error)) {
      throw new SearchUnavailableError(error);
    }
    throw error;
  }

  const hasMore = data.length > limit;
  const page = hasMore ? data.slice(0, limit) : data;
  const last = page[page.length - 1];

  // Kart için üstlenenler ve adlar: sayfadaki talepler için iki ek sorgu. request_claims'i RLS talebi görebilene,
  // ortak.users'ı oturum açan herkese açar. Okunamazsa liste yine açılır, ad yerine "—" görünür.
  let claims: ClaimRow[] = [];
  let users: UserNameRow[] = [];
  if (page.length > 0) {
    const claimsResult = await gunluk
      .from('request_claims')
      .select('request_id, user_id')
      .in('request_id', page.map((row) => row.id))
      .order('claimed_at', { ascending: true })
      .overrideTypes<ClaimRow[], { merge: false }>();
    if (claimsResult.error) {
      console.error('Talepler üstlenenler okunamadı', claimsResult.error);
    } else {
      claims = claimsResult.data;
    }

    const userIds = [...new Set([...page.map((row) => row.user_id), ...claims.map((claim) => claim.user_id)])];
    const usersResult = await supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname')
      .in('id', userIds)
      .overrideTypes<UserNameRow[], { merge: false }>();
    if (usersResult.error) {
      console.error('Talepler kişi adları okunamadı', usersResult.error);
    } else {
      users = usersResult.data;
    }
  }

  return {
    requests: toListItems(page, claims, users, me),
    nextCursor: hasMore && last ? createCursor({ createdAt: last.created_at, id: last.id }) : null,
  };
}

/** Başlığın altındaki "X talep · Y açık": görülebilen ve iptal edilmemiş talepler; açık = Kapandı olmayanlar. */
export async function fetchRequestCounts(): Promise<{ total: number; open: number }> {
  const gunluk = supabase.schema('gunluk');
  const [totalResult, openResult] = await Promise.all([
    gunluk.from('requests').select('id', { count: 'exact', head: true }).neq('status', HIDDEN_STATUS),
    gunluk.from('requests').select('id', { count: 'exact', head: true }).not('status', 'in', `(${HIDDEN_STATUS},closed)`),
  ]);
  if (totalResult.error) {
    throw totalResult.error;
  }
  if (openResult.error) {
    throw openResult.error;
  }
  return { total: totalResult.count ?? 0, open: openResult.count ?? 0 };
}
