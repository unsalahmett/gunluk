"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { topicCodeFromName } from "@/lib/topic-code";

// 02 · GNL-8.1-T2 · Talep ayarları: konu, alt konu, grup, üye ve konu → grup yönlendirmesi yazma işlemleri.
// Yetkiyi veritabanı denetler (RLS, gunluk / request_settings / update): izni olmayanın yazması 42501 ile reddedilir.
// Burada yalnız girdi biçimi denetlenir ve veritabanı hataları kullanıcıya iç ayrıntı vermeden çevrilir.

export type SettingsResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

type Outcome = { status: "done" } | { status: "error"; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NAME_LENGTH = 100;
const MAX_SORT_ORDER = 32767; // smallint

const INVALID_ID: Outcome = { status: "error", message: "Seçilen kayıt geçersiz. Sayfayı yenileyip tekrar deneyin." };
const NOT_FOUND: Outcome = { status: "error", message: "Kayıt artık yok ya da yetkiniz yok. Sayfayı yenileyip tekrar deneyin." };

// Sunucu işlemleri herkese açık uç noktadır: TypeScript tipleri çalışma anında garanti değildir, tür denetlenir.
function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function validName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= 1 && name.length <= MAX_NAME_LENGTH ? name : null;
}

function validSortOrder(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_SORT_ORDER;
}

const INVALID_INPUT: Outcome = { status: "error", message: "Girilen değer geçersiz. Sayfayı yenileyip tekrar deneyin." };
const NAME_ERROR: Outcome = { status: "error", message: `Ad 1 ile ${MAX_NAME_LENGTH} karakter arasında olmalı.` };
const ORDER_ERROR: Outcome = { status: "error", message: `Sıra 0 ile ${MAX_SORT_ORDER} arasında bir tam sayı olmalı.` };

// Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
async function authenticatedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? supabase : null;
}

const SESSION_CLOSED: Outcome = { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };

type DbError = { code?: string; message?: string };

// Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
function failure(operation: string, context: Record<string, unknown>, error: DbError, fallback: string): Outcome {
  console.error(`Panel: ${operation}`, { ...context, code: error.code, message: error.message });
  switch (error.code) {
    case "42501":
      return { status: "error", message: "Talep ayarlarını değiştirme yetkiniz yok." };
    case "23505":
      return { status: "error", message: "Bu kayıt zaten var." };
    case "23503":
      return { status: "error", message: "Seçilen kayıt artık yok. Sayfayı yenileyip tekrar deneyin." };
    default:
      return { status: "error", message: fallback };
  }
}

function finish(outcome: Outcome): SettingsResult {
  if (outcome.status === "done") {
    // Sayfa yeni değerlerle yeniden çizilsin.
    refresh();
  }
  return outcome;
}

// ---- Konular -----------------------------------------------------------------------------------

export async function createTopic(nameInput: string, sortOrder: number): Promise<SettingsResult> {
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;
  if (!validSortOrder(sortOrder)) return ORDER_ERROR;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  // `code` gizli ve kalıcıdır; çakışırsa (23505) yeni sonekle bir kez daha denenir.
  let error: DbError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await supabase
      .schema("gunluk")
      .from("request_types")
      .insert({ code: topicCodeFromName(name), name, sort_order: sortOrder, is_active: true });
    error = result.error;
    if (!error || error.code !== "23505") break;
  }

  if (error) return failure("konu eklenemedi", { name }, error, "Konu eklenemedi. Tekrar deneyin.");
  return finish({ status: "done" });
}

type ItemTable = "request_types" | "request_subtypes" | "groups";

