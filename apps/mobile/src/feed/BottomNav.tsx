import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import GlassView from '../ui/glass/GlassView';
import { BOTTOM_BAR_HEIGHT, BOTTOM_BAR_OFFSET } from '../ui/glass/layout';
import Icon, { type IconName } from '../ui/Icon';
import Text from '../ui/AppText';

type NavItemData = { label: string; icon: IconName; routeName: string };

// Sıra tasarımdan (docs/tasarim/design-rules.md §7): Günlük · Akış · Taleplerim · Profil. Ortada + yok;
// kayıt ve talep ekleme her ekranın sağ üstündeki turuncu düğmeyle yapılır.
const ITEMS: NavItemData[] = [
  { label: 'Günlük', icon: 'book', routeName: 'index' },
  { label: 'Akış', icon: 'feed', routeName: 'feed' },
  { label: 'Taleplerim', icon: 'requests', routeName: 'my-requests' },
  { label: 'Profil', icon: 'profile', routeName: 'profile' },
];

const PADDING = 6;

/**
 * Alttan yüzen cam ana menü. Seçili sekmenin arkasındaki cam yeni sekmeye yaylanarak kayar (550 ms).
 * Seçili sekmenin arkasında turuncu cam durur ve sekme değişince kayar. Günlük seçili değilken de turuncu yazı ve ince turuncu çerçeveyle ayrışır.
 * Detay ve form ekranları sekmelerin üstünde açıldığı için alt bar onlarda görünmez.
 */
export default function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const activeName = state.routes[state.index]?.name;
  const activeIndex = Math.max(
    0,
    ITEMS.findIndex((item) => item.routeName === activeName),
  );
  const [innerWidth, setInnerWidth] = useState(0);
  // Öğeler iç boşluğun içinde eşit bölünür; kayan cam da aynı genişlikte ve aynı başlangıçta olmalı.
  const itemWidth = (innerWidth - PADDING * 2) / ITEMS.length;
  const [slide] = useState(() => new Animated.Value(activeIndex));

  useEffect(() => {
    if (reduced) {
      slide.setValue(activeIndex);
      return;
    }
    Animated.spring(slide, { toValue: activeIndex, speed: 9, bounciness: 9, useNativeDriver: true }).start();
  }, [activeIndex, reduced, slide]);

  const open = (routeName: string) => {
    const route = state.routes.find((candidate) => candidate.name === routeName);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (routeName !== activeName && !event.defaultPrevented) navigateToTab(route.key);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, BOTTOM_BAR_OFFSET) }]}
    >
      <GlassView variant="clear" radius={BOTTOM_BAR_HEIGHT / 2} style={styles.bar}>
        <View
          accessibilityRole="tablist"
          accessibilityLabel="Ana menü"
          style={styles.inner}
          onLayout={(event) => setInnerWidth(event.nativeEvent.layout.width)}
        >
          {innerWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.pill,
                {
                  width: itemWidth,
                  transform: [
                    { translateX: slide.interpolate({ inputRange: [0, ITEMS.length - 1], outputRange: [0, itemWidth * (ITEMS.length - 1)] }) },
                    // Kayarken yatayda hafif uzar (ara değerde 1,12).
                    { scaleX: slide.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2, 2.5, 3], outputRange: [1, 1.12, 1, 1.12, 1, 1.12, 1] }) },
                  ],
                },
              ]}
            >
              <GlassView variant="orange" radius={(BOTTOM_BAR_HEIGHT - PADDING * 2) / 2} style={styles.fill} />
            </Animated.View>
          ) : null}
          {ITEMS.map((item, index) => {
            const active = index === activeIndex;
            const gunluk = index === 0;
            // Seçili sekmenin arkasındaki turuncu cam nerede olduğunu gösterir; üstündeki yazı koyu (#1F1300).
            const color = active ? RENK.turuncuUstu : gunluk ? RENK.gunlukVurgu : RENK.pasifIkon;
            return (
              <Pressable
                key={item.routeName}
                testID={`tab-${item.routeName}`}
                onPress={() => open(item.routeName)}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: active }}
                style={[styles.item, gunluk && !active && styles.gunlukOutline]}
              >
                <Icon name={item.icon} color={color} size={22} />
                <Text style={[styles.label, { color }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </GlassView>
    </View>
  );
}

// Ölçüler: yükseklik 66, kenarlardan 12, alttan 22, köşe 33; öğe dokunma alanı en az 44.
const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 12, right: 12 },
  bar: { height: BOTTOM_BAR_HEIGHT },
  inner: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: PADDING },
  pill: { position: 'absolute', left: PADDING, top: PADDING, bottom: PADDING },
  fill: { flex: 1 },
  item: {
    flex: 1,
    height: BOTTOM_BAR_HEIGHT - PADDING * 2,
    borderRadius: (BOTTOM_BAR_HEIGHT - PADDING * 2) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  gunlukOutline: { borderColor: RENK.turuncuKoyu },
  label: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16 },
});
