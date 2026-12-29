// Quality tier selection: GPU-aware auto detect must never pick a tier the device cannot hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyGpu, createTierWatch, detectQuality, pickTier, TIERS } from '../src/core/quality.js';

test('classifyGpu recognises common renderer strings', () => {
  assert.equal(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'discrete');
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon RX 6800 XT, D3D11)'), 'discrete');
  assert.equal(classifyGpu('Apple M2 Pro'), 'discrete');
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'integrated');
  assert.equal(classifyGpu('Mali-G78 MP20'), 'integrated');
  assert.equal(classifyGpu('Google SwiftShader'), 'software');
  assert.equal(classifyGpu(''), 'unknown');
});

test('pickTier maps device hints to tiers', () => {
  assert.equal(pickTier({ touch: true, mem: 8, cores: 8, gpu: 'unknown' }), 'medium');
  assert.equal(pickTier({ touch: true, mem: 4, cores: 8, gpu: 'unknown' }), 'low');
  assert.equal(pickTier({ touch: false, mem: 16, cores: 12, gpu: 'discrete' }), 'high');
  assert.equal(pickTier({ touch: false, mem: 8, cores: 2, gpu: 'discrete' }), 'medium');
  assert.equal(pickTier({ touch: false, mem: 16, cores: 12, gpu: 'integrated' }), 'medium');
  assert.equal(pickTier({ touch: false, mem: 4, cores: 4, gpu: 'integrated' }), 'low');
  assert.equal(pickTier({ touch: false, mem: 32, cores: 16, gpu: 'software' }), 'low');
  assert.equal(pickTier({ touch: false, mem: 8, cores: 8, gpu: 'unknown' }), 'medium', 'a card nobody can name is not trusted with the high tier');
  assert.equal(pickTier({ touch: false, mem: 4, cores: 4, gpu: 'unknown' }), 'medium');
});

test('auto detect never selects ultra; every tier declares the render knobs', () => {
  for (const hints of [{ touch: false, mem: 64, cores: 32, gpu: 'discrete' }, { touch: true, mem: 64, cores: 32, gpu: 'discrete' }]) {
    assert.notEqual(pickTier(hints), 'ultra');
  }
  for (const t of Object.values(TIERS)) {
    assert.ok(t.msaa >= 1 && t.anisotropy >= 1 && ['medium', 'high'].includes(t.shadowFilter), t.name);
    assert.equal(typeof t.softShadows, 'boolean', t.name);
    assert.equal(t.water, { low: 'simple', medium: 'sky', high: 'reflective', ultra: 'reflective' }[t.name]);
  }
  assert.equal(TIERS.low.msaa, 1); assert.equal(TIERS.high.msaa, 4); assert.equal(TIERS.ultra.softShadows, true);
});

test('an old Ultra preference keeps the profile but bounds Apple touch GPU allocations', () => {
  const mocks = {
    navigator: { platform: 'MacIntel', maxTouchPoints: 5 },
    location: { search: '' },
    localStorage: { getItem: () => 'ultra' },
  };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const [key, value] of Object.entries(mocks)) Object.defineProperty(globalThis, key, { value, configurable: true });
    const tier = detectQuality();
    assert.equal(tier.name, 'ultra');
    assert.equal(tier.shadowSize, 1024);
    assert.equal(tier.msaa, 1);
    assert.equal(tier.fxaa, true);
    mocks.navigator.maxTouchPoints = 0;
    assert.equal(detectQuality().msaa, 4);
    assert.equal(detectQuality().shadowSize, 4096);
  } finally {
    for (const key of Object.keys(mocks)) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key]);
      else delete globalThis[key];
    }
  }
});

test('graphics inside a processor and the smallest cards are not handed the high tier', () => {
  for (const name of ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon RX Vega 10 Graphics, D3D11)', 'ANGLE (AMD, AMD Radeon 780M Graphics, D3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce MX150, D3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce GT 1030, D3D11)', 'ANGLE (AMD, AMD Radeon R5 Graphics, D3D11)']) assert.equal(classifyGpu(name), 'integrated', name);
  for (const name of ['ANGLE (AMD, Radeon RX Vega 56, D3D11)', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics, D3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB, D3D11)', 'ANGLE (AMD, AMD Radeon RX 580 Series, D3D11)']) assert.equal(classifyGpu(name), 'discrete', name);
});

test('a device that cannot hold the tier the game guessed starts one lower next time, once', () => {
  const store = new Map(), before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, configurable: true });
  try {
    const watch = createTierWatch({ name: 'high', auto: true }); let told = [];
    for (let i = 0; i < 40; i++) told.push(watch(60, true)); for (let i = 0; i < 40; i++) told.push(watch(16, false));
    assert.ok(told.every((t) => t === null) && !store.size, 'a rough minute is forgiven');
    told = Array.from({ length: 80 }, () => watch(60, true)); assert.deepEqual(told.filter(Boolean), ['medium']); assert.equal(store.get('aetherion.quality.learned'), 'medium');
    const chosen = createTierWatch({ name: 'ultra' }); for (let i = 0; i < 200; i++) assert.equal(chosen(90, true), null, 'the player chose this tier');
  } finally { if (before) Object.defineProperty(globalThis, 'localStorage', before); else delete globalThis.localStorage; }
});
