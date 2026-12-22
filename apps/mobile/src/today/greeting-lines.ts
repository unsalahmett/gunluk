// Bugün · selamlamanın altındaki cümle (R · T-04 revizesi, PO, 21 Aralık).
// Cümle saat dilimine göre seçilir (İstanbul saati); her dilimde 3 cümle sırayla gelir, rastgele değil. Dilimdeki ilk
// açılışta 1. cümle, sonraki açılışlarda 2. ve 3. cümle, sonra yeniden 1. cümle. Yeni dilime geçilince o dilimin
// 1. cümlesinden başlanır. Bu dosya React Native'e bağlı değil; sıranın saklanması GreetingSection'da.

export type GreetingSlot = 'morning' | 'day' | 'evening';

export const GREETING_LINES: Readonly<Record<GreetingSlot, readonly [string, string, string]>> = {
  // 05:00–11:00
  morning: ['Günaydın, bugün seni neler bekliyor?', 'Bugüne nasıl başladın?', 'Yeni bir gün, yeni bir adım.'],
  // 11:00–17:00
  day: ['Günün nasıl geçiyor?', 'Şu an nasıl hissediyorsun?', 'Her şey yolunda mı?'],
  // 17:00–05:00
  evening: ['İyi akşamlar, günün nasıl geçti?', 'Bugün kendine ne kattın?', 'Bugün sana ne ilham verdi?'],
};

/** İstanbul saatine (0–23) göre dilim. */
export function slotAt(hour: number): GreetingSlot {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'day';
  return 'evening';
}

/** Son gösterilen cümle: hangi dilimde, kaçıncı (0, 1, 2). */
export type GreetingTurn = { slot: GreetingSlot; index: number };

/** Bu açılışta gösterilecek cümle: aynı dilimde bir sonraki, dilim değiştiyse ya da ilk açılışsa dilimin ilki. */
export function nextTurn(previous: GreetingTurn | null, slot: GreetingSlot): GreetingTurn {
  if (previous && previous.slot === slot) return { slot, index: (previous.index + 1) % GREETING_LINES[slot].length };
  return { slot, index: 0 };
}

/** Saklanan değeri okur; bozuk ya da eski biçimdeyse yok sayılır (ilk açılış gibi davranılır). */
export function parseTurn(raw: string | null): GreetingTurn | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { slot, index } = value as { slot?: unknown; index?: unknown };
    if (slot !== 'morning' && slot !== 'day' && slot !== 'evening') return null;
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > 2) return null;
    return { slot, index };
  } catch {
    return null;
  }
}

/** İstanbul saati (0–23). Türkiye yaz saati uygulamıyor, UTC+3 sabit. */
export function istanbulHour(now: Date = new Date()): number {
  return (now.getUTCHours() + 3) % 24;
}
