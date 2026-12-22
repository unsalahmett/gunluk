"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MAX_REJECT_NOTE_LENGTH } from "@/lib/studio-review";

// R · R-25 · Stüdyo rezervasyon isteğini onaylama ve reddetme.
// Yetkiyi veritabanı denetler (gunluk.review_studio_booking, gunluk / studio_bookings / update): izni olmayan 42501 alır.
// Burada yalnız girdi biçimi denetlenir; veritabanı hataları kullanıcıya iç ayrıntı vermeden çevrilir.

export type ReviewResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


const INVALID_ID: ReviewResult = { status: "error", message: "Seçilen istek geçersiz. Sayfayı yenileyip tekrar deneyin." };
const SESSION_CLOSED: ReviewResult = { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };

type DbError = { code?: string; message?: string; hint?: string };

// Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
function failure(bookingId: string, approve: boolean, error: DbError): ReviewResult {
  console.error(`Panel: stüdyo isteği ${approve ? "onaylanamadı" : "reddedilemedi"}`, {
    bookingId,
    code: error.code,
    hint: error.hint,
    message: error.message,
  });
  if (error.code === "42501") return { status: "error", message: "Rezervasyon onaylama yetkiniz yok." };
  if (error.code === "P0002") return { status: "error", message: "İstek artık yok. Sayfayı yenileyin." };
  switch (error.hint) {
    case "not_pending":
      return { status: "error", message: "Bu istek zaten karara bağlanmış ya da iptal edilmiş. Sayfayı yenileyin." };
    case "already_started":
      return { status: "error", message: "Rezervasyon saati geçti; karar verilemez." };
    case "note_invalid":
      return { status: "error", message: `Not en çok ${MAX_REJECT_NOTE_LENGTH} karakter olabilir.` };
    default:
      return { status: "error", message: "İşlem yapılamadı. Tekrar deneyin." };
  }
}

export async function reviewStudioBooking(bookingId: string, approve: boolean, noteInput?: string): Promise<ReviewResult> {
  // Sunucu işlemleri herkese açık uç noktadır: tipler çalışma anında garanti değildir.
  if (typeof bookingId !== "string" || !UUID_PATTERN.test(bookingId)) return INVALID_ID;
  if (typeof approve !== "boolean") return INVALID_ID;
  const note = approve || typeof noteInput !== "string" ? "" : noteInput.trim();
  if (note.length > MAX_REJECT_NOTE_LENGTH) {
    return { status: "error", message: `Not en çok ${MAX_REJECT_NOTE_LENGTH} karakter olabilir.` };
  }

  const supabase = await createClient();
  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return SESSION_CLOSED;

  const { error } = await supabase.schema("gunluk").rpc("review_studio_booking", {
    p_booking_id: bookingId,
    p_approve: approve,
    p_note: note === "" ? null : note,
  });
  if (error) return failure(bookingId, approve, error);

  // Liste yeni hâliyle yeniden çizilsin (karar verilen istek listeden çıkar).
  refresh();
  return { status: "done" };
}
