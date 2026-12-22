// R · T-13 · Bir kaydın yorumları: yükleme, iyimser gönderme, düzenleme ve silme. Ekran (Sueda'nın tasarımı)
// bu hook'u kullanır; kurallar comment-rules.ts'te, veri comments-api.ts'te.

import { uuid } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';

import { canSendComment, normalizeCommentBody, sortComments, type EntryComment, type CommentAuthor } from './comment-rules';
import {
  addComment,
  CommentEditClosedError,
  deleteComment,
  editComment,
  fetchCommentAuthor,
  fetchComments,
} from './comments-api';

export const COMMENT_SEND_ERROR = 'Yorumun gönderilemedi. Bağlantını kontrol edip tekrar dene.';
export const COMMENT_EDIT_CLOSED = 'Bu yorum artık düzenlenemez; yazıldıktan sonra 15 dakika içinde düzenlenebilir.';
export const COMMENT_EDIT_ERROR = 'Yorumun kaydedilemedi. Tekrar dene.';
export const COMMENT_DELETE_ERROR = 'Yorumun silinemedi. Tekrar dene.';
export const COMMENT_LOAD_ERROR = 'Yorumlar yüklenemedi.';

type Status = 'loading' | 'ready' | 'error';

const UNKNOWN_AUTHOR: CommentAuthor = { name: null, initials: '?', avatarUrl: null };

type Result = {
  comments: EntryComment[];
  /** Oturumdaki kişi (yazma alanının avatarı); okunamazsa baş harf "?". */
  me: CommentAuthor;
  status: Status;
  /** Son işlemin hatası (gönderme, düzenleme, silme); yoksa null. */
  actionError: string | null;
  sending: boolean;
  reload: () => void;
  /** Başarılıysa true: yazma alanı temizlenir. Başarısızsa metin alanda kalır. */
  send: (text: string) => Promise<boolean>;
  edit: (id: string, text: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
};

export function useEntryComments(entryId: string, viewerId: string): Result {
  const [comments, setComments] = useState<EntryComment[]>([]);
  const [me, setMe] = useState<CommentAuthor>(UNKNOWN_AUTHOR);
  const [status, setStatus] = useState<Status>('loading');
  const [actionError, setActionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const mounted = useRef(true);
  const loadId = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Okuma; durum yalnız istek dönünce değişir. Yeni istek eskisinin sonucunu geçersiz kılar.
  const load = useCallback(() => {
    const current = ++loadId.current;
    fetchComments(entryId)
      .then((list) => {
        if (!mounted.current || current !== loadId.current) return;
        setComments(list);
        setStatus('ready');
      })
      .catch((cause: unknown) => {
        console.error('Yorumlar yüklenemedi', cause);
        if (!mounted.current || current !== loadId.current) return;
        setStatus('error');
      });
  }, [entryId]);

  // Kayıt değişince yeniden okunur.
  useEffect(() => {
    load();
  }, [load]);

  // Yazma alanının avatarı ek bilgidir: okunamazsa baş harf "?" kalır, hata kaydedilir.
  useEffect(() => {
    let cancelled = false;
    fetchCommentAuthor(viewerId)
      .then((author) => {
        if (!cancelled) setMe(author);
      })
      .catch((cause: unknown) => console.error('Yorum yazanın bilgisi okunamadı', cause));
    return () => {
      cancelled = true;
    };
  }, [viewerId]);

  /** "Tekrar dene": hata durumundan yükleniyor durumuna geçer; liste varken sessizce yeniler. */
  const reload = useCallback(() => {
    setStatus((previous) => (previous === 'ready' ? 'ready' : 'loading'));
    load();
  }, [load]);

  const send = useCallback(
    async (text: string) => {
      if (!canSendComment(text) || sending) return false;
      const body = normalizeCommentBody(text);
      const id = uuid.v4();
      const optimistic: EntryComment = {
        id,
        userId: viewerId,
        body,
        createdAt: new Date().toISOString(),
        editedAt: null,
        author: me,
      };
      setActionError(null);
      setSending(true);
      setComments((list) => sortComments([...list, optimistic]));
      try {
        const row = await addComment(entryId, id, body);
        if (mounted.current) {
          setComments((list) =>
            sortComments(list.map((c) => (c.id === id ? { ...c, createdAt: row.created_at, body: row.body } : c))),
          );
        }
        return true;
      } catch (cause) {
        console.error('Yorum gönderilemedi', cause);
        if (mounted.current) {
          setComments((list) => list.filter((c) => c.id !== id));
          setActionError(COMMENT_SEND_ERROR);
        }
        return false;
      } finally {
        if (mounted.current) setSending(false);
      }
    },
    [entryId, viewerId, me, sending],
  );

  const edit = useCallback(async (id: string, text: string) => {
    if (!canSendComment(text)) return false;
    setActionError(null);
    try {
      const row = await editComment(id, normalizeCommentBody(text));
      if (mounted.current) {
        setComments((list) => list.map((c) => (c.id === id ? { ...c, body: row.body, editedAt: row.edited_at } : c)));
      }
      return true;
    } catch (cause) {
      console.error('Yorum düzenlenemedi', cause);
      if (mounted.current) setActionError(cause instanceof CommentEditClosedError ? COMMENT_EDIT_CLOSED : COMMENT_EDIT_ERROR);
      return false;
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    setActionError(null);
    try {
      await deleteComment(id);
      if (mounted.current) setComments((list) => list.filter((c) => c.id !== id));
      return true;
    } catch (cause) {
      console.error('Yorum silinemedi', cause);
      if (mounted.current) setActionError(COMMENT_DELETE_ERROR);
      return false;
    }
  }, []);

  return { comments, me, status, actionError, sending, reload, send, edit, remove };
}
