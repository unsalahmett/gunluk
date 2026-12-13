"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// 16 · GNL-3.9-T1 · Talebi gruba ya da kişiye elle yönlendirme (admin).
// Yönlendirmeyi veritabanı yapar ve denetler (gunluk.reassign_request): yalnız requests_all/update izni olan,
// ya grup ya kişi, kişi aktif bir sorumlu grubun üyesi; durum değişmez; kapanmış ya da iptal edilmiş talep
// yönlendirilmez (36 · GNL-2.R4). Burada yalnız girdi biçimi denetlenir.

export type ReassignTarget = { kind: "group" | "user"; id: string };

export type ReassignResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reassignRequest(requestId: string, target: ReassignTarget): Promise<ReassignResult> {
  if (!UUID_PATTERN.test(requestId) || !UUID_PATTERN.test(target.id) || !["group", "user"].includes(target.kind)) {
    return { status: "error", message: "Bir grup ya da kişi seçin." };
  }

  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır; çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Oturumunuz kapanmış. Tekrar giriş yapıp yeniden deneyin." };
  }

  // Ya grup ya kişi: seçilmeyen taraf boş gönderilir, veritabanı onu temizler.
  const { error } = await supabase.schema("gunluk").rpc("reassign_request", {
    p_request_id: requestId,
    p_group_id: target.kind === "group" ? target.id : null,
    p_user_id: target.kind === "user" ? target.id : null,
  });

  if (error) {
    // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
    console.error("Panel: talep yönlendirilemedi", { requestId, target, code: error.code, message: error.message });
    switch (error.code) {
      case "42501":
        return { status: "error", message: "Talepleri yönlendirme yetkiniz yok." };
      case "22023":
        return {
          status: "error",
          message: "Bu seçimle yönlendirilemez. Kişi, aktif bir sorumlu grubun üyesi olmalı.",
        };
      case "P0002":
        return { status: "error", message: "Talep bulunamadı." };
      // 36 · GNL-2.R4: sayfa açıkken talep kapandıysa ya da iptal edildiyse.
      case "55000":
        return {
          status: "error",
          message: "Kapanmış ya da iptal edilmiş talep yönlendirilemez. Sayfayı yenileyin.",
        };
      case "23503":
        return { status: "error", message: "Seçilen grup ya da kişi artık yok. Sayfayı yenileyip tekrar deneyin." };
      default:
        return { status: "error", message: "Talep yönlendirilemedi. Tekrar deneyin." };
    }
  }

  // Talep detayı yeni atamayla yeniden çizilsin.
  refresh();
  return { status: "done" };
}
