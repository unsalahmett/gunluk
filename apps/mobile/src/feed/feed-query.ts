// Topluluk sorgusu (02 · GNL-5.1-T2, PO revizesi 20 Aralık: ekranın adı Topluluk, "Akış" adı yalnız Anlık Akış'ta kalır).
// Programa kayıtlı herkes her kaydı okur (GNL-1.8, PO revizesi 6 Aralık); RLS buna izin verir. Herkes / Ekibim / Benim
// seçimi kalktı: liste yalnız tür süzgeci ve aramayla daralır.
// Kayıt yazarının adı ve squad'ı ortak.users / ortak.squad_members'tan ayrı sorguyla alınır
// (PostgREST şemalar arası ilişki kuramaz).
// R · T-12: süzgeçsiz listede Anlık Akış paylaşımları da vardır; karışık sırayı gunluk.community_feed verir,
// uygulamada iki liste birleştirilmez.

import { fetchAvatarUrls } from '../avatar/avatar-urls';
import { fullNameOf } from '../lib/person-name';
import { signLivePhotos } from '../live/live-store';
import { supabase } from '../lib/supabase';
import { EMPTY_REACTIONS, type ReactionState } from '../reactions/reaction-state';
import { fetchReactions } from '../reactions/reactions-api';
import { ENTRY_TAGS_SELECT, sortTagNames, tagNames, type EntryTagsEmbed } from '../records/entry-tags';
import { kindGroupOf, kindsInGroup, RECORD_KINDS, type RecordKind } from '../records/record-types';
import { fetchFeedImages, NO_IMAGES, type FeedImages } from './feed-images';

type FeedItemBase = {
  id: string;
  /** Oluşturulma anı, ISO 8601 (UTC). */
  createdAt: string;
  body: string;
  /** Yazarın adı; ortak.users'ta bulunamazsa null. */
  authorName: string | null;
  /** Yazarın profil resminin imzalı adresi; resmi yoksa null (baş harfler görünür). */
  authorAvatarUri: string | null;
  authorInitials: { name: string; surname: string };
  squadName: string | null;
  isMine: boolean;
};

/** Günlük kaydı. */
export type FeedRecord = FeedItemBase & {
  source: 'entry';
  kind: RecordKind;
  /** Oturumdaki kişi (tepki çubuğu kendi tepkisini bununla bulur). */
  viewerId: string;
  /** Kaydın tepkileri (07 · GNL-5.3-T2); akışın sayfası için tek istekle gelir. */
  reactions: ReactionState;
  /** İlk görsellerin küçük hali ve görsel sayısı; görselsiz kayıtta sayı 0. */
  images: FeedImages;
  /** Kaydın etiketleri, ada göre sıralı (42 · GNL-1.14-T3); kayıtla birlikte gelir, kart başına sorgu yok. */
  tags: string[];
  /** Kaydın iterasyonunun adı, veritabanındaki gibi (04 · GNL-5.1-T4); sprinti olmayan (program dışı) kayıtta null. */
  iterationName: string | null;
};

/** Anlık Akış paylaşımı; türü, etiketi ve kayıt detayı yoktur. */
export type FeedLivePost = FeedItemBase & {
  source: 'live';
  /** Fotoğrafın imzalı adresi (imzalanamadıysa boş) ve ölçüleri. */
  live: { uri: string; width: number; height: number };
};

export type FeedEntry = FeedRecord | FeedLivePost;

/** Akışın bir sayfasındaki kayıt sayısı (05 · GNL-5.1-T1: 20'şerli, imleçli yükleme). */
export const FEED_PAGE_SIZE = 20;

/** Bir sonraki sayfanın başladığı yer: son kaydın (created_at, id) çifti. Sıralama bu çifte göre en yeniden en eskiye. */
export type FeedCursor = { createdAt: string; id: string };

export type FeedPage = {
  entries: FeedEntry[];
  /** Devamı varsa sonraki sayfanın imleci; liste bittiyse null. */
  nextCursor: FeedCursor | null;
};

type EntryRow = {
  id: string;
  user_id: string;
  created_at: string;
  kind: string;
  body: string;
  entry_tags: EntryTagsEmbed;
};

const FEED_COLUMNS = `id, user_id, created_at, kind, body, ${ENTRY_TAGS_SELECT}`;

/** Sayfanın ortak satırı: gunluk.community_feed bu biçimde döner, tablo sorgusunun satırı buna çevrilir. */
type FeedRow = {
  source: 'entry' | 'live';
  id: string;
  user_id: string;
  created_at: string;
  kind: string | null;
  body: string;
  tags: string[];
  image_path: string | null;
  image_width: number | null;
  image_height: number | null;
};
type UserRow = { id: string; name: string; surname: string; avatar_url: string | null };
type EntrySprintRow = { id: string; sprint_id: number };
type SprintRow = { id: number; iterations: { name: string } | null };
type MembershipRow = {
  user_id: string;
  squad_id: number;
  member_role: 'uye' | 'mentor';
  squads: { name: string } | null;
};

