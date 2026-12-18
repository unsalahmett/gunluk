// Program günü hatırlatma planlamasının birim testi (GNL-7.1-T1). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  entryRemindersEnabled,
  foregroundSyncKind,
  planReminderDays,
  preferenceAction,
  reminderId,
  reminderTime,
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

