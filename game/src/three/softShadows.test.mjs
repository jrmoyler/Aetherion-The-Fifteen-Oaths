import test from 'node:test';
import assert from 'node:assert/strict';
import { BasicShadowMap, PCFShadowMap, Scene, ShaderChunk } from 'three';
import { TIERS } from '../core/quality.js';
import { contactShadows, shadowMapType, shadowRadius, softenShadowChunk, SUN_SPREAD } from './softShadows.js';
import { createWorldLights } from './world-lights.js';

const shipped = ShaderChunk.shadowmap_pars_fragment;
test('the filter fits the shadow chunk of the three.js build that ships', () => {
  const next = softenShadowChunk(shipped);
  assert.notEqual(next, shipped);
  assert.match(next, /taps = shadowMapSize\.x > 1500\.0 \? 12 : 5/);
  assert.match(next, /blockers > 15\.5/);
  assert.ok(!next.includes('vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z'), 'the old five taps are gone');
  assert.equal(next.match(/#if/g).length, next.match(/#endif/g).length, 'preprocessor blocks still close');
});
test('a changed three.js chunk is left alone', () => {
  const warn = console.warn; let said = 0; console.warn = () => said++;
  try { assert.equal(softenShadowChunk('void main(){}'), 'void main(){}'); } finally { console.warn = warn; }
  assert.equal(said, 1);
});
test('only ultra on a desktop reads raw depth for contact hardening', () => {
  assert.deepEqual(Object.values(TIERS).map(contactShadows), [false, false, false, true]);
  assert.equal(shadowMapType(TIERS.ultra), BasicShadowMap);
  assert.equal(shadowMapType(TIERS.high), PCFShadowMap);
  assert.equal(shadowMapType({ ...TIERS.ultra, handheld: true }), PCFShadowMap);
});
test('both ultra maps give one caster the same penumbra in metres', () => {
  const { sun, distant } = createWorldLights(new Scene(), TIERS.ultra);
  for (const { shadow: { radius, camera } } of [sun, distant]) {
    const height = 10 / (camera.far - camera.near), metres = radius * height * (camera.right - camera.left);
    assert.ok(Math.abs(metres - 10 * SUN_SPREAD) < 1e-9);
  }
  assert.equal(shadowRadius(TIERS.medium, sun.shadow.camera), 1);
});
