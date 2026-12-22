import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import Text from './AppText';
import GlassView from './glass/GlassView';
import { BOTTOM_BAR_HEIGHT, BOTTOM_BAR_OFFSET } from './glass/layout';
import Icon from './Icon';
import { getToast, subscribeToast } from './toast';

/**
 * Bilgi mesajı (docs/tasarim/design-rules.md §6): cam toast, alttan yaylanarak çıkar. Kalış süresi toast.ts'te
 * (2,6 sn). Alt barın hemen üstünde (8 pt) durur; barın konumu BottomNav'daki hesapla aynıdır; ekran okuyucuya da okunur; dokunuşları engellemez.
 */
export default function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, getToast, getToast);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  // Toast kapanırken yazı kaybolmasın: son mesaj çıkış animasyonu bitene dek tutulur.
  const [shown, setShown] = useState(toast);
  if (toast && toast !== shown) setShown(toast);
  const current = toast ?? (reduced ? null : shown);

  useEffect(() => {
    if (toast) {
      AccessibilityInfo.announceForAccessibility(toast.message);
      if (reduced) {
        progress.setValue(1);
        return;
      }
      progress.setValue(0);
      Animated.spring(progress, { toValue: 1, speed: 12, bounciness: 12, useNativeDriver: true }).start();
      return;
    }
    if (reduced) {
      progress.setValue(0);
      return;
    }
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setShown(null);
    });
  }, [toast, reduced, progress]);

  if (!current) return null;
  const bottom = Math.max(insets.bottom, BOTTOM_BAR_OFFSET) + BOTTOM_BAR_HEIGHT + GAP_ABOVE_BAR;
  return (
    <View pointerEvents="none" style={[styles.wrapper, { bottom }]}>
      <Animated.View
        style={{
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        }}
      >
        <GlassView variant="clear" radius={24}>
          <View testID="toast" accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
            <Icon name="check" color={RENK.metin} size={18} bold />
            <Text style={styles.text}>{current.message}</Text>
          </View>
        </GlassView>
      </Animated.View>
    </View>
  );
}

const GAP_ABOVE_BAR = 8;

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 16, right: 16, alignItems: 'stretch', zIndex: 40, elevation: 40 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 20 },
  text: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
});
