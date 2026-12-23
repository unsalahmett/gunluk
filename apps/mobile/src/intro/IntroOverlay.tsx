import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT, FONT_FILES } from '../theme/fonts';
import { WORDMARK_DOTS, WORDMARK_LENGTH, WORDMARK_PATH, WORDMARK_TRANSFORM } from './wordmark-path';

const SEEN_KEY = 'gunluk.intro.seen';
/** Açılış ekranının zemini ve logo genişliği: app.json'daki expo-splash-screen ayarıyla aynı olmalı. */
const SPLASH_BG = '#141210';
const LOGO_SIZE = 200;
const DRAW_MS = 1700;
/** Zemindeki noktalar: uygulamanın noktalı kâğıdıyla aynı aralık (ScreenBackground), koyu zeminde soluk beyaz. */
const DOT_GAP = 18;

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Phase = 'checking' | 'playing' | 'closing' | 'done';

/**
 * Açılış ekranının devamı (Ahmet, 23 Aralık): telefonun açılış ekranı sabit görsel olduğu için ilk açılış
 * animasyonu burada oynar. Önce açılış ekranının aynısı görünür (geçiş fark edilmez); uygulama ilk kez
 * açılıyorsa "günlük" kalemle yazılıyor gibi çizilir, sonra "by Divizyon" belirir ve perde kalkar.
 * Sonraki açılışlarda perde hemen kalkar. Dokununca atlanır; "hareketi azalt" açıksa oynamaz.
 */
export default function IntroOverlay() {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('checking');
  // Animasyon değerleri bir kez kurulur (render sırasında ref okunmasın diye state'te).
  const [veil] = useState(() => new Animated.Value(1));
  const [still] = useState(() => new Animated.Value(1));
  const [draw] = useState(() => new Animated.Value(0));
  const [byline] = useState(() => new Animated.Value(0));
  const [dots] = useState(() => new Animated.Value(0));
  const running = useRef<Animated.CompositeAnimation | null>(null);

  const close = () => {
    running.current?.stop();
    setPhase('closing');
    Animated.timing(veil, { toValue: 0, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() =>
      setPhase('done'),
    );
  };

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(SEEN_KEY)
      .then((seen) => {
        if (!active) return;
        if (seen !== null || reduced) {
          close();
          if (seen === null) markSeen();
          return;
        }
        markSeen();
        setPhase('playing');
        const sequence = Animated.sequence([
          Animated.parallel([
            Animated.timing(still, { toValue: 0, duration: 280, useNativeDriver: true }),
            Animated.timing(dots, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.timing(draw, {
              toValue: 1,
              duration: DRAW_MS,
              delay: 80,
              easing: Easing.bezier(0.3, 0, 0.35, 1),
              useNativeDriver: false,
            }),
          ]),
          Animated.timing(byline, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.delay(700),
        ]);
        running.current = sequence;
        sequence.start(({ finished }) => {
          if (finished && active) close();
        });
      })
      .catch((error: unknown) => {
        console.warn('Açılış: animasyon durumu okunamadı', error);
        if (active) close();
      });
    return () => {
      active = false;
      running.current?.stop();
    };
    // Yalnız ilk açılışta bir kez karar verilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'done') return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.veil, { opacity: veil }]} pointerEvents={phase === 'closing' ? 'none' : 'auto'}>
      <StatusBar style="light" />
      {/* Telefonun açılış ekranı düz renk; noktalar animasyon başlarken yavaşça belirir. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: dots }]} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id="intro-dots" width={DOT_GAP} height={DOT_GAP} patternUnits="userSpaceOnUse">
              <Circle cx={DOT_GAP / 2} cy={DOT_GAP / 2} r={1.1} fill="#FFFFFF" fillOpacity={0.09} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#intro-dots)" />
        </Svg>
      </Animated.View>
      <Pressable
        style={styles.center}
        onPress={phase === 'playing' ? close : undefined}
        accessibilityRole="image"
        accessibilityLabel="Günlük, by Divizyon"
        accessibilityHint={phase === 'playing' ? 'Dokununca açılış animasyonu atlanır' : undefined}
      >
        <View style={styles.logo}>
          {/* İlk kare: açılış ekranının aynısı (yazı + by Divizyon); perde telefonun açılış ekranından ayırt edilmez. */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: still }]}>
            <Wordmark offset={0} dotOpacity={() => 1} />
            <Byline />
          </Animated.View>
          {phase === 'playing' ? (
            <>
              <Wordmark
                offset={draw.interpolate({ inputRange: [0, 1], outputRange: [WORDMARK_LENGTH, 0] })}
                dotOpacity={(at) => draw.interpolate({ inputRange: [0, at, at + 0.04, 1], outputRange: [0, 0, 1, 1] })}
              />
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: byline }]}>
                <Byline />
              </Animated.View>
            </>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

type AnimatedNumber = Animated.AnimatedInterpolation<number> | number;

/** "günlük" yazısı: ofset uzunluktan 0'a inerken kalemle yazılıyor gibi çizilir; 0'da tamamı görünür. */
function Wordmark({ offset, dotOpacity }: { offset: AnimatedNumber; dotOpacity: (at: number) => AnimatedNumber }) {
  const dash = [WORDMARK_LENGTH, WORDMARK_LENGTH];
  return (
    <Svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 1024 1024" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="ink" gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="430" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.55" stopColor="#FFD9AE" />
          <Stop offset="1" stopColor="#FFB347" />
        </LinearGradient>
      </Defs>
      <G transform={WORDMARK_TRANSFORM} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Işıltı: açılış ekranındaki parlamanın yaklaşığı, yazının arkasında geniş ve soluk çizgiler. */}
        <AnimatedPath
          d={WORDMARK_PATH}
          stroke="#FFB347"
          strokeOpacity={0.1}
          strokeWidth={26}
          strokeDasharray={dash}
          strokeDashoffset={offset}
        />
        <AnimatedPath
          d={WORDMARK_PATH}
          stroke="#FFB347"
          strokeOpacity={0.16}
          strokeWidth={17}
          strokeDasharray={dash}
          strokeDashoffset={offset}
        />
        <AnimatedPath d={WORDMARK_PATH} stroke="url(#ink)" strokeWidth={11} strokeDasharray={dash} strokeDashoffset={offset} />
        {WORDMARK_DOTS.map((dot) => (
          <AnimatedPath key={`${dot.x}`} d={`M${dot.x} ${dot.y}h0.01`} stroke="#FFB347" strokeWidth={19.8} opacity={dotOpacity(dot.at)} />
        ))}
      </G>
    </Svg>
  );
}

