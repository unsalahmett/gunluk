import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  usePhotoOutput,
  type CameraDevice,
  type CameraRef,
} from 'react-native-vision-camera';

import { RENK } from '../giris/tema';
import Text from '../ui/AppText';

export type CapturedPhoto = {
  uri: string;
  width: number;
  height: number;
  /** Kameranın bildirdiği biçim (ör. 'jpg'); biçim kontrolünde kullanılır. */
  format?: string;
};

type Props = {
  onCapture: (photo: CapturedPhoto) => void;
  onClose: () => void;
  /** Önizleme açıkken true: deklanşör kapanır. */
  paused?: boolean;
};

type Position = 'back' | 'front';

/** Fotoğraf 9:16; telefon yan tutulunca aynı kare 16:9 yatay çıkar. */
const PHOTO_ASPECT = 9 / 16;

/**
 * Tam ekran fotoğraf çekme (VisionCamera). Galeri yok. Ön/arka kamera arasında geçilir; zoom yalnızca
 * parmakla (iki parmakla sıkıştırma/açma). Bir `Modal` içinde kullanılır.
 */
export default function CameraCapture({ onCapture, onClose, paused = false }: Props) {
  const insets = useSafeAreaInsets();
  const liveRef = useRef<LiveCameraHandle>(null);
  const [position, setPosition] = useState<Position>('back');
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Arkada ultra geniş lensi de içeren birleşik kamera seçilir; parmakla 1x'in altına (0.5x / 0.6x) inilebilir.
  const backDevice = useCameraDevice('back', {
    physicalDevices: ['ultra-wide-angle', 'wide-angle', 'telephoto'],
  });
  const frontDevice = useCameraDevice('front');
  const device = position === 'back' ? backDevice : frontDevice;
  const canFlip = backDevice != null && frontDevice != null;

  const shutterDisabled = !ready || capturing || paused;

  function flip() {
    if (!canFlip || capturing) return;
    setReady(false);
    setError(null);
    setPosition((p) => (p === 'back' ? 'front' : 'back'));
  }

  async function takePhoto() {
    if (shutterDisabled) return;
    setCapturing(true);
    setError(null);
    try {
      const live = liveRef.current;
      if (!live) return;
      onCapture(await live.capture());
    } catch (e) {
      console.error('Fotoğraf çekilemedi', e);
      setError('Fotoğraf çekilemedi. Tekrar dene.');
    } finally {
      setCapturing(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.frame}>
        {device ? (
          <LiveCamera
            // Kamera değişince yeniden kurulur: yeni oturum kendi fotoğraf çıktısıyla gelir.
            key={device.id}
            ref={liveRef}
            device={device}
            active={!paused}
            onReady={setReady}
            onError={() => setError('Kamera açılamadı. Kapatıp tekrar dene.')}
          />
        ) : null}
      </View>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kamerayı kapat"
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        >
          <Text style={styles.pillText}>Kapat</Text>
        </Pressable>
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <View style={styles.controls}>
          <View style={styles.side} />
          <Pressable
            onPress={takePhoto}
            disabled={shutterDisabled}
            accessibilityRole="button"
            accessibilityLabel="Fotoğraf çek"
            accessibilityState={{ disabled: shutterDisabled, busy: capturing }}
            style={({ pressed }) => [
              styles.shutterOuter,
              shutterDisabled && styles.dim,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.shutterInner} />
          </Pressable>
          <View style={styles.side}>
            {canFlip ? (
              <Pressable
                onPress={flip}
                disabled={capturing || paused}
                accessibilityRole="button"
                accessibilityLabel={position === 'back' ? 'Ön kameraya geç' : 'Arka kameraya geç'}
                style={({ pressed }) => [
                  styles.pill,
                  (capturing || paused) && styles.dim,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.pillText}>Çevir</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

type LiveCameraHandle = { capture: () => Promise<CapturedPhoto> };

type LiveCameraProps = {
  ref: Ref<LiveCameraHandle>;
  device: CameraDevice;
  active: boolean;
  onReady: (ready: boolean) => void;
  onError: () => void;
};

/**
 * Tek bir kamera oturumu ve ona ait fotoğraf çıktısı. Çıktı oturumlar arasında paylaşılmaz:
 * iOS'ta eski oturum bellekten silinirken başka oturuma bağlanmış çıktıyı koparmaya çalışınca
 * AVFoundation uygulamayı kapatıyor (ön/arka geçişinden sonra çökme).
 */
function LiveCamera({ ref, device, active, onReady, onError }: LiveCameraProps) {
  const cameraRef = useRef<CameraRef>(null);
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_16_9,
    containerFormat: 'jpeg',
  });

  useImperativeHandle(
    ref,
    () => ({
      async capture() {
        const photo = await photoOutput.capturePhotoToFile({ enableShutterSound: true }, {});
        return {
          uri: `file://${photo.filePath}`,
          width: photo.width,
          height: photo.height,
          format: photo.containerFormat,
        };
      },
    }),
    [photoOutput],
  );

  // Birleşik kamerada zoom 1 ultra geniş lenstir; açılışta normal lense (ilk geçiş noktası, 1x) geçilir.
  function onStarted() {
    onReady(true);
    const hasUltraWide = device.physicalDevices.some((d) => d.type === 'ultra-wide-angle');
    const wideZoom = device.zoomLensSwitchFactors[0];
    if (hasUltraWide && wideZoom != null) {
      cameraRef.current?.controller?.setZoom(wideZoom).catch((e: unknown) => {
        console.error('Başlangıç zoom ayarlanamadı', e);
      });
    }
  }

  return (
    <Camera
      ref={cameraRef}
      style={StyleSheet.absoluteFill}
      device={device}
      // İnceleme ekranında oturum durdurulur; kapanışta çalışan oturum silinmez.
      isActive={active}
      outputs={[photoOutput]}
      resizeMode="cover"
      enableNativeZoomGesture
      // Uygulama dikeye kilitli; telefon yan tutulunca fotoğraf yatay (16:9) çekilir.
      orientationSource="device"
      onStarted={onStarted}
      onStopped={() => onReady(false)}
      onError={(e) => {
        console.error('Kamera hatası', e);
        onError();
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  // Önizleme fotoğrafla aynı oranda (9:16): görünen kare çekilen karedir.
  frame: { width: '100%', aspectRatio: PHOTO_ASPECT, overflow: 'hidden' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    alignItems: 'flex-start',
  },
  pill: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pillText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 20 },
  side: { flex: 1, alignItems: 'center' },
  error: {
    marginHorizontal: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#FFFFFF' },
  dim: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
