import { File, UploadType } from 'expo-file-system';

import { isDuplicateUpload } from '../../entry-images/upload-entry-image';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../lib/supabase';
import type { SubmitFailure } from './submit-request';

const BUCKET = 'request-attachments';

/**
 * Eki `request-attachments` bucket'ına yükler (GNL-2.1-T6). Yol `<user_id>/<client_request_id>/<n>.<uzantı>`;
 * RLS yüklemeyi yalnız kullanıcının kendi klasörüne izin verir. Upsert yok: aynı yola ikinci yükleme
 * reddedilir; önceki deneme sunucuda bitip yanıt telefona ulaşmadıysa "zaten var" yanıtı başarı sayılır.
 */
export async function uploadAttachment(file: {
  uri: string;
  path: string;
  mimeType: string;
}): Promise<{ ok: true } | { ok: false; failure: SubmitFailure }> {
  try {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) return { ok: false, failure: 'rejected' };

    const result = await new File(file.uri).upload(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${file.path}`, {
      httpMethod: 'POST',
      uploadType: UploadType.BINARY_CONTENT,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': file.mimeType,
      },
      // Ön plan oturumu: bağlantı kopunca günlerce beklemek yerine hızla hata verir ("Tekrar dene" çıkar).
      sessionType: 'foreground',
    });
    if (result.status >= 200 && result.status < 300) return { ok: true };
    if (isDuplicateUpload(result.status, result.body)) return { ok: true };
    console.error(`Ek yüklenemedi (HTTP ${result.status}): ${result.body}`);
    return { ok: false, failure: 'rejected' };
  } catch (error: unknown) {
    // İstek sunucuya ulaşmadan koptu (ağ yok, zaman aşımı): tekrar denenebilir.
    console.error('Ek yüklenirken bağlantı hatası', error);
    return { ok: false, failure: 'offline' };
  }
}

/** Yüklenmiş ekleri siler. Bağlı olmayan dosyayı yükleyen silebilir (divizyon-veri talep-ekleri.md, "Yetki"). */
export async function removeAttachmentFiles(paths: string[]): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}
