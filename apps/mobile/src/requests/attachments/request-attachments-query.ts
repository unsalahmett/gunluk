// 21 · GNL-2.2-T4 · Talebe eklenmiş dosyaların okunması ve açılması.
//
// Tablo ve bucket divizyon-veri'de (20261208095000 ve GNL-2.2-T1 migration'ları). Okuma politikaları:
// `request_attachments` satırını ve `request-attachments` bucket'ındaki dosyayı yalnız talebi görebilenler
// okur (AC5); yetkisiz kişiye satır da imzalı adres de verilmez, yani yetkiyi arayüz değil veritabanı korur.
// Üretilen DB tipleri henüz yok; satır tipi elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../../lib/supabase';

export const ATTACHMENT_BUCKET = 'request-attachments';

// Görseller özel bucket'ta; erişim yalnızca kısa ömürlü imzalı adresle (AGENTS.md).
const SIGNED_URL_SECONDS = 300;

export type RequestAttachmentRow = {
  id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
};

export type RequestAttachment = {
  id: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export function toRequestAttachment(row: RequestAttachmentRow): RequestAttachment {
  return {
    id: row.id,
    storagePath: row.storage_path,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
  };
}

/**
 * Talebin kendi eklerini yükleme sırasına göre getirir. Mesaja bağlı ekler (message_id dolu)
 * burada gelmez; mobilde sohbet olmadığı için gösterilmez (CU-z8r3fee5bw).
 * Hata olursa fırlatır; bileşen kullanıcıya iç ayrıntı içermeyen mesaj gösterir.
 */
export async function fetchRequestAttachments(requestId: string): Promise<RequestAttachment[]> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('request_attachments')
    .select('id, storage_path, file_name, mime_type, size_bytes, created_at')
    .eq('request_id', requestId)
    .is('message_id', null)
    .order('created_at', { ascending: true })
    .overrideTypes<RequestAttachmentRow[], { merge: false }>();

  if (error) {
    throw error;
  }
  return data.map(toRequestAttachment);
}

/** Tek dosya için kısa ömürlü imzalı adres verir. Yetkisi yoksa fırlatır. */
export async function createAttachmentUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS);
  if (error) {
    throw error;
  }
  return data.signedUrl;
}

/** Birkaç dosya için imzalı adresleri tek istekle verir; adres alınamayan yol sonuçta olmaz. */
export async function createAttachmentUrls(storagePaths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (storagePaths.length === 0) return urls;

  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrls(storagePaths, SIGNED_URL_SECONDS);
  if (error) {
    throw error;
  }
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urls.set(item.path, item.signedUrl);
    }
  }
  return urls;
}
