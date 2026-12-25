import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera, Vector3, WebGLRenderTarget } from 'three';
import { reflectionRefresh } from './reflectionRefresh.js';
import { createWorldLights } from './world-lights.js';
import { TIERS } from '../core/quality.js';

test('stationary and moving views reuse reflections until a cut, rotation or restoration', () => {
  const target = new WebGLRenderTarget(16, 16), camera = new PerspectiveCamera();
  const refresh = reflectionRefresh(target);
  let still = 0, moving = 0;
  for (let i = 0; i < 120; i++) if (refresh(camera, i / 60)) still++;
  for (let i = 120; i < 240; i++) {
    camera.position.x += .05;
    camera.updateMatrixWorld();
    if (refresh(camera, i / 60)) moving++;
  }
  assert.equal(still, 30);
  assert.equal(moving, 60);
  camera.position.z += 1;
  camera.updateMatrixWorld();
  assert.equal(refresh(camera, 4), true);
  camera.rotation.y += .1;
  camera.updateMatrixWorld();
  assert.equal(refresh(camera, 4), true);
  assert.equal(refresh(camera, 4), false);
  target.dispose();
  assert.equal(refresh(camera, 4), true);
});

test('near and distant cascades refresh independently and rebuild after loss', () => {
  const view = new PerspectiveCamera(), focus = new Vector3(), offset = new Vector3(-90, 140, 75);
  const { track, invalidate, sun, distant } = createWorldLights(new Scene(), TIERS.high);
  let near = 0, far = 0;
  for (let i = 0; i < 120; i++) {
    track(focus, offset, view, i * 1000 / 60);
    if (sun.shadow.needsUpdate) near++;
    if (distant.shadow.needsUpdate) far++;
    sun.shadow.needsUpdate = distant.shadow.needsUpdate = false;
  }
  assert.equal(near, 60);
  assert.equal(far, 5);
  focus.z += 100;
  track(focus, offset, view, 1990);
  for (const light of [sun, distant]) {
    assert.equal(light.shadow.autoUpdate, false);
    assert.equal(light.shadow.needsUpdate, true);
    light.shadow.needsUpdate = false;
    light.shadow.map = new WebGLRenderTarget(8, 8);
  }
  invalidate();
  for (const light of [sun, distant]) {
    assert.equal(light.shadow.map, null);
    assert.equal(light.shadow.needsUpdate, true);
  }
});
