// 10 · GNL-4.7-T1 (revize 20 Aralık): Profil kapağı "squad renginde". Veritabanında squad rengi yok (ortak.squads yalnız
// key ve ad tutar); renk squad key'indeki sıra numarasından (squad-01 → 1) uygulamada sabit bir paletten seçilir.
// Palet geçicidir: renkleri Sueda'nın tasarımı kesinleştirince buradan değiştir. Supabase'e bağlı değil (birim testi var).

export type SquadColor = { cover: string; coverDark: string };

export const SQUAD_PALETTE: readonly SquadColor[] = [
  { cover: '#FFC27A', coverDark: '#F07C1A' }, // turuncu (marka)
  { cover: '#9CC9FF', coverDark: '#3F83E0' }, // mavi
  { cover: '#A8E0B9', coverDark: '#2F9E5B' }, // yeşil
  { cover: '#D9B8FF', coverDark: '#8A4FE0' }, // mor
  { cover: '#FFB3C1', coverDark: '#E04F72' }, // pembe
  { cover: '#8EDDD6', coverDark: '#1F9A92' }, // turkuaz
];

/** Squad bilinmiyorsa (squad'ı olmayan kişi) marka turuncusu. */
export const DEFAULT_SQUAD_COLOR: SquadColor = SQUAD_PALETTE[0];

/** "squad-03" → 3. Sayı yoksa ad aynı yoldan denenir ("Squad 03"); hiçbiri yoksa null. */
export function squadNumber(key: string | null, name: string | null): number | null {
  for (const text of [key, name]) {
    const match = text?.match(/(\d+)\s*$/);
    if (match) return Number(match[1]);
  }
  return null;
}

export function squadColorOf(key: string | null, name: string | null): SquadColor {
  const number = squadNumber(key, name);
  if (number === null || number < 1) return DEFAULT_SQUAD_COLOR;
  return SQUAD_PALETTE[(number - 1) % SQUAD_PALETTE.length];
}
