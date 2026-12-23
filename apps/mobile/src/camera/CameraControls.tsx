import { Pressable, StyleSheet, View } from 'react-native';

import Text from '../ui/AppText';
import Icon from '../ui/Icon';

/**
 * Kamera ekranının küçük düğmeleri (Ahmet/Eda, 23 Aralık: Pinterest/iOS kamerası gibi, arka plansız ikonlar).
 * Hem VisionCamera hem Expo Go yedeği (expo-camera) kullanır.
 */

export type FlashSetting = 'off' | 'on';

/** Flaş aç/kapa. Yalnız flaşı olan kamerada gösterilir (ön kamerada çoğu telefonda yok). */
export function FlashButton({
  value,
  onChange,
  disabled,
}: {
  value: FlashSetting;
  onChange: (next: FlashSetting) => void;
  disabled?: boolean;
}) {
  const on = value === 'on';
  return (
    <Pressable
      onPress={() => onChange(on ? 'off' : 'on')}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel="Flaş"
      accessibilityState={{ checked: on, disabled }}
      style={({ pressed }) => [styles.icon, disabled && styles.dim, pressed && styles.pressed]}
    >
      <Icon name={on ? 'flash' : 'flash-off'} color={on ? '#FFD60A' : '#FFFFFF'} size={26} bold />
    </Pressable>
  );
}

export type ZoomStop = { label: string; value: number };

/** Hazır zoom seçenekleri (0.5 / 1 / 2): seçili olan sarı ve büyük. Parmakla zoom ayrıca çalışır. */
export function ZoomPills({ stops, selected, onSelect }: { stops: ZoomStop[]; selected: number; onSelect: (stop: ZoomStop) => void }) {
  if (stops.length < 2) return null;
  return (
    <View style={styles.zoomRow}>
      {stops.map((stop, index) => {
        const active = index === selected;
        return (
          <Pressable
            key={stop.label}
            onPress={() => onSelect(stop)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`${stop.label} yakınlaştırma`}
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [styles.zoomPill, active && styles.zoomPillActive, pressed && styles.pressed]}
          >
            <Text style={[styles.zoomText, active && styles.zoomTextActive]}>{active ? `${stop.label}×` : stop.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 1 kat hangi değerse ona göre 0.5 / 1 / 2 seçenekleri; cihazın desteklemediği seçenek çıkmaz. */
export function zoomStops(base: number, min: number, max: number): ZoomStop[] {
  const stops: ZoomStop[] = [];
  if (min < base * 0.95) {
    const ratio = Math.round((min / base) * 10) / 10;
    stops.push({ label: String(ratio), value: min });
  }
  stops.push({ label: '1', value: base });
  if (base * 2 <= max) stops.push({ label: '2', value: base * 2 });
  return stops;
}

const styles = StyleSheet.create({
  icon: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
  },
  zoomRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 4, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.35)' },
  zoomPill: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  zoomPillActive: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)' },
  zoomText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  zoomTextActive: { color: '#FFD60A', fontSize: 14 },
  dim: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
