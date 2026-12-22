import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import Icon from '../../ui/Icon';
import { KIND_STYLES } from '../EntryKindBadge';
import { kindLabel } from '../record-labels';
import { PICKABLE_KINDS, type PickableKind } from '../record-types';
import { KIND_STEP } from './kind-step';

/**
 * Yeni kaydın ilk ekranı (revizyon task 12): "Ne kaydetmek istiyorsun?" ve üç büyük seçenek. Seçince yazma adımı açılır;
 * oradan "Değiştir" ile buraya dönülür, yazılanlar kaybolmaz.
 */
export default function KindStep({ value, onPick }: { value: PickableKind | null; onPick: (kind: PickableKind) => void }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading} accessibilityRole="header">
        Ne kaydetmek istiyorsun?
      </Text>
      <Text style={styles.sub}>Türü seç, gerisi birkaç cümle.</Text>
      <View style={styles.list} accessibilityRole="radiogroup">
        {PICKABLE_KINDS.map((kind) => {
          const tone = KIND_STYLES[kind];
          const selected = value === kind;
          return (
            <Pressable
              key={kind}
              testID={`kind-step-${kind}`}
              onPress={() => onPick(kind)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${kindLabel(kind)}. ${KIND_STEP[kind].description}`}
              style={({ pressed }) => [
                styles.option,
                { borderColor: selected ? tone.color : 'rgba(255,255,255,0.9)' },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.icon, { backgroundColor: tone.background }]}>
                <Icon name={tone.icon} color={tone.color} size={22} bold />
              </View>
              <View style={styles.text}>
                <Text style={[styles.name, { color: tone.color }]}>{kindLabel(kind)}</Text>
                <Text style={styles.description}>{KIND_STEP[kind].description}</Text>
              </View>
              <Icon name="chevron-right" color={RENK.pasifIkon} size={18} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 12, gap: 6 },
  heading: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5, color: RENK.metin },
  sub: { fontFamily: FONT.medium, fontSize: 15, lineHeight: 20, color: RENK.ikincil, marginBottom: 14 },
  list: { gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 96,
    padding: 16,
    borderRadius: 24,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.86)',
    shadowColor: '#1F1A33',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  pressed: { transform: [{ scale: 0.985 }] },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 4 },
  name: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22 },
  description: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
});
