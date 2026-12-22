// 34 · GNL-2.R2 · Talep ve Geri Bildirimler sayfasının verisi: yalnız oturumdaki kişinin talepleri, iptal edilenler
// hariç, en yeni önce. Görme kuralı veritabanında (RLS "requests: gorebilen okur"); burada ayrıca user_id = ben
// filtresi var, çünkü PO revizesiyle (20 Aralık) sayfa yalnız kişinin kendi taleplerini gösterir.
//
// Sayfalama yok: bir katılımcının açtığı talep sayısı küçük. OWN_REQUESTS_LIMIT'e ulaşılırsa en yeni o kadarı gelir
// (hata kaydedilir); gerekirse imleçli sayfalama my-requests-query.ts'teki gibi eklenir.

import { supabase } from '../lib/supabase';
import type { FeedbackStatus, OwnRequest } from './own-requests-model';
import { formatUserName, type UserNameRow } from './request-assignment-query';

export const OWN_REQUESTS_LIMIT = 200;

const COLUMNS =
  'id, tracking_no, title, description, status, created_at, closed_at, status_changed_at, type:request_types(name, code)';

type OwnRequestRow = {
  id: string;
  tracking_no: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  closed_at: string | null;
  status_changed_at: string;
  type: { name: string; code: string } | null;
};

type ClaimRow = { request_id: string; user_id: string };
type FeedbackRow = { id: string; feedback: FeedbackStatus | null };

async function currentUserId(): Promise<string> {
  // Oturum yalnız "kendi taleplerim" filtresi için okunur; yetkiyi RLS korur.
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Talepler için oturum gerekli.');
  return userId;
}

/** Satırlar, üstlenmeler ve adlardan kartların verisi. Türü okunamayan satır listeyi düşürmez, "Talep" yazılır. */
export function toOwnRequests(
  rows: OwnRequestRow[],
  claims: ClaimRow[],
  users: UserNameRow[],
  feedback: FeedbackRow[],
): OwnRequest[] {
  const nameOf = (userId: string) => {
    const user = users.find((candidate) => candidate.id === userId);
    return user ? formatUserName(user) : '—';
  };
  return rows.map((row) => ({
    id: row.id,
    trackingNo: row.tracking_no,
    title: row.title,
    description: row.description,
    status: row.status,
    typeName: row.type?.name ?? 'Talep',
    typeCode: row.type?.code ?? '',
    createdAt: row.created_at,
    closedAt: row.closed_at,
    statusChangedAt: row.status_changed_at,
    claimedBy: claims.filter((claim) => claim.request_id === row.id).map((claim) => nameOf(claim.user_id)),
    feedbackStatus: feedback.find((candidate) => candidate.id === row.id)?.feedback ?? null,
  }));
}

/** Kişinin kendi talepleri (iptal edilenler hariç), en yeni önce. Hata olursa fırlatır; ekran "Tekrar dene" gösterir. */
export async function fetchOwnRequests(): Promise<OwnRequest[]> {
  const me = await currentUserId();
  const gunluk = supabase.schema('gunluk');
  const { data, error } = await gunluk
    .from('requests')
    .select(COLUMNS)
    .eq('user_id', me)
    .neq('status', 'cancelled')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(OWN_REQUESTS_LIMIT)
    .overrideTypes<OwnRequestRow[], { merge: false }>();
  if (error) throw error;
  if (data.length === OWN_REQUESTS_LIMIT) {
    console.error(`Talep sayısı ${OWN_REQUESTS_LIMIT} sınırına ulaştı; en eskiler listede yok.`);
  }
  if (data.length === 0) return [];

  // Kartta "Ali ilgileniyor" için üstlenenler ve adları. Okunamazsa liste yine açılır, "Ekip ilgileniyor" yazılır.
  let claims: ClaimRow[] = [];
  let users: UserNameRow[] = [];
  const claimsResult = await gunluk
    .from('request_claims')
    .select('request_id, user_id')
    .in('request_id', data.map((row) => row.id))
    .order('claimed_at', { ascending: true })
    .overrideTypes<ClaimRow[], { merge: false }>();
  if (claimsResult.error) {
    console.error('Talebi üstlenenler okunamadı', claimsResult.error);
  } else {
    claims = claimsResult.data;
  }
  if (claims.length > 0) {
    const usersResult = await supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname')
      .in('id', [...new Set(claims.map((claim) => claim.user_id))])
      .overrideTypes<UserNameRow[], { merge: false }>();
    if (usersResult.error) {
      console.error('Talebi üstlenenlerin adları okunamadı', usersResult.error);
    } else {
      users = usersResult.data;
    }
  }

  // Geri bildirimde ekibin kararı; adı panelle aynı tablodan (feedback_statuses). Ayrı okunur: okunamazsa liste yine
  // açılır, kart "Değerlendiriliyor" / "Kapandı" yazar.
  let feedback: FeedbackRow[] = [];
  const feedbackIds = data.filter((row) => row.type?.code === 'feedback').map((row) => row.id);
  if (feedbackIds.length > 0) {
    const feedbackResult = await gunluk
      .from('requests')
      .select('id, feedback:feedback_statuses(code, name)')
      .in('id', feedbackIds)
      .overrideTypes<FeedbackRow[], { merge: false }>();
    if (feedbackResult.error) {
      console.error('Geri bildirim durumları okunamadı', feedbackResult.error);
    } else {
      feedback = feedbackResult.data;
    }
  }
  return toOwnRequests(data, claims, users, feedback);
}

/** Profil kartındaki sayı: kişinin sonuçlanmamış (Açık, Üstlenildi, Yanıtlandı) talepleri. */
export async function fetchOwnOpenCount(): Promise<number> {
  const me = await currentUserId();
  const { count, error } = await supabase
    .schema('gunluk')
    .from('requests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', me)
    .in('status', ['open', 'claimed', 'answered']);
  if (error) throw error;
  return count ?? 0;
}
