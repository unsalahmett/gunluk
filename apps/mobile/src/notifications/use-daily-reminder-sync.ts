// 04 · GNL-7.1-T1: Oturum açıldığında ve uygulama ön plana döndüğünde program günü hatırlatmalarını eşzamanlar.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useOturum } from '../oturum/OturumSaglayici';
import { cancelAllDailyReminders, syncDailyReminders } from './daily-reminder';

// Uygulama sık öne gelip gittiğinde her seferinde dört istek atılmasın; açılış ve hesap değişimi bundan etkilenmez.
const FOREGROUND_SYNC_INTERVAL_MS = 5 * 60 * 1000;

export function useDailyReminderSync(): void {
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  // Açılışta oturum okunurken de userId bir an null olur; o an silinirse çevrimdışı açılışta hatırlatmalar kaybolur.
  const hadUser = useRef(false);

  useEffect(() => {
    // Oturum hangi yoldan kapanırsa kapansın (çıkış, süresi dolan oturum) önceki kişinin hatırlatması kalmaz.
    if (userId === null) {
      if (hadUser.current) void cancelAllDailyReminders();
      hadUser.current = false;
      return;
    }
    hadUser.current = true;
    let lastSync = Date.now();
    void syncDailyReminders(userId);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - lastSync < FOREGROUND_SYNC_INTERVAL_MS) return;
      lastSync = Date.now();
      void syncDailyReminders(userId);
    });
    return () => subscription.remove();
  }, [userId]);
}
