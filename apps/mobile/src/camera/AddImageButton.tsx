import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { getCameraAccess } from './camera-access';
import CameraCapture, { type CapturedPhoto } from './CameraCapture';
import CameraPermissionNotice from './CameraPermissionNotice';
import CaptureReview from './CaptureReview';
import { checkImageCount, checkImageFormat, type ImageLimits } from './image-limits';
import { readPhotoFile } from './photo-file';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';
import Icon from '../ui/Icon';

type Props = {
  onImageCaptured: (photo: CapturedPhoto) => void;
  /** Kayıtta şu an kaç görsel var; sınıra ulaşıldıysa kamera açılmaz. */
  imageCount: number;
  /** `useImageLimits()` sonucu. null iken (yükleniyor ya da okunamadı) düğme pasiftir. */
  limits: ImageLimits | null;
  disabled?: boolean;
  /** Hata metninin yerleşimi (kapsayıcı satırda tam genişlik için). */
  errorStyle?: StyleProp<TextStyle>;
};

type ModalContent = 'none' | 'camera' | 'notice';

/**
 * Kayıt formundaki görsel ekleme kutuları: "Ekle" kamerayı, "Galeri" telefondaki fotoğraf galerisini açar.
 * Sınıra ulaşıldıysa kamera açılmaz; biçimi uymayan çekim eklenmez (GNL-1.5-T3). Boyut, yüklenecek
 * dosyada (prepareImage sonrası) denetlenir.
 */
export default function AddImageButton({
  onImageCaptured,
  imageCount,
  limits,
  disabled = false,
  errorStyle,
}: Props) {
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [view, setView] = useState<ModalContent>('none');
  const [pendingPhoto, setPendingPhoto] = useState<CapturedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPress() {
    if (busy || !limits) return;
    setError(null);
    const countCheck = checkImageCount(imageCount, limits);
    if (!countCheck.ok) {
      setError(countCheck.message);
      return;
    }
    setBusy(true);
    try {
      // Her basışta güncel izin okunur; ayarlardan dönen kullanıcı hemen devam edebilir.
      let access = getCameraAccess(await getPermission());
      if (access === 'requestable') {
        access = getCameraAccess(await requestPermission());
      }
      setView(access === 'granted' ? 'camera' : 'notice');
    } catch (e) {
      console.error('Kamera izni okunamadı', e);
      setError('Kamera açılamadı. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  // Galeriden seçim: kullanıcı fotoğrafı bilerek seçtiği için önizleme adımı yoktur; sınır ve biçim denetimi kameradakiyle aynı.
  async function onGallery() {
    if (busy || !limits) return;
    setError(null);
    const countCheck = checkImageCount(imageCount, limits);
    if (!countCheck.ok) {
      setError(countCheck.message);
      return;
    }
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, exif: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const format = asset.mimeType?.split('/')[1];
      const photo: CapturedPhoto = { uri: asset.uri, width: asset.width, height: asset.height, format };
      const formatCheck = checkImageFormat(readPhotoFile(photo.uri, photo.format).mimeType, limits);
      if (!formatCheck.ok) {
        setError(formatCheck.message);
        return;
      }
      onImageCaptured(photo);
    } catch (e) {
      console.error('Galeri açılamadı', e);
      setError('Galeri açılamadı. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setPendingPhoto(null);
    setView('none');
  }

  // Çekilen fotoğraf forma gitmez: önce biçim denetlenir, sonra önizlemede onaylanır.
  // Boyut burada denetlenmez: ham fotoğraf sınırı aşabilir, küçültülmüş hali sığar.
  function handleCapture(photo: CapturedPhoto) {
    if (!limits) return;
    const formatCheck = checkImageFormat(readPhotoFile(photo.uri, photo.format).mimeType, limits);
    if (!formatCheck.ok) {
      close();
      setError(formatCheck.message);
      return;
    }
    setPendingPhoto(photo);
  }

  function retake() {
    setPendingPhoto(null);
  }

  function acceptPhoto() {
    if (!pendingPhoto) return;
    const photo = pendingPhoto;
    setPendingPhoto(null);
    setView('none');
    onImageCaptured(photo);
  }

  const off = disabled || busy || !limits;

  return (
    <>
      <Pressable
        onPress={onPress}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel="Görsel ekle"
        accessibilityState={{ disabled: off, busy }}
        style={({ pressed }) => [off && styles.dim, pressed && styles.pressed]}
      >
        <View style={styles.button}>
          <Icon name="camera" color={RENK.metin} size={20} />
          <Text style={styles.text}>Ekle</Text>
        </View>
      </Pressable>
      <Pressable
        testID="add-image-gallery"
        onPress={() => void onGallery()}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel="Galeriden görsel ekle"
        accessibilityState={{ disabled: off, busy }}
        style={({ pressed }) => [off && styles.dim, pressed && styles.pressed]}
      >
        <View style={styles.galleryButton}>
          <Icon name="image" color={RENK.metin} size={20} />
          <Text style={styles.text}>Galeri</Text>
        </View>
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, errorStyle]}>
          {error}
        </Text>
      ) : null}
      <Modal
        visible={view !== 'none'}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={pendingPhoto ? retake : close}
      >
        {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
        <SafeAreaProvider>
          {view === 'camera' ? (
            // Kamera önizlemenin altında bağlı kalır; "Yeniden çek" canlı kameraya anında döner.
            <View style={styles.fill}>
              <CameraCapture
                onCapture={handleCapture}
                onClose={close}
                paused={pendingPhoto !== null}
              />
              {pendingPhoto ? (
                <CaptureReview photo={pendingPhoto} onUse={acceptPhoto} onRetake={retake} />
              ) : null}
            </View>
          ) : view === 'notice' ? (
            <CameraPermissionNotice onDismiss={close} />
          ) : null}
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Tasarım: 74 dp kare, kesik çizgili çerçeve, üstte ikon altta "Ekle".
  button: {
    width: 74,
    height: 74,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: RENK.borderStrong,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryButton: {
    width: 74,
    height: 74,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: RENK.borderStrong,
    backgroundColor: RENK.yuzey,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.metin },
  error: { marginTop: 0, fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
  dim: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
