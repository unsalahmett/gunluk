"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import type { ActionResult, ManualStatus } from "@/lib/event-attendance";
import { createClient } from "@/lib/supabase/server";

// 03 · GNL-6.4-T2 · Panelde etkinlik katılımı: QR kaydını kaydetme ve yenileme, Online / Mazeretli işaretleme.
// Kuralları veritabanı denetler (divizyon-veri 20261211050500): QR kaydını yalnız event_checkin izni olan yazar (RLS);
// işaretlemeyi yalnız attendance_manual/update izni olan yapar; QR ile "Katıldı" olan elle değiştirilemez (55000);
// işaretleyen veritabanında kaydedilir. Burada yalnız girdi biçimi denetlenir.

export type CheckinPointInput = {
  latitude: number;
  longitude: number;
  radiusM: number;
  opensBeforeMin: number;
  closesAfterMin: number;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_ERROR = "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin.";

function isNumberBetween(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function isIntegerBetween(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isEventId(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

async function signedInClient() {
  const supabase = await createClient();
  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? supabase : null;
}

/** QR kaydını oluşturur ya da günceller. Anahtar ilk kayıtta veritabanında üretilir, güncellemede değişmez. */
export async function saveCheckinPoint(eventId: number, input: CheckinPointInput): Promise<ActionResult> {
  if (!isEventId(eventId)) {
    return { status: "error", message: "Önce bir etkinlik seçin." };
  }
  if (!isNumberBetween(input.latitude, -90, 90) || !isNumberBetween(input.longitude, -180, 180)) {
    return { status: "error", message: "Enlem -90 ile 90, boylam -180 ile 180 arasında olmalı." };
  }
  if (!isIntegerBetween(input.radiusM, 10, 5000)) {
    return { status: "error", message: "Kabul edilen uzaklık 10 ile 5000 metre arasında tam sayı olmalı." };
  }
  if (!isIntegerBetween(input.opensBeforeMin, 0, 1440) || !isIntegerBetween(input.closesAfterMin, 0, 1440)) {
    return { status: "error", message: "Okutma süreleri 0 ile 1440 dakika arasında tam sayı olmalı." };
  }

  const supabase = await signedInClient();
  if (!supabase) {
    return { status: "error", message: SESSION_ERROR };
  }

  const { error } = await supabase.schema("gunluk").from("event_checkin_points").upsert(
    {
      event_id: eventId,
      latitude: input.latitude,
      longitude: input.longitude,
      radius_m: input.radiusM,
      opens_before_min: input.opensBeforeMin,
      closes_after_min: input.closesAfterMin,
    },
    { onConflict: "event_id" },
  );

  if (error) {
    // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
    console.error("Panel: QR kaydı yazılamadı", { eventId, code: error.code, message: error.message });
    switch (error.code) {
      case "42501":
        return { status: "error", message: "QR ayarlarını değiştirme yetkiniz yok." };
      case "23503":
        return { status: "error", message: "Etkinlik bulunamadı. Sayfayı yenileyin." };
      case "23514":
        return { status: "error", message: "Girilen değerlerden biri geçersiz." };
      default:
        return { status: "error", message: "QR ayarları kaydedilemedi. Tekrar deneyin." };
    }
  }

  refresh();
  return { status: "done" };
}

/** QR'ı yeniler: yeni anahtar yazılır, eski QR artık okutulamaz (gunluk.check_in eski anahtarı tanımaz). */
export async function renewQrToken(eventId: number): Promise<ActionResult> {
  if (!isEventId(eventId)) {
    return { status: "error", message: "Önce bir etkinlik seçin." };
  }

  const supabase = await signedInClient();
  if (!supabase) {
    return { status: "error", message: SESSION_ERROR };
  }

  // Anahtar veritabanındaki varsayılanla aynı biçimde: tiresiz rastgele UUID (tahmin edilemez).
  const { data, error } = await supabase
    .schema("gunluk")
    .from("event_checkin_points")
    .update({ token: randomUUID().replaceAll("-", "") })
    .eq("event_id", eventId)
    .select("event_id");

  if (error) {
    console.error("Panel: QR yenilenemedi", { eventId, code: error.code, message: error.message });
    if (error.code === "42501") {
      return { status: "error", message: "QR'ı yenileme yetkiniz yok." };
    }
    return { status: "error", message: "QR yenilenemedi. Tekrar deneyin." };
  }
  // Satır yoksa ya da RLS güncellemeye izin vermediyse hiçbir satır dönmez.
  if (!data || data.length === 0) {
    return { status: "error", message: "Bu etkinliğin QR'ı yok ya da yenileme yetkiniz yok." };
  }

  refresh();
  return { status: "done" };
}

/** Katılımcıyı Online ya da Mazeretli işaretler (gunluk.mark_attendance). */
export async function markAttendance(eventId: number, userId: string, status: ManualStatus): Promise<ActionResult> {
  if (!isEventId(eventId) || !UUID_PATTERN.test(userId) || !["online", "excused"].includes(status)) {
    return { status: "error", message: "Geçersiz seçim." };
  }

  const supabase = await signedInClient();
  if (!supabase) {
    return { status: "error", message: SESSION_ERROR };
  }

  const { error } = await supabase
    .schema("gunluk")
    .rpc("mark_attendance", { p_event_id: eventId, p_user_id: userId, p_status: status });

  if (error) {
    console.error("Panel: katılım işaretlenemedi", { eventId, userId, status, code: error.code, message: error.message });
    switch (error.code) {
      case "42501":
        return { status: "error", message: "Katılım işaretleme yetkiniz yok." };
      case "55000":
        return { status: "error", message: "QR ile katılan kişinin durumu değiştirilemez. Sayfayı yenileyin." };
      case "22023":
        return { status: "error", message: "Bu kişi etkinlik günü ekibinde değil." };
      case "P0002":
        return { status: "error", message: "Etkinlik bulunamadı. Sayfayı yenileyin." };
      default:
        return { status: "error", message: "Katılım işaretlenemedi. Tekrar deneyin." };
    }
  }

  refresh();
  return { status: "done" };
}

/** Elle yazılmış Online ya da Mazeretli işaretini kaldırır (gunluk.unmark_attendance). QR kaydı silinmez. */
export async function unmarkAttendance(eventId: number, userId: string): Promise<ActionResult> {
  if (!isEventId(eventId) || !UUID_PATTERN.test(userId)) {
    return { status: "error", message: "Geçersiz seçim." };
  }

  const supabase = await signedInClient();
  if (!supabase) {
    return { status: "error", message: SESSION_ERROR };
  }

  const { error } = await supabase
    .schema("gunluk")
    .rpc("unmark_attendance", { p_event_id: eventId, p_user_id: userId });

  if (error) {
    console.error("Panel: katılım işareti kaldırılamadı", { eventId, userId, code: error.code, message: error.message });
    if (error.code === "42501") {
      return { status: "error", message: "Katılım işaretleme yetkiniz yok." };
    }
    return { status: "error", message: "İşaret kaldırılamadı. Tekrar deneyin." };
  }

  refresh();
  return { status: "done" };
}
