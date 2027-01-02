import test from 'node:test';
import assert from 'node:assert/strict';
import { borderView } from './borderView.js';

const war = { id: 'wz-reedstorm', name: 'The Reedstorm Ford' };
test('a border offers the banner and never claims it is raised for you', () => {
  assert.equal(borderView({ war: null }, 0), null);
  const calm = borderView({ war, pvp: false, pvpCd: 0 }, 1000);
  assert.equal(calm.on, false); assert.equal(calm.wait, false); assert.match(calm.line, /pass in peace/); assert.equal(calm.label, 'Raise your banner');
  const up = borderView({ war, pvp: true, pvpCd: 0 }, 1000);
  assert.equal(up.label, 'Lower your banner'); assert.equal(up.wait, false);
});
test('the short wait and the fight both hold the button, and say why', () => {
  assert.deepEqual([borderView({ war, pvp: true, pvpCd: 8200 }, 1000)].map((v) => [v.wait, v.label]), [[true, 'Lower banner in 8 s']]);
  const fight = borderView({ war, pvp: true, pvpCd: 0, pvpCombat: true }, 1000);
  assert.equal(fight.wait, true); assert.match(fight.label, /after the fight/);
});
