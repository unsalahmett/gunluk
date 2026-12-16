// 24 · GNL-2.5-T2 · Talep detayı açıkken atama ve üstlenme değişikliklerini dinler.
//
// VERİTABANI BAĞIMLILIĞI (divizyon-veri, bu repoda yapılmaz):
// - gunluk.requests supabase_realtime yayınında: divizyon-veri #144 (birleşti, migration
//   20261211037000_gunluk_talep_anlik_yayin.sql). requests üzerindeki UPDATE dinlemesi bugün çalışır.
// - gunluk.request_claims yayına divizyon-veri #160 ile eklenir. İlk üstlenme talebin durumunu
//   değiştirdiği için requests UPDATE'iyle bugün de ekrana yansır; #160 birleşene kadar yalnız ikinci ve
//   sonraki üstlenmeler kendiliğinden görünmez (ekran yine çalışır).
// - Üstlenmeler silinmez (yalnız INSERT); varsayılan replica identity yeterli.
// Realtime olayları RLS'ten geçer: kişi yalnız görebildiği talebin değişikliğini alır.

import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';

import { supabase } from '../lib/supabase';

/**
 * Talebin satırı ya da üstlenenleri değişince `onChange` çağrılır. Olay içeriği kullanılmaz; çağıran
 * veriyi yeniden okur (adlar ve grup adı olayda gelmez). Bağlantı kopukken kaçan olaylar sonradan gelmez;
 * bu yüzden kanal yeniden bağlanınca da `onChange` bir kez çağrılır. Dönen fonksiyon aboneliği kapatır.
 */
export function subscribeToRequestAssignment(requestId: string, onChange: () => void): () => void {
  // İlk bağlanmada çağrılmaz (veriyi ekran zaten okur); yalnız sonraki bağlanmalarda.
  let subscribedOnce = false;
  const channel = supabase
    .channel(`request-assignment:${requestId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'gunluk', table: 'requests', filter: `id=eq.${requestId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'gunluk', table: 'request_claims', filter: `request_id=eq.${requestId}` },
      onChange,
    )
    .subscribe((status, error) => {
      if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
        if (subscribedOnce) onChange();
        subscribedOnce = true;
      }
      // Abonelik kurulamazsa ekran bozulmaz, yalnız kendiliğinden güncellenmez. Durum kaydedilir.
      if (
        status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
        status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT
      ) {
        console.error('Talep değişiklikleri dinlenemiyor', { requestId, status, error });
      }
    });

  return () => {
    supabase.removeChannel(channel).catch((error: unknown) => {
      console.error('Talep değişiklikleri aboneliği kapatılamadı', { requestId, error });
    });
  };
}
