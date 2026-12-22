// Stüdyo dilim hesabının birim testi (R · T-18). Sentetik oda ve plan satırlarıyla; cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildDaySlots, istanbulSlotToUtc, type PlanEntry, type Room } from './studio-slots.ts';

const ROOM: Room = { id: 'oda', name: 'Sprint Odası', opensAt: '09:00', closesAt: '18:00', slotMinutes: 60 };
const DAY = '2026-12-22';

function entry(start: string, end: string, extra: Partial<PlanEntry> = {}): PlanEntry {
  return { bookingId: null, start, end, status: 'taken', mine: false, purpose: null, ...extra };
}

test('09:00-18:00 ve 60 dk: dokuz dilim, hepsi boş', () => {
  const slots = buildDaySlots(ROOM, DAY, [], null);
  assert.equal(slots.length, 9);
  assert.equal(slots[0].start, '09:00');
  assert.equal(slots[8].end, '18:00');
  assert.ok(slots.every((slot) => slot.state === 'free' && slot.booking === null));
});

test('başkasının dilimi dolu, kendi bekleyen ve onaylı isteğin ayrı görünür', () => {
  const slots = buildDaySlots(
    ROOM,
    DAY,
    [
      entry('10:00', '11:00'),
      entry('11:00', '12:00', { bookingId: 'b1', status: 'pending', mine: true, purpose: 'retro' }),
      entry('14:00', '15:00', { bookingId: 'b2', status: 'approved', mine: true, purpose: 'demo' }),
    ],
    null,
  );
  const byStart = Object.fromEntries(slots.map((slot) => [slot.start, slot]));
  assert.equal(byStart['10:00'].state, 'taken');
  assert.equal(byStart['10:00'].booking, null);
  assert.equal(byStart['11:00'].state, 'pending');
  assert.deepEqual(byStart['11:00'].booking, { id: 'b1', day: DAY, start: '11:00', end: '12:00', purpose: 'retro', status: 'pending' });
  assert.equal(byStart['14:00'].state, 'mine');
  assert.equal(byStart['09:00'].state, 'free');
});

test('bugün: başlamış dilim geçti sayılır (veritabanı başlamış dilime istek ve iptal kabul etmez)', () => {
  const slots = buildDaySlots(ROOM, DAY, [entry('13:00', '14:00', { bookingId: 'b', status: 'approved', mine: true })], '13:05');
  const byStart = Object.fromEntries(slots.map((slot) => [slot.start, slot.state]));
  assert.equal(byStart['12:00'], 'past');
  assert.equal(byStart['13:00'], 'past');
  assert.equal(byStart['14:00'], 'free');
});

test('tam saat başında o dilim de geçti', () => {
  const slots = buildDaySlots(ROOM, DAY, [], '15:00');
  assert.equal(slots.find((slot) => slot.start === '15:00')?.state, 'past');
  assert.equal(slots.find((slot) => slot.start === '16:00')?.state, 'free');
});

test('30 dakikalık oda ızgarası', () => {
  const slots = buildDaySlots({ ...ROOM, opensAt: '09:00', closesAt: '10:30', slotMinutes: 30 }, DAY, [], null);
  assert.deepEqual(
    slots.map((slot) => `${slot.start}-${slot.end}`),
    ['09:00-09:30', '09:30-10:00', '10:00-10:30'],
  );
});

test('İstanbul saati UTC ye çevrilir (sabit +3)', () => {
  assert.equal(istanbulSlotToUtc('2026-12-22', '10:00'), '2026-12-22T07:00:00.000Z');
  assert.equal(istanbulSlotToUtc('2027-01-01', '01:00'), '2026-12-31T22:00:00.000Z');
  assert.throws(() => istanbulSlotToUtc('yarın', '10:00'));
});
