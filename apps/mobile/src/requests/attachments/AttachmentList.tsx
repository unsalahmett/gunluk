import { useState } from 'react';
import { Image, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import { formatFileSize, isImageMimeType } from './attachment-format';
import { createAttachmentUrl, type RequestAttachment } from './request-attachments-query';
import Text from '../../ui/AppText';

type Props = {
  attachments: RequestAttachment[];
  // Görsel eklerin önceden alınmış imzalı adresleri (storagePath → adres); adresi olmayan görsel
  // "Görsel yüklenemedi" gösterir.
  imageUrls: Map<string, string>;
};

/**
 * Ek listesinin görünümü (GNL-2.2-T4): görsel ek önizlemeyle görünür ve dokununca tam ekran açılır;
 * diğer dosyalar telefonun kendi görüntüleyicisinde açılır. Veriyi çağıran okur; talebin ekleri
 * (RequestAttachments) ve mesaj ekleri (GNL-2.10-T3) aynı görünümü kullanır. Liste boşsa hiçbir şey çizmez.
 */
export default function AttachmentList({ attachments, imageUrls }: Props) {
  const [openImage, setOpenImage] = useState<RequestAttachment | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  async function openFile(attachment: RequestAttachment) {
    setOpenError(null);
    try {
      // Adres her açışta yeniden alınır; kısa ömürlü olduğu için saklanmaz.
      const url = await createAttachmentUrl(attachment.storagePath);
      await Linking.openURL(url);
    } catch (error) {
      console.error('Ek açılamadı', error);
      setOpenError('Dosya açılamadı. Tekrar dene.');
    }
  }

  if (attachments.length === 0) return null;

  const images = attachments.filter((attachment) => isImageMimeType(attachment.mimeType));
  const files = attachments.filter((attachment) => !isImageMimeType(attachment.mimeType));

  return (
    <View style={styles.container}>
      {images.length > 0 ? (
        <View style={styles.grid}>
          {images.map((attachment) => {
            const url = imageUrls.get(attachment.storagePath);
            return (
              <Pressable
                key={attachment.id}
                onPress={() => setOpenImage(attachment)}
                disabled={!url}
                accessibilityRole="imagebutton"
                accessibilityLabel={`${attachment.fileName} görselini tam ekran aç`}
                style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
              >
                {url ? (
                  <Image source={{ uri: url }} style={styles.thumbImage} resizeMode="cover" />
                ) : (
                  <Text style={styles.thumbMissing}>Görsel yüklenemedi</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {files.map((attachment) => (
        <Pressable
          key={attachment.id}
          onPress={() => openFile(attachment)}
          accessibilityRole="button"
          accessibilityLabel={`${attachment.fileName} dosyasını aç`}
          style={({ pressed }) => [styles.file, pressed && styles.pressed]}
        >
          <Text style={styles.fileName} numberOfLines={1}>
            {attachment.fileName}
          </Text>
          <Text style={styles.fileSize}>{formatFileSize(attachment.sizeBytes)}</Text>
        </Pressable>
      ))}

      {openError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {openError}
        </Text>
      ) : null}

      <Modal
        visible={openImage !== null}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setOpenImage(null)}
      >
        {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
        <SafeAreaProvider>
          {openImage ? (
            <FullScreenImage
              attachment={openImage}
              url={imageUrls.get(openImage.storagePath) ?? null}
              onClose={() => setOpenImage(null)}
            />
          ) : null}
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

function FullScreenImage({
  attachment,
  url,
  onClose,
}: {
  attachment: RequestAttachment;
  url: string | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [loadFailed, setLoadFailed] = useState(false);

  return (
    <View style={styles.fullScreen}>
      {url && !loadFailed ? (
        <Image
          source={{ uri: url }}
          style={styles.fullImage}
          resizeMode="contain"
          accessibilityLabel={attachment.fileName}
          onError={(event) => {
            console.error('Ek görseli gösterilemedi', event.nativeEvent.error);
            setLoadFailed(true);
          }}
        />
      ) : (
        <Text style={styles.fullError}>Görsel gösterilemedi.</Text>
      )}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Kapat"
        style={({ pressed }) => [
          styles.close,
          { top: insets.top + 12 },
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.closeText}>Kapat</Text>
      </Pressable>
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;
const THUMB_SIZE = 56;

const styles = StyleSheet.create({
  container: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: RENK.bgMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%' },
  thumbMissing: { fontFamily: FONT.regular, fontSize: 12, color: RENK.ikincil, textAlign: 'center', padding: 6 },
  file: {
    minHeight: THUMB_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: RENK.cizgi,
    backgroundColor: RENK.yuzey,
  },
  fileName: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, lineHeight: 22, color: RENK.metin },
  fileSize: { fontFamily: FONT.regular, fontSize: 13, color: RENK.ikincil },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  fullScreen: { flex: 1, backgroundColor: '#000' },
  fullImage: { flex: 1 },
  fullError: { flex: 1, textAlign: 'center', textAlignVertical: 'center', color: '#fff' },
  close: {
    position: 'absolute',
    right: 16,
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: 16,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  closeText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  pressed: { opacity: 0.7 },
});
