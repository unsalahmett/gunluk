import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CameraCapture, { type CapturedPhoto } from '../camera/CameraCapture';
import CameraPermissionNotice from '../camera/CameraPermissionNotice';
import { getCameraAccess } from '../camera/camera-access';
import CaptureReview from '../camera/CaptureReview';
import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Avatar from '../ui/Avatar';
import GlassSheet from '../ui/glass/GlassSheet';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { showToast } from '../ui/toast';
import AvatarCropModal, { type AvatarSource } from './AvatarCropModal';
import { prepareAvatarSource, removeAvatar } from './save-avatar';

type Props = {
  initials: string;
  /** Profil resminin imzalı adresi (varsa). */
  uri: string | null;
  /** Profil resminin Storage yolu (ortak.users.avatar_url); resim yoksa null. */
  path: string | null;
  userId: string;
  size: number;
  /** Pasif katılımcı resmini değiştiremez (PO kararı); avatar dokunulamaz olur. */
  readOnly?: boolean;
  /** Resim değişti ya da kaldırıldı; ekran profili yeniden okur. */
  onChanged: () => void;
};

type Step = 'none' | 'menu' | 'camera' | 'notice' | 'gallery-notice';

// Uzun Türkçe hata cümlesi avatarın yanındaki dar alana sığmaz; toast tam genişlikte ve biraz uzun kalır.
const TOAST_MS = 4500;
const PREPARE_FAILED = 'Fotoğraf hazırlanamadı. Başka bir fotoğraf dene.';

/**
 * Profil resmi (GNL-4.7-T2): dokununca "Kamera", "Galeri" ve resim varsa "Resmi kaldır" açılır (AC1). Seçilen ya da
 * çekilen fotoğraf yuvarlak çerçevede önizlenir (AC3), kaydedilince Profil'de görünür (AC4). İzin verilmezse
 * ayarlara yönlendiren bilgi çıkar (AC2); "Resmi kaldır" onay ister (AC7).
 */
export default function AvatarEditor({ initials, uri, path, userId, size, readOnly = false, onChanged }: Props) {
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>('none');
  const [pendingPhoto, setPendingPhoto] = useState<CapturedPhoto | null>(null);
  const [source, setSource] = useState<AvatarSource | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  function closeAll() {
    setStep('none');
    setPendingPhoto(null);
  }

  /** Ham fotoğrafı kırpma ekranı için hazırlar (JPG'ye çevirir, küçültür, konumu siler: 17 · GNL-1.7-T1). */
  async function openCrop(photoUri: string) {
    setBusy(true);
    try {
      setSource(await prepareAvatarSource(photoUri));
    } catch (e) {
      console.error('Profil resmi hazırlanamadı', e);
      showToast(PREPARE_FAILED, TOAST_MS);
    } finally {
      setBusy(false);
    }
  }

  async function chooseCamera() {
    if (busy) return;
    setBusy(true);
    try {
      // Her seçimde güncel izin okunur; ayarlardan dönen kullanıcı hemen devam edebilir.
      let access = getCameraAccess(await getPermission());
      if (access === 'requestable') access = getCameraAccess(await requestPermission());
      setStep(access === 'granted' ? 'camera' : 'notice');
    } catch (e) {
      console.error('Kamera izni okunamadı', e);
      setStep('none');
      showToast('Kamera açılamadı. Tekrar dene.', TOAST_MS);
    } finally {
      setBusy(false);
    }
  }

  async function chooseGallery() {
    if (busy) return;
    setStep('none');
    try {
      // iOS ve Android'in sistem seçicisi izin istemez; yine de izin reddi ya da seçici hatası bilgi olarak gösterilir.
      const permission = await ImagePicker.getMediaLibraryPermissionsAsync();
      if (permission.status === 'denied' && !permission.canAskAgain) {
        setStep('gallery-notice');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, exif: false });
      if (result.canceled || !result.assets[0]) return;
      await openCrop(result.assets[0].uri);
    } catch (e) {
      console.error('Galeri açılamadı', e);
      setStep('gallery-notice');
    }
  }

  async function remove() {
    if (!path) return;
    setBusy(true);
    try {
      await removeAvatar(userId, path);
      setConfirmRemove(false);
      showToast('Profil resmi kaldırıldı');
      onChanged();
    } catch (e) {
      console.error('Profil resmi kaldırılamadı', e);
      setConfirmRemove(false);
      showToast('Profil resmi kaldırılamadı. Bağlantını kontrol edip tekrar dene.', TOAST_MS);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <Pressable
        testID="avatar-button"
        disabled={readOnly || busy}
        onPress={() => setStep('menu')}
        accessibilityRole="button"
        accessibilityLabel="Profil resmini değiştir"
        accessibilityState={{ disabled: readOnly, busy }}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Avatar initials={initials} size={size} own uri={uri} />
        {readOnly ? null : (
          <View style={styles.badge} pointerEvents="none">
            <Icon name="camera" color={RENK.metin} size={14} />
          </View>
        )}
      </Pressable>

      <Modal visible={step === 'menu'} transparent animationType="fade" onRequestClose={closeAll} statusBarTranslucent>
        <Pressable style={styles.scrim} onPress={closeAll} accessibilityLabel="Kapat">
          <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.menuWrap}>
            <GlassView variant="clear" radius={28} style={styles.menu}>
              <MenuItem testID="avatar-camera" icon="camera" label="Kamera" onPress={() => void chooseCamera()} />
              <MenuItem testID="avatar-gallery" icon="image" label="Galeri" onPress={() => void chooseGallery()} />
              {path ? (
                <MenuItem
                  testID="avatar-remove"
                  icon="trash"
                  label="Resmi kaldır"
                  danger
                  onPress={() => {
                    setStep('none');
                    setConfirmRemove(true);
                  }}
                />
              ) : null}
            </GlassView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={step === 'camera' || step === 'notice' || step === 'gallery-notice'}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={pendingPhoto ? () => setPendingPhoto(null) : closeAll}
      >
        {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
        <SafeAreaProvider>
          {step === 'camera' ? (
            <View style={styles.fill}>
              <CameraCapture onCapture={setPendingPhoto} onClose={closeAll} paused={pendingPhoto !== null} />
              {pendingPhoto ? (
                <CaptureReview
                  photo={pendingPhoto}
                  onRetake={() => setPendingPhoto(null)}
                  onUse={() => {
                    const photo = pendingPhoto;
                    closeAll();
                    void openCrop(photo.uri);
                  }}
                />
              ) : null}
            </View>
          ) : step === 'notice' ? (
            <CameraPermissionNotice
              onDismiss={closeAll}
              body="Profil resmi çekmek için Günlük’ün kameraya erişmesine izin vermen gerekiyor. İzni telefonun ayarlarından açabilirsin. Dilersen galeriden de seçebilirsin."
              dismissLabel="Vazgeç"
            />
          ) : step === 'gallery-notice' ? (
            <CameraPermissionNotice
              onDismiss={closeAll}
              title="Fotoğraflara erişim gerekiyor"
              body="Galeriden resim seçmek için Günlük’ün fotoğraflarına erişmesine izin vermen gerekiyor. İzni telefonun ayarlarından açabilirsin. Dilersen kamerayla da çekebilirsin."
              dismissLabel="Vazgeç"
            />
          ) : null}
        </SafeAreaProvider>
      </Modal>

      {source ? (
        <AvatarCropModal
          source={source}
          userId={userId}
          oldPath={path}
          onCancel={() => setSource(null)}
          onSaved={() => {
            setSource(null);
            showToast('Profil resmi kaydedildi');
            onChanged();
          }}
        />
      ) : null}

      <GlassSheet
        visible={confirmRemove}
        title="Profil resmini kaldır"
        description="Resmin silinir, adının baş harfleri görünür."
        confirmLabel="Resmi kaldır"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </View>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
  testID,
  danger = false,
}: {
  icon: 'camera' | 'image' | 'trash';
  label: string;
  onPress: () => void;
  testID: string;
  danger?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <Icon name={icon} color={danger ? RENK.hata : RENK.metin} size={22} />
      <Text style={[styles.itemText, danger && { color: RENK.hata }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.7 },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: RENK.yuzey,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: RENK.borderStrong,
  },
  scrim: { flex: 1, backgroundColor: 'rgba(30,34,40,0.35)', justifyContent: 'flex-end', padding: 16 },
  menuWrap: { alignSelf: 'stretch' },
  menu: { padding: 8 },
  item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  itemText: { fontFamily: FONT.semibold, fontSize: 17, color: RENK.metin },
});
