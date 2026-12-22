// R · T-13 · Kayıt yorumlarının cihazdaki kuralları. Asıl kurallar veritabanında (divizyon-veri #324,
// gunluk.entry_comments): metin sınırı, 15 dk düzenleme, yalnız kendi yorumunu silme, pasif kişi yazamaz.
// Buradakiler yalnız ekranı yönlendirir (düğmeyi göster/gizle, etiket, renk); sunucunun reddi her zaman geçerlidir.
// Saf fonksiyonlar: cihaz ve veritabanı gerekmez, birim testi comment-rules.test.ts.

/** gunluk.entry_comments.body sınırı (entry_comments_body_max); Sueda'nın tasarımındaki yazma alanıyla aynı. */
export const COMMENT_MAX_LENGTH = 500;

/** Kişi yorumunu yazdıktan sonra bu süre içinde düzenler (PO kararı, 21 Aralık; veritabanı politikası da 15 dk). */
export const COMMENT_EDIT_WINDOW_MS = 15 * 60 * 1000;

export type CommentRow = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
};

export type CommentAuthor = {
  /** Ad soyad; bulunamazsa null (ekran yedek ad gösterir). */
  name: string | null;
  /** Avatar baş harfleri. */
  initials: string;
  /** Profil resminin imzalı adresi; yoksa null (baş harfler gösterilir). */
  avatarUrl: string | null;
};

export type EntryComment = {
  id: string;
  userId: string;
  body: string;
  createdAt: string;
  /** Doluysa "Düzenlendi" gösterilir. */
  editedAt: string | null;
  author: CommentAuthor;
};

/** Balonun rengi: kişinin kendi yorumu, kayıt sahibinin yorumu ya da diğerleri. */
export type CommentTone = 'mine' | 'owner' | 'other';

/** Gönderilecek metin: baştaki ve sondaki boşluk atılır. */
export function normalizeCommentBody(text: string): string {
  return text.trim();
}

/** Gönder düğmesi etkin mi? Boşluktan başka bir şey yazılmış ve sınır aşılmamış olmalı. */
export function canSendComment(text: string): boolean {
  const body = normalizeCommentBody(text);
  return body !== '' && Array.from(body).length <= COMMENT_MAX_LENGTH;
}

/**
 * Kişinin kendi yorumu kayıt sahibininkinden önce gelir: kayıt sahibi kendi kaydına yazdığında "kendi" rengi görünür.
 */
export function commentTone(authorId: string, viewerId: string, entryOwnerId: string): CommentTone {
  if (authorId === viewerId) return 'mine';
  if (authorId === entryOwnerId) return 'owner';
  return 'other';
}

/** Düzenle seçeneği gösterilsin mi? Yalnız kendi yorumu, yazıldıktan sonra 15 dk içinde. */
export function canEditComment(comment: Pick<EntryComment, 'userId' | 'createdAt'>, viewerId: string, now: number): boolean {
  if (comment.userId !== viewerId) return false;
  const created = Date.parse(comment.createdAt);
  if (Number.isNaN(created)) return false;
  return now - created < COMMENT_EDIT_WINDOW_MS;
}

/** Sil seçeneği gösterilsin mi? Yalnız kendi yorumu; süre sınırı yok. */
export function canDeleteComment(comment: Pick<EntryComment, 'userId'>, viewerId: string): boolean {
  return comment.userId === viewerId;
}

/**
 * Yorumun yanındaki geçen süre: "şimdi", "5 dk", "3 sa", "2 g".
 * 1 dakikadan az "şimdi"; 60 dakikadan az dakika; 24 saatten az saat; sonrası gün. Cihaz saati sunucudan
 * gerideyse (gelecekte görünen yorum) "şimdi" yazılır.
 */
export function commentAgeLabel(createdAt: string, now: number): string {
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return '';
  const minutes = Math.floor((now - created) / 60_000);
  if (minutes < 1) return 'şimdi';
  if (minutes < 60) return `${minutes} dk`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa`;
  return `${Math.floor(hours / 24)} g`;
}

/** Eskiden yeniye; aynı anda yazılanlarda sıra kimliğe göre sabit (veritabanı sorgusuyla aynı: created_at, id). */
export function sortComments<T extends Pick<EntryComment, 'id' | 'createdAt'>>(comments: readonly T[]): T[] {
  return [...comments].sort((a, b) => {
    const byTime = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    return byTime !== 0 ? byTime : a.id.localeCompare(b.id);
  });
}
