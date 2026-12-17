import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type PanelRole = "program" | "director";

// Panelde hangi görünüm açılır? Rol adına değil izne bakılır (rol adları uygulamalar arasında tekrar ediyor):
// 1. gunluk / panel_records / read izni olan: Program ekibi görünümü (tüm menü).
// 2. Yoksa gunluk / squad_coverage / read izni olan: Direktörlük görünümü (yalnız toplu ekranlar ve talepler).
// 3. Diğerleri (mentor, katılımcı dahil) panel görünümü almaz: sayfalar erişim yok ekranı gösterir.
// Bu yalnız menüyü ve görünümü seçer; asıl koruma RLS'te ve sayfaların kendi yetki kontrolündedir.
// Oturum yoksa null döner (yönlendirmeyi sayfalar yapar); layout'un menüsü bu yüzden yönlendirmez.
export const getPanelRole = cache(async (): Promise<{ role: PanelRole | null; email: string | null; name: string | null }> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { role: null, email: null, name: null };

  const [records, coverage, profile] = await Promise.all([
    supabase.schema("ortak").rpc("has_permission", { p_app: "gunluk", p_resource: "panel_records", p_action: "read" }),
    supabase.schema("ortak").rpc("has_permission", { p_app: "gunluk", p_resource: "squad_coverage", p_action: "read" }),
    // Görünen ad yalnız bilgi amaçlı; okunamazsa e-posta gösterilir.
    supabase.schema("ortak").from("users").select("name, surname").eq("id", user.id).maybeSingle(),
  ]);
  if (records.error || coverage.error) {
    console.error("Panel: rol belirlenemedi", records.error ?? coverage.error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  const role: PanelRole | null = records.data === true ? "program" : coverage.data === true ? "director" : null;
  const name = `${profile.data?.name ?? ""} ${profile.data?.surname ?? ""}`.trim() || null;
  return { role, email: user.email ?? null, name };
});
