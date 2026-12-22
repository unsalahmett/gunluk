import { File, UploadType } from 'expo-file-system';
import { uuid } from 'expo-modules-core';

import { isDuplicateUpload } from '../entry-images/upload-entry-image';
import { prepareImage } from '../lib/images/prepare-image';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { addMonths } from '../calendar/calendar-grid';
import { reactionStateOf, type LiveReactionCounts } from './live-reactions';
import type { ReactionState } from '../reactions/reaction-state';

// Anlık Akış paylaşımları (revizyon task 17, 18). Paylaşım `gunluk.live_posts` tablosundadır, fotoğraf özel
// `live-images` bucket'ında; okuma `live_posts_on_day` fonksiyonuyla (gün sınırı İstanbul saatine göre, imleçli sayfa),
// gösterim yalnız imzalı URL ile. Yetki RLS'tedir: kişi yalnız kendi paylaşımını siler (`delete_live_post`).

export type LivePost = {
  id: string;
  /** Fotoğrafın imzalı adresi (bucket özel). İmzalanamadıysa boş. */
  uri: string;
  width: number;
  height: number;
  text: string;
  /** Paylaşıldığı an (ISO). */
  createdAt: string;
  /** Oturumdaki kişinin paylaşımı mı? */
  isMine: boolean;
  /** Başkasının paylaşımında yazar; kendi paylaşımında yok (ekranlar "Sen" ve oturumdaki profili gösterir). */
  author?: { name: string; surname: string; squad: string };
  /** Satırla gelen tepki durumu; ek istek atılmaz. */
  reactions: ReactionState;
};

/** Paylaşım yazısının sınırı. */
export const LIVE_TEXT_MAX = 140;

const BUCKET = 'live-images';
const SIGNED_URL_SECONDS = 60 * 60;
/** Gün seçicideki noktalar için bugünden geriye bakılan ay sayısı. */
const DAYS_LOOKBACK_MONTHS = 12;

const listeners = new Set<() => void>();

export function onLivePostsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyChange() {
  for (const listener of listeners) listener();
}

async function currentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw error ?? new Error('Oturum yok');
  return data.session;
}

type NewLivePost = { uri: string; width: number; height: number; text: string };

/**
 * Paylaşır: fotoğraf önce hazırlanıp (küçült, JPG, konum verisi düşer) özel bucket'a yüklenir, sonra satır eklenir.
 * Satır eklenemezse yüklenen dosya silinmeye çalışılır; hata fırlatılır, çağıran "Tekrar dene" gösterir.
 */
export async function addLivePost(post: NewLivePost): Promise<LivePost> {
  const session = await currentSession();
  const userId = session.user.id;
  // Yüklemeden önce mutlaka: konum (EXIF) verisi düşsün.
  const prepared = await prepareImage(post.uri);
  const path = `${userId}/${randomId()}.jpg`;

  const upload = await new File(prepared.uri).upload(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
    httpMethod: 'POST',
    uploadType: UploadType.BINARY_CONTENT,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'image/jpeg',
    },
    sessionType: 'foreground',
  });
  if (!(upload.status >= 200 && upload.status < 300) && !isDuplicateUpload(upload.status, upload.body)) {
    throw new Error(`Fotoğraf yüklenemedi (HTTP ${upload.status}): ${upload.body}`);
  }

  const text = post.text.trim();
  const { data, error } = await supabase
    .schema('gunluk')
    .from('live_posts')
    .insert({ body: text, image_path: path, image_width: prepared.width, image_height: prepared.height })
    .select('id, created_at')
    .single()
    .overrideTypes<{ id: string; created_at: string }, { merge: false }>();
  if (error) {
    const removal = await supabase.storage.from(BUCKET).remove([path]);
    if (removal.error) console.error('Anlık paylaşım fotoğrafı silinemedi', removal.error);
    throw error;
  }

  notifyChange();
  return {
    id: data.id,
    uri: prepared.uri,
    width: prepared.width,
    height: prepared.height,
    text,
    createdAt: data.created_at,
    isMine: true,
    reactions: reactionStateOf({}, null),
  };
}

