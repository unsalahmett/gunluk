// Veritabanı zamanları (timestamptz, UTC) Türkiye saatiyle gösterilir. Türkiye 2016'dan beri yaz saati
// uygulamıyor: İstanbul her zaman UTC+3. Cihazın saat dilimine ve Intl desteğine bağlı kalmamak için elle hesaplanır.

const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

function istanbulIso(timestamp: string): string {
  const ms = Date.parse(timestamp);
  if (Number.isNaN(ms)) {
    throw new Error('Zaman okunamadı.');
  }
  return new Date(ms + ISTANBUL_OFFSET_MS).toISOString();
}

/** "2026-12-05T22:30:00+00:00" -> "2026-12-06" (İstanbul günü). */
export function istanbulDateOf(timestamp: string): string {
  return istanbulIso(timestamp).slice(0, 10);
}

/** "2026-12-06T11:05:00+00:00" -> "14:05" (İstanbul saati). */
export function istanbulTimeOf(timestamp: string): string {
  return istanbulIso(timestamp).slice(11, 16);
}

/** İstanbul'da bir ayın ilk gününün başlangıcı, UTC ISO olarak. month: 1-12. Aylık sorgu aralığı için. */
export function istanbulMonthStartUtc(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1) - ISTANBUL_OFFSET_MS).toISOString();
}

/** İstanbul'da bir günün başı ve ertesi günün başı, UTC ISO olarak ("2026-12-21" -> 20 Ara 21:00Z, 21 Ara 21:00Z). */
export function istanbulDayRangeUtc(date: string): { from: string; to: string } {
  const start = Date.parse(`${date}T00:00:00Z`) - ISTANBUL_OFFSET_MS;
  if (Number.isNaN(start)) {
    throw new Error('Tarih okunamadı.');
  }
  return { from: new Date(start).toISOString(), to: new Date(start + 24 * 60 * 60 * 1000).toISOString() };
}

/** İstanbul saatine göre gece mi (19.00–06.00)? Revize (Şükran, 22 Aralık): "Bugün" sekmesi gece ay gösterir. */
export function isIstanbulNight(timestamp: string): boolean {
  const hour = Number(istanbulTimeOf(timestamp).slice(0, 2));
  return hour >= 19 || hour < 6;
}
