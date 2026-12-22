import assert from 'node:assert/strict';
import { test } from 'node:test';

import { preferencesFromRow } from './preference-rules.ts';

test('satır yoksa iki tercih de açık', () => {
  assert.deepEqual(preferencesFromRow(null), { entryReminders: true, requestNotifications: true });
});

test('kapatılan tercih kapalı gelir, öbürü açık kalır', () => {
  assert.deepEqual(preferencesFromRow({ entry_reminders: false, request_notifications: true }), {
    entryReminders: false,
    requestNotifications: true,
  });
});

test('boş kolon açık sayılır', () => {
  assert.deepEqual(preferencesFromRow({ entry_reminders: null, request_notifications: false }), {
    entryReminders: true,
    requestNotifications: false,
  });
});
