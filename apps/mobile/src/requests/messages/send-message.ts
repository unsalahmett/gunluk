// CU-z8r3fe9h4v · Talep detayında mesaj gönderme.
//
// Mesaj ve ekleri tek işlemde `gunluk.send_request_message` ile yazılır (divizyon-veri #150;
// belge docs/gunluk/yazisma-mesajlari.md). Gönderen, rol ve zaman sunucuda yazılır. Boş mesaj (AC1),
// kapalı ya da iptal edilmiş talep (AC5) ve ek sınırları (AC4) veritabanında da reddedilir.
//
// Ekler: dosyalar önce `request-attachments` bucket'ında gönderenin klasörüne yüklenir, sonra RPC ek
// listesiyle çağrılır. Gönderim başarısız olursa yüklenen dosyalar hemen silinir (talep formundaki akış
// gibi); silinemezse saatlik temizlik işi bağlanmamış dosyaları 24 saat sonra siler.
// RPC'de istemci kimliği yok: her deneme yeni bir klasör alır, böylece tekrar denemede aynı dosya yolu
// (storage_path tekilliği, 23505) çakışmaz.
//
// `createMessageSender` bağımlılıkları dışarıdan alır, tek başına denenebilir. Gerçek bağımlılıklar
// (talep formunun yükleme kodu, CU-z8r3fe9h4n) yalnız `createDeviceMessageSender`'da bağlanır.

import { uuid } from 'expo-modules-core';

import { supabase } from '../../lib/supabase';
import { classifySaveFailure } from '../../records/record-rules';
import type { PickedAttachment } from '../attachments/attachment-types';
import { storagePath } from '../submit/submit-request';
import { removeAttachmentFiles, uploadAttachment } from '../submit/upload-attachment';

/**
 * offline = ağa ulaşılamadı (tekrar denenebilir); closed = talep kapanmış, iptal edilmiş ya da artık
 * görülemiyor (42501); rejected = sunucu başka bir nedenle reddetti ya da beklenmeyen hata.
 */
export type SendFailure = 'offline' | 'rejected' | 'closed';

export type SendResult = { ok: true } | { ok: false; failure: SendFailure };

/** `send_request_message`'ın `p_attachments` dizisindeki bir öğe. */
export type UploadedMessageAttachment = {
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
};

const INSUFFICIENT_PRIVILEGE = '42501';

/** Gönder butonu yalnız metinde en az bir boşluk olmayan karakter varsa açılır (AC1; DB kısıtı `body ~ '\S'`). */
export function isSendable(body: string): boolean {
  return /\S/.test(body);
}

/** `send_request_message`'ı çağırır. Fırlatmaz; hata kaydedilir ve sonuca çevrilir. */
export async function sendRequestMessageRpc(
  requestId: string,
  body: string,
  attachments: UploadedMessageAttachment[],
): Promise<SendResult> {
  try {
    const result = await supabase.schema('gunluk').rpc('send_request_message', {
      p_request_id: requestId,
      p_body: body,
      p_attachments: attachments,
    });
    if (!result.error) return { ok: true };
    // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
    console.error('Mesaj gönderilemedi', result.error);
    if (result.error.code === INSUFFICIENT_PRIVILEGE) return { ok: false, failure: 'closed' };
    return { ok: false, failure: classifySaveFailure(result) };
  } catch (error: unknown) {
    console.error('Mesaj gönderilirken bağlantı hatası', error);
    return { ok: false, failure: 'offline' };
  }
}

export type MessageSendInput = {
  requestId: string;
  body: string;
  attachments: PickedAttachment[];
};

export type MessageSenderDeps = {
  /** Oturumdaki kullanıcının kimliği; yoksa null. Dosya klasörü bununla başlar. */
  getUserId: () => Promise<string | null>;
  /** Bu deneme için tekil klasör adı (ör. uuid). */
  newAttemptId: () => string;
  /** Dosya yolu `<userId>/<attemptId>/<seq>.<uzantı>`. */
  buildPath: (userId: string, attemptId: string, seq: number, mimeType: string) => string;
  uploadFile: (file: {
    uri: string;
    path: string;
    mimeType: string;
  }) => Promise<{ ok: true } | { ok: false; failure: 'offline' | 'rejected' }>;
  /** Yüklenmiş dosyaları siler; silinemezse fırlatır. */
  removeFiles: (paths: string[]) => Promise<void>;
  sendMessage: (
    requestId: string,
    body: string,
    attachments: UploadedMessageAttachment[],
  ) => Promise<SendResult>;
};

/**
 * Ekli mesaj göndericisi. Sürerken gelen ikinci çağrı yeni iş başlatmaz, sürenin sonucunu paylaşır
 * (RPC'de istemci kimliği olmadığı için çift mesajı önler).
 */
export function createMessageSender(
  deps: MessageSenderDeps,
): (input: MessageSendInput) => Promise<SendResult> {
  let running: Promise<SendResult> | null = null;

  async function discard(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    try {
      await deps.removeFiles(paths);
    } catch (error: unknown) {
      // Hata yutulmaz, kaydedilir; kalan dosyaları saatlik temizlik işi siler.
      console.error('Yüklenen mesaj ekleri silinemedi', error);
    }
  }

  async function run(input: MessageSendInput): Promise<SendResult> {
    if (!isSendable(input.body)) return { ok: false, failure: 'rejected' };
    const userId = await deps.getUserId();
    if (userId === null) return { ok: false, failure: 'rejected' };

    const attemptId = deps.newAttemptId();
    const uploaded: UploadedMessageAttachment[] = [];
    let seq = 0;
    for (const attachment of input.attachments) {
      // Biçim ve boyut ekleme sırasında denetlenir (GNL-2.2-T3); burada eksikse gönderilmez.
      if (attachment.mimeType === null || attachment.size === null) {
        await discard(uploaded.map((file) => file.storage_path));
        return { ok: false, failure: 'rejected' };
      }
      seq += 1;
      const path = deps.buildPath(userId, attemptId, seq, attachment.mimeType);
      const result = await deps.uploadFile({ uri: attachment.uri, path, mimeType: attachment.mimeType });
      if (!result.ok) {
        // Yarım kalmış yükleme de silinmeye çalışılır; dosya yoksa silme etkisizdir.
        await discard([...uploaded.map((file) => file.storage_path), path]);
        return result;
      }
      uploaded.push({
        storage_path: path,
        file_name: attachment.name,
        mime_type: attachment.mimeType,
        size_bytes: attachment.size,
      });
    }

    const result = await deps.sendMessage(input.requestId, input.body, uploaded);
    // Ağ hatasında mesaj sunucuda yazılmış olabilir; o durumda ekler bağlıdır ve Storage RLS'i yalnız
    // bağlı olmayan dosyanın silinmesine izin verir (talep-ekleri.md, "Yetki"), silme etkisiz kalır.
    if (!result.ok) await discard(uploaded.map((file) => file.storage_path));
    return result;
  }

  return (input) => {
    if (running !== null) return running;
    running = run(input).finally(() => {
      running = null;
    });
    return running;
  };
}

/**
 * Gerçek bağımlılıklarla mesaj göndericisi; mesaj alanı açık kaldığı sürece tek örnek kullanılır.
 * Dosya yolu talep formuyla aynı kuralla kurulur; klasör adı her denemede yeni bir uuid'dir.
 */
export function createDeviceMessageSender() {
  return createMessageSender({
    getUserId: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
    newAttemptId: () => uuid.v4(),
    buildPath: storagePath,
    uploadFile: uploadAttachment,
    removeFiles: removeAttachmentFiles,
    sendMessage: sendRequestMessageRpc,
  });
}
