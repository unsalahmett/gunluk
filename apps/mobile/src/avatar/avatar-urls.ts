// Profil resimleri özel `avatars` bucket'ındadır (divizyon-veri 20261215100000); yalnızca imzalı URL ile alınır.
// Resim ek bilgidir: imza alınamazsa ekranlar baş harfleri gösterir, hata kaydedilir.

import { supabase } from '../lib/supabase';

export const AVATAR_BUCKET = 'avatars';

/** İmzalı URL'nin geçerlilik süresi (saniye). */
const SIGNED_URL_SECONDS = 60 * 60;

// Aynı yol için imzalı adres süresi dolana kadar yeniden kullanılır: Profil her odakta yeniden okunuyor ve her
// seferinde yeni imza, resmin yeniden indirilmesi demek olurdu. Yeni resim yeni yol demektir, eskisi önbellekte kalsa da
// kullanılmaz. Süre dolmadan 10 dk önce yenilenir.
const REFRESH_MARGIN_MS = 10 * 60 * 1000;
const cache = new Map<string, { url: string; expiresAt: number }>();

/** Verilen Storage yollarını tek istekle imzalar; boş ya da imzalanamayan yol haritada olmaz. */
export async function fetchAvatarUrls(paths: readonly (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => typeof path === 'string' && path !== ''))];
  const urls = new Map<string, string>();
  const now = Date.now();
  const missing: string[] = [];
  for (const path of unique) {
    const hit = cache.get(path);
    if (hit && hit.expiresAt - REFRESH_MARGIN_MS > now) urls.set(path, hit.url);
    else missing.push(path);
  }
  if (missing.length === 0) return urls;
  try {
    const { data, error } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrls(missing, SIGNED_URL_SECONDS);
    if (error) throw error;
    // createSignedUrls istek sırasını korur.
    data.forEach((item, index) => {
      if (item.error || !item.signedUrl) return;
      urls.set(missing[index], item.signedUrl);
      cache.set(missing[index], { url: item.signedUrl, expiresAt: now + SIGNED_URL_SECONDS * 1000 });
    });
  } catch (error) {
    console.error('Profil resimleri imzalanamadı', error);
  }
  return urls;
}
