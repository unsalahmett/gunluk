import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../lib/supabase';

// 15 dakikalık düzenleme süresi telefonun değil sistemin saatine göre hesaplanır (GNL-2.11-T1). Sunucunun saati,
// Supabase'e giden herhangi bir yanıtın `Date` başlığından okunur; telefon saatiyle farkı (ofset) saklanır ve
// şimdiki zaman `Date.now() + ofset` olarak bulunur. Başlık saniye çözünürlüğündedir; 15 dakika için yeterli.

let cachedOffsetMs: number | null = null;

/** Sunucu saati ile telefon saati arasındaki fark (ms). Okunamazsa null: ofset bilinmeden süre hesaplanmaz. */
export async function fetchServerOffsetMs(): Promise<number | null> {
  try {
    const sentAt = Date.now();
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'HEAD',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    });
    const receivedAt = Date.now();
    const header = response.headers.get('date');
    const serverMs = header === null ? Number.NaN : Date.parse(header);
    if (Number.isNaN(serverMs)) return null;
    // İstek yarı yolda sunucuya ulaşmış sayılır: gidiş-dönüş süresinin yarısı telefon saatine eklenir.
    cachedOffsetMs = serverMs - (sentAt + receivedAt) / 2;
    return cachedOffsetMs;
  } catch (error: unknown) {
    // Hata yutulmaz, kaydedilir. Ofset yoksa "Düzenle" gösterilmez; yanlış saatle yanlış izin verilmez.
    console.error('Sunucu saati okunamadı', error);
    return null;
  }
}

/** Daha önce okunmuş ofset; hiç okunmadıysa null. */
export function getCachedServerOffsetMs(): number | null {
  return cachedOffsetMs;
}
