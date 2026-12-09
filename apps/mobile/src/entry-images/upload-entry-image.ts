import { File, UploadType } from 'expo-file-system';

import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { uploadProgress } from './entry-image-state';

const BUCKET = 'entry-images';

/** Yükleme başarısız olduğunda fırlatılır; `cause` ya da `status` ayrıntıyı taşır (kullanıcıya gösterilmez). */
export class EntryImageUploadError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'EntryImageUploadError';
  }
}

type UploadArgs = {
  /** Yüklenecek yerel dosya (`prepareImage` çıktısı, JPG). */
  fileUri: string;
  /** Storage yolu: <user_id>/<entry_id>/<sıra>.jpg */
  path: string;
  /** Oturumdaki kullanıcının erişim jetonu; RLS yüklemeyi bu kullanıcı adına denetler. */
  accessToken: string;
  onProgress: (progress: number) => void;
  signal: AbortSignal;
};

/**
 * Görseli entry-images bucket'ına yükler ve ilerlemeyi 0–1 arası bildirir.
 * supabase-js'in `upload`'u ilerleme vermediği için Storage REST uç noktasına `expo-file-system`
 * (`File.upload`, iOS'ta 58.0.16+ gerekir) ile doğrudan yüklenir. Upsert kullanılmaz: aynı yola ikinci
 * yükleme reddedilir (divizyon-veri 20261211002000).
 */
export async function uploadEntryImage({
  fileUri,
  path,
  accessToken,
  onProgress,
  signal,
}: UploadArgs): Promise<void> {
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`;
  const result = await new File(fileUri).upload(url, {
    httpMethod: 'POST',
    uploadType: UploadType.BINARY_CONTENT,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'image/jpeg',
    },
    onProgress: ({ bytesSent, totalBytes }) => onProgress(uploadProgress(bytesSent, totalBytes)),
    signal,
    // iOS'ta varsayılan arka plan oturumu bağlantı kopunca hata vermez, bağlantıyı günlerce bekler; yüzde
    // takılı kalır. Ön plan oturumu hemen ya da en geç 60 sn'de hata verir, görsel "Yüklenemedi"ye düşer.
    sessionType: 'foreground',
  });

  if (result.status >= 200 && result.status < 300) return;
  // Önceki deneme sunucuda tamamlanıp yanıt telefona ulaşmadıysa dosya zaten oradadır: aynı yol yalnız bu
  // görsele aittir, yüklenmiş sayılır.
  if (isDuplicateUpload(result.status, result.body)) return;
  throw new EntryImageUploadError(`Görsel yüklenemedi (HTTP ${result.status}): ${result.body}`, result.status);
}

// Storage "zaten var" yanıtı: HTTP 409 ya da gövdede statusCode "409" / Duplicate.
export function isDuplicateUpload(status: number, body: string): boolean {
  if (status === 409) return true;
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === 'object') {
      const { statusCode, error } = parsed as { statusCode?: unknown; error?: unknown };
      return statusCode === '409' || error === 'Duplicate';
    }
  } catch {
    // Gövde JSON değilse "zaten var" yanıtı değildir.
  }
  return false;
}

/**
 * Kayda bağlanmamış görsel dosyasını Storage'dan siler (GNL-1.6-T1, "Kaldır").
 * İzin: yükleyen, kayda bağlanmamış kendi dosyasını siler (divizyon-veri 20261211002000).
 * Storage silinen dosyaları döndürür; boş liste dosyanın zaten olmadığı anlamına gelir (önceki deneme
 * silmiş, yanıt kaybolmuş). Formdaki görsel henüz kayda bağlı olmadığı için bu da "silindi" sayılır.
 * Ağ ya da yetki hatasında fırlatır.
 */
export async function deleteEntryImage(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new EntryImageUploadError(`Görsel silinemedi: ${error.message}`, null, { cause: error });
}

/** Birden çok bağlanmamış dosyayı tek istekte siler (form kapanınca, 25 · GNL-1.7-T2). Kurallar `deleteEntryImage` ile aynı. */
export async function deleteEntryImages(paths: readonly string[]): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([...paths]);
  if (error) throw new EntryImageUploadError(`Görseller silinemedi: ${error.message}`, null, { cause: error });
}
