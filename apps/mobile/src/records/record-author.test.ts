import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickSquadName } from './record-author-rules.ts';

test('üye olduğu squad mentor olduğundan önce gelir', () => {
  assert.equal(
    pickSquadName([
      { member_role: 'mentor', squads: { name: 'Mentor Ekibi' } },
      { member_role: 'uye', squads: { name: 'Üye Ekibi' } },
    ]),
    'Üye Ekibi',
  );
});

test('squad adı olmayan üyelik atlanır, hiç yoksa null', () => {
  assert.equal(pickSquadName([{ member_role: 'uye', squads: null }, { member_role: 'mentor', squads: { name: 'Ekip' } }]), 'Ekip');
  assert.equal(pickSquadName([]), null);
});
