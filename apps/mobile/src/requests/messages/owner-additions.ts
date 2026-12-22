// CU-z8r3fee5bw · "Eklenen bilgi": talep sahibinin talebe sonradan eklediği bilgiler.
//
// Saf fonksiyonlar (React Native ve Supabase importu yok); birim testi owner-additions.test.ts.
// Eklenen bilgi: talep sahibinin (sender_role = owner) yazdığı, çözüm olarak işaretlenmemiş mesajlar.
// Çözüm işaretli mesaj burada tekrar gösterilmez; çözümü durum kutusundaki Çözüm bölümü gösterir.

// Talep sahibinin mesajında veritabanı tetikleyicisinin yazdığı sender_role
// (request_messages_before_insert). Etiketi sender-role.ts'te.
const OWNER_SENDER_ROLE = 'owner';

/** "Bilgi ekle" alanına yazılabilecek en fazla karakter. */
export const ADDITION_MAX_LENGTH = 500;

export type AdditionCandidate = {
  id: string;
  senderRole: string;
  isResolution: boolean;
  // ISO 8601 (sunucunun yazdığı created_at)
  createdAt: string;
};

/** a, b'den önce mi gelir? Zamana göre; eşitse küçük id önce (sorgu sırasıyla aynı). */
function compareOldestFirst(a: AdditionCandidate, b: AdditionCandidate): number {
  const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Talep sahibinin çözüm olmayan mesajları, eskiden yeniye. Girdinin sırasına güvenmez, girdiyi değiştirmez. */
export function selectOwnerAdditions<T extends AdditionCandidate>(messages: readonly T[]): T[] {
  return messages
    .filter((message) => message.senderRole === OWNER_SENDER_ROLE && !message.isResolution)
    .sort(compareOldestFirst);
}

/**
 * Eklenecek bilgi gönderilebilir mi: boşluk dışında en az bir karakter (DB kısıtı `body ~ '\S'`) ve
 * en fazla ADDITION_MAX_LENGTH karakter. Asıl kontrolü veritabanı da yapar.
 */
export function canSubmitAddition(body: string): boolean {
  return /\S/.test(body) && body.length <= ADDITION_MAX_LENGTH;
}