/**
 * Kendi paylaşımını siler (revizyon task 19: silinince Akış'tan da Topluluk'tan da kalkar). Yalnız sahibi silebilir;
 * veritabanı fonksiyonu bunu denetler.
 */
export async function deleteLivePost(id: string): Promise<void> {
  const { error } = await supabase.schema('gunluk').rpc('delete_live_post', { p_post_id: id });
  if (error) throw error;
  notifyChange();
}

/**
 * Paylaşım fotoğraflarını tek istekle imzalar (yol → adres). İmzalanamayan yol haritada yoktur; hata fırlatılmaz,
 * kaydedilir.
 */
export async function signLivePhotos(paths: string[]): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  if (paths.length === 0) return signed;
  const signing = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (signing.error) {
    console.error('Anlık paylaşım fotoğrafları imzalanamadı', signing.error);
    return signed;
  }
  // createSignedUrls istek sırasını korur.
  signing.data.forEach((item, index) => {
    if (!item.error && item.signedUrl) signed.set(paths[index], item.signedUrl);
  });
  return signed;
}

export type LivePostPage = { posts: LivePost[]; hasMore: boolean };

/** Sonraki sayfanın başlangıcı: önceki sayfanın son paylaşımı. */
export type LivePostCursor = { createdAt: string; id: string };

type PostRow = {
  id: string;
  user_id: string;
  author_name: string;
  author_surname: string;
  squad_name: string | null;
  body: string;
  image_path: string;
  image_width: number;
  image_height: number;
  created_at: string;
  reactions: LiveReactionCounts | null;
  my_reaction: string | null;
};

/**
 * Seçilen İstanbul gününün paylaşımları, en yeniden eskiye, `limit` tane. `after` verilirse o paylaşımdan sonrakiler
 * (imleçli sayfalama). `limit + 1` satır istenir; fazla satır varsa `hasMore` açılır ve atılır.
 */
export async function loadLivePostsOnDay(day: string, limit: number, after: LivePostCursor | null = null): Promise<LivePostPage> {
  const session = await currentSession();
  const { data, error } = await supabase.schema('gunluk').rpc('live_posts_on_day', {
    p_day: day,
    p_before_created_at: after?.createdAt ?? null,
    p_before_id: after?.id ?? null,
    p_limit: limit + 1,
  });
  if (error) throw error;
  const rows = (data ?? []) as PostRow[];
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);

  // İmzalanamayan paylaşım yine listelenir, yalnız fotoğrafı boş kalır.
  const signed = await signLivePhotos(page.map((row) => row.image_path));

  const posts = page.map<LivePost>((row) => {
    const isMine = row.user_id === session.user.id;
    return {
      id: row.id,
      uri: signed.get(row.image_path) ?? '',
      width: row.image_width,
      height: row.image_height,
      text: row.body,
      createdAt: row.created_at,
      isMine,
      author: isMine ? undefined : { name: row.author_name, surname: row.author_surname, squad: row.squad_name ?? '' },
      reactions: reactionStateOf(row.reactions ?? {}, row.my_reaction),
    };
  });
  return { posts, hasMore };
}

/** Paylaşım olan İstanbul günleri (gün seçicideki noktalar için): bugünden geriye {@link DAYS_LOOKBACK_MONTHS} ay. */
export async function loadLivePostDays(today: string): Promise<Set<string>> {
  const [year, month] = today.split('-').map(Number);
  const start = addMonths({ year, month }, -DAYS_LOOKBACK_MONTHS);
  const from = `${start.year}-${String(start.month).padStart(2, '0')}-01`;
  const { data, error } = await supabase.schema('gunluk').rpc('live_post_days', { p_from: from, p_to: today });
  if (error) throw error;
  return new Set(((data ?? []) as { day: string }[]).map((row) => row.day));
}

function randomId(): string {
  return uuid.v4();
}
