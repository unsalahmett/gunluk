// Günlük kartı görselleri (03 · GNL-4.1-T2 AC3): yeniden okumada imza alınamazsa kartın eski görseli kalsın diye.
// Saf fonksiyon; cihaz ve veritabanı olmadan test edilir (known-images.test.ts).
import type { FeedImages } from '../feed/feed-images';

/** Yeni okumada adresi alınamayan kayıtlar için, aynı kaydın daha önce alınmış görsel adresleri korunur. */
export function keepKnownImages(
  fresh: ReadonlyMap<string, FeedImages>,
  known: ReadonlyMap<string, FeedImages>,
): Map<string, FeedImages> {
  const merged = new Map<string, FeedImages>();
  for (const [id, images] of fresh) {
    const previous = known.get(id);
    const keepPrevious = images.coverUri === null && previous?.coverUri != null;
    merged.set(id, keepPrevious ? { ...previous, count: images.count } : images);
  }
  return merged;
}
