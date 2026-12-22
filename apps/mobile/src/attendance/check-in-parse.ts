// QR ile etkinlik katılımının saf kısmı: QR'dan anahtarı çıkarma ve veritabanı hatasını sonuca çevirme.
// Supabase'e bağlı değil; birim testi (check-in-parse.test.ts) cihazsız çalışsın diye check-in.ts'ten ayrıldı.

export type CheckInResult =
  | 'ok'
  | 'already'
  | 'too-far'
  | 'closed'
  | 'invalid'
  | 'not-member'
  | 'location-denied'
  | 'location-unavailable'
  | 'failed';

/**
 * QR'ın içinden katılım anahtarını çıkarır. QR içeriği doğrudan `event_checkin_points.token`'dır (32 karakter hex;
 * divizyon-veri docs/gunluk/etkinlik-katilimi.md). `token` parametresi taşıyan bağlantı biçimi
 * (ör. gunluk://check-in?token=...) ileride panel bağlantı üretirse diye ayrıca kabul edilir.
 */
export function tokenFromQr(raw: string): string | null {
  const text = raw.trim();
  if (text === '' || text.length > 512) return null;
  const match = /[?&]token=([^&#]+)/.exec(text);
  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return null;
    }
  }
  return /^[A-Za-z0-9_-]{8,128}$/.test(text) ? text : null;
}

/**
 * gunluk.check_in hatasını sonuca çevirir. 42501 hem "üye değil" hem "konum dışı" için kullanılıyor;
 * ikisi yalnız mesaj metninin başıyla ayrılıyor.
 */
export function resultOfError(error: { code?: string; message?: string }): CheckInResult {
  const message = error.message ?? '';
  if (error.code === '22023') return 'invalid';
  if (error.code === '55000') return 'closed';
  if (error.code === '42501' && message.startsWith('outside the event location')) return 'too-far';
  if (error.code === '42501' && message.startsWith('not an active squad member')) return 'not-member';
  return 'failed';
}
