import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Telefon bildirimine dokununca bildirimin `data.href` rotasını açar (revizyon 26). Ör. rezervasyon saati gelince
 * gönderilen "Anlık Akış'ta paylaş" bildirimi `/live-share`'i açar. Yalnız uygulama içi rotalar ("/" ile başlayan)
 * kabul edilir; bildirimi gönderen sunucu (Edge Function) bu alanı doldurur.
 */
function hrefOf(response: Notifications.NotificationResponse | null): string | null {
  const href: unknown = response?.notification.request.content.data?.href;
  return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//') ? href : null;
}

export function useNotificationTaps(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    // Uygulama kapalıyken dokunulan bildirim: açılışta bir kez.
    const initial = hrefOf(Notifications.getLastNotificationResponse());
    if (initial) {
      Notifications.clearLastNotificationResponse();
      router.push(initial as never);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const href = hrefOf(response);
      if (href) router.push(href as never);
    });
    return () => subscription.remove();
  }, [enabled]);
}
