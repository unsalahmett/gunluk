// Kendi mesajını düzenleme kuralları (GNL-2.11-T1). React Native'e bağımlı değildir; tek başına denenebilir.
// Asıl koruma veritabanında: "request_messages: sahibi 15 dk icinde duzenler" politikası mesajı yazan kişiye
// ve sistem saatine göre 15 dakikaya izin verir (divizyon-veri 20261208095000). Buradaki kontrol yalnız
// "Düzenle" düğmesini doğru zamanda göstermek içindir.

/** Düzenleme penceresi: mesaj gönderildikten sonra 15 dakika. Politikadaki süreyle aynı. */
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

type EditableMessage = { senderId: string; createdAt: string };

/**
 * Mesajı şu an düzenleyebilir mi? Yalnız mesajı yazan kişi ve gönderimden sonraki 15 dakika içinde.
 * `nowMs` sunucu saatine çevrilmiş şimdiki zamandır (telefonun saati değil); bkz. server-clock.ts.
 */
export function canEditMessage(
  message: EditableMessage,
  userId: string | null,
  nowMs: number,
): boolean {
  if (userId === null || message.senderId !== userId) return false;
  return editTimeLeftMs(message, nowMs) > 0;
}

/** Düzenleme süresinden kalan milisaniye; süre dolduysa ya da tarih geçersizse 0. */
export function editTimeLeftMs(message: Pick<EditableMessage, 'createdAt'>, nowMs: number): number {
  const createdMs = Date.parse(message.createdAt);
  if (Number.isNaN(createdMs)) return 0;
  return Math.max(0, createdMs + EDIT_WINDOW_MS - nowMs);
}

/** Boş mesaj kaydedilemez (AC); yalnız boşluk, satır sonu ya da sekmeden oluşan metin de boştur. */
export function isBlankMessage(body: string): boolean {
  return !/\S/.test(body);
}

/** Kaydet düğmesi açılsın mı? Metin boş olmamalı ve değişmiş olmalı. */
export function canSaveEdit(original: string, edited: string): boolean {
  return !isBlankMessage(edited) && edited !== original;
}
