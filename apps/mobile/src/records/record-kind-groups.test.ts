import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countByGroup, kindGroupOf, kindsInGroup } from './record-types.ts';

test('her grup kendi eski değerini de kapsar', () => {
  assert.deepEqual(kindsInGroup('interaction').sort(), ['interaction', 'memory']);
  assert.deepEqual(kindsInGroup('experience').sort(), ['experience', 'learning']);
  assert.deepEqual(kindsInGroup('work_done'), ['work_done']);
});

test('eski türler gruplarına eşlenir', () => {
  assert.equal(kindGroupOf('memory'), 'interaction');
  assert.equal(kindGroupOf('learning'), 'experience');
  assert.equal(kindGroupOf('work_done'), 'work_done');
});

test('sayılar üç gruba toplanır, tanınmayan tür ayrı döner', () => {
  const { groups, unknown } = countByGroup(
    new Map([
      ['interaction', 2],
      ['memory', 3],
      ['learning', 4],
      ['work_done', 1],
      ['bilinmeyen', 9],
    ]),
  );
  assert.equal(groups.get('interaction'), 5);
  assert.equal(groups.get('experience'), 4);
  assert.equal(groups.get('work_done'), 1);
  assert.deepEqual(unknown, ['bilinmeyen']);
});

test('boş sayım boş döner', () => {
  const { groups, unknown } = countByGroup(new Map());
  assert.equal(groups.size, 0);
  assert.deepEqual(unknown, []);
});
