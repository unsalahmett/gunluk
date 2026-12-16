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
