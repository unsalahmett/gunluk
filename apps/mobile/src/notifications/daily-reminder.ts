// 04 · GNL-7.1-T1, 08 · GNL-7.6-T1: Program günlerinde kişinin seçtiği saatte (varsayılan 18:00, İstanbul) yerel
// kayıt hatırlatması kurar ve iptal eder.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import { fetchEntryCalendar } from '../gunluk/entry-calendar-query';
import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { todayInIstanbul } from '../records/record-date';
import { ensureNotificationChannel, PUSH_SUPPORTED, readPermission } from './push-registration';
import {
  DEFAULT_REMINDER_HOUR,
  entryRemindersEnabled,
  firedTodayReminder,
  isMissingColumnError,
  nextPlannedReminders,
  parsePlannedReminders,
  planReminderDays,
  preferenceAction,
  REMINDER_HORIZON_DAYS,
  REMINDER_ID_PREFIX,
  reminderId,
  reminderTime,
  reminderHourOf,
  todayReminderAt,
} from './reminder-plan';
import type { PlannedReminders, ReminderHour } from './reminder-plan';

const TITLE = 'Divizyon Günlüğü';
const BODY = 'Bugün henüz kayıt bırakmadın. Ne yaşadın, sana ne kattı merak ediyorum?';
const ANDROID_CHANNEL_ID = 'default';
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;
// Kurulan hatırlatmaların günü ve zamanı (PlannedReminders); saat değişince aynı gün ikinci hatırlatma gitmesin diye
// tutulur. Anahtar adı eski sürümle aynı kaldı; eski biçimdeki kayıt da okunur.
const PLANNED_KEY = 'daily-reminder-today';

// Kurma ve iptal işleri sırayla çalışır (biri bitmeden diğeri başlamaz): kayıt sonrası iptal ya da çıkış,
// yarıda kalan bir kurmanın üstüne binip bildirimi geri bırakamaz.
let queue: Promise<void> = Promise.resolve();
let syncQueued = false;
// Kayıt bırakılan gün; sunucu takvimi henüz güncellenmemiş olsa da o günün hatırlatması kurulmaz.
let entrySavedOn: string | null = null;

function enqueue(job: () => Promise<void>): Promise<void> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

async function fetchProgramDays(year: number, month: number, day: number): Promise<string[]> {
  const startIso = new Date(Date.UTC(year, month - 1, day) - ISTANBUL_OFFSET_MS).toISOString();
  const endIso = new Date(Date.UTC(year, month - 1, day + REMINDER_HORIZON_DAYS) - ISTANBUL_OFFSET_MS).toISOString();
  const { data, error } = await supabase
    .schema('ortak')
    .from('events')
    .select('starts_at')
    .eq('kind', 'program_gunu')
    .gte('starts_at', startIso)
    .lt('starts_at', endIso)
    .overrideTypes<{ starts_at: string }[], { merge: false }>();
  if (error) throw error;
  return data.map((row) => istanbulDateOf(row.starts_at));
}

// oturum/membership.ts'teki fetchIsActive ile aynı kural; o dosya OturumSaglayici'yi içe aktardığı için buradan
// kullanılırsa döngüsel içe aktarma oluşur (OturumSaglayici → daily-reminder → membership → OturumSaglayici).
async function fetchIsActive(userId: string): Promise<boolean> {
  const { data, error } = await supabase.schema('ortak').from('users').select('is_active').eq('id', userId).maybeSingle();
  if (error) throw new Error(`Üyelik durumu okunamadı: ${error.message}`);
  return data?.is_active !== false;
}

// GNL-7.5-T1, GNL-7.6-T1: kayıt hatırlatması açık mı ve hangi saatte. Tercih hesaba bağlıdır
// (gunluk.notification_preferences); satır yoksa açık ve saat 18 sayılır.
async function fetchReminderPreferences(userId: string): Promise<{ enabled: boolean; hour: ReminderHour }> {
  const preferences = supabase.schema('gunluk').from('notification_preferences');
  const withHour = await preferences
    .select('entry_reminders, reminder_hour')
    .eq('user_id', userId)
    .maybeSingle();
  if (isMissingColumnError(withHour.error)) {
    const { data, error } = await preferences.select('entry_reminders').eq('user_id', userId).maybeSingle();
    return { enabled: entryRemindersEnabled(data, error), hour: DEFAULT_REMINDER_HOUR };
  }
  return { enabled: entryRemindersEnabled(withHour.data, withHour.error), hour: reminderHourOf(withHour.data) };
}

// Okunamazsa null: kurulum kayıt yokmuş gibi sürer, kaydı yalnız silen işler ise üstüne yazmaz.
async function readPlannedReminders(): Promise<PlannedReminders | null> {
  try {
    return parsePlannedReminders(await AsyncStorage.getItem(PLANNED_KEY));
  } catch {
    return null;
  }
}

// Hatırlatmalar silinince kayıtta yalnız bugün gitmiş olan kalır (bkz. firedTodayReminder).
async function keepFiredTodayOnly(): Promise<void> {
  const planned = await readPlannedReminders();
  if (planned === null) return;
  const now = new Date();
  await AsyncStorage.setItem(PLANNED_KEY, JSON.stringify(firedTodayReminder(planned, todayInIstanbul(now), now)));
}

async function clearScheduledDailyReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of scheduled) {
    if (item.identifier.startsWith(REMINDER_ID_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    }
  }
}

