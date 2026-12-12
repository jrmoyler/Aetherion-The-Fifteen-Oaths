import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createGuidingThread } from './guidingThread.js';

test('guidance follows floors, stops before walls and clears for combat and arrival', () => {
  const scene = new Scene();
  const thread = createGuidingThread({
    world: { groundAt: x => x / 10 },
    collision: { blocked: (x, z, nx) => nx >= 4 },
  });
  const { mesh } = thread;
  scene.add(mesh);
  const show = (d, combat) => thread.update({ x: 0, y: 0, z: 0 }, { x: d, z: 0 }, d, 0, .1, combat);
  show(100, false);
  assert.equal(mesh.count, 2);
  assert.ok(Math.abs(mesh.instanceMatrix.array[13] - .32) < .001);
  show(100, true);
  assert.equal(mesh.visible, false);
  show(7, false);
  assert.equal(mesh.visible, false);
  thread.dispose();
  assert.equal(scene.children.length, 0);
});
