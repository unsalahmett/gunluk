// 07 · GNL-5.3-T2 · Bir kaydın tepki durumu: iyimser güncelleme (AC3) ve ağ hatasında geri alma (AC6).

import { useCallback, useEffect, useRef, useState } from 'react';

import { nextReaction, withMyReaction, type ReactionState } from './reaction-state';
import { saveMyReaction } from './reactions-api';

/** Hata mesajı ekranda bu süre kalır (ms). */
const ERROR_VISIBLE_MS = 4000;

export const REACTION_ERROR_MESSAGE = 'Tepkin kaydedilemedi. Bağlantını kontrol edip tekrar dene.';

type Result = {
  state: ReactionState;
  /** Kayıt sürerken true; bu sırada yeni dokunuş beklemeye alınmaz, yok sayılır. */
  saving: boolean;
  /** Son kaydetme başarısızsa kullanıcıya gösterilecek mesaj; yoksa null. */
  error: string | null;
  /** Emojiye dokunma: yoksa ekler, başkasıysa değiştirir, aynıysa geri alır. */
  toggle: (emoji: string) => void;
  /** "+" ile seçim (GNL-5.3-T3): emojiyi tepki yapar; zaten tepkisi buysa bir şey yapmaz (geri almaz). */
  choose: (emoji: string) => void;
};

/**
 * `initial` akıştan ya da detay sorgusundan gelir; yeniden yüklenince (ör. aşağı çekip yenileme) durum ona eşitlenir.
 * Dokunuşta sayılar hemen değişir; kayıt başarısız olursa önceki duruma dönülür ve mesaj gösterilir.
 */
export function useEntryReactions(entryId: string, viewerId: string, initial: ReactionState): Result {
  const [state, setState] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const mounted = useRef(true);
  const errorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (errorTimer.current) clearTimeout(errorTimer.current);
    };
  }, []);

  // Sunucudan yeni durum gelince (kaydetme sürmüyorsa) ona geçilir.
  useEffect(() => {
    if (!savingRef.current) setState(initial);
  }, [initial]);

  const showError = useCallback((message: string) => {
    setError(message);
    if (errorTimer.current) clearTimeout(errorTimer.current);
    errorTimer.current = setTimeout(() => {
      if (mounted.current) setError(null);
    }, ERROR_VISIBLE_MS);
  }, []);

  const apply = useCallback(
    (next: string | null) => {
      // Önceki kayıt bitmeden gelen dokunuş yok sayılır: istekler sırası karışıp sunucuyla ekran ayrışmasın.
      if (savingRef.current) return;
      const previous = state;
      if (previous.mine === next) return;
      const optimistic = withMyReaction(previous, next);
      setState(optimistic);
      setError(null);
      savingRef.current = true;
      setSaving(true);
      saveMyReaction(entryId, viewerId, previous.mine, next)
        .catch((cause: unknown) => {
          console.error('Tepki kaydedilemedi', cause);
          if (!mounted.current) return;
          setState(previous);
          showError(REACTION_ERROR_MESSAGE);
        })
        .finally(() => {
          savingRef.current = false;
          if (mounted.current) setSaving(false);
        });
    },
    [entryId, viewerId, state, showError],
  );

  const toggle = useCallback((emoji: string) => apply(nextReaction(state.mine, emoji)), [apply, state.mine]);
  const choose = useCallback((emoji: string) => apply(emoji), [apply]);

  return { state, saving, error, toggle, choose };
}
