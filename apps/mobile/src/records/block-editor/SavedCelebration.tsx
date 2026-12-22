import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { successHaptic } from '../../lib/haptics';
import { useReducedMotion } from '../../lib/use-reduced-motion';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import Icon from '../../ui/Icon';

/**
 * Kayıt sonrası kısa kutlama (revizyon task 12): turuncu ✓ yaylanarak büyür, altında "Bir adım daha attın." belirir;
 * yaklaşık bir saniye sonra `onDone`. "Hareketi azalt" açıksa animasyonsuz görünür.
 * Kutlama açılınca hafif bir başarı titreşimi (expo-haptics; yeni derleme gerektirir).
 */
export default function SavedCelebration({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    successHaptic();
  }, []);

  useEffect(() => {
    const timer = setTimeout(onDone, 1300);
    if (!reduced) {
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, friction: 5, tension: 90 }).start();
    }
    return () => clearTimeout(timer);
  }, [onDone, progress, reduced]);

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const textOpacity = progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1], easing: Easing.out(Easing.quad) });

  return (
    <View style={styles.overlay} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Animated.View style={[styles.circle, { opacity: progress, transform: [{ scale }] }]}>
        <Icon name="check" color="#FFFFFF" size={40} bold />
      </Animated.View>
      <Animated.View style={{ opacity: textOpacity }}>
        <Text style={styles.text}>Bir adım daha attın.</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    backgroundColor: 'rgba(255,250,245,0.94)',
  },
  circle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: RENK.turuncuKoyu,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: RENK.turuncuKoyu,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  text: { fontFamily: FONT.bold, fontSize: 22, color: RENK.metin },
});
