import { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import { formatFileSize, isImageMimeType } from './attachment-format';
import { createAttachmentUrl, type RequestAttachment } from './request-attachments-query';
import Text from '../../ui/AppText';
import ImageViewerModal from '../../ui/ImageViewerModal';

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

      <ImageViewerModal
        uri={openImage ? (imageUrls.get(openImage.storagePath) ?? null) : null}
        accessibilityLabel={openImage?.fileName}
        onClose={() => setOpenImage(null)}
      />
    </View>
  );
}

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
  pressed: { opacity: 0.7 },
});
