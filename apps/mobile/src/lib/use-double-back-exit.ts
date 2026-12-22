import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Platform, ToastAndroid } from 'react-native';

const WINDOW_MS = 2000;

/**
 * Android'de açılış sekmesinde geri tuşu uygulamadan hemen çıkarmasın (revize, 22 Aralık): ilk basışta
 * "Çıkmak için tekrar bas" görünür, iki saniye içinde ikinci basış çıkarır. Yalnız ekran odaktayken dinlenir;
 * açık pencereler (Modal) geri tuşunu kendileri karşılar.
 */
export function useDoubleBackToExit() {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      let lastPress = 0;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        const now = Date.now();
        if (now - lastPress < WINDOW_MS) return false;
        lastPress = now;
        ToastAndroid.show('Çıkmak için tekrar bas', ToastAndroid.SHORT);
        return true;
      });
      return () => subscription.remove();
    }, []),
  );
}
