// Talep detayında mesaj gönderme: CU-z8r3fe9h4v'de sohbet için yazıldı, CU-z8r3fee5bw'den beri yalnız
// talep sahibinin "Bilgi ekle"si kullanıyor (ek yok).
//
// Mesaj `gunluk.send_request_message` ile yazılır (divizyon-veri #150; belge docs/gunluk/yazisma-mesajlari.md).
// Gönderen, rol ve zaman sunucuda yazılır. Boş mesaj ve kapalı ya da iptal edilmiş talep veritabanında da
// reddedilir. Mobilde ek gönderilmez; p_attachments her zaman boş dizidir.

import { supabase } from '../../lib/supabase';
import { classifySaveFailure } from '../../records/record-rules';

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
