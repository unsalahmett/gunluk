import "server-only";

import { createdAtBounds, type RequestFilters } from "@/lib/request-filters";
import { createClient } from "@/lib/supabase/server";

// 03 · GNL-3.6-T1 · Talep görme kuralını bağla ve "panelde ilk açılma" alanını doldur.
//
// Görme kuralı: panel talepleri doğrudan gunluk.requests'ten okur. Hangi taleplerin döneceğine RLS karar verir;
// politika tek kurala bağlı: gunluk.can_see_request (GNL-2.10-T1, divizyon-veri 20261209281000_gunluk_talep_erisim_kurali.sql).
// Burada ayrı bir okuma kuralı ya da kullanıcıya göre filtre yazılmaz (kabul kriteri 1).
//
// İlk açılma: gunluk.mark_request_opened_in_panel(id) (divizyon-veri 20261208095000_gunluk_talep_sema.sql).
// Yalnız talebin sorumlusu çağırabilir; alanı yalnız boşsa doldurur, sonraki açılışlarda değiştirmez (kabul kriteri 2).
// Bu davranışın testi veritabanında: divizyon-veri supabase/tests/gunluk/request_panel_open.test.sql.
//
// Kullananlar: 09 · GNL-3.6-T2 Talep kutusu (açılmamış satır kalın, AC5) ve 11 · GNL-3.7-T1 Talep detayı (ilk açılış).
//
// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu tipler onlara bağlanır.

/** gunluk.requests'ten panel listesinin okuduğu kolonlar. */
export type PanelRequestRow = {
  id: string;
  tracking_no: string;
  title: string;
  /** gunluk.request_statuses.code: open, claimed, answered, closed, cancelled */
  status: string;
  created_at: string;
  /** Panelde ilk açılma zamanı; talep panelde hiç açılmadıysa null. */
  first_opened_in_panel_at: string | null;
};

const COLUMNS = "id, tracking_no, title, status, created_at, first_opened_in_panel_at";

/** Talep panelde henüz açılmadıysa true. Talep kutusunda satır kalın gösterilir (GNL-3.6, AC5). */
export function isUnopened(row: Pick<PanelRequestRow, "first_opened_in_panel_at">): boolean {
  return row.first_opened_in_panel_at === null;
}

/**
 * Oturum açan kişinin görebildiği talepler, en yeni önce.
 * Filtre yok: görünürlüğü yalnız RLS (gunluk.can_see_request) belirler.
 */
export async function fetchPanelRequests(): Promise<PanelRequestRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("gunluk")
    .from("requests")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .overrideTypes<PanelRequestRow[], { merge: false }>();

  if (error) {
    console.error("Panel: talep listesi okunamadı", error);
    throw new Error("Talepler yüklenemedi.");
  }

  return data ?? [];
}

/**
 * Talep panelde açıldığında çağrılır. İlk çağrıda "panelde ilk açılma" alanını doldurur, sonrakilerde değiştirmez.
 * Talebin sorumlusu olmayan (ör. talep sahibi) çağırırsa veritabanı 42501 döner; panel bunu sayfayı bozmadan kaydeder,
 * çünkü alanın dolmaması talebi okumaya engel değildir.
 */
export async function markRequestOpenedInPanel(requestId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.schema("gunluk").rpc("mark_request_opened_in_panel", {
    p_request_id: requestId,
  });

  if (error) {
    console.error("Panel: talebin ilk açılma zamanı yazılamadı", { requestId, error });
  }
}

// ---------------------------------------------------------------------------------------------
// 09 · GNL-3.6-T2 · Talep kutusu sayfası
//
// Üç sekme (AC1): Yanıt bekleyenler · Benim alanım · Tümü.
// - Tümü: oturum açan kişinin görebildiği bütün talepler. Görünürlüğe yine yalnız RLS karar verir.
// - Benim alanım: atanan grubu, kişinin üyesi olduğu gruplardan biri olan talepler (gunluk.group_members).
// - Yanıt bekleyenler: sorumlunun cevabını bekleyen talepler, yani Açık ve Üstlenildi durumundakiler.
//   Görev metninde tanımı yok; PR'da TL'ye soruldu. Tanım değişirse yalnız AWAITING_REPLY_STATUSES değişir.
//
// Durum adları gunluk.request_statuses tablosundan okunur, koda yazılmaz (kabul kriteri 4).
// Talep sahibinin adı ortak.users'tan ayrı bir sorguyla okunur; PostgREST şemalar arası ilişkiyi birleştiremez.
// ---------------------------------------------------------------------------------------------

export const INBOX_TABS = ["awaiting", "mine", "all"] as const;
export type InboxTab = (typeof INBOX_TABS)[number];

/**
 * Bir sekmede en çok kaç talep gösterilir (en yeniler). Liste sınırsız büyümesin diye üst sınır; aşılırsa sayfa
 * bunu söyler. İnceleme önerisi (#52): sayfalama ya da üst sınır. Sayfalama gerekirse imleç buraya eklenir.
 */
export const INBOX_LIMIT = 100;

