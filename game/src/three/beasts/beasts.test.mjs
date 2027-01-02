// The drawn half of the animals: even steps between two words from the realm, gaits that keep the feet on the ground, and
// what each baked body must carry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gait } from './body.js';
import { OWN_BODIES } from '../../../../shared/own-bodies.js';
import { BEASTS, MOUNTS, SHAPES } from '../../../../shared/beasts.js';

const dir = new URL('../../../public/assets/creatures/beasts/', import.meta.url);
const head = (id) => { const b = readFileSync(new URL(`${id}.glb`, dir)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

test('speed picks the gait', () => {
  assert.deepEqual([gait(0, 1, 6).go, gait(0, 1, 6).run], [0, 0]); assert.equal(gait(1, 1, 6).run, 0); assert.ok(gait(6, 1, 6).run > .99); let was = 0; for (let v = 0; v < 8; v += .1) { const g = gait(v, 1, 6).run; assert.ok(g >= was); was = g; }
});

test('every body is two meshes on one small skeleton, and the far one is cheap', () => {
  const made = [...BEASTS, ...MOUNTS.slice(1), ...SHAPES]; assert.equal(readdirSync(dir).length, made.length); let total = 0;
  for (const { id } of made) {
    const g = head(id), tris = g.meshes.map((m) => m.primitives.reduce((n, q) => n + g.accessors[q.indices].count / 3, 0)).sort((a, b) => b - a), info = g.scenes[0].extras?.beast ?? g.extras?.beast;
    assert.equal(tris.length, 2, id); assert.ok(tris[0] <= 12000 && tris[1] <= 3400 && tris[1] <= tris[0], `${id} ${tris}`); assert.ok(g.skins.length === 1 && g.skins[0].joints.length <= 32, id); assert.ok(g.meshes.every((m) => m.primitives.length === 1), id); assert.ok(info?.size > 0, id);
    const acts = g.animations.map((a) => a.name); for (const need of ['idle', 'walk', 'run', ...(BEASTS.some((b) => b.id === id) ? ['feed', 'shelter', 'alert'] : [])]) assert.ok(acts.includes(need), `${id} ${need}`);
    if (MOUNTS.some((m) => m.id === id)) assert.ok(['ride', 'stand', 'sit'].includes(info.pose) && info.seat?.length === 2, `${id} has a seat`);
    total += statSync(new URL(`${id}.glb`, dir)).size;
  }
  assert.ok(total < 8e6, `${total}`);
});

test('the changed animals and the tending machines carry every take a fight asks for, and stay small', () => {
  const at = new URL('../altered/', dir); assert.equal(readdirSync(at).length, OWN_BODIES.length); let total = 0;
  for (const { id, tall } of OWN_BODIES) {
    const b = readFileSync(new URL(`${id}.glb`, at)), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), tris = g.meshes.reduce((n, m) => n + m.primitives.reduce((k, q) => k + g.accessors[q.indices].count / 3, 0), 0), info = g.scenes[0].extras?.beast; total += b.length;
    assert.ok(g.meshes.length === 1 && g.meshes[0].primitives.length === 1 && tris <= 10000, `${id} ${tris}`); assert.ok(g.skins[0].joints.length <= 40, `${id} ${g.skins[0].joints.length}`); assert.ok(info.walk > .3 && info.run > info.walk && tall > .5, id);
    const acts = g.animations.map((a) => a.name); for (const need of ['idle', 'walk', 'run', 'attack', 'hit', 'death', 'roar']) assert.ok(acts.includes(need), `${id} ${need}`);
  }
  assert.ok(total < 6e6, `${total}`);
});
