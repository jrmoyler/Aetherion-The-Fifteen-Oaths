import test from 'node:test';
import assert from 'node:assert/strict';
import { DepthTexture, DirectionalLight, FogExp2, LessEqualCompare, PerspectiveCamera, Scene } from 'three';
import { airDensity, LightShafts, SHAFT_REACH } from './lightShafts.js';

const light = (compare) => { const l = new DirectionalLight('#fff', 3); l.position.set(0, 10, 5); l.shadow.map = { depthTexture: Object.assign(new DepthTexture(4, 4), { compareFunction: compare }), dispose() {} }; return l; };
test('air follows the fog and can never become a veil', () => {
  assert.equal(airDensity(0), 0); assert.equal(airDensity(undefined), 0); assert.equal(airDensity(-1), 0);
  assert.ok(airDensity(.0025) > airDensity(.0019));
  assert.ok(airDensity(9) * SHAFT_REACH < .4, 'thickest air still lets most of the picture through');
});
test('nothing is drawn before there are maps, without air, or without a sun', () => {
  const scene = new Scene(), pass = new LightShafts(new PerspectiveCamera(), new DepthTexture(2, 2), scene);
  assert.equal(pass.ready(), false);
  const sun = light(LessEqualCompare), distant = light(LessEqualCompare); scene.userData.keyLights = { sun, distant };
  assert.equal(pass.ready(), false, 'no air');
  scene.fog = new FogExp2('#fff', .002);
  assert.equal(pass.ready(), true);
  sun.intensity = 0; assert.equal(pass.ready(), false, 'no sun'); sun.intensity = 3;
  distant.shadow.map = null; assert.equal(pass.ready(), false, 'a released map');
  pass.dispose();
});
test('the sampler follows the kind of map the tier renders', () => {
  const scene = new Scene(), pass = new LightShafts(new PerspectiveCamera(), new DepthTexture(2, 2), scene);
  scene.fog = new FogExp2('#fff', .002);
  scene.userData.keyLights = { sun: light(LessEqualCompare), distant: light(LessEqualCompare) };
  pass.ready(); assert.ok('COMPARE' in pass.march.defines);
  scene.userData.keyLights = { sun: light(null), distant: light(null) };
  pass.ready(); assert.ok(!('COMPARE' in pass.march.defines));
  pass.dispose();
});
