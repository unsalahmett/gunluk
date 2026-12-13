// Görsel sınırları (GNL-1.5-T3). Sayılar koda yazılmaz: gunluk.settings'ten okunur
// (entry_max_images, entry_image_max_bytes, entry_image_mime_types). Asıl koruma veritabanında:
// sayıyı tetikleyici, boyutu ve biçimi entry-images bucket'ı uygular. Buradaki kontrol kullanıcıya
// erken ve anlaşılır uyarı vermek içindir.

export type ImageLimits = {
  maxImages: number;
  maxBytes: number;
  mimeTypes: string[];
};

export type SettingRow = {
  key: string;
  int_value: number | null;
  text_value: string | null;
};

export const IMAGE_LIMIT_KEYS = [
  'entry_max_images',
  'entry_image_max_bytes',
  'entry_image_mime_types',
] as const;

export type LimitCheck = { ok: true } | { ok: false; message: string };

const MIME_LABELS: Record<string, string> = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WEBP',
  'image/heic': 'HEIC',
  'image/heif': 'HEIF',
};

// Ham fotoğrafta kabul edilen ama yüklenmeden JPG'ye çevrilen biçimler (iPhone). Veritabanı listesinde olmaları gerekmez:
// bucket'a giden dosya her zaman JPG'dir (prepareImage). Boyut ve biçim yüklenecek JPG'de yine denetlenir.
const CONVERTIBLE_MIME_TYPES = ['image/heic', 'image/heif'];

/** Kullanıcıya "şunlar eklenebilir" derken sayılan biçimler: veritabanı listesi + iPhone biçimleri. */
function acceptedMimeTypes(limits: ImageLimits): string[] {
  return [...limits.mimeTypes, ...CONVERTIBLE_MIME_TYPES.filter((type) => !limits.mimeTypes.includes(type))];
}

/** Ayar satırlarından sınırları kurar; satırlardan biri eksik ya da geçersizse null döner (varsayılan yok). */
export function parseImageLimits(rows: readonly SettingRow[]): ImageLimits | null {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const maxImages = byKey.get('entry_max_images')?.int_value;
  const maxBytes = byKey.get('entry_image_max_bytes')?.int_value;
  const mimeTypes = (byKey.get('entry_image_mime_types')?.text_value ?? '')
    .split(',')
    .map((type) => type.trim().toLowerCase())
    .filter((type) => type.length > 0);

  if (!Number.isInteger(maxImages) || (maxImages as number) < 1) return null;
  if (!Number.isInteger(maxBytes) || (maxBytes as number) < 1) return null;
  if (mimeTypes.length === 0) return null;
  return { maxImages: maxImages as number, maxBytes: maxBytes as number, mimeTypes };
}

/** Kayıtta `count` görsel varken bir görsel daha eklenebilir mi? */
export function checkImageCount(count: number, limits: ImageLimits): LimitCheck {
  if (count < limits.maxImages) return { ok: true };
  return { ok: false, message: `En fazla ${limits.maxImages} görsel ekleyebilirsiniz.` };
}

/** Biçim sınırlara uyuyor mu? Çekimde ham fotoğrafa uygulanır: uymayan çekim önizlemeye gitmez. */
export function checkImageFormat(mimeType: string | null, limits: ImageLimits): LimitCheck {
  const normalized = mimeType?.trim().toLowerCase() ?? '';
  const accepted = acceptedMimeTypes(limits);
  if (accepted.includes(normalized)) return { ok: true };
  return {
    ok: false,
    message: `Bu dosya biçimi desteklenmiyor. Yalnızca ${formatMimeTypes(accepted)} eklenebilir.`,
  };
}

/**
 * Boyut sınıra uyuyor mu? Yüklenecek dosyaya (prepareImage sonrası) uygulanır: yeni telefonlarda ham
 * fotoğraf sınırı kolayca aşar ama küçültülmüş hali sığar.
 */
export function checkImageSize(sizeBytes: number | null, limits: ImageLimits): LimitCheck {
  // Boyut okunamadıysa dosya eklenmez: sınırı aşıp aşmadığı bilinemez.
  if (sizeBytes === null || !Number.isFinite(sizeBytes) || sizeBytes < 0) {
    return { ok: false, message: 'Görselin boyutu okunamadı. Tekrar çek.' };
  }
  if (sizeBytes > limits.maxBytes) {
    return { ok: false, message: `Görsel en fazla ${formatFileSize(limits.maxBytes)} olabilir.` };
  }
  return { ok: true };
}

/** Yüklenecek dosyanın biçimi ve boyutu sınırlara uyuyor mu? Biçim önce denetlenir. */
export function checkImageFile(
  file: { mimeType: string | null; sizeBytes: number | null },
  limits: ImageLimits,
): LimitCheck {
  const format = checkImageFormat(file.mimeType, limits);
  return format.ok ? checkImageSize(file.sizeBytes, limits) : format;
}

/** 10485760 -> "10 MB", 5767168 -> "5,5 MB", 10240 -> "10 KB" */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = Math.round((bytes / (1024 * 1024)) * 10) / 10;
  return `${String(mb).replace('.', ',')} MB`;
}

/** ["image/jpeg", "image/png", "image/webp"] -> "JPG, PNG ve WEBP" */
export function formatMimeTypes(mimeTypes: readonly string[]): string {
  const labels = mimeTypes.map((type) => MIME_LABELS[type] ?? type);
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} ve ${labels[labels.length - 1]}`;
}
