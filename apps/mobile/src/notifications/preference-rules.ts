// 07 · GNL-7.5-T2: Bildirim tercihlerinin saf kuralları (node --test ile çalışır; React Native'e bağlı değildir).

export type NotificationPreferences = {
  /** Kayıt hatırlatması (GNL-7.1). */
  entryReminders: boolean;
  /** Talep bildirimleri (GNL-7.3, GNL-7.4). */
  requestNotifications: boolean;
};

export type PreferenceKey = keyof NotificationPreferences;

export type PreferenceRow = { entry_reminders: boolean | null; request_notifications: boolean | null } | null;

/** Satır yoksa ya da kolon boşsa tercih açık sayılır (GNL-7.5 AC2). */
export function preferencesFromRow(row: PreferenceRow): NotificationPreferences {
  return {
    entryReminders: row?.entry_reminders !== false,
    requestNotifications: row?.request_notifications !== false,
  };
}
