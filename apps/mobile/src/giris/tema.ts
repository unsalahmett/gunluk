// Giriş ekranı tasarımındaki renkler (Divizyon markası, açık tema).
// Uygulama genelinde ortak bir tema dosyası kurulunca buraya taşınır.
export const RENK = {
  zemin: '#FEFEFE',
  yuzey: '#FFFFFF',
  metin: '#212121',
  ikincil: '#60697B',
  kenar: '#C9CDD6',
  // Tasarım sistemi `--color-border-strong`: alan ve ikon butonu gibi etkileşimli sınırlar (3,1:1, WCAG 1.4.11).
  // `kenar` (1,3:1) yalnızca dekoratif ayırıcıda kullanılır.
  borderStrong: '#8C93A1',
  // Tasarım sistemi `--color-bg-muted`: segmentin arkası, iskelet kart, görsel zemini.
  bgMuted: '#EDEFF4',
  vurgu: '#FAB758',
  baglanti: '#8A5300',
  hata: '#A3323B',
  hataZemin: '#FCE6E7',
  yumusak: '#FFF1DC',
  // Yeni arayüz (docs/tasarim/design-rules.md §2): turuncu cam ve arka plan ışıkları.
  /** Turuncu cam degradesinin açık ucu. */
  turuncuAcik: '#FFB860',
  /** Turuncu cam degradesinin koyu ucu, sayaç rozeti, sekme çizgisi. */
  turuncuKoyu: '#F07C1A',
  /** Turuncu düğmenin içindeki yazı ve ikon (kontrast ≥ 4,5:1). */
  turuncuUstu: '#1F1300',
  /** Günlük sekmesi seçili değilken yazı ve ikon. */
  gunlukVurgu: '#C25E0A',
  /** Seçili olmayan alt bar sekmeleri. */
  pasifIkon: '#4A5262',
  /** Ayraçlar. */
  cizgi: '#E3E6ED',
  /** Camın kırılması görünsün diye ekran arkasındaki yumuşak ışıklar. */
  isikSag: '#FFE2BD',
  isikSol: '#E6E9FF',
} as const;