async function doSync(userId: string): Promise<void> {
  try {
    if (!(await readPermission()).granted) {
      // İzin yokken hatırlatma kurulmaz; önceden kurulmuş olanlar da kalmaz, yoksa izin sonradan açılınca (kişi
      // hatırlatmayı bu arada kapatmış olsa bile) eşitleme çalışana kadar çalabilir.
      await clearScheduledDailyReminders();
      await keepFiredTodayOnly();
      return;
    }
    if (!(await fetchIsActive(userId))) {
      await clearScheduledDailyReminders();
      // Gitmiş hatırlatma kalır: hesap aynı gün yeniden açılıp saat değişirse ikincisi kurulmaz.
      await keepFiredTodayOnly();
      return;
    }
    const { enabled, hour } = await fetchReminderPreferences(userId);
    // Kapatılınca bugün gitmiş hatırlatmanın kaydı kalır: yeniden açılınca aynı gün ikincisi kurulmaz.
    if (!enabled) {
      await clearScheduledDailyReminders();
      await keepFiredTodayOnly();
      return;
    }

    const now = new Date();
    const today = todayInIstanbul(now);
    const [year, month, day] = today.split('-').map(Number);
    const [programDays, calendar] = await Promise.all([
      fetchProgramDays(year, month, day),
      fetchEntryCalendar({ year, month }),
    ]);
    const hasEntryToday = entrySavedOn === today || calendar.days.get(today)?.status === 'entry';
    const planned = (await readPlannedReminders()) ?? {};
    const previousTodayAt = planned[today] ?? null;
    const days = planReminderDays({ programDays, today, now, hasEntryToday, hour, previousTodayAt });
    const todayAt = todayReminderAt({ today, now, hour, previousTodayAt });
    const timeOf = (targetDay: string): number =>
      targetDay === today && todayAt !== null ? todayAt : reminderTime(targetDay, hour).getTime();

    await ensureNotificationChannel();
    await clearScheduledDailyReminders();
    for (const targetDay of days) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminderId(targetDay),
        content: { title: TITLE, body: BODY },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(timeOf(targetDay)),
          channelId: ANDROID_CHANNEL_ID,
        },
      });
    }
    const scheduled = Object.fromEntries(days.map((targetDay) => [targetDay, timeOf(targetDay)]));
    await AsyncStorage.setItem(PLANNED_KEY, JSON.stringify(nextPlannedReminders({ planned, today, now, scheduled })));
  } catch (error: unknown) {
    console.error('Günlük hatırlatma kurulamadı', error);
  }
}

/**
 * Oturumdaki etkin katılımcının ufuktaki program günü hatırlatmalarını yerel olarak yeniler.
 * Kayıt hatırlatması tercihi kapalıysa kurulu hatırlatmaları siler (GNL-7.5-T1). Tercih değişince de çağrılmalı.
 */
export function syncDailyReminders(userId: string): Promise<void> {
  if (!PUSH_SUPPORTED) return Promise.resolve();
  // Sırada başlamamış bir kurma varsa ikincisi eklenmez; o iş zaten güncel veriyi okuyacak.
  if (syncQueued) return queue;
  syncQueued = true;
  return enqueue(async () => {
    syncQueued = false;
    await doSync(userId);
  });
}

async function hasScheduledDailyReminders(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.some((item) => item.identifier.startsWith(REMINDER_ID_PREFIX));
}

/**
 * Yalnız kayıt hatırlatması tercihini uygular (tek istek): kapalıysa kurulu hatırlatmaları siler; açıksa ve kurulu
 * hatırlatma yoksa tam kurulum yapar (GNL-7.5-T1). Uygulama her öne geldiğinde, tam kurulumun 5 dakikalık
 * beklemesinden bağımsız çağrılır; başka telefonda kapatılan tercih bu telefona da hemen yansır.
 */
export function applyEntryReminderPreference(userId: string): Promise<void> {
  if (!PUSH_SUPPORTED) return Promise.resolve();
  return enqueue(async () => {
    try {
      if (!(await readPermission()).granted) return;
      const { enabled } = await fetchReminderPreferences(userId);
      const action = preferenceAction(enabled, await hasScheduledDailyReminders());
      if (action === 'clear') {
        await clearScheduledDailyReminders();
        // Zamanı gelmeden silinen hatırlatma gitmiş sayılmasın: aynı gün yeniden açılırsa kurulabilir.
        await keepFiredTodayOnly();
      }
      if (action === 'full') await doSync(userId);
    } catch (error: unknown) {
      console.error('Kayıt hatırlatması tercihi uygulanamadı', error);
    }
  });
}

/** Bugünkü program günü hatırlatmasını iptal eder (kayıt bırakılınca çağrılır). */
export function cancelTodayReminder(): Promise<void> {
  if (!PUSH_SUPPORTED) return Promise.resolve();
  const today = todayInIstanbul();
  entrySavedOn = today;
  return enqueue(async () => {
    try {
      await Notifications.cancelScheduledNotificationAsync(reminderId(today));
      // Kayıt bırakıldı: bugünün hatırlatması gitmeden silindi, kayıtta da kalmaz.
      const planned = await readPlannedReminders();
      if (planned !== null) {
        const { [today]: _cancelled, ...rest } = planned;
        await AsyncStorage.setItem(PLANNED_KEY, JSON.stringify(rest));
      }
    } catch (error: unknown) {
      console.error('Bugünkü günlük hatırlatma iptal edilemedi', error);
    }
  });
}

/**
 * Kurulmuş tüm günlük hatırlatmaları iptal eder (çıkışta ve oturum kapanınca çağrılır). Kayıt da silinir:
 * aynı telefonda başka biri giriş yapabilir.
 */
export function cancelAllDailyReminders(): Promise<void> {
  if (!PUSH_SUPPORTED) return Promise.resolve();
  entrySavedOn = null;
  return enqueue(async () => {
    try {
      await clearScheduledDailyReminders();
      await AsyncStorage.removeItem(PLANNED_KEY);
    } catch (error: unknown) {
      console.error('Günlük hatırlatmalar iptal edilemedi', error);
    }
  });
}
