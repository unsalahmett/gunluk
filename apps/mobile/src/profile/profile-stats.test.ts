import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attendancePercent, countAttended, dayRingFraction, lastMonths, monthShortName } from './profile-stats.ts';

test('halka sayıyla tutarlı: 3 / 13', () => {
  assert.equal(dayRingFraction(3, 13), 3 / 13);
});

test('halka sınırları: program günü 0, kayıt yok, kayıt günü programdan fazla', () => {
  assert.equal(dayRingFraction(0, 0), 0);
  assert.equal(dayRingFraction(0, 10), 0);
  assert.equal(dayRingFraction(5, 0), 0);
  assert.equal(dayRingFraction(12, 10), 1);
});

test('katılım yüzdesi yuvarlanır, etkinlik yoksa null', () => {
  assert.equal(attendancePercent(2, 3), 67);
  assert.equal(attendancePercent(0, 4), 0);
  assert.equal(attendancePercent(0, 0), null);
  assert.equal(attendancePercent(5, 4), 100);
});

test('son 6 ay yıl sınırını aşar ve eskiden yeniye sıralanır', () => {
  assert.deepEqual(lastMonths('2027-02-10', 6), [
    { year: 2026, month: 9 },
    { year: 2026, month: 10 },
    { year: 2026, month: 11 },
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
    { year: 2027, month: 2 },
  ]);
});

test('ay adları kısa Türkçe', () => {
  assert.equal(monthShortName(1), 'Oca');
  assert.equal(monthShortName(12), 'Ara');
});

test('katıldı ve online sayılır, mazeretli ve katılmadı sayılmaz', () => {
  assert.equal(countAttended(['attended', 'online', 'excused', 'absent', 'attended']), 3);
  assert.equal(countAttended([]), 0);
});
