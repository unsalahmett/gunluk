import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Açık klavyenin yüksekliği (kapalıyken 0). Ekranın üstünde başlık olduğunda KeyboardAvoidingView klavye kadar yer açamıyor;
 * alttaki yazma alanı bu değerle klavyenin hemen üstüne itilir.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) => {
      // Revize (Eda, 23 Aralık): Android'de (uygulama kenardan kenara çizilir) bildirilen yükseklik alttaki gezinme çubuğunu
      // saymıyor; üç düğmeli telefonlarda araç çubuğu klavyenin arkasında kalıyordu. Klavyenin ekrandaki üst kenarından
      // ölçülür: ekran yüksekliği - klavyenin başladığı yer.
      const fromTop = Platform.OS === 'android' ? Dimensions.get('screen').height - event.endCoordinates.screenY : 0;
      setHeight(Math.max(event.endCoordinates.height, fromTop));
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