async function updateRow(
  table: ItemTable,
  id: string,
  values: { name?: string; sort_order?: number; is_active?: boolean },
  operation: string,
  fallback: string,
): Promise<SettingsResult> {
  if (!isUuid(id)) return INVALID_ID;
  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  // RLS yetkisiz güncellemeyi hata vermeden süzebilir; etkilenen satır yoksa bunu da bildir.
  const { data, error } = await supabase.schema("gunluk").from(table).update(values).eq("id", id).select("id");
  if (error) return failure(operation, { table, id }, error, fallback);
  if (!data || data.length === 0) {
    console.error(`Panel: ${operation}: satır güncellenmedi`, { table, id });
    return NOT_FOUND;
  }
  return finish({ status: "done" });
}

export async function renameTopic(id: string, nameInput: string): Promise<SettingsResult> {
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;
  return updateRow("request_types", id, { name }, "konu yeniden adlandırılamadı", "Konu adı kaydedilemedi. Tekrar deneyin.");
}

export async function reorderTopic(id: string, sortOrder: number): Promise<SettingsResult> {
  if (!validSortOrder(sortOrder)) return ORDER_ERROR;
  return updateRow("request_types", id, { sort_order: sortOrder }, "konu sırası değiştirilemedi", "Konu sırası kaydedilemedi. Tekrar deneyin.");
}

export async function setTopicActive(id: string, isActive: boolean): Promise<SettingsResult> {
  if (typeof isActive !== "boolean") return INVALID_INPUT;
  return updateRow("request_types", id, { is_active: isActive }, "konu durumu değiştirilemedi", "Konu durumu kaydedilemedi. Tekrar deneyin.");
}

// ---- Alt konular -------------------------------------------------------------------------------

export async function createSubtopic(typeId: string, nameInput: string, sortOrder: number): Promise<SettingsResult> {
  if (!isUuid(typeId)) return INVALID_ID;
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;
  if (!validSortOrder(sortOrder)) return ORDER_ERROR;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  const { error } = await supabase
    .schema("gunluk")
    .from("request_subtypes")
    .insert({ type_id: typeId, name, sort_order: sortOrder, is_active: true });
  if (error) return failure("alt konu eklenemedi", { typeId, name }, error, "Alt konu eklenemedi. Tekrar deneyin.");
  return finish({ status: "done" });
}

export async function renameSubtopic(id: string, nameInput: string): Promise<SettingsResult> {
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;
  return updateRow("request_subtypes", id, { name }, "alt konu yeniden adlandırılamadı", "Alt konu adı kaydedilemedi. Tekrar deneyin.");
}

export async function reorderSubtopic(id: string, sortOrder: number): Promise<SettingsResult> {
  if (!validSortOrder(sortOrder)) return ORDER_ERROR;
  return updateRow("request_subtypes", id, { sort_order: sortOrder }, "alt konu sırası değiştirilemedi", "Alt konu sırası kaydedilemedi. Tekrar deneyin.");
}

export async function setSubtopicActive(id: string, isActive: boolean): Promise<SettingsResult> {
  if (typeof isActive !== "boolean") return INVALID_INPUT;
  return updateRow("request_subtypes", id, { is_active: isActive }, "alt konu durumu değiştirilemedi", "Alt konu durumu kaydedilemedi. Tekrar deneyin.");
}

// ---- Gruplar -----------------------------------------------------------------------------------

export async function createGroup(nameInput: string): Promise<SettingsResult> {
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  // program_id gönderilmez; veritabanı tetikleyicisi doldurur.
  const { error } = await supabase.schema("gunluk").from("groups").insert({ name, is_active: true });
  if (error) return failure("grup eklenemedi", { name }, error, "Grup eklenemedi. Tekrar deneyin.");
  return finish({ status: "done" });
}

export async function renameGroup(id: string, nameInput: string): Promise<SettingsResult> {
  const name = validName(nameInput);
  if (!name) return NAME_ERROR;
  return updateRow("groups", id, { name }, "grup yeniden adlandırılamadı", "Grup adı kaydedilemedi. Tekrar deneyin.");
}

