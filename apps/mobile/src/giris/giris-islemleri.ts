// E-posta koduyla giriş (Supabase Auth, OTP). Ekranlar Supabase'i doğrudan çağırmaz, bu fonksiyonları kullanır.

import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { supabase } from '../lib/supabase';

/** Ekranda gösterilecek hata türü. Kullanıcıya iç ayrıntı (Supabase mesajı) gösterilmez. */
export type GirisHatasi = 'kayitsiz' | 'cok-deneme' | 'baglanti' | 'gecersiz-kod' | 'bilinmeyen';

export type GirisSonucu = { tamam: true } | { tamam: false; hata: GirisHatasi };

/** Aynı e-postaya yeni kod istemeden önce beklenecek süre (Supabase'in varsayılan e-posta sıklığı). */
export const TEKRAR_GONDERME_SANIYE = 60;

/**
 * E-postayla gelen giriş kodunun hane sayısı. Supabase Auth'taki "Email OTP Length" ayarıyla aynı olmalı;
 * karar: kod 8 haneli (tasarımdaki 6 haneli ekranlar buna göre güncellenecek).
 */
export const CODE_LENGTH = 8;

/**
 * App Store inceleme hesabı (Ahmet, 23 Aralık): Apple'ın inceleme ekibi e-postaya gelen kodu alamaz. Bu adres için
 * kod e-postası gönderilmez; kod alanına yazılan 8 hane, Supabase'te bu hesaba verilmiş şifre olarak doğrulanır.
 * Şifre kodda değil, yalnız Supabase'te ve App Store Connect'teki inceleme bilgisinde durur. Diğer herkes için
 * giriş aynen e-posta koduyla yapılır.
 */
const REVIEW_EMAIL = 'apple.test@icloud.com';

function incelemeHesabiMi(eposta: string): boolean {
  return eposta.trim().toLowerCase() === REVIEW_EMAIL;
}

function hatayiCevir(hata: unknown, islem: string): GirisHatasi {
  console.error(`Giriş: ${islem} başarısız`, hata);
  if (isAuthRetryableFetchError(hata)) {
    return 'baglanti';
  }
  if (isAuthApiError(hata)) {
    switch (hata.code) {
      // shouldCreateUser: false iken kayıtlı olmayan e-posta bu kodlarla döner.
      case 'otp_disabled':
      case 'signup_disabled':
      case 'user_not_found':
        return 'kayitsiz';
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return 'cok-deneme';
      // Supabase yanlış kodu ve süresi dolmuş kodu aynı hatayla döndürür.
      case 'otp_expired':
        return 'gecersiz-kod';
    }
    if (hata.status === 429) {
      return 'cok-deneme';
    }
  }
  return 'bilinmeyen';
}

/**
 * E-postaya giriş kodu gönderir (hane sayısı: CODE_LENGTH). Kayıtlı olmayan e-posta için hesap açılmaz (shouldCreateUser: false);
 * hesaplar ortak girişte program ekibi tarafından açılır.
 */
export async function kodGonder(eposta: string): Promise<GirisSonucu> {
  // İnceleme hesabına e-posta gönderilmez; kod ekranında şifre yazılır.
  if (incelemeHesabiMi(eposta)) return { tamam: true };
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: eposta,
      options: { shouldCreateUser: false },
    });
    if (error) {
      return { tamam: false, hata: hatayiCevir(error, 'kod gönderme') };
    }
    return { tamam: true };
  } catch (hata) {
    return { tamam: false, hata: hatayiCevir(hata, 'kod gönderme') };
  }
}

/** Kodu doğrular; başarılıysa oturum açılır ve OturumSaglayici yeni oturumu yayar. */
export async function koduDogrula(eposta: string, kod: string): Promise<GirisSonucu> {
  try {
    if (incelemeHesabiMi(eposta)) {
      const { error } = await supabase.auth.signInWithPassword({ email: eposta.trim().toLowerCase(), password: kod });
      if (error) {
        // Yanlış şifre, yanlış kodla aynı uyarıyı gösterir.
        const hata = hatayiCevir(error, 'inceleme girişi');
        return { tamam: false, hata: hata === 'bilinmeyen' && isAuthApiError(error) ? 'gecersiz-kod' : hata };
      }
      return { tamam: true };
    }
    const { error } = await supabase.auth.verifyOtp({ email: eposta, token: kod, type: 'email' });
    if (error) {
      return { tamam: false, hata: hatayiCevir(error, 'kod doğrulama') };
    }
    return { tamam: true };
  } catch (hata) {
    return { tamam: false, hata: hatayiCevir(hata, 'kod doğrulama') };
  }
}

/** Geçerli bir e-posta biçimi mi? "Kod gönder" butonunu açmak için kaba kontrol; asıl kontrol Supabase'te. */
export function epostaGecerliMi(eposta: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta.trim());
}

/** "sueda@ornek.com" → "su***@ornek.com" */
export function epostayiGizle(eposta: string): string {
  const [ad, alan] = eposta.split('@');
  if (!ad || !alan) return eposta;
  return `${ad.slice(0, 2)}***@${alan}`;
}
