import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bodyOfBlocks, fromStoredBlocks, toStoredBlocks, type EditorBlock } from './blocks-json.ts';
import { PLAIN, plainText, type RichText } from './rich-text.ts';

function withMarks(text: string, ranges: { start: number; end: number; bold?: boolean; italic?: boolean; strike?: boolean; underline?: string }[]): RichText {
  const value = plainText(text);
  for (const range of ranges) {
    for (let at = range.start; at < range.end; at++) {
      value.marks[at] = { bold: range.bold ?? false, italic: range.italic ?? false, strike: range.strike ?? false, underline: range.underline ?? null };
    }
  }
  return value;
}

test('biçimsiz yazı parçası marks taşımaz, boş yazı bloğu atılır', () => {
  const blocks: EditorBlock[] = [
    { type: 'text', value: plainText('Merhaba') },
    { type: 'text', value: plainText('') },
  ];
  assert.deepEqual(toStoredBlocks(blocks), [{ type: 'text', text: 'Merhaba' }]);
});

test('aynı biçimli ardışık karakterler tek aralık olur', () => {
  const value = withMarks('abcdef', [{ start: 1, end: 4, bold: true }, { start: 4, end: 6, italic: true, underline: '#F07C1A' }]);
  assert.deepEqual(toStoredBlocks([{ type: 'text', value }]), [
    {
      type: 'text',
      text: 'abcdef',
      marks: [
        { start: 1, end: 4, bold: true },
        { start: 4, end: 6, italic: true, underline: '#F07C1A' },
      ],
    },
  ]);
});

test('yazı ve görsel sırası saklanır, geri okununca aynı bloklar çıkar', () => {
  const blocks: EditorBlock[] = [
    { type: 'text', value: withMarks('Sabah demo', [{ start: 0, end: 5, bold: true }, { start: 6, end: 10, strike: true }]) },
    { type: 'image', position: 1 },
    { type: 'text', value: plainText('Öğleden sonra') },
    { type: 'image', position: 2 },
  ];
  const stored = toStoredBlocks(blocks);
  assert.deepEqual(stored.map((block) => block.type), ['text', 'image', 'text', 'image']);
  assert.deepEqual(fromStoredBlocks(JSON.parse(JSON.stringify(stored)), 2), blocks);
});

test('tam biçimli son karakter de aralığa girer', () => {
  const value = withMarks('xy', [{ start: 1, end: 2, bold: true }]);
  assert.deepEqual(toStoredBlocks([{ type: 'text', value }]), [{ type: 'text', text: 'xy', marks: [{ start: 1, end: 2, bold: true }] }]);
});

test('bozuk ya da tanınmayan veri null döner (eski biçimde açılır)', () => {
  assert.equal(fromStoredBlocks(null, 0), null);
  assert.equal(fromStoredBlocks({ type: 'text' }, 0), null);
  assert.equal(fromStoredBlocks([{ type: 'video' }], 0), null);
  assert.equal(fromStoredBlocks([{ type: 'text', text: 5 }], 0), null);
  assert.equal(fromStoredBlocks([{ type: 'image', position: 3 }], 2), null);
  assert.equal(fromStoredBlocks([{ type: 'image', position: 0 }], 2), null);
  assert.equal(fromStoredBlocks([{ type: 'text', text: 'ab', marks: [{ start: 1, end: 5, bold: true }] }], 0), null);
  assert.equal(fromStoredBlocks([{ type: 'text', text: 'ab', marks: [{ start: 1, end: 1, bold: true }] }], 0), null);
});

test('boş dizi geçerlidir', () => {
  assert.deepEqual(fromStoredBlocks([], 0), []);
});

test('düz metin bloklardan üretilir: kırpılır, boşlar atılır, görseller sayılmaz', () => {
  const blocks: EditorBlock[] = [
    { type: 'text', value: plainText('  Birinci  ') },
    { type: 'image', position: 1 },
    { type: 'text', value: plainText('   ') },
    { type: 'text', value: plainText('İkinci') },
  ];
  assert.equal(bodyOfBlocks(blocks), 'Birinci\n\nİkinci');
  assert.equal(bodyOfBlocks([]), '');
});

test('PLAIN biçimi değişmez kalır', () => {
  assert.equal(PLAIN.bold, false);
});