export async function setGroupActive(id: string, isActive: boolean): Promise<SettingsResult> {
  if (typeof isActive !== "boolean") return INVALID_INPUT;
  return updateRow("groups", id, { is_active: isActive }, "grup durumu değiştirilemedi", "Grup durumu kaydedilemedi. Tekrar deneyin.");
}

// ---- Grup üyeleri ------------------------------------------------------------------------------

export async function addGroupMember(groupId: string, userId: string): Promise<SettingsResult> {
  if (!isUuid(groupId) || !isUuid(userId)) return INVALID_ID;
  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  const { error } = await supabase.schema("gunluk").from("group_members").insert({ group_id: groupId, user_id: userId });
  if (error) {
    if (error.code === "23505") {
      console.error("Panel: üye zaten grupta", { groupId, userId, code: error.code });
      return { status: "error", message: "Bu kişi zaten grubun üyesi." };
    }
    return failure("grup üyesi eklenemedi", { groupId, userId }, error, "Üye eklenemedi. Tekrar deneyin.");
  }
  return finish({ status: "done" });
}

export async function removeGroupMember(groupId: string, userId: string): Promise<SettingsResult> {
  if (!isUuid(groupId) || !isUuid(userId)) return INVALID_ID;
  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  const { data, error } = await supabase
    .schema("gunluk")
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .select("user_id");
  if (error) return failure("grup üyesi çıkarılamadı", { groupId, userId }, error, "Üye çıkarılamadı. Tekrar deneyin.");
  if (!data || data.length === 0) {
    console.error("Panel: grup üyesi çıkarılamadı: satır silinmedi", { groupId, userId });
    return NOT_FOUND;
  }
  return finish({ status: "done" });
}

// ---- Konu → sorumlu grup -----------------------------------------------------------------------

// groupId null ise konu düzeyindeki yönlendirme satırı silinir ("seçilmedi"). Alt konu satırlarına dokunulmaz.
export async function setTopicRouting(typeId: string, groupId: string | null): Promise<SettingsResult> {
  if (!isUuid(typeId) || (groupId !== null && !isUuid(groupId))) return INVALID_ID;
  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  const context = { typeId, groupId };
  const fallback = "Sorumlu grup kaydedilemedi. Tekrar deneyin.";

  if (groupId === null) {
    // Satır yoksa zaten seçilmemiştir; etkilenen satır sayısına bakılmaz.
    const { error } = await supabase.schema("gunluk").from("request_routing").delete().eq("type_id", typeId).is("subtype_id", null);
    if (error) return failure("sorumlu grup kaldırılamadı", context, error, fallback);
    return finish({ status: "done" });
  }

  const updateExisting = async (): Promise<Outcome> => {
    const { data, error } = await supabase
      .schema("gunluk")
      .from("request_routing")
      .update({ group_id: groupId })
      .eq("type_id", typeId)
      .is("subtype_id", null)
      .select("type_id");
    if (error) return failure("sorumlu grup kaydedilemedi", context, error, fallback);
    if (!data || data.length === 0) {
      console.error("Panel: sorumlu grup kaydedilemedi: satır güncellenmedi", context);
      return NOT_FOUND;
    }
    return { status: "done" };
  };

  const { data: existing, error: readError } = await supabase
    .schema("gunluk")
    .from("request_routing")
    .select("group_id")
    .eq("type_id", typeId)
    .is("subtype_id", null)
    .maybeSingle();
  if (readError) return failure("sorumlu grup okunamadı", context, readError, fallback);

  if (existing) return finish(await updateExisting());

  const { error } = await supabase
    .schema("gunluk")
    .from("request_routing")
    .insert({ type_id: typeId, subtype_id: null, group_id: groupId });
  if (error) {
    // Aynı anda başka biri satırı eklediyse (23505) bir kez güncelleme olarak yeniden denenir.
    if (error.code === "23505") return finish(await updateExisting());
    return finish(failure("sorumlu grup kaydedilemedi", context, error, fallback));
  }
  return finish({ status: "done" });
}
