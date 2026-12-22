"use server";

import { refresh } from "next/cache";
import {
  type EventValues,
  isId,
  type IterationValues,
  sprintOutsideError,
  sprintRangeError,
  type SprintValues,
  validateEvent,
  validateIteration,
  validateSprint,
} from "@/lib/program-calendar";
import { createClient } from "@/lib/supabase/server";

// 08 · GNL-8.5-T1 · Program takvimi: iterasyon, sprint ve etkinlik ekleme / düzenleme. Silme yoktur.
// Yetkiyi veritabanı denetler (RLS, program / iterations | sprints | events / create | update).
// Sprintin iterasyon tarihleri içinde kalmasını veritabanı denetlemez; burada denetlenir.

export type CalendarResult = { status: "done" } | { status: "error"; message: string };

type DbError = { code?: string; message?: string };
type Client = Awaited<ReturnType<typeof createClient>>;

function error(message: string): CalendarResult {
  return { status: "error", message };
}

const INVALID_ID = error("Seçilen kayıt geçersiz. Sayfayı yenileyip tekrar deneyin.");
const NOT_FOUND = error("Kayıt artık yok ya da yetkiniz yok. Sayfayı yenileyip tekrar deneyin.");
const SESSION_CLOSED = error("Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin.");
const SAVE_FAILED = "Kaydedilemedi. Tekrar deneyin.";

// Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
async function authenticatedClient(): Promise<Client | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? supabase : null;
}

// Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
function failure(operation: string, context: Record<string, unknown>, dbError: DbError): CalendarResult {
  console.error(`Panel: ${operation}`, { ...context, code: dbError.code, message: dbError.message });
  switch (dbError.code) {
    case "42501":
      return error("Program takvimini değiştirme yetkiniz yok.");
    case "23505":
      return error("Bu adla bir kayıt zaten var.");
    case "23503":
      return error("Seçilen kayıt artık yok. Sayfayı yenileyip tekrar deneyin.");
    case "23514":
      return error("Bitiş, başlangıçtan önce olamaz.");
    default:
      return error(SAVE_FAILED);
  }
}

function done(): CalendarResult {
  // Sayfa yeni değerlerle yeniden çizilsin.
  refresh();
  return { status: "done" };
}

// id null ise ekler, değilse günceller.
async function saveRow(
  supabase: Client,
  table: "iterations" | "sprints" | "events",
  id: number | null,
  values: Record<string, string | number | null>,
): Promise<CalendarResult> {
  const rows = supabase.schema("ortak").from(table);
  if (id === null) {
    const { error: dbError } = await rows.insert(values);
    return dbError ? failure("program takvimi kaydı eklenemedi", { table }, dbError) : { status: "done" };
  }
  // RLS yetkisiz güncellemeyi hata vermeden süzebilir; etkilenen satır yoksa bunu da bildir.
  const { data, error: dbError } = await rows.update(values).eq("id", id).select("id");
  if (dbError) return failure("program takvimi kaydı güncellenemedi", { table, id }, dbError);
  if (!data || data.length === 0) {
    console.error("Panel: program takvimi: satır güncellenmedi", { table, id });
    return NOT_FOUND;
  }
  return { status: "done" };
}

// ---- İterasyonlar ------------------------------------------------------------------------------

async function saveIteration(id: number | null, input: unknown): Promise<CalendarResult> {
  const checked = validateIteration(input);
  if (!checked.ok) return error(checked.message);
  const { name, startsOn, endsOn } = checked.value;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  if (id !== null) {
    const { data, error: readError } = await supabase
      .schema("ortak")
      .from("sprints")
      .select("name, starts_on, ends_on")
      .eq("iteration_id", id)
      .order("starts_on")
      .overrideTypes<{ name: string; starts_on: string; ends_on: string }[], { merge: false }>();
    if (readError) return failure("iterasyonun sprintleri okunamadı", { id }, readError);
    const outside = sprintOutsideError(
      checked.value,
      (data ?? []).map((s) => ({ name: s.name, startsOn: s.starts_on, endsOn: s.ends_on })),
    );
    if (outside) return error(outside);
  }

  const saved = await saveRow(supabase, "iterations", id, { name, starts_on: startsOn, ends_on: endsOn });
  return saved.status === "done" ? done() : saved;
}

