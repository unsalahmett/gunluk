// Uygulamanın metin bileşenleri: react-native'in Text ve TextInput'u gibi çalışır, ek olarak yazı tipini (Nunito)
// kalınlığa göre seçer. Özel yazı tipinde fontWeight tek başına doğru dosyayı seçmez (theme/fonts.ts); bu yüzden
// stildeki fontWeight burada aile adına çevrilir. Böylece ekranlar `fontWeight: '700'` yazmaya devam eder ve
// yazı tipi her yerde aynı olur. Stilde fontFamily açıkça verilmişse ona dokunulmaz.
import { createContext, useContext, type ComponentProps } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput, type TextProps } from 'react-native';

import { FONT } from '../theme/fonts';

// İç içe Text'te dış metnin kalınlığı iç metne geçer; kalınlığı belirtilmeyen iç metne aile verilmez.
const InsideText = createContext(false);

function familyFor(weight: unknown): string {
  switch (String(weight)) {
    // Tasarım sisteminde yalnız 400 · 700 · 900 var; aradaki değerler en yakın kalınlığa düşer.
    case '800':
    case '900':
      return FONT.black;
    case '600':
    case '700':
    case 'bold':
      return FONT.bold;
    default:
      return FONT.regular;
  }
}

function withFont(style: TextProps['style'], inherit: boolean) {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return flat;
  const { fontWeight, ...rest } = flat;
  if (fontWeight === undefined && inherit) return rest;
  return { ...rest, fontFamily: familyFor(fontWeight) };
}

export default function Text({ style, children, ...props }: TextProps) {
  const inherit = useContext(InsideText);
  return (
    <NativeText {...props} style={withFont(style, inherit)}>
      <InsideText.Provider value>{children}</InsideText.Provider>
    </NativeText>
  );
}

export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  return <NativeTextInput {...props} style={withFont(style, false)} />;
}
