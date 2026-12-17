"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// 13 · GNL-3.7-T3 · Yanıt gönderme kutusu: panelden talebe yanıt yazma.
//
// Mesaj gunluk.request_messages'a yazılır (divizyon-veri, 20261208095000_gunluk_talep_sema.sql). Gerisini veritabanı yapar:
// - Kimin yazabileceğine RLS karar verir: talebi görebilen yazar (gunluk.can_see_request); Kapandı / İptal edildi
//   talebe yazılamaz (tetikleyici, 42501).
// - Gönderen ve gönderim zamanı tetikleyicide yazılır; katılımcı mesajı talep detayında bu tarih-saatle görür (AC5).
// - "Açık" talebe sorumlunun ilk mesajı talebi "Üstlenildi" yapar ve yazanı üstlenenlere ekler (AC3, GNL-3.7-T2 tek
//   durum işlemi, gunluk._apply_transition).

export type SendReplyResult = { status: "idle" } | { status: "sent" } | { status: "error"; message: string };

/** Boşluk, sekme ve satır sonu dışında karakter yoksa boştur (AC4). */
function isBlankReply(body: string): boolean {
  return !/\S/.test(body);
}

export async function sendRequestReply(requestId: string, body: string): Promise<SendReplyResult> {
  if (isBlankReply(body)) {
    return { status: "error", message: "Boş mesaj gönderilemez." };
  }

  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };
  }

  const { error } = await supabase.schema("gunluk").from("request_messages").insert({
    request_id: requestId,
    body: body.trim(),
  });

  if (error) {
    console.error("Panel: yanıt gönderilemedi", { requestId, code: error.code, message: error.message });
    if (error.code === "42501") {
      return {
        status: "error",
        message: "Bu talebe yanıt yazamazsınız: talep kapanmış ya da iptal edilmiş olabilir veya yetkiniz yok.",
      };
    }
    return { status: "error", message: "Mesaj gönderilemedi. Tekrar deneyin." };
  }

  // Talep detayı yeni mesaj ve güncel durumla yeniden çizilsin.
  refresh();
  return { status: "sent" };
}
