import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { ComponentType } from 'react';

import type { CameraCaptureProps } from './camera-types';

export type { CapturedPhoto } from './camera-types';

// VisionCamera yerel modülü (Nitro) Expo Go'da yok; dosyası yalnız gerektiğinde yüklenir ki içe aktarma çökmesin.
// Geliştirme ve üretim build'inde VisionCamera, Expo Go'da expo-camera ile yedek kamera açılır.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/* eslint-disable @typescript-eslint/no-require-imports */
const Impl: ComponentType<CameraCaptureProps> = isExpoGo
  ? require('./ExpoCameraCapture').default
  : require('./VisionCameraCapture').default;
/* eslint-enable @typescript-eslint/no-require-imports */

/** Tam ekran fotoğraf çekme. API her iki kamerada aynı: `onCapture`, `onClose`, `paused`. */
export default function CameraCapture(props: CameraCaptureProps) {
  return <Impl {...props} />;
}
