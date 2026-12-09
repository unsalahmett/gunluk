// Uygulamanın yazı tipi: Plus Jakarta Sans (Son ekranlar tasarımı). Kökte (_layout.tsx) expo-font ile yüklenir.
//
// React Native'de özel yazı tipinin her kalınlığı ayrı bir aile adıyla yüklenir; fontWeight tek başına kalın
// dosyayı seçmez (Android'de sahte kalınlık çizer). Bu yüzden kalınlık fontWeight ile değil, aile adıyla verilir:
//
//   title: { fontFamily: FONT.bold, fontSize: 17 }      // fontWeight: '700' yerine
//   body:  { fontFamily: FONT.regular, fontSize: 15 }
//
// Tasarımda kullanılan kalınlıklar: 400, 500, 600, 700.
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';

/** useFonts'a verilen dosyalar; anahtarlar aile adı olarak kaydedilir. */
export const FONT_FILES = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
};

/** Stillerde fontFamily olarak kullanılacak adlar. */
export const FONT = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const satisfies Record<string, keyof typeof FONT_FILES>;
