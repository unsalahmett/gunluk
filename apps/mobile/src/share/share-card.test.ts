// Paylaşım görseli içeriğinin birim testi (06 · GNL-9.3-T1). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildShareCard, SHARE_TEXT_MAX, shareText } from './share-card.ts';

const BASE = {
  periodTitle: 'Sprint 3 · 7–11 Aralık',
  entryCount: 14,
  entryDays: 4,
  programDays: 5,
  groups: [
    { kind: 'work_done', count: 5 },
    { kind: 'learning', count: 3 },
    { kind: 'experience', count: 2 },
    { kind: 'interaction', count: 2 },
    { kind: 'memory', count: 2 },
  ],
};

test('görselde dönem, sayılar ve en çok 5 öne çıkan metni var', () => {
  const card = buildShareCard({ ...BASE, featuredBodies: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
  assert.equal(card.periodTitle, 'Sprint 3 · 7–11 Aralık');
  assert.equal(card.entryCount, 14);
  assert.equal(card.dayCounter, '4 / 5');
  assert.deepEqual(card.highlights, ['a', 'b', 'c', 'd', 'e']);
});

test('öne çıkanı olmayan dönemde görsel sayılarla ve türlere göre oluşur (AC4)', () => {
  const card = buildShareCard({ ...BASE, featuredBodies: [] });
  assert.deepEqual(card.highlights, []);
  assert.deepEqual(card.kinds.map((k) => `${k.kind}:${k.count}`), [
    'work_done:5',
    'learning:3',
    'experience:2',
    'interaction:2',
    'memory:2',
  ]);
});

test('türler çoktan aza sıralanır, eşitlerde gelen sıra korunur, boş tür yazılmaz', () => {
  const card = buildShareCard({
    ...BASE,
    featuredBodies: [],
    groups: [
      { kind: 'memory', count: 1 },
      { kind: 'learning', count: 4 },
      { kind: 'work_done', count: 0 },
      { kind: 'interaction', count: 1 },
    ],
  });
  assert.deepEqual(card.kinds.map((k) => k.kind), ['learning', 'memory', 'interaction']);
});

test('gün sayacı okunamadıysa ikinci kart yok', () => {
  assert.equal(buildShareCard({ ...BASE, entryDays: null, featuredBodies: [] }).dayCounter, null);
});

test('metin tek paragrafa iner, uzunsa kelime sınırından kısalır', () => {
  assert.equal(shareText('  İlk kez\ncanlı   ortamda hata ayıkladım. '), 'İlk kez canlı ortamda hata ayıkladım.');
  const long = 'kelime '.repeat(60);
  const short = shareText(long);
  assert.ok(short.length <= SHARE_TEXT_MAX);
  assert.ok(short.endsWith('…'));
  assert.ok(!short.endsWith(' …'));
  assert.equal(buildShareCard({ ...BASE, featuredBodies: ['   ', 'x'] }).highlights.join('|'), 'x');
});
