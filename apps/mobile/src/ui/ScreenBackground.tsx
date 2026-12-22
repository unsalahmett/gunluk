import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { RENK } from '../giris/tema';

/** Noktalar arası uzaklık (pt). */
const DOT_GAP = 18;

/**
 * Ekran zemini: noktalı kâğıt (Tasarım sistemi v1, §2 `paper`). Gradyan ya da ışık yok; noktalar rule renginde,
 * içeriğin okunmasını bozmayacak kadar soluk. İçerik noktaların üstünde çizilir.
 */
export default function ScreenBackground({ children }: { children?: ReactNode }) {
  const id = useId();
  return (
    <View style={styles.root}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id={`${id}-dots`} width={DOT_GAP} height={DOT_GAP} patternUnits="userSpaceOnUse">
            <Circle cx={DOT_GAP / 2} cy={DOT_GAP / 2} r={1.1} fill={RENK.rule} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}-dots)`} />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RENK.paper },
});
