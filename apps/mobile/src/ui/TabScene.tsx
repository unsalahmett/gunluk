import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { GlassTarget } from './glass/GlassTarget';
import ScreenBackground from './ScreenBackground';

/**
 * Alt bar sekmelerinin ortak zemini: ekran zemini + ışıklar, içerik Android'de bulanıklık hedefi.
 * Alt bar bu hedefin üstünde yüzer; yalnız odaktaki sekme hedef olur.
 */
export default function TabScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  return (
    <ScreenBackground>
      <GlassTarget attach={focused} style={styles.fill}>
        {children}
      </GlassTarget>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
