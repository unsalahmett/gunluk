// Onay penceresi (docs/tasarim/design-rules.md §7): alttan açılan cam pencere; başlık, tek cümle açıklama,
// kırmızı (ya da `confirmTone="primary"` ile turuncu) onay düğmesi ve beyaz "Vazgeç". Perdeye dokunmak kapatır.
import type { ReactNode } from 'react';
import { Animated, Modal, Pressable, StyleSheet } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../AppText';
import { useSheetRise } from './use-sheet-rise';
import GlassView from './GlassView';

type GlassSheetProps = {
  visible: boolean;
  title: string;
  description?: string;
  /** Kırmızı onay düğmesinin yazısı (örn. "Çıkış yap", "Kaydı sil"). */
  confirmLabel: string;
  /** `danger`: kırmızı (silme, çıkış gibi geri alınamaz eylemler). `primary`: turuncu ana eylem (örn. izin isteme). */
  confirmTone?: 'danger' | 'primary';
  /** null: yalnız onay düğmesi (örn. bilgi penceresinde "Tamam"); perdeye dokunmak yine kapatır. */
  cancelLabel?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** Başlığın altına ek içerik (örn. hata kutusu). */
  children?: ReactNode;
};

export default function GlassSheet({
  visible,
  title,
  description,
  confirmLabel,
  confirmTone = 'danger',
  cancelLabel = 'Vazgeç',
  onConfirm,
  onCancel,
  busy = false,
  children,
}: GlassSheetProps) {
  const riseStyle = useSheetRise(visible);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onCancel} accessibilityLabel="Kapat">
        {/* İçerideki dokunuşlar perdeye geçip pencereyi kapatmasın. */}
        <Animated.View style={riseStyle}>
        <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.sheetWrap}>
          <GlassView variant="clear" radius={28} style={styles.sheet}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {description ? <Text style={styles.description}>{description}</Text> : null}
            {children}
            <Pressable
              testID="sheet-confirm"
              onPress={onConfirm}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
              style={({ pressed }) => [styles.confirm, confirmTone === 'primary' && styles.confirmPrimary, (pressed || busy) && styles.pressed]}
            >
              <Text style={[styles.confirmText, confirmTone === 'primary' && styles.confirmTextPrimary]}>{confirmLabel}</Text>
            </Pressable>
            {cancelLabel !== null ? (
              <Pressable
                testID="sheet-cancel"
                onPress={onCancel}
                accessibilityRole="button"
                style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            ) : null}
          </GlassView>
        </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  sheetWrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 20, gap: 12, backgroundColor: 'rgba(255,255,255,0.7)' },
  title: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin },
  description: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  confirm: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.hata },
  confirmText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  confirmPrimary: { backgroundColor: RENK.turuncuAcik },
  confirmTextPrimary: { color: RENK.turuncuUstu },
  cancel: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: RENK.borderStrong },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.8 },
});
