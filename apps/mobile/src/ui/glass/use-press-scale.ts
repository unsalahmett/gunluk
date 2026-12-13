import { useCallback, useState } from 'react';
import { Animated } from 'react-native';

import { useReducedMotion } from '../../lib/use-reduced-motion';

/**
 * Basma hareketi (tasarım kuralları §6): basınca ölçek 0,94; bırakınca yaylı geri dönüş (~450 ms, hafif taşar).
 * "Hareketi azalt" açıksa ölçek değişmez.
 */
export function usePressScale() {
  const [scale] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();

  const pressIn = useCallback(() => {
    if (reduced) return;
    Animated.timing(scale, { toValue: 0.94, duration: 90, useNativeDriver: true }).start();
  }, [reduced, scale]);

  const pressOut = useCallback(() => {
    if (reduced) return;
    // Hafif taşan yay: cubic-bezier(.34,1.56,.64,1) hissi.
    Animated.spring(scale, { toValue: 1, speed: 14, bounciness: 12, useNativeDriver: true }).start();
  }, [reduced, scale]);

  return { scale, pressIn, pressOut };
}
