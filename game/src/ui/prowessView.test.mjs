// The prowess HUD's rules that need no page (ui/prowessView.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGED, WHY, inReach, openFor } from './prowessView.js';
import { RANKS, STYLE } from '../../../shared/sim/prowess-rules.js';

const actor = (x, z, extra = {}) => ({ position: { x, y: 0, z }, creature: { radius: 2 }, ...extra });

test('the finisher at hand is the nearest one still open, and time forgets the rest', () => {
  const p = actor(0, 0), who = { a: actor(9, 0), b: actor(5, 0), gone: null, dead: actor(1, 0, { alive: false }), far: actor(80, 0) };
  const open = new Map([['a', { until: 10, sec: 4 }], ['b', { until: 5, sec: 4 }], ['gone', { until: 99, sec: 4 }], ['dead', { until: 99, sec: 4 }], ['far', { until: 99, sec: 4 }]]);
  assert.equal(openFor(open, (id) => who[id], p, 4).id, 'b');
  assert.equal(openFor(open, (id) => who[id], p, 5).id, 'a');
  assert.ok(!open.has('b'));
  assert.equal(openFor(new Map(), () => null, p, 0), null);
});

test('the prompt never promises a finisher the server would refuse for distance', () => {
  const p = actor(0, 0);
  assert.ok(inReach(p, { actor: actor(5.3, 0), reach: 5.6 }));
  assert.ok(!inReach(p, { actor: actor(5.6, 0), reach: 5.6 }));
  const high = actor(1, 0); high.position.y = 6; assert.ok(!inReach(p, { actor: high, reach: 5.6 }));
});

test('the meter reads as a letter and the way to the next, and every reason has words', () => {
  assert.deepEqual(STAGED(0), { rank: 'D', frac: 0 });
  RANKS.forEach((r, i) => assert.equal(STAGED(STYLE.at[i]).rank, r));
  assert.deepEqual(STAGED(100), { rank: 'S', frac: 1 });
  for (const k of ['variety', 'perfect', 'sidestep', 'counter', 'reaction', 'heavy', 'broke', 'finisher', 'hurt']) assert.ok(WHY[k]);
});
