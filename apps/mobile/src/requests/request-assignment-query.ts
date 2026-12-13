// 24 · GNL-2.5-T2 · Talep detayında atanan grup, elle atanan kişi ve üstlenenler.
//
// Bu bölüm kendi verisini okur (RequestAttachments gibi). Üstlenenlerin adları yalnız burada okunur;
// talep detayı sorgusu (request-detail-query.ts) üstlenenlerin yalnız kimliklerini okur.
//
// Görme yetkisini veritabanı korur: requests ve request_claims'i RLS (can_see_request) talebi görebilene açar;
// gunluk.groups ve ortak.users oturum açan herkese okunur.
// Sütunlar divizyon-veri'deki 20261208095000_gunluk_talep_sema.sql migration'ına göre.
// Üretilen DB tipleri henüz yok; satır tipleri elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../lib/supabase';
import { knownRoleLabel } from './messages/sender-role';
import { UNKNOWN_CLAIMER } from './request-detail-query';

/** gunluk.requests'ten bu bölümün okuduğu sütunlar. requests → groups tek FK, ilişki adı gerekmez. */
const ASSIGNMENT_COLUMNS = 'assigned_group_id, assigned_user_id, group:groups(name)';

export type AssignmentRow = {
  assigned_group_id: string | null;
  /** Elle yönlendirilen talepte atanan kişi (ortak.users). Grup boşken de dolu olabilir (reassign_request). */
  assigned_user_id: string | null;
  group: { name: string } | null;
};

export type UserNameRow = { id: string; name: string | null; surname: string | null };

export type AssignedUser = {
  name: string;
  /**
   * Rolün ekranda görünen adı. ortak.user_roles RLS'i başkasının rolünü açmadığından rol anahtarı
   * gunluk.request_assignee_role security definer fonksiyonundan okunur (divizyon-veri #160); etiket
   * eşlemesi messages/sender-role.ts ile (CU-z8r3fe9h4u). Fonksiyon null döner, yoksa ya da hata verirse
   * boş kalır. Rolün etiketi yoksa (ör. katilimci, direktor) da boş kalır, ekran yalnız adı yazar.
   */
  role?: string;
};

/** Ekranın kullandığı biçim. Grup ve kişi birbirinden bağımsızdır; ikisi de boşsa talep atanmamıştır. */
export type RequestAssignment = {
  /** Atanan grubun adı; talep bir gruba atanmadıysa null. */
  groupName: string | null;
  /** Elle atanan kişi; yoksa null. */
  assignedUser: AssignedUser | null;
  /** Üstlenenlerin adları, üstlenme sırasıyla; adı okunamayan için "—". */
  claimedBy: string[];
};

export function formatUserName(user: UserNameRow): string {
  return `${user.name ?? ''} ${user.surname ?? ''}`.trim() || UNKNOWN_CLAIMER;
}

/** Ne grup ne kişi atanmışsa true; ekran "Atama bekliyor" der. */
export function isUnassigned(assignment: Pick<RequestAssignment, 'groupName' | 'assignedUser'>): boolean {
  return assignment.groupName === null && assignment.assignedUser === null;
}

/**
 * Satırı, okunan kişi adlarını ve üstlenme sırasını ekranın kullandığı biçime çevirir.
 * Adı okunamayan kişi atlanmaz, yerine "—" gösterilir; bölümün tamamı hataya düşmez.
 */
export function toAssignment(
  row: AssignmentRow,
  users: UserNameRow[],
  claimerIds: string[],
  assignedUserRole?: string,
): RequestAssignment {
  const nameOf = (userId: string): string | null => {
    const user = users.find((u) => u.id === userId);
    return user ? formatUserName(user) : null;
  };

  return {
    groupName: row.assigned_group_id === null ? null : (row.group?.name ?? UNKNOWN_CLAIMER),
    assignedUser:
      row.assigned_user_id === null
        ? null
        : {
            name: nameOf(row.assigned_user_id) ?? UNKNOWN_CLAIMER,
            ...(assignedUserRole === undefined ? {} : { role: assignedUserRole }),
          },
    claimedBy: claimerIds.map((claimerId) => nameOf(claimerId) ?? UNKNOWN_CLAIMER),
  };
}

/**
 * Talebin atamasını ve üstlenenlerini getirir. Talep yoksa ya da görme yetkisi yoksa null döner.
 * Ağ ya da veritabanı hatasında fırlatır; bölüm kendi hata durumunu ve "Tekrar dene"yi gösterir.
 */
export async function fetchRequestAssignment(id: string): Promise<RequestAssignment | null> {
  const { data: row, error } = await supabase
    .schema('gunluk')
    .from('requests')
    .select(ASSIGNMENT_COLUMNS)
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<AssignmentRow, { merge: false }>();

  if (error) {
    throw error;
  }
  if (!row) {
    return null;
  }

  const { data: claims, error: claimsError } = await supabase
    .schema('gunluk')
    .from('request_claims')
    .select('user_id, claimed_at')
    .eq('request_id', id)
    .order('claimed_at', { ascending: true })
    .overrideTypes<{ user_id: string; claimed_at: string }[], { merge: false }>();

  if (claimsError) {
    throw claimsError;
  }

  // Üstlenenlerin ve elle atanan kişinin adları tek sorguyla (ortak.users; şemalar arası ilişki kurulamaz).
  const claimerIds = claims.map((c) => c.user_id);
  const userIds = [...new Set([...claimerIds, ...(row.assigned_user_id ? [row.assigned_user_id] : [])])];
  let users: UserNameRow[] = [];
  if (userIds.length > 0) {
    const { data, error: usersError } = await supabase
      .schema('ortak')
      .from('users')
      .select('id, name, surname')
      .in('id', userIds)
      .overrideTypes<UserNameRow[], { merge: false }>();

    if (usersError) {
      throw usersError;
    }
    users = data;
  }

  // Adı okunamayan kişi "—" gösterilir; durum yutulmaz, kaydedilir.
  const missing = userIds.filter((userId) => !users.some((u) => u.id === userId));
  if (missing.length > 0) {
    console.error('Atanan ya da üstlenen kişinin adı okunamadı', { requestId: id, userIds: missing });
  }

  // Atanan kişinin rolü, yalnız atanan kişi varsa (gunluk.request_assignee_role, divizyon-veri #160).
  // Fonksiyon null dönerse rol boş kalır. Rolün etiketi yoksa (ör. katilimci, direktor) rol boş kalır,
  // ekran yalnız adı yazar. Fonksiyon yoksa ya da hata dönerse bölüm hataya düşmez:
  // rol boş kalır, durum yutulmaz, kaydedilir.
  let assignedUserRole: string | undefined;
  if (row.assigned_user_id !== null) {
    const { data: roleKey, error: roleError } = await supabase
      .schema('gunluk')
      .rpc('request_assignee_role', { p_request_id: id });

    if (roleError) {
      console.error('request_assignee_role okunamadı; rol boş kaldı', { requestId: id, error: roleError });
    } else if (typeof roleKey === 'string') {
      assignedUserRole = knownRoleLabel(roleKey);
    }
  }

  return toAssignment(row, users, claimerIds, assignedUserRole);
}
