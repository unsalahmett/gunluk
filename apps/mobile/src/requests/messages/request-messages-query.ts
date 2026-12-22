// CU-z8r3fee5bw · Talep detayındaki "Sorumlunun notu" ve "Eklenen bilgi": talebin mesajları tek sorguyla okunur.
// (25 · GNL-2.10-T3'teki mesaj listesi sorgusu, sohbet kalkınca buna sadeleşti.)
//
// Tablo divizyon-veri'de (gunluk.request_messages, GNL-2.10-T2; belge docs/gunluk/yazisma-mesajlari.md).
// Okuma yetkisini veritabanı korur: RLS "request_messages: gorebilen okur" (can_see_request); talebi
// göremeyen kişiye mesaj gelmez. Gönderen, rol ve zaman tetikleyicide yazılır; istemci değiştiremez.
// Hangi mesajın not olduğunu latest-note.ts, hangilerinin eklenen bilgi olduğunu owner-additions.ts seçer (birim testli).
// Üretilen DB tipleri henüz yok; satır tipleri elle yazıldı, tipler gelince onlarla değiştirilir.

import { supabase } from '../../lib/supabase';
import { UNKNOWN_CLAIMER } from '../request-detail-query';
import { selectLatestNote, type NoteCandidate, type NoteSelection } from './latest-note';
import { selectOwnerAdditions } from './owner-additions';
import { senderRoleLabel } from './sender-role';

type RequestMessageRow = {
  id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
  is_resolution: boolean;
};

type MessageCandidate = NoteCandidate & { senderId: string; body: string };

export type RequestNote = {
  id: string;
  body: string;
  // Yazanın adı; okunamazsa "—".
  senderName: string;
  // Rolün ekrandaki adı (sender-role.ts); bilinmeyen rolde "—".
  roleLabel: string;
  // ISO 8601 (sunucunun yazdığı created_at)
  createdAt: string;
};

/** Talep sahibinin sonradan eklediği bilgi (ad gösterilmez, yazan zaten talep sahibi). */
export type RequestAddition = {
  id: string;
  body: string;
  // ISO 8601 (sunucunun yazdığı created_at)
  createdAt: string;
};

export type RequestMessageSections = {
  // Sorumlunun notu: çözüm olmayan son sorumlu mesajı, yalnız çözüm var işareti ya da boş.
  note: NoteSelection<RequestNote>;
  // Eklenen bilgi: sahibin çözüm olmayan mesajları, eskiden yeniye.
  additions: RequestAddition[];
};

/**
 * Talebin mesajlarını bir kez okur; "Sorumlunun notu" ve "Eklenen bilgi" bölümlerini aynı sonuçtan üretir.
 * Ağ ya da veritabanı hatasında fırlatır; bölümler kendi hata durumunu gösterir.
 */
export async function fetchRequestMessageSections(requestId: string): Promise<RequestMessageSections> {
  const { data: rows, error } = await supabase
    .schema('gunluk')
    .from('request_messages')
    .select('id, sender_id, sender_role, body, created_at, is_resolution')
    .eq('request_id', requestId)
    .overrideTypes<RequestMessageRow[], { merge: false }>();

  if (error) {
    throw error;
  }

  const messages = rows.map(
    (row): MessageCandidate => ({
      id: row.id,
      senderId: row.sender_id,
      senderRole: row.sender_role,
      isResolution: row.is_resolution,
      createdAt: row.created_at,
      body: row.body,
    }),
  );
  const additions = selectOwnerAdditions(messages).map(
    (message): RequestAddition => ({ id: message.id, body: message.body, createdAt: message.createdAt }),
  );
  const selection = selectLatestNote(messages);
  if (selection.kind !== 'note') {
    return { note: selection, additions };
  }

  const note = selection.message;
  // Ad ortak.users'tan (oturum açan herkes okur). Şemalar arası ilişki kurulamadığı için ayrı sorgu.
  const { data: sender, error: senderError } = await supabase
    .schema('ortak')
    .from('users')
    .select('name, surname')
    .eq('id', note.senderId)
    .maybeSingle()
    .overrideTypes<{ name: string | null; surname: string | null } | null, { merge: false }>();

  if (senderError) {
    throw senderError;
  }
  const senderName = sender ? `${sender.name ?? ''} ${sender.surname ?? ''}`.trim() : '';
  if (!senderName) {
    // Adı okunamayan yazar notu gizlemez; yerine "—" gösterilir. Durum yutulmaz, kaydedilir.
    console.error('Notu yazanın adı okunamadı', { requestId, messageId: note.id, senderId: note.senderId });
  }

  return {
    note: {
      kind: 'note',
      message: {
        id: note.id,
        body: note.body,
        senderName: senderName || UNKNOWN_CLAIMER,
        roleLabel: senderRoleLabel(note.senderRole),
        createdAt: note.createdAt,
      },
    },
    additions,
  };
}
