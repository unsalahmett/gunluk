import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromStoredBlocks, toStoredBlocks } from './blocks-json.ts';
import { draftFirstLine, draftHasContent, draftLeftLabel, parseDraft, serializeDraft, type Draft } from './draft-data.ts';

const KINDS = ['work_done', 'experience', 'interaction', 'memory', 'learning'] as const;
const PLAIN = { bold: false, italic: false, strike: false, underline: null };
const text = (value: string, marks = PLAIN) => ({
  type: 'text' as const,
  value: { text: value, marks: Array.from({ length: value.length }, () => marks) },
});
const image = (uri: string) => ({ type: 'image' as const, uri, width: 30, height: 40 });
const draft = (change: Partial<Draft> = {}): Draft => ({
  kind: 'experience',
  title: 'Başlık',
  gain: 'Kazanım',
  blocks: [text('Giriş', { ...PLAIN, bold: true }), image('file:///a.jpg'), text('Son')],
  savedAt: '2026-12-22T09:00:00.000Z',
  ...change,
});
const all = () => true;
const save = (value: Draft) => serializeDraft(value, toStoredBlocks);
const load = (raw: string, imageExists: (uri: string) => boolean = all) =>
  parseDraft(raw, { fromStoredBlocks, kinds: KINDS, imageExists });

test('tür, başlık, kazanım, biçim ve görselin yeri aynen geri gelir', () => {
  assert.deepEqual(load(save(draft())), draft());
});

test('görsellerin arasındaki ve sonundaki boş yazı blokları yeniden konur', () => {
  const value = draft({ blocks: [text(''), image('a'), text(''), image('b'), text('')] });
  assert.deepEqual(load(save(value)), value);
});

test('dosyası silinmiş görsel düşer, kalan görsel kendi yerinde durur', () => {
  const value = draft({ blocks: [text('bir'), image('a'), text('iki'), image('b'), text('üç')] });
  const parsed = load(save(value), (uri) => uri === 'b');
  assert.deepEqual(parsed?.blocks, [text('bir'), text('iki'), image('b'), text('üç')]);
});

test('yalnız görselli taslağın görseli silindiyse içerik kalmaz', () => {
  const value = draft({ title: '', gain: '', blocks: [text(''), image('a'), text('')] });
  assert.equal(draftHasContent(value), true);
  const parsed = load(save(value), () => false);
  assert.ok(parsed);
  assert.equal(draftHasContent(parsed), false);
});

test('bozuk veri null, tanınmayan tür seçilmemiş sayılır', () => {
  for (const raw of ['', 'null', '{}', '[]', '{"title":"a"}']) assert.equal(load(raw), null);
  const broken = { ...JSON.parse(save(draft())), savedAt: 'dün' };
  assert.equal(load(JSON.stringify(broken)), null);
  const unknownKind = { ...JSON.parse(save(draft())), kind: 'baska' };
  assert.equal(load(JSON.stringify(unknownKind))?.kind, null);
});

test('boşluk içerik sayılmaz; yalnız kazanım içerik sayılır', () => {
  assert.equal(draftHasContent({ title: ' ', gain: '', blocks: [text(' \n')] }), false);
  assert.equal(draftHasContent({ title: '', gain: 'x', blocks: [text('')] }), true);
});

test('ilk satır: başlık, yazı, kazanım sırasıyla; yalnız görselde null', () => {
  assert.equal(draftFirstLine(draft()), 'Başlık');
  assert.equal(draftFirstLine(draft({ title: ' ', blocks: [text(''), text('\nbir\niki')] })), 'bir');
  assert.equal(draftFirstLine(draft({ title: '', blocks: [text('')] })), 'Kazanım');
  assert.equal(draftFirstLine(draft({ title: '', gain: '', blocks: [image('a')] })), null);
});

test('ne zaman bırakıldığı', () => {
  const at = '2026-12-22T09:00:00.000Z';
  const after = (minutes: number) => draftLeftLabel(at, Date.parse(at) + minutes * 60000);
  assert.equal(after(-5), 'Az önce bıraktın');
  assert.equal(after(0.9), 'Az önce bıraktın');
  assert.equal(after(59), '59 dk önce bıraktın');
  assert.equal(after(60), '1 sa önce bıraktın');
  assert.equal(after(24 * 60), 'Dün bıraktın');
  assert.equal(after(48 * 60), '2 gün önce bıraktın');
});
