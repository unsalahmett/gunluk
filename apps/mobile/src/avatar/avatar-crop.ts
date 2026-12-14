// Profil resmi kırpma matematiği (GNL-4.7-T2). Saf fonksiyonlar: React Native'e bağımlı değil.
//
// Model: kare çerçeve (kenar = frame). Resim çerçeveyi tam kaplayacak şekilde yerleşir (`coverScale`),
// kişi bunu 1x–MAX_ZOOM arası yakınlaştırır ve kaydırır. Kırpılan alan her zaman karedir; çıktı yuvarlak
// gösterilir ama dosya karedir.

export const AVATAR_SIZE = 512;
export const MAX_ZOOM = 4;

export type CropRect = { originX: number; originY: number; width: number; height: number };

/** Resmin kısa kenarının çerçeveyi tam doldurduğu ölçek (zoom = 1). */
export function coverScale(imageWidth: number, imageHeight: number, frame: number): number {
  return frame / Math.min(imageWidth, imageHeight);
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(1, zoom));
}

/** Resim çerçeveyi her zaman kaplasın: merkez, çerçeve merkezinden en çok bu kadar uzaklaşabilir. */
export function maxOffset(displayedSize: number, frame: number): number {
  return Math.max(0, (displayedSize - frame) / 2);
}

export function clampOffset(offset: number, displayedSize: number, frame: number): number {
  const limit = maxOffset(displayedSize, frame);
  return Math.min(limit, Math.max(-limit, offset));
}

/**
 * Ekrandaki durumdan (yakınlaştırma ve resmin merkezinin çerçeve merkezinden kayması) kaynak resimdeki
 * kırpma karesini bulur. Değerler piksel cinsinden tam sayıya yuvarlanır ve resmin içinde kalır.
 */
export function computeCropRect(args: {
  imageWidth: number;
  imageHeight: number;
  frame: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): CropRect {
  const { imageWidth, imageHeight, frame, offsetX, offsetY } = args;
  const zoom = clampZoom(args.zoom);
  const scale = coverScale(imageWidth, imageHeight, frame) * zoom;
  const side = Math.min(frame / scale, imageWidth, imageHeight);
  const centerX = imageWidth / 2 - offsetX / scale;
  const centerY = imageHeight / 2 - offsetY / scale;
  const width = Math.max(1, Math.round(side));
  const originX = Math.min(imageWidth - width, Math.max(0, Math.round(centerX - side / 2)));
  const originY = Math.min(imageHeight - width, Math.max(0, Math.round(centerY - side / 2)));
  return { originX, originY, width, height: width };
}
