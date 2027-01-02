import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3, FogExp2 } from 'three';
import { AHEAD, CROSSING, GONE_AT, crossingAt, createGiants, giantBody, giantOf, giantShown } from './giants.js';

const MIN = 60000;
test('one crossing in every stretch, ten to twenty minutes apart, the same for everybody', () => {
  let last = null;
  for (let slot = 1; slot < 400; slot++) {
    const c = crossingAt(slot * 15 * MIN + 1); assert.deepEqual(c, crossingAt(slot * 15 * MIN + 1));
    if (last !== null) { const gap = (c.start - last) / MIN; assert.ok(gap >= 10 && gap <= 20, `${gap}`); }
    last = c.start; assert.ok(c.far > GONE_AT + 100, 'far away');
  }
});
test('it needs the dark or deep mist, and a body that fits the place', () => {
  assert.equal(giantShown(0, 0), 0); assert.equal(giantShown(1, 0), 1); assert.equal(giantShown(0, 1), 1);
  assert.equal(giantOf('coast', true), 'leviathan'); assert.equal(giantOf('alpine', false), 'ray'); assert.equal(giantOf('forest', false), 'walker');
});
test('the bodies are closed shapes at least fifty times a person', () => {
  for (const kind of ['leviathan', 'ray', 'walker']) {
    const g = giantBody(kind); g.computeBoundingBox(); const s = g.boundingBox.getSize(new Vector3());
    assert.ok(Math.max(s.x, s.y, s.z) > 90, kind); assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.ok(g.attributes.position.count / 3 < 4000, 'light enough for every tier');
  }
});
test('the sound goes ahead once, and nobody gets near', () => {
  const said = [], scene = new Scene(), camera = new PerspectiveCamera(); scene.fog = new FogExp2('#223', .002); camera.position.set(-90, 120, 1530);
  let now = crossingAt(50 * 15 * MIN).start + 100;
  const ctx = { scene, camera, net: { serverTime: () => now }, bus: { emit: (name, data) => said.push([name, data]) } }, giants = createGiants(ctx), sky = { night: 1, mist: 0, light: new Vector3(.3, .5, .2), biome: 'alpine' };
  giants.update(.1, sky); assert.equal(said.length, 1); assert.equal(said[0][0], 'giant:near'); assert.ok(said[0][1].ahead > AHEAD - 1 && said[0][1].strength > .9);
  assert.equal(giants.group.visible, false, 'heard before it is seen');
  now += (AHEAD + CROSSING / 2) * 1000; giants.update(.1, sky); assert.equal(giants.group.visible, true); assert.ok(Math.hypot(giants.group.position.x - said[0][1].x, giants.group.position.z - said[0][1].z) < 200);
  camera.position.copy(giants.group.position); giants.update(.1, sky); assert.equal(giants.group.visible, false, 'sunk away from whoever comes close');
  now += CROSSING * 1000; giants.update(.1, sky); assert.equal(giants.now, null); giants.update(.1, sky); assert.equal(said.length, 1);
  giants.dispose(); assert.equal(scene.children.length, 0);
});
test('by day in clear air nothing comes', () => {
  const said = [], ctx = { scene: new Scene(), camera: new PerspectiveCamera(), net: { serverTime: () => crossingAt(9e8).start + 2000 }, bus: { emit: (n) => said.push(n) } }, giants = createGiants(ctx);
  giants.update(.1, { night: 0, mist: 0, light: new Vector3(0, 1, 0), biome: 'forest' }); assert.equal(said.length, 0); assert.equal(giants.group.visible, false);
});
