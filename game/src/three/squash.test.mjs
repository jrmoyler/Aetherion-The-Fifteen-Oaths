import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { flex, give, makeFlex, stepFlex, swiftness, unflex } from './squash.js';
import { applyReaction, startReaction } from './juice-react.js';

/** Falls from `height` and stands; returns the stretch of every frame from the landing on. */
function drop(height, rate = 60, max = give('player')) {
  const f = makeFlex(), air = [], after = []; let y = height, v = 0;
  while (y > 0) { air.push(stepFlex(f, 1 / rate, { air: true, y, max })); v += 24 / rate; y -= v / rate; }
  for (let t = 0; t < 1.2; t += 1 / rate) after.push(stepFlex(f, 1 / rate, { air: false, y: 0, max }));
  return { air, after, low: Math.min(...after), at: after.indexOf(Math.min(...after)) / rate };
}

test('a fall stretches, a landing squashes by how hard it was, and the spring overshoots once and rests', () => {
  const hop = drop(1), jump = drop(4), far = drop(14);
  assert.ok(Math.max(...far.air) > .03 && Math.max(...far.air) < .07, `${Math.max(...far.air)}`);
  assert.ok(hop.low > jump.low && jump.low > far.low, `${hop.low} ${jump.low} ${far.low}`);
  assert.ok(hop.low < -.03 && far.low > -.09 && far.low < -.065, `${hop.low} ${far.low}`);
  assert.ok(far.at > .03 && far.at < .14, `flattest after ${far.at} s`);
  const back = Math.max(...far.after.slice(8)); assert.ok(back > .005 && back < .035, `overshoot ${back}`);
  assert.ok(Math.abs(far.after.at(-1)) < 1e-3);
});

test('the same landing at 30 and 144 frames a second', () => {
  assert.ok(Math.abs(drop(6, 30).low - drop(6, 144).low) < .012, `${drop(6, 30).low} ${drop(6, 144).low}`);
});

test('a small beast gives more than a hero, a giant less; stairs give nothing', () => {
  assert.ok(give('mob', .7).squash > give('player').squash && give('mob', 4).squash < give('player').squash);
  assert.equal(swiftness(2), 0); assert.ok(swiftness(7) > .5 && swiftness(7) < .7); assert.equal(swiftness(-40), 1);
});

const stand = (y = 0) => { const root = new Group(), skin = new Group(); root.add(skin); skin.scale.setScalar(1.3); root.position.y = y; return { kind: 'player', alive: true, root, body: { root: skin, height: 1.8, animator: { state: 'loco' } } }; };

test('volume stays, feet stay, the actor root is never scaled, and the body gets its own scale back', () => {
  const a = stand(8), ctl = { grounded: false }; let most = 0, v = 0;
  for (let i = 0; i < 200; i++) {
    unflex(a); assert.ok(a.body.root.scale.equals({ x: 1.3, y: 1.3, z: 1.3 }));
    if (!ctl.grounded) { v += 24 / 60; a.root.position.y = Math.max(0, a.root.position.y - v / 60); ctl.grounded = a.root.position.y === 0; }
    flex(a, 1 / 60, false, ctl); const s = a.body.root.scale; most = Math.max(most, Math.abs(s.y / 1.3 - 1));
    assert.ok(Math.abs(s.x * s.y * s.z / 1.3 ** 3 - 1) < 1e-9); assert.ok(a.root.scale.equals({ x: 1, y: 1, z: 1 })); assert.equal(a.body.root.position.y, 0);
  }
  assert.ok(most > .05 && most < .09, `${most}`);
});

test('it multiplies a hit reaction instead of replacing it, and leaves nothing behind', () => {
  const a = stand(0), ctl = { grounded: true }; a._flex = { ...makeFlex(), x: -.06, y: 0 }; startReaction(a, 1, 1, 0);
  for (let i = 0; i < 120; i++) {
    unflex(a); applyReaction(a, 1 / 60); const before = a.body.root.scale.y; flex(a, 1 / 60, false, ctl);
    if (i === 2) { assert.ok(before < 1.3 * .95); assert.ok(a.body.root.scale.y < before); }
  }
  unflex(a); applyReaction(a, 1 / 60); assert.ok(Math.abs(a.body.root.scale.y - 1.3) < 1e-9);
});

test('reduced motion and being carried a long way draw the body as it is', () => {
  const calm = stand(3), ctl = { grounded: false }; for (let i = 0; i < 20; i++) { calm.root.position.y -= .1; flex(calm, 1 / 60, true, ctl); assert.equal(calm.body.root.scale.y, 1.3); }
  const f = makeFlex(); stepFlex(f, 1 / 60, { air: true, y: 0, max: give('player') }); assert.ok(Math.abs(stepFlex(f, 1 / 60, { air: true, y: 40, max: give('player') })) < .01);
});