/** Durum kodları iş kuralıdır (geçiş tablosu da bu kodlara bağlı); ekranda görünen ad tablodan gelir. */
export const AWAITING_REPLY_STATUSES = ["open", "claimed"];

/** ?tab= değerini okur; tanınmayan ya da boş değer ilk sekmeyi verir. */
export function parseInboxTab(value: string | string[] | undefined): InboxTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return INBOX_TABS.find((tab) => tab === raw) ?? "awaiting";
}

/** Talep kutusunun bir satırı (AC2): takip no, tür, başlık, talep sahibi, atanan grup, durum, tarih. */
export type InboxRow = {
  id: string;
  trackingNo: string;
  typeName: string;
  title: string;
  ownerName: string;
  /** Atanan grubun adı; talep bir gruba atanmadıysa null ("Atama bekliyor", AC4). */
  groupName: string | null;
  statusName: string;
  /** Durum kodu (open, claimed, answered, closed, cancelled); etiket rengi için. */
  statusCode: string;
  createdAt: string;
  /** Panelde hiç açılmadıysa true; satır kalın yazılır (AC5). */
  unopened: boolean;
  /** "Gecikti" (GNL-8.3-T1): kural veritabanında, gunluk.is_overdue. */
  overdue: boolean;
};

type InboxRequestRow = PanelRequestRow & {
  user_id: string;
  assigned_group_id: string | null;
  request_types: { name: string } | null;
  groups: { name: string } | null;
  /** Hesaplanan alan gunluk.is_overdue(requests) (divizyon-veri 20261212200000_gunluk_geciken_talep.sql). */
  is_overdue: boolean;
};

const INBOX_COLUMNS =
  "id, tracking_no, title, status, created_at, first_opened_in_panel_at, user_id, assigned_group_id, " +
  "request_types(name), groups(name), is_overdue";

/** Talep kutusunun bir sekmesi: en yeni INBOX_LIMIT talep; daha fazlası varsa `hasMore` true. */
export type InboxPage = { rows: InboxRow[]; hasMore: boolean };

/**
 * Talep kutusunda seçili sekmenin talepleri, en yeni önce, en çok INBOX_LIMIT tane.
 * Filtreler (GNL-3.6-T3) sekmeyle "ve" ile birleşir: ikisine de uyan talepler gelir.
 */
export async function fetchInbox(tab: InboxTab, userId: string, filters: RequestFilters): Promise<InboxPage> {
  const supabase = await createClient();

  let query = supabase
    .schema("gunluk")
    .from("requests")
    .select(INBOX_COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    // Bir fazlasını isteyip sınırın aşılıp aşılmadığını ek sorgu yapmadan anlarız.
    .limit(INBOX_LIMIT + 1);

  if (tab === "awaiting") {
    query = query.in("status", AWAITING_REPLY_STATUSES);
  } else if (tab === "mine") {
    const groupIds = await fetchMyGroupIds(userId);
    if (groupIds.length === 0) {
      return { rows: [], hasMore: false };
    }
    query = query.in("assigned_group_id", groupIds);
  }

  // 10 · GNL-3.6-T3 · Filtreler (AC3). Görünürlüğe yine yalnız RLS karar verir; filtreler yalnız daraltır.
  if (filters.typeId) query = query.eq("type_id", filters.typeId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.groupId) query = query.eq("assigned_group_id", filters.groupId);
  // 27 · GNL-3.6-T4 · İterasyon: program_id boş olan (11 Aralık öncesi) talepler seçilince dışarıda kalır (PO kararı).
  if (filters.iterationId) query = query.eq("program_id", filters.iterationId);
  const createdAt = createdAtBounds(filters);
  if (createdAt.gte) query = query.gte("created_at", createdAt.gte);
  if (createdAt.lt) query = query.lt("created_at", createdAt.lt);
  // 05 · GNL-8.3-T1 · Yalnız gecikenler (AC3). Süzme veritabanında: liste INBOX_LIMIT ile kesildiği için bellekte
  // süzmek gecikenlerin bir kısmını kaçırırdı.
  if (filters.overdue) query = query.eq("is_overdue", true);

  const { data, error } = await query.overrideTypes<InboxRequestRow[], { merge: false }>();

  if (error) {
    console.error("Panel: talep kutusu okunamadı", { tab, filters, error });
    throw new Error("Talepler yüklenemedi.");
  }

  const fetched = data ?? [];
  const hasMore = fetched.length > INBOX_LIMIT;
  const rows = hasMore ? fetched.slice(0, INBOX_LIMIT) : fetched;
  if (rows.length === 0) {
    return { rows: [], hasMore: false };
  }

  const [statusNames, ownerNames] = await Promise.all([
    fetchStatusNames(),
    fetchUserNames([...new Set(rows.map((row) => row.user_id))]),
  ]);

  const inboxRows = rows.map((row) => ({
    id: row.id,
    trackingNo: row.tracking_no,
    typeName: row.request_types?.name ?? "—",
    title: row.title,
    ownerName: ownerNames.get(row.user_id) ?? "—",
    groupName: row.assigned_group_id === null ? null : (row.groups?.name ?? "—"),
    statusName: statusNames.get(row.status) ?? row.status,
    statusCode: row.status,
    createdAt: row.created_at,
    unopened: isUnopened(row),
    overdue: row.is_overdue,
  }));

  return { rows: inboxRows, hasMore };
}

/** Kişinin üyesi olduğu gruplar. RLS kişinin yalnız kendi üyelik satırlarını (admin ise hepsini) döndürür. */
async function fetchMyGroupIds(userId: string): Promise<string[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("gunluk")
    .from("group_members")
    .select("group_id")
    .eq("user_id", userId)
    .overrideTypes<{ group_id: string }[], { merge: false }>();

  if (error) {
    console.error("Panel: grup üyeliği okunamadı", error);
    throw new Error("Talepler yüklenemedi.");
  }

  return (data ?? []).map((row) => row.group_id);
}

/** Durum kodu → ekranda görünen ad (gunluk.request_statuses.name). */
async function fetchStatusNames(): Promise<Map<string, string>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("gunluk")
    .from("request_statuses")
    .select("code, name")
    .overrideTypes<{ code: string; name: string }[], { merge: false }>();

  if (error) {
    console.error("Panel: durum adları okunamadı", error);
    throw new Error("Talepler yüklenemedi.");
  }

  return new Map((data ?? []).map((row) => [row.code, row.name]));
}

