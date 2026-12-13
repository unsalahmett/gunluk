import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';

// 04 · GNL-4.2-T1, AC4: pasif katılımcı Günlüğüm'ü ilk açtığında bilgi bir kez görünür; kapatınca bir daha çıkmaz.
// "Görüldü" bilgisi telefonda, kişi başına tutulur.
const storageKey = (userId: string) => `gunluk.passive-notice-seen.${userId}`;

type Props = {
  userId: string;
};

export default function PassiveNotice({ userId }: Props) {
  // null: telefondan okunuyor; okunana kadar hiçbir şey çizilmez, bilgi bir an görünüp kaybolmaz.
  const [visible, setVisible] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(storageKey(userId))
      .then((seen) => {
        if (!cancelled) setVisible(seen === null);
      })
      .catch((error: unknown) => {
        // Okunamazsa bilgi gösterilir; kişi kapatabilir.
        console.error('Pasif bilgi durumu okunamadı', error);
        if (!cancelled) setVisible(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    AsyncStorage.setItem(storageKey(userId), new Date().toISOString()).catch((error: unknown) => {
      console.error('Pasif bilgi durumu kaydedilemedi', error);
    });
  };

  return (
    <View style={styles.box} accessibilityRole="summary" accessibilityLiveRegion="polite" testID="passive-notice">
      <Text style={styles.text}>Eski kayıtların burada; yeni kayıt bırakamazsın.</Text>
      <Pressable
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel="Bilgiyi kapat"
        hitSlop={8}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        <Text style={styles.closeText}>Tamam</Text>
      </Pressable>
    </View>
  );
}

// Tasarım: bilgi kutusu (#EDEFF4 zemin, 8 köşe, 13/18 yarı kalın), çevrimdışı bilgi kutusuyla aynı.
const styles = StyleSheet.create({
  box: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: RENK.bgMuted,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    flex: 1,
    paddingVertical: 8,
    fontFamily: FONT.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: RENK.metin,
  },
  // Dokunma alanı en az 44 px.
  close: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  closeText: {
    fontFamily: FONT.bold,
    fontSize: 14,
    color: RENK.baglanti,
  },
});
