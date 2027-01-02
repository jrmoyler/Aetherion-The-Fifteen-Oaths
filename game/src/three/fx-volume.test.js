import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera } from 'three';
import { BODY, STUFF, VOLUME_TIERS, bodyOf, createVolumes, volumeMaterial, volumeNoise } from './fx-volume.js';
import { FX_KEYS } from './fx-palette.js';
import { guardFragment, tailOf } from './fight-clarity.js';

const FIFTEEN = ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech'];
test('every school has a body of air, and no two of the fifteen the same one', () => {
  for (const k of FX_KEYS) for (const [stuff, part, size] of bodyOf(k)) { assert.ok(STUFF[stuff], k); assert.ok(part > 0 && part <= 1 && size > .4 && size < 1.5); }
  assert.equal(new Set(FIFTEEN.map((k) => JSON.stringify(BODY[k]?.map(([s, n]) => [s, n])))).size, 15);
  // Told apart without colour: how it starts, rises, falls, turns and how flat it is.
  const way = (k) => { const v = [0, 0, 0, 0, 0]; for (const [s, n] of BODY[k]) { const q = STUFF[s]; [q.out / 3, q.rise / 4, q.fall / 9, q.spin / 4, q.flat].forEach((x, i) => { v[i] += x * n; }); } return v; };
  for (const a of FIFTEEN) for (const b of FIFTEEN) if (a < b) assert.ok(Math.hypot(...way(a).map((x, i) => x - way(b)[i])) > .04, `${a} moves like ${b}`);
});
test('the noise repeats at its edges and is made once', () => { const t = volumeNoise(); assert.equal(volumeNoise(), t); const d = t.image.data, mean = d.reduce((s, v) => s + v, 0) / d.length; assert.ok(mean > 60 && mean < 200, String(mean)); });
test('one draw on every tier, fixed in size, sorted from the back, and quiet when it is over', () => {
  let last = 0;
  for (const name of ['low', 'medium', 'high', 'ultra']) {
    const root = new Group(), v = createVolumes(root, name), cam = new PerspectiveCamera(); cam.position.set(0, 3, -9); const buffer = v.mesh.geometry.attributes.iAt.array;
    assert.ok(v.spec.cap > last && v.mesh.material.defines.STEPS === VOLUME_TIERS[name].steps); last = v.spec.cap;
    for (let i = 0; i < 40; i++) v.burst(FX_KEYS[i % FX_KEYS.length], [1, .5, .2], i % 5, 0, i % 7, { count: 8, rank: i % 3 });
    assert.ok(v.alive <= v.spec.cap); v.update(1 / 60, cam, { flow: { x: 3, z: 0 }, people: [{ position: { x: 0, y: 0, z: 0 } }] });
    assert.equal(root.children.length, 1); const g = v.mesh.geometry, n = g.instanceCount; assert.ok(n > 4 && n <= v.spec.cap);
    for (let i = 1; i < n; i++) assert.ok((buffer[i * 4]) ** 2 + (buffer[i * 4 + 1] - 3) ** 2 + (buffer[i * 4 + 2] + 9) ** 2 <= (buffer[i * 4 - 4]) ** 2 + (buffer[i * 4 - 3] - 3) ** 2 + (buffer[i * 4 - 2] + 9) ** 2 + 1e-3);
    for (let i = 0; i < 120; i++) v.update(1 / 30, cam, {}); assert.equal(v.alive, 0); assert.equal(v.mesh.visible, false); assert.equal(g.attributes.iAt.array, buffer); v.dispose(); assert.equal(root.children.length, 0);
  }
});
test('your own smoke is not taken by a crowd, and the fight-clarity rule can read it', () => {
  const v = createVolumes(new Group(), 'low'); v.burst('fire', null, 0, 0, 0, { count: 40, rank: 2 }); const own = v.alive; for (let i = 0; i < 30; i++) v.burst('earth', null, 9, 0, 0, { count: 8, rank: 0 }); assert.equal(v.alive, Math.max(own, v.spec.cap)); v.dispose();
  const m = volumeMaterial(7); assert.equal(tailOf(m), 'veil'); assert.ok(guardFragment(m.fragmentShader, 'veil')); assert.ok(/vec3\(1\.75\)/.test(m.fragmentShader), 'stays under the bloom');
});
