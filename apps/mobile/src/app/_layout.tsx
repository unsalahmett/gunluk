import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import IntroOverlay from '../intro/IntroOverlay';
import { useNotificationNavigation } from '../notifications/notification-response';
import { NotificationPromptProvider } from '../notifications/NotificationPromptProvider';
import { OturumSaglayici, useOturum } from '../oturum/OturumSaglayici';
import { FONT_FILES } from '../theme/fonts';
import { lockLightTheme } from '../theme/lock-light-theme';
import ToastHost from '../ui/ToastHost';

// Tema açığa kilitli (koyu tema yok; Android'de arka plandan dönünce koyuya geçmesin). Bkz. theme/lock-light-theme.ts.
lockLightTheme();

// Uygulamanın kökü. Oturum varsa uygulama ekranları, yoksa giriş ekranları açılır (Stack.Protected).
// Yeni ekran ekleyen: oturum gerektiren route'u ilk Protected grubuna, girişten önce açılanı ikinciye yaz.
export default function KokDuzen() {
  // Hareket kütüphanesi (takvim yaprağı) kökte sarmalayıcı ister.
  return (
    <GestureHandlerRootView style={styles.kok}>
      <OturumSaglayici>
        <NotificationPromptProvider>
          <Gezinti />
          <ToastHost />
        </NotificationPromptProvider>
        <StatusBar style="dark" />
        {/* Açılış ekranının devamı: ilk açılışta el yazısı animasyonu, sonra perde kalkar. */}
        <IntroOverlay />
      </OturumSaglayici>
    </GestureHandlerRootView>
  );
}

function Gezinti() {
  const { oturum, yukleniyor } = useOturum();

  // Uygulamanın yazı tipi (Plus Jakarta Sans, theme/fonts.ts). Yüklenemezse uygulama sistem yazı tipiyle
  // açılır; hata yutulmaz, kaydedilir.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  useEffect(() => {
    if (fontError) {
      console.error('Yazı tipi yüklenemedi; sistem yazı tipi kullanılıyor', fontError);
    }
  }, [fontError]);
  const fontsPending = !fontsLoaded && !fontError;

  // Bildirime dokunulduysa, uygulama ekranları açılınca ilgili ekrana gidilir (GNL-7.3-T2).
  useNotificationNavigation(oturum !== null && !yukleniyor && !fontsPending);

  // Kayıtlı oturum telefondan okunurken ya da yazı tipi yüklenirken giriş ekranı bir an görünüp kaybolmasın.
  if (yukleniyor || fontsPending) {
    return (
      <View style={styles.yukleniyor}>
        <ActivityIndicator color={RENK.metin} />
      </View>
    );
  }

  const girisVar = oturum !== null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: RENK.zemin } }}>
      <Stack.Protected guard={girisVar}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create-record" />
        <Stack.Screen name="my-records/[id]" />
        <Stack.Screen name="my-records/edit/[id]" />
        <Stack.Screen name="period-summary" />
        <Stack.Screen name="gains" />
        <Stack.Screen name="day-tasks" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="notification-settings" />
        <Stack.Screen name="account-settings" />
        <Stack.Screen name="live-share" />
        <Stack.Screen name="scan" />
        {/* R · T-21: lider tablosu, Profil'deki seri rozetinden açılır. */}
        <Stack.Screen name="leaderboard" />
        {/* Talep formu ve talep detayı, sekme çubuğunun üstünde açılır. */}
        <Stack.Screen name="requests/new" />
        <Stack.Screen name="requests/[id]" />
        <Stack.Screen name="requests/edit/[id]" />
        {/* Stüdyo rezervasyon isteği (R · T-18): plandaki boş dilimden açılır. */}
        <Stack.Screen name="studio-booking" />
      </Stack.Protected>
      <Stack.Protected guard={!girisVar}>
        <Stack.Screen name="giris/index" />
        <Stack.Screen name="giris/kod" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1 },
  yukleniyor: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.zemin,
  },
});