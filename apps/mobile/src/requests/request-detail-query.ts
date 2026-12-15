// 18 · GNL-2.6-T3 · Talep detayı sorgusu: tek talep; üstlenenlerin adlarını RequestAssignment kendi sorgusuyla gösterir.
//
// Görme yetkisini veritabanı korur: RLS "requests: gorebilen okur" (can_see_request) yetkisi olmayana
// satırı hiç döndürmez; o zaman sonuç null olur ve ekran "Talep açılamadı" der (AC: yetkisiz açamaz).
// Burada user_id filtresi bilerek yok: detay, talebi görebilen herkes için aynı ekrandır.
//
// Sütunlar divizyon-veri'deki 20261208095000_gunluk_talep_sema.sql migration'ına göre.
// Üretilen DB tipleri henüz yok; satır tipleri elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../lib/supabase';
import type { Audience } from './audience';
import type { RequestDetails } from './my-requests';
import { toSummary, type RequestRow } from './my-requests-query';
import { fetchProjectProposal, isProjectProposal, type ProjectProposal } from './project-proposal';

/**
 * gunluk.requests'ten detay için okunan sütunlar; tür ve alt tür adları ilişkiden gelir.
 * requests'ten request_subtypes'a iki FK var (subtype_id ve (subtype_id, type_id) uyum FK'si,
 * divizyon-veri 20261208190000); bağlantı adıyla yazılmazsa PostgREST PGRST201 verir.
 */
export const REQUEST_DETAIL_COLUMNS =
  'id, tracking_no, title, status, updated_at, created_at, description, audience, user_id, closed_at, status_changed_at, ' +
  'type:request_types(name, code), status_info:request_statuses(name, description), ' +
  'subtype:request_subtypes!requests_subtype_id_fkey(name), assigned_user_id';

export type RequestDetailRow = Omit<RequestRow, 'type'> & {
  // Detayda türün kodu da okunur (proje önerisi bölümü koda bakar).
  type: { name: string; code: string } | null;
  created_at: string;
  description: string;
  audience: string;
  subtype: { name: string } | null;
  user_id: string;
  closed_at: string | null;
  // Son durum değişikliği; Yanıtlandı talebin 5 günlük otomatik kapanışı buna bakar (close_stale_answered).
  status_changed_at: string;
  // Elle atanan kişi (GNL-3.9-T1); atanmamışsa null.
  assigned_user_id: string | null;
};

/**
 * Kişi ya da grup adı okunamazsa yerine gösterilen işaret (mesajlar, atama alanı);
 * ekranın geri kalanı açılmaya devam eder.
 */
export const UNKNOWN_CLAIMER = '—';

const AUDIENCES: readonly string[] = ['responsible_only', 'program'] satisfies Audience[];

function isAudience(value: string): value is Audience {
  return AUDIENCES.includes(value);
}

// Ekrandaki adres elle değiştirilirse ya da bozuk bir bağlantıyla gelinirse veritabanına
// "geçersiz uuid" hatası yaptırmadan "Talep açılamadı" gösterilir.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRequestId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * Satırı ekranın kullandığı biçime çevirir. claimerIds üstlenenlerin kimlikleridir (üstlenme sırasıyla);
 * elle atanan kişiyle birlikte sorumlu sayılırlar (responsibleUserIds).
 */
export function toDetails(
  row: RequestDetailRow,
  claimerIds: string[],
  canEdit: boolean,
  projectProposal: ProjectProposal | null = null,
  currentUserId: string | null = null,
): RequestDetails {
  if (!isAudience(row.audience)) {
    throw new Error(`Bilinmeyen "Kim görebilir" değeri: ${row.audience}`);
  }
  return {
    ...toSummary(row),
    description: row.description,
    subtypeName: row.subtype?.name ?? null,
    createdAt: row.created_at,
    audience: row.audience,
    responsibleUserIds:
      row.assigned_user_id !== null && !claimerIds.includes(row.assigned_user_id)
        ? [...claimerIds, row.assigned_user_id]
        : [...claimerIds],
    canEdit,
    // toSummary tür ilişkisi boşsa zaten fırlatır; buraya gelindiyse type doludur.
    typeCode: row.type?.code ?? '',
    projectProposal,
    isOwner: currentUserId !== null && row.user_id === currentUserId,
    closedAt: row.closed_at,
    statusChangedAt: row.status_changed_at,
  };
}

/**
 * Talebi getirir. Talep yoksa ya da görme yetkisi yoksa null döner.
 * Ağ ya da veritabanı hatasında fırlatır; ekran hata durumunu ve "Tekrar dene"yi gösterir.
 */
export async function fetchRequestDetail(id: string): Promise<RequestDetails | null> {
  if (!isRequestId(id)) {
    return null;
  }

  const { data: row, error } = await supabase
    .schema('gunluk')
    .from('requests')
    .select(REQUEST_DETAIL_COLUMNS)
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<RequestDetailRow, { merge: false }>();

  if (error) {
    throw error;
  }
  if (!row) {
    return null;
  }

  // Üstlenenlerin kimlikleri (request_claims, GNL-3.7-T2): sorumlu sayılanları (responsibleUserIds)
  // belirler. RLS talebi görebilene açar. Adları RequestAssignment kendi sorgusuyla okur.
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

  const claimerIds = claims.map((c) => c.user_id);

  // 22 · GNL-2.3-T3: proje önerisinin dört alanı yalnız bu türde okunur (diğer türlerde istek atılmaz).
  // RLS talebi görebilene alanları da açar; hata olursa ekran "Tekrar dene" gösterir.
  const projectProposal = isProjectProposal(row.type?.code)
    ? await fetchProjectProposal(id)
    : null;

  // 28 · GNL-2.9-T2: oturum yalnız "Çözüldü, kapat" ve "Yeniden aç" düğmelerinin sahibe görünmesi için
  // okunur; yetkiyi veritabanı korur. Okunamazsa düğmeler gizlenir (güvenli taraf), detay açılmaya devam eder.
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error('Oturum okunamadı; kapatma ve yeniden açma gizlendi', { requestId: id, sessionError });
  }
  const currentUserId = sessionData.session?.user.id ?? null;

  // "Hâlâ değiştirilip iptal edilebilir mi?" kuralı tek yerde, veritabanında (divizyon-veri #112):
  // sahip + Açık/Üstlenildi + ilk yanıt yok. İlk yanıt = sahipten başkasının mesajı ya da talebin bir kez
  // Yanıtlandı olması. İptal işlemi (_apply_transition) aynı tanımı kullanır; kural burada kopyalanmaz.
  // Cevap alınamazsa bütün detay hataya düşmez: düğme gizlenir (güvenli taraf; iptali zaten veritabanı
  // denetler). Durum yutulmaz, kaydedilir.
  const { data: canEdit, error: canEditError } = await supabase
    .schema('gunluk')
    .rpc('can_edit_request', { p_request_id: id });

  if (canEditError || typeof canEdit !== 'boolean') {
    console.error('can_edit_request okunamadı; İptal et gizlendi', {
      requestId: id,
      error: canEditError ?? canEdit,
    });
    return toDetails(row, claimerIds, false, projectProposal, currentUserId);
  }

  return toDetails(row, claimerIds, canEdit, projectProposal, currentUserId);
}
