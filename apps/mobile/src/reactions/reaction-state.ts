// 07 · GNL-5.3-T2 · Tepki çubuğunun durumu. Ağ ve React'ten bağımsız saf fonksiyonlar: kart ve detay aynı kuralı
// kullanır. Veritabanı kuralı divizyon-veri'de (gunluk.entry_reactions, GNL-5.3-T1): kişi bir kayda tek tepki
// bırakır; başka emoji seçince tepkisi değişir, aynı emojiye tekrar dokununca geri alınır (AC2).

/** Kart ve detaydaki hızlı tepkiler. "+" (GNL-5.3-T3) bunların dışındaki emojiler içindir. */
export const QUICK_REACTIONS = ['👍', '❤️', '🎉', '👏', '✅', '❌'] as const;

export type ReactionCount = { emoji: string; count: number };

/** Bir kaydın tepkileri: emoji başına sayı (oturumdaki kişininki dahil) ve kişinin kendi tepkisi. */
export type ReactionState = {
  /** İlk bırakılma sırasıyla; aynı sayıdakiler bu sırada kalır. */
  counts: ReactionCount[];
  /** Oturumdaki kişinin tepkisi; yoksa null. */
  mine: string | null;
};

export const EMPTY_REACTIONS: ReactionState = { counts: [], mine: null };

export type ReactionRow = { user_id: string; emoji: string; created_at: string };

/** Tablo satırlarından durum: emojiler ilk bırakılma sırasıyla gruplanır. */
export function buildReactionState(rows: readonly ReactionRow[], viewerId: string): ReactionState {
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const counts: ReactionCount[] = [];
  let mine: string | null = null;
  for (const row of sorted) {
    const existing = counts.find((item) => item.emoji === row.emoji);
    if (existing) {
      existing.count += 1;
    } else {
      counts.push({ emoji: row.emoji, count: 1 });
    }
    if (row.user_id === viewerId) {
      mine = row.emoji;
    }
  }
  return { counts, mine };
}

/** Dokunulan emojiden sonra kişinin tepkisi: aynı emoji geri alır (null), başka emoji değiştirir. */
export function nextReaction(current: string | null, tapped: string): string | null {
  return current === tapped ? null : tapped;
}

/** Kişinin tepkisi `next` olunca durum (iyimser güncelleme): eski emojiden bir düşer, yenisine bir eklenir. */
export function withMyReaction(state: ReactionState, next: string | null): ReactionState {
  if (state.mine === next) {
    return state;
  }
  let counts = state.counts.map((item) => ({ ...item }));
  if (state.mine !== null) {
    counts = counts
      .map((item) => (item.emoji === state.mine ? { ...item, count: item.count - 1 } : item))
      .filter((item) => item.count > 0);
  }
  if (next !== null) {
    const existing = counts.find((item) => item.emoji === next);
    if (existing) {
      existing.count += 1;
    } else {
      counts.push({ emoji: next, count: 1 });
    }
  }
  return { counts, mine: next };
}

/** Kaydetme işlemi: tepki yoksa ve gelmiyorsa bir şey yapılmaz; null'a geçiş silme, diğerleri ekle-ya-da-değiştir. */
export function reactionChange(current: string | null, next: string | null): 'none' | 'upsert' | 'delete' {
  if (current === next) return 'none';
  return next === null ? 'delete' : 'upsert';
}

/** Gösterim sırası: çok bırakılan önde; eşitlikte ilk bırakılan önde (sıralama kararlı). */
export function sortedCounts(state: ReactionState): ReactionCount[] {
  return [...state.counts].sort((a, b) => b.count - a.count);
}

/** Toplam tepki sayısı (ekran okuyucu etiketi için). */
export function totalReactions(state: ReactionState): number {
  return state.counts.reduce((sum, item) => sum + item.count, 0);
}
