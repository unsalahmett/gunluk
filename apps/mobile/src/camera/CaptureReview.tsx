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
  onUse: () => void;
  onRetake: () => void;
};

/** Çekilen fotoğrafı tam ekran gösterir. Kamera modalının üstüne opak katman olarak konur. */
export default function CaptureReview({ photo, onUse, onRetake }: Props) {
  const insets = useSafeAreaInsets();
  const [loadFailed, setLoadFailed] = useState(false);

  return (
    <View style={styles.screen}>
      <Image
        source={{ uri: photo.uri }}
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
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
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
          disabled={loadFailed}
          onPress={onUse}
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
});
