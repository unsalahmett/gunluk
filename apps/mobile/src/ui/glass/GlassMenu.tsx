// Açılan cam menü (docs/tasarim/design-rules.md §6, §7): seçimler çip yerine menüyle yapılır.
// İki tetikleyici: `field` (52 px berrak cam düğme: renkli nokta + seçili ad + aşağı ok; menü düğmenin olduğu yerde açılır)
// ve `round` (48 px yuvarlak filtre düğmesi; menü düğmenin altında, sağa hizalı açılır; seçili filtrede renkli nokta).
// Menü bir Modal'dır: kaydırılan ekranların içinde kesilmez. Açılış yaylı ölçek + belirme (≈ 590 ms),
// "Hareketi azalt" açıksa anında.
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { RENK } from '../../giris/tema';
import { useReducedMotion } from '../../lib/use-reduced-motion';
import { FONT } from '../../theme/fonts';
import Text from '../AppText';
import Icon from '../Icon';
import GlassView from './GlassView';

export type GlassMenuOption<T extends string | number> = {
  value: T;
  label: string;
  /** Solda 28 px kutu içinde gösterilir (renkli ikon). */
  icon?: ReactNode;
  /** Kutunun zemini (örn. tür rengi). */
  iconBackground?: string;
  /** Seçenek pasif: görünür ama seçilemez (örn. istek sürerken). */
  disabled?: boolean;
  /** Geri alınamayan işlem (örn. "İptal et"): yazı kırmızı. */
  destructive?: boolean;
};

type GlassMenuProps<T extends string | number> = {
  options: readonly GlassMenuOption<T>[];
  /** Seçili değer; null = hiçbiri (alan "placeholder" gösterir, yuvarlak düğmede nokta yok). */
  value: T | null;
  onChange: (value: T) => void;
  variant: 'field' | 'round';
  accessibilityLabel: string;
  testID?: string;
  /** Menü testID'si; seçenekler `${menuTestID}-${value}` alır. */
  menuTestID?: string;
  /** field: değer seçilmemişken yazı (örn. "Tür seç"). */
  placeholder?: string;
  /** field: seçili türün rengi (nokta). */
  dotColor?: string;
  /** round: düğmenin içindeki ikon. */
  icon?: ReactNode;
  /** round: filtre seçiliyse (varsayılan dışı) renkli nokta gösterilir. */
  active?: boolean;
  disabled?: boolean;
  /** Menü başlığı (isteğe bağlı küçük etiket). */
  menuTitle?: string;
  /**
   * true: onChange menü kapandıktan sonra çağrılır. Seçim başka bir pencere (Modal) açıyorsa kullanılır;
   * kapanmakta olan menünün üstüne açılan pencere iOS'ta görünmeyebilir.
   */
  changeAfterClose?: boolean;
};

const ROUND_MENU_WIDTH = 248;

type Anchor = { x: number; y: number; width: number; height: number };

