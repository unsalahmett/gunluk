import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import { fetchTodayRecordState } from './today-record-query';
import { useSectionData } from './today-refresh';
import TodaySection from './TodaySection';

/** Düğmenin ara ara kısa sallanması: ilk gecikme ve iki sallanma arası (ms). */
const WIGGLE_FIRST_DELAY = 1400;
const WIGGLE_INTERVAL = 7000;

/**
 * "Günlüğe yaz" düğmesini arada bir hafifçe sallar (birkaç derece, ~0,5 sn). Göz ucuyla fark edilsin diye; sürekli
 * değil. "Hareketi azalt" açıksa hiç oynamaz.
 */
function useWiggle(enabled: boolean) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!enabled) {
      value.setValue(0);
      return;
    }
    const step = (to: number, duration: number) =>
      Animated.timing(value, { toValue: to, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const wiggle = Animated.sequence([step(-1, 70), step(1, 110), step(-0.7, 100), step(0.4, 90), step(0, 80)]);
    const loop = Animated.loop(Animated.sequence([Animated.delay(WIGGLE_INTERVAL), wiggle]));
    const first = setTimeout(() => {
      wiggle.start(({ finished }) => {
        if (finished) loop.start();
      });
    }, WIGGLE_FIRST_DELAY);
    return () => {
      clearTimeout(first);
      wiggle.stop();
      loop.stop();
      value.setValue(0);
    };
  }, [enabled, value]);
  return value.interpolate({ inputRange: [-1, 1], outputRange: ['-2.5deg', '2.5deg'] });
}

/**
 * Bugün · "Bugünün sayfası" (R · T-07, revizyon R-08). Bugün henüz kayıt yoksa günlük tutmaya davet eden kart ve tam genişlikte
 * "Günlüğe yaz" düğmesi; dokununca yeni kayıt açılır. Kayıt bırakılınca kart kalkar (ekrana dönünce tazelenir).
 * `today` ekrandaki İstanbul günüdür: gece yarısı geçince ya da uygulama ertesi gün öne gelince durum yeniden okunur.
 * Program dışı günde de aynı kart görünür, yalnız metni değişir (Sueda'nın 20 Aralık isteği: günlük tutmaya yönlendir).
 */
export default function RecordTodaySection({ today, canRecord }: { today: string; canRecord: boolean }) {
  const load = useCallback(() => fetchTodayRecordState(today), [today]);
  const { data, failed, reload } = useSectionData(load);
  useReloadOnFocus(reload);
  const reducedMotion = useReducedMotion();
  const visible = canRecord && !failed && !!data && data.today === today && !data.hasRecordToday;
  const rotate = useWiggle(visible && !reducedMotion);

  // Kayıt bırakamayan (pasif) kişiye, bugün kaydı olana ya da durum okunamayana gösterilmez: yanlışlıkla
  // "kaydetmedin" denmesin. Yenileme düşerse elde kalan eski veriye de güvenilmez (kayıt arada bırakılmış olabilir).
  if (!visible || !data) {
    return <TodaySection testID="today-record" hidden={!(canRecord && failed)} failed onRetry={reload} />;
  }

  // Program günü olsun olmasın aynı kart: amaç günlük tutmaya davet etmek. Yalnız metin değişir.
  const offDay = data.isProgramDay === false;
  const title = offDay ? 'Bugünden aklında ne kaldı?' : 'Bugün neler oldu?';
  const hint = offDay
    ? 'Program günü değil ama günlüğün her gün açık. Kısa bir not bile sonra çok işe yarar.'
    : 'Ne yaptın, ne öğrendin, kimlerle neler konuştun? Birkaç cümle yeter.';
  const open = () => router.push('/create-record');

  return (
    <TodaySection testID="today-record">
      <Pressable
        testID="today-record-card"
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`Günlüğe yaz. ${title}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        {/* Defter kavramı: kartın üstüne yapıştırılmış bant, sayfayı diğer kartlardan ayırır. */}
        <View style={styles.tape} pointerEvents="none" />
        <View style={styles.head}>
          <View style={styles.badge}>
            <Icon name="pencil" color={RENK.turuncuUstu} size={15} />
          </View>
          <Text style={styles.eyebrow}>{offDay ? 'BUGÜNÜN SAYFASI · PROGRAM DIŞI' : 'BUGÜNÜN SAYFASI'}</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint} numberOfLines={2}>
          {hint}
        </Text>
        <Animated.View style={[styles.cta, { transform: [{ rotate }] }]}>
          <Icon name="pencil" color={RENK.turuncuUstu} size={16} />
          <Text style={styles.ctaText}>Günlüğe yaz</Text>
        </Animated.View>
      </Pressable>
    </TodaySection>
  );
}

const styles = StyleSheet.create({
  card: {
    // Revize (Şükran, 23 Aralık): kart çok büyüktü ve + düğmesiyle neredeyse aynı işi görüyor; hızlı kayıt için
    // kalıyor ama daha küçük: daha az boşluk, küçük başlık, iki satırla sınırlı açıklama, kısa düğme.
    borderRadius: 24,
    padding: 16,
    gap: 6,
    marginTop: 10,
    backgroundColor: RENK.card,
    borderWidth: 1.5,
    borderColor: RENK.accent,
    shadowColor: RENK.aink,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tape: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    width: 84,
    height: 22,
    borderRadius: 3,
    backgroundColor: RENK.tape,
    opacity: 0.92,
    transform: [{ rotate: '-3deg' }],
  },
  pressed: { transform: [{ scale: 0.985 }], opacity: 0.94 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.yumusak,
  },
  eyebrow: { fontFamily: FONT.black, fontSize: 11, lineHeight: 14, letterSpacing: 0.7, color: RENK.baglanti },
  title: { fontFamily: FONT.black, fontSize: 19, lineHeight: 24, letterSpacing: -0.2, color: RENK.metin, marginTop: 2 },
  hint: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    marginTop: 6,
    backgroundColor: RENK.vurgu,
  },
  ctaText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.turuncuUstu },
});
