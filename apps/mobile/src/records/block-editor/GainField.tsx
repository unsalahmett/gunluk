import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import Icon from '../../ui/Icon';
import { KIND_STYLES } from '../EntryKindBadge';

// Kazanım alanı (R · T-09). İsteğe bağlı; "Deneyim ve öğrenme"de açık ve öne çıkar, diğer türlerde tek dokunuşla
// açılır. Kayıtla birlikte gunluk.entries.gain'e yazılır (en çok 280 karakter).

export const GAIN_MAX_LENGTH = 280;

type Props = {
  value: string;
  onChange: (next: string) => void;
  /** Deneyim ve öğrenme: alan baştan açık ve vurgulu. */
  emphasized: boolean;
  onFocus?: () => void;
};

export default function GainField({ value, onChange, emphasized, onFocus }: Props) {
  const [opened, setOpened] = useState(false);
  const open = emphasized || opened || value !== '';
  const tone = KIND_STYLES.experience;

  if (!open) {
    return (
      <Pressable
        testID="editor-gain-open"
        onPress={() => setOpened(true)}
        accessibilityRole="button"
        accessibilityLabel="Kazanım ekle, isteğe bağlı"
        style={({ pressed }) => [styles.collapsed, pressed && styles.pressed]}
      >
        <View style={[styles.icon, { backgroundColor: tone.background }]}>
          <Icon name="star" color={tone.color} size={14} bold />
        </View>
        <Text style={styles.collapsedText}>Kazanım ekle</Text>
        <Text style={styles.optional}>isteğe bağlı</Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, emphasized && { backgroundColor: tone.background, borderColor: `${tone.color}40` }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: emphasized ? '#FFFFFF' : tone.background }]}>
          <Icon name="star" color={tone.color} size={14} bold />
        </View>
        <Text style={[styles.label, emphasized && { color: tone.color }]}>Bu kayıttan ne kazandın?</Text>
        <Text style={styles.optional}>isteğe bağlı</Text>
      </View>
      <TextInput
        testID="editor-gain"
        value={value}
        onChangeText={(next) => onChange(next.slice(0, GAIN_MAX_LENGTH))}
        onFocus={onFocus}
        multiline
        scrollEnabled={false}
        placeholder="Örneğin: API hatalarını ayıklamayı öğrendim."
        placeholderTextColor="#9AA1AE"
        accessibilityLabel="Bu kayıttan ne kazandın?"
        style={styles.input}
      />
      {value.length > GAIN_MAX_LENGTH - 40 ? (
        <Text style={styles.counter}>
          {value.length}/{GAIN_MAX_LENGTH}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  collapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    marginTop: 4,
  },
  collapsedText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.metin, flex: 1 },
  card: {
    marginTop: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.08)',
    backgroundColor: 'rgba(255,255,255,0.7)',
    padding: 14,
    gap: 6,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin, flex: 1 },
  optional: { fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  input: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23, color: RENK.metin, padding: 0, minHeight: 46 },
  counter: { alignSelf: 'flex-end', fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  pressed: { opacity: 0.6 },
});
