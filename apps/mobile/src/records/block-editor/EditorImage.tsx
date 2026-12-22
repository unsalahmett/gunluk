import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { EntryImageStatus } from '../../entry-images/entry-image-state';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import { FilteredImage, type ImageFilter } from './image-filters';

import { RENK } from '../../giris/tema';
import Icon from '../../ui/Icon';

/** Görselin gösterilen oranı bu aralıkta tutulur: çok uzun dikey 4:5'e, çok geniş yatay 1.91:1'e kırpılır (ortadan). */
const MIN_RATIO = 0.8;
const MAX_RATIO = 1.91;

export function displayRatio(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, width / height));
}

type Props = {
  uri: string;
  width: number;
  height: number;
  position: number;
  onRemove: () => void;
  /** Düzenlemede yükleme durumu: hazırlanırken/yüklenirken soluk ve yüzdeli, yüklenemediyse "Tekrar dene". */
  status?: EntryImageStatus;
  progress?: number;
  onRetry?: () => void;
  filter?: ImageFilter;
  /** Kırp, döndür, filtre: görsel düzenleyiciyi açar. */
  onEdit?: () => void;
};

/**
 * Editördeki görsel bloğu: her zaman tam genişlik, yükseklik görselin kendi oranından (sınırlar içinde); taşan kısım
 * ortadan kırpılır. Sağ üstteki düğme görseli kayıttan çıkarır.
 */
export default function EditorImage({ uri, width, height, position, onRemove, status, progress = 0, onRetry, filter, onEdit }: Props) {
  const busy = status === 'preparing' || status === 'uploading' || status === 'removing';
  const failed = status === 'failed' || status === 'removeFailed';
  return (
    <View style={[styles.frame, { aspectRatio: displayRatio(width, height) }]}>
      <FilteredImage uri={uri} filter={filter} style={styles.image} accessibilityLabel={`Görsel ${position}`} />
      {onEdit && !busy && !failed ? (
        <Pressable
          onPress={onEdit}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Görsel ${position}'i düzenle`}
          style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
        >
          <Icon name="pencil" color="#FFFFFF" size={13} />
          <Text style={styles.editText}>Düzenle</Text>
        </Pressable>
      ) : null}
      {busy ? (
        <View style={styles.overlay} accessibilityLabel={`Görsel ${position} yükleniyor`}>
          <ActivityIndicator color="#FFFFFF" />
          {status === 'uploading' ? <Text style={styles.overlayText}>%{Math.round(progress * 100)}</Text> : null}
        </View>
      ) : null}
      {failed ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={status === 'removeFailed' ? `Görsel ${position} kaldırılamadı, tekrar dene` : `Görsel ${position} yüklenemedi, tekrar dene`}
          style={styles.overlay}
        >
          <Text style={styles.overlayText}>{status === 'removeFailed' ? 'Kaldırılamadı' : 'Yüklenemedi'}</Text>
          <Text style={styles.retryText}>Tekrar dene</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Görsel ${position}'i kaldır`}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
      >
        <Icon name="close" color="#FFFFFF" size={13} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: RENK.bgMuted },
  image: { width: '100%', height: '100%' },
  remove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(30, 34, 40, 0.45)',
  },
  pressed: { opacity: 0.6 },
  edit: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(30, 34, 40, 0.45)',
  },
  editText: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 34, 40, 0.38)',
  },
  overlayText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18, color: '#FFFFFF' },
  retryText: {
    fontFamily: FONT.bold,
    fontSize: 14,
    lineHeight: 18,
    color: RENK.metin,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    overflow: 'hidden',
  },
});
