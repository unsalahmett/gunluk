import { nextReaction, type ReactionCount, type ReactionState } from '../reactions/reaction-state';
import { supabase } from '../lib/supabase';
import type { LivePost } from './live-store';

/**
 * Anlık Akış paylaşımlarına tepki (Tasarım sistemi v1 §7: "Anlık Akış kartında yalnız tepki kalır", yorum yok).
 * Tepkiler `gunluk.set_live_reaction` ile yazılır; paylaşım satırı ilk durumu getirir (ek istek yok).
 * Kişi bir paylaşıma tek tepki bırakır: başka emoji değiştirir, aynı emoji geri alır.
 */
export const LIVE_REACTIONS = ['👍', '❤️', '🎉', '👏'] as const;

/** Veritabanından gelen tepki özeti: emoji -> sayı. */
export type LiveReactionCounts = Record<string, number>;

/** Sunucu özetinden durum: bilinen emojiler sabit sırada, diğerleri sonra. */
export function reactionStateOf(counts: LiveReactionCounts, mine: string | null): ReactionState {
  const order = (emoji: string) => {
    const index = (LIVE_REACTIONS as readonly string[]).indexOf(emoji);
    return index === -1 ? LIVE_REACTIONS.length : index;
  };
  const list: ReactionCount[] = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([emoji, count]) => ({ emoji, count }))
    .sort((a, b) => order(a.emoji) - order(b.emoji));
  return { counts: list, mine };
}

// Tepki verilince paylaşım nesnesi eskir; yeni durum, hangi eski duruma karşı geldiğiyle birlikte tutulur.
// Liste yeniden yüklenince paylaşım yeni nesne olur ve sunucudaki güncel durum geçerli kalır.
const latest = new Map<string, { base: ReactionState; state: ReactionState }>();

/** Paylaşımın güncel tepki durumu (bu oturumda verilen tepki dahil). */
export function liveReactionsOf(post: LivePost): ReactionState {
  const known = latest.get(post.id);
  return known && known.base === post.reactions ? known.state : post.reactions;
}

type RpcRow = { reactions: LiveReactionCounts | null; my_reaction: string | null };

/** Dokunulan emojiyi uygular (aynı emoji geri alır, başka emoji değiştirir) ve sunucunun döndürdüğü yeni durumu verir. */
export async function toggleLiveReaction(post: LivePost, emoji: string): Promise<ReactionState> {
  const current = liveReactionsOf(post);
  const next = nextReaction(current.mine, emoji);
  const { data, error } = await supabase.schema('gunluk').rpc('set_live_reaction', { p_post_id: post.id, p_emoji: next });
  if (error) throw error;
  const row = ((data ?? []) as RpcRow[])[0];
  if (!row) throw new Error('Tepki yanıtı boş');
  const state = reactionStateOf(row.reactions ?? {}, row.my_reaction);
  latest.set(post.id, { base: post.reactions, state });
  return state;
}
