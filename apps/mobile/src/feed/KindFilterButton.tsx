import { useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { useSheetRise } from '../ui/glass/use-sheet-rise';
import GlassView from '../ui/glass/GlassView';
import { HEADER_BUTTON_SIZE } from '../ui/HeaderActions';
import Icon from '../ui/Icon';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  /** Süzgeç yok demek olan seçenek ("Tümü"); başka bir şey seçiliyken düğmede turuncu nokta görünür. */
  allValue: T;
  onChange: (value: T) => void;
};

const SIZE = HEADER_BUTTON_SIZE;

/**
 * Topluluk'taki tür süzgeci (revize, Şükran 22 Aralık): çipler arama kutusunun altında yer kaplıyor ve üst üste
 * biniyordu; süzgeç başlıkta zilin yanında yuvarlak bir düğme oldu. Dokununca alttan seçenekler açılır, tek seçim.
 */
export default function KindFilterButton<T extends string>({ options, value, allValue, onChange }: Props<T>) {
  const [open, setOpen] = useState(false);
  const riseStyle = useSheetRise(open);
  const active = value !== allValue;
  const current = options.find((option) => option.value === value)?.label ?? '';

  return (
    <>
      <Pressable
        testID="feed-kind-filter"
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={active ? `Tür süzgeci, ${current}` : 'Tür süzgeci'}
        hitSlop={4}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <GlassView variant={active ? 'orange' : 'clear'} radius={SIZE / 2} style={styles.round}>
          <Icon name="filter" color={active ? RENK.turuncuUstu : RENK.metin} size={21} />
        </GlassView>
        {active ? <View style={styles.dot} pointerEvents="none" /> : null}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Kapat">
          <Animated.View style={riseStyle}>
            <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.wrap}>
              <GlassView variant="clear" radius={28} style={styles.sheet}>
                <Text style={styles.title} accessibilityRole="header">
                  Türe göre süz
                </Text>
                <View accessibilityRole="radiogroup">
                  {options.map((option) => {
                    const selected = option.value === value;
                    return (
                      <Pressable
                        key={option.value}
                        testID={`feed-kind-${option.value}`}
                        onPress={() => {
                          onChange(option.value);
                          setOpen(false);
                        }}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{ checked: selected }}
                        style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}
                      >
                        <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                        {selected ? <Icon name="check" color={RENK.turuncuKoyu} size={18} bold /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </GlassView>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  round: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: RENK.turuncuKoyu,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  wrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 16, gap: 8, backgroundColor: 'rgba(255,255,255,0.78)' },
  title: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin, paddingHorizontal: 4, paddingBottom: 4 },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.06)',
  },
  optionSelected: { borderColor: RENK.turuncuAcik, borderWidth: 1.5 },
  optionText: { fontFamily: FONT.semibold, fontSize: 16, color: RENK.metin },
  optionTextSelected: { fontFamily: FONT.bold, color: RENK.turuncuKoyu },
  pressed: { opacity: 0.8 },
});
