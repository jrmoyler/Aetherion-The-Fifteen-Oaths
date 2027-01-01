import test from 'node:test';
import assert from 'node:assert/strict';
import { DepthTexture, PerspectiveCamera } from 'three';
import { circle, tapsFor, DepthOfField, WIDEST } from './depthOfField.js';
import { focusFor, blink, cornerShade, initLens } from './lens.js';
import { prefs, DEFAULTS } from '../ui/prefs.js';

test('nothing up to the focus is soft, and softness levels off in the distance', () => {
  assert.equal(circle(5, 9, .01), 0); assert.equal(circle(9, 9, .01), 0);
  assert.ok(circle(20, 9, .01) < circle(60, 9, .01)); assert.ok(circle(4000, 9, .01) <= .01);
  assert.equal(tapsFor(1.7, 28), 8); assert.equal(tapsFor(9, 28), 28);
});
test('the shader reads the distance the camera drew', () => {
  const camera = new PerspectiveCamera(53, 1.6, .3, 4000), pass = new DepthOfField(camera, new DepthTexture(2, 2)); pass.setSize(1920, 1080);
  assert.equal(pass.ready(), false, 'a sharp picture costs nothing'); pass.aperture = .3; assert.ok(pass.ready()); assert.equal(pass.shared.aperture.value, WIDEST * 1080, 'bounded');
  const [x, y] = pass.shared.lens.value, e = camera.projectionMatrix.elements;
  for (const z of [2, 30, 900]) { const ndc = (-e[10] * z + e[14]) / z; assert.ok(Math.abs(y / (ndc + x) - z) < z * 1e-3); }
  pass.dispose();
});
test('every mood keeps the hero sharp; play leaves the field of a fight alone', () => {
  for (const mood of ['play', 'view', 'talk', 'scene']) for (const hero of [2.5, 6, 18, 45]) assert.ok(focusFor(mood, hero).start >= hero + 2);
  assert.ok(focusFor('play', 6).start >= 70 && focusFor('play', 6).aperture < focusFor('view', 6).aperture && focusFor('view', 6).aperture < focusFor('talk', 6).aperture);
  assert.ok(focusFor('scene', 45).aperture < focusFor('scene', 5).aperture / 4, 'a wide shot stays clear');
  assert.equal(blink(0, .2), 1); assert.equal(blink(.2, .2), 0); assert.ok(blink(.1, .2) < .5);
});
test('corners close in at night, by a fire, under a roof and in a scene, within bounds', () => {
  const day = cornerShade({}); for (const k of ['dark', 'hearth', 'roof', 'scene', 'talk']) assert.ok(cornerShade({ [k]: 1 }) > day, k);
  assert.ok(cornerShade({ dark: 1, hearth: 1, roof: 1, scene: 1, talk: 1 }) <= .5);
});
test('the lens follows the moment: a blow blinks, a talk draws it in, menus ask for frames until it rests, calm shuts it', async () => {
  const heard = {}, camera = new PerspectiveCamera(), hero = { id: 'me', position: { x: 0, y: 0, z: 0 } }, focus = { start: 0, aperture: 0 };
  camera.position.set(0, 1.2, -6); const post = { passes: { focus }, grade: { corner: { value: 0 }, hearth: { value: 0 } }, lean: false };
  const ctx = { camera, postprocessing: post, bus: { on: (n, f) => { heard[n] = f; return () => {}; } }, actors: { player: hero, orbit: { combatT: 0, lookIdle: 0, speed: 0 }, forEach() {}, get() {} } };
  const clock = performance.now; let now = 1000; performance.now = () => now; const lens = initLens(ctx), run = (s) => { for (let i = 0; i < s * 60; i++) { now += 1000 / 60; lens.update(); } };
  try {
    run(3); const play = focus.aperture; assert.ok(play > .001 && play < .002 && focus.start >= 60); assert.equal(lens.moving, false);
    heard['lens:focus']({ strength: 1, ms: 200 }); run(.02); assert.ok(focus.aperture > .005 && focus.start < 20 && focus.start >= 8); run(.25); assert.ok(Math.abs(focus.aperture - play) < 1e-4 && focus.start >= 60);
    heard['ui:pause']({ paused: true, reason: 'dialog' }); run(.05); assert.ok(lens.moving); run(4); assert.ok(!lens.moving && focus.aperture > .007 && focus.start < 11 && focus.start > 8);
    heard['ui:pause']({ paused: false }); run(2); ctx.actors.orbit.lookIdle = 9; run(6); assert.ok(focus.aperture > .003, 'a view'); ctx.actors.orbit.combatT = 4; run(1.5); assert.ok(Math.abs(focus.aperture - play) < 2e-4);
    prefs.set('reduceMotion', true); run(.1); assert.equal(focus.aperture, 0); prefs.set('reduceMotion', false); prefs.set('focusBlur', 0); run(.1); assert.equal(focus.aperture, 0);
  } finally { performance.now = clock; lens.dispose(); for (const k of ['reduceMotion', 'focusBlur']) prefs.set(k, DEFAULTS[k]); }
});
