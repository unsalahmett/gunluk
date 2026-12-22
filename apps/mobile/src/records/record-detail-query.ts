// 21 · GNL-1.10-T3 · Kayıt detayı: kaydı id ile, görselleriyle birlikte getirir.
// Okuma izni RLS'tedir (gunluk.can_read_entry, divizyon-veri 20261209281400); görünmeyen kayıt null döner.
// Görsel satırları ve entry-images dosyaları aynı kuraldan geçer: kaydı okuyan görselini de okur.
// Dosyalar yalnızca imzalı URL ile alınır (AGENTS.md); bucket özeldir.

import { supabase } from '../lib/supabase';
import { EMPTY_REACTIONS } from '../reactions/reaction-state';
import { fetchReactions } from '../reactions/reactions-api';
import type { RecordDetail, RecordImage } from './record-types';
import { RECORD_COLUMNS, toSummary, type RecordRow } from './my-records-query';
import { fetchRecordContext } from './record-context';
import { fetchRecordAuthor } from './record-author';

const IMAGE_BUCKET = 'entry-images';

/** İmzalı URL'nin geçerlilik süresi (saniye). Ekran açıkken görsellerin yeniden yüklenebilmesi için 1 saat. */
const SIGNED_URL_SECONDS = 60 * 60;

type ImageRow = { id: string; storage_path: string; position: number };

async function signImages(rows: ImageRow[]): Promise<RecordImage[]> {
  if (rows.length === 0) {
    return [];
  }
  const sorted = [...rows].sort((a, b) => a.position - b.position);
  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUrls(
      sorted.map((r) => r.storage_path),
      SIGNED_URL_SECONDS,
    );
  if (error) {
    throw error;
  }
  // createSignedUrls istek sırasını korur; tek bir dosya imzalanamazsa o görsel atlanır, ekran açılır.
  return sorted.flatMap((row, i) => {
    const signed = data[i];
    if (!signed || signed.error || !signed.signedUrl) {
      console.error('Kayıt görseli imzalanamadı', row.storage_path, signed?.error);
      return [];
    }
    return [{ id: row.id, source: { uri: signed.signedUrl }, storagePath: row.storage_path }];
  });
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Kayıt detayı için oturum gerekli.');
  return userId;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Kaydı id ile getirir; bulunamazsa (erişim yok, kayıt yok ya da adres bozuk) null döner. */
export async function fetchRecord(id: string): Promise<RecordDetail | null> {
  // Bozuk bir bağlantı veritabanına gitmeden "bulunamadı" olur (yoksa 22P02 hatası "yüklenemedi" gösterir).
  if (!UUID_PATTERN.test(id)) {
    return null;
  }
  const { data, error } = await supabase
    .schema('gunluk')
    .from('entries')
    // user_id: "Düzenle" yalnız sahibine görünür (31 · GNL-1.12-T2). Kayıtlar programda herkese açık (6 Aralık).
    .select(`${RECORD_COLUMNS}, user_id`)
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<(RecordRow & { user_id: string; title?: string | null; blocks?: unknown; gain?: string | null }) | null, { merge: false }>();

  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }
  const summary = toSummary(data);
  const viewerId = await currentUserId();
  const [{ images, complete }, context, reactions, author] = await Promise.all([
    fetchImages(id),
    fetchRecordContext(supabase, { programDayId: summary.programDayId, sprintId: summary.sprintId }),
    fetchReactions([id], viewerId),
    fetchRecordAuthor(data.user_id),
  ]);
  return {
    ...summary,
    ownerId: data.user_id,
    author,
    // 10 · GNL-1.1-T2: başlık ve bloklar; sütunlar migration dev'e inmeden yoktur, o zaman null (düz metinle açılır).
    title: data.title ?? null,
    blocks: data.blocks ?? null,
    gain: data.gain ?? null,
    imagesComplete: complete,
    programDay: context.programDay,
    sprintName: context.sprintName,
    images,
    viewerId,
    reactions: reactions.get(id) ?? EMPTY_REACTIONS,
  };
}

/**
 * Kaydın görselleri. Ayrı sorgu: görsel izni ya da dosya imzası sorun çıkarırsa kayıt yine açılır,
 * yalnız görseller gösterilmez (ör. okuma izni migration'ı dev'e henüz uygulanmamışsa: 42501).
 */
async function fetchImages(entryId: string): Promise<{ images: RecordImage[]; complete: boolean }> {
  try {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('entry_images')
      .select('id, storage_path, position')
      .eq('entry_id', entryId)
      .order('position')
      .overrideTypes<ImageRow[], { merge: false }>();
    if (error) {
      throw error;
    }
    const rows = data ?? [];
    const images = await signImages(rows);
    return { images, complete: images.length === rows.length };
  } catch (error) {
    console.error('Kayıt görselleri yüklenemedi', error);
    return { images: [], complete: false };
  }
}
