import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, ShaderChunk, ShaderLib, UniformsUtils, Vector3 } from 'three';
import { AIR_HEIGHT, AIR_UNIFORMS, airShare, patchAir, setAir } from './aerial.js';

test('the fog of every material learns the air, and a scene without it keeps the plain fog', () => {
  assert.equal(patchAir(), true, 'three.js fog chunk changed: update aerial.js'); assert.equal(patchAir(), true, 'twice does nothing');
  assert.match(ShaderChunk.fog_vertex, /vAirRay = /); assert.match(ShaderChunk.fog_fragment, /airTone\( normalize\( vAirRay \), fogFactor, fogColor \)/);
  assert.match(ShaderChunk.fog_fragment, /airWarm\.w > 0\.0 \? airShare/, 'zero uniforms leave three\'s own distance');
  assert.match(ShaderChunk.fog_fragment, /vFogDepth/, 'realmLandmarks.js thins the fog by this name');
  const mine = UniformsUtils.clone(ShaderLib.standard.uniforms);
  assert.equal(mine.airSun.value, AIR_UNIFORMS.airSun.value, 'one write reaches every material');
});
test('air lies in the valleys: a level look from a peak passes less of it', () => {
  assert.ok(Math.abs(airShare(30, 30, 30) - 1) < 1e-6); assert.ok(airShare(30 + AIR_HEIGHT, 30 + AIR_HEIGHT, 30) < .37);
  assert.equal(airShare(0, 10, 30), 1, 'never more than the whole');
  for (const [a, b] of [[30, 200], [60, 61], [60, 60.5], [250, 40]]) { assert.ok(Math.abs(airShare(a, b) - airShare(b, a)) < 1e-9); const mid = airShare(a, b); assert.ok(mid <= Math.exp(-Math.min(a, b) / AIR_HEIGHT) + 1e-3 && mid >= Math.exp(-Math.max(a, b) / AIR_HEIGHT) - 1e-3); }
});
test('the sunward side is warm by a low sun, faint at noon and gone at night', () => {
  const at = (y, daylight, golden) => { setAir({ direction: new Vector3(1, y, 0), haze: new Color(.2, .4, .7), horizon: new Color(.7, .7, .8), glow: new Color(1, .8, .5), daylight, golden }); return AIR_UNIFORMS.airSun.value[3]; };
  const low = at(.2, 1, 1), noon = at(.6, 1, 0), night = at(-.5, 0, 0);
  assert.ok(low > noon * 2 && low < .75); assert.ok(noon > .1); assert.equal(night, 0);
});
