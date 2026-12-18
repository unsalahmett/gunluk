// Günlük kartlarının görselleri (03 · GNL-4.1-T2 AC3): yalnız ekrandaki kayıtlar için, tek sorgu ve tek imza isteğiyle.
// Akış kartıyla aynı okuma kullanılır (feed/feed-images.ts). Görseller ek bilgidir: okunamazsa kartlar yedek ikonla çizilir.
// Ekrana dönülünce görseller yeniden okunur: kayda görsel eklenmiş ya da imzalı adresin süresi dolmuş olabilir.
// İmza alınamazsa sayılar yine döner (kartta yedek ikon ve sayı çıkar); o kaydın daha önce alınmış görseli varsa o kalır.
// Görsel sorgusu tümden hata verirse eldeki görseller kartta kalır (hata kaydedilir, useAsyncData).
// Liste değişince (ör. kayıt eklenip dönülünce) yeni okuma bitene kadar eski kartların görselleri yerinde durur.
import { useCallback, useRef } from 'react';

import { loadEntryImages, type FeedImages } from '../feed/feed-images';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { keepKnownImages } from './known-images';

const EMPTY = new Map<string, FeedImages>();

/** Verilen kayıtların görsel özeti (sayı ve ilk görsellerin imzalı adresi). Görseli olmayan kayıt haritada yoktur. */
export function useRecordImages(recordIds: readonly string[]): Map<string, FeedImages> {
  // Dizi her çizimde yeni oluşur; sorgu yalnız kimlik listesi değişince yeniden çalışsın diye düz anahtara çevrilir.
  const key = recordIds.join(',');
  // Kayıt başına son alınan görseller; yalnız okuma bitince güncellenir.
  const known = useRef(new Map<string, FeedImages>());
  const load = useCallback(async () => {
    const fresh = await loadEntryImages(key ? key.split(',') : [], { tolerateSigningError: true });
    const merged = keepKnownImages(fresh, known.current);
    for (const [id, images] of merged) known.current.set(id, images);
    return merged;
  }, [key]);
  const { data, reload } = useAsyncData(load);
  useReloadOnFocus(reload);
  // Harita kayıt kimliğiyle okunur; önceki listenin sonucu yeni okuma bitene kadar ortak kayıtlarda kullanılır.
  return data ?? EMPTY;
}
