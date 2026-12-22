import "server-only";

import type { RequestFilters } from "@/lib/request-filters";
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
// 21 Aralık revizesi: sekmeler (Yanıt bekleyenler · Benim alanım · Tümü) ve filtre satırı kaldırıldı. Sayfa açılınca
// kişinin görebildiği BÜTÜN talepler gelir; görünürlüğe yine yalnız RLS karar verir. Veritabanına giden sorguda
// varsayılan bir durum süzmesi yoktur. Daraltma yalnız durum kartından (?status=) ve üst çubuk aramasından (?q=).
// Liste sayfalanır (REQUESTS_PAGE_SIZE); eski 100 talep üst sınırı yerine bütün talepler sayfa sayfa erişilebilir.
//
// Durum adları gunluk.request_statuses tablosundan okunur, koda yazılmaz (kabul kriteri 4).
// Talep sahibinin adı ortak.users'tan ayrı bir sorguyla okunur; PostgREST şemalar arası ilişkiyi birleştiremez.
// ---------------------------------------------------------------------------------------------

/** Bir sayfada kaç talep gösterilir (en yeni önce). */
export const REQUESTS_PAGE_SIZE = 50;

/**
 * Sorumlunun cevabını bekleyen durumlar (Açık, Üstlenildi). Talepler listesini artık süzmez; menüdeki bekleyen sayısı
 * ve Genel bakış kullanır. Durum kodları iş kuralıdır; ekranda görünen ad tablodan gelir.
 */
export const AWAITING_REPLY_STATUSES = ["open", "claimed"];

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

/** Talep listesinin bir sayfası ve süzmeye uyan toplam talep sayısı. */
export type InboxPage = { rows: InboxRow[]; total: number; page: number; pageCount: number };

/**
 * Talepler, en yeni önce, istenen sayfa. Süzme yoksa kişinin görebildiği bütün talepler (RLS).
 * İstenen sayfa son sayfadan büyükse boş satır ve gerçek sayfa sayısı döner; sayfa son sayfaya yönlendirir.
 */
export async function fetchInbox(filters: RequestFilters, page: number): Promise<InboxPage> {
  const supabase = await createClient();
  const offset = (page - 1) * REQUESTS_PAGE_SIZE;

  let query = supabase
    .schema("gunluk")
    .from("requests")
    .select(INBOX_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + REQUESTS_PAGE_SIZE - 1);

  if (filters.status) query = query.eq("status", filters.status);
  // Arama: takip numarası ya da başlıkta geçen metin (büyük/küçük harf duyarsız). Metin parseRequestFilters'ta
  // sözdizimi karakterlerinden arındırılmıştır.
  if (filters.query) query = query.or(`tracking_no.ilike.*${filters.query}*,title.ilike.*${filters.query}*`);

  const { data, error, count } = await query.overrideTypes<InboxRequestRow[], { merge: false }>();

  // Son sayfadan büyük bir aralık istenince PostgREST 416 (PGRST103) döner: hata değil, boş sayfa.
  if (error && error.code !== "PGRST103") {
    console.error("Panel: talep kutusu okunamadı", { filters, page, error });
    throw new Error("Talepler yüklenemedi.");
  }

  const total = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / REQUESTS_PAGE_SIZE));
  const rows = error ? [] : (data ?? []);
  if (rows.length === 0) {
    return { rows: [], total, page, pageCount };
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

  return { rows: inboxRows, total, page, pageCount };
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
