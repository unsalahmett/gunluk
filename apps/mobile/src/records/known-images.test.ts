// Kart görsellerinin korunması birim testi (03 · GNL-4.1-T2). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keepKnownImages } from './known-images.ts';

const signed = (count: number, uri: string) => ({ count, previewUris: [uri], coverUri: uri });
const unsigned = (count: number) => ({ count, previewUris: [], coverUri: null });

test('ilk açılışta imza alınamazsa sayı döner, adres boş kalır (kartta yedek ikon ve sayı)', () => {
  const merged = keepKnownImages(new Map([['a', unsigned(3)]]), new Map());
  assert.deepEqual(merged.get('a'), unsigned(3));
});

test('yeniden okumada imza alınamazsa kaydın eski görseli kalır, sayı yenilenir', () => {
  const merged = keepKnownImages(new Map([['a', unsigned(4)]]), new Map([['a', signed(3, 'eski')]]));
  assert.deepEqual(merged.get('a'), { count: 4, previewUris: ['eski'], coverUri: 'eski' });
});

test('yeni adres alınınca eskisinin yerine geçer', () => {
  const merged = keepKnownImages(new Map([['a', signed(2, 'yeni')]]), new Map([['a', signed(2, 'eski')]]));
  assert.equal(merged.get('a')?.coverUri, 'yeni');
});

test('görseli kalmayan kayıt haritadan çıkar', () => {
  const merged = keepKnownImages(new Map(), new Map([['a', signed(1, 'eski')]]));
  assert.equal(merged.has('a'), false);
});
