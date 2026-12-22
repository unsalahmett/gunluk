// QR katılımının saf kısmının birim testi (GNL-6.4-T1): QR'dan anahtar çıkarma ve gunluk.check_in hata kodu eşlemesi.
// Cihaz ve veritabanı gerekmez. Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resultOfError, tokenFromQr } from './check-in-parse.ts';

const HEX_TOKEN = '3f9a0c7e5b2d41f8a6c09e7d1b4f2a63';

test('düz anahtar (32 karakter hex) olduğu gibi döner, baştaki ve sondaki boşluk atılır', () => {
  assert.equal(tokenFromQr(HEX_TOKEN), HEX_TOKEN);
  assert.equal(tokenFromQr(`  ${HEX_TOKEN}\n`), HEX_TOKEN);
  assert.equal(tokenFromQr('abc_DEF-12345'), 'abc_DEF-12345');
});

test('?token= ya da &token= taşıyan bağlantıdan anahtar alınır', () => {
  assert.equal(tokenFromQr(`gunluk://check-in?token=${HEX_TOKEN}`), HEX_TOKEN);
  assert.equal(tokenFromQr(`https://ornek.test/c?event=4&token=${HEX_TOKEN}#x`), HEX_TOKEN);
  assert.equal(tokenFromQr('gunluk://check-in?token=ab%2Bcd%3D'), 'ab+cd=');
});

test('bozuk yüzde kodlu bağlantı geçersiz sayılır', () => {
  assert.equal(tokenFromQr('gunluk://check-in?token=%E0%A4%A'), null);
});

test('boş ya da yalnız boşluk olan QR geçersiz', () => {
  assert.equal(tokenFromQr(''), null);
  assert.equal(tokenFromQr('   '), null);
});

test('512 karakterden uzun QR geçersiz; düz anahtar en çok 128 karakter', () => {
  assert.equal(tokenFromQr('a'.repeat(513)), null);
  assert.equal(tokenFromQr(`gunluk://check-in?token=${'a'.repeat(500)}`), null);
  assert.equal(tokenFromQr('a'.repeat(128)), 'a'.repeat(128));
  assert.equal(tokenFromQr('a'.repeat(129)), null);
});

test('geçersiz karakterli ya da 8 karakterden kısa düz metin geçersiz', () => {
  assert.equal(tokenFromQr('abc 12345'), null);
  assert.equal(tokenFromQr('abc.12345'), null);
  assert.equal(tokenFromQr('çğüşöı1234'), null);
  assert.equal(tokenFromQr('abc1234'), null);
});

test('hata kodları sonuca eşlenir', () => {
  assert.equal(resultOfError({ code: '22023', message: 'invalid token' }), 'invalid');
  assert.equal(resultOfError({ code: '55000', message: 'check-in window closed' }), 'closed');
});

test('42501 mesaj metniyle konum dışı ve üye değil olarak ayrılır', () => {
  assert.equal(resultOfError({ code: '42501', message: 'outside the event location (412 m)' }), 'too-far');
  assert.equal(resultOfError({ code: '42501', message: 'not an active squad member on 2026-12-21' }), 'not-member');
});

test('tanınmayan 42501 mesajı, başka kod ya da kodsuz hata "failed" olur', () => {
  assert.equal(resultOfError({ code: '42501', message: 'permission denied for function check_in' }), 'failed');
  assert.equal(resultOfError({ code: '42501' }), 'failed');
  assert.equal(resultOfError({ code: 'PGRST202', message: 'not found' }), 'failed');
  assert.equal(resultOfError({}), 'failed');
});
