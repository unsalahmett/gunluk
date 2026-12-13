import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { RENK } from '../giris/tema';

/**
 * Ekran zemini (#FEFEFE) ve camın kırılması görünsün diye iki yumuşak ışık: sağ üstte #FFE2BD, sol altta #E6E9FF
 * (docs/tasarim/design-rules.md §2). İçerik ışıkların üstünde çizilir.
 */
export default function ScreenBackground({ children }: { children?: ReactNode }) {
  const id = useId();
  return (
    <View style={styles.root}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={`${id}-sag`} cx="1" cy="0" r="0.75">
            <Stop offset="0" stopColor={RENK.isikSag} stopOpacity="1" />
            <Stop offset="1" stopColor={RENK.isikSag} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`${id}-sol`} cx="0" cy="1" r="0.75">
            <Stop offset="0" stopColor={RENK.isikSol} stopOpacity="1" />
            <Stop offset="1" stopColor={RENK.isikSol} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}-sag)`} />
        <Rect width="100%" height="100%" fill={`url(#${id}-sol)`} />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RENK.zemin },
});
