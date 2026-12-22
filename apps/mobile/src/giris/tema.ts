// Uygulamanın renkleri (Tasarım sistemi v1, §2: defter kavramı, açık tema).
//
// İki kısım var:
//  1. Sistemin adlarıyla yeni tokenlar (paper, card, ink…). Yeni kod bunları kullanır.
//  2. Eski adlar (zemin, metin, vurgu…). Ekranlar bu adlarla yazılı olduğu için korunur, değerleri sistemin
//     karşılığına çevrildi. Ekran task'larında eski adlar sırayla yeni adlara geçer.
//
// Kurallar: accent günün tek ana eylemidir. Gradyan yalnız fotoğraf yer tutucularında kullanılır; arka plan yıkaması
// ve gradyan düğme yoktur.

const SYSTEM = {
  /** Zemin (noktalı kâğıt). */
  paper: '#F6EEDF',
  /** Kart. */
  card: '#FFFDF8',
  /** Çizgi, kenar. */
  rule: '#E5D8C3',
  /** Ana metin, koyu düğme. */
  ink: '#221F1C',
  /** İkincil metin. */
  soft: '#6B6259',
  /** Üçüncül metin, pasif simge. */
  faint: '#8C8173',
  /** Günün tek ana eylemi. */
  accent: '#FFB347',
  /** Vurgu metni (accent üstünde ya da bağlantı). */
  aink: '#A85600',
  /** Mühür, yol. */
  navy: '#2E2A6B',
  /** Bant. */
  tape: '#F3DC93',
  /** Canlı, okunmamış. */
  live: '#E0453A',
  /** Başarı. */
  ok: '#1F8455',
  /** Hata, iptal. */
  err: '#C8442F',
  /** Pasif düğme. */
  disabled: '#E6DCCB',
} as const;

/** Kayıt türü renkleri: [ana renk, açık zemin]. */
export const TUR_RENK = {
  interaction: { ana: '#7C5CE0', acik: '#ECE5FF' },
  experience: { ana: '#1F8455', acik: '#DDF2E5' },
  work_done: { ana: '#2F6FD0', acik: '#E0EBFB' },
} as const;

/** Squad renkleri. */
export const SQUAD_RENK = {
  gunluk: '#F28A1E',
  degerlendirme360: '#7C5CE0',
  marketplace: '#23935F',
  programIzleme: '#2F6FD0',
} as const;

export const RENK = {
  ...SYSTEM,
  // Eski adlar → sistem karşılıkları.
  zemin: SYSTEM.paper,
  yuzey: SYSTEM.card,
  metin: SYSTEM.ink,
  ikincil: SYSTEM.soft,
  kenar: SYSTEM.rule,
  // Etkileşimli sınırlar (alan, ikon düğmesi) için 3:1 kontrast gerekir (WCAG 1.4.11): faint, card üstünde ~3,7:1.
  borderStrong: SYSTEM.faint,
  bgMuted: SYSTEM.disabled,
  vurgu: SYSTEM.accent,
  baglanti: SYSTEM.aink,
  hata: SYSTEM.err,
  hataZemin: '#F8E1DC',
  /** Accent'in açık tonu (yumuşak rozet, seçili satır zemini). */
  yumusak: '#FFEFD6',
  turuncuAcik: SYSTEM.accent,
  turuncuKoyu: SYSTEM.accent,
  /** Accent düğmenin içindeki yazı ve ikon (ink, accent üstünde ~10:1). */
  turuncuUstu: SYSTEM.ink,
  gunlukVurgu: SYSTEM.aink,
  pasifIkon: SYSTEM.soft,
  cizgi: SYSTEM.rule,
  // Eski arka plan ışıkları; zemin artık düz kâğıt, ışık yok.
  isikSag: SYSTEM.paper,
  isikSol: SYSTEM.paper,
} as const;
