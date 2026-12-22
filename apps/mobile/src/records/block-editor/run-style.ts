// Biçimli metin parçasının yazı stili: editörde ve kayıt detayında aynı çizim (10 · GNL-1.1-T2).
import type { TextStyle } from 'react-native';

import { FONT } from '../../theme/fonts';
import type { Marks } from './rich-text';

export function runStyle(marks: Marks): TextStyle {
  const family = marks.bold
    ? marks.italic
      ? 'Nunito_700Bold_Italic'
      : FONT.bold
    : marks.italic
      ? 'Nunito_400Regular_Italic'
      : FONT.regular;
  const lines = [marks.underline ? 'underline' : null, marks.strike ? 'line-through' : null].filter(Boolean).join(' ');
  return {
    fontFamily: family,
    textDecorationLine: (lines || 'none') as TextStyle['textDecorationLine'],
    // Alt çizgi rengi iOS'ta uygulanır; Android çizgiyi yazı renginde çizer.
    textDecorationColor: marks.underline ?? undefined,
  };
}
