import "server-only";

import { createClient } from "@/lib/supabase/server";

// 11 · GNL-3.7-T1 · Talep detay sayfası
//
// Tek sayfada (AC1): talep sahibi (rolüyle), tür, başlık, açıklama, ekler, durum, atanan grup, üstlenenler,
// yazışma geçmişi. Hangi talebin görüneceğine yine yalnız RLS (gunluk.can_see_request) karar verir; talep
// görünmüyorsa sayfa "bulunamadı" gösterir. Ekler ve mesajlar da aynı kurala bağlıdır.
//
// Adlar ve roller ortak şemadan ayrı sorgularla okunur; PostgREST şemalar arası ilişkiyi birleştiremez.
// Ekler özel bucket'tadır (request-attachments); yalnız imzalı URL ile açılır (AGENTS.md).
//
// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu tipler onlara bağlanır.

const ATTACHMENT_BUCKET = "request-attachments";
/** İmzalı ek bağlantısının geçerlilik süresi (saniye). */
const SIGNED_URL_TTL_SECONDS = 5 * 60;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rol önceliği: mesajın gönderen rolünü yazan veritabanı tetikleyicisiyle aynı sıra. */
const ROLE_PRIORITY = ["admin", "program_ekibi", "mentor"];

/** Geri bildirim türünün kodu (gunluk.request_types.code; divizyon-veri 20261221100000). */
const FEEDBACK_TYPE_CODE = "feedback";

export type AttachmentItem = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** İmzalı URL; üretilemediyse null (dosya adı bağlantısız görünür). */
  url: string | null;
};

export type MessageItem = {
  id: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  isResolution: boolean;
  /** Çözüm olarak işaretleyen kişi ve zaman (GNL-3.8-T1, AC4); çözüm değilse null. */
  resolvedByName: string | null;
  resolvedAt: string | null;
  attachments: AttachmentItem[];
};

/** Geri bildirim durumu seçeneği (gunluk.feedback_statuses). */
export type FeedbackStatusOption = { code: string; name: string };

export type RequestDetail = {
  id: string;
  trackingNo: string;
  title: string;
  description: string;
  typeName: string;
  subtypeName: string | null;
  statusName: string;
  /** Durum kodu (gunluk.request_statuses.code); ekrandaki kurallar koda bakar, adı tablodan gelir. */
  statusCode: string;
  createdAt: string;
  ownerName: string;
  /** Talep sahibinin Günlük'teki rolü; görme izni yoksa ya da rolü yoksa null. */
  ownerRole: string | null;
  /** Atanan grubun adı; grubu yoksa null ("Atama bekliyor"). */
  groupName: string | null;
  claimants: { name: string; claimedAt: string }[];
  attachments: AttachmentItem[];
  messages: MessageItem[];
  /** Panelde ilk kez şimdi mi açıldı? İlk açılma kaydını yazmak için. */
  firstOpenedInPanel: boolean;
  /**
   * Oturumdaki kişi mesajları çözüm olarak işaretleyebilir mi (GNL-3.8-T1)? Talebin sorumlusu olmalı (talep sahibi
   * değil) ve talep Üstlenildi ya da Yanıtlandı durumunda olmalı. Yalnız düğmeyi göstermek için; asıl kontrol veritabanında.
   */
  canMarkResolution: boolean;
  /** Geri bildirim durumu kodu (12 · GNL-3.7-T2 revize); geri bildirim değilse null. */
  feedbackStatus: string | null;
  /** Geri bildirim durumunun adı (mobilde de aynı ad); geri bildirim değilse null. */
  feedbackStatusName: string | null;
  /** Seçilebilecek geri bildirim durumları; geri bildirim değilse boş. */
  feedbackOptions: FeedbackStatusOption[];
  /**
   * Oturumdaki kişi geri bildirim durumunu seçebilir mi? Talep geri bildirim olmalı ve kişi sorumlusu olmalı.
   * Yalnız formu göstermek için; asıl kontrol veritabanında (gunluk.set_feedback_status).
   */
  canSetFeedbackStatus: boolean;
};

type RequestRow = {
  id: string;
  tracking_no: string;
  title: string;
  description: string;
  status: string;
  feedback_status: string | null;
  created_at: string;
  user_id: string;
  assigned_group_id: string | null;
  first_opened_in_panel_at: string | null;
  request_types: { name: string; code: string } | null;
  request_subtypes: { name: string } | null;
  groups: { name: string } | null;
};

type MessageRow = {
  id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  is_resolution: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
};

type AttachmentRow = {
  id: string;
  message_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
};

type ClaimRow = { user_id: string; claimed_at: string };

// requests → request_subtypes arasında iki FK var (subtype_id ve divizyon-veri 20261208190000'deki
// (subtype_id, type_id) uyum FK'si); hangisiyle birleştirileceği adıyla belirtilir, yoksa PostgREST belirsizlik hatası verir.
const REQUEST_COLUMNS =
  "id, tracking_no, title, description, status, feedback_status, created_at, user_id, assigned_group_id, " +
  "first_opened_in_panel_at, request_types(name, code), request_subtypes!requests_subtype_id_fkey(name), groups(name)";

