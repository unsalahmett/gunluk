// Etkinlik katılımı satır çözümlemesinin birim testi (GNL-4.6-T1). Sentetik satırlarla çalışır, cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseAttendanceRows, parseSummaryRows } from './event-attendance-parse.ts';

test('dört durum etkinlik kimliğine göre okunur', () => {
  const byEvent = parseAttendanceRows([
    { event_id: 1, status: 'attended' },
    { event_id: 2, status: 'online' },
    { event_id: 3, status: 'excused' },
    { event_id: 4, status: 'absent' },
  ]);
  assert.deepEqual(
    [...byEvent],
    [
      [1, 'attended'],
      [2, 'online'],
      [3, 'excused'],
      [4, 'absent'],
    ],
  );
});

test('satır yoksa ya da veri null ise boş eşleme döner', () => {
  assert.equal(parseAttendanceRows([]).size, 0);
  assert.equal(parseAttendanceRows(null).size, 0);
});

test('bilinmeyen durum hata verir', () => {
  assert.throws(() => parseAttendanceRows([{ event_id: 1, status: 'late' }]), /Bilinmeyen katılım durumu: late/);
});

test('özet satırı sayaca çevrilir', () => {
  assert.deepEqual(
    parseSummaryRows([{ sprint_attended: 1, sprint_events: 2, total_attended: 3, total_events: 6 }]),
    { sprintAttended: 1, sprintEvents: 2, totalAttended: 3, totalEvents: 6 },
  );
});

test('bugün hiçbir sprintte değilse sprint sayıları null kalır', () => {
  const summary = parseSummaryRows([{ sprint_attended: null, sprint_events: null, total_attended: 0, total_events: 0 }]);
  assert.equal(summary.sprintAttended, null);
  assert.equal(summary.sprintEvents, null);
});

test('özet satırı yoksa hata verir', () => {
  assert.throws(() => parseSummaryRows([]), /Katılım sayacı okunamadı/);
  assert.throws(() => parseSummaryRows(null), /Katılım sayacı okunamadı/);
});
