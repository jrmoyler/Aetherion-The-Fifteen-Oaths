import test from 'node:test';
import assert from 'node:assert/strict';
import { createFarLights, flicker } from './farLights.js';
import { burning } from './practical-lights.js';
import { DUST, createAirMotes, dustShown } from './airMotes.js';
import { REALM_MOOD } from './cinematic-profile.js';

test('fires are seen from afar by night only, as one draw', () => {
  const far = createFarLights(); far.update(.1, 1); assert.equal(far.points.visible, false);
  far.set([{ x: 1, y: 2, z: 3, color: '#ff8a30' }, { x: 9, y: 2, z: 3, color: '#ffb060' }]); far.update(.1, 1); assert.equal(far.points.visible, true); assert.equal(far.points.geometry.drawRange.count, 2);
  const t = far.points.geometry.attributes.tint; assert.ok(Math.max(...t.array) < 1.2, 'below the bloom threshold');
  far.update(.1, 0); assert.equal(far.points.visible, false); far.set([]); far.update(.1, 1); assert.equal(far.points.visible, false); far.dispose();
});
test('a flame flickers around its own strength, and only flames do', () => {
  let sum = 0; for (let i = 0; i < 4000; i++) { const f = flicker(i / 60, 3); assert.ok(f > .8 && f < 1.2); sum += f; } assert.ok(Math.abs(sum / 4000 - 1) < .01);
  assert.ok(burning('#ff8a30') > .9); assert.equal(burning('#8fdcff'), 0);
});
test('dust hangs in every realm\'s sunlight, never at night, in rain or on the low tier', () => {
  for (const biome of Object.keys(REALM_MOOD)) { assert.ok(DUST[biome], biome); assert.ok(dustShown(biome, 1, 0) > .3); assert.equal(dustShown(biome, 0, 0), 0); assert.equal(dustShown(biome, 1, 1), 0); }
  assert.equal(createAirMotes({ quality: { name: 'low', shadows: false } }), null);
});
