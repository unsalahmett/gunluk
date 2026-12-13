// 08 · GNL-5.3-T3 · Metin tam olarak tek bir emoji mi? Veritabanındaki gunluk.is_single_emoji ile aynı kural
// (divizyon-veri 20261211113000_gunluk_kayit_tepkileri.sql); istemci yalnız erken uyarı için kullanır, asıl kontrol
// veritabanında. Kural değişirse iki yer birlikte değişir.
//
// Kabul: bayrak (iki bölgesel gösterge), tuş başlığı (0-9 # * + FE0F + 20E3), resimli karakter + isteğe bağlı
// varyasyon seçici, ten rengi ve etiket dizisi; bunların ZWJ (200D) ile bağlanmış dizisi.
// Ret: harf, rakam, boşluk, noktalama, iki ayrı emoji, emoji + metin, tek başına ten rengi.

const ZWJ = 0x200d;
const VS16 = 0xfe0f;
const VS15 = 0xfe0e;
const KEYCAP = 0x20e3;
const TAG_END = 0xe007f;

const isRegionalIndicator = (c: number) => c >= 0x1f1e6 && c <= 0x1f1ff;
const isSkinTone = (c: number) => c >= 0x1f3fb && c <= 0x1f3ff;
const isTag = (c: number) => c >= 0xe0020 && c <= 0xe007e;
const isKeycapBase = (c: number) => c === 0x23 || c === 0x2a || (c >= 0x30 && c <= 0x39);

const SINGLE_PICTOGRAPHS = new Set([0xa9, 0xae, 0x203c, 0x2049, 0x2122, 0x2139, 0x24c2, 0x3030, 0x303d, 0x3297, 0x3299]);
const PICTOGRAPH_RANGES: readonly [number, number][] = [
  [0x2194, 0x21aa],
  [0x231a, 0x23ff],
  [0x25aa, 0x25fe],
  [0x2600, 0x27bf],
  [0x2934, 0x2935],
  [0x2b05, 0x2b55],
  [0x1f000, 0x1faff],
  [0x1fb00, 0x1fffd],
];

function isPictograph(c: number): boolean {
  if (isSkinTone(c)) return false;
  return SINGLE_PICTOGRAPHS.has(c) || PICTOGRAPH_RANGES.some(([from, to]) => c >= from && c <= to);
}

export function isSingleEmoji(text: string | null | undefined): boolean {
  if (!text) return false;
  const cps = Array.from(text, (ch) => ch.codePointAt(0) ?? 0);
  const n = cps.length;
  if (n > 32) return false;
  let i = 0;

  for (;;) {
    if (i >= n) return false; // ZWJ'den sonra öğe yok
    const c = cps[i];

    if (isRegionalIndicator(c)) {
      if (i + 1 >= n || !isRegionalIndicator(cps[i + 1])) return false;
      i += 2;
    } else if (isKeycapBase(c)) {
      i += 1;
      if (cps[i] === VS16) i += 1;
      if (cps[i] !== KEYCAP) return false;
      i += 1;
    } else if (isPictograph(c)) {
      i += 1;
      if (cps[i] === VS16 || cps[i] === VS15) i += 1;
      if (i < n && isSkinTone(cps[i])) i += 1;
      if (cps[i] === VS16) i += 1;
      if (i < n && isTag(cps[i])) {
        while (i < n && isTag(cps[i])) i += 1;
        if (cps[i] !== TAG_END) return false;
        i += 1;
      }
    } else {
      return false;
    }

    if (i >= n) return true;
    if (cps[i] !== ZWJ) return false; // ikinci emoji ya da emojiden sonra metin
    i += 1;
  }
}
