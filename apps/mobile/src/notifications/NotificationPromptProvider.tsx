// 01 · GNL-7.2-T1: Bildirim izni penceresi uygulamanın kökünde bir kez bağlanır (src/app/_layout.tsx, OturumSaglayici içinde).
// Neden kökte: kayıt/talep kaydedilince ekran hemen kapanır; pencere ekranın içinde olsaydı gezinmeyle birlikte yok olurdu.
// İzin girişte istenmez; ilk kayıt ya da ilk talep başarıyla kaydedilince `requestNotificationPrompt()` çağrılır.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useOturum } from '../oturum/OturumSaglayici';
import { syncDailyReminders } from './daily-reminder';
import NotificationPermissionSheet from './NotificationPermissionSheet';
import { isPromptSnoozed, snoozePromptForSevenDays } from './prompt-snooze';
import {
  PUSH_SUPPORTED,
  readPermission,
  registerDevice,
  registerDeviceIfGranted,
  requestPermissionAndRegister,
} from './push-registration';
import { useDailyReminderSync } from './use-daily-reminder-sync';

// Kayıt sonrası ekran geçişi bitsin diye pencere kısa bir gecikmeyle açılır.
const SHOW_DELAY_MS = 500;

type PromptValue = {
  /**
   * Kayıt ya da talep başarıyla kaydedildikten sonra çağrılır. İzin verilmişse cihazı sessizce kaydeder;
   * verilmemiş, sorulabilir ve 7 günlük bekleme yoksa pencereyi açar; aksi hâlde hiçbir şey yapmaz.
   */
  requestNotificationPrompt: () => void;
};

const PromptContext = createContext<PromptValue | null>(null);

export function NotificationPromptProvider({ children }: { children: ReactNode }) {
  useDailyReminderSync();
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const checking = useRef(false);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Oturum açılınca (uygulama açılışında mevcut oturum ya da yeni giriş) izin zaten varsa cihaz yeniden kaydedilir:
  // token yenilenmesini ve "aynı telefon, başka hesap" durumunu kapsar.
  useEffect(() => {
    if (userId === null) return;
    void registerDeviceIfGranted();
  }, [userId]);

  // Çıkışta pencere durumu sıfırlanır; yoksa sonraki girişte pencere kendiliğinden açılır.
  // (Render sırasında durum ayarı: `set-state-in-effect` kuralı efekt içinde setState'e izin vermiyor.)
  if (userId === null && (visible || busy)) {
    setVisible(false);
    setBusy(false);
  }

  // Çıkışta bekleyen açılışı iptal et.
  useEffect(() => {
    if (userId !== null) return;
    if (showTimer.current) clearTimeout(showTimer.current);
    showTimer.current = null;
  }, [userId]);

  useEffect(
    () => () => {
      if (showTimer.current) clearTimeout(showTimer.current);
    },
    [],
  );

  const requestNotificationPrompt = useCallback(() => {
    if (!PUSH_SUPPORTED || checking.current) return;
    checking.current = true;
    void (async () => {
      try {
        const { granted, canAskAgain } = await readPermission();
        if (granted) {
          await registerDevice();
          return;
        }
        // Reddedilmiş ve sorulamıyorsa yapılacak bir şey yok (uyarı GNL-7.5-T2'de).
        if (!canAskAgain) return;
        if (await isPromptSnoozed()) return;
        showTimer.current = setTimeout(() => {
          showTimer.current = null;
          setVisible(true);
        }, SHOW_DELAY_MS);
      } catch (error: unknown) {
        console.error('Bildirim izni penceresi hazırlanamadı', error);
      } finally {
        checking.current = false;
      }
    })();
  }, []);

  const accept = useCallback(() => {
    setBusy(true);
    void requestPermissionAndRegister()
      .then((granted) => {
        if (granted && userId !== null) void syncDailyReminders(userId);
      })
      .finally(() => {
        setBusy(false);
        setVisible(false);
      });
  }, [userId]);

  // "Şimdi değil", perdeye dokunma ve Android geri tuşu aynıdır: sistem izni istenmez, 7 gün beklenir.
  const decline = useCallback(() => {
    setVisible(false);
    void snoozePromptForSevenDays();
  }, []);

  const value = useMemo<PromptValue>(() => ({ requestNotificationPrompt }), [requestNotificationPrompt]);

  return (
    <PromptContext.Provider value={value}>
      {children}
      <NotificationPermissionSheet visible={visible && userId !== null} busy={busy} onAccept={accept} onDecline={decline} />
    </PromptContext.Provider>
  );
}

/** Örnek: `const { requestNotificationPrompt } = useNotificationPrompt();` */
export function useNotificationPrompt(): PromptValue {
  const value = useContext(PromptContext);
  if (!value) {
    throw new Error('useNotificationPrompt, NotificationPromptProvider içinde kullanılmalı.');
  }
  return value;
}
