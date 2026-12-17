// Kazanım özeti dönem seçeneklerinin birim testi (03 · GNL-9.1-T2). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildPeriods, dayCounterSentence, formatDateRange, locativeSuffix } from './period-options.ts';

const SPRINTS = [
  { id: 1, iterationId: 1, name: 'Sprint 1', startsOn: '2026-10-26', endsOn: '2026-11-13' },
  { id: 2, iterationId: 1, name: 'Sprint 2', startsOn: '2026-11-16', endsOn: '2026-12-04' },
  { id: 3, iterationId: 1, name: 'Sprint 3', startsOn: '2026-12-07', endsOn: '2026-12-18' },
  { id: 4, iterationId: 1, name: 'Sprint 4', startsOn: '2027-01-04', endsOn: '2027-01-22' },
];

test('varsayılan bu sprint; geçmiş sprintler yeniden eskiye; sonda programın tamamı; başlamamış sprint yok', () => {
  const periods = buildPeriods(SPRINTS, '2026-12-17');
  assert.deepEqual(
    periods.map((p) => p.label),
    ['Bu sprint', 'Sprint 2 · 16 Kasım–4 Aralık', 'Sprint 1 · 26 Ekim–13 Kasım', 'Programın tamamı'],
  );
  assert.equal(periods[0].title, 'Sprint 3 · 7–18 Aralık');
  assert.deepEqual([periods[0].from, periods[0].to], ['2026-12-07', '2026-12-18']);
  assert.deepEqual([periods[3].from, periods[3].to], [null, null]);
});

test('iki sprint arasında varsayılan en son sprint, "Bu sprint" yazmaz', () => {
  const periods = buildPeriods(SPRINTS, '2026-12-25');
  assert.equal(periods[0].label, 'Sprint 3 · 7–18 Aralık');
});

test('başka iterasyonun sprintleri listelenmez', () => {
  const other = { id: 9, iterationId: 2, name: 'Sprint 1', startsOn: '2026-11-19', endsOn: '2026-11-24' };
  const periods = buildPeriods([...SPRINTS, other], '2026-12-17');
  assert.ok(!periods.some((p) => p.key === 'sprint:9'));
});

test('hiç sprint başlamadıysa yalnız programın tamamı', () => {
  assert.deepEqual(buildPeriods(SPRINTS, '2026-10-01').map((p) => p.key), ['all']);
});

test('tarih aralığı', () => {
  assert.equal(formatDateRange('2026-12-07', '2026-12-11'), '7–11 Aralık');
  assert.equal(formatDateRange('2026-12-28', '2027-01-08'), '28 Aralık 2026–8 Ocak 2027');
});

test('X / Y cümlesinde bulunma eki', () => {
  assert.equal(dayCounterSentence(4, 5), "Program günlerinin 4 / 5'inde kayıt bıraktın.");
  assert.equal(locativeSuffix(2), "'sinde");
  assert.equal(locativeSuffix(6), "'sında");
  assert.equal(locativeSuffix(9), "'unda");
  assert.equal(locativeSuffix(10), "'unda");
  assert.equal(locativeSuffix(3), "'ünde");
  assert.equal(locativeSuffix(40), "'ında");
  assert.equal(locativeSuffix(12), "'sinde");
});
