// Sekme dışı ekranların (form, detay) üst çubuğu (docs/tasarim/design-rules.md §7): solda 44 px yuvarlak berrak cam
// geri/kapat düğmesi, ortada başlık, sağda ana eylem (turuncu cam GlassButton). Alt bar bu ekranlarda görünmez.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from './AppText';
import GlassButton from './glass/GlassButton';
import Icon from './Icon';

type ScreenTopBarProps = {
  title: string;
  /** Sağ üstteki ana eylem (turuncu cam GlassButton: Kaydet, Talebi oluştur...). */
  right?: ReactNode;
  /** Geri düğmesi; verilmezse `router.back()`. */
  onBack?: () => void;
  backLabel?: string;
  /** "close": çarpı (form), "back": sol ok (detay). */
  backIcon?: 'back' | 'close';
};

export default function ScreenTopBar({ title, right, onBack, backLabel = 'Geri', backIcon = 'back' }: ScreenTopBarProps) {
  return (
    <View style={styles.row}>
      <GlassButton
        testID="top-bar-back"
        variant="clear"
        height={44}
        accessibilityLabel={backLabel}
        onPress={onBack ?? (() => router.back())}
        icon={<Icon name={backIcon === 'close' ? 'close' : 'chevron-left'} color={RENK.metin} size={20} />}
        style={styles.back}
      />
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, minHeight: 68 },
  back: { width: 44 },
  title: { flex: 1, fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: RENK.metin },
  right: { flexShrink: 0 },
});
