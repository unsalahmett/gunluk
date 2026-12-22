import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useReducedMotion } from '../../lib/use-reduced-motion';

/**
 * Alttan açılan pencerelerin hareketi (revize, Şükran 22 Aralık): Modal `fade` ile açılır, yani arkadaki karartma
 * yerinde belirir; pencerenin kendisi bu stille alttan kayarak gelir. `slide` karartmayı da pencereyle birlikte
 * kaydırıyordu. Hareket azaltılmışsa pencere doğrudan yerinde görünür.
 */
export function useSheetRise(visible: boolean, distance = 420) {
  const reduced = useReducedMotion();
  const [rise] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!visible) {
      rise.setValue(1);
      return;
    }
    if (reduced) {
      rise.setValue(0);
      return;
    }
    Animated.timing(rise, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, reduced, rise]);

  return { transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, distance] }) }] };
}
