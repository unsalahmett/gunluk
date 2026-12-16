// Günlük kartlarının görselleri (03 · GNL-4.1-T2 AC3): yalnız ekrandaki kayıtlar için, tek sorgu ve tek imza isteğiyle.
// Akış kartıyla aynı okuma kullanılır (feed/feed-images.ts). Görseller ek bilgidir: okunamazsa kartlar yedek ikonla çizilir.
// Ekrana dönülünce görseller yeniden okunur: kayda görsel eklenmiş ya da imzalı adresin süresi dolmuş olabilir.
// Yeniden okuma hata verirse aynı kayıtların önceki görselleri kartta kalır (hata kaydedilir, useAsyncData).
import { useCallback } from 'react';

import { loadEntryImages, type FeedImages } from '../feed/feed-images';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';

const EMPTY = new Map<string, FeedImages>();

/** Verilen kayıtların görsel özeti (sayı ve ilk görsellerin imzalı adresi). Görseli olmayan kayıt haritada yoktur. */
export function useRecordImages(recordIds: readonly string[]): Map<string, FeedImages> {
  // Dizi her çizimde yeni oluşur; sorgu yalnız kimlik listesi değişince yeniden çalışsın diye düz anahtara çevrilir.
  const key = recordIds.join(',');
  const load = useCallback(async () => ({ key, images: await loadEntryImages(key ? key.split(',') : []) }), [key]);
  const { data, reload } = useAsyncData(load);
  useReloadOnFocus(reload);
  return data && data.key === key ? data.images : EMPTY;
}
