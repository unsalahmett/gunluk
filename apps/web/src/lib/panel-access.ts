import "server-only";

import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// Giriş sayfası GNL 40. task'ta yapılıyor; adres o task'la ortak.
export const LOGIN_PATH = "/login";

export type MentorSquad = { id: number; name: string };

/** Kayıtlar ekranında hangi kayıtların listeleneceği. */
export type RecordsScope =
  | { kind: "all" }
  /** Mentor: yalnız mentoru olduğu squad'ların kayıtları (GNL-3.3-T1). */
  | { kind: "squads"; squads: MentorSquad[] };

export type RecordsAccess =
  | { status: "allowed"; userId: string; scope: RecordsScope }
  | { status: "denied" };

// Kayıtlar ekranına kim girebilir? Yalnız Program ekibi (mentor 17 Aralık kararıyla çıkarıldı);
// Direktörlük kişi bazlı veri görmez, yalnızca toplu ekranları (GNL-3.5) görür.
// 1. gunluk / panel_records / read izni olan (Program ekibi): tüm kayıtlar (GNL-3.1-T1, AC1).
//    İzin divizyon-veri, 20261211017000_gunluk_panel_records_katalog_verisi.sql'de.
// 2. İzni yoksa erişim yok. Mentor kapsamı (GNL-3.3) kaldırıldı: mentor panele giremez (karar, 17 Aralık).
// entries_all_read kullanılmaz: o izin kaydı okuma izni ve programdaki her role verildi
// (divizyon-veri, 20261209281410_gunluk_entry_read_permissions.sql).
// Asıl koruma RLS'tedir; bu kontrol yalnızca doğru ekranı ve listeyi göstermek içindir.
export const checkRecordsAccess = cache(async (): Promise<RecordsAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const { data: hasPermission, error: permissionError } = await supabase
    .schema("ortak")
    .rpc("has_permission", {
      p_app: "gunluk",
      p_resource: "panel_records",
      p_action: "read",
    });

  if (permissionError) {
    console.error("Panel: yetki kontrolü başarısız", permissionError);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  // Mentor panele giremez (karar, 17 Aralık): ekip üyeliğine bakılmaz, izni olmayan erişim yok ekranı görür.
  return hasPermission === true
    ? { status: "allowed", userId: user.id, scope: { kind: "all" } }
    : { status: "denied" };
});

export type RequestsAccess = { status: "allowed"; userId: string } | { status: "denied" };

// Talep ekranlarına (talep kutusu GNL-3.6-T2, talep detayı GNL-3.7-T1) kim girebilir?
// İnceleme isteği (#72): yalnız sorumlu grup üyeleri ya da gunluk / requests_all / read izni olan (Program ekibi,
// Direktörlük; divizyon-veri 20261209281650_gunluk_talep_izinleri_yonetim.sql). Grup üyeliği gunluk.group_members'tan;
// RLS kişiye yalnız kendi üyelik satırlarını döndürür. Diğerleri erişim yok sayfası görür.
// Asıl koruma RLS'tedir (gunluk.can_see_request); bu kontrol yalnızca doğru ekranı göstermek içindir.
export const checkRequestsAccess = cache(async (): Promise<RequestsAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const [permissionResult, membershipResult] = await Promise.all([
    supabase.schema("ortak").rpc("has_permission", {
      p_app: "gunluk",
      p_resource: "requests_all",
      p_action: "read",
    }),
    supabase.schema("gunluk").from("group_members").select("group_id").eq("user_id", user.id).limit(1),
  ]);

  if (permissionResult.error) {
    console.error("Panel: yetki kontrolü başarısız", permissionResult.error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }
  if (membershipResult.error) {
    console.error("Panel: grup üyeliği okunamadı", membershipResult.error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  const hasAllRequests = permissionResult.data === true;
  const isGroupMember = (membershipResult.data ?? []).length > 0;

  return hasAllRequests || isGroupMember ? { status: "allowed", userId: user.id } : { status: "denied" };
});

export type CoverageAccess = { status: "allowed" } | { status: "denied" };

// Ekip karşılaştırma ekranına (GNL-3.5-T2) kim girebilir? gunluk / squad_coverage / read izni olan: Program ekibi ve
// Direktörlük (divizyon-veri, 20261211022000_gunluk_kapsama_orani_katalog_verisi.sql). PO kararı (7 Aralık):
// Direktörlük kişi bazlı veri görmez, bu toplu ekranı görür. Mentor şimdilik yok (Ahmet Ünsal, 7 Aralık).
// Asıl koruma veritabanında: gunluk.squad_coverage aynı izne bakar ve yalnız ekip toplamı döner.
export const checkCoverageAccess = cache(async (): Promise<CoverageAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "gunluk",
    p_resource: "squad_coverage",
    p_action: "read",
  });

  if (error) {
    console.error("Panel: yetki kontrolü başarısız", error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  return data === true ? { status: "allowed" } : { status: "denied" };
});

export type RequestSettingsAccess = { status: "allowed" } | { status: "denied" };

// Talep ayarları ekranına (GNL-8.1-T2) kim girebilir? gunluk / request_settings / update izni olan: yalnız Program ekibi
// (divizyon-veri, 20261212210100_gunluk_talep_ayar_izinleri_katalog_verisi.sql). Direktörlükte yok; ayrı bir
// yönetici rolü de yok (karar). Asıl koruma RLS'tedir: izni olmayanın yazması 42501 ile reddedilir.
export const checkRequestSettingsAccess = cache(async (): Promise<RequestSettingsAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "gunluk",
    p_resource: "request_settings",
    p_action: "update",
  });

  if (error) {
    console.error("Panel: yetki kontrolü başarısız", error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  return data === true ? { status: "allowed" } : { status: "denied" };
});

export type StudioReviewAccess = { status: "allowed" } | { status: "denied" };

// Stüdyo rezervasyon onayı ekranına (R · R-25) kim girebilir? gunluk / studio_bookings / update izni olan: yalnız
// Program ekibi (divizyon-veri, 20261221200100_gunluk_studyo_onay_izni.sql). Asıl koruma veritabanındadır:
// panel_pending_studio_bookings ve review_studio_booking izni olmayanı 42501 ile reddeder.
export const checkStudioReviewAccess = cache(async (): Promise<StudioReviewAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "gunluk",
    p_resource: "studio_bookings",
    p_action: "update",
  });

  if (error) {
    console.error("Panel: yetki kontrolü başarısız", error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  return data === true ? { status: "allowed" } : { status: "denied" };
});

export type ProgramCalendarAccess = { status: "allowed" } | { status: "denied" };

// Program takvimi ekranına (GNL-8.5-T1) kim girebilir? program / events / update izni olan: Program ekibi.
// Asıl koruma RLS'tedir (program / iterations | sprints | events); bu kontrol yalnızca doğru ekranı göstermek içindir.
export const checkProgramCalendarAccess = cache(async (): Promise<ProgramCalendarAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "program",
    p_resource: "events",
    p_action: "update",
  });

  if (error) {
    console.error("Panel: yetki kontrolü başarısız", error);
    throw new Error("Yetki kontrolü yapılamadı.");
  }

  return data === true ? { status: "allowed" } : { status: "denied" };
});
