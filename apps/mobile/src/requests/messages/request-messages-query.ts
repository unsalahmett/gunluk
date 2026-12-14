// 25 · GNL-2.10-T3 · Talep detayındaki yazışma: mesajlar, gönderen adları ve mesaj ekleri.
//
// Tablo divizyon-veri'de (gunluk.request_messages, GNL-2.10-T2; belge docs/gunluk/yazisma-mesajlari.md).
// Okuma yetkisini veritabanı korur: RLS "request_messages: gorebilen okur" (can_see_request); talebi
// göremeyen kişiye mesaj da ek de gelmez. Gönderen, rol ve zaman tetikleyicide yazılır; istemci değiştiremez.
// Üretilen DB tipleri henüz yok; satır tipleri elle yazıldı, tipler gelince onlarla değiştirilir.

import { fetchAvatarUrls } from '../../avatar/avatar-urls';
import { initialsOf } from '../../lib/person-name';
import { supabase } from '../../lib/supabase';
import { isImageMimeType } from '../attachments/attachment-format';
import {
  createAttachmentUrls,
  fetchMessageAttachments,
  type RequestAttachment,
} from '../attachments/request-attachments-query';
import { UNKNOWN_CLAIMER } from '../request-detail-query';
import { senderRoleLabel } from './sender-role';

export type RequestMessageRow = {
  id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
  edited_at: string | null;
};

type SenderRow = { id: string; name: string; surname: string; avatar_url: string | null };

export type RequestMessage = {
  id: string;
  senderId: string;
  // Veritabanındaki ham değer (owner, program_ekibi, ...); ekrandaki rol adı (roleLabel) bundan üretilir.
  senderRole: string;
  // Ekranda görünen ad ve rol; okunamazsa "—".
  senderName: string;
  // Gönderenin baş harfleri ve profil resminin imzalı adresi (resim yoksa null).
  senderInitials: string;
  senderAvatarUri: string | null;
  roleLabel: string;
  // ISO 8601 tarih metni (sunucunun yazdığı created_at)
  createdAt: string;
  // Metin düzenlendiyse son düzenlenme anı (ISO 8601); hiç düzenlenmediyse null (GNL-2.11-T1).
  editedAt: string | null;
  body: string;
  attachments: RequestAttachment[];
};

export type RequestMessages = {
  messages: RequestMessage[];
  // Mesaj eklerindeki görsellerin imzalı adresleri (storagePath → adres).
  imageUrls: Map<string, string>;
};

/**
 * Talebin mesajlarını eskiden yeniye (created_at, eşitlikte id) getirir; her mesajın gönderen adını,
 * rolünü ve eklerini ekler. Ağ ya da veritabanı hatasında fırlatır; bölüm kendi hata durumunu gösterir.
 */
export async function fetchRequestMessages(requestId: string): Promise<RequestMessages> {
  const { data: rows, error } = await supabase
    .schema('gunluk')
    .from('request_messages')
    .select('id, sender_id, sender_role, body, created_at, edited_at')
    .eq('request_id', requestId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .overrideTypes<RequestMessageRow[], { merge: false }>();

  if (error) {
    throw error;
  }
  if (rows.length === 0) {
    return { messages: [], imageUrls: new Map() };
  }

  // Adlar ortak.users'tan (oturum açan herkes okur). Şemalar arası ilişki kurulamadığı için ayrı sorgu;
  // üstlenen adlarıyla aynı yöntem (request-detail-query.ts).
  const senderIds = [...new Set(rows.map((row) => row.sender_id))];
  const { data: senders, error: sendersError } = await supabase
    .schema('ortak')
    .from('users')
    .select('id, name, surname, avatar_url')
    .in('id', senderIds)
    .overrideTypes<SenderRow[], { merge: false }>();

  if (sendersError) {
    throw sendersError;
  }

  const avatarUrls = await fetchAvatarUrls(senders.map((s) => s.avatar_url));
  const attachments = await fetchMessageAttachments(
    requestId,
    rows.map((row) => row.id),
  );
  const imageUrls = await createAttachmentUrls(
    attachments
      .filter((attachment) => isImageMimeType(attachment.mimeType))
      .map((attachment) => attachment.storagePath),
  );

  const messages = rows.map((row): RequestMessage => {
    const sender = senders.find((s) => s.id === row.sender_id);
    if (!sender) {
      // Adı okunamayan gönderen mesajı gizlemez; yerine "—" gösterilir. Durum yutulmaz, kaydedilir.
      console.error('Mesajı gönderenin adı okunamadı', {
        requestId,
        messageId: row.id,
        senderId: row.sender_id,
      });
    }
    return {
      id: row.id,
      senderId: row.sender_id,
      senderRole: row.sender_role,
      senderName: sender ? `${sender.name} ${sender.surname}`.trim() : UNKNOWN_CLAIMER,
      senderInitials: sender ? initialsOf(sender.name, sender.surname) : '?',
      senderAvatarUri: sender?.avatar_url ? (avatarUrls.get(sender.avatar_url) ?? null) : null,
      roleLabel: senderRoleLabel(row.sender_role),
      createdAt: row.created_at,
      editedAt: row.edited_at,
      body: row.body,
      attachments: attachments.filter((attachment) => attachment.messageId === row.id),
    };
  });

  return { messages, imageUrls };
}
