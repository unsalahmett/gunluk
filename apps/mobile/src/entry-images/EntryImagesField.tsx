import { StyleSheet, View } from 'react-native';

import AddImageButton from '../camera/AddImageButton';
import { useImageLimits } from '../camera/use-image-limits';
import { RENK } from '../giris/tema';
import EntryImageStrip from './EntryImageStrip';
import type { useEntryImageUploads } from './use-entry-image-uploads';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';

type Props = {
  /** Formun `useEntryImageUploads` sonucu; "Kaydet" de aynı durumu okur. */
  uploads: ReturnType<typeof useEntryImageUploads>;
};

/**
 * Kayıt formunun görsel bölümü (GNL-1.5-T4). Görsel isteğe bağlıdır: hiç eklenmeden de kayıt kaydedilir.
 * Sayı ve biçim kontrolü "Görsel ekle"de, boyut kontrolü yüklenecek dosyada (GNL-1.5-T3); yükleme,
 * ilerleme ve "Kaldır" şeritte (GNL-1.6-T1). Kaldırılan görselin yeri boşalır: sayı düşer, yeni görsel
 * eklenebilir.
 */
export default function EntryImagesField({ uploads }: Props) {
  const { limits, failed, reload } = useImageLimits();

  return (
    <View style={styles.section}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Görseller · isteğe bağlı</Text>
        <Text style={styles.count}>
          {uploads.images.length}
          {limits ? ` / ${limits.maxImages}` : ''}
        </Text>
      </View>
      <View style={styles.tiles}>
        <EntryImageStrip images={uploads.images} onRetry={uploads.retry} onRemove={uploads.remove} />
        <AddImageButton
          imageCount={uploads.images.length}
          limits={limits}
          errorStyle={styles.fullRow}
          onImageCaptured={(photo) => {
            // Düğme sınırlar okunmadan pasiftir; buraya limits dolu gelir.
            if (limits) uploads.add(photo.uri, limits);
          }}
        />
      </View>
      {uploads.notice ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {uploads.notice}
        </Text>
      ) : null}
      {failed ? (
        <Text style={styles.helper} onPress={() => void reload()} accessibilityRole="button">
          Görsel ayarları okunamadı. Tekrar dene
        </Text>
      ) : null}
      {uploads.pending ? (
        <Text style={styles.helper} accessibilityLiveRegion="polite">
          {uploads.images.some((image) => image.status === 'removing')
            ? 'Görsel kaldırılıyor; bitince kaydedebilirsin.'
            : 'Görseller yükleniyor; bitince kaydedebilirsin.'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: FONT.bold,
    color: RENK.metin,
  },
  count: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil, fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  fullRow: { width: '100%' },
  error: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.hata },
  helper: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONT.medium,
    color: RENK.ikincil,
  },
});
