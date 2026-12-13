import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FONT } from '../theme/fonts';
import Text from './AppText';
import ZoomableImage from './ZoomableImage';

type Props = {
  /** Gösterilecek görselin adresi; null ise pencere kapalıdır. */
  uri: string | null;
  accessibilityLabel?: string;
  onClose: () => void;
};

/**
 * Tam ekran görsel penceresi: iki parmakla büyütülür, büyükken kaydırılır, çift dokunuşla yakınlaşır.
 * Kayıt detayındaki ve talepteki görseller bunu kullanır.
 */
export default function ImageViewerModal({ uri, accessibilityLabel, onClose }: Props) {
  return (
    <Modal visible={uri !== null} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
      <SafeAreaProvider>{uri ? <Viewer uri={uri} accessibilityLabel={accessibilityLabel} onClose={onClose} /> : null}</SafeAreaProvider>
    </Modal>
  );
}

function Viewer({ uri, accessibilityLabel, onClose }: { uri: string; accessibilityLabel?: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);

  return (
    <View style={styles.screen}>
      {failed ? (
        <Text style={styles.error}>Görsel gösterilemedi.</Text>
      ) : (
        <ZoomableImage
          uri={uri}
          accessibilityLabel={accessibilityLabel}
          onError={(message) => {
            console.error('Görsel gösterilemedi', message);
            setFailed(true);
          }}
        />
      )}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Kapat"
        style={({ pressed }) => [styles.close, { top: insets.top + 12 }, pressed && styles.pressed]}
      >
        <Text style={styles.closeText}>Kapat</Text>
      </Pressable>
      <Text style={[styles.hint, { bottom: insets.bottom + 16 }]} pointerEvents="none">
        İki parmakla büyüt, çift dokunarak yakınlaş
      </Text>
    </View>
  );
}

// Dokunma alanı en az 44 px.
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  error: { flex: 1, textAlign: 'center', textAlignVertical: 'center', color: '#fff', fontFamily: FONT.regular, fontSize: 15 },
  close: {
    position: 'absolute',
    right: 16,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  closeText: { fontFamily: FONT.bold, fontSize: 15, color: '#fff' },
  hint: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: FONT.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  pressed: { opacity: 0.7 },
});
