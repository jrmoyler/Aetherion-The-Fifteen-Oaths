import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Matrix4, Vector3 } from 'three';
import { BIOMES } from '../../../shared/terrain.js';
import { BOX, DRIFT, PETALS, createAirPetals, eddy, nearFade, petalsShown, wrapped } from './airPetals.js';

test('a few, never a shower, and none where nothing grows, under a roof or in heavy rain', () => {
  assert.ok(Math.max(...Object.values(PETALS)) <= 35 && PETALS.low < PETALS.medium);
  for (const biome of Object.keys(DRIFT)) assert.ok(biome in BIOMES, biome);
  for (const biome of ['glacial', 'industrial', 'nowhere']) assert.equal(petalsShown(biome), 0);
  assert.equal(petalsShown('meadow'), 1); assert.equal(petalsShown('meadow', { roof: true }), 0); assert.equal(petalsShown('meadow', { wet: .8 }), 0);
  assert.ok(petalsShown('meadow', { daylight: 0 }) < .5); assert.equal(petalsShown('meadow', { height: 60 }), 0);
});
test('nothing swells up against the lens', () => { assert.equal(nearFade(1.1), 0); assert.equal(nearFade(3.6), 1); assert.ok(nearFade(2) < .4); });
test('the box moves over an endless field, and its eddies neither gather nor scatter', () => {
  assert.equal(wrapped(3, 0, 12), 3); assert.equal(wrapped(13, 0, 12), -11); const far = wrapped(-500, 1000, 12); assert.ok(far >= 988 && far < 1012 && (far + 500) % 24 === 0);
  const h = 1e-4, a = {}, b = {}; for (const [x, y, z] of [[1, 2, 3], [-7, .4, 11]]) { let div = 0; for (const k of ['x', 'y', 'z']) { const p = { x, y, z }, q = { x, y, z }; p[k] += h; q[k] -= h; eddy(p.x, p.y, p.z, 5, a); eddy(q.x, q.y, q.z, 5, b); div += (a[k] - b[k]) / (2 * h); } assert.ok(Math.abs(div) < 1e-6); }
});
test('they go with the wind, stay in the box, and empty hands cross a border', () => {
  const camera = new PerspectiveCamera(), scene = new Scene(), petals = createAirPetals({ camera, scene, quality: { name: 'high' }, world: { heightAt: () => -2 } }), at = new Vector3(), m = new Matrix4(), before = new Vector3();
  const go = (biome, n, wind = { x: 3.3, z: 1.1 }) => { for (let i = 0; i < n; i++) petals.update(1 / 30, { biome, wind }); };
  go('meadow', 200); assert.ok(petals.shown > .9 && petals.mesh.visible); let along = 0;
  for (let i = 0; i < 35; i++) { petals.mesh.getMatrixAt(i, m); before.setFromMatrixPosition(m); petals.update(1 / 30, { biome: 'meadow', wind: { x: 3.3, z: 1.1 } }); petals.mesh.getMatrixAt(i, m); at.setFromMatrixPosition(m); if (at.distanceTo(before) < 1) along += at.x - before.x; assert.ok(Math.abs(at.z + 6) <= BOX[2] + .01); }
  assert.ok(along > 0, 'downwind'); const was = petals.mesh.instanceColor.version;
  go('crimson', 10); assert.equal(petals.mesh.instanceColor.version, was, 'still the meadow\'s'); go('crimson', 400); assert.ok(petals.mesh.instanceColor.version > was && petals.shown > .9);
  go('glacial', 400); assert.equal(petals.mesh.visible, false); petals.dispose(); assert.equal(scene.children.length, 0);
});
