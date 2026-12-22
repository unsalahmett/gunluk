// Program günü hatırlatma planlamasının birim testi (GNL-7.1-T1). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_REMINDER_HOUR,
  entryRemindersEnabled,
  firedTodayReminder,
  foregroundSyncKind,
  isMissingColumnError,
  isReminderHour,
  nextPlannedReminders,
  parsePlannedReminders,
  planReminderDays,
  preferenceAction,
  REMINDER_HOURS,
  reminderHourLabel,
  reminderHourOf,
  reminderId,
  reminderTime,
  todayReminderAt,
} from './reminder-plan.ts';

test('hafta içi program günleri planlanır, program dışı hafta sonları eklenmez', () => {
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18', '2026-12-21'],
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-17', '2026-12-18', '2026-12-21']);
});

test('bugün kayıt bırakılmışsa bugün atlanır', () => {
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    hasEntryToday: true,
  });
  assert.deepEqual(days, ['2026-12-18']);
});

test('İstanbul saatiyle 18:00 geçilmişse veya tam saatse bugün atlanır', () => {
  const after = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T15:30:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(after, ['2026-12-18']);

  const exact = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T15:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(exact, ['2026-12-18']);
});

test('saat 14:59 UTC iken kayıt yoksa bugün planlanır', () => {
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T14:59:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-17', '2026-12-18']);
});

test('14 günlük ufkun dışındaki günler elenir', () => {
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-30', '2026-12-31', '2027-01-04'],
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-17', '2026-12-30']);
});

