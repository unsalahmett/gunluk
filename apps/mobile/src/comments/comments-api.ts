// R · T-13 · Kayıt yorumlarını okuma ve yazma (gunluk.entry_comments, divizyon-veri #324).
// Yetki veritabanında: kaydı görebilen okur; kişi yalnız kendi adına yazar, 15 dk içinde düzenler, kendi yorumunu
// siler; pasif kişi yazamaz; yayından kaldırılan kaydın yorumları gelmez. user_id istemciden gönderilmez.
// Başkasının yorumunu arayüzde gizleyerek "silme" yok: silme yalnız gunluk.delete_entry_comment ile.

import { fetchAvatarUrls } from '../avatar/avatar-urls';
import { fullNameOf, initialsOf } from '../lib/person-name';
import { supabase } from '../lib/supabase';
import { sortComments, type CommentAuthor, type CommentRow, type EntryComment } from './comment-rules';

const COLUMNS = 'id, user_id, body, created_at, edited_at';

type UserRow = { id: string; name: string; surname: string; avatar_url: string | null };

function comments() {
  return supabase.schema('gunluk').from('entry_comments');
}

/** Satırlar ve kişilerden ekran listesi: eskiden yeniye. Bulunamayan kişi için ad null, baş harf "?". */
export function toEntryComments(
  rows: readonly CommentRow[],
  users: readonly UserRow[],
  avatarUrls: ReadonlyMap<string, string>,
): EntryComment[] {
  const byId = new Map(users.map((user) => [user.id, user]));
  return sortComments(
    rows.map((row) => {
      const user = byId.get(row.user_id);
      const avatarPath = user?.avatar_url ?? null;
      return {
        id: row.id,
        userId: row.user_id,
        body: row.body,
        createdAt: row.created_at,
        editedAt: row.edited_at,
        author: {
          name: user ? fullNameOf(user.name, user.surname) : null,
          initials: user ? initialsOf(user.name, user.surname) : '?',
          avatarUrl: avatarPath ? (avatarUrls.get(avatarPath) ?? null) : null,
        },
      };
    }),
  );
}

/** Kişilerin ad ve profil resimleri (tek istek + tek imzalama). Resim ek bilgidir: imza alınamazsa baş harfler. */
async function fetchAuthors(userIds: readonly string[]): Promise<{ users: UserRow[]; avatarUrls: Map<string, string> }> {
  if (userIds.length === 0) return { users: [], avatarUrls: new Map() };
  const { data, error } = await supabase
    .schema('ortak')
    .from('users')
    .select('id, name, surname, avatar_url')
    .in('id', [...new Set(userIds)])
    .overrideTypes<UserRow[], { merge: false }>();
  if (error) throw error;
  const avatarUrls = await fetchAvatarUrls(data.map((user) => user.avatar_url));
  return { users: data, avatarUrls };
}

/** Yazma alanındaki ve iyimser satırdaki kişi: oturumdaki kişinin adı, baş harfleri ve profil resmi. */
export async function fetchCommentAuthor(userId: string): Promise<CommentAuthor> {
  const { users, avatarUrls } = await fetchAuthors([userId]);
  const user = users[0];
  if (!user) return { name: null, initials: '?', avatarUrl: null };
  return {
    name: fullNameOf(user.name, user.surname),
    initials: initialsOf(user.name, user.surname),
    avatarUrl: user.avatar_url ? (avatarUrls.get(user.avatar_url) ?? null) : null,
  };
}

/** Kaydın yorumları, eskiden yeniye. Hata fırlatır; ekran "Tekrar dene" gösterir. */
export async function fetchComments(entryId: string): Promise<EntryComment[]> {
  const { data, error } = await comments()
    .select(COLUMNS)
    .eq('entry_id', entryId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .overrideTypes<CommentRow[], { merge: false }>();
  if (error) throw error;
  const { users, avatarUrls } = await fetchAuthors(data.map((row) => row.user_id));
  return toEntryComments(data, users, avatarUrls);
}

/**
 * Yorum yazar. Kimliği istemci üretir (iyimser satır sunucudakiyle aynı kimliği taşısın); dönen satır sunucunun
 * created_at'ini taşır. Hata fırlatır; çağıran iyimser satırı geri alır.
 */
export async function addComment(entryId: string, id: string, body: string): Promise<CommentRow> {
  const { data, error } = await comments()
    .insert({ id, entry_id: entryId, body })
    .select(COLUMNS)
    .single<CommentRow>();
  if (error) throw error;
  return data;
}

/** Düzenleme süresi (15 dk) geçmiş ya da yorum artık yoksa. */
export class CommentEditClosedError extends Error {
  constructor() {
    super('Yorum düzenlenemedi: süre geçmiş ya da yorum silinmiş');
    this.name = 'CommentEditClosedError';
  }
}

/**
 * Kendi yorumunu düzenler. Süre geçtiyse RLS satırı göstermez, güncelleme 0 satır döner: CommentEditClosedError.
 */
export async function editComment(id: string, body: string): Promise<CommentRow> {
  const { data, error } = await comments()
    .update({ body })
    .eq('id', id)
    .select(COLUMNS)
    .overrideTypes<CommentRow[], { merge: false }>();
  if (error) throw error;
  const row = data[0];
  if (!row) throw new CommentEditClosedError();
  return row;
}

/** Kendi yorumunu siler (yumuşak silme). Yorum yoksa ya da başkasınınsa veritabanı P0002 döner. */
export async function deleteComment(id: string): Promise<void> {
  const { error } = await supabase.schema('gunluk').rpc('delete_entry_comment', { p_comment_id: id });
  if (error) throw error;
}
