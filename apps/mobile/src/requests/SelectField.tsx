import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Icon from '../ui/Icon';

export type SelectOption<T> = { value: T; label: string };

type Props<T> = {
  /** Ekran okuyucu ve açılan listenin başlığı (örn. "Tür"). */
  label: string;
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Seçili değer listede yoksa (henüz seçilmemişse) düğmede görünen metin. */
  placeholder: string;
  /** Zorunlu alan boş bırakıldıysa kırmızı kenarlık. */
  invalid?: boolean;
  testID?: string;
};

/**
 * 33 · GNL-2.R1 · Talep formundaki açılır seçim (tür, alt tür). Düğmeye dokununca seçenekler alttan açılır;
 * seçili seçenekte onay işareti. Dışarıya dokununca ya da geri tuşuyla seçim yapmadan kapanır.
 */
export default function SelectField<T>({
  label,
  options,
  value,
  onChange,
  placeholder,
  invalid = false,
  testID,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        style={({ pressed }) => [styles.trigger, invalid && styles.invalid, pressed && styles.pressed]}
      >
        <Text style={[styles.triggerText, !selected && styles.placeholder]} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Text>
        <Icon name="chevron-right" color={RENK.ikincil} size={18} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Listeyi kapat">
          {/* İç kısma dokunmak listeyi kapatmasın. */}
          <Pressable style={styles.sheet} onPress={() => undefined} accessibilityRole="menu">
            <Text style={styles.title} accessibilityRole="header">
              {label}
            </Text>
            <ScrollView>
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => {
                      setOpen(false);
                      onChange(option.value);
                    }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{option.label}</Text>
                    {active ? <Icon name="check" color={RENK.metin} size={18} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbb',
    backgroundColor: RENK.yuzey,
  },
  invalid: { borderColor: '#c62828' },
  pressed: { opacity: 0.7 },
  triggerText: { flexShrink: 1, fontFamily: FONT.medium, fontSize: 15, color: RENK.metin },
  placeholder: { fontFamily: FONT.regular, color: RENK.ikincil },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 12,
    backgroundColor: 'rgba(33, 33, 33, 0.35)',
  },
  sheet: { maxHeight: '70%', borderRadius: 20, paddingVertical: 8, backgroundColor: RENK.yuzey },
  title: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    fontFamily: FONT.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: RENK.ikincil,
  },
  option: {
    minHeight: 48,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionPressed: { backgroundColor: RENK.bgMuted },
  optionText: { flexShrink: 1, fontFamily: FONT.regular, fontSize: 16, lineHeight: 22, color: RENK.metin },
  optionTextActive: { fontFamily: FONT.semibold },
});
