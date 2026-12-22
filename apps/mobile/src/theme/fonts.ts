// Uygulamanın yazı tipi: Nunito (Tasarım sistemi v1, §1'den yalnız yazı tipi alındı; renk ve bileşenler şimdiki
// tasarımda kalır). Kökte (_layout.tsx) expo-font ile yüklenir. Yalnız üç kalınlık: 400 · 700 · 900.
// El yazısı (Caveat) eklenmedi: kullanan ekran yok; gerekirse o zaman eklenir.
//
// Paketin kökünden değil, her dosyanın kendi yolundan içe aktarılır: kök dosya (index.js) ailenin bütün
// kalınlıklarını (Nunito'da 16 dosya) uygulamaya katar. Böyle yalnız kullanılan 3 dosya paketlenir.
//
// React Native'de özel yazı tipinin her kalınlığı ayrı bir aile adıyla yüklenir; fontWeight tek başına kalın
// dosyayı seçmez (Android'de sahte kalınlık çizer). Bu yüzden kalınlık aile adıyla verilir; ekranlar ya FONT'u
// ya da AppText'in fontWeight çevirisini kullanır (ui/AppText.tsx). Hazır kademeler: theme/typography.ts.
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
// İtalik yalnız kayıt editöründe ve kayıt detayında biçimli metin için (10 · GNL-1.1-T2, PO kararı 21 Aralık).
import { Nunito_400Regular_Italic } from '@expo-google-fonts/nunito/400Regular_Italic';
import { Nunito_700Bold_Italic } from '@expo-google-fonts/nunito/700Bold_Italic';

/** useFonts'a verilen dosyalar; anahtarlar aile adı olarak kaydedilir. */
export const FONT_FILES = {
  Nunito_400Regular,
  Nunito_700Bold,
  Nunito_900Black,
  Nunito_400Regular_Italic,
  Nunito_700Bold_Italic,
};

/**
 * Stillerde fontFamily olarak kullanılacak adlar.
 * Sistemde 500 ve 600 yok: eski `medium` 400'e, `semibold` 700'e düşer. Böylece mevcut ekranlar bozulmadan
 * üç kalınlığa iner; yeni kodda regular, bold ve black kullanılır.
 */
export const FONT = {
  regular: 'Nunito_400Regular',
  medium: 'Nunito_400Regular',
  semibold: 'Nunito_700Bold',
  bold: 'Nunito_700Bold',
  black: 'Nunito_900Black',
} as const satisfies Record<string, keyof typeof FONT_FILES>;
