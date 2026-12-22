// Liquid glass yüzeyi (docs/tasarim/design-rules.md §5). İki malzeme: berrak cam (arkadaki içeriği bulanıklaştırıp
// gösterir) ve turuncu cam (ana eylem düğmeleri). `flat`: bilgi kutuları ve uyarılar için gölgesi azaltılmış hâl.
// Bulanıklık expo-blur'dur; degrade, kenar çizgisi ve iç parlama kuralın CSS değerlerinin karşılığıdır.
// Android'de bulanıklık için GlassProvider + GlassTarget gerekir (bkz. GlassTarget.tsx); yoksa yarı saydam degrade kalır.
import { BlurView } from 'expo-blur';
import { useId, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { RENK } from '../../giris/tema';
import { useBlurTarget } from './GlassTarget';

export type GlassVariant = 'clear' | 'orange' | 'flat';

type GlassViewProps = {
  variant?: GlassVariant;
  /** Köşe yarıçapı; hap düğme için yüksekliğin yarısı ya da büyük bir sayı. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

type Look = {
  from: string;
  to: string;
  border: string;
  intensity: number;
  shadow: ViewStyle;
  highlight: string;
};

// Kuraldaki değerler: berrak cam linear-gradient(140deg, .72 → .28 beyaz), kenar rgba(255,255,255,.8);
// Vurgu (Tasarım sistemi v1): gradyan düğme yok, düz accent; kenar ve parlama yok, gölge s2.
const LOOKS: Record<GlassVariant, Look> = {
  clear: {
    from: 'rgba(255,255,255,0.72)',
    to: 'rgba(255,255,255,0.28)',
    border: 'rgba(255,255,255,0.8)',
    intensity: 40,
    highlight: 'rgba(255,255,255,0.95)',
    shadow: { shadowColor: '#1E2228', shadowOpacity: 0.14, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } },
  },
  flat: {
    from: 'rgba(255,255,255,0.72)',
    to: 'rgba(255,255,255,0.28)',
    border: 'rgba(255,255,255,0.8)',
    intensity: 40,
    highlight: 'rgba(255,255,255,0.95)',
    shadow: { shadowColor: '#1E2228', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  },
  orange: {
    from: RENK.accent,
    to: RENK.accent,
    border: RENK.accent,
    intensity: 0,
    highlight: 'transparent',
    shadow: { shadowColor: '#3C2814', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 4 } },
  },
};

export default function GlassView({ variant = 'clear', radius = 22, style, children }: GlassViewProps) {
  const look = LOOKS[variant];
  const gradientId = useId();
  // Svg ilk çizimdeki boyunda kalıyor: içerik sonradan yüklenip kutu uzayınca degrade üstte kesiliyor, altında sert
  // bir çizgi çıkıyordu. Kutunun ölçüsü tutulur; değişince Svg o boyla yeniden çizilir.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const blurTarget = useBlurTarget();
  // Android: hedef varsa gerçek bulanıklık, yoksa yarı saydam (blurMethod 'none'). iOS'ta ek ayar yok.
  const androidBlur =
    Platform.OS === 'android'
      ? blurTarget
        ? ({ blurTarget, blurMethod: 'dimezisBlurViewSdk31Plus' } as const)
        : ({ blurMethod: 'none' } as const)
      : {};

  return (
    <View style={[{ borderRadius: radius }, look.shadow, style]}>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (width !== size.width || height !== size.height) setSize({ width, height });
        }}
      >
        <BlurView intensity={look.intensity} tint="light" style={StyleSheet.absoluteFill} {...androidBlur} />
        <Svg
          key={`${size.width}x${size.height}`}
          width={size.width || '100%'}
          height={size.height || '100%'}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={look.from} />
              <Stop offset="1" stopColor={look.to} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      </View>
      {/* Kenar çizgisi ve üstteki iç parlama (inset 0 1px 1px beyaz). */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: look.border }]}
      />
      <View
        pointerEvents="none"
        style={[styles.highlight, { left: radius * 0.6, right: radius * 0.6, backgroundColor: look.highlight }]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  highlight: { position: 'absolute', top: 1, height: 1, borderRadius: 1 },
});
