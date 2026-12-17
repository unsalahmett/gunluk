"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// 04 · GNL-8.2-T2 · Kayıt detay panelinde "Yayından kaldır" ve "Geri al".
// İşlemleri veritabanı yapar ve denetler (gunluk.unpublish_entry / republish_entry, divizyon-veri #233): yalnız
// gunluk/entries_moderation/update izni olan; kaldırmada gerekçe zorunlu. Burada yalnız girdi biçimi denetlenir.

export type ModerationResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Gerekçe üst sınırı: kayıt metniyle aynı (2.000 karakter). Veritabanında sınır yok; çok uzun girdi burada durur. */
const REASON_MAX = 2000;

export async function unpublishEntry(entryId: string, reason: string): Promise<ModerationResult> {
  const trimmed = reason.trim();
  if (!UUID_PATTERN.test(entryId)) {
    return { status: "error", message: "Kayıt bulunamadı." };
  }
  if (trimmed === "") {
    return { status: "error", message: "Gerekçe yazın." };
  }
  if (trimmed.length > REASON_MAX) {
    return { status: "error", message: `Gerekçe en fazla ${REASON_MAX} karakter olabilir.` };
  }
  return run("unpublish_entry", { p_entry_id: entryId, p_reason: trimmed }, entryId);
}

export async function republishEntry(entryId: string): Promise<ModerationResult> {
  if (!UUID_PATTERN.test(entryId)) {
    return { status: "error", message: "Kayıt bulunamadı." };
  }
  return run("republish_entry", { p_entry_id: entryId }, entryId);
}

async function run(
  fn: "unpublish_entry" | "republish_entry",
  args: Record<string, string>,
  entryId: string,
): Promise<ModerationResult> {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };
  }

  const { error } = await supabase.schema("gunluk").rpc(fn, args);

  if (error) {
    // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
    console.error("Panel: kayıt yayın durumu değiştirilemedi", { fn, entryId, code: error.code, message: error.message });
    switch (error.code) {
      case "42501":
        return { status: "error", message: "Kayıt kaldırma yetkiniz yok." };
      case "22023":
        // Gerekçe boş ya da kayıt başkası tarafından az önce kaldırıldı / geri alındı.
        return { status: "error", message: "Kaydın durumu değişmiş olabilir. Sayfayı yenileyip tekrar deneyin." };
      case "P0002":
        return { status: "error", message: "Kayıt bulunamadı." };
      default:
        return { status: "error", message: "İşlem yapılamadı. Tekrar deneyin." };
    }
  }

  // Panel ve liste yeni durumla yeniden çizilsin.
  refresh();
  return { status: "done" };
}
