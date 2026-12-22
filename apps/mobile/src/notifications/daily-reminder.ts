// 04 · GNL-7.1-T1: Program günlerinde saat 18:00 (İstanbul) yerel kayıt hatırlatması kurar ve iptal eder.
import * as Notifications from 'expo-notifications';

import { fetchEntryCalendar } from '../gunluk/entry-calendar-query';
import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { todayInIstanbul } from '../records/record-date';
import { ensureNotificationChannel, PUSH_SUPPORTED, readPermission } from './push-registration';
import {
  entryRemindersEnabled,
  planReminderDays,
  preferenceAction,
  REMINDER_HORIZON_DAYS,
  REMINDER_ID_PREFIX,
  reminderId,
  reminderTime,
} from './reminder-plan';

const TITLE = 'Divizyon Günlüğü';
const BODY = 'Bugün henüz kayıt bırakmadın. Ne yaşadın, sana ne kattı merak ediyorum?';
const ANDROID_CHANNEL_ID = 'default';
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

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

// GNL-7.5-T1: kişi kayıt hatırlatmasını kapattıysa hatırlatma kurulmaz, kuruluysa silinir. Tercih hesaba bağlıdır
// (gunluk.notification_preferences); satır yoksa açık sayılır.
async function fetchEntryRemindersEnabled(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('notification_preferences')
    .select('entry_reminders')
    .eq('user_id', userId)
    .maybeSingle();
  return entryRemindersEnabled(data, error);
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
      return;
    }
    if (!(await fetchIsActive(userId)) || !(await fetchEntryRemindersEnabled(userId))) {
      await clearScheduledDailyReminders();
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
    const days = planReminderDays({ programDays, today, now, hasEntryToday });

    await ensureNotificationChannel();
    await clearScheduledDailyReminders();
    for (const targetDay of days) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminderId(targetDay),
        content: { title: TITLE, body: BODY },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderTime(targetDay),
          channelId: ANDROID_CHANNEL_ID,
        },
      });
    }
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
      const enabled = await fetchEntryRemindersEnabled(userId);
      const action = preferenceAction(enabled, await hasScheduledDailyReminders());
      if (action === 'clear') await clearScheduledDailyReminders();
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
    } catch (error: unknown) {
      console.error('Bugünkü günlük hatırlatma iptal edilemedi', error);
    }
  });
}

/** Kurulmuş tüm günlük hatırlatmaları iptal eder (çıkışta ve oturum kapanınca çağrılır). */
export function cancelAllDailyReminders(): Promise<void> {
  if (!PUSH_SUPPORTED) return Promise.resolve();
  entrySavedOn = null;
  return enqueue(async () => {
    try {
      await clearScheduledDailyReminders();
    } catch (error: unknown) {
      console.error('Günlük hatırlatmalar iptal edilemedi', error);
    }
  });
}
