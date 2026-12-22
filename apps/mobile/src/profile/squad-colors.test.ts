import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_SQUAD_COLOR, SQUAD_PALETTE, squadColorOf, squadNumber } from './squad-colors.ts';

test('squad numarası key ya da addan okunur', () => {
  assert.equal(squadNumber('squad-03', 'Squad 03'), 3);
  assert.equal(squadNumber(null, 'Squad 12'), 12);
  assert.equal(squadNumber(null, 'Yıldızlar'), null);
  assert.equal(squadNumber(null, null), null);
});

test('aynı squad hep aynı rengi alır, palet taşınca başa döner', () => {
  assert.equal(squadColorOf('squad-02', null), SQUAD_PALETTE[1]);
  assert.equal(squadColorOf('squad-02', null), squadColorOf('squad-02', null));
  assert.equal(squadColorOf(`squad-${SQUAD_PALETTE.length + 1}`, null), SQUAD_PALETTE[0]);
});

test('squad yoksa ya da numarası yoksa marka rengi', () => {
  assert.equal(squadColorOf(null, null), DEFAULT_SQUAD_COLOR);
  assert.equal(squadColorOf('squad-00', null), DEFAULT_SQUAD_COLOR);
});
