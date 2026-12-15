// Taleplerim listesi ve talep detayının kullandığı tipler.
// Veriler my-requests-query.ts (liste) ve request-detail-query.ts (detay) ile veritabanından gelir.

import type { Audience } from './audience';
import type { ProjectProposal } from './project-proposal';

export type RequestSummary = {
  id: string;
  trackingNo: string;
  title: string;
  typeName: string;
  // gunluk.request_statuses kodu (open, claimed, answered, closed, cancelled)
  status: string;
  // Durumun adı ve kısa açıklaması tablodan gelir (ör. "Açık", "Sorumlu bekleniyor").
  statusLabel: string;
  statusDescription: string;
  // ISO 8601 tarih metni (veritabanındaki updated_at)
  updatedAt: string;
};

// 34 · GNL-2.R2 · Talepler listesindeki kart: özetin üstüne talep sahibi, açılma zamanı ve üstlenenler.
export type RequestListItem = RequestSummary & {
  // ISO 8601 tarih metni (veritabanındaki created_at); kartta "açılma zamanı", liste bu sırayla.
  createdAt: string;
  // Talep oturumdaki kişinin mi ("Senin talebin" işareti).
  isMine: boolean;
  // Talep sahibinin adı soyadı; okunamazsa "—".
  ownerName: string;
  // Üstlenenlerin adları, üstlenme sırasıyla; boşsa kart "Sorumlu bekleniyor" der.
  claimedBy: string[];
};

// Talep detayı (GNL-2.6-T3): listedeki özetin üstüne detayda görünen alanlar.
export type RequestDetails = RequestSummary & {
  description: string;
  subtypeName: string | null;
  // ISO 8601 tarih metni (veritabanındaki created_at)
  createdAt: string;
  audience: Audience;
  // Talebin sorumlu sayılan kişileri: üstlenenler (request_claims) ve elle atanan kişi (assigned_user_id).
  // Grup üyeliği RLS izin vermediği için okunmaz.
  responsibleUserIds: string[];
  // Oturumdaki kişi bu talebi hâlâ değiştirip iptal edebilir mi? Veritabanı söyler
  // (gunluk.can_edit_request, GNL-2.4-T1): yalnız sahip, Açık/Üstlenildi ve ilk yanıt gelmeden.
  // "İptal et" (ve ileride "Düzenle") bununla görünür.
  canEdit: boolean;
  // Türün kodu (request_types.code); türe özel bölümler koda bakar (ör. project_proposal).
  typeCode: string;
  // 22 · GNL-2.3-T3: proje önerisinin dört alanı; diğer türlerde ve satır yokken null.
  projectProposal: ProjectProposal | null;
  // 28 · GNL-2.9-T2: "Çözüldü, kapat" ve "Yeniden aç" yalnız sahibe görünür. Yalnız ekran için;
  // asıl kontrolü veritabanı yapar (transition_request yalnız sahibe açık).
  isOwner: boolean;
  // ISO 8601; yalnız Kapandı talepte dolu (30 günlük yeniden açma süresi buna bakar).
  closedAt: string | null;
  // ISO 8601; son durum değişikliği. Yanıtlandı talep bundan 5 gün sonra kendiliğinden kapanır
  // (veritabanında gunluk.close_stale_answered, saatlik); detay kalan süreyi buna göre yazar.
  statusChangedAt: string;
};
