import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('@shared/') ? new URL(`../../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const { BendField, BEND_TIERS, LIE, RISE, spring, pushAt, bladeArc, bendUniforms } = await import('./bend.js');
const { Scene } = await import('three');
const { wadeOf, TREADS } = await import('./footfall.js');
const field = (x = 0, z = 0, tier = 'high') => { const f = new BendField(BEND_TIERS[tier]); f.centre(x, z); return f; };
const long = ([x, z]) => Math.hypot(x, z);

test('a blade keeps its length however far it is laid over, and goes down as it goes out', () => {
  let high = 9;
  for (const [tilt, curl] of [[0, .1], [0, 1], [.5, 1.2], [1.1, .8], [1.3, .7]]) {
    let length = 0, last = bladeArc(0, tilt, curl); for (let i = 1; i <= 200; i++) { const p = bladeArc(i / 200, tilt, curl); length += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; }
    assert.ok(Math.abs(length - 1) < 1e-3, `${tilt} ${curl}: ${length}`); assert.ok(last[1] < high); high = last[1];
  }
  assert.ok(high < .15, 'trodden flat');
});

test('a body parts the grass outward, hardest underfoot, and not beyond its reach', () => {
  for (const tier of Object.keys(BEND_TIERS)) {
    const f = field(40, -70, tier); for (let i = 0; i < 30; i++) f.push(40, -70, 1.05, 1, 1 / 60);
    for (let k = 0; k < 12; k++) { const a = k * .52, [x, z] = f.at(40 + Math.cos(a) * .55, -70 + Math.sin(a) * .55); assert.ok(x * Math.cos(a) + z * Math.sin(a) > .3, tier); }
    assert.ok(long(f.at(40.3, -70)) > long(f.at(40.8, -70))); assert.equal(long(f.at(41.6, -70)), 0);
  }
  assert.equal(pushAt(0, 1), 1); assert.equal(pushAt(1, 1), 0);
});

test('a trail stays down a moment, rises over some seconds, swings past upright and is still', () => {
  const f = field(); for (let x = -3; x <= 3; x += .05) { f.tick(1 / 60); f.push(x, 0, 1.05, 1, 1 / 60); }
  const [x0] = f.at(0, .05); assert.ok(x0 > .5, 'it lies the way the walker went');
  assert.ok(f.at(0, .5)[1] > .2 && f.at(0, -.5)[1] < -.2, 'and is parted to both sides');
  f.tick(.2); assert.ok(f.at(0, .05)[0] > .5); f.tick(2.6); const half = f.at(0, .05)[0]; assert.ok(half > .05 && half < x0 * .95);
  for (let i = 0; i < 40; i++) f.tick(.2); assert.equal(long(f.at(0, .05)), 0); assert.ok(f.rows.every((v) => !v), 'nothing left to tend');
  assert.equal(spring(LIE), 1); assert.equal(spring(RISE), 0); let low = 1; for (let a = 0; a < RISE; a += .05) low = Math.min(low, spring(a)); assert.ok(low < -.03 && low > -.1);
});

test('a blast lies longer than a footstep, and standing in the grass keeps it down', () => {
  const f = field(); f.push(3, 3, 2, 1, null, 3); f.push(-3, -3, 1.05, 1); f.tick(3.5); assert.ok(long(f.at(3.5, 3)) > .9); assert.ok(long(f.at(-2.7, -3)) < .9);
  const s = field(); for (let i = 0; i < 600; i++) { s.tick(1 / 30); s.push(0, 0, 1.05, 1, 1 / 30); } assert.ok(long(s.at(.3, 0)) > .7);
});

test('the map follows the player: what stays in it stays put, what comes into it is clean', () => {
  const f = field(0, 0); f.push(10, 0, 1, 1); f.push(-12, 0, 1, 1); const was = f.at(10.3, 0); f.centre(9, 0);
  assert.deepEqual(f.at(10.3, 0), was); assert.equal(long(f.at(-12 + 32 + .3, 0)), 0, 'the far edge wraps onto new ground');
  f.centre(500, 500); assert.ok(f.data.every((v) => v === 128)); assert.equal(f.push(0, 0, 1), true); assert.ok(f.data.every((v) => v === 128), 'out of reach');
  for (const bad of [[NaN, 0, 1], [500, 500, NaN], [500, 500, -1]]) assert.equal(f.push(...bad), false);
});

test('beasts part more grass than people, and mounts, townsfolk and blows all reach the map', async () => {
  assert.ok(wadeOf(TREADS.person) > .9 && wadeOf(TREADS.person) < 1.2); assert.ok(wadeOf(TREADS.stag) > wadeOf(TREADS.person)); assert.ok(wadeOf(TREADS.drake) > 2);
  const { createGroundMarks } = await import('./marks.js'); const handlers = {}, at = (x, z) => ({ x, y: 0, z });
  const actor = (x, z, more = {}) => ({ alive: true, body: { animator: { speed: 0 } }, position: at(x, z), root: { rotation: { y: 0 }, scaling: { x: 1 } }, ...more });
  const list = [actor(0, 0), actor(4, 0, { kind: 'mob', creature: { archetype: 'hound' } }), actor(0, 5, { mv: 'ride' }), actor(-5, 0, { position: { x: -5, y: 2, z: 0 } }), actor(0, -5, { kind: 'mob', creature: { archetype: 'wisp' } })];
  const orbit = { reducedMotion: false }, ctx = { scene: new Scene(), quality: { name: 'low' }, bus: { on(n, f) { handlers[n] = f; return () => {}; } }, world: { heightAt: () => 0 }, actors: { player: list[0], orbit, forEach: (f) => list.forEach(f) }, citizens: { folk: [{ x: 5, y: 0, z: 5, yaw: 0, pace: 0 }] } };
  const marks = createGroundMarks(ctx), f = marks.bends.field, near = (x, z) => long(f.at(x + .45, z + .02)); for (let i = 0; i < 20; i++) marks.update(1 / 30);
  for (const [x, z] of [[0, 0], [4, 0], [0, 5], [5, 5]]) assert.ok(near(x, z) > .3, `${x},${z}`); assert.equal(near(-5, 0), 0, 'a leap clears it'); assert.equal(near(0, -5), 0, 'and so does what hovers');
  handlers['ground:stamp']({ x: -4, z: 4, kind: 'crater', size: 1 }); assert.ok(near(-4, 4) > .8); assert.equal(bendUniforms.uBendRect.value.w, 1);
  orbit.reducedMotion = true; marks.update(1 / 30); assert.equal(bendUniforms.uBendRect.value.w, 0, 'nothing sways for those who asked for calm'); marks.dispose();
});
