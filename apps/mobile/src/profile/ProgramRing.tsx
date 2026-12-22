import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { RENK } from '../giris/tema';
import { dayRingFraction } from './profile-stats';

type Props = {
  size: number;
  stroke: number;
  recordedDays: number | null;
  programDays: number | null;
  color: string;
  children: ReactNode;
};

/** Avatarın çevresinde program günü halkası: dolu kısım = kayıt bırakılan gün / geçen program günü ("3 / 13" ile aynı sayı). */
export default function ProgramRing({ size, stroke, recordedDays, programDays, color, children }: Props) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = recordedDays !== null && programDays !== null ? dayRingFraction(recordedDays, programDays) : 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={RENK.cizgi} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference * fraction} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[styles.inner, { padding: stroke + 3 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ inner: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' } });
