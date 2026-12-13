// 10 · GNL-5.4-T1 · Bir kayda kimin hangi tepkiyi bıraktığı. Kaydı okuyabilen herkes görür (AC2): yetki RLS'te
// (gunluk.entry_reactions: kaydı okuyan tepkileri okur; ortak.users adları). Liste her açılışta yeniden okunur;
// tepkisini geri alan kişi listede olmaz (AC3).

import { fullNameOf } from '../lib/person-name';
import { supabase } from '../lib/supabase';

export type Reactor = {
  userId: string;
  /** Ad soyad; ortak.users'ta bulunamazsa null (ekran yedek ad gösterir). */
  name: string | null;
  emoji: string;
  createdAt: string;
};

type ReactionRow = { user_id: string; emoji: string; created_at: string };
type UserRow = { id: string; name: string; surname: string };

/** Satırlar ve adlardan liste: en yeni tepki üstte; eşit zamanlarda sıra sabit (kullanıcı kimliğine göre). */
export function toReactors(rows: readonly ReactionRow[], users: readonly UserRow[]): Reactor[] {
  const names = new Map(users.map((user) => [user.id, fullNameOf(user.name, user.surname)]));
  return [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.user_id.localeCompare(b.user_id))
    .map((row) => ({
      userId: row.user_id,
      name: names.get(row.user_id) ?? null,
      emoji: row.emoji,
      createdAt: row.created_at,
    }));
}

/** Kaydın tepki bırakanları. Hata fırlatır; ekran mesaj gösterir. */
export async function fetchReactors(entryId: string): Promise<Reactor[]> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('entry_reactions')
    .select('user_id, emoji, created_at')
    .eq('entry_id', entryId)
    .order('created_at', { ascending: false })
    .overrideTypes<ReactionRow[], { merge: false }>();
  if (error) throw error;
  if (data.length === 0) return [];

  const userIds = [...new Set(data.map((row) => row.user_id))];
  const users = await supabase
    .schema('ortak')
    .from('users')
    .select('id, name, surname')
    .in('id', userIds)
    .overrideTypes<UserRow[], { merge: false }>();
  if (users.error) throw users.error;

  return toReactors(data, users.data);
}
