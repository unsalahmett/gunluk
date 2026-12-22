// Kayıt yorumu kuralları birim testi (R · T-13 · CU-z8r3fee4d7). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canDeleteComment,
  canEditComment,
  canSendComment,
  COMMENT_MAX_LENGTH,
  commentAgeLabel,
  commentTone,
  normalizeCommentBody,
  sortComments,
} from './comment-rules.ts';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;

test('süre etiketi: 1 dakikadan az "şimdi"', () => {
  assert.equal(commentAgeLabel(ago(0), NOW), 'şimdi');
  assert.equal(commentAgeLabel(ago(59_000), NOW), 'şimdi');
});

test('süre etiketi: dakika, saat, gün', () => {
  assert.equal(commentAgeLabel(ago(5 * MIN), NOW), '5 dk');
  assert.equal(commentAgeLabel(ago(59 * MIN), NOW), '59 dk');
  assert.equal(commentAgeLabel(ago(60 * MIN), NOW), '1 sa');
  assert.equal(commentAgeLabel(ago(3 * 60 * MIN + 30 * MIN), NOW), '3 sa');
  assert.equal(commentAgeLabel(ago(24 * 60 * MIN - 1), NOW), '23 sa');
  assert.equal(commentAgeLabel(ago(2 * 24 * 60 * MIN), NOW), '2 g');
});

test('süre etiketi: cihaz saati gerideyse (gelecekteki yorum) "şimdi"; bozuk tarih boş', () => {
  assert.equal(commentAgeLabel(new Date(NOW + 5 * MIN).toISOString(), NOW), 'şimdi');
  assert.equal(commentAgeLabel('bozuk', NOW), '');
});

test('renk: kendi yorumu, kayıt sahibinin yorumu, diğerleri', () => {
  assert.equal(commentTone('u1', 'u1', 'sahip'), 'mine');
  assert.equal(commentTone('sahip', 'u1', 'sahip'), 'owner');
  assert.equal(commentTone('u2', 'u1', 'sahip'), 'other');
});

test('renk: kayıt sahibi kendi kaydında kendi yorumunu "kendi" renginde görür', () => {
  assert.equal(commentTone('sahip', 'sahip', 'sahip'), 'mine');
});

test('düzenleme: yalnız kendi yorumu, 15 dk içinde', () => {
  assert.equal(canEditComment({ userId: 'u1', createdAt: ago(14 * MIN) }, 'u1', NOW), true);
  assert.equal(canEditComment({ userId: 'u1', createdAt: ago(15 * MIN) }, 'u1', NOW), false);
  assert.equal(canEditComment({ userId: 'u2', createdAt: ago(1 * MIN) }, 'u1', NOW), false);
});

test('silme: yalnız kendi yorumu, süre sınırı yok', () => {
  assert.equal(canDeleteComment({ userId: 'u1' }, 'u1'), true);
  assert.equal(canDeleteComment({ userId: 'u2' }, 'u1'), false);
});

test('gönder düğmesi: boş ya da yalnız boşluk değil, sınırı aşmıyor', () => {
  assert.equal(canSendComment(''), false);
  assert.equal(canSendComment('  \n\t '), false);
  assert.equal(canSendComment(' Harika! '), true);
  assert.equal(canSendComment('ğ'.repeat(COMMENT_MAX_LENGTH)), true);
  assert.equal(canSendComment('a'.repeat(COMMENT_MAX_LENGTH + 1)), false);
  assert.equal(normalizeCommentBody('  merhaba \n'), 'merhaba');
});

test('sıralama: eskiden yeniye, aynı anda yazılanlarda kimliğe göre', () => {
  const list = sortComments([
    { id: 'b', createdAt: ago(1 * MIN) },
    { id: 'c', createdAt: ago(10 * MIN) },
    { id: 'a', createdAt: ago(1 * MIN) },
  ]);
  assert.deepEqual(list.map((c) => c.id), ['c', 'a', 'b']);
});
