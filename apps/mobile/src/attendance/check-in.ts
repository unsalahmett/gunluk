// QR ile etkinlik katılımı (revizyon 28). Kaynak: divizyon-veri gunluk.check_in(p_token, p_latitude, p_longitude).
// Fonksiyon kodu, okutma penceresini, squad üyeliğini ve uzaklığı veritabanında denetler; aynı etkinlikte ikinci okutma
// yeni kayıt açmaz (event_attendance'ın anahtarı etkinlik + kişi). Kullanıcıya iç ayrıntı (SQL, mesaj) gösterilmez.

import { supabase } from '../lib/supabase';
import { resultOfError, type CheckInResult } from './check-in-parse';

export { tokenFromQr, type CheckInResult } from './check-in-parse';

type AttendanceRow = { event_id: number; checked_in_at: string | null };

type Position = { latitude: number; longitude: number };

/** Konum yalnız okutma anında bir kez alınır; saklanmaz. */
async function currentPosition(): Promise<Position | 'denied' | 'unavailable'> {
  try {
    // Konum modülü yeni geliştirme derlemesiyle gelir; eski derlemede yoksa uygulama çökmesin diye burada yüklenir.
    const Location = await import('expo-location');
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return 'denied';
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch (error) {
    console.error('Konum alınamadı', error);
    return 'unavailable';
  }
}

export async function checkIn(token: string): Promise<CheckInResult> {
  const position = await currentPosition();
  if (position === 'denied') return 'location-denied';
  if (position === 'unavailable') return 'location-unavailable';

  const startedAt = Date.now();
  const { data, error } = await supabase
    .schema('gunluk')
    .rpc('check_in', { p_token: token, p_latitude: position.latitude, p_longitude: position.longitude });
  if (error) {
    const result = resultOfError(error);
    if (result === 'failed') console.error('Katılım kaydedilemedi', error);
    return result;
  }
  // Kayıt zaten varsa fonksiyon eski satırı döner: okutma saati bu istekten eskiyse ikinci okutmadır.
  // (Telefon saati kayabileceği için bir dakikalık pay bırakılır.)
  const row = data as AttendanceRow | null;
  const checkedAt = row?.checked_in_at ? Date.parse(row.checked_in_at) : NaN;
  return Number.isFinite(checkedAt) && checkedAt < startedAt - 60_000 ? 'already' : 'ok';
}
