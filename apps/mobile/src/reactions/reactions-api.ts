// 07 · GNL-5.3-T2 · Tepkileri okuma ve kaydetme (gunluk.entry_reactions, divizyon-veri GNL-5.3-T1).
// Yetki RLS'tedir: kaydı okuyan tepkileri okur; kişi yalnız kendi tepkisini yazar, pasif kişi yazamaz.
// user_id istemciden gönderilmez; veritabanı auth.uid() ile doldurur.

import { supabase } from '../lib/supabase';
import {
  buildReactionState,
  EMPTY_REACTIONS,
  reactionChange,
  type ReactionRow,
  type ReactionState,
} from './reaction-state';

const COLUMNS = 'entry_id, user_id, emoji, created_at';

type Row = ReactionRow & { entry_id: string };

/**
 * Kayıtların tepkileri tek istekle (akışın sayfası için; kart başına ayrı sorgu yok).
 * Tepki tablosu henüz yoksa ya da okunamazsa kayıtlar yine açılır: hata kaydedilir, tepkiler boş döner.
 */
export async function fetchReactions(entryIds: readonly string[], viewerId: string): Promise<Map<string, ReactionState>> {
  const result = new Map<string, ReactionState>();
  if (entryIds.length === 0) return result;
  try {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('entry_reactions')
      .select(COLUMNS)
      .in('entry_id', [...entryIds])
      .overrideTypes<Row[], { merge: false }>();
    if (error) throw error;
    const byEntry = new Map<string, Row[]>();
    for (const row of data) {
      const list = byEntry.get(row.entry_id);
      if (list) list.push(row);
      else byEntry.set(row.entry_id, [row]);
    }
    for (const id of entryIds) {
      const rows = byEntry.get(id);
      result.set(id, rows ? buildReactionState(rows, viewerId) : EMPTY_REACTIONS);
    }
  } catch (error) {
    console.error('Tepkiler yüklenemedi', error);
    for (const id of entryIds) result.set(id, EMPTY_REACTIONS);
  }
  return result;
}

/**
 * Kişinin bu kayıttaki tepkisini `current`tan `next`e taşır: ilk tepki eklenir, başka emoji güncellenir,
 * null geri alır (siler). Hata fırlatır; çağıran iyimser güncellemeyi geri alır.
 * upsert kullanılmaz: çakışmada gönderilen bütün kolonları (entry_id dahil) günceller, istemcinin ise yalnız emoji
 * kolonunu güncelleme izni var (divizyon-veri GNL-5.3-T1).
 */
export async function saveMyReaction(
  entryId: string,
  viewerId: string,
  current: string | null,
  next: string | null,
): Promise<void> {
  const table = supabase.schema('gunluk').from('entry_reactions');
  const change = reactionChange(current, next);
  if (change === 'none') return;
  if (change === 'delete') {
    const { error } = await table.delete().eq('entry_id', entryId).eq('user_id', viewerId);
    if (error) throw error;
    return;
  }
  if (current === null) {
    const { error } = await table.insert({ entry_id: entryId, emoji: next });
    if (error) throw error;
    return;
  }
  // RLS başkasının satırını göstermez; eşleşme yoksa (ör. tepki başka cihazdan silinmiş) hata sayılır.
  const { data, error } = await table
    .update({ emoji: next })
    .eq('entry_id', entryId)
    .eq('user_id', viewerId)
    .select('entry_id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Değiştirilecek tepki bulunamadı');
}
