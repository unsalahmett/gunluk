import { File } from 'expo-file-system';

export type PhotoFileInfo = { mimeType: string | null; sizeBytes: number | null };

const FORMAT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  // iPhone: kamera ve galeri HEIC/HEIF verir; yüklemeden önce JPG'ye çevrilir (prepareImage).
  heic: 'image/heic',
  heif: 'image/heif',
};

/**
 * Çekilen dosyanın biçimini ve boyutunu okur. Biçim önce kameranın bildirdiği `format`'tan,
 * yoksa dosyanın kendi türünden alınır. Okunamayan değer null döner; karar `checkImageFile`'ındır.
 */
export function readPhotoFile(uri: string, format?: string): PhotoFileInfo {
  // Android biçimi başında noktayla verebilir (".jpg"); nokta atılır.
  const fromFormat = format ? FORMAT_MIME[format.replace(/^\./, '').toLowerCase()] : undefined;
  try {
    const file = new File(uri);
    const info = file.info();
    return {
      mimeType: fromFormat ?? (file.type || null),
      sizeBytes: info.exists && typeof info.size === 'number' ? info.size : null,
    };
  } catch (e) {
    console.error('Görsel dosyası okunamadı', e);
    return { mimeType: fromFormat ?? null, sizeBytes: null };
  }
}