/** Kullanıcı id → "Ad Soyad" (ortak.users). */
async function fetchUserNames(userIds: string[]): Promise<Map<string, string>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("ortak")
    .from("users")
    .select("id, name, surname")
    .in("id", userIds)
    .overrideTypes<{ id: string; name: string | null; surname: string | null }[], { merge: false }>();

  if (error) {
    console.error("Panel: talep sahiplerinin adları okunamadı", error);
    throw new Error("Talepler yüklenemedi.");
  }

  return new Map(
    (data ?? []).map((row) => [row.id, `${row.name ?? ""} ${row.surname ?? ""}`.trim() || "—"]),
  );
}

// ---------------------------------------------------------------------------------------------
// 10 · GNL-3.6-T3 · Filtre seçenekleri
//
// Tür, durum ve grup seçenekleri tablolardan okunur, koda yazılmaz (kabul kriteri 2). Pasif türler listelenir:
// eski talepler onlara bağlı kalabilir. Kapalı (is_active = false) gruplar filtreden gizlenir (GNL-8.1-T2); yalnız
// adresteki filtre kapalı bir grubu gösteriyorsa o grup "(kapalı)" etiketiyle kalır, seçim "Tüm gruplar"a düşmesin.
// Üç tablo da oturum açan herkese okunur (RLS "okur" politikaları).
// 27 · GNL-3.6-T4 · İterasyon seçenekleri ortak.iterations adlarından, en yeni önce (RLS: oturum açan okur).
// ---------------------------------------------------------------------------------------------

export type FilterOption = { value: string; label: string };

export type RequestFilterOptions = {
  types: FilterOption[];
  statuses: FilterOption[];
  groups: FilterOption[];
  iterations: FilterOption[];
};

export async function fetchRequestFilterOptions(selectedGroupId: string | null = null): Promise<RequestFilterOptions> {
  const supabase = await createClient();

  const [typesResult, statusesResult, groupsResult, iterationsResult] = await Promise.all([
    supabase
      .schema("gunluk")
      .from("request_types")
      .select("id, name, is_active")
      .order("sort_order")
      .order("name")
      .overrideTypes<{ id: string; name: string; is_active: boolean }[], { merge: false }>(),
    supabase
      .schema("gunluk")
      .from("request_statuses")
      .select("code, name")
      .order("sort_order")
      .overrideTypes<{ code: string; name: string }[], { merge: false }>(),
    supabase
      .schema("gunluk")
      .from("groups")
      .select("id, name, is_active")
      .order("name")
      .overrideTypes<{ id: string; name: string; is_active: boolean }[], { merge: false }>(),
    supabase
      .schema("ortak")
      .from("iterations")
      .select("id, name")
      .order("starts_on", { ascending: false })
      .overrideTypes<{ id: number; name: string }[], { merge: false }>(),
  ]);

  const failed = [typesResult, statusesResult, groupsResult, iterationsResult].find((result) => result.error);
  if (failed?.error) {
    console.error("Panel: filtre seçenekleri okunamadı", failed.error);
    throw new Error("Talepler yüklenemedi.");
  }

  return {
    types: (typesResult.data ?? []).map((t) => ({
      value: t.id,
      label: t.is_active ? t.name : `${t.name} (pasif)`,
    })),
    statuses: (statusesResult.data ?? []).map((s) => ({ value: s.code, label: s.name })),
    groups: (groupsResult.data ?? [])
      .filter((g) => g.is_active || g.id === selectedGroupId)
      .map((g) => ({ value: g.id, label: g.is_active ? g.name : `${g.name} (kapalı)` })),
    iterations: (iterationsResult.data ?? []).map((i) => ({ value: String(i.id), label: i.name })),
  };
}
