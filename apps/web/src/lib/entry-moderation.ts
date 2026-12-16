import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// 04 · GNL-8.2-T2 · Kaydı yayından kaldırma ve geri alma (program ekibi).
// Kaldırmayı veritabanı yapar ve denetler: gunluk.unpublish_entry / gunluk.republish_entry (divizyon-veri #233,
// GNL-8.2-T1). Yalnız gunluk/entries_moderation/update izni olan çağırabilir; gerekçe zorunlu. Kaldırılan kaydı
// diğerleri göremez (RLS). Bu dosya yalnız seçeneği kime göstereceğimizi söyler; asıl koruma veritabanındadır.

/** Oturumdaki kişi kayıt kaldırıp geri alabilir mi (gunluk/entries_moderation/update)? Yalnız seçeneği göstermek için. */
export const canModerateEntries = cache(async (): Promise<boolean> => {
  const supabase = await createClient();

  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "gunluk",
    p_resource: "entries_moderation",
    p_action: "update",
  });

  if (error) {
    // İzin okunamazsa seçenek gösterilmez (güvenli taraf); panel yine açılır. Hata yutulmaz, kaydedilir.
    console.error("Panel: kayıt kaldırma izni okunamadı", error);
    return false;
  }
  return data === true;
});
