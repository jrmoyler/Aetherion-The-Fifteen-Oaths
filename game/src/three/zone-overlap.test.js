import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { createZoneOverlap, STEP_BACK } from './zone-overlap.js';
import { readFileSync } from 'node:fs';
import { guardEffects, guardFragment, keepOf, tearSmoke } from './fight-clarity.js';

const zone = { shape: 'zone', radius: 4 };
function spell() { const view = new Group(); view.add(new Mesh(new PlaneGeometry(), new MeshBasicMaterial({ transparent: true }))); guardEffects(view); return { view, done: false, get keep() { return keepOf(view.children[0].material).value; } }; }
test('an older zone steps back when a newer one of the same caster lands on it, not before, and comes back whole', () => {
  const o = createZoneOverlap(), me = {}, you = {}, old = spell(), far = spell(), theirs = spell(), fresh = spell();
  o.add(old, zone, me, { x: 0, z: 0 }, .1); o.add(far, zone, me, { x: 20, z: 0 }, .1); o.add(theirs, zone, you, { x: 1, z: 0 }, .1); for (let i = 0; i < 10; i++) o.update(.05);
  assert.equal(old.keep, 1); o.add(fresh, zone, me, { x: 1, z: 1 }, .5); o.update(.3); assert.equal(old.keep, 1, 'the new one is still on its way');
  for (let i = 0; i < 20; i++) o.update(.05);
  assert.equal(old.keep, STEP_BACK); assert.equal(far.keep, 1); assert.equal(theirs.keep, 1); assert.equal(fresh.keep, 1);
  old.done = true; o.update(.01); assert.equal(old.keep, 1, 'pooled material is handed back whole'); assert.equal(o.list.length, 3); o.clear(); assert.equal(o.list.length, 0);
});
test('a line or a ward does not count, and the guard knows how much is kept', () => {
  const o = createZoneOverlap(); o.add(spell(), { shape: 'line' }, 1, { x: 0, z: 0 }, 0); assert.equal(o.list.length, 0);
  assert.match(guardFragment('void main(){gl_FragColor=vec4(1.);}', 'veil'), /uFightKeep/);
});
test('the smoke sprite of every source pack is the one that is torn open', () => {
  for (const pack of ['casting', 'handcast', 'collective', 'linear', 'linear-ext', 'linear-extended', 'sandbox']) {
    const source = readFileSync(new URL(`../../../runtime/ability-matrix/packs/${pack}/src/particles/ParticleSystem.js`, import.meta.url), 'utf8');
    assert.notEqual(tearSmoke(source), source, pack);
  }
});
