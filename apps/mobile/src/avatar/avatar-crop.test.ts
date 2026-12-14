// Profil resmi kırpma matematiğinin birim testi (GNL-4.7-T2). Sentetik boyutlarla çalışır, cihaz gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
// Projede henüz test aracı yok (QA seçecek); bu dosya yalnız Node'un yerleşik `node:test`'ini kullanır.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clampOffset, clampZoom, computeCropRect, coverScale, MAX_ZOOM } from './avatar-crop.ts';

const FRAME = 300;

test('zoom 1, ortada: yatay resimde kısa kenar kadar kare, ortadan alınır', () => {
  const rect = computeCropRect({ imageWidth: 4000, imageHeight: 3000, frame: FRAME, zoom: 1, offsetX: 0, offsetY: 0 });
  assert.deepEqual(rect, { originX: 500, originY: 0, width: 3000, height: 3000 });
});

test('zoom 1, dikey resim: yine kısa kenar kadar kare, dikeyde ortadan', () => {
  const rect = computeCropRect({ imageWidth: 3000, imageHeight: 4000, frame: FRAME, zoom: 1, offsetX: 0, offsetY: 0 });
  assert.deepEqual(rect, { originX: 0, originY: 500, width: 3000, height: 3000 });
});

test('kare resim, zoom 1: bütün resim', () => {
  const rect = computeCropRect({ imageWidth: 1000, imageHeight: 1000, frame: FRAME, zoom: 1, offsetX: 0, offsetY: 0 });
  assert.deepEqual(rect, { originX: 0, originY: 0, width: 1000, height: 1000 });
});

test('zoom 2: kare yarıya iner ve ortada kalır', () => {
  const rect = computeCropRect({ imageWidth: 4000, imageHeight: 3000, frame: FRAME, zoom: 2, offsetX: 0, offsetY: 0 });
  assert.deepEqual(rect, { originX: 1250, originY: 750, width: 1500, height: 1500 });
});

test('kenara kaydırma: sağa en çok kaydırılan resimde kaynağın sol kenarı görünür', () => {
  const displayedWidth = 4000 * coverScale(4000, 3000, FRAME);
  const offsetX = clampOffset(9999, displayedWidth, FRAME);
  const rect = computeCropRect({ imageWidth: 4000, imageHeight: 3000, frame: FRAME, zoom: 1, offsetX, offsetY: 0 });
  assert.equal(rect.originX, 0);
  assert.equal(rect.width, 3000);
});

test('taşan offset resmin dışına çıkarmaz: kare her zaman resmin içinde kalır', () => {
  const rect = computeCropRect({ imageWidth: 4000, imageHeight: 3000, frame: FRAME, zoom: 1, offsetX: 99999, offsetY: -99999 });
  assert.ok(rect.originX >= 0 && rect.originY >= 0);
  assert.ok(rect.originX + rect.width <= 4000 && rect.originY + rect.height <= 3000);
});

test('zoom 4 (üst sınır): kare dörtte bire iner; 10 istense de 4 uygulanır', () => {
  const rect = computeCropRect({ imageWidth: 1000, imageHeight: 1000, frame: FRAME, zoom: 10, offsetX: 0, offsetY: 0 });
  assert.deepEqual(rect, { originX: 375, originY: 375, width: 250, height: 250 });
  assert.equal(clampZoom(10), MAX_ZOOM);
});

test('zoom 1 altına inilmez', () => {
  assert.equal(clampZoom(0.2), 1);
});

test('zoom 1 iken resim çerçeveyi tam kaplar: kısa kenarda kaydırılacak yer yoktur', () => {
  const displayedHeight = 3000 * coverScale(4000, 3000, FRAME);
  assert.equal(clampOffset(50, displayedHeight, FRAME), 0);
});
