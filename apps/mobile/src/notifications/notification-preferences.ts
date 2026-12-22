// 07 · GNL-7.5-T2: Bildirim tercihlerini (gunluk.notification_preferences, GNL-7.5-T1) okur ve yazar.
// Tercih hesaba bağlıdır; satırı olmayan kişide iki tercih de açık sayılır. RLS: kişi yalnız kendi satırını görür.
import { supabase } from '../lib/supabase';
import { classifySaveFailure, type SaveFailure } from '../records/record-rules';
import { preferencesFromRow, type NotificationPreferences, type PreferenceKey } from './preference-rules';

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('notification_preferences')
    .select('entry_reminders, request_notifications')
    .maybeSingle();
  if (error) throw error;
  return preferencesFromRow(data);
}

export type SavePreferenceResult = { ok: true } | { ok: false; failure: SaveFailure };

/**
 * Tek bir tercihi kaydeder; satır yoksa oluşur, varsa yalnız bu kolon güncellenir (öbür tercih ve saat korunur).
 * İstisna fırlatmaz: ağa ulaşılamadıysa `offline`, sunucu reddettiyse `rejected` döner.
 */
export async function savePreference(key: PreferenceKey, value: boolean): Promise<SavePreferenceResult> {
  try {
    const { error, status } = await supabase
      .schema('gunluk')
      .from('notification_preferences')
      .upsert(key === 'entryReminders' ? { entry_reminders: value } : { request_notifications: value }, {
        onConflict: 'user_id',
      });
    if (error) {
      console.error('Bildirim tercihi kaydedilemedi', error);
      return { ok: false, failure: classifySaveFailure({ status, error }) };
    }
    return { ok: true };
  } catch (error: unknown) {
    // Ağ yokken fetch fırlatabilir; sunucuya ulaşılmadığı için çevrimdışı sayılır.
    console.error('Bildirim tercihi kaydedilirken beklenmeyen hata', error);
    return { ok: false, failure: 'offline' };
  }
}
