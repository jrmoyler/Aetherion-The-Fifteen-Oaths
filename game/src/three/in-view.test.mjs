import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createView } from './in-view.js';

test('a body behind the camera is not seen, one at the edge of the picture is, and without a camera everything is', () => {
  const view = createView(), camera = new PerspectiveCamera(60, 1.6, .1, 500); assert.ok(view.sees(new Vector3(0, 0, 50), 1));
  camera.position.set(0, 2, 0); camera.lookAt(0, 2, -10); view.aim(camera);
  assert.ok(view.sees(new Vector3(0, 0, -20), 2)); assert.ok(!view.sees(new Vector3(0, 0, 20), 2));
  const edge = Math.tan(Math.PI / 6) * 1.6 * 20; assert.ok(view.sees(new Vector3(edge + 2, 2, -20), 3)); assert.ok(!view.sees(new Vector3(edge + 9, 2, -20), 3));
});
