"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// 12 · GNL-3.7-T2 revize (PO, 20 Aralık) · Geri bildirim durumu: program ekibi panelden seçer
// (Değerlendiriliyor, Uygulanacak, Şimdilik değil).
//
// Durum gunluk.set_feedback_status ile değişir (divizyon-veri, 20261221110000_gunluk_geri_bildirim_durumu.sql).
// Kuralları veritabanı denetler: yalnız sorumlu (gunluk.is_responsible_for), yalnız geri bildirim türündeki talep,
// yalnız gunluk.feedback_statuses listesindeki durum. Mobil aynı adı aynı tablodan okur; metin iki tarafta aynıdır.

export type FeedbackStatusResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

export async function setFeedbackStatus(requestId: string, statusCode: string): Promise<FeedbackStatusResult> {
  if (statusCode === "") {
    return { status: "error", message: "Bir durum seçin." };
  }

  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };
  }

  const { error } = await supabase
    .schema("gunluk")
    .rpc("set_feedback_status", { p_request_id: requestId, p_status: statusCode });

  if (error) {
    console.error("Panel: geri bildirim durumu değiştirilemedi", { requestId, code: error.code, message: error.message });
    if (error.code === "42501") {
      return { status: "error", message: "Bu talebin durumunu değiştirme yetkiniz yok." };
    }
    return { status: "error", message: "Durum değiştirilemedi. Tekrar deneyin." };
  }

  // Talep detayı güncel durumla yeniden çizilsin.
  refresh();
  return { status: "done" };
}