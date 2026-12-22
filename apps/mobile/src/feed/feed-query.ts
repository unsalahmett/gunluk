// Akış sorgusu (tasarım: "Akış"). Programa kayıtlı herkes her kaydı okur (GNL-1.8, PO revizesi 6 Aralık); RLS buna
// izin verir. "Kimin kayıtları" seçimi (Herkes / Ekibim / Benim) bizim koyduğumuz bir daraltmadır, yetki değildir.
// 05 · GNL-5.2-T1: "Ekibim" tek bir ekibe göre süzer; birden fazla ekibi olan (çoğunlukla mentor) ekibini seçer.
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

/** Oturumdaki kişinin sürmekte olan ekiplerinden biri (ortak.squads). */
export type FeedTeam = { id: number; name: string };

/** Akışta kimin kayıtları: herkes, tek bir ekip (`team:<squad_id>`) ya da yalnız ben. */
export type FeedScope = 'all' | 'mine' | `team:${number}`;

export function teamScope(teamId: number): FeedScope {
  return `team:${teamId}`;
}

/** Kapsam bir ekipse ekibin id'si, değilse null. */
export function teamIdOf(scope: FeedScope): number | null {
  return scope.startsWith('team:') ? Number(scope.slice('team:'.length)) : null;
}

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
 * Oturumdaki kişinin sürmekte olan (left_on boş) ekipleri, ada göre sıralı. Üye ya da mentor olması fark etmez.
 * Ekibi yoksa boş dizi: akışta "Ekibim" gösterilmez (GNL-5.2 AC3).
 */
export async function fetchMyTeams(): Promise<FeedTeam[]> {
  const me = await currentUserId();
  const memberships = await fetchMemberships([me]);
  const teams = new Map<number, FeedTeam>();
  for (const membership of memberships) {
    if (!teams.has(membership.squad_id)) {
      teams.set(membership.squad_id, { id: membership.squad_id, name: membership.squads?.name ?? 'Ekip' });
    }
  }
  return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

/** Bir ekipteki herkes (üye ve mentor), yalnız sürmekte olan üyelikler. */
async function fetchTeamMemberIds(teamId: number): Promise<string[]> {
  const { data, error } = await supabase
    .schema('ortak')
    .from('squad_members')
    .select('user_id')
    .eq('squad_id', teamId)
    .is('left_on', null)
    .overrideTypes<{ user_id: string }[], { merge: false }>();
  if (error) throw error;
  return [...new Set(data.map((row) => row.user_id))];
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
  me: string,
  scope: FeedScope,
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
  if (scope === 'mine') {
    query = query.eq('user_id', me);
  } else {
    const teamId = teamIdOf(scope);
    if (teamId !== null) {
      const memberIds = await fetchTeamMemberIds(teamId);
      if (memberIds.length === 0) return [];
      query = query.in('user_id', memberIds);
    }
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
  scope: FeedScope,
  cursor: FeedCursor | null = null,
  search = '',
  kind: RecordKind | null = null,
): Promise<FeedPage> {
  const me = await currentUserId();
  const term = search.trim();
  const unfiltered = scope === 'all' && kind === null && term.length < MIN_SEARCH_LENGTH;
  const fetched = unfiltered ? await fetchCommunityRows(cursor) : await fetchEntryRows(me, scope, cursor, term, kind);
  const rows = fetched.slice(0, FEED_PAGE_SIZE);
  const last = rows[rows.length - 1];
  const nextCursor: FeedCursor | null = fetched.length > FEED_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null;
  if (rows.length === 0) return { entries: [], nextCursor: null };

  const authorIds = [...new Set(rows.map((row) => row.user_id))];
  // Tepki ve görsel yalnız kayıtlarda; paylaşımın fotoğrafı ayrı bucket'tan imzalanır.
  const entryIds = rows.filter((row) => row.source === 'entry').map((row) => row.id);
  const livePaths = rows.flatMap((row) => (row.source === 'live' && row.image_path ? [row.image_path] : []));
  const [usersResult, memberships, reactions, images, livePhotos] = await Promise.all([
    supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname, avatar_url')
      .in('id', authorIds)
      .overrideTypes<UserRow[], { merge: false }>(),
    fetchMemberships(authorIds),
    fetchReactions(entryIds, me),
    fetchFeedImages(entryIds),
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
    });
  }
  return { entries, nextCursor };
}
