// 04 · GNL-7.1-T1, 08 · GNL-7.6-T1: Program günü hatırlatması planlama mantığı.
// Saf fonksiyonlar (node --test ile çalışır); React Native ya da veritabanına bağlı değildir.

export const REMINDER_ID_PREFIX = 'daily-reminder-';
// 08 · GNL-7.6-T1: seçilebilen hatırlatma saatleri (İstanbul); varsayılan 18:00.
export const REMINDER_HOURS = [16, 17, 18, 19, 20] as const;
export type ReminderHour = (typeof REMINDER_HOURS)[number];
export const DEFAULT_REMINDER_HOUR: ReminderHour = 18;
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

export function isReminderHour(value: unknown): value is ReminderHour {
  return typeof value === 'number' && (REMINDER_HOURS as readonly number[]).includes(value);
}

/** Tercih satırındaki saati döner; satır yoksa, kolon boşsa ya da izinli saatlerden değilse varsayılan (18). */
export function reminderHourOf(row: { reminder_hour?: unknown } | null | undefined): ReminderHour {
  const hour = row?.reminder_hour;
  return isReminderHour(hour) ? hour : DEFAULT_REMINDER_HOUR;
}

/**
 * Kurulan hatırlatmaların zamanı, güne göre (ms). Telefonda saklanır: o gün uygulama hiç açılmasa da
 * hatırlatmanın gidip gitmediği buradan anlaşılır; saat değişince aynı gün ikincisi kurulmaz.
 */
export type PlannedReminders = Readonly<Record<string, number>>;

/** Saklanan kaydı okur. Eski biçim ({ day, at }) de okunur; bozuksa boş sayılır. */
export function parsePlannedReminders(raw: string | null): PlannedReminders {
  if (raw === null) return {};
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  if (typeof record.day === 'string' && typeof record.at === 'number') return { [record.day]: record.at };
  const planned: Record<string, number> = {};
  for (const [day, at] of Object.entries(record)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof at === 'number') planned[day] = at;
  }
  return planned;
}

/**
 * Hatırlatmalar silinirken kayıtta kalacak olan: yalnız bugünün, zamanı gelmiş (gitmiş) hatırlatması.
 * Zamanı gelmeden silinen hatırlatma gitmiş sayılmaz; yeniden açılınca o gün yine kurulabilir.
 */
export function firedTodayReminder(planned: PlannedReminders, today: string, now: Date): PlannedReminders {
  const at = planned[today];
  return at !== undefined && at <= now.getTime() ? { [today]: at } : {};
}

/** Yeni kurulum sonrası saklanacak kayıt: bugün gitmiş hatırlatma ve yeni kurulan bütün günler. */
export function nextPlannedReminders(input: {
  planned: PlannedReminders;
  today: string;
  now: Date;
  scheduled: PlannedReminders;
}): PlannedReminders {
  return { ...firedTodayReminder(input.planned, input.today, input.now), ...input.scheduled };
}

// Saat kolonu (divizyon-veri #288) veritabanına henüz uygulanmadıysa Postgres 42703, PostgREST PGRST204 döner.
const MISSING_COLUMN_CODES: ReadonlySet<string> = new Set(['42703', 'PGRST204']);

/** Hata, okunan kolonun veritabanında olmadığını mı söylüyor? */
export function isMissingColumnError(error: { code?: string } | null | undefined): boolean {
  return typeof error?.code === 'string' && MISSING_COLUMN_CODES.has(error.code);
}

/** Saati ekranda gösterilecek biçimde yazar: 18 → "18:00". */
export function reminderHourLabel(hour: ReminderHour): string {
  return `${hour}:00`;
}

export function reminderId(day: string): string {
  return `${REMINDER_ID_PREFIX}${day}`;
}

/** Verilen İstanbul gününün belirtilen saatini (varsayılan 18:00, UTC+3) Date olarak döner. */
export function reminderTime(day: string, hour: number = DEFAULT_REMINDER_HOUR): Date {
  const [year, month, date] = parseDay(day);
  return new Date(Date.UTC(year, month - 1, date, hour - ISTANBUL_OFFSET_HOURS, 0, 0));
}

/**
 * Bugünkü hatırlatmanın kurulacağı zamanı (ms) döner; kurulmayacaksa null.
 * - Önceden kurulan zaman (`previousTodayAt`) geçtiyse hatırlatma gitmiştir: aynı gün ikincisi kurulmaz.
 * - Yeni saat henüz gelmediyse yeni saate kurulur.
 * - Yeni saat geçmiş ama önceki hatırlatma hâlâ bekliyorsa önceki zaman korunur (yeni saat yarından geçerli olur).
 */
export function todayReminderAt(input: {
  today: string;
  now: Date;
  hour?: number;
  previousTodayAt?: number | null;
}): number | null {
  const nowMs = input.now.getTime();
  const previous = input.previousTodayAt ?? null;
  if (previous !== null && previous <= nowMs) return null;
  const next = reminderTime(input.today, input.hour ?? DEFAULT_REMINDER_HOUR).getTime();
  if (next > nowMs) return next;
  return previous;
}

/**
 * Bugünden başlayarak ufuktaki program günlerinden hatırlatma kurulacak benzersiz, sıralı günleri seçer.
 * Bugün kayıt varsa ya da hatırlatma saati şimdiden önceyse (veya eşitse) o gün dışlanır.
 * Bugünün kurulup kurulmayacağına todayReminderAt karar verir (saat değişince aynı gün ikinci hatırlatma gitmez).
 */
export function planReminderDays(input: {
  programDays: readonly string[];
  today: string;
  now: Date;
  hasEntryToday: boolean;
  hour?: number;
  previousTodayAt?: number | null;
  horizonDays?: number;
}): string[] {
  const horizonDays = input.horizonDays ?? REMINDER_HORIZON_DAYS;
  if (horizonDays <= 0) return [];
  const lastDay = addDays(input.today, horizonDays - 1);
  const nowMs = input.now.getTime();
  const hour = input.hour ?? DEFAULT_REMINDER_HOUR;
  const scheduled = new Set<string>();

  for (const day of input.programDays) {
    if (day < input.today || day > lastDay) continue;
    if (day === input.today) {
      if (input.hasEntryToday) continue;
      if (todayReminderAt({ today: day, now: input.now, hour, previousTodayAt: input.previousTodayAt }) === null) continue;
    } else if (reminderTime(day, hour).getTime() <= nowMs) continue;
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

