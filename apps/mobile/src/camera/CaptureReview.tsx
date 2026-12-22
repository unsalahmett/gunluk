import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import type { CapturedPhoto } from './CameraCapture';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';

type Props = {
  photo: CapturedPhoto;
  /** Kullanılacak fotoğraf; döndürüldüyse döndürülmüş hali gelir. */
  onUse: (photo: CapturedPhoto) => void;
  onRetake: () => void;
  /** Önizlemede "Döndür" düğmesi (90°). Yalnız kayıt editörü ister; diğer çağıranlar kendi akışını korur. */
  allowRotate?: boolean;
};

/** Çekilen fotoğrafı tam ekran gösterir. Kamera modalının üstüne opak katman olarak konur. */
export default function CaptureReview({ photo, onUse, onRetake, allowRotate = false }: Props) {
  const insets = useSafeAreaInsets();
  const [loadFailed, setLoadFailed] = useState(false);
  // 12 · GNL-1.1-T2: önizlemede 90° döndürme. Her basışta güncel görsel yeniden render edilir; "Kullan" onu gönderir.
  const [current, setCurrent] = useState<CapturedPhoto>(photo);
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState(false);

  async function rotate() {
    if (rotating) return;
    setRotating(true);
    setRotateError(false);
    try {
      const image = await ImageManipulator.manipulate(current.uri).rotate(90).renderAsync();
      try {
        const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
        setCurrent({ uri: result.uri, width: result.width, height: result.height, format: 'jpg' });
      } finally {
        image.release();
      }
    } catch (error: unknown) {
      console.error('Görsel döndürülemedi', error);
      setRotateError(true);
    } finally {
      setRotating(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Image
        source={{ uri: current.uri }}
        style={styles.image}
        resizeMode="contain"
        accessibilityLabel="Çekilen görsel"
        onError={(event) => {
          console.error('Çekilen görsel gösterilemedi', event.nativeEvent.error);
          setLoadFailed(true);
        }}
      />
      {loadFailed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Görsel gösterilemedi. Yeniden çekebilirsin.
        </Text>
      ) : null}
      {allowRotate && rotateError ? (
        <Text accessibilityRole="alert" style={[styles.error, styles.rotateError]}>
          Görsel döndürülemedi. Tekrar dene.
        </Text>
      ) : null}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        {allowRotate ? (
          <GlassButton
            testID="capture-rotate"
            variant="clear"
            label="Döndür"
            accessibilityLabel="Görseli 90 derece döndür"
            busy={rotating}
            onPress={() => void rotate()}
            style={styles.action}
          />
        ) : null}
        <GlassButton
          variant="clear"
          label="Yeniden çek"
          accessibilityLabel="Yeniden çek"
          onPress={onRetake}
          style={styles.action}
        />
        <GlassButton
          label="Kullan"
          accessibilityLabel="Kullan"
          disabled={loadFailed || rotating}
          onPress={() => onUse(current)}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: '#000000' },
  image: { flex: 1, width: '100%' },
  error: {
    position: 'absolute',
    top: '45%',
    alignSelf: 'center',
    marginHorizontal: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
    fontFamily: FONT.medium,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  bottom: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: '#000000',
  },
  action: { flex: 1 },
  rotateError: { top: undefined, bottom: 120 },
});
