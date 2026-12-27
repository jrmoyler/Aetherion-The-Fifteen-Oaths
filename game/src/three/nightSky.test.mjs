import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { OATHS } from '../../../shared/oaths.js';
import { NIGHTS, nightOf } from './nightSky.js';

test('every realm has a night of its own, dark overhead, lighter at the skyline and never a flat grey', () => {
  const seen = new Set();
  for (const { biome } of OATHS) {
    const n = NIGHTS[biome]; assert.ok(n, biome); assert.ok(Math.hypot(...n.axis) > .5);
    const high = new Color(n.zenith), low = new Color(n.horizon), light = (c) => c.r * .21 + c.g * .72 + c.b * .07;
    assert.ok(light(high) < light(low) && light(low) < .1, biome);
    const { s } = low.getHSL({}); assert.ok(s > .15, `${biome} is grey`);
    seen.add(n.zenith + n.horizon + n.river);
  }
  assert.equal(seen.size, OATHS.length); assert.equal(nightOf('nowhere'), NIGHTS.meadow);
});