const LOAD_ERROR = "Talep yüklenemedi.";

/**
 * Çözüm işaretlemenin anlamlı olduğu durumlar. Açık talepte işaretleme durumu değiştirmez (veritabanı yalnız
 * Üstlenildi → Yanıtlandı geçişini yapar; sorumlunun ilk mesajı talebi zaten Üstlenildi yapar). Kapandı ve İptal
 * edildi taleplerde işaretleme sunulmaz. Kural PR'da TL'ye soruldu.
 */
const RESOLUTION_STATUSES = ["claimed", "answered"];

/** Talebin detayı. Talep yoksa ya da kişi göremiyorsa null. */
export async function fetchRequestDetail(requestId: string): Promise<RequestDetail | null> {
  if (!UUID_PATTERN.test(requestId)) {
    return null;
  }

  const supabase = await createClient();
  const db = supabase.schema("gunluk");

  const { data: request, error: requestError } = await db
    .from("requests")
    .select(REQUEST_COLUMNS)
    .eq("id", requestId)
    .maybeSingle()
    .overrideTypes<RequestRow, { merge: false }>();

  if (requestError) {
    console.error("Panel: talep okunamadı", { requestId, error: requestError });
    throw new Error(LOAD_ERROR);
  }
  if (!request) {
    return null;
  }

  const [messagesResult, attachmentsResult, claimsResult, statusResult] = await Promise.all([
    db
      .from("request_messages")
      .select("id, sender_id, sender_role, body, created_at, edited_at, is_resolution, resolved_by, resolved_at")
      .eq("request_id", requestId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .overrideTypes<MessageRow[], { merge: false }>(),
    db
      .from("request_attachments")
      .select("id, message_id, storage_path, file_name, mime_type, size_bytes")
      .eq("request_id", requestId)
      .order("created_at", { ascending: true })
      .overrideTypes<AttachmentRow[], { merge: false }>(),
    db
      .from("request_claims")
      .select("user_id, claimed_at")
      .eq("request_id", requestId)
      .order("claimed_at", { ascending: true })
      .overrideTypes<ClaimRow[], { merge: false }>(),
    db
      .from("request_statuses")
      .select("name")
      .eq("code", request.status)
      .maybeSingle()
      .overrideTypes<{ name: string }, { merge: false }>(),
  ]);

  for (const [what, result] of [
    ["yazışma", messagesResult],
    ["ekler", attachmentsResult],
    ["üstlenenler", claimsResult],
    ["durum adı", statusResult],
  ] as const) {
    if (result.error) {
      console.error(`Panel: talebin ${what} okunamadı`, { requestId, error: result.error });
      throw new Error(LOAD_ERROR);
    }
  }

  const messages = messagesResult.data ?? [];
  const attachments = attachmentsResult.data ?? [];
  const claims = claimsResult.data ?? [];

  const userIds = [
    ...new Set([
      request.user_id,
      ...messages.map((m) => m.sender_id),
      ...messages.flatMap((m) => (m.resolved_by ? [m.resolved_by] : [])),
      ...claims.map((c) => c.user_id),
    ]),
  ];

  // 12 · GNL-3.7-T2 revize: geri bildirimde sorumlu durumu seçer. Sorumluluk kontrolü çözüm işaretlemeyle aynıdır;
  // yalnız gerektiğinde (çözüm durumlarında ya da geri bildirimde) bir kez sorulur.
  const isFeedback = request.request_types?.code === FEEDBACK_TYPE_CODE;
  const isResolutionStatus = RESOLUTION_STATUSES.includes(request.status);

  const [userNames, ownerRole, roleNames, signedUrls, isResponsible, feedbackOptions] = await Promise.all([
    fetchUserNames(userIds),
    fetchOwnerRole(request.user_id),
    fetchRoleNames(),
    signAttachments(attachments),
    isResolutionStatus || isFeedback ? fetchIsResponsible(requestId) : Promise.resolve(false),
    isFeedback ? fetchFeedbackStatuses() : Promise.resolve([]),
  ]);

  const toAttachment = (row: AttachmentRow): AttachmentItem => ({
    id: row.id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    url: signedUrls.get(row.storage_path) ?? null,
  });

  return {
    id: request.id,
    trackingNo: request.tracking_no,
    title: request.title,
    description: request.description,
    typeName: request.request_types?.name ?? "—",
    subtypeName: request.request_subtypes?.name ?? null,
    statusName: statusResult.data?.name ?? request.status,
    statusCode: request.status,
    createdAt: request.created_at,
    ownerName: userNames.get(request.user_id) ?? "—",
    ownerRole,
    groupName: request.assigned_group_id === null ? null : (request.groups?.name ?? "—"),
    claimants: claims.map((c) => ({ name: userNames.get(c.user_id) ?? "—", claimedAt: c.claimed_at })),
    attachments: attachments.filter((a) => a.message_id === null).map(toAttachment),
    messages: messages.map((m) => ({
      id: m.id,
      senderName: userNames.get(m.sender_id) ?? "—",
      // "owner" bir rol değil, talep sahibi olarak yazdığını gösterir (veritabanı tetikleyicisi yazar).
      senderRole: m.sender_role === "owner" ? "Talep sahibi" : (roleNames.get(m.sender_role) ?? m.sender_role),
      body: m.body,
      createdAt: m.created_at,
      editedAt: m.edited_at,
      isResolution: m.is_resolution,
      resolvedByName: m.resolved_by ? (userNames.get(m.resolved_by) ?? "—") : null,
      resolvedAt: m.resolved_at,
      attachments: attachments.filter((a) => a.message_id === m.id).map(toAttachment),
    })),
    firstOpenedInPanel: request.first_opened_in_panel_at === null,
    canMarkResolution: isResponsible && isResolutionStatus,
    feedbackStatus: isFeedback ? request.feedback_status : null,
    feedbackStatusName: isFeedback
      ? (feedbackOptions.find((o) => o.code === request.feedback_status)?.name ?? request.feedback_status)
      : null,
    feedbackOptions,
    canSetFeedbackStatus: isFeedback && isResponsible,
  };
}

/**
 * Oturumdaki kişi talebin sorumlusu mu (gunluk.is_responsible_for: talebi görebilen ve talep sahibi olmayan)?
 * Okunamazsa düğme gösterilmez; sayfa bozulmaz.
 */
async function fetchIsResponsible(requestId: string): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase.schema("gunluk").rpc("is_responsible_for", { p_request_id: requestId });

  if (error) {
    console.error("Panel: sorumluluk kontrolü yapılamadı", { requestId, error });
    return false;
  }
  return data === true;
}

