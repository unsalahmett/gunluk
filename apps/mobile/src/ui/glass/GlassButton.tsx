import type { ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import GlassView from './GlassView';
import { usePressScale } from './use-press-scale';
import Text from '../AppText';

type GlassButtonProps = {
  /** Yazılı düğme; yalnız ikonluysa `accessibilityLabel` zorunludur. */
  label?: string;
  icon?: ReactNode;
  onPress: () => void;
  /** `orange`: ana eylem (sağ üst, Kaydet, Talep oluştur). `clear`: geri, kapat, filtre gibi ikincil düğmeler. */
  variant?: 'orange' | 'clear';
  disabled?: boolean;
  /** İşlem sürerken: düğme pasif olur, yanında dönen gösterge çıkar. */
  busy?: boolean;
  /** Düğme yüksekliği (dokunma alanı en az 44). */
  height?: number;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Liquid glass düğme (docs/tasarim/design-rules.md §5, §7). Turuncu cam ana eylemler içindir; üstündeki yazı ve ikon
 * #1F1300'dır. Hap biçimli, en az 44 px, basınca küçülüp yaylanarak döner (§6).
 */
export default function GlassButton({
  label,
  icon,
  onPress,
  variant = 'orange',
  disabled = false,
  busy = false,
  height = 48,
  accessibilityLabel,
  testID,
  style,
}: GlassButtonProps) {
  const { scale, pressIn, pressOut } = usePressScale();
  const inactive = disabled || busy;
  const color = variant === 'orange' ? RENK.turuncuUstu : RENK.metin;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, inactive && !busy && styles.disabled, style]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: inactive, busy }}
      >
        <GlassView variant={variant} radius={height / 2} style={[styles.surface, { minHeight: Math.max(height, 44) }]}>
          {busy ? <ActivityIndicator color={color} /> : icon}
          {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
        </GlassView>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  surface: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  label: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20 },
  disabled: { opacity: 0.45 },
});
