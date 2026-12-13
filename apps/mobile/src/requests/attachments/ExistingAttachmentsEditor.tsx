import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import { formatFileSize, isImageMimeType } from './attachment-format';
import type { RequestAttachment } from './request-attachments-query';
import Text from '../../ui/AppText';

type Props = {
  /** Talepte kalan mevcut ekler. */
  attachments: RequestAttachment[];
  onRemove: (id: string) => void;
  disabled?: boolean;
};

// 19 · GNL-2.4-T2 (AC1) · Düzenlemede talebin mevcut ekleri. "Kaldır" eki yalnız formdan çıkarır; talepten
// çıkması "Kaydet" ile olur (vazgeçilirse ek kalır). Satır görünümü ek seçicideki (AttachmentPicker) listeyle aynı.
// Önizleme yerine tür etiketi gösterilir: mevcut ekin dosyası imzalı bağlantı ister, düzenlemede gerek yok.
export default function ExistingAttachmentsEditor({ attachments, onRemove, disabled = false }: Props) {
  if (attachments.length === 0) return null;

  return (
    <View style={styles.list}>
      {attachments.map((attachment) => (
        <View key={attachment.id} style={styles.item}>
          <View style={[styles.preview, styles.fileIcon]}>
            <Text style={styles.fileIconText}>
              {isImageMimeType(attachment.mimeType)
                ? 'Görsel'
                : attachment.mimeType === 'application/pdf'
                  ? 'PDF'
                  : 'Dosya'}
            </Text>
          </View>
          <View style={styles.itemText}>
            <Text style={styles.itemName} numberOfLines={1}>
              {attachment.fileName}
            </Text>
            <Text style={styles.itemSize}>{formatFileSize(attachment.sizeBytes)}</Text>
          </View>
          <Pressable
            onPress={() => onRemove(attachment.id)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${attachment.fileName} ekini kaldır`}
            accessibilityState={{ disabled }}
            style={({ pressed }) => [styles.remove, pressed && styles.pressed, disabled && styles.dim]}
          >
            <Text style={styles.removeText}>Kaldır</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

// Ek seçicideki ölçüler (dokunma alanı 48, önizleme 48).
const MIN_TOUCH_SIZE = 48;
const PREVIEW_SIZE = 48;

const styles = StyleSheet.create({
  list: { gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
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
