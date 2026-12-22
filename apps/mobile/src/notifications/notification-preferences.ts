// 07 · GNL-7.5-T2: Bildirim tercihlerini (gunluk.notification_preferences, GNL-7.5-T1) okur ve yazar.
// Tercih hesaba bağlıdır; satırı olmayan kişide iki tercih de açık sayılır. RLS: kişi yalnız kendi satırını görür.
import { supabase } from '../lib/supabase';
import { classifySaveFailure, type SaveFailure } from '../records/record-rules';
import { preferencesFromRow, type NotificationPreferences, type PreferenceKey } from './preference-rules';
import { isMissingColumnError, reminderHourOf, type ReminderHour } from './reminder-plan';

/**
 * Ekranın gösterdiği tercihler: iki anahtar ve hatırlatma saati (08 · GNL-7.6-T1, varsayılan 18).
 * `reminderHour` null: saat kolonu veritabanında henüz yok; ekran Saat satırını göstermez.
 */
export type NotificationSettings = NotificationPreferences & { reminderHour: ReminderHour | null };

export async function fetchNotificationPreferences(): Promise<NotificationSettings> {
  const preferences = supabase.schema('gunluk').from('notification_preferences');
  const withHour = await preferences.select('entry_reminders, request_notifications, reminder_hour').maybeSingle();
  if (isMissingColumnError(withHour.error)) {
    // Saat kolonu henüz uygulanmadıysa iki anahtar yine de çalışır.
    const { data, error } = await preferences.select('entry_reminders, request_notifications').maybeSingle();
    if (error) throw error;
    return { ...preferencesFromRow(data), reminderHour: null };
  }
  if (withHour.error) throw withHour.error;
  return { ...preferencesFromRow(withHour.data), reminderHour: reminderHourOf(withHour.data) };
}

export type SavePreferenceResult = { ok: true } | { ok: false; failure: SaveFailure };

type PreferenceValues = { entry_reminders?: boolean; request_notifications?: boolean; reminder_hour?: ReminderHour };

/**
 * Verilen kolonları kaydeder; satır yoksa oluşur, varsa yalnız bu kolonlar güncellenir (öbür tercihler korunur).
 * İstisna fırlatmaz: ağa ulaşılamadıysa `offline`, sunucu reddettiyse `rejected` döner.
 */
async function upsertPreferences(values: PreferenceValues): Promise<SavePreferenceResult> {
  try {
    const { error, status } = await supabase
      .schema('gunluk')
      .from('notification_preferences')
      .upsert(values, { onConflict: 'user_id' });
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

/** Tek bir anahtarı kaydeder; öbür tercih ve saat korunur. */
export function savePreference(key: PreferenceKey, value: boolean): Promise<SavePreferenceResult> {
  return upsertPreferences(key === 'entryReminders' ? { entry_reminders: value } : { request_notifications: value });
}

/** 08 · GNL-7.6-T1: hatırlatma saatini kaydeder (16–20; tablo başka değeri reddeder). İki anahtar korunur. */
export function saveReminderHour(hour: ReminderHour): Promise<SavePreferenceResult> {
  return upsertPreferences({ reminder_hour: hour });
}
