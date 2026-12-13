import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';

import ScreenBackground from './ScreenBackground';

/** Sekme dışı ekranların (form, detay, giriş) ortak zemini: ekran zemini + ışıklar, üstte güvenli alan. */
export default function StackScene({ children }: { children: ReactNode }) {
  return (
    <ScreenBackground>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        {children}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
