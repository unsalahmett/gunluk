import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** "Hareketi azalt" açık mı? Açıksa animasyonlar atlanır (tasarım kuralları §6). Değişince güncellenir. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}
