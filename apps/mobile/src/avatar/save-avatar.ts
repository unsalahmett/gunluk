// Profil resmini yükleme, değiştirme ve kaldırma (GNL-4.7-T2).
//
// Dosya yolu <user_id>/<uuid>.jpg; `ortak.users.avatar_url` bu yolu tutar. Sıra: yeni dosya yüklenir, avatar_url
// güncellenir, ancak ondan sonra eski dosya silinir. Yükleme ya da güncelleme başarısız olursa eski resim yerinde kalır
// (AC6). Yazma kuralı veritabanındadır (Storage RLS ve ortak.users tetikleyicisi): yalnız sahibi ve yalnız etkin hesap.

import { uuid } from 'expo-modules-core';
import { File, UploadType } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { isDuplicateUpload } from '../entry-images/upload-entry-image';
import { uploadProgress } from '../entry-images/entry-image-state';
import { prepareImage } from '../lib/images/prepare-image';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { AVATAR_SIZE, type CropRect } from './avatar-crop';
import { AVATAR_BUCKET } from './avatar-urls';

/** Hata ayrıntısı kullanıcıya gösterilmez; ekran sabit bir mesaj kullanır. */
export class AvatarSaveError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'AvatarSaveError';
  }
}

/** Seçilen ya da çekilen fotoğrafı kırpma ekranı için hazırlar: JPG, uzun kenar ≤ 1.600 px, konum verisi yok. */
export async function prepareAvatarSource(uri: string): Promise<{ uri: string; width: number; height: number }> {
  const prepared = await prepareImage(uri);
  return { uri: prepared.uri, width: prepared.width, height: prepared.height };
}

/** Kırpma karesini keser ve 512 × 512 JPG yapar (yeniden kayıt EXIF'i taşımaz). */
export async function cropAvatar(sourceUri: string, rect: CropRect): Promise<string> {
  const context = ImageManipulator.manipulate(sourceUri).crop(rect).resize({ width: AVATAR_SIZE, height: AVATAR_SIZE });
  const rendered = await context.renderAsync();
  try {
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    return saved.uri;
  } finally {
    rendered.release();
  }
}

type SaveArgs = {
  /** `cropAvatar` çıktısı. */
  fileUri: string;
  userId: string;
  /** Şu anki resmin Storage yolu; yenisi kaydedilince silinir. */
  oldPath: string | null;
  onProgress: (progress: number) => void;
  signal: AbortSignal;
};

/** Yeni resmi yükler ve profile bağlar. Döndürdüğü değer yeni Storage yoludur. */
export async function saveAvatar({ fileUri, userId, oldPath, onProgress, signal }: SaveArgs): Promise<string> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !data.session) {
    throw new AvatarSaveError('Oturum okunamadı.', { cause: sessionError });
  }
  // Önceki işlemlerden kalan dosyalar temizlenir: klasörde en çok 3 dosya durabilir (divizyon-veri#262); silme
  // hatası yutulduğu için birikirse yükleme hep reddedilirdi.
  await removeStaleFiles(userId, oldPath);
  const path = `${userId}/${uuid.v4()}.jpg`;
  const result = await new File(fileUri).upload(`${SUPABASE_URL}/storage/v1/object/${AVATAR_BUCKET}/${path}`, {
    httpMethod: 'POST',
    uploadType: UploadType.BINARY_CONTENT,
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'image/jpeg',
    },
    onProgress: ({ bytesSent, totalBytes }) => onProgress(uploadProgress(bytesSent, totalBytes)),
    signal,
    // Bağlantı yokken ön plan oturumu hızlı hata verir (bkz. upload-entry-image.ts).
    sessionType: 'foreground',
  });
  const uploaded = (result.status >= 200 && result.status < 300) || isDuplicateUpload(result.status, result.body);
  if (!uploaded) {
    throw new AvatarSaveError(`Profil resmi yüklenemedi (HTTP ${result.status}): ${result.body}`);
  }

  try {
    await setAvatarPath(userId, path);
  } catch (error) {
    // Profile bağlanamayan dosya sahipsiz kalmasın; eski resim zaten yerinde.
    await removeFile(path);
    throw error;
  }
  if (oldPath && oldPath !== path) await removeFile(oldPath);
  return path;
}

/** Resmi kaldırır: önce profildeki yol boşaltılır, sonra dosya silinir. */
export async function removeAvatar(userId: string, path: string): Promise<void> {
  await setAvatarPath(userId, null);
  await removeFile(path);
}

async function setAvatarPath(userId: string, path: string | null): Promise<void> {
  const { data, error } = await supabase
    .schema('ortak')
    .from('users')
    .update({ avatar_url: path })
    .eq('id', userId)
    .select('id');
  if (error) throw new AvatarSaveError(`Profil resmi kaydedilemedi: ${error.message}`, { cause: error });
  // RLS reddedince hata değil boş sonuç döner.
  if (data.length === 0) throw new AvatarSaveError('Profil resmi kaydedilemedi: satır güncellenmedi.');
}

/** Klasördeki, şu anki resim dışındaki dosyaları siler. Hata kaydedilir; yükleme yine denenir. */
async function removeStaleFiles(userId: string, keepPath: string | null): Promise<void> {
  try {
    const { data, error } = await supabase.storage.from(AVATAR_BUCKET).list(userId, { limit: 20 });
    if (error) throw error;
    const stale = data
      .filter((file) => file.name.endsWith('.jpg'))
      .map((file) => `${userId}/${file.name}`)
      .filter((path) => path !== keepPath);
    if (stale.length === 0) return;
    const { error: removeError } = await supabase.storage.from(AVATAR_BUCKET).remove(stale);
    if (removeError) throw removeError;
  } catch (error) {
    console.error('Eski profil resmi dosyaları temizlenemedi', error);
  }
}

/** Dosya silinemezse kullanıcıya hata gösterilmez (profil zaten güncel); durum kaydedilir. */
async function removeFile(path: string): Promise<void> {
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  if (error) console.error('Profil resmi dosyası silinemedi', error);
}
