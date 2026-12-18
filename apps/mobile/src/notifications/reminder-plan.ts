// 04 · GNL-7.1-T1: Program günü hatırlatması planlama mantığı.
// Saf fonksiyonlar (node --test ile çalışır); React Native ya da veritabanına bağlı değildir.

export const REMINDER_ID_PREFIX = 'daily-reminder-';
export const REMINDER_HOUR_ISTANBUL = 18;
export const REMINDER_HORIZON_DAYS = 14;

const ISTANBUL_OFFSET_HOURS = 3;

function parseDay(day: string): [number, number, number] {
  const [year, month, date] = day.split('-').map(Number);
  return [year, month, date];
}

function addDays(day: string, offset: number): string {
  const [year, month, date] = parseDay(day);
  return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}

export function reminderId(day: string): string {
  return `${REMINDER_ID_PREFIX}${day}`;
}

/** Verilen İstanbul gününün belirtilen saatini (varsayılan 18:00, UTC+3) Date olarak döner. */
export function reminderTime(day: string, hour: number = REMINDER_HOUR_ISTANBUL): Date {
  const [year, month, date] = parseDay(day);
  return new Date(Date.UTC(year, month - 1, date, hour - ISTANBUL_OFFSET_HOURS, 0, 0));
}

/**
 * Bugünden başlayarak ufuktaki program günlerinden hatırlatma kurulacak benzersiz, sıralı günleri seçer.
 * Bugün kayıt varsa ya da hatırlatma saati şimdiden önceyse (veya eşitse) o gün dışlanır.
 */
export function planReminderDays(input: {
  programDays: readonly string[];
  today: string;
  now: Date;
  hasEntryToday: boolean;
  horizonDays?: number;
}): string[] {
  const horizonDays = input.horizonDays ?? REMINDER_HORIZON_DAYS;
  if (horizonDays <= 0) return [];
  const lastDay = addDays(input.today, horizonDays - 1);
  const nowMs = input.now.getTime();
  const scheduled = new Set<string>();

  for (const day of input.programDays) {
    if (day < input.today || day > lastDay) continue;
    if (input.hasEntryToday && day === input.today) continue;
    if (reminderTime(day).getTime() <= nowMs) continue;
    scheduled.add(day);
  }

  return [...scheduled].sort();
}

/** Kayıt hatırlatması tercihi (GNL-7.5-T1, gunluk.notification_preferences.entry_reminders). */
export type EntryReminderPreference = { entry_reminders: boolean | null } | null | undefined;

// PostgREST'in "tablo bulunamadı" kodları: tercih tablosu veritabanına henüz uygulanmamışsa.
const MISSING_TABLE_CODES = new Set(['PGRST205', '42P01']);

/**
 * Kayıt hatırlatması açık mı? Satırı olmayan kişide (yeni hesap) ve kolon boşsa açık sayılır (GNL-7.5 AC2).
 * Tercih tablosu henüz yoksa da açık sayılır; hatırlatma tablonun uygulanmasını beklemeden çalışmayı sürdürür.
 */
export function entryRemindersEnabled(
  row: EntryReminderPreference,
  error?: { code?: string | null } | null,
): boolean {
  if (error) {
    if (error.code && MISSING_TABLE_CODES.has(error.code)) return true;
    throw error;
  }
  return row?.entry_reminders !== false;
}

/**
 * Uygulama öne geldiğinde ne yapılacağı (GNL-7.5-T1, QA bulgusu 17 Aralık).
 * 'full': tam kurulum (izin, etkinlik, program günleri, takvim; birkaç istek). Sık öne gelişte ağı yormamak için
 * en çok `intervalMs`'de bir.
 * 'preference': yalnız kayıt hatırlatması tercihi okunur (tek istek). Başka telefonda kapatılan tercih, bekleme
 * süresini beklemeden bu telefondaki kurulu hatırlatmayı da siler.
 */
export function foregroundSyncKind(nowMs: number, lastFullSyncMs: number, intervalMs: number): 'full' | 'preference' {
  return nowMs - lastFullSyncMs >= intervalMs ? 'full' : 'preference';
}

/**
 * Tercih okunduktan sonra yapılacak iş. Kapalıysa kurulu hatırlatmalar silinir. Açıksa ama telefonda kurulu
 * hatırlatma yoksa tercih yeni açılmış olabilir: tam kurulum yapılır. Açık ve kuruluysa bir şey yapılmaz.
 */
export function preferenceAction(enabled: boolean, hasScheduledReminders: boolean): 'clear' | 'full' | 'none' {
  if (!enabled) return hasScheduledReminders ? 'clear' : 'none';
  return hasScheduledReminders ? 'none' : 'full';
}

