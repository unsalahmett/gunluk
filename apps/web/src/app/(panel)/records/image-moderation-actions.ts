"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Kayıt detay panelinde görseli kaldırma (gerekçe zorunlu) ve geri alma. Kaldırılan görsel silinmez: herkesten
// gizlenir, panelde "Kaldırılan görseller" bölümünde gerekçesiyle durur ve geri alınabilir.
//
// VERİTABANI BEKLENİYOR: gunluk.unpublish_entry_image(p_image_id uuid, p_reason text) ve
// gunluk.republish_entry_image(p_image_id uuid) henüz yok (divizyon-veri'de yazılacak; tarif:
// docs/handoff/entry-image-removal.md). Fonksiyon yokken PostgREST PGRST202 döner ve kullanıcıya "henüz açılmadı"
// denir. Yetkiyi (gunluk/entries_moderation/update) ve gerekçe zorunluluğunu asıl veritabanı denetler; burada yalnız
// girdi biçimi denetlenir (kayıt kaldırmadaki moderation-actions.ts ile aynı düzen).

export type ImageModerationResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Gerekçe üst sınırı: kayıt kaldırma gerekçesiyle aynı. */
const REASON_MAX = 2000;

export async function unpublishEntryImage(imageId: string, reason: string): Promise<ImageModerationResult> {
  const trimmed = reason.trim();
  if (!UUID_PATTERN.test(imageId)) {
    return { status: "error", message: "Görsel bulunamadı." };
  }
  if (trimmed === "") {
    return { status: "error", message: "Gerekçe yazın." };
  }
  if (trimmed.length > REASON_MAX) {
    return { status: "error", message: `Gerekçe en fazla ${REASON_MAX} karakter olabilir.` };
  }
  return run("unpublish_entry_image", { p_image_id: imageId, p_reason: trimmed }, imageId);
}

export async function republishEntryImage(imageId: string): Promise<ImageModerationResult> {
  if (!UUID_PATTERN.test(imageId)) {
    return { status: "error", message: "Görsel bulunamadı." };
  }
  return run("republish_entry_image", { p_image_id: imageId }, imageId);
}

async function run(
  fn: "unpublish_entry_image" | "republish_entry_image",
  args: Record<string, string>,
  imageId: string,
): Promise<ImageModerationResult> {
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
    console.error("Panel: görsel yayın durumu değiştirilemedi", { fn, imageId, code: error.code, message: error.message });
    switch (error.code) {
      case "PGRST202":
        return { status: "error", message: "Görsel kaldırma henüz açılmadı. Veritabanı güncellemesi bekleniyor." };
      case "42501":
        return { status: "error", message: "Görsel kaldırma yetkiniz yok." };
      case "22023":
        return { status: "error", message: "Görselin durumu değişmiş olabilir. Sayfayı yenileyip tekrar deneyin." };
      case "P0002":
        return { status: "error", message: "Görsel bulunamadı." };
      default:
        return { status: "error", message: "İşlem yapılamadı. Tekrar deneyin." };
    }
  }

  refresh();
  return { status: "done" };
}
