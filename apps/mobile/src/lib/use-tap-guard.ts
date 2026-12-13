import { useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';

/** Parmak bu kadar (dp) oynarsa dokunuş "kaydırma" sayılır ve karta basma işlemi yapılmaz. */
const MOVE_TOLERANCE = 10;

/**
 * Kaydırılabilir bir listedeki kartın yalnız gerçek dokunuşta açılması için: parmak başlangıç noktasından
 * oynadıysa (kaydırma) `onPress` çalışmaz. Karta `onTouchStart` ve `onTouchMove` verilir, `onPress` `guard` ile sarılır.
 */
export function useTapGuard() {
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  return {
    onTouchStart: (event: GestureResponderEvent) => {
      start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
      moved.current = false;
    },
    onTouchMove: (event: GestureResponderEvent) => {
      const origin = start.current;
      if (!origin) return;
      if (
        Math.abs(event.nativeEvent.pageX - origin.x) > MOVE_TOLERANCE ||
        Math.abs(event.nativeEvent.pageY - origin.y) > MOVE_TOLERANCE
      ) {
        moved.current = true;
      }
    },
    guard: (action: () => void) => () => {
      if (!moved.current) action();
    },
  };
}
