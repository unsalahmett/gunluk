// 27 · GNL-2.8-T1 · Talebin çözümleri: çözüm olarak işaretlenmiş mesajlar.
//
// Çözümü sorumlu (mentor) panelden işaretler (GNL-3.8-T1); işaretlenen mesaj gunluk.request_messages'ta
// is_resolution = true olur. Bir talepte birden fazla çözüm olabilir. Mesajları kimin görebileceğine
// RLS (can_see_request) karar verir; talebi görebilen çözümleri de görür.
// Yazanın adı ortak.users'tan, rolünün adı ortak.roles'tan ayrı sorgularla okunur (şemalar arası ilişki kurulamaz).
//
// Sütunlar divizyon-veri'deki 20261208095000_gunluk_talep_sema.sql migration'ına göre.
// Üretilen DB tipleri henüz yok; satır tipleri elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../lib/supabase';

/** Bir çözüm: yazanın adı, rolü ve yazıldığı an (AC2). */
export type Resolution = {
  id: string;
  body: string;
  senderName: string;
  senderRole: string;
  /** Mesajın yazıldığı an, ISO 8601. */
  createdAt: string;
};

type ResolutionRow = {
  id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
};

/** Adı ya da rolü okunamayan yazar için işaret; bölümün geri kalanı açılmaya devam eder. */
export const UNKNOWN = '—';

/**
 * "owner" bir rol değil: mesajı talep sahibi olarak yazdığını gösterir (veritabanı tetikleyicisi yazar).
 * Diğer değerler ortak.roles'taki Günlük rol anahtarlarıdır.
 */
const OWNER_ROLE_KEY = 'owner';
const OWNER_ROLE_LABEL = 'Talep sahibi';

/**
 * Talebin çözümlerini, yazılış sırasıyla (eskiden yeniye) getirir. Çözüm yoksa boş liste döner.
 * Ağ ya da veritabanı hatasında fırlatır; bölüm hata durumunu ve "Tekrar dene"yi gösterir.
 */
export async function fetchResolutions(requestId: string): Promise<Resolution[]> {
  const { data: rows, error } = await supabase
    .schema('gunluk')
    .from('request_messages')
    .select('id, sender_id, sender_role, body, created_at')
    .eq('request_id', requestId)
    .eq('is_resolution', true)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .overrideTypes<ResolutionRow[], { merge: false }>();

  if (error) {
    throw error;
  }
  if (rows.length === 0) {
    return [];
  }

  const senderIds = [...new Set(rows.map((row) => row.sender_id))];

  const [usersResult, rolesResult] = await Promise.all([
    supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname')
      .in('id', senderIds)
      .overrideTypes<{ id: string; name: string | null; surname: string | null }[], { merge: false }>(),
    supabase
      .schema('ortak')
      .from('roles')
      .select('key, name')
      .eq('app_id', 'gunluk')
      .overrideTypes<{ key: string; name: string }[], { merge: false }>(),
  ]);

  if (usersResult.error) {
    throw usersResult.error;
  }
  if (rolesResult.error) {
    throw rolesResult.error;
  }

  const names = new Map(
    usersResult.data.map((user) => [user.id, `${user.name ?? ''} ${user.surname ?? ''}`.trim()]),
  );
  const roleNames = new Map(rolesResult.data.map((role) => [role.key, role.name]));

  return rows.map((row) => {
    const name = names.get(row.sender_id);
    if (!name) {
      // Bütün bölümü hataya düşürmez; durum yutulmaz, kaydedilir.
      console.error('Çözümü yazanın adı okunamadı', { requestId, senderId: row.sender_id });
    }
    return {
      id: row.id,
      body: row.body,
      senderName: name || UNKNOWN,
      senderRole:
        row.sender_role === OWNER_ROLE_KEY
          ? OWNER_ROLE_LABEL
          : (roleNames.get(row.sender_role) ?? UNKNOWN),
      createdAt: row.created_at,
    };
  });
}

/** Tarih ve saati GG.AA.YYYY SS:DD biçiminde yazar; cihazın saat dilimine göre. Geçersizse "-". */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
