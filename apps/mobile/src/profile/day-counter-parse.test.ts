import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseDayCounter } from './day-counter-parse.ts';

test('X / Y ortak sayacın satırından okunur', () => {
  assert.deepEqual(parseDayCounter([{ entry_days: 4, program_days: 8 }]), { recordedDays: 4, programDays: 8 });
});

test('satır yoksa 0 / 0', () => {
  assert.deepEqual(parseDayCounter([]), { recordedDays: 0, programDays: 0 });
  assert.deepEqual(parseDayCounter(null), { recordedDays: 0, programDays: 0 });
});

test('boş alan 0 sayılır', () => {
  assert.deepEqual(parseDayCounter([{ entry_days: null, program_days: 3 }]), { recordedDays: 0, programDays: 3 });
});
