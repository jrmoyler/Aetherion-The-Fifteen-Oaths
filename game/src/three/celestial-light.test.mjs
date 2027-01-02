import test from 'node:test';
import assert from 'node:assert/strict';
import { DirectionalLight, Vector3 } from 'three';
import { cloudElevation, createShadowTracker, domeSun, twilightOf, updateCelestialKey } from './celestial-light.js';

test('noon and midnight have distinct keys aligned to the visible celestial bodies', () => {
  const light = new DirectionalLight(), offset = new Vector3();
  const direction = new Vector3(.4, .8, .2).normalize();
  updateCelestialKey(light, offset, direction, 0);
  const sunny = light.intensity;
  assert.ok(offset.clone().normalize().distanceTo(direction) < 1e-8);
  updateCelestialKey(light, offset, direction.negate(), 0);
  const moon = new Vector3(-direction.x, Math.max(.35, -direction.y), -direction.z).normalize();
  assert.ok(offset.clone().normalize().distanceTo(moon) < 1e-8);
  assert.ok(light.intensity > 0 && light.intensity < sunny);
  assert.ok(light.color.b > light.color.r);
  const clearNight = light.intensity;
  updateCelestialKey(light, offset, direction, 1);
  assert.ok(light.intensity < clearNight);
  for (const elevation of [-1e-5, 0, 1e-5]) {
    updateCelestialKey(light, offset, new Vector3(1, elevation, 0).normalize(), 0);
    assert.ok(light.intensity < .0001);
  }
});

test('subtexel tracking keeps a fixed world point on the same shadow pixel', () => {
  const light = new DirectionalLight(), focus = new Vector3();
  light.castShadow = true;
  const offset = new Vector3(3, 4, 0).normalize().multiplyScalar(180);
  const tracker = createShadowTracker(light);
  const { camera, mapSize } = light.shadow;
  const texel = (camera.right - camera.left) / mapSize.x;
  const sample = new Vector3(4, 1, 3);
  function projectedX() {
    tracker(focus, offset);
    light.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    return sample.clone().project(camera).x * mapSize.x / 2;
  }
  const start = projectedX();
  focus.z += texel * .2;
  assert.ok(Math.abs(projectedX() - start) < 1e-8);
  focus.z += texel;
  assert.ok(Math.abs(Math.abs(projectedX() - start) - 1) < 1e-8);
  assert.ok(light.position.clone().sub(light.target.position).distanceTo(offset) < 1e-8);
});

test('vertical lights remain finite and shadowless tiers track the focus exactly', () => {
  const light = new DirectionalLight(), focus = new Vector3(8.37, 13.58, -4.22);
  const offset = new Vector3(0, 180, 0);
  const tracker = createShadowTracker(light);
  light.castShadow = true;
  tracker(focus, offset);
  assert.ok(light.target.position.toArray().every(Number.isFinite));
  light.castShadow = false;
  tracker(focus, offset);
  assert.ok(light.target.position.equals(focus));
});

test('the solar arc peaks at the realm altitude and sets below the horizon at night', async () => {
  const { solarDirection } = await import('./celestial-light.js');
  const v = new Vector3();
  for (let h = 0; h < 24; h += .25) {
    solarDirection(h, 1.2, .6, v);
    assert.ok(Math.abs(v.length() - 1) < 1e-9);
    assert.ok(Math.asin(v.y) <= .6 + 1e-9);
  }
  assert.ok(Math.abs(Math.asin(solarDirection(12, 1.2, .6, v).y) - .6) < 1e-9);
  assert.ok(solarDirection(0, 1.2, .6, v).y < 0);
  const morning = solarDirection(8, 0, .6, v.clone()), evening = solarDirection(16, 0, .6, new Vector3());
  assert.ok(Math.abs(morning.y - evening.y) < 1e-9 && morning.x < 0 && evening.x > 0);
});

test('sky and ground go through dusk together: no night sky over a lit ground, no jump anywhere', () => {
  assert.ok(twilightOf(0).dark < .02 && twilightOf(0).ember > .95, 'at sunset the sky glows and is not dark');
  assert.equal(twilightOf(.08).dark, 0); assert.equal(twilightOf(-.3).dark, 1); assert.equal(twilightOf(-.3).daylight, 0); assert.equal(twilightOf(.5).daylight, 1);
  let last = twilightOf(.4), cloud = cloudElevation(.4);
  for (let el = .395; el > -.4; el -= .005) {
    const now = twilightOf(el, {}); assert.ok(now.dark >= last.dark && now.daylight <= last.daylight); assert.ok(now.dark - last.dark < .05 && last.daylight - now.daylight < .05);
    assert.ok(now.dark + now.daylight < 1.02, `both at ${el}`); const c = cloudElevation(el); assert.ok(c < cloud); last = now; cloud = c;
  }
  const low = domeSun(new Vector3(.9, -.3, .2), new Vector3()); assert.ok(low.y > .06 && Math.abs(low.length() - 1) < 1e-9); assert.ok(domeSun(new Vector3(.6, .8, 0), low).y > .79);
});

test('the day is long and low: most of it is side light, and noon is still noon', async () => {
  const { goldenOf, solarRise } = await import('./celestial-light.js');
  let low = 0, before = 0, last = -1; const n = 480, alt = .54;
  for (let i = 1; i < n; i++) { const s = Math.sin(i / n * Math.PI); low += goldenOf(solarRise(s) * alt) > .5; before += goldenOf(s * alt) > .5; if (i <= n / 2) { assert.ok(solarRise(s) > last, 'it only climbs until noon'); last = solarRise(s); } }
  assert.ok(Math.abs(solarRise(1) - 1) < 1e-9); assert.equal(solarRise(-.4), -.4);
  assert.ok(low / n > .55, `${low / n} of the day`); assert.ok(low > before * 1.2, `${before / n} with a plain sine`);
});
