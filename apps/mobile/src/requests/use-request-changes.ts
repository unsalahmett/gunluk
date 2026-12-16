import { useEffect, useRef } from 'react';

import { supabase } from '../lib/supabase';

// Arka arkaya gelen olaylar (ör. üstlenme + durum geçişi) tek yeniden okumaya toplanır.
const COALESCE_MS = 300;

let channelCounter = 0;

// Anlık yayındaki Günlük tabloları (divizyon-veri: docs/gunluk/talep-anlik-guncelleme.md).
// request_messages: yeni mesaj (ekleme) ve çözüm işareti (is_resolution güncellemesi, GNL-3.8-T1).
export type RealtimeRequestTable = 'requests' | 'request_messages';

/**
 * Anlık güncelleme (GNL-2.6-T4): tabloda (varsayılan gunluk.requests) ekleme ya da güncelleme olunca
 * onChange çağrılır. Ekran veriyi kendisi yeniden okur; olayın içeriği kullanılmaz (durum adı, gönderen adı
 * gibi ilişkili alanlar olayda yok, tek doğru kaynak sorgu).
 *
 * filter: Realtime süzgeci, ör. `user_id=eq.<id>`, `id=eq.<id>` ya da `request_id=eq.<id>`. Yalnız gereksiz
 * olayları azaltır; yetkiyi veritabanı sağlar: Realtime her olayı tablonun RLS politikasından
 * (can_see_request) geçirir.
 *
 * Bağlantı kopup geri gelince (kanal yeniden SUBSCRIBED olunca) de onChange bir kez çağrılır:
 * kopukken kaçan değişiklikler böylece ekrana gelir.
 *
 * filter undefined ise tablonun kişiye görünen bütün satırları dinlenir.
 * filter null ise dinlenmez (ör. ekran odakta değil ya da oturum henüz yok).
 */
export function useRequestChanges(
  filter: string | null | undefined,
  onChange: () => void,
  table: RealtimeRequestTable = 'requests',
) {
  // Her çizimde değişen fonksiyon kanalı yeniden kurdurmasın.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (filter === null) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const notify = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onChangeRef.current();
      }, COALESCE_MS);
    };

    // İlk bağlantıda ekran veriyi zaten okuyor; yenileme yalnız kopup geri gelince yapılır.
    let connectedOnce = false;
    let lost = false;

    // Aynı adlı kanal yeniden kullanılmasın diye her abonelik kendi adını alır.
    channelCounter += 1;
    const channel = supabase
      .channel(`gunluk-${table}-${channelCounter}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'gunluk', table, filter }, notify)
      .on('postgres_changes', { event: 'UPDATE', schema: 'gunluk', table, filter }, notify)
      .subscribe((status, error) => {
        if (status === 'SUBSCRIBED') {
          if (connectedOnce && lost) notify();
          connectedOnce = true;
          lost = false;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          // Kullanıcıya gösterilmez (ekran son okunan veriyle çalışmaya devam eder); kaydedilir.
          // İstemci kanala kendisi yeniden katılır.
          console.error('Talep anlık güncellemesi bağlanamadı', table, status, error);
          lost = true;
        } else if (status === 'CLOSED') {
          lost = true;
        }
      });

    return () => {
      if (timer !== null) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [filter, table]);
}
