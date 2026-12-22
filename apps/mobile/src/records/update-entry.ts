// 31 · GNL-1.12-T2 · Kayıt düzenleme: kaydı görselleriyle birlikte tek işlemde günceller.
// divizyon-veri gunluk.update_entry() (#121): metin, tür ve görsellerden biri yazılamazsa hiçbiri değişmez.
// Kural veritabanında: yalnız kaydın sahibi, gunluk/entries/update izniyle; yeni görsel için yol denetimi ve sayı
// sınırı; metin kısıtları tablodan. edited_at'ı tetikleyici doldurur (Düzenlendi etiketi, 30 · GNL-1.12-T1).
//
// Fonksiyon kayıttan çıkarılan görsellerin yollarını döner. Bağlantısı kalktığı için "yükleyen bağlanmamışı siler"
// politikası dosyaları silmeye izin verir; burada kaydetmeden sonra silinir. Silinemezse saatlik temizlik siler.

import { deleteEntryImages } from '../entry-images/upload-entry-image';
import { supabase } from '../lib/supabase';
import type { StoredBlock } from './block-editor/blocks-json';
import type { RecordKind } from './record-types';
import { classifySaveFailure, type SaveResult } from './record-rules';

export type EntryUpdate = {
  id: string;
  kind: RecordKind;
  body: string;
  /** Başlık ve biçimli bloklar (10 · GNL-1.1-T2); null gönderilirse başlık ve bloklar temizlenir. */
  title?: string | null;
  blocks?: readonly StoredBlock[] | null;
  /** Kazanım (isteğe bağlı, en çok 280). Güncellemede verilmezse kayıttaki kazanım silinir. */
  gain?: string | null;
  /** Kaydın son hâlindeki görsel yolları, gösterilecek sırayla: kalan eski görseller ve yeni yüklenenler. */
  imagePaths: readonly string[];
};

export async function updateEntry(entry: EntryUpdate): Promise<SaveResult> {
  try {
    const { data, error, status } = await supabase.schema('gunluk').rpc('update_entry', {
      p_id: entry.id,
      p_kind: entry.kind,
      p_body: entry.body,
      p_image_paths: [...entry.imagePaths],
      p_title: entry.title ?? null,
      p_blocks: entry.blocks ? [...entry.blocks] : null,
      p_gain: entry.gain ?? null,
    });
    if (error) {
      // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı (SQL, kod) gösterilmez.
      console.error('Kayıt güncellenemedi', error);
      return { ok: false, failure: classifySaveFailure({ status, error }) };
    }

    // Kaldırılan görsellerin dosyaları: kayıt zaten güncellendi, silme başarısız olursa kullanıcıya hata
    // gösterilmez (saatlik yetim dosya temizliği siler).
    const removed = Array.isArray(data) ? data.filter((path): path is string => typeof path === 'string') : [];
    if (removed.length > 0) {
      deleteEntryImages(removed).catch((e: unknown) =>
        console.error('Kayıttan çıkarılan görseller Storage\'dan silinemedi', e),
      );
    }
    return { ok: true };
  } catch (error: unknown) {
    console.error('Kayıt güncellenirken beklenmeyen hata', error);
    return { ok: false, failure: 'rejected' };
  }
}
