import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Alt bar (66 px) ekranın üstünde yüzer: kenardan en az 22 px yukarıda durur (docs/tasarim/design-rules.md §4).
 * Telefonun alt gezinme alanı (Android üç tuşlu gezinme, iPhone ana ekran çizgisi) daha yüksekse bar onun üstüne çıkar.
 */
export const BOTTOM_BAR_HEIGHT = 66;
export const BOTTOM_BAR_OFFSET = 22;
/** Barın altındaki son satırla bar arasında kalan boşluk. */
const BOTTOM_BAR_GAP = 16;

/** Barın ekranın altından uzaklığı: alt gezinme alanı (inset) ile en az 22 px'in büyüğü. */
export function bottomBarBottom(insetBottom: number): number {
  return Math.max(insetBottom, BOTTOM_BAR_OFFSET);
}

/**
 * Kaydırılan sayfaların altına konan boşluk: son satır barın üstünde kalsın diye barın yüksekliği, barın
 * ekranın altından uzaklığı ve küçük bir ara. Bar da aynı hesapla yerleşir (BottomNav), ikisi hep birlikte değişir.
 * iPhone'da önceki boşluk korunur (PO kararı, 21 Aralık): ana ekran çizgisi alçak olduğundan son satır zaten
 * görünüyordu; düzeltme yalnız Android'in alt gezinme tuşları içindir.
 */
export function useBottomBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  const barBottom = Platform.OS === 'ios' ? BOTTOM_BAR_OFFSET : bottomBarBottom(bottom);
  return BOTTOM_BAR_HEIGHT + barBottom + BOTTOM_BAR_GAP;
}

/**
 * @deprecated Alt gezinme alanını hesaba katmaz; üç tuşlu gezinmeli Android'de son satır barın arkasında kalır.
 * Yerine useBottomBarSpace() kullan. Yalnız açık dallar derlenmeye devam etsin diye duruyor.
 */
export const BOTTOM_BAR_SPACE = BOTTOM_BAR_HEIGHT + BOTTOM_BAR_OFFSET + BOTTOM_BAR_GAP;
