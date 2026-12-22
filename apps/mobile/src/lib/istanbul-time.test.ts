// İstanbul günü hesabının birim testi (R · T-07: "Bugünün sayfası" gece yarısı sınırı). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isIstanbulNight, istanbulDateOf, istanbulDayRangeUtc } from './istanbul-time.ts';

test('İstanbul günü UTC 21:00da başlar ve ertesi 21:00de biter', () => {
  assert.deepEqual(istanbulDayRangeUtc('2026-12-21'), {
    from: '2026-12-20T21:00:00.000Z',
    to: '2026-12-21T21:00:00.000Z',
  });
});

test('gece yarısı sınırı: 23:59 bugün, 00:00 ertesi gün (İstanbul)', () => {
  assert.equal(istanbulDateOf('2026-12-21T20:59:59Z'), '2026-12-21');
  assert.equal(istanbulDateOf('2026-12-21T21:00:00Z'), '2026-12-22');
});

test('ay ve yıl geçişinde aralık doğru', () => {
  assert.deepEqual(istanbulDayRangeUtc('2027-01-01'), {
    from: '2026-12-31T21:00:00.000Z',
    to: '2027-01-01T21:00:00.000Z',
  });
});

test('okunamayan tarih hata verir', () => {
  assert.throws(() => istanbulDayRangeUtc('bugün'));
});

test('gece 19.00–06.00 arası (İstanbul)', () => {
  assert.equal(isIstanbulNight('2026-12-22T15:59:00Z'), false); // 18.59
  assert.equal(isIstanbulNight('2026-12-22T16:00:00Z'), true); // 19.00
  assert.equal(isIstanbulNight('2026-12-22T21:30:00Z'), true); // 00.30
  assert.equal(isIstanbulNight('2026-12-23T02:59:00Z'), true); // 05.59
  assert.equal(isIstanbulNight('2026-12-23T03:00:00Z'), false); // 06.00
});
