import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { drape } from './astride.js';

test('a skirt in the saddle ends up hanging, whichever way round the hips it starts', () => {
  for (let i = 0; i < 16; i++) {
    const out = new Vector3(Math.sin(i / 16 * Math.PI * 2), 0, Math.cos(i / 16 * Math.PI * 2)), links = [0, 1, 2].map((k) => drape(out, k));
    for (const way of links) assert.ok(Math.abs(way.length() - 1) < 1e-6);
    assert.ok(links[0].dot(out) > .5, 'leaves the hips the way it was cut');
    assert.ok(links[2].y < -.9, 'and falls, not stands out flat');
    assert.ok(links[0].y > links[1].y && links[1].y >= links[2].y - .1, 'without folding back up');
  }
});
