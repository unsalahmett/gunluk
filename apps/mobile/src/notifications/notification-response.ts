// 05 · GNL-7.3-T2: Bildirime dokununca ilgili ekrana gider (uygulama kapalı, arka planda ya da açıkken).
// Hedef ayrıca saklanmaz: expo-notifications son dokunuşu temizlenene kadar tutar. Oturum kapalıyken dokunulduysa
// yanıt girişe kadar bekler ve girişten sonra aynı ekrana gidilir.
// Hedef bildirimin data alanındadır: href varsa o rota (revizyon 26, ör. /live-share), yoksa requestId ile talep detayı.
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect } from 'react';

import { parseRequestTarget, requestTargetHref } from '../requests/request-target';
import { PUSH_SUPPORTED } from './push-registration';

// Web'de bu API yoktur ve çağrılırsa hata fırlatır. PUSH_SUPPORTED çalışma boyunca değişmez; hook sırası sabittir.
const useLastResponse = PUSH_SUPPORTED ? Notifications.useLastNotificationResponse : () => null;

/** Bildirimin açacağı rota. Yalnız uygulama içi adres kabul edilir: "/" ile başlar, "//" ile başlamaz. */
function hrefOf(data: unknown): Href | null {
  if (typeof data !== 'object' || data === null) return null;
  const { href } = data as { href?: unknown };
  return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//') ? (href as Href) : null;
}

/** Dokunuşun hedefi: önce href, yoksa requestId. İkisi de yoksa null (ör. 18:00 hatırlatması). */
function targetHrefOf(data: unknown): Href | null {
  const href = hrefOf(data);
  if (href !== null) return href;
  const target = parseRequestTarget(data);
  return target === null ? null : requestTargetHref(target);
}

/** ready: oturum açık ve uygulama ekranları bağlı mı? Kök düzende bir kez kullanılır. */
export function useNotificationNavigation(ready: boolean): void {
  const response = useLastResponse();

  useEffect(() => {
    if (!response) return;
    const { content } = response.notification.request;
    const href =
      response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? targetHrefOf(content.data) : null;
    if (href !== null) {
      if (!ready) return;
      // navigate: aynı ekran zaten üstteyse ikinci kez açılmaz.
      router.navigate(href);
    }
    // Aynı dokunuş bir daha işlenmesin. Hedefi olmayan bildirimde (ör. hatırlatma) uygulama normal açılır.
    Notifications.clearLastNotificationResponse();
  }, [response, ready]);
}

/** Çıkışta çağrılır: bekleyen dokunuş, sonra giriş yapan başka bir hesabı eski hedefe götürmesin. */
export function clearPendingNotificationResponse(): void {
  if (!PUSH_SUPPORTED) return;
  try {
    Notifications.clearLastNotificationResponse();
  } catch (error: unknown) {
    console.error('Bekleyen bildirim yanıtı temizlenemedi', error);
  }
}

/**
 * Çıkışta çağrılır: bildirim çubuğunda duran talep bildirimlerini kapatır; sonra giriş yapan başka bir hesap bunlara
 * dokunup eski hedefe gitmesin. Talebe götürmeyen bildirimler (ör. 18:00 hatırlatması) kalır.
 * Hata yalnız kaydedilir, fırlatılmaz; biri kapatılamazsa diğerleri yine kapatılır.
 */
export async function dismissRequestNotifications(): Promise<void> {
  if (!PUSH_SUPPORTED) return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    const results = await Promise.allSettled(
      presented
        .filter(({ request }) => parseRequestTarget(request.content.data) !== null)
        .map(({ request }) => Notifications.dismissNotificationAsync(request.identifier)),
    );
    for (const result of results) {
      if (result.status === 'rejected') console.error('Talep bildirimi kapatılamadı', result.reason);
    }
  } catch (error: unknown) {
    console.error('Bildirim çubuğundaki talep bildirimleri okunamadı', error);
  }
}
