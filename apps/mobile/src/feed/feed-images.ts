// Akış kartının görsel özeti: ilk iki görselin küçük hali ve görsel sayısı (tasarım: "Akış" kartı).
// Akıştaki bütün kayıtların görselleri tek sorguyla okunur (kart başına ayrı sorgu yok) ve görseller tek istekle
// imzalanır. Dosyalar yalnızca imzalı URL ile alınır (AGENTS.md); bucket özeldir.
// Görseller ek bilgidir: sorgu ya da imza başarısız olursa kartlar yine gösterilir, yalnız görsel alanı boş kalır
// (ör. okuma izni migration'ı dev'e henüz uygulanmamışsa: 42501).

import { supabase } from '../lib/supabase';

const IMAGE_BUCKET = 'entry-images';

/** İmzalı URL'nin geçerlilik süresi (saniye): akış açıkken küçük resimler yeniden yüklenebilsin. */
const SIGNED_URL_SECONDS = 60 * 60;

/** Kartta en çok bu kadar görsel gösterilir; fazlası "+N" ile belirtilir. */
export const PREVIEW_LIMIT = 2;

export type ImageRow = { entry_id: string; storage_path: string; position: number };

/** Kartın görsel özeti. `previewUris` imza alınabilenlerdir; imza alınamadıysa boş, sayı yine gösterilir. */
export type FeedImages = { count: number; previewUris: string[] };

export const NO_IMAGES: FeedImages = { count: 0, previewUris: [] };

/** Kayıt başına görsel sayısı ve ilk görsellerin (en küçük sıra) yolları. Görseli olmayan kayıt haritada yoktur. */
export function summarizeImages(rows: readonly ImageRow[]): Map<string, { count: number; paths: string[] }> {
  const byEntry = new Map<string, ImageRow[]>();
  for (const row of rows) {
    byEntry.set(row.entry_id, [...(byEntry.get(row.entry_id) ?? []), row]);
  }
  return new Map(
    [...byEntry].map(([id, list]) => [
      id,
      {
        count: list.length,
        paths: [...list]
          .sort((a, b) => a.position - b.position)
          .slice(0, PREVIEW_LIMIT)
          .map((row) => row.storage_path),
      },
    ]),
  );
}

/** Verilen kayıtların görsellerini getirir. Hata kaydedilir, boş harita döner; akış açılmaya devam eder. */
export async function fetchFeedImages(entryIds: readonly string[]): Promise<Map<string, FeedImages>> {
  const result = new Map<string, FeedImages>();
  if (entryIds.length === 0) return result;
  try {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('entry_images')
      .select('entry_id, storage_path, position')
      .in('entry_id', [...entryIds])
      .overrideTypes<ImageRow[], { merge: false }>();
    if (error) throw error;

    const summaries = summarizeImages(data);
    const ids = [...summaries.keys()];
    const allPaths = ids.flatMap((id) => summaries.get(id)?.paths ?? []);
    const signedByPath = new Map<string, string>();
    if (allPaths.length > 0) {
      try {
        const signing = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(allPaths, SIGNED_URL_SECONDS);
        if (signing.error) throw signing.error;
        // createSignedUrls istek sırasını korur; imzalanamayan dosya için küçük resim gösterilmez.
        signing.data.forEach((item, index) => {
          if (!item.error && item.signedUrl) signedByPath.set(allPaths[index], item.signedUrl);
        });
      } catch (signError) {
        console.error('Akış: küçük resimler imzalanamadı', signError);
      }
    }
    for (const id of ids) {
      const summary = summaries.get(id);
      if (!summary) continue;
      result.set(id, {
        count: summary.count,
        previewUris: summary.paths.flatMap((path) => {
          const uri = signedByPath.get(path);
          return uri ? [uri] : [];
        }),
      });
    }
  } catch (error) {
    console.error('Akış: kayıt görselleri yüklenemedi', error);
  }
  return result;
}