export default function GlassMenu<T extends string | number>({
  options,
  value,
  onChange,
  variant,
  accessibilityLabel,
  testID,
  menuTestID,
  placeholder = 'Seç',
  dotColor,
  icon,
  active = false,
  disabled = false,
  menuTitle,
  changeAfterClose = false,
}: GlassMenuProps<T>) {
  const triggerRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [open, setOpen] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();

  const selected = options.find((option) => option.value === value) ?? null;

  const show = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      setOpen(true);
      progress.setValue(reduced ? 1 : 0);
      if (!reduced) Animated.spring(progress, { toValue: 1, speed: 12, bounciness: 10, useNativeDriver: true }).start();
    });
  };

  // afterClose: menü kapandıktan sonra çalışır ("Hareketi azalt" açıkken de kapalıyken de).
  const hide = (afterClose?: () => void) => {
    if (reduced) {
      setOpen(false);
      afterClose?.();
      return;
    }
    Animated.timing(progress, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
      setOpen(false);
      afterClose?.();
    });
  };

  const pick = (next: T) => {
    if (next === value) {
      hide();
      return;
    }
    if (changeAfterClose) {
      hide(() => onChange(next));
      return;
    }
    hide();
    onChange(next);
  };

  const menuStyle = anchor
    ? variant === 'field'
      ? { top: anchor.y, left: anchor.x, width: anchor.width }
      : // Revize (Eda, 23 Aralık): menü düğmenin sağ kenarına hizalanıp sola uzuyordu; düğme ortadaysa (Topluluk'ta
        // süzgeç) ekranın solundan taşıyordu. Menü düğmeyle sağdan hizalanır ama iki yanda en az 16 boşluk kalır.
        {
          top: anchor.y + anchor.height + 8,
          left: Math.min(Math.max(16, anchor.x + anchor.width - ROUND_MENU_WIDTH), windowWidth - 16 - ROUND_MENU_WIDTH),
          width: Math.min(ROUND_MENU_WIDTH, windowWidth - 32),
        }
    : null;

  return (
    <>
      <View ref={triggerRef} collapsable={false} style={variant === 'round' ? styles.roundWrap : styles.fieldWrap}>
        <Pressable
          testID={testID}
          disabled={disabled}
          onPress={show}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ expanded: open, disabled }}
          style={disabled ? styles.disabled : undefined}
        >
          {variant === 'field' ? (
            <GlassView variant="clear" radius={18} style={styles.field}>
              {dotColor && selected ? (
                <View style={[styles.dotRing, { backgroundColor: `${dotColor}26` }]}>
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                </View>
              ) : null}
              <Text style={[styles.fieldText, !selected && styles.placeholder]} numberOfLines={1}>
                {selected ? selected.label : placeholder}
              </Text>
              <Icon name="chevron-down" color={RENK.ikincil} size={20} />
            </GlassView>
          ) : (
            <GlassView variant="clear" radius={24} style={styles.round}>
              {icon}
              {active ? <View style={styles.activeDot} /> : null}
            </GlassView>
          )}
        </Pressable>
      </View>

      <Modal visible={open} transparent animationType="none" onRequestClose={() => hide()} statusBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => hide()} accessibilityLabel="Menüyü kapat" />
        {menuStyle ? (
          <Animated.View
            testID={menuTestID}
            accessibilityViewIsModal
            style={[
              styles.menu,
              menuStyle,
              {
                opacity: progress,
                transform: [
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [variant === 'field' ? 0 : -8, 0] }) },
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
                ],
              },
            ]}
          >
            <GlassView variant="clear" radius={22} style={styles.menuGlass}>
              {menuTitle ? <Text style={styles.menuTitle}>{menuTitle}</Text> : null}
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <Pressable
                    key={String(option.value)}
                    testID={menuTestID ? `${menuTestID}-${option.value}` : undefined}
                    onPress={() => pick(option.value)}
                    disabled={option.disabled}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: isSelected, disabled: option.disabled === true }}
                    style={({ pressed }) => [
                      styles.option,
                      isSelected && styles.optionSelected,
                      pressed && styles.pressed,
                      option.disabled && styles.disabled,
                    ]}
                  >
                    {option.icon ? (
                      <View style={[styles.iconBox, option.iconBackground ? { backgroundColor: option.iconBackground } : null]}>
                        {option.icon}
                      </View>
                    ) : null}
                    <Text
                      style={[styles.optionText, isSelected && styles.optionTextSelected, option.destructive && styles.optionTextDestructive]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                    {isSelected ? <Icon name="check" color={RENK.turuncuKoyu} size={20} bold /> : null}
                  </Pressable>
                );
              })}
            </GlassView>
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fieldWrap: { alignSelf: 'stretch' },
  roundWrap: { alignSelf: 'flex-start' },
  field: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  dotRing: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8 },
  fieldText: { flex: 1, fontFamily: FONT.semibold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  placeholder: { color: RENK.ikincil },
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  activeDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: RENK.turuncuKoyu,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  disabled: { opacity: 0.45 },
  menu: { position: 'absolute' },
  menuGlass: { padding: 8, gap: 2 },
  menuTitle: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, fontFamily: FONT.semibold, fontSize: 12, color: RENK.ikincil },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 16 },
  optionSelected: { backgroundColor: 'rgba(250,183,88,0.22)' },
  pressed: { opacity: 0.7 },
  iconBox: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.bgMuted },
  optionText: { flex: 1, fontFamily: FONT.medium, fontSize: 16, lineHeight: 22, color: RENK.metin },
  optionTextSelected: { fontFamily: FONT.bold },
  optionTextDestructive: { color: RENK.hata },
});
