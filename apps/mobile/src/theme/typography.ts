import type { TextStyle } from 'react-native';

import { FONT } from './fonts';

// Yazı kademeleri (Tasarım sistemi v1, §1; el yazısı `hand` kademesi Caveat eklenmediği için yok). Ekranlar boyut ve kalınlığı tek tek yazmak yerine bunları kullanır:
//
//   title: { ...TYPE.title, color: RENK.metin }
//
// Satır yüksekliği oran olarak verilmiş (1.15 gibi); React Native piksel istediği için burada çarpılmış hâli durur.
// Başka kademe eklenmez; gerekiyorsa önce tasarım sistemi güncellenir.

const step = (fontFamily: string, fontSize: number, ratio: number, extra?: TextStyle): TextStyle => ({
  fontFamily,
  fontSize,
  lineHeight: Math.round(fontSize * ratio),
  ...extra,
});

export const TYPE = {
  /** 44 · 900 · Kapak, kutlama */
  display: step(FONT.black, 44, 1.05),
  /** 30 · 900 · Ekran başlığı (Bugün, Topluluk…) */
  title: step(FONT.black, 30, 1.15),
  /** 22 · 900 · Bölüm başlığı, büyük kart başlığı */
  section: step(FONT.black, 22, 1.25),
  /** 17 · 700 · Kart başlığı, liste satırı başlığı */
  bodyL: step(FONT.bold, 17, 1.4),
  /** 15 · 400 · Gövde metni */
  body: step(FONT.regular, 15, 1.45),
  /** 13 · 700 · Tarih, squad, ikincil bilgi */
  meta: step(FONT.bold, 13, 1.35),
  /** 11 · 900 · BÜYÜK HARF, harf aralığı .06em · Bölüm etiketi, durum etiketi */
  label: step(FONT.black, 11, 1.2, { letterSpacing: 11 * 0.06, textTransform: 'uppercase' }),
} as const satisfies Record<string, TextStyle>;

export type TypeStep = keyof typeof TYPE;
