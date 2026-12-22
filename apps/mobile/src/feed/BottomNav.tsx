import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { isIstanbulNight } from '../lib/istanbul-time';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import { useBlurTarget } from '../ui/glass/GlassTarget';
import GlassView from '../ui/glass/GlassView';
import { BOTTOM_BAR_HEIGHT, bottomBarBottom } from '../ui/glass/layout';
import Icon, { type IconName } from '../ui/Icon';
import Text from '../ui/AppText';
import AddChooserSheet, { type AddChoice } from './AddChooserSheet';

type NavItemData = { label: string; icon: IconName; routeName: string };

// Sıra: Bugün · Akış · + · Topluluk · Stüdyo (20 Aralık revizesi: Anlık Akış → Akış, Topluluk ile yer değiştirdi). + bir sekme değil ve seçili olmaz; Günlük kaydı mı Akış paylaşımı mı, seçim penceresini açar (AddChooserSheet).
// Talepler ve Profil menüden çıktı (Profil sağ üst köşeye taşınacak, revizyon 03).
const ADD_SLOT = 'add';
const ITEMS: NavItemData[] = [
  { label: 'Bugün', icon: 'sun', routeName: 'index' },
  { label: 'Akış', icon: 'camera', routeName: 'live' },
  { label: 'Ekle', icon: 'plus', routeName: ADD_SLOT },
  { label: 'Topluluk', icon: 'group', routeName: 'feed' },
  { label: 'Stüdyo', icon: 'studio', routeName: 'studio' },
];

const PADDING = 6;
// Kayarken her iki sekme arasında yatayda hafif uzar (ara değerde 1,12); tüm sekmeleri kapsar.
const SCALE_INPUT = ITEMS.flatMap((_, index) => (index === 0 ? [0] : [index - 0.5, index]));
const SCALE_OUTPUT = SCALE_INPUT.map((value) => (Number.isInteger(value) ? 1 : 1.12));

/**
 * Alttan yüzen cam ana menü. Seçili sekmenin arkasındaki cam yeni sekmeye yaylanarak kayar (550 ms).
 * Seçili sekmenin arkasında turuncu cam durur ve sekme değişince kayar.
 * Detay ve form ekranları sekmelerin üstünde açıldığı için alt bar onlarda görünmez.
 */
