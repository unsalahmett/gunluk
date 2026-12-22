import type { ComponentType } from 'react';
import { TurboModuleRegistry } from 'react-native';

import type { CameraCaptureProps } from './camera-types';

export type { CapturedPhoto } from './camera-types';

// VisionCamera yerel modülü (Nitro) Expo Go'da yok; dosyası yalnız gerektiğinde yüklenir ki içe aktarma çökmesin.
// Geliştirme ve üretim build'inde VisionCamera, Expo Go'da expo-camera ile yedek kamera açılır.
// Expo Go'yu tanımaya çalışmak yerine yerel modülün varlığına bakılır: Android Expo Go'da `executionEnvironment`
// beklenen değeri vermedi ve VisionCamera yüklenip uygulama çöktü (22 Aralık). Modül yoksa yedek kamera açılır.
const hasNitro = TurboModuleRegistry.get('NitroModules') != null;

/* eslint-disable @typescript-eslint/no-require-imports */
const Impl: ComponentType<CameraCaptureProps> = hasNitro
  ? require('./VisionCameraCapture').default
  : require('./ExpoCameraCapture').default;
/* eslint-enable @typescript-eslint/no-require-imports */

/** Tam ekran fotoğraf çekme. API her iki kamerada aynı: `onCapture`, `onClose`, `paused`. */
export default function CameraCapture(props: CameraCaptureProps) {
  return <Impl {...props} />;
}
