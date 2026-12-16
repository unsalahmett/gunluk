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

/**
 * Kartın görsel özeti. `previewUris` imza alınabilenlerdir; imza alınamadıysa boş, sayı yine gösterilir.
 * `coverUri` yalnız ilk görselin (en küçük sıra) imzalı adresidir; o imzalanamadıysa null olur, böylece
 * ikinci görsel ilkmiş gibi gösterilmez (Günlük kartı, 03 · GNL-4.1-T2 AC3).
 */
export type FeedImages = { count: number; previewUris: string[]; coverUri: string | null };

export const NO_IMAGES: FeedImages = { count: 0, previewUris: [], coverUri: null };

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

/**
 * Verilen kayıtların görsellerini getirir; sorgu ya da toplu imza başarısız olursa hata fırlatır.
 * Eldeki görselleri hata anında korumak isteyen çağıran içindir (Günlük kartı: ekrana dönünce okuma hata verirse
 * önceki görseller kalır). Tek tek imzalanamayan dosya hata sayılmaz; o görselin küçük resmi gösterilmez.
 * `tolerateSigningError` açıksa toplu imza hatası kaydedilir ve sayılar küçük resimsiz döner (Akış'ın davranışı).
 */
export async function loadEntryImages(
  entryIds: readonly string[],
  { tolerateSigningError = false }: { tolerateSigningError?: boolean } = {},
): Promise<Map<string, FeedImages>> {
  const result = new Map<string, FeedImages>();
  if (entryIds.length === 0) return result;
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
      if (!tolerateSigningError) throw signError;
      console.error('Akış: küçük resimler imzalanamadı', signError);
    }
  }
  for (const id of ids) {
    const summary = summaries.get(id);
    if (!summary) continue;
    const firstPath = summary.paths[0];
    result.set(id, {
      count: summary.count,
      previewUris: summary.paths.flatMap((path) => {
        const uri = signedByPath.get(path);
        return uri ? [uri] : [];
      }),
      coverUri: firstPath === undefined ? null : (signedByPath.get(firstPath) ?? null),
    });
  }
  return result;
}

/**
 * Verilen kayıtların görsellerini getirir. Hata kaydedilir, eldeki kadarı döner; akış açılmaya devam eder.
 * Sorgu başarısızsa harita boştur; yalnız imza başarısızsa sayılar durur, küçük resimler boş kalır.
 */
export async function fetchFeedImages(entryIds: readonly string[]): Promise<Map<string, FeedImages>> {
  try {
    return await loadEntryImages(entryIds, { tolerateSigningError: true });
  } catch (error) {
    console.error('Akış: kayıt görselleri yüklenemedi', error);
    return new Map();
  }
}
