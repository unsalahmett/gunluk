import { Appearance } from 'react-native';

// Uygulama yalnız açık temayla çizilir: renkler açık temaya göre sabit (giris/tema.ts), koyu tema henüz yok.
// app.json "userInterfaceStyle": "light" ve expo-system-ui bunu yerel build'de ayarlar; bu çağrı ayrıca uygulama
// açılırken (Expo Go dahil) temayı açığa kilitler.
//
// Neden (Testin Revizesi, ClickUp z8r3feacd7): Android'de telefon koyu temadayken uygulama arka plandan dönünce
// ekran kendiliğinden koyuya geçiyordu (Expo Go, Android, koyu tema). Android'in "force dark" özelliği açık
// temalı uygulamayı kendisi koyuya çevirebiliyor. Uygulamanın gece modu kapatılınca bu devreye girmez; iOS'ta da
// aynı kilit uygulanır. Koyu tema eklenirse bu dosya kaldırılır ve tema telefondan okunur.
export function lockLightTheme(): void {
  Appearance.setColorScheme('light');
}
