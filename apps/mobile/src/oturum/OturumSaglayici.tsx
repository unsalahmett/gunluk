import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { supabase } from '../lib/supabase';
import { cancelAllDailyReminders } from '../notifications/daily-reminder';
import { clearPendingNotificationResponse, dismissRequestNotifications } from '../notifications/notification-response';
import { unregisterStoredDevice } from '../notifications/push-registration';

type OturumDegeri = {
  /** Supabase oturumu; giriş yoksa null. */
  oturum: Session | null;
  /** Giriş yapmış kullanıcı (id, e-posta); giriş yoksa null. */
  kullanici: User | null;
  /** Kayıtlı oturum telefondan okunurken true; bu sırada ekran yönlendirmesi yapılmaz. */
  yukleniyor: boolean;
  cikisYap: () => Promise<void>;
};

const OturumBaglami = createContext<OturumDegeri | null>(null);

/** Uygulamanın kökünde bir kez kullanılır (src/app/_layout.tsx). */
export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [oturum, setOturum] = useState<Session | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    // İlk değer telefonda saklanan oturumdan gelir; sonraki her giriş, çıkış ve yenileme
    // onAuthStateChange ile bildirilir.
    const { data } = supabase.auth.onAuthStateChange((_olay, yeniOturum) => {
      setOturum(yeniOturum);
      setYukleniyor(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const cikisYap = useCallback(async () => {
    // GNL-7.2-T1, GNL-7.1-T1: yerel hatırlatmalar ve cihazın bildirim kaydı silinir; hata çıkışı engellemez.
    // Bekleyen bildirim dokunuşu ve çubuktaki talep bildirimleri de silinir (GNL-7.3-T2): sonra giren hesap eski
    // hedefe gitmesin.
    clearPendingNotificationResponse();
    // Beklenmez: çubuk okunamaz ya da yanıt gecikirse çıkış takılmasın (hata fonksiyonun içinde kaydedilir).
    void dismissRequestNotifications();
    await cancelAllDailyReminders();
    await unregisterStoredDevice();
    const { error } = await supabase.auth.signOut();
    if (error) {
      // Sunucuya ulaşılamasa da telefondaki oturum silinir; hata yalnızca kaydedilir.
      console.error('Çıkış yapılırken hata', error);
    }
  }, []);

  const deger = useMemo<OturumDegeri>(
    () => ({ oturum, kullanici: oturum?.user ?? null, yukleniyor, cikisYap }),
    [oturum, yukleniyor, cikisYap],
  );

  return <OturumBaglami.Provider value={deger}>{children}</OturumBaglami.Provider>;
}

/**
 * Oturumu okur. Örnek: `const { kullanici, cikisYap } = useOturum();`
 * Kullanıcının id'si `kullanici.id`, e-postası `kullanici.email`.
 * Ad, soyad ve ekip gibi bilgiler ortak.users / ortak veri kaynağından ayrıca okunur.
 */
export function useOturum(): OturumDegeri {
  const deger = useContext(OturumBaglami);
  if (!deger) {
    throw new Error('useOturum, OturumSaglayici içinde kullanılmalı.');
  }
  return deger;
}
