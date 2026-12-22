import { useEffect, useRef } from 'react';

import { supabase } from '../lib/supabase';

// Arka arkaya gelen olaylar tek yeniden okumaya toplanır.
const COALESCE_MS = 300;

let channelCounter = 0;

/**
 * Kendi rezervasyonun değişince (panelde onaylandı ya da reddedildi, başka cihazdan istek ya da iptal) plan ekran
 * kapanmadan yenilenir (R · T-18). gunluk.studio_bookings anlık yayında; Realtime her olayı tablonun RLS'inden geçirir,
 * kişiye yalnız kendi satırları gelir. Olayın içeriği kullanılmaz; plan yeniden okunur. Bağlantı kopup geri gelince de
 * bir kez yenilenir (kopukken kaçan değişiklikler için).
 */
export function useStudioBookingChanges(onChange: () => void) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const notify = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onChangeRef.current();
      }, COALESCE_MS);
    };

    let connectedOnce = false;
    let lost = false;
    channelCounter += 1;
    const channel = supabase
      .channel(`gunluk-studio_bookings-${channelCounter}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'gunluk', table: 'studio_bookings' }, notify)
      .on('postgres_changes', { event: 'UPDATE', schema: 'gunluk', table: 'studio_bookings' }, notify)
      .subscribe((status, error) => {
        if (status === 'SUBSCRIBED') {
          if (connectedOnce && lost) notify();
          connectedOnce = true;
          lost = false;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          // Kullanıcıya gösterilmez; ekran son okunan planla çalışır, odaklanınca ve aşağı çekince yine yenilenir.
          console.error('Stüdyo anlık güncellemesi bağlanamadı', status, error);
          lost = true;
        } else if (status === 'CLOSED') {
          lost = true;
        }
      });

    return () => {
      if (timer !== null) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, []);
}
