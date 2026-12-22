// Kaydetme akışı (22 · GNL-1.1-T3, 25 · GNL-1.7-T2): "Kaydet" kaydı ve görsellerini tek işlemde yazar.
// divizyon-veri gunluk.create_entry(): kayıt ve görsel satırları birlikte yazılır, biri yazılamazsa hiçbiri yazılmaz.
// Görseller dizideki sırayla (eklenme sırası) 1, 2, 3... sırasını alır.
// İstemci kimliği, türü, metni ve görsel yollarını gönderir; user_id ve zaman damgasını veritabanı doldurur, tarih
// bugündür (11 · GNL-1.2-T3). Yazma izni, metin kısıtları ve görsel yolu denetimi veritabanındadır.

import { supabase } from '../lib/supabase';
import type { StoredBlock } from './block-editor/blocks-json';
import type { RecordKind } from './record-types';
import { classifySaveFailure, type SaveResult } from './record-rules';

export type NewEntry = {
  /** Form açılınca üretilen kayıt kimliği; görseller bu kimliğin klasörüne yüklenmiştir. */
  id: string;
  kind: RecordKind;
  body: string;
  /** Başlık (isteğe bağlı, en çok 120) ve biçimli bloklar (10 · GNL-1.1-T2). body bloklardan üretilir. */
  title?: string | null;
  blocks?: readonly StoredBlock[] | null;
  /** Kazanım (isteğe bağlı, en çok 280). Güncellemede verilmezse kayıttaki kazanım silinir. */
  gain?: string | null;
  /** Yüklenmiş görsellerin Storage yolları, eklenme sırasıyla. Görselsiz kayıtta boş. */
  imagePaths: readonly string[];
};

// Aynı kimlikle kayıt zaten yazılmışsa create_entry yeni kayıt açmaz, kimliği döner: "Kaydet"in yanıtı kaybolup
// tekrar denenirse çift kayıt olmaz. İlk istek sunucuda hâlâ sürerken gelen ikinci istek birincil anahtar
// çakışması (23505) alır; o anda ilk kayıt yazılmış olur, bir kez daha sormak kaydı bulur.
const UNIQUE_VIOLATION = '23505';

async function callCreateEntry(entry: NewEntry) {
  return supabase.schema('gunluk').rpc('create_entry', {
    p_id: entry.id,
    p_kind: entry.kind,
    p_body: entry.body,
    p_image_paths: [...entry.imagePaths],
    p_title: entry.title ?? null,
    p_blocks: entry.blocks ? [...entry.blocks] : null,
    p_gain: entry.gain ?? null,
  });
}

export async function saveEntry(entry: NewEntry): Promise<SaveResult> {
  try {
    let response = await callCreateEntry(entry);
    if (response.error?.code === UNIQUE_VIOLATION) response = await callCreateEntry(entry);

    const { error, status } = response;
    if (error) {
      // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı (SQL, kod) gösterilmez.
      console.error('Kayıt kaydedilemedi', error);
      return { ok: false, failure: classifySaveFailure({ status, error }) };
    }
    return { ok: true };
  } catch (error: unknown) {
    console.error('Kayıt kaydedilirken beklenmeyen hata', error);
    return { ok: false, failure: 'rejected' };
  }
}