/**
 * "by Divizyon": "k"nin sağ kenarına hizalı, yazının hemen altında (assets/splash-icon.png ile aynı yer).
 * İki ayrı yazı: iç içe yazıda Android, henüz yüklenmemiş kalın yazı tipiyle "Divizyon"u hiç çizmiyordu.
 * Yazı tipi yüklenene kadar sistemin kalın yazısı kullanılır.
 */
function Byline() {
  const [fontsReady] = useFonts(FONT_FILES);
  return (
    <View style={styles.byline}>
      <Text style={[styles.bylineText, fontsReady && styles.bylineRegular]} allowFontScaling={false}>
        by{' '}
      </Text>
      <Text style={[styles.bylineText, styles.bylineBold, fontsReady && styles.bylineName]} allowFontScaling={false}>
        Divizyon
      </Text>
    </View>
  );
}

function markSeen() {
  AsyncStorage.setItem(SEEN_KEY, new Date().toISOString()).catch((error: unknown) => {
    console.warn('Açılış: animasyon durumu kaydedilemedi', error);
  });
}

const styles = StyleSheet.create({
  veil: { backgroundColor: SPLASH_BG, zIndex: 1000, elevation: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  // 1024'lük karede sağ kenar 917, üst 616 (splash-icon.png); 200 birime ölçeklenmiş.
  byline: {
    position: 'absolute',
    right: LOGO_SIZE - (917 * LOGO_SIZE) / 1024,
    top: (606 * LOGO_SIZE) / 1024,
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bylineText: { fontSize: 11, color: '#E9DCC8', includeFontPadding: false },
  bylineRegular: { fontFamily: FONT.regular },
  bylineBold: { fontWeight: '700' },
  bylineName: { fontFamily: FONT.bold, fontWeight: 'normal' },
});
