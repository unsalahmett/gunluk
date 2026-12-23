import { CameraView, type CameraType } from 'expo-camera';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import { FlashButton, type FlashSetting } from './CameraControls';
import type { CameraCaptureProps } from './camera-types';

/** Fotoğraf 9:16, VisionCameraCapture ile aynı kare. */
const PHOTO_ASPECT = 9 / 16;

/**
 * Expo Go için yedek kamera (expo-camera). Ultra geniş lens ve parmakla zoom yoktur; ön/arka geçiş vardır.
 * İzin ekranı bunu açan bileşende (useCameraPermissions) istenir.
 */
export default function ExpoCameraCapture({ onCapture, onClose, paused = false }: CameraCaptureProps) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<FlashSetting>('off');

  const shutterDisabled = !ready || capturing || paused;

  async function takePhoto() {
    if (shutterDisabled) return;
    setCapturing(true);
    setError(null);
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.9 });
      if (photo) onCapture({ uri: photo.uri, width: photo.width, height: photo.height, format: 'jpg' });
    } catch (e) {
      console.error('Fotoğraf çekilemedi', e);
      setError('Fotoğraf çekilemedi. Tekrar dene.');
    } finally {
      setCapturing(false);
    }
  }

  function flip() {
    if (capturing || paused) return;
    setReady(false);
    setError(null);
    setFlash('off');
    setFacing((f) => (f === 'back' ? 'front' : 'back'));
  }

  return (
    <View style={styles.screen}>
      <View style={styles.frame}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={facing === 'back' ? flash : 'off'}
          active={!paused}
          onCameraReady={() => setReady(true)}
          onMountError={() => setError('Kamera açılamadı. Kapatıp tekrar dene.')}
        />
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
        {facing === 'back' ? <FlashButton value={flash} onChange={setFlash} disabled={capturing || paused} /> : null}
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
            style={({ pressed }) => [styles.shutterOuter, shutterDisabled && styles.dim, pressed && styles.pressed]}
          >
            <View style={styles.shutterInner} />
          </Pressable>
          <View style={styles.side}>
            <Pressable
              onPress={flip}
              disabled={capturing || paused}
              accessibilityRole="button"
              accessibilityLabel={facing === 'back' ? 'Ön kameraya geç' : 'Arka kameraya geç'}
              style={({ pressed }) => [styles.round, (capturing || paused) && styles.dim, pressed && styles.pressed]}
            >
              <Icon name="camera-flip" color="#FFFFFF" size={30} />
              <Text style={styles.flipText}>Çevir</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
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
  round: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
  },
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
