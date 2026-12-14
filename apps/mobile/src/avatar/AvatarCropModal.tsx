import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import StackScene from '../ui/StackScene';
import { formatProgress } from '../entry-images/entry-image-state';
import { createAvatarCropper } from './avatar-cropper';
import { cropAvatar, saveAvatar } from './save-avatar';

export type AvatarSource = { uri: string; width: number; height: number };

type Props = {
  source: AvatarSource;
  userId: string;
  /** Şu anki resmin Storage yolu; yenisi kaydedilince silinir. */
  oldPath: string | null;
  onCancel: () => void;
  /** Yeni resim yüklendi ve profile bağlandı. */
  onSaved: (path: string) => void;
};

const FAILED = 'Profil resmi kaydedilemedi. Bağlantını kontrol edip tekrar dene. Eski resmin yerinde duruyor.';

/**
 * Seçilen ya da çekilen fotoğrafın yuvarlak çerçevede önizlemesi (AC3): kişi resmi kaydırıp iki parmakla
 * yakınlaştırarak çerçeveye oturtur. "Kaydet" kırpar, yükler (ilerleme gösterilir) ve profile bağlar; hata olursa
 * eski resim yerinde kalır ve mesaj görünür (AC6).
 */
export default function AvatarCropModal({ source, userId, oldPath, onCancel, onSaved }: Props) {
  const { width } = useWindowDimensions();
  const frame = Math.min(width - 64, 320);
  const [cropper] = useState(() => createAvatarCropper(frame, source.width, source.height));
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  // Ekran kapanırken süren yükleme iptal edilir.
  useEffect(() => () => controllerRef.current?.abort(), []);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    setProgress(0);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const fileUri = await cropAvatar(source.uri, cropper.getCropRect());
      const path = await saveAvatar({ fileUri, userId, oldPath, onProgress: setProgress, signal: controller.signal });
      onSaved(path);
    } catch (e) {
      console.error('Profil resmi kaydedilemedi', e);
      setError(FAILED);
      setSaving(false);
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={saving ? undefined : onCancel}>
      <SafeAreaProvider>
        <StackScene>
          <View style={styles.screen}>
            <Text style={styles.title} accessibilityRole="header">
              Profil resmini ayarla
            </Text>
            <Text style={styles.hint}>Resmi kaydır, iki parmakla yakınlaştır.</Text>
            <View
              testID="avatar-crop-frame"
              style={[styles.frame, { width: frame, height: frame, borderRadius: frame / 2 }]}
              accessibilityLabel="Profil resmi önizlemesi"
              {...cropper.panHandlers}
            >
              <Animated.Image
                source={{ uri: source.uri }}
                resizeMode="cover"
                style={{
                  position: 'absolute',
                  width: cropper.baseWidth,
                  height: cropper.baseHeight,
                  left: (frame - cropper.baseWidth) / 2,
                  top: (frame - cropper.baseHeight) / 2,
                  transform: [{ translateX: cropper.translateX }, { translateY: cropper.translateY }, { scale: cropper.scale }],
                }}
              />
            </View>
            {saving ? (
              <View style={styles.status} accessibilityLiveRegion="polite">
                <ActivityIndicator color={RENK.metin} />
                <Text style={styles.statusText}>Yükleniyor {formatProgress(progress)}</Text>
              </View>
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" testID="avatar-save-error" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <GlassButton
                variant="clear"
                label="Vazgeç"
                accessibilityLabel="Vazgeç"
                disabled={saving}
                onPress={onCancel}
                style={styles.action}
              />
              <GlassButton
                testID="avatar-save"
                label="Kaydet"
                accessibilityLabel="Kaydet"
                busy={saving}
                onPress={() => void save()}
                style={styles.action}
              />
            </View>
          </View>
        </StackScene>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  title: { fontFamily: FONT.bold, fontSize: 22, lineHeight: 28, color: RENK.metin },
  hint: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 20, color: RENK.ikincil, textAlign: 'center' },
  frame: { overflow: 'hidden', backgroundColor: RENK.yuzey, borderWidth: 3, borderColor: RENK.yuzey },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusText: { fontFamily: FONT.medium, fontSize: 15, color: RENK.metin },
  error: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.hata, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  action: { flex: 1 },
});
