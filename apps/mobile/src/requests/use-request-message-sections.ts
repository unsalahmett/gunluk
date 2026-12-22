import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { fetchRequestMessageSections, type RequestMessageSections } from './messages/request-messages-query';
import { useRequestChanges } from './use-request-changes';

export type MessageSectionsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; sections: RequestMessageSections };

/**
 * Talebin mesajlarını bir kez okur; "Sorumlunun notu" (RequestNote) ve "Eklenen bilgi" (RequestAdditions)
 * aynı sonucu kullanır, mesajlar iki kez okunmaz (CU-z8r3fee5bw).
 * - Ekran her öne geldiğinde (ilk açılış dahil) ve ekran açıkken yeni mesaj ya da çözüm işareti gelince
 *   sessizce yeniden okunur; yükleniyor göstergesi yalnız ilk okumada ve "Tekrar dene"de çıkar.
 * - Sessiz yenileme başarısızsa son okunan veri kalır; hata yalnız veri hiç okunamadıysa görünür.
 * - Odak, anlık güncelleme, reload ve retry aynı sıra numarasını kullanır: geç dönen eski cevap yazmaz.
 * - requestId null ise (talep yok ya da yetki yok) sorgu atılmaz, kanal açılmaz.
 */
export function useRequestMessageSections(requestId: string | null) {
  const [state, setState] = useState<MessageSectionsState>({ status: 'loading' });
  const seqRef = useRef(0);

  const load = useCallback(() => {
    if (requestId === null) return;
    const seq = ++seqRef.current;
    fetchRequestMessageSections(requestId).then(
      (sections) => {
        if (seq === seqRef.current) setState({ status: 'ready', sections });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talebin mesajları okunamadı', error);
        if (seq !== seqRef.current) return;
        setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      },
    );
  }, [requestId]);

  useFocusEffect(
    useCallback(() => {
      load();
      // Odak kaybında süren okumanın cevabı yok sayılır.
      return () => {
        seqRef.current += 1;
      };
    }, [load]),
  );

  // Anlık güncelleme: panelden yeni not, sahibin eklediği bilgi ya da çözüm işareti.
  useRequestChanges(requestId === null ? null : `request_id=eq.${requestId}`, load, 'request_messages');

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    load();
  }, [load]);

  // reload: sessiz yenileme (ör. bilgi eklendikten sonra); retry: hata sonrası, göstergeyle.
  return { state, reload: load, retry };
}
