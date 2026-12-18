// Etiket kuralları birim testi (etiketler · CU-z8r3fecd6f). tagKey ve sameTags; cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sameTags, tagKey } from './record-rules.ts';

test('tagKey baştaki ve sondaki boşluğu atar', () => {
  assert.equal(tagKey('  tasarım  '), 'tasarım');
});

test('tagKey büyük/küçük harfi yok sayar', () => {
  assert.equal(tagKey('TASARIM'), tagKey('tasarım'));
});

test('tagKey Türkçe kuralını uygular: İstanbul → istanbul', () => {
  assert.equal(tagKey('İstanbul'), 'istanbul');
});

test('tagKey Türkçe kuralını uygular: IŞIK → ışık (I → ı)', () => {
  assert.equal(tagKey('IŞIK'), 'ışık');
});

test('tagKey iç boşluğu korur', () => {
  assert.equal(tagKey(' Saha  Ziyareti '), 'saha  ziyareti');
});

test('sameTags aynı etiketleri farklı sırada aynı sayar', () => {
  assert.equal(sameTags(['a', 'b', 'c'], ['c', 'a', 'b']), true);
});

test('sameTags büyük/küçük harf ve boşluk farkını yok sayar', () => {
  assert.equal(sameTags(['Tasarım'], [' tasarım ']), true);
});

test('sameTags uzunluk farklıysa false döner', () => {
  assert.equal(sameTags(['a'], ['a', 'b']), false);
});

test('sameTags bir etiket farklıysa false döner', () => {
  assert.equal(sameTags(['a', 'b'], ['a', 'c']), false);
});

test('sameTags iki boş listeyi aynı sayar', () => {
  assert.equal(sameTags([], []), true);
});

test('sameTags Türkçe I/ı farkını gözetir', () => {
  assert.equal(sameTags(['Işık'], ['ışık']), true);
  assert.equal(sameTags(['Işık'], ['işık']), false);
});