export async function createIteration(input: IterationValues): Promise<CalendarResult> {
  return saveIteration(null, input);
}

export async function updateIteration(id: number, input: IterationValues): Promise<CalendarResult> {
  return isId(id) ? saveIteration(id, input) : INVALID_ID;
}

// ---- Sprintler ---------------------------------------------------------------------------------

async function saveSprint(id: number | null, input: unknown): Promise<CalendarResult> {
  const checked = validateSprint(input);
  if (!checked.ok) return error(checked.message);
  const { iterationId, name, startsOn, endsOn } = checked.value;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  const { data: iteration, error: readError } = await supabase
    .schema("ortak")
    .from("iterations")
    .select("name, starts_on, ends_on")
    .eq("id", iterationId)
    .maybeSingle()
    .overrideTypes<{ name: string; starts_on: string; ends_on: string }, { merge: false }>();
  if (readError) return failure("sprintin iterasyonu okunamadı", { iterationId }, readError);
  if (!iteration) return error("Seçilen iterasyon artık yok. Sayfayı yenileyip tekrar deneyin.");
  const rangeError = sprintRangeError(checked.value, {
    name: iteration.name,
    startsOn: iteration.starts_on,
    endsOn: iteration.ends_on,
  });
  if (rangeError) return error(rangeError);

  const saved = await saveRow(supabase, "sprints", id, {
    iteration_id: iterationId,
    name,
    starts_on: startsOn,
    ends_on: endsOn,
  });
  if (saved.status !== "done") return saved;

  // Sprint başka iterasyona taşındıysa etkinliklerinin iterasyonu da taşınır.
  if (id !== null) {
    const { error: syncError } = await supabase
      .schema("ortak")
      .from("events")
      .update({ iteration_id: iterationId })
      .eq("sprint_id", id)
      .or(`iteration_id.is.null,iteration_id.neq.${iterationId}`);
    if (syncError) {
      console.error("Panel: sprintin etkinlikleri taşınamadı", { id, code: syncError.code, message: syncError.message });
      refresh();
      return error("Sprint kaydedildi ama etkinliklerinin iterasyonu güncellenemedi. Sprinti tekrar kaydedin.");
    }
  }
  return done();
}

export async function createSprint(input: SprintValues): Promise<CalendarResult> {
  return saveSprint(null, input);
}

export async function updateSprint(id: number, input: SprintValues): Promise<CalendarResult> {
  return isId(id) ? saveSprint(id, input) : INVALID_ID;
}

// ---- Etkinlikler -------------------------------------------------------------------------------

async function saveEvent(id: number | null, input: unknown): Promise<CalendarResult> {
  const checked = validateEvent(input);
  if (!checked.ok) return error(checked.message);
  const { title, kind, sprintId, startsAt, endsAt } = checked.value;

  const supabase = await authenticatedClient();
  if (!supabase) return SESSION_CLOSED;

  // İterasyon istemciden alınmaz; seçilen sprintten belirlenir.
  const { data: sprint, error: readError } = await supabase
    .schema("ortak")
    .from("sprints")
    .select("iteration_id")
    .eq("id", sprintId)
    .maybeSingle()
    .overrideTypes<{ iteration_id: number }, { merge: false }>();
  if (readError) return failure("etkinliğin sprinti okunamadı", { sprintId }, readError);
  if (!sprint) return error("Seçilen sprint artık yok. Sayfayı yenileyip tekrar deneyin.");

  const saved = await saveRow(supabase, "events", id, {
    title,
    kind,
    sprint_id: sprintId,
    iteration_id: sprint.iteration_id,
    starts_at: startsAt,
    ends_at: endsAt,
  });
  return saved.status === "done" ? done() : saved;
}

export async function createEvent(input: EventValues): Promise<CalendarResult> {
  return saveEvent(null, input);
}

export async function updateEvent(id: number, input: EventValues): Promise<CalendarResult> {
  return isId(id) ? saveEvent(id, input) : INVALID_ID;
}
