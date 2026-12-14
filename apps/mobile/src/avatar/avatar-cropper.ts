// Kırpma çerçevesindeki kaydırma ve iki parmakla yakınlaştırma (GNL-4.7-T2). Projede gesture-handler/reanimated yok;
// React Native'in PanResponder'ı kullanılır (bkz. ui/ZoomableImage mantığı). Modül düzeyinde bir fabrika olarak
// yazıldı: react-hooks kuralları render sırasında ref okumayı yasakladığı için durum burada tutulur.
import { Animated, PanResponder, type GestureResponderEvent, type PanResponderInstance } from 'react-native';

import { clampOffset, clampZoom, computeCropRect, coverScale, type CropRect } from './avatar-crop';

type Touch = { pageX: number; pageY: number };

function centroid(touches: readonly Touch[]): { x: number; y: number } {
  const sum = touches.reduce((acc, t) => ({ x: acc.x + t.pageX, y: acc.y + t.pageY }), { x: 0, y: 0 });
  return { x: sum.x / touches.length, y: sum.y / touches.length };
}

function distance(touches: readonly Touch[]): number {
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export type AvatarCropper = {
  /** Resmin çerçeve içindeki hareketi (Animated). */
  translateX: Animated.Value;
  translateY: Animated.Value;
  scale: Animated.Value;
  /** Resmin zoom = 1 iken çerçeveyi kaplayan boyutu. */
  baseWidth: number;
  baseHeight: number;
  panHandlers: PanResponderInstance['panHandlers'];
  /** Şu anki görünüme karşılık gelen kaynak kırpma karesi. */
  getCropRect: () => CropRect;
};

export function createAvatarCropper(frame: number, imageWidth: number, imageHeight: number): AvatarCropper {
  const cover = coverScale(imageWidth, imageHeight, frame);
  const baseWidth = imageWidth * cover;
  const baseHeight = imageHeight * cover;
  const translateX = new Animated.Value(0);
  const translateY = new Animated.Value(0);
  const scale = new Animated.Value(1);
  const state = { x: 0, y: 0, zoom: 1 };
  let last: { cx: number; cy: number; dist: number; count: number } | null = null;

  function apply(x: number, y: number, zoom: number) {
    state.zoom = clampZoom(zoom);
    state.x = clampOffset(x, baseWidth * state.zoom, frame);
    state.y = clampOffset(y, baseHeight * state.zoom, frame);
    translateX.setValue(state.x);
    translateY.setValue(state.y);
    scale.setValue(state.zoom);
  }

  function snapshot(event: GestureResponderEvent) {
    const touches = event.nativeEvent.touches as readonly Touch[];
    if (touches.length === 0) return null;
    const c = centroid(touches);
    return { cx: c.x, cy: c.y, dist: touches.length >= 2 ? distance(touches) : 0, count: Math.min(touches.length, 2) };
  }

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      last = snapshot(event);
    },
    onPanResponderMove: (event) => {
      const now = snapshot(event);
      if (!now) return;
      // Parmak sayısı değişince karşılaştırma tabanı yenilenir; yoksa resim sıçrar.
      if (!last || last.count !== now.count) {
        last = now;
        return;
      }
      const ratio = now.count === 2 && last.dist > 0 ? now.dist / last.dist : 1;
      apply(state.x + (now.cx - last.cx), state.y + (now.cy - last.cy), state.zoom * ratio);
      last = now;
    },
    onPanResponderRelease: () => {
      last = null;
    },
    onPanResponderTerminate: () => {
      last = null;
    },
  });

  return {
    translateX,
    translateY,
    scale,
    baseWidth,
    baseHeight,
    panHandlers: responder.panHandlers,
    getCropRect: () => computeCropRect({ imageWidth, imageHeight, frame, zoom: state.zoom, offsetX: state.x, offsetY: state.y }),
  };
}