/**
 * Geri bildirim durumları (gunluk.feedback_statuses; oturum açan herkes okur). Okunamazsa form gösterilmez;
 * sayfa bozulmaz.
 */
async function fetchFeedbackStatuses(): Promise<FeedbackStatusOption[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("gunluk")
    .from("feedback_statuses")
    .select("code, name")
    .order("sort_order", { ascending: true })
    .overrideTypes<FeedbackStatusOption[], { merge: false }>();

  if (error) {
    console.error("Panel: geri bildirim durumları okunamadı", error);
    return [];
  }
  return data ?? [];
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
    console.error("Panel: kişi adları okunamadı", error);
    throw new Error(LOAD_ERROR);
  }

  return new Map(
    (data ?? []).map((row) => [row.id, `${row.name ?? ""} ${row.surname ?? ""}`.trim() || "—"]),
  );
}

/** Günlük rol anahtarı → ekranda görünen ad (ortak.roles; herkes okuyabilir). */
async function fetchRoleNames(): Promise<Map<string, string>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("ortak")
    .from("roles")
    .select("key, name")
    .eq("app_id", "gunluk")
    .overrideTypes<{ key: string; name: string }[], { merge: false }>();

  if (error) {
    console.error("Panel: rol adları okunamadı", error);
    throw new Error(LOAD_ERROR);
  }

  return new Map((data ?? []).map((row) => [row.key, row.name]));
}

/**
 * Talep sahibinin Günlük'teki rolü. Başkasının rolünü yalnız user_roles okuma izni olan görür (ortak.user_roles RLS);
 * izin yoksa satır dönmez ve rol gösterilmez. Birden çok rol varsa tetikleyicideki öncelik sırası uygulanır.
 */
async function fetchOwnerRole(ownerId: string): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("ortak")
    .from("user_roles")
    .select("expires_at, roles!inner(key, name, app_id)")
    .eq("user_id", ownerId)
    .eq("roles.app_id", "gunluk")
    .overrideTypes<
      { expires_at: string | null; roles: { key: string; name: string; app_id: string } }[],
      { merge: false }
    >();

  if (error) {
    // Rol yalnız bilgi amaçlı; okunamazsa sayfa bozulmaz, kaydedilir.
    console.error("Panel: talep sahibinin rolü okunamadı", error);
    return null;
  }

  const now = Date.now();
  const active = (data ?? [])
    .filter((row) => row.expires_at === null || Date.parse(row.expires_at) > now)
    .map((row) => row.roles);

  if (active.length === 0) {
    return null;
  }

  const rank = (key: string) => {
    const index = ROLE_PRIORITY.indexOf(key);
    return index === -1 ? ROLE_PRIORITY.length : index;
  };
  active.sort((a, b) => rank(a.key) - rank(b.key));
  return active[0].name;
}

/** Ekler için imzalı URL'ler: dosya yolu → URL. Üretilemeyen ek bağlantısız gösterilir. */
async function signAttachments(rows: AttachmentRow[]): Promise<Map<string, string>> {
  if (rows.length === 0) {
    return new Map();
  }

  const supabase = await createClient();

  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrls(
      rows.map((row) => row.storage_path),
      SIGNED_URL_TTL_SECONDS,
    );

  if (error) {
    console.error("Panel: ek bağlantıları üretilemedi", error);
    return new Map();
  }

  const urls = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl && !item.error) {
      urls.set(item.path, item.signedUrl);
    } else if (item.error) {
      console.error("Panel: ek bağlantısı üretilemedi", { path: item.path, error: item.error });
    }
  }
  return urls;
}