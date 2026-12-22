import { useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { Image, Keyboard, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCameraAccess } from '../../camera/camera-access';
import CameraCapture, { type CapturedPhoto } from '../../camera/CameraCapture';
import CaptureReview from '../../camera/CaptureReview';
import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Icon from '../../ui/Icon';
import { formatFileSize, isImageMimeType } from './attachment-format';
import { checkAttachmentCount } from './attachment-limits';
import type { PickedAttachment } from './attachment-types';
import { deviceProcessDeps } from './device-process-deps';
import { attachmentFromCameraPhoto, pickFromFiles, pickFromGallery } from './pick-attachments';
import { processPicked } from './process-picked';
import { useAttachmentLimits } from './use-attachment-limits';
import Text from '../../ui/AppText';

type Props = {
  value: PickedAttachment[];
  onChange: (next: PickedAttachment[]) => void;
  /**
   * Talepte zaten duran ek sayısı (19 · GNL-2.4-T2, düzenleme). Sınır mevcut ve yeni eklerin toplamına uygulanır.
   * Yeni talepte 0.
   */
  existingCount?: number;
  /** Mesaj yazma satırında: kaynak düğmeleri (Kamera, Galeri, Dosyalar) hep görünür, "Ekler" başlığı ve kare yok. */
  inline?: boolean;
};

/**
 * Talep formundaki "Ek ekle" alanı (GNL-2.2-T2) ve eklenenlerin listesi (GNL-2.2-T3).
 * Seçilen her dosya forma girmeden önce işlenir ve denetlenir: görseller küçültülüp JPG'ye çevrilir ve
 * konum verisi silinir; biçimi, boyutu ya da sayısı sınırı aşan dosya hata mesajıyla reddedilir.
 * Sınırlar gunluk.settings'ten okunur; okunamazsa ek eklenmez (varsayılan değer yok).
 */
export default function AttachmentPicker({ value, onChange, existingCount = 0, inline = false }: Props) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const totalCount = existingCount + value.length;
  const { limits, loading: limitsLoading, failed: limitsFailed, reload } = useAttachmentLimits();
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<CapturedPhoto | null>(null);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  /** Seçici açılmadan önce: sınırlar okunmuş ve yer var mı? Yoksa nedenini gösterir. */
  function canAddMore(): boolean {
    if (!limits) {
      setProblems(['Ek sınırları okunamadı. Tekrar dene.']);
      return false;
    }
    const count = checkAttachmentCount(totalCount, limits);
    if (!count.ok) {
      setProblems([count.message]);
      return false;
    }
    return true;
  }

  async function add(picked: PickedAttachment[]) {
    if (picked.length === 0 || !limits) return;
    const result = await processPicked(picked, totalCount, limits, deviceProcessDeps);
    if (result.accepted.length > 0) onChange([...value, ...result.accepted]);
    setProblems(result.rejected.map((item) => `${item.name}: ${item.message}`));
  }

  async function openCamera() {
    if (busy || !canAddMore()) return;
    setBusy(true);
    setProblems([]);
    setCameraBlocked(false);
    try {
      // Her basışta güncel izin okunur; ayarlardan dönen kullanıcı hemen devam edebilir.
      let access = getCameraAccess(await getPermission());
      if (access === 'requestable') {
        access = getCameraAccess(await requestPermission());
      }
      if (access === 'granted') {
        setCameraOpen(true);
      } else {
        setCameraBlocked(true);
      }
    } catch (e) {
      console.error('Kamera izni okunamadı', e);
      setProblems(['Kamera açılamadı. Tekrar dene.']);
    } finally {
      setBusy(false);
    }
  }

  async function pick(picker: () => Promise<PickedAttachment[]>, failure: string) {
    if (busy || !canAddMore()) return;
    setBusy(true);
    setProblems([]);
    try {
      await add(await picker());
    } catch (e) {
      console.error('Ek seçilemedi', e);
      setProblems([failure]);
    } finally {
      setBusy(false);
    }
  }

  function closeCamera() {
    setPendingPhoto(null);
    setCameraOpen(false);
  }

  async function useCapturedPhoto() {
    if (!pendingPhoto) return;
    const photo = pendingPhoto;
    closeCamera();
    setBusy(true);
    try {
      await add([attachmentFromCameraPhoto(photo)]);
    } catch (e) {
      console.error('Fotoğraf eklenemedi', e);
      setProblems(['Fotoğraf eklenemedi. Tekrar dene.']);
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string) {
    setProblems([]);
    onChange(value.filter((attachment) => attachment.id !== id));
  }

  async function openSettings() {
    try {
      await Linking.openSettings();
    } catch (e) {
      console.error('Ayarlar açılamadı', e);
      setProblems([
        'Ayarlar açılamadı. Telefonun ayarlarından Günlük için kamera iznini açabilirsin.',
      ]);
    }
  }

  const off = busy || limitsLoading;

  const showSources = inline || sourcesOpen;

  return (
    <View style={inline ? styles.inlineContainer : styles.container}>
      {inline ? null : (
        <>
          <View style={styles.headRow}>
            <Text style={styles.heading}>Ekler</Text>
            {limits ? (
              <Text style={styles.count}>{`${totalCount} / ${limits.maxAttachments}`}</Text>
            ) : null}
          </View>
          <Pressable
            testID="attachment-add"
            onPress={() => {
              // Revize (Şükran, 23 Aralık): metin yazarken "Ek ekle"ye basınca klavye açık kalıp seçenekleri örtüyordu.
              Keyboard.dismiss();
              setSourcesOpen((open) => !open);
            }}
            accessibilityRole="button"
            accessibilityLabel="Ek ekle"
            accessibilityState={{ expanded: sourcesOpen }}
            style={({ pressed }) => [styles.addTile, pressed && styles.pressed]}
          >
            <Icon name="paperclip" color={RENK.metin} size={22} />
            <Text style={styles.addText}>Ek ekle</Text>
          </Pressable>
        </>
      )}
      {showSources ? (
        <View style={styles.row}>
          <SourceButton label="Kamera" onPress={openCamera} disabled={off} />
          <SourceButton
            label="Galeri"
            onPress={() => pick(pickFromGallery, 'Galeri açılamadı. Tekrar dene.')}
            disabled={off}
          />
          <SourceButton
            label="Dosyalar"
            onPress={() => pick(pickFromFiles, 'Dosyalar açılamadı. Tekrar dene.')}
            disabled={off}
          />
        </View>
      ) : null}
      {busy ?<Text style={styles.hint}>Dosya hazırlanıyor…</Text> : null}

      {limitsFailed ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>
            Ek sınırları okunamadı, bu yüzden şimdilik ek eklenemiyor.
          </Text>
          <Pressable
            onPress={reload}
            accessibilityRole="button"
            accessibilityLabel="Tekrar dene"
            style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}
          >
            <Text style={styles.noticeButtonText}>Tekrar dene</Text>
          </Pressable>
        </View>
      ) : null}

      {cameraBlocked ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>
            Kamera izni verilmedi. Telefonun ayarlarından açabilirsin. Galeri ve Dosyalar ile ek
            eklemeye devam edebilirsin.
          </Text>
          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            accessibilityLabel="Ayarları aç"
            style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}
          >
            <Text style={styles.noticeButtonText}>Ayarları aç</Text>
          </Pressable>
        </View>
      ) : null}

      {problems.map((problem) => (
        <Text key={problem} accessibilityRole="alert" style={styles.error}>
          {problem}
        </Text>
      ))}

      {value.map((attachment) => (
        <View key={attachment.id} style={styles.item}>
          {attachment.mimeType !== null && isImageMimeType(attachment.mimeType) ? (
            <Image
              source={{ uri: attachment.uri }}
              style={styles.preview}
              resizeMode="cover"
              accessibilityLabel={`${attachment.name} önizlemesi`}
            />
          ) : (
            <View style={[styles.preview, styles.fileIcon]}>
              <Text style={styles.fileIconText}>
                {attachment.mimeType === 'application/pdf' ? 'PDF' : 'Dosya'}
              </Text>
            </View>
          )}
          <View style={styles.itemText}>
            <Text style={styles.itemName} numberOfLines={1}>
              {attachment.name}
            </Text>
            {attachment.size !== null ? (
              <Text style={styles.itemSize}>{formatFileSize(attachment.size)}</Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => remove(attachment.id)}
            accessibilityRole="button"
            accessibilityLabel={`${attachment.name} ekini kaldır`}
            style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
          >
            <Text style={styles.removeText}>Kaldır</Text>
          </Pressable>
        </View>
      ))}

      <Modal
        visible={cameraOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={pendingPhoto ? () => setPendingPhoto(null) : closeCamera}
      >
        {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
        <SafeAreaProvider>
          <View style={styles.fill}>
            {/* Kamera önizlemenin altında bağlı kalır; "Yeniden çek" canlı kameraya anında döner. */}
            <CameraCapture
              onCapture={setPendingPhoto}
              onClose={closeCamera}
              paused={pendingPhoto !== null}
            />
            {pendingPhoto ? (
              <CaptureReview
                photo={pendingPhoto}
                onUse={useCapturedPhoto}
                onRetake={() => setPendingPhoto(null)}
              />
            ) : null}
          </View>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

function SourceButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.source, disabled && styles.dim, pressed && styles.pressed]}
    >
      <Text style={styles.sourceText}>{label}</Text>
    </Pressable>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;
const PREVIEW_SIZE = 48;

const styles = StyleSheet.create({
  container: { gap: 10 },
  // Mesaj yazma satırında seçici cam kutuda, kaynaklar hep görünür.
  inlineContainer: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.75)' },
  fill: { flex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  count: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  addTile: {
    width: 74,
    height: 74,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: RENK.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addText: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, color: RENK.metin },
  hint: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  row: { flexDirection: 'row', gap: 8 },
  source: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  sourceText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.metin },
  notice: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: RENK.yumusak,
  },
  noticeText: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.metin },
  noticeButton: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.vurgu,
  },
  noticeButtonText: { fontFamily: FONT.bold, fontSize: 14, color: RENK.metin },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    fontFamily: FONT.semibold,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  preview: { width: PREVIEW_SIZE, height: PREVIEW_SIZE, borderRadius: 10 },
  fileIcon: { alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.yumusak },
  fileIconText: { fontFamily: FONT.bold, fontSize: 12, color: RENK.metin },
  itemText: { flex: 1, gap: 2 },
  itemName: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.metin },
  itemSize: { fontFamily: FONT.regular, fontSize: 12, color: RENK.ikincil },
  remove: {
    minHeight: MIN_TOUCH_SIZE,
    minWidth: MIN_TOUCH_SIZE,
    paddingHorizontal: 12,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
  dim: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
