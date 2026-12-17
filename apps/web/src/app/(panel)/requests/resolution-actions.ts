"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// 14 · GNL-3.8-T1 · Mesajı çözüm olarak işaretleme.
//
// Ayrı çözüm metni yazılmaz: yazışmadaki var olan bir mesaj (başkasının yazdığı da olabilir) çözüm olarak işaretlenir.
// İşi veritabanı yapar: gunluk.mark_resolution(mesaj) (divizyon-veri, 20261208095000_gunluk_talep_sema.sql).
// - Yalnız talebin sorumlusu işaretleyebilir; talep sahibi kendi talebinde seçemez (is_responsible_for, 42501).
// - İşaretleyen kişi ve zaman mesaja yazılır (resolved_by, resolved_at; AC4).
// - Talep "Üstlenildi" ise ilk çözümle "Yanıtlandı" olur (GNL-3.7-T2 tek durum işlemi; AC1). Sonraki çözümler durumu
//   değiştirmez; aynı mesajı yeniden işaretlemek hata vermez, bir şey değiştirmez.
// Bu dosya, yanıt kutusunun (GNL-3.7-T3) app/requests/actions.ts dosyasıyla çakışmasın diye ayrı tutuldu.

export type MarkResolutionResult = { status: "idle" } | { status: "marked" } | { status: "error"; message: string };

export async function markMessageAsResolution(messageId: string | null): Promise<MarkResolutionResult> {
  // AC2: seçili mesaj yoksa işlem yapılmaz, uyarı görünür.
  if (!messageId) {
    return { status: "error", message: "Önce çözüm olarak işaretlenecek mesajı seçin." };
  }

  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };
  }

  const { error } = await supabase.schema("gunluk").rpc("mark_resolution", { p_message_id: messageId });

  if (error) {
    console.error("Panel: mesaj çözüm olarak işaretlenemedi", { messageId, code: error.code, message: error.message });
    if (error.code === "42501") {
      return { status: "error", message: "Bu mesajı çözüm olarak işaretleyemezsiniz: yalnız talebin sorumluları işaretleyebilir." };
    }
    if (error.code === "P0002") {
      return { status: "error", message: "Mesaj bulunamadı. Sayfayı yenileyip tekrar deneyin." };
    }
    return { status: "error", message: "Çözüm işaretlenemedi. Tekrar deneyin." };
  }

  // Talep detayı "Çözüm" etiketi ve güncel durumla yeniden çizilsin.
  refresh();
  return { status: "marked" };
}
