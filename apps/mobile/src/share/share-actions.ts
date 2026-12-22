// 06 · GNL-9.3-T1 · Görseli üretme, paylaşma ve galeriye kaydetme.
// Paketler: react-native-view-shot (görüntüyü PNG'ye çevirir), expo-sharing (telefonun paylaş menüsü),
// expo-media-library (galeriye kayıt). Galeri izni yalnız kaydederken ve yalnız yazma için istenir (AC3).

import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Görünümü geçici bir PNG dosyasına çevirir; dosyanın adresini döner. */
export function captureShareImage(view: RefObject<ComponentRef<typeof View> | null>): Promise<string> {
  return captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
}

export type ShareResult = 'shared' | 'unavailable';

/** Telefonun paylaş menüsünü açar. Paylaşma desteklenmiyorsa 'unavailable'. */
export async function shareImage(uri: string): Promise<ShareResult> {
  if (!(await isAvailableAsync())) return 'unavailable';
  await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Kazanım özetini paylaş' });
  return 'shared';
}

export type SaveResult = 'saved' | 'denied';

/** Galeriye kaydeder. İzin burada, yalnız yazma için istenir; verilmezse 'denied'. */
export async function saveImageToGallery(uri: string): Promise<SaveResult> {
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) return 'denied';
  await Asset.create(uri);
  return 'saved';
}
