// 28 · GNL-3.1-T5 · Panel girişi (e-posta + kod). Mobildeki girişin (40 · GNL-1.1-T3,
// apps/mobile/src/giris/giris-islemleri.ts) aynı kuralları: hata türleri, kod uzunluğu, tekrar gönderme süresi.
// Bu dosyada Supabase istemcisi yok; sunucu işlemleri (app/login/actions.ts) ve form ortak kullanır.

import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";

/** Ekranda gösterilecek hata türü. Kullanıcıya iç ayrıntı (Supabase mesajı) gösterilmez. */
export type LoginError = "unregistered" | "rate-limited" | "network" | "invalid-code" | "unknown";

/**
 * E-postayla gelen giriş kodunun hane sayısı. Supabase Auth'taki "Email OTP Length" ayarıyla aynı olmalı.
 * Mobil (CODE_LENGTH) 8 haneli kullanıyor; task metni 6 diyor. Ayar ortak olduğu için mobille aynı tutuldu.
 */
export const CODE_LENGTH = 8;

/** Aynı e-postaya yeni kod istemeden önce beklenecek süre (Supabase'in varsayılan e-posta sıklığı). */
export const RESEND_SECONDS = 60;

/** Supabase hatasını ekrandaki hata türüne çevirir. */
export function toLoginError(error: unknown): LoginError {
  if (isAuthRetryableFetchError(error)) {
    return "network";
  }
  if (isAuthApiError(error)) {
    switch (error.code) {
      // shouldCreateUser: false iken kayıtlı olmayan e-posta bu kodlarla döner.
      case "otp_disabled":
      case "signup_disabled":
      case "user_not_found":
        return "unregistered";
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return "rate-limited";
      // Supabase yanlış kodu ve süresi dolmuş kodu aynı hatayla döndürür.
      case "otp_expired":
        return "invalid-code";
    }
    if (error.status === 429) {
      return "rate-limited";
    }
  }
  return "unknown";
}

/** Kod gönderme adımındaki hata mesajları (mobildeki metinlerle aynı anlam). */
export function sendErrorMessage(error: LoginError): string {
  switch (error) {
    case "unregistered":
      return "Bu e-posta Divizyon'da kayıtlı değil. Programa kaydolduğunuz adresi deneyin.";
    case "rate-limited":
      return "Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.";
    case "network":
      return "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
    default:
      return "Kod gönderilemedi. Biraz sonra tekrar deneyin.";
  }
}

/** Kod doğrulama adımındaki hata mesajları. */
export function verifyErrorMessage(error: LoginError): string {
  switch (error) {
    case "invalid-code":
      return "Kod yanlış ya da süresi dolmuş. Tekrar deneyin ya da yeni bir kod isteyin.";
    case "rate-limited":
      return "Çok fazla deneme yapıldı. Güvenliğiniz için biraz bekleyip yeni bir kod isteyin.";
    case "network":
      return "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
    default:
      return "Giriş yapılamadı. Biraz sonra tekrar deneyin.";
  }
}

/** Geçerli bir e-posta biçimi mi? Kaba kontrol; asıl kontrol Supabase'te. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Yapıştırılan koddaki boşluk ve tireleri atar, yalnız rakamları bırakır. */
export function normalizeCode(code: string): string {
  return code.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/** Tam uzunlukta, yalnız rakamdan oluşan kod mu? */
export function isCompleteCode(code: string): boolean {
  return new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code);
}
