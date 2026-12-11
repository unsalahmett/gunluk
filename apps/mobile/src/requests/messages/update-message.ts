import { supabase } from '../../lib/supabase';

/**
 * ok = kaydedildi; expired = süre doldu ya da mesaj artık düzenlenemiyor (politika satırı güncellemez);
 * offline = ağa ulaşılamadı; failed = başka hata.
 */
export type UpdateMessageResult = 'ok' | 'expired' | 'offline' | 'failed';

/**
 * Mesaj metnini günceller (GNL-2.11-T1). Yalnız `body` gönderilir: `edited_at` metin değişince tetikleyicide
 * dolar, `created_at` değişmez ve istemci başka kolon güncelleyemez. Politika (kendi mesajı, 15 dk) sağlanmazsa
 * veritabanı hata vermez, hiçbir satırı güncellemez; bu yüzden dönen satır sayısına bakılır.
 */
export async function updateMessageBody(messageId: string, body: string): Promise<UpdateMessageResult> {
  try {
    const { data, error, status } = await supabase
      .schema('gunluk')
      .from('request_messages')
      .update({ body })
      .eq('id', messageId)
      .select('id');
    if (error) {
      // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı gösterilmez.
      console.error('Mesaj güncellenemedi', error);
      return status === 0 || !error.code ? 'offline' : 'failed';
    }
    return data.length === 0 ? 'expired' : 'ok';
  } catch (error: unknown) {
    console.error('Mesaj güncellenirken beklenmeyen hata', error);
    return 'failed';
  }
}
