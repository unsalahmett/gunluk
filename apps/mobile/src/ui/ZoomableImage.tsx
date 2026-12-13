import { useState } from 'react';
import { Animated, PanResponder, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

// Elle büyütülebilen görsel: iki parmakla yakınlaştır/uzaklaştır, büyükken tek parmakla kaydır, çift dokunuşla aç/kapa.
// Ek paket yok (gesture-handler/reanimated projede yok): React Native'in kendi PanResponder'ı. Ebeveyn boyutu verir;
// görsel o alana sığar (contain), yani tamamı görünür. Hareket mantığı bileşenin dışındaki `createZoom`dadır.

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 280;
/** Parmak bu kadar (dp) oynamadıysa ve kısa sürdüyse dokunuş sayılır (çift dokunuş için). */
const TAP_SLOP = 10;
const TAP_MAX_MS = 250;

type Point = { pageX: number; pageY: number };
type Transform = { scale: number; x: number; y: number };

function distance(a: Point, b: Point): number {
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

function createZoom() {
  const scale = new Animated.Value(1);
  const translateX = new Animated.Value(0);
  const translateY = new Animated.Value(0);
  // Güncel dönüşüm: Animated değerleri okunamadığı için ayrıca tutulur.
  let current: Transform = { scale: 1, x: 0, y: 0 };
  let size = { width: 0, height: 0 };
  // Hareketin başlangıç anı: parmak sayısı değişince temel yeniden alınır.
  let touches = 0;
  let pinchDistance = 0;
  let baseTransform: Transform = current;
  let baseGesture = { x: 0, y: 0 };
  let startedAt = 0;
  let moved = false;
  let lastTapAt = 0;

  const apply = (next: Transform) => {
    // Büyütülmüş görsel çerçevenin dışına fazla kayamaz.
    const maxX = ((next.scale - 1) * size.width) / 2;
    const maxY = ((next.scale - 1) * size.height) / 2;
    current = { scale: next.scale, x: Math.max(-maxX, Math.min(maxX, next.x)), y: Math.max(-maxY, Math.min(maxY, next.y)) };
    scale.setValue(current.scale);
    translateX.setValue(current.x);
    translateY.setValue(current.y);
  };

  const animateTo = (next: Transform) => {
    current = next;
    const spring = (value: Animated.Value, toValue: number) =>
      Animated.spring(value, { toValue, useNativeDriver: false, speed: 18, bounciness: 4 });
    Animated.parallel([spring(scale, next.scale), spring(translateX, next.x), spring(translateY, next.y)]).start();
  };

  const rebase = (event: GestureResponderEvent, gx: number, gy: number) => {
    const points = event.nativeEvent.touches;
    touches = points.length;
    pinchDistance = points.length >= 2 ? distance(points[0], points[1]) : 0;
    baseTransform = current;
    baseGesture = { x: gx, y: gy };
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // Üstteki kaydırma alanı hareketi çalmasın.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      startedAt = Date.now();
      moved = false;
      rebase(event, 0, 0);
    },
    onPanResponderMove: (event, gesture) => {
      const points = event.nativeEvent.touches;
      if (Math.abs(gesture.dx) > TAP_SLOP || Math.abs(gesture.dy) > TAP_SLOP || points.length > 1) moved = true;
      if (points.length !== touches) {
        rebase(event, gesture.dx, gesture.dy);
        return;
      }
      if (points.length >= 2 && pinchDistance > 0) {
        const next = Math.max(1, Math.min(MAX_SCALE, (baseTransform.scale * distance(points[0], points[1])) / pinchDistance));
        apply({ scale: next, x: current.x, y: current.y });
      } else if (points.length === 1 && current.scale > 1) {
        apply({
          scale: current.scale,
          x: baseTransform.x + (gesture.dx - baseGesture.x),
          y: baseTransform.y + (gesture.dy - baseGesture.y),
        });
      }
    },
    onPanResponderRelease: () => {
      const now = Date.now();
      if (!moved && now - startedAt < TAP_MAX_MS) {
        if (now - lastTapAt < DOUBLE_TAP_MS) {
          lastTapAt = 0;
          animateTo(current.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: DOUBLE_TAP_SCALE, x: 0, y: 0 });
        } else {
          lastTapAt = now;
        }
        return;
      }
      // 1x'e çok yakınsa tam oturt.
      if (current.scale < 1.05) animateTo({ scale: 1, x: 0, y: 0 });
    },
  });

  return {
    scale,
    translateX,
    translateY,
    panHandlers: responder.panHandlers,
    setSize: (event: LayoutChangeEvent) => {
      size = event.nativeEvent.layout;
    },
  };
}

type Props = {
  uri: string;
  accessibilityLabel?: string;
  onError?: (message: string) => void;
};

export default function ZoomableImage({ uri, accessibilityLabel, onError }: Props) {
  const [zoom] = useState(createZoom);

  return (
    <View style={styles.fill} onLayout={zoom.setSize} {...zoom.panHandlers}>
      <Animated.Image
        source={{ uri }}
        style={[styles.image, { transform: [{ translateX: zoom.translateX }, { translateY: zoom.translateY }, { scale: zoom.scale }] }]}
        resizeMode="contain"
        accessibilityLabel={accessibilityLabel}
        onError={(event) => onError?.(event.nativeEvent.error)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
