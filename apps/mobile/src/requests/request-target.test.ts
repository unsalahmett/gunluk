// Bildirimden açılacak talep hedefinin birim testi (GNL-7.3-T2). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseRequestTarget, requestTargetHref } from './request-target.ts';

test('geçerli payload talep olarak okunur', () => {
  assert.deepEqual(parseRequestTarget({ requestId: 'r1' }), { requestId: 'r1' });
});

test('tab varken de requestId doğru okunur, tab yok sayılır', () => {
  // Sunucu şimdilik tab: 'chat' gönderiyor (divizyon-veri: docs/gunluk/yanit-bildirimi.md); mobilde sekme yok.
  for (const tab of ['chat', 'detail', null, 'baska', ['chat']]) {
    assert.deepEqual(parseRequestTarget({ requestId: 'r1', tab }), { requestId: 'r1' });
  }
});

test('talep kimliği olmayan bildirimin hedefi yoktur', () => {
  for (const data of [undefined, null, 'r1', {}, { tab: 'chat' }, { requestId: '' }, { requestId: null, tab: 'chat' }, { requestId: null, tab: null }, { requestId: 5, tab: 'chat' }]) {
    assert.equal(parseRequestTarget(data), null);
  }
});

test('adres yalnız talep kimliğini taşır', () => {
  assert.deepEqual(requestTargetHref({ requestId: 'r1' }), { pathname: '/requests/[id]', params: { id: 'r1' } });
});
