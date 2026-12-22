import { Animated, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import GlassView from './glass/GlassView';
import { BOTTOM_BAR_HEIGHT, BOTTOM_BAR_OFFSET } from './glass/layout';
import { usePressScale } from './glass/use-press-scale';
import Icon from './Icon';

type Props = {
  /** Ekran okuyucunun söyleyeceği eylem, ör. "Kayıt ekle". Düğmede yazı yoktur. */
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
};

/** Düğmenin çapı. */
const SIZE = 60;
/** Alt bar ile düğme arası. */
const GAP = 12;
/** Düğmenin listede kapladığı ek yer: listeler en alta kayınca son satır düğmenin altında kalmasın. */
export const ADD_BUTTON_SPACE = SIZE + GAP;
/** Alt barın ekran kenarından uzaklığı, iç boşluğu ve sekme sayısı (BottomNav ile aynı). */
const BAR_SIDE = 12;
const BAR_PADDING = 6;
const TAB_COUNT = 4;

/**
 * Ekleme düğmesi: yalnız + ikonlu, yuvarlak turuncu cam. Alt barın üstünde, Profil sekmesinin tam üstünde yüzer.
 * Günlük'te "Kayıt ekle", Talepler'de "Talep oluştur" eylemidir. Ekranın en dışına konur (TabScene'in içi).
 */
export default function AddButton({ accessibilityLabel, onPress, testID }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { scale, pressIn, pressOut } = usePressScale();

  // Son sekmenin (Profil) ortası, ekranın sağ kenarından.
  const tabWidth = (width - BAR_SIDE * 2 - BAR_PADDING * 2) / TAB_COUNT;
  const right = BAR_SIDE + BAR_PADDING + tabWidth / 2 - SIZE / 2;
  const bottom = Math.max(insets.bottom, BOTTOM_BAR_OFFSET) + BOTTOM_BAR_HEIGHT + GAP;

  return (
    <Animated.View style={[styles.wrapper, { right, bottom, transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={6}
      >
        <GlassView variant="orange" radius={SIZE / 2} style={styles.surface}>
          <Icon name="plus" color={RENK.turuncuUstu} size={26} bold />
        </GlassView>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute' },
  surface: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
});
