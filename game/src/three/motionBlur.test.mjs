import test from 'node:test';
import assert from 'node:assert/strict';
import { DepthTexture, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { exposure, MotionBlur, MOVERS, RUSH, rushFor } from './motionBlur.js';

const dt = 1 / 60;
const stage = () => { const camera = new PerspectiveCamera(53, 16 / 9, .3, 4000); camera.position.set(1200, 40, -900); camera.lookAt(1200, 40, -910); return { camera, blur: new MotionBlur(camera, new DepthTexture(2, 2)) }; };
/** What the shader works out for a point: its own place on screen minus where it was. */
function streak(blur, camera, world, mover = -1) {
  const u = blur.material.uniforms, view = world.clone().applyMatrix4(camera.matrixWorldInverse), at = world.clone().project(camera);
  if (mover >= 0) { const t = u.travels.value[mover]; view.sub(new Vector3(t.x, t.y, t.z)); }
  const past = new Vector4(view.x, view.y, view.z, 1).applyMatrix4(u.viewToPast.value);
  return Math.hypot(at.x - past.x / past.w, at.y - past.y / past.w) / 2;
}
test('a streak is as long on a slow machine as on a fast one', () => {
  const speed = 3; // screens per second
  for (const fps of [30, 60, 120]) assert.ok(Math.abs(speed / fps * exposure(.5, 1 / fps) - speed * .5 / 60) < 1e-9);
  assert.equal(exposure(1, 0), 0); assert.equal(exposure(0, dt), 0);
});
test('first frames, pauses, cuts and a closed shutter draw nothing', () => {
  const { camera, blur } = stage();
  assert.equal(blur.advance(dt, 1), false, 'nothing to compare with');
  camera.position.x += .1; assert.equal(blur.advance(dt, 1), true);
  assert.equal(blur.advance(0, 1), false, 'paused');
  assert.equal(blur.advance(dt, 0), false, 'switched off');
  camera.position.x += 50; assert.equal(blur.advance(dt, 1), false, 'teleport');
  camera.rotateY(1.2); assert.equal(blur.advance(dt, 1), false, 'whip to a new view');
  blur.reset(); assert.equal(blur.advance(dt, 1), false, 'resized');
  blur.dispose();
});
test('a hero the camera follows stays sharp while the ground streaks', () => {
  const { camera, blur } = stage(), hero = { position: new Vector3(1200, 38, -906), body: { height: 1.8 } };
  blur.bodies = (each) => each(hero);
  blur.advance(dt, 1);
  camera.position.x += .15; hero.position.x += .15;
  assert.equal(blur.advance(dt, 1), true);
  assert.equal(blur.material.uniforms.count.value, 1);
  const chest = hero.position.clone().add(new Vector3(0, 1.2, 0));
  assert.ok(streak(blur, camera, chest, 0) < 1e-4);
  assert.ok(streak(blur, camera, chest) > .01, 'the same place without the body would streak');
  blur.dispose();
});
test('a rival crossing a still view streaks; one that teleports does not', () => {
  const { camera, blur } = stage(), rival = { position: new Vector3(1200, 38, -906), body: { height: 1.8 } };
  blur.bodies = (each) => each(rival);
  blur.advance(dt, 1); rival.position.x += .2; blur.advance(dt, 1);
  assert.ok(streak(blur, camera, rival.position.clone(), 0) > .01);
  rival.position.x += 9; blur.advance(dt, 1);
  assert.equal(blur.material.uniforms.travels.value[0].length() - blur.material.uniforms.travels.value[0].w, 0);
  blur.dispose();
});
test('a crowd is held to the nearest few', () => {
  const { blur } = stage(), crowd = Array.from({ length: 30 }, (_, i) => ({ position: new Vector3(1200, 38, -904 - i) }));
  blur.bodies = (each) => crowd.forEach(each);
  blur.advance(dt, 1); blur.advance(dt, 1);
  assert.equal(blur.material.uniforms.count.value, MOVERS);
  assert.ok(Math.abs(blur.material.uniforms.movers.value[0].z + 4) < .01, 'nearest first');
  blur.dispose();
});
test('the rush belongs to speed and to the slider', () => {
  assert.equal(rushFor(1, 0), 0); assert.equal(rushFor(0, 1), 0); assert.equal(rushFor(1, 1), RUSH);
  assert.ok(rushFor(.5, .3) > 0 && rushFor(.5, .3) < rushFor(.5, .7));
  const { camera, blur } = stage(); blur.advance(dt, 1, 1); camera.position.z -= .2; blur.advance(dt, 1, 1);
  assert.equal(blur.material.uniforms.rush.value, RUSH); blur.dispose();
});
