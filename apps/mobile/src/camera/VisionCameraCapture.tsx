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
import Icon from '../ui/Icon';
import { FlashButton, ZoomPills, zoomStops, type FlashSetting, type ZoomStop } from './CameraControls';
import type { CameraCaptureProps as Props, CapturedPhoto } from './camera-types';

type Position = 'back' | 'front';

/** Fotoğraf 9:16; telefon yan tutulunca aynı kare 16:9 yatay çıkar. */
const PHOTO_ASPECT = 9 / 16;

/**
 * Tam ekran fotoğraf çekme (VisionCamera; Expo Go'da ExpoCameraCapture açılır). Galeri yok. Ön/arka kamera arasında geçilir; zoom yalnızca
 * parmakla (iki parmakla sıkıştırma/açma). Bir `Modal` içinde kullanılır.
 */
export default function CameraCapture({ onCapture, onClose, paused = false }: Props) {
  const insets = useSafeAreaInsets();
  const liveRef = useRef<LiveCameraHandle>(null);
  const [position, setPosition] = useState<Position>('back');
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<FlashSetting>('off');
  // Hazır zoom seçenekleri kamera açılınca (oturumun gerçek sınırlarıyla) hesaplanır.
  const [zoom, setZoom] = useState<{ stops: ZoomStop[]; selected: number }>({ stops: [], selected: 0 });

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
    setFlash('off');
    setZoom({ stops: [], selected: 0 });
    setPosition((p) => (p === 'back' ? 'front' : 'back'));
  }

  async function takePhoto() {
    if (shutterDisabled) return;
    setCapturing(true);
    setError(null);
    try {
      const live = liveRef.current;
      if (!live) return;
      onCapture(await live.capture(device?.hasFlash === true ? flash : 'off'));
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
            onZoomStops={(stops, selected) => setZoom({ stops, selected })}
            onError={() => setError('Kamera açılamadı. Kapatıp tekrar dene.')}
          />
        ) : null}
      </View>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kamerayı kapat"
          hitSlop={8}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <Icon name="chevron-down" color="#FFFFFF" size={30} bold />
        </Pressable>
        {device?.hasFlash ? <FlashButton value={flash} onChange={setFlash} disabled={capturing || paused} /> : null}
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <ZoomPills
          stops={zoom.stops}
          selected={zoom.selected}
          onSelect={(stop) => {
            const index = zoom.stops.indexOf(stop);
            liveRef.current?.setZoom(stop.value);
            setZoom((z) => ({ ...z, selected: index }));
          }}
        />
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
                  styles.round,
                  (capturing || paused) && styles.dim,
                  pressed && styles.pressed,
                ]}
              >
                <Icon name="camera-flip" color="#FFFFFF" size={30} />
                <Text style={styles.flipText}>Çevir</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

type LiveCameraHandle = { capture: (flash: FlashSetting) => Promise<CapturedPhoto>; setZoom: (value: number) => void };

type LiveCameraProps = {
  ref: Ref<LiveCameraHandle>;
  device: CameraDevice;
  active: boolean;
  onReady: (ready: boolean) => void;
  onZoomStops: (stops: ZoomStop[], selected: number) => void;
  onError: () => void;
};

/**
 * Tek bir kamera oturumu ve ona ait fotoğraf çıktısı. Çıktı oturumlar arasında paylaşılmaz:
 * iOS'ta eski oturum bellekten silinirken başka oturuma bağlanmış çıktıyı koparmaya çalışınca
 * AVFoundation uygulamayı kapatıyor (ön/arka geçişinden sonra çökme).
 */
function LiveCamera({ ref, device, active, onReady, onZoomStops, onError }: LiveCameraProps) {
  const cameraRef = useRef<CameraRef>(null);
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_16_9,
    containerFormat: 'jpeg',
  });

  useImperativeHandle(
    ref,
    () => ({
      async capture(flash) {
        const photo = await photoOutput.capturePhotoToFile({ enableShutterSound: true, flashMode: flash }, {});
        return {
          uri: `file://${photo.filePath}`,
          width: photo.width,
          height: photo.height,
          format: photo.containerFormat,
        };
      },
      setZoom(value) {
        const controller = cameraRef.current?.controller;
        if (!controller) return;
        const clamped = Math.min(controller.maxZoom, Math.max(controller.minZoom, value));
        controller.setZoom(clamped).catch((e: unknown) => {
          console.error('Zoom ayarlanamadı', e);
        });
      },
    }),
    [photoOutput],
  );

  // Birleşik kamerada zoom 1 ultra geniş lenstir; açılışta normal lense (ilk geçiş noktası, 1x) geçilir.
  function onStarted() {
    onReady(true);
    const hasUltraWide = device.physicalDevices.some((d) => d.type === 'ultra-wide-angle');
    const wideZoom = device.zoomLensSwitchFactors[0];
    const controller = cameraRef.current?.controller;
    // 1 kat: birleşik kamerada normal lense geçiş noktası, değilse 1 (oturumun sınırları içinde).
    const min = controller?.minZoom ?? device.minZoom;
    const max = controller?.maxZoom ?? device.maxZoom;
    const base = hasUltraWide && wideZoom != null ? wideZoom : Math.min(max, Math.max(min, 1));
    const stops = zoomStops(base, min, max);
    onZoomStops(
      stops,
      stops.findIndex((s) => s.value === base),
    );
    if (hasUltraWide && wideZoom != null) {
      controller?.setZoom(wideZoom).catch((e: unknown) => {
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  // Pinterest kamerası gibi (Eda'nın örneği): arka plansız ikon, açık önizlemede seçilsin diye hafif gölge.
  round: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 6, shadowOffset: { width: 0, height: 1 } },
  flipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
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
