import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Açık klavyenin yüksekliği (kapalıyken 0). Ekranın üstünde başlık olduğunda KeyboardAvoidingView klavye kadar yer açamıyor;
 * alttaki yazma alanı bu değerle klavyenin hemen üstüne itilir.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
