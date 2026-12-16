// 24 · GNL-2.5-T2 · Talep detayındaki atama ve üstlenenler verisi. 35 · GNL-2.R3'ten beri veri burada bir kez
// okunur: bilgi kutusundaki hücreler (RequestAssignment) ve durum kutusundaki üstlenen adı (RequestStatusBox)
// aynı sonucu kullanır.
import { useEffect, useRef, useState } from 'react';

import { fetchRequestAssignment, type RequestAssignment } from './request-assignment-query';
import { subscribeToRequestAssignment } from './request-assignment-realtime';

export type AssignmentLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  // assignment null: talep artık görülemiyor (RLS döndürmedi); hücreler hiçbir şey çizmez.
  | { status: 'ready'; assignment: RequestAssignment | null };

// Art arda gelen olaylar (ör. üstlenme hem request_claims hem requests'i değiştirir) tek okumaya indirilir.
const REFRESH_DEBOUNCE_MS = 300;

/**
 * Atamayı okur; ekran açıkken atama ya da üstlenme değişirse ya da kopan bağlantı geri gelirse yükleme
 * göstermeden yeniden okur. Bu sessiz okuma hata verirse ekrandaki son bilgi kalır.
 * Ekrandan çıkınca (bileşen kaldırılınca) abonelik kapanır. retry: "Tekrar dene".
 * requestId null: talep yok ya da görülemiyor; hiçbir şey okunmaz (hook koşulsuz çağrılabilsin diye).
 * reloadKey: talep her yeniden okunduğunda değişen değer; değişince atama da sessizce yeniden okunur.
 */
export function useRequestAssignment(
  requestId: string | null,
  reloadKey?: unknown,
): { state: AssignmentLoadState; retry: () => void } {
  const [state, setState] = useState<AssignmentLoadState>({ status: 'loading' });
  // Her artışta veri yeniden istenir ("Tekrar dene" ve canlı güncelleme).
  const [attempt, setAttempt] = useState(0);
  // Ekrandaki atamanın hangi talebe ait olduğu: hata olursa başka talebin ataması ekranda kalmasın.
  const loadedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (requestId === null) return;
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestAssignment(requestId).then(
      (assignment) => {
        if (stale) return;
        loadedIdRef.current = requestId;
        setState({ status: 'ready', assignment });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep ataması okunamadı', error);
        if (stale) return;
        // Sessiz yenilemede son iyi veri kalır; hata yalnız ilk okumada ve "Tekrar dene"de gösterilir.
        const hasData = loadedIdRef.current === requestId;
        setState((prev) => (prev.status === 'ready' && hasData ? prev : { status: 'error' }));
      },
    );
    return () => {
      stale = true;
    };
  }, [requestId, attempt, reloadKey]);

  useEffect(() => {
    if (requestId === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToRequestAssignment(requestId, () => {
      clearTimeout(timer);
      // Ekrandaki bilgi yerinde kalır; yeni veri gelince değişir.
      timer = setTimeout(() => setAttempt((n) => n + 1), REFRESH_DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [requestId]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  return { state, retry };
}
