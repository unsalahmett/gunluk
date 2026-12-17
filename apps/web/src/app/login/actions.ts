"use server";

import { redirect } from "next/navigation";
import {
  isCompleteCode,
  isValidEmail,
  normalizeCode,
  sendErrorMessage,
  toLoginError,
  verifyErrorMessage,
} from "@/lib/login-errors";
import { LOGIN_PATH } from "@/lib/panel-access";
import { createClient } from "@/lib/supabase/server";

// 28 · GNL-3.1-T5 · Panel girişi: e-postaya kod gönderme, kodu doğrulama, çıkış.
// Oturum çerezi sunucuda yazılır (Server Function çerez yazabilir); sayfa yenilenince oturum düşmez.
// Giriş sonrası Genel bakış ekranına gidilir; kimin neyi göreceğine rol (lib/panel-role.ts) ve sayfaların yetki kontrolü
// karar verir: yetkisiz rol "Bu sayfaya erişim yetkiniz yok" sayfasını görür.

const AFTER_LOGIN_PATH = "/overview";

export type SendCodeState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; email: string; message: string };

export type VerifyCodeState = { status: "idle" } | { status: "error"; message: string };

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * E-postaya giriş kodu gönderir. Kayıtlı olmayan e-posta için hesap açılmaz (shouldCreateUser: false);
 * hesaplar ortak girişte program ekibi tarafından açılır.
 */
export async function sendLoginCode(_prev: SendCodeState, formData: FormData): Promise<SendCodeState> {
  const email = readField(formData, "email");
  if (!isValidEmail(email)) {
    return { status: "error", email, message: "Geçerli bir e-posta adresi yazın." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });

  if (error) {
    console.error("Panel girişi: kod gönderilemedi", { code: error.code, status: error.status });
    return { status: "error", email, message: sendErrorMessage(toLoginError(error)) };
  }

  return { status: "sent", email };
}

/** Kodu doğrular; başarılıysa oturum çerezi yazılır ve Kayıtlar ekranına gidilir. */
export async function verifyLoginCode(_prev: VerifyCodeState, formData: FormData): Promise<VerifyCodeState> {
  const email = readField(formData, "email");
  const code = normalizeCode(readField(formData, "code"));

  if (!isValidEmail(email)) {
    return { status: "error", message: "E-posta adresi eksik. Baştan giriş yapın." };
  }
  if (!isCompleteCode(code)) {
    return { status: "error", message: verifyErrorMessage("invalid-code") };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });

  if (error) {
    console.error("Panel girişi: kod doğrulanamadı", { code: error.code, status: error.status });
    return { status: "error", message: verifyErrorMessage(toLoginError(error)) };
  }

  redirect(AFTER_LOGIN_PATH);
}

/** Oturumu kapatır ve giriş sayfasına döner. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    // Çıkış başarısız olsa da giriş sayfasına dönülür; hata kaydedilir.
    console.error("Panel: çıkış yapılamadı", { code: error.code, status: error.status });
  }
  redirect(LOGIN_PATH);
}
