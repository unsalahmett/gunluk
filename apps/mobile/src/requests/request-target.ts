// 05 · GNL-7.3-T2: Bildirimden açılacak talep ekranı (/requests/[id]).
// Bildirim payload'ının tek tanımı burasıdır: data: { requestId }. Gönderen taraf GNL-7.3-T1'dedir (divizyon-veri);
// biçim değişirse yalnız parseRequestTarget değişir. Sunucu şimdilik ayrıca tab gönderiyor; mobilde sekme olmadığı
// için okunmaz.
// Saf fonksiyonlar (node --test ile çalışır); React Native'e ya da router'a bağlı değildir.

export type RequestTarget = { requestId: string };

/** Bildirimin data alanından hedefi okur. Talebe ait olmayan bildirimde (ör. 18:00 hatırlatması) null. */
export function parseRequestTarget(data: unknown): RequestTarget | null {
  if (typeof data !== 'object' || data === null) return null;
  const { requestId } = data as { requestId?: unknown };
  if (typeof requestId !== 'string' || requestId === '') return null;
  return { requestId };
}

/** Talep detayının adresi. */
export function requestTargetHref(target: RequestTarget) {
  return { pathname: '/requests/[id]' as const, params: { id: target.requestId } };
}
