// GEÇİCİ ÖRNEK VERİ: Genel bakıştaki grafikler gerçek sorgulara bağlanana kadar bu sabitlerle çizilir.
// Ekranda "Örnek" etiketiyle işaretlidir. Gerçek veriye geçince bu dosya silinir ve OverviewPage'deki SAMPLE_* kullanımları
// kaldırılır. Gerçek veriyle çizilenler (açık talep sayısı, talep durumu, ekip kayıt oranı, dikkat gerektirenler) bu
// dosyayı kullanmaz.

/** Son 14 günün günlük kayıt sayısı (eskiden yeniye; hafta sonları düşük). */
export const SAMPLE_DAILY_ENTRIES = [31, 34, 36, 33, 38, 40, 14, 12, 37, 39, 35, 41, 38, 41];

export const SAMPLE_KPIS = {
  today: { value: 41, of: 52, delta: "%6", deltaLabel: "dünden", up: true, series: [34, 36, 35, 39, 40, 38, 41] },
  firstReply: { value: "5,3", unit: "saat", delta: "40 dk", deltaLabel: "daha hızlı", up: true, series: [7, 6.5, 6.2, 6, 5.8, 5.5, 5.3] },
  resolution: { value: "%86", unit: "30 gün", delta: "3 puan", deltaLabel: "artış", up: true, series: [78, 80, 81, 83, 84, 85, 86] },
} as const;
