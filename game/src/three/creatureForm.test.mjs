import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, BufferAttribute, Skeleton } from 'three';
import { CREATURES } from '../../../shared/creatures.js';
import { formOf, swell } from './creatureForm.js';

test('wraiths do not share one headdress', () => {
  const wraiths = CREATURES.filter((c) => c.archetype === 'wraith' && c.role !== 'boss');
  assert.ok(new Set(wraiths.map((c) => formOf(c).headdress)).size >= 4);
});

test('swelling widens a body across its bones, keeps its length and stays above the ground', () => {
  const hips = new Bone(), spine = new Bone(); hips.name = 'hips'; spine.name = 'spine1'; hips.position.set(0, .2, 0); spine.position.set(0, 0, 1); hips.add(spine); hips.updateMatrixWorld(true);
  const skeleton = new Skeleton([hips, spine]), position = new BufferAttribute(new Float32Array([.1, .2, .5, 0, 0, .5]), 3), index = new BufferAttribute(new Uint8Array(8), 4), weight = new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0]), 4);
  swell(position, index, weight, skeleton, [[/hips/, 2]]);
  assert.ok(Math.abs(position.getX(0) - .2) < 1e-6 && Math.abs(position.getZ(0) - .5) < 1e-6);
  assert.ok(position.getY(1) >= 0, 'the belly rests on the ground');
});