const KNOWN_KINDS: readonly string[] = RECORD_KINDS;

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Akış için oturum gerekli.');
  return userId;
}

/** Verilen kişilerin sürmekte olan (left_on boş) squad üyelikleri. */
async function fetchMemberships(userIds: string[]): Promise<MembershipRow[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await supabase
    .schema('ortak')
    .from('squad_members')
    .select('user_id, squad_id, member_role, squads(name)')
    .in('user_id', userIds)
    .is('left_on', null)
    .overrideTypes<MembershipRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

/**
 * 04 · GNL-5.1-T4: kayıt id'sine göre iterasyon adları; kart başına değil, sayfa başına toplu okunur.
 * community_feed sprint bilgisini döndürmez, PostgREST de gunluk → ortak ilişkisi kuramaz; bu yüzden önce kayıtların
 * sprintleri, sonra sprintlerin iterasyonları alınır. Ad ikincil bilgidir: okunamazsa hata kaydedilir, liste
 * bozulmaz ve kartta ad görünmez.
 */
async function fetchIterationNames(entryIds: string[]): Promise<Map<string, string>> {
  if (entryIds.length === 0) return new Map();
  const entrySprints = await supabase
    .schema('gunluk')
    .from('entries')
    .select('id, sprint_id')
    .in('id', entryIds)
    .not('sprint_id', 'is', null)
    .overrideTypes<EntrySprintRow[], { merge: false }>();
  if (entrySprints.error) {
    console.error('Topluluk: kayıtların sprinti okunamadı', entrySprints.error);
    return new Map();
  }
  const sprintIds = [...new Set(entrySprints.data.map((entry) => entry.sprint_id))];
  if (sprintIds.length === 0) return new Map();
  const sprints = await supabase
    .schema('ortak')
    .from('sprints')
    .select('id, iterations(name)')
    .in('id', sprintIds)
    .overrideTypes<SprintRow[], { merge: false }>();
  if (sprints.error) {
    console.error('Topluluk: iterasyon adları okunamadı', sprints.error);
    return new Map();
  }
  const nameBySprint = new Map(sprints.data.map((sprint) => [sprint.id, sprint.iterations?.name]));
  const names = new Map<string, string>();
  for (const entry of entrySprints.data) {
    const name = nameBySprint.get(entry.sprint_id);
    if (name) names.set(entry.id, name);
  }
  return names;
}

/** Arama en az bu kadar karakterle başlar (08 · GNL-4.3-T2, AC2). */
export const MIN_SEARCH_LENGTH = 2;

/** Süzgeçsiz liste: kayıtlar ve Anlık Akış paylaşımları, veritabanının verdiği tek sırayla. */
async function fetchCommunityRows(cursor: FeedCursor | null): Promise<FeedRow[]> {
  const { data, error } = await supabase.schema('gunluk').rpc('community_feed', {
    p_before_created_at: cursor?.createdAt ?? null,
    p_before_id: cursor?.id ?? null,
    p_limit: FEED_PAGE_SIZE + 1,
  });
  if (error) throw error;
  return (data ?? []) as FeedRow[];
}

/** Süzgeçli ya da aramalı liste: yalnız kayıtlar. */
async function fetchEntryRows(
  cursor: FeedCursor | null,
  term: string,
  kind: RecordKind | null,
): Promise<FeedRow[]> {
  // 08 · GNL-4.3-T2: arama varsa satırlar gunluk.search_entries'ten gelir (divizyon-veri #240): kişinin görebildiği
  // kayıtlarda, büyük/küçük harf ve Türkçe I/İ duyarsız, kısmi eşleşme. Kapsam, imleç ve sıralama üstüne aynen eklenir.
  const fromTable = () => supabase.schema('gunluk').from('entries').select(FEED_COLUMNS);
  // search_entries gunluk.entries satırı döndürür (setof); tip, tablodan okumayla aynı sayılır.
  let query =
    term.length >= MIN_SEARCH_LENGTH
      ? (supabase
          .schema('gunluk')
          .rpc('search_entries', { p_query: term })
          .select(FEED_COLUMNS) as unknown as ReturnType<typeof fromTable>)
      : fromTable();
  // 34 · GNL-1.11-T1: tür süzgeci sunucuda; sayfalama ve sıralama süzgeçle birlikte aynen çalışır.
  if (kind !== null) {
    // Seçilen tür grubunun bütün veritabanı değerleri: Etkileşim süzgeci eski Anı kayıtlarını, Deneyim eski Öğrenme kayıtlarını da getirir.
    query = query.in('kind', kindsInGroup(kindGroupOf(kind)));
  }
  // İmleçten sonrası: daha eski kayıt, ya da aynı anda oluşmuş ve id'si küçük olan kayıt (iki kayıt aynı created_at'e sahip olabilir).
  if (cursor) {
    query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
  }

  // Bir fazla istenir: fazlası geldiyse devamı var demektir (boş sayfa çekilmez).
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(FEED_PAGE_SIZE + 1)
    .overrideTypes<EntryRow[], { merge: false }>();
  if (error) throw error;
  return data.map((row) => ({
    source: 'entry',
    id: row.id,
    user_id: row.user_id,
    created_at: row.created_at,
    kind: row.kind,
    body: row.body,
    tags: tagNames(row.entry_tags),
    image_path: null,
    image_width: null,
    image_height: null,
  }));
}

export async function fetchFeed(
  cursor: FeedCursor | null = null,
  search = '',
  kind: RecordKind | null = null,
): Promise<FeedPage> {
  const me = await currentUserId();
  const term = search.trim();
  const unfiltered = kind === null && term.length < MIN_SEARCH_LENGTH;
  const fetched = unfiltered ? await fetchCommunityRows(cursor) : await fetchEntryRows(cursor, term, kind);
  const rows = fetched.slice(0, FEED_PAGE_SIZE);
  const last = rows[rows.length - 1];
  const nextCursor: FeedCursor | null = fetched.length > FEED_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null;
  if (rows.length === 0) return { entries: [], nextCursor: null };

  const authorIds = [...new Set(rows.map((row) => row.user_id))];
  // Tepki ve görsel yalnız kayıtlarda; paylaşımın fotoğrafı ayrı bucket'tan imzalanır.
  const entryIds = rows.filter((row) => row.source === 'entry').map((row) => row.id);
  const livePaths = rows.flatMap((row) => (row.source === 'live' && row.image_path ? [row.image_path] : []));
  const [usersResult, memberships, reactions, images, iterationNames, livePhotos] = await Promise.all([
    supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname, avatar_url')
      .in('id', authorIds)
      .overrideTypes<UserRow[], { merge: false }>(),
    fetchMemberships(authorIds),
    fetchReactions(entryIds, me),
    fetchFeedImages(entryIds),
    fetchIterationNames(entryIds),
    signLivePhotos(livePaths),
  ]);
  if (usersResult.error) throw usersResult.error;

  const users = new Map(usersResult.data.map((user) => [user.id, user]));
  const avatarUrls = await fetchAvatarUrls(usersResult.data.map((user) => user.avatar_url));
  // Üye olduğu squad, mentor olduğu squad'dan önce gelir.
  const squadNames = new Map<string, string>();
  for (const membership of [...memberships].sort((a, b) => (a.member_role === 'uye' ? -1 : 1) - (b.member_role === 'uye' ? -1 : 1))) {
    if (membership.squads && !squadNames.has(membership.user_id)) {
      squadNames.set(membership.user_id, membership.squads.name);
    }
  }

  const entries: FeedEntry[] = [];
  for (const row of rows) {
    const author = users.get(row.user_id);
    const base: FeedItemBase = {
      id: row.id,
      createdAt: row.created_at,
      body: row.body,
      authorName: author ? fullNameOf(author.name, author.surname) : null,
      authorAvatarUri: author?.avatar_url ? (avatarUrls.get(author.avatar_url) ?? null) : null,
      authorInitials: { name: author?.name ?? '', surname: author?.surname ?? '' },
      squadName: squadNames.get(row.user_id) ?? null,
      isMine: row.user_id === me,
    };
    if (row.source === 'live') {
      const uri = row.image_path ? (livePhotos.get(row.image_path) ?? '') : '';
      entries.push({ ...base, source: 'live', live: { uri, width: row.image_width ?? 0, height: row.image_height ?? 0 } });
      continue;
    }
    // Bilinmeyen bir tür gelirse kart boş görünmesin; satır atlanır, durum kaydedilir.
    if (row.kind === null || !KNOWN_KINDS.includes(row.kind)) {
      console.error(`Akış: bilinmeyen kayıt türü atlandı (${row.kind})`);
      continue;
    }
    entries.push({
      ...base,
      source: 'entry',
      kind: row.kind as RecordKind,
      viewerId: me,
      reactions: reactions.get(row.id) ?? EMPTY_REACTIONS,
      images: images.get(row.id) ?? NO_IMAGES,
      tags: sortTagNames(row.tags),
      iterationName: iterationNames.get(row.id) ?? null,
    });
  }
  return { entries, nextCursor };
}
