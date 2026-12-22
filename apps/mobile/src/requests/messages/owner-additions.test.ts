// "Eklenen bilgi" seçimi ve "Bilgi ekle" metin kuralı birim testi (CU-z8r3fee5bw); cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ADDITION_MAX_LENGTH,
  canSubmitAddition,
  selectOwnerAdditions,
  type AdditionCandidate,
} from './owner-additions.ts';

function msg(id: string, senderRole: string, createdAt: string, isResolution = false): AdditionCandidate {
  return { id, senderRole, isResolution, createdAt };
}

const ids = (list: AdditionCandidate[]) => list.map((m) => m.id);

test('yalnız talep sahibinin mesajları seçilir', () => {
  const result = selectOwnerAdditions([
    msg('a', 'owner', '2026-12-20T09:00:00Z'),
    msg('b', 'mentor', '2026-12-20T10:00:00Z'),
    msg('c', 'program_ekibi', '2026-12-20T11:00:00Z'),
  ]);
  assert.deepEqual(ids(result), ['a']);
});

test('çözüm işaretli sahip mesajı seçilmez', () => {
  const result = selectOwnerAdditions([
    msg('a', 'owner', '2026-12-20T09:00:00Z'),
    msg('b', 'owner', '2026-12-21T09:00:00Z', true),
  ]);
  assert.deepEqual(ids(result), ['a']);
});

test('sıra karışık gelse de eskiden yeniye sıralanır', () => {
  const result = selectOwnerAdditions([
    msg('c', 'owner', '2026-12-22T09:00:00Z'),
    msg('a', 'owner', '2026-12-20T09:00:00Z'),
    msg('b', 'owner', '2026-12-21T09:00:00Z'),
  ]);
  assert.deepEqual(ids(result), ['a', 'b', 'c']);
});

test('farklı biçimdeki zaman metinleri anına göre sıralanır', () => {
  const result = selectOwnerAdditions([
    msg('a', 'owner', '2026-12-21T09:00:00.5+00:00'),
    msg('b', 'owner', '2026-12-21T09:00:00.25+00:00'),
  ]);
  assert.deepEqual(ids(result), ['b', 'a']);
});

test('aynı zamanda yazılmışsa küçük id önce gelir', () => {
  const result = selectOwnerAdditions([
    msg('b', 'owner', '2026-12-21T09:00:00Z'),
    msg('a', 'owner', '2026-12-21T09:00:00Z'),
  ]);
  assert.deepEqual(ids(result), ['a', 'b']);
});

test('boş listede boş döner', () => {
  assert.deepEqual(selectOwnerAdditions([]), []);
});

test('girdi dizisi değiştirilmez', () => {
  const input = [msg('b', 'owner', '2026-12-22T09:00:00Z'), msg('a', 'owner', '2026-12-20T09:00:00Z')];
  selectOwnerAdditions(input);
  assert.deepEqual(ids(input), ['b', 'a']);
});

test('canSubmitAddition boş ve yalnız boşluk metni reddeder', () => {
  assert.equal(canSubmitAddition(''), false);
  assert.equal(canSubmitAddition('   \n\t'), false);
});

test('canSubmitAddition en fazla 500 karaktere izin verir', () => {
  assert.equal(ADDITION_MAX_LENGTH, 500);
  assert.equal(canSubmitAddition('a'.repeat(500)), true);
  assert.equal(canSubmitAddition('a'.repeat(501)), false);
});

test('canSubmitAddition baştaki ve sondaki boşluğa rağmen metni kabul eder', () => {
  assert.equal(canSubmitAddition('  yazıcı hâlâ çalışmıyor  '), true);
});