test('geçmiş program günleri elenir', () => {
  const days = planReminderDays({
    programDays: ['2026-12-15', '2026-12-16', '2026-12-17'],
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-17']);
});

test('tekrarlayan günler teke indirilir ve sıralanır', () => {
  const days = planReminderDays({
    programDays: ['2026-12-21', '2026-12-17', '2026-12-21', '2026-12-18', '2026-12-17'],
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-17', '2026-12-18', '2026-12-21']);
});

test('reminderTime 18:00 İstanbul saatini UTC Date olarak üretir ve kimlik öneki doğrudur', () => {
  assert.equal(reminderTime('2026-12-17').getTime(), new Date('2026-12-17T15:00:00Z').getTime());
  assert.equal(reminderId('2026-12-17'), 'daily-reminder-2026-12-17');
});

test('ay ve yıl sonunda 14 günlük ufuk doğru hesaplanır', () => {
  const days = planReminderDays({
    programDays: ['2026-12-31', '2027-01-04', '2027-01-13', '2027-01-14'],
    today: '2026-12-31',
    now: new Date('2026-12-31T09:00:00Z'),
    hasEntryToday: false,
  });
  assert.deepEqual(days, ['2026-12-31', '2027-01-04', '2027-01-13']);
});

// GNL-7.5-T1 · Kayıt hatırlatması tercihi
test('tercih satırı yoksa (yeni hesap) hatırlatma açık', () => {
  assert.equal(entryRemindersEnabled(null), true);
  assert.equal(entryRemindersEnabled(undefined), true);
});

test('tercih açıksa açık, kapalıysa kapalı', () => {
  assert.equal(entryRemindersEnabled({ entry_reminders: true }), true);
  assert.equal(entryRemindersEnabled({ entry_reminders: false }), false);
  assert.equal(entryRemindersEnabled({ entry_reminders: null }), true);
});

test('tercih tablosu henüz yoksa hatırlatma çalışmayı sürdürür', () => {
  assert.equal(entryRemindersEnabled(null, { code: 'PGRST205' }), true);
  assert.equal(entryRemindersEnabled(null, { code: '42P01' }), true);
});

test('başka bir okuma hatası yutulmaz', () => {
  assert.throws(() => entryRemindersEnabled(null, { code: '42501' }));
});

test('08: seçilen saat kullanılır (20:00 İstanbul = 17:00Z)', () => {
  assert.equal(reminderTime('2026-12-17', 20).toISOString(), '2026-12-17T17:00:00.000Z');
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T16:00:00Z'), // 19:00 İstanbul: 18:00 geçti, 20:00 gelmedi
    hasEntryToday: false,
    hour: 20,
  });
  assert.deepEqual(days, ['2026-12-17', '2026-12-18']);
});

test('08: bugünün hatırlatması gittiyse saat ileri alınsa da aynı gün ikincisi kurulmaz', () => {
  const days = planReminderDays({
    programDays: ['2026-12-17', '2026-12-18'],
    today: '2026-12-17',
    now: new Date('2026-12-17T16:00:00Z'), // 19:00 İstanbul
    hasEntryToday: false,
    hour: 20,
    previousTodayAt: reminderTime('2026-12-17', 18).getTime(),
  });
  assert.deepEqual(days, ['2026-12-18']);
});

test('08: bugünün hatırlatması henüz gitmediyse yeni saate kurulur', () => {
  const at = todayReminderAt({
    today: '2026-12-17',
    now: new Date('2026-12-17T13:00:00Z'), // 16:00 İstanbul
    hour: 17,
    previousTodayAt: reminderTime('2026-12-17', 20).getTime(),
  });
  assert.equal(at, reminderTime('2026-12-17', 17).getTime());
});

test('08: yeni saat geçmiş ama önceki hatırlatma bekliyorsa önceki saat korunur', () => {
  const input = {
    today: '2026-12-17',
    now: new Date('2026-12-17T16:30:00Z'), // 19:30 İstanbul; 20:00 bekliyor, 19:00 seçildi
    hour: 19,
    previousTodayAt: reminderTime('2026-12-17', 20).getTime(),
  };
  assert.equal(todayReminderAt(input), reminderTime('2026-12-17', 20).getTime());
  assert.deepEqual(planReminderDays({ ...input, programDays: ['2026-12-17'], hasEntryToday: false }), ['2026-12-17']);
});

test('08: önceki kayıt yokken yeni saat geçmişse bugün kurulmaz', () => {
  const at = todayReminderAt({ today: '2026-12-17', now: new Date('2026-12-17T16:30:00Z'), hour: 19 });
  assert.equal(at, null);
});

test('08: yalnız 16, 17, 18, 19 ve 20 geçerli saatlerdir', () => {
  for (const hour of REMINDER_HOURS) assert.equal(isReminderHour(hour), true);
  for (const value of [15, 21, 18.5, '18', null, undefined]) assert.equal(isReminderHour(value), false);
  assert.equal(DEFAULT_REMINDER_HOUR, 18);
});

test('08: saat tercih satırından okunur; satır yoksa ya da geçersizse 18', () => {
  assert.equal(reminderHourOf({ reminder_hour: 20 }), 20);
  assert.equal(reminderHourOf({ reminder_hour: 16 }), 16);
  assert.equal(reminderHourOf(null), 18);
  assert.equal(reminderHourOf(undefined), 18);
  assert.equal(reminderHourOf({ reminder_hour: null }), 18);
  assert.equal(reminderHourOf({ reminder_hour: 22 }), 18);
  assert.equal(reminderHourOf({ entry_reminders: true } as { reminder_hour?: unknown }), 18);
});

test('saat menüde 16:00–20:00 olarak yazılır', () => {
  assert.deepEqual(REMINDER_HOURS.map(reminderHourLabel), ['16:00', '17:00', '18:00', '19:00', '20:00']);
});

test('kolon yok hatası tanınır, başka hatalar tanınmaz', () => {
  assert.equal(isMissingColumnError({ code: '42703' }), true);
  assert.equal(isMissingColumnError({ code: 'PGRST204' }), true);
  assert.equal(isMissingColumnError({ code: 'PGRST205' }), false);
  assert.equal(isMissingColumnError(null), false);
});

test('saklanan kayıt: yeni biçim, eski biçim ({ day, at }) ve bozuk kayıt', () => {
  assert.deepEqual(parsePlannedReminders('{"2026-12-17":1,"2026-12-18":2}'), { '2026-12-17': 1, '2026-12-18': 2 });
  assert.deepEqual(parsePlannedReminders('{"day":"2026-12-17","at":5}'), { '2026-12-17': 5 });
  assert.deepEqual(parsePlannedReminders('{"2026-12-17":"x","bozuk":3}'), {});
  assert.deepEqual(parsePlannedReminders('bozuk'), {});
  assert.deepEqual(parsePlannedReminders(null), {});
});

test('QA 17 Ara: hatırlatma önceki gün kurulduysa, 18:00 gittikten sonra saat 20:00 yapılınca ikincisi kurulmaz', () => {
  // 17 Aralık'ta (uygulama açıkken) 18 Aralık için 18:00 kuruldu ve kaydedildi.
  const at18 = reminderTime('2026-12-18', 18).getTime();
  const planned = nextPlannedReminders({
    planned: {},
    today: '2026-12-17',
    now: new Date('2026-12-17T09:00:00Z'),
    scheduled: { '2026-12-18': at18 },
  });
  // 18 Aralık'ta uygulama ilk kez 18:05'te açılıp saat 20:00 yapılıyor.
  const now = new Date('2026-12-18T15:05:00Z');
  const previousTodayAt = planned['2026-12-18'] ?? null;
  assert.equal(todayReminderAt({ today: '2026-12-18', now, hour: 20, previousTodayAt }), null);
  const days = planReminderDays({
    programDays: ['2026-12-18', '2026-12-21'],
    today: '2026-12-18',
    now,
    hasEntryToday: false,
    hour: 20,
    previousTodayAt,
  });
  assert.deepEqual(days, ['2026-12-21']);
  // Gitmiş hatırlatma kayıtta kalır: gün içinde yeniden kurulumda da ikincisi kurulmaz.
  assert.deepEqual(nextPlannedReminders({ planned, today: '2026-12-18', now, scheduled: {} }), { '2026-12-18': at18 });
});

test('QA 17 Ara: 18:00 öncesi kapatılıp 18:00 sonrası açılınca ve 20:00 seçilince o gün hatırlatma gelir', () => {
  const planned = { '2026-12-18': reminderTime('2026-12-18', 18).getTime() };
  // 17:00'de kapatıldı: zamanı gelmeden silinen hatırlatma gitmiş sayılmaz.
  const kept = firedTodayReminder(planned, '2026-12-18', new Date('2026-12-18T14:00:00Z'));
  assert.deepEqual(kept, {});
  // 18:30'da açılıp 20:00 seçildi.
  const at = todayReminderAt({
    today: '2026-12-18',
    now: new Date('2026-12-18T15:30:00Z'),
    hour: 20,
    previousTodayAt: kept['2026-12-18'] ?? null,
  });
  assert.equal(at, reminderTime('2026-12-18', 20).getTime());
});

test('kapatılırken yalnız bugün gitmiş hatırlatma kalır; geçmiş günler ve gelecek kayıtlar düşer', () => {
  const now = new Date('2026-12-18T15:30:00Z');
  const planned = {
    '2026-12-17': reminderTime('2026-12-17', 18).getTime(),
    '2026-12-18': reminderTime('2026-12-18', 18).getTime(),
    '2026-12-21': reminderTime('2026-12-21', 18).getTime(),
  };
  assert.deepEqual(firedTodayReminder(planned, '2026-12-18', now), { '2026-12-18': planned['2026-12-18'] });
});

// GNL-7.5-T1 · QA bulgusu: tercih her öne gelişte okunur
test('5 dakika dolmadan öne gelince yalnız tercih okunur, dolunca tam kurulum', () => {
  const dakika = 60 * 1000;
  assert.equal(foregroundSyncKind(10 * dakika, 9 * dakika, 5 * dakika), 'preference');
  assert.equal(foregroundSyncKind(14 * dakika, 9 * dakika, 5 * dakika), 'full');
  assert.equal(foregroundSyncKind(20 * dakika, 9 * dakika, 5 * dakika), 'full');
});

test('tercih kapalıysa kurulu hatırlatma silinir', () => {
  assert.equal(preferenceAction(false, true), 'clear');
  assert.equal(preferenceAction(false, false), 'none');
});

test('tercih açık ve kurulu hatırlatma yoksa (yeniden açılmış) tam kurulum yapılır', () => {
  assert.equal(preferenceAction(true, false), 'full');
  assert.equal(preferenceAction(true, true), 'none');
});