export default function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Revize (Şükran, 22 Aralık): "Bugün" sekmesi 19.00–06.00 (İstanbul) arasında ay gösterir; dakikada bir bakılır.
  const [night, setNight] = useState(() => isIstanbulNight(new Date().toISOString()));
  useEffect(() => {
    const timer = setInterval(() => setNight(isIstanbulNight(new Date().toISOString())), 60_000);
    return () => clearInterval(timer);
  }, []);
  const activeName = state.routes[state.index]?.name;
  // Menüde olmayan bir rotadayken (Profil, Talepler) hiçbir sekme seçili görünmez.
  const matchIndex = ITEMS.findIndex((item) => item.routeName === activeName);
  const activeIndex = Math.max(0, matchIndex);
  const hasActive = matchIndex >= 0;
  const [innerWidth, setInnerWidth] = useState(0);
  // Öğeler iç boşluğun içinde eşit bölünür; kayan cam da aynı genişlikte ve aynı başlangıçta olmalı.
  const itemWidth = (innerWidth - PADDING * 2) / ITEMS.length;
  const [slide] = useState(() => new Animated.Value(activeIndex));

  useEffect(() => {
    // Menü dışı rotadayken zemin gizli; yerinde bekler, dönüşte doğru sekmeden kayar.
    if (!hasActive) return;
    if (reduced) {
      slide.setValue(activeIndex);
      return;
    }
    Animated.spring(slide, { toValue: activeIndex, speed: 9, bounciness: 9, useNativeDriver: true }).start();
  }, [activeIndex, hasActive, reduced, slide]);

  const [choosing, setChoosing] = useState(false);
  const onChoose = (choice: AddChoice) => router.push(choice === 'record' ? '/create-record' : '/live-share');

  const open = (routeName: string) => {
    if (routeName === ADD_SLOT) {
      setChoosing(true);
      return;
    }
    const route = state.routes.find((candidate) => candidate.name === routeName);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (routeName !== activeName && !event.defaultPrevented) navigateToTab(route.key);
  };

  const barBottom = bottomBarBottom(insets.bottom);
  const blurTarget = useBlurTarget();
  // Android'de gerçek bulanıklık yalnız hedef varken olur; yoksa yarı saydam kalır (GlassView ile aynı).
  const androidBlur =
    Platform.OS === 'android'
      ? blurTarget
        ? ({ blurTarget, blurMethod: 'dimezisBlurViewSdk31Plus' } as const)
        : ({ blurMethod: 'none' } as const)
      : {};

  return (
    <>
      {/* Barın üst hizasından ekranın altına kadar arkada kalan içerik bulanıklaşır; bar altından kart görünmez. */}
      {/* Yalnız barın arkası ve altı yumuşar: bulanıklık barın ortasından başlar (üst kenarı barın arkasında kalır) ve
          üst üste binen ince katmanlarla aşağı doğru artar; sert bir bitiş çizgisi olmaz. */}
      {BLUR_BANDS.map((start) => {
        const height = barBottom + BOTTOM_BAR_HEIGHT * BLUR_FROM_BAR;
        return (
          <BlurView
            key={start}
            pointerEvents="none"
            intensity={BLUR_STEP}
            tint="light"
            style={[styles.backdrop, { height: height * (1 - start) }]}
            {...androidBlur}
          />
        );
      })}
      <View pointerEvents="box-none" style={[styles.wrapper, { bottom: barBottom }]}>
        <GlassView variant="clear" radius={BOTTOM_BAR_HEIGHT / 2} style={styles.bar}>
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Ana menü"
            style={styles.inner}
            onLayout={(event) => setInnerWidth(event.nativeEvent.layout.width)}
          >
            {/* Zemin hep bağlı kalır; menü dışı rotada yalnız gizlenir. Söküp yeniden takmak native sürücüdeki değeri
                eski konumda bırakıyor, zemin iki sekme arasında takılı görünüyordu. */}
            {innerWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pill,
                  {
                    width: itemWidth,
                    opacity: hasActive ? 1 : 0,
                    transform: [
                      { translateX: slide.interpolate({ inputRange: [0, ITEMS.length - 1], outputRange: [0, itemWidth * (ITEMS.length - 1)] }) },
                      { scaleX: slide.interpolate({ inputRange: SCALE_INPUT, outputRange: SCALE_OUTPUT, extrapolate: 'clamp' }) },
                    ],
                  },
                ]}
              >
                <View style={styles.activeFill} />
              </Animated.View>
            ) : null}
            {ITEMS.map((item, index) => {
              if (item.routeName === ADD_SLOT) {
                return (
                  <Pressable
                    key={item.routeName}
                    testID="tab-add"
                    onPress={() => open(item.routeName)}
                    accessibilityRole="button"
                    accessibilityLabel="Ekle: günlüğe yaz ya da anlık paylaş"
                    style={styles.item}
                  >
                    {({ pressed }) => (
                      <View style={[styles.addCircle, pressed && styles.addPressed]}>
                        <Icon name="plus" color="#FFFFFF" size={24} />
                      </View>
                    )}
                  </Pressable>
                );
              }
              const active = hasActive && index === activeIndex;
              // Seçili sekme açık amber zeminle gösterilir; simge ve yazı koyu amber (aink, zeminde ~4,9:1).
              // Dolu amber yalnızca + düğmesinde kalır, böylece ana eylemle yarışmaz.
              const color = active ? RENK.baglanti : RENK.pasifIkon;
              return (
                <Pressable
                  key={item.routeName}
                  testID={`tab-${item.routeName}`}
                  onPress={() => open(item.routeName)}
                  accessibilityRole="tab"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: active }}
                  style={styles.item}
                >
                  <Icon name={item.icon === 'sun' && night ? 'moon' : item.icon} color={color} size={22} />
                  <Text style={[styles.label, { color }]} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </GlassView>
      </View>
      <AddChooserSheet visible={choosing} onClose={() => setChoosing(false)} onChoose={onChoose} />
    </>
  );
}

// Ölçüler: yükseklik 66, kenarlardan 12, alttan 22, köşe 33; öğe dokunma alanı en az 44.
/** Bulanıklığın barın içinde başladığı yer: barın üstten yarısı (0.5); üst kenar barın arkasında görünmez kalır. */
const BLUR_FROM_BAR = 0.5;
/** Katmanların başladığı yükseklik oranı (0 = en üst); her katman BLUR_STEP kadar ekler. */
const BLUR_BANDS = [0, 0.35, 0.65];
const BLUR_STEP = 5;

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 12, right: 12 },
  backdrop: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { height: BOTTOM_BAR_HEIGHT },
  inner: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: PADDING },
  pill: { position: 'absolute', left: PADDING, top: PADDING, bottom: PADDING },
  activeFill: { flex: 1, borderRadius: (BOTTOM_BAR_HEIGHT - PADDING * 2) / 2, backgroundColor: RENK.yumusak },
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
  label: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16 },
  addCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: RENK.turuncuKoyu,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: RENK.turuncuKoyu,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  addPressed: { transform: [{ scale: 0.94 }], opacity: 0.9 },
});
