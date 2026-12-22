// "Sorumlunun notu" seçimi birim testi (CU-z8r3fee5bw). selectLatestNote; cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { selectLatestNote, type NoteCandidate } from './latest-note.ts';

function msg(id: string, senderRole: string, createdAt: string, isResolution = false): NoteCandidate {
  return { id, senderRole, isResolution, createdAt };
}

test('yalnız not varsa: son sorumlu mesajı döner', () => {
  const result = selectLatestNote([
    msg('a', 'mentor', '2026-12-20T09:00:00Z'),
    msg('b', 'program_ekibi', '2026-12-21T09:00:00Z'),
  ]);
  assert.deepEqual(result, { kind: 'note', message: msg('b', 'program_ekibi', '2026-12-21T09:00:00Z') });
});

test('yalnız çözüm varsa: resolution-only (not bölümü çizilmez)', () => {
  const result = selectLatestNote([msg('a', 'mentor', '2026-12-20T09:00:00Z', true)]);
  assert.deepEqual(result, { kind: 'resolution-only' });
});

test('not ve çözüm varsa: çözüm daha yeni olsa da çözüm olmayan son mesaj döner', () => {
  const result = selectLatestNote([
    msg('a', 'mentor', '2026-12-20T09:00:00Z'),
    msg('b', 'mentor', '2026-12-22T09:00:00Z', true),
  ]);
  assert.equal(result.kind, 'note');
  assert.equal(result.kind === 'note' ? result.message.id : null, 'a');
});

test('not ve çözüm varsa: çözüm daha eski olsa da not döner', () => {
  const result = selectLatestNote([
    msg('a', 'mentor', '2026-12-20T09:00:00Z', true),
    msg('b', 'mentor', '2026-12-22T09:00:00Z'),
  ]);
  assert.equal(result.kind === 'note' ? result.message.id : null, 'b');
});

test('ikisi de yoksa: boş listede empty', () => {
  assert.deepEqual(selectLatestNote([]), { kind: 'empty' });
});

test('ikisi de yoksa: yalnız talep sahibinin mesajları varsa empty', () => {
  assert.deepEqual(selectLatestNote([msg('a', 'owner', '2026-12-20T09:00:00Z')]), { kind: 'empty' });
});

test('talep sahibinin daha yeni mesajı not olarak seçilmez', () => {
  const result = selectLatestNote([
    msg('a', 'mentor', '2026-12-20T09:00:00Z'),
    msg('b', 'owner', '2026-12-22T09:00:00Z'),
  ]);
  assert.equal(result.kind === 'note' ? result.message.id : null, 'a');
});

test('sıra karışık gelse de en yeni not seçilir', () => {
  const result = selectLatestNote([
    msg('c', 'mentor', '2026-12-22T09:00:00Z'),
    msg('a', 'mentor', '2026-12-20T09:00:00Z'),
    msg('b', 'mentor', '2026-12-21T09:00:00Z'),
  ]);
  assert.equal(result.kind === 'note' ? result.message.id : null, 'c');
});

test('farklı biçimdeki zaman metinleri anına göre karşılaştırılır', () => {
  const result = selectLatestNote([
    msg('a', 'mentor', '2026-12-21T09:00:00.5+00:00'),
    msg('b', 'mentor', '2026-12-21T09:00:00.25+00:00'),
  ]);
  assert.equal(result.kind === 'note' ? result.message.id : null, 'a');
});

test('aynı zamanda yazılmışsa büyük id seçilir', () => {
  const result = selectLatestNote([
    msg('b', 'mentor', '2026-12-21T09:00:00Z'),
    msg('a', 'mentor', '2026-12-21T09:00:00Z'),
  ]);
  assert.equal(result.kind === 'note' ? result.message.id : null, 'b');
});
