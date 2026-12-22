import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('@shared/') ? new URL(`../../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const THREE = await import('three');
const { waveHeightAt } = await import('@shared/environment.js');
const { BIOMES, sampleTerrain, waterLevelAt } = await import('@shared/terrain.js');
const { OATHS } = await import('@shared/oaths.js');
const { SWELL_GLSL, waterGrid, createWaterBody } = await import('./water.js');
const { REALM_GROWTH, growthAt } = await import('./growth.js');
const { REALM_SOIL } = await import('./ground-layers.js');
const { ATLAS, createGroundAtlas } = await import('./ground-atlas.js');

test('every realm has a soil and a growth, and nothing grows on roads, lava, cliffs or open water', () => {
  for (const biome of Object.keys(BIOMES)) assert.ok(REALM_SOIL[biome]?.length === 3 && REALM_GROWTH[biome], biome);
  const bare = { roadW: 0, plaza: 0, lava: 0 }; let grown = 0;
  for (let i = 0; i < 400; i++) {
    const x = i * 7.3 - 900, z = i * 3.1;
    grown += growthAt('meadow', x, z, 5, 1, bare).density;
    for (const [dry, up, s] of [[5, 1, { ...bare, roadW: 1 }], [5, 1, { ...bare, lava: 1 }], [5, 1, { ...bare, plaza: 1 }], [5, .6, bare], [-1, 1, bare]]) assert.equal(growthAt('meadow', x, z, dry, up, s).density, 0);
  }
  assert.ok(grown > 300, 'a meadow is mostly grass');
});

test('the drawn swell is the swell the simulation floats things on', () => {
  // Read the constants out of the shader and evaluate them beside waveHeightAt.
  const n = SWELL_GLSL.match(/vec2\((\.\d+), (-?\.\d+)\)\) - ([\d.]+) \* t, dot\(p, vec2\((\.\d+), (-?\.\d+)\)\) - ([\d.]+) \* t\).*?vec2\((\.\d+), (\.\d+)\)/).slice(1).map(Number);
  const drawn = (x, z, t) => n[6] * Math.sin(n[0] * x + n[1] * z - n[2] * t) + n[7] * Math.sin(n[3] * x + n[4] * z - n[5] * t);
  const [x, z] = OATHS.find((o) => o.biome === 'coast').center;
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(drawn(x + i, z - i * 2, i * .3) - waveHeightAt(x + i, z - i * 2, i * .3)) < 1e-9);
});

test('water is an even metre grid near the viewer, reaches the horizon and moves in whole cells', () => {
  const g = waterGrid(false, 6000), xs = [...new Set(Array.from(g.attributes.position.array).filter((_, i) => i % 3 === 0))].sort((a, b) => a - b);
  assert.equal(xs[0], -6000); assert.equal(xs.at(-1), 6000);
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i]) <= 24 && Math.abs(xs[i - 1]) <= 24) assert.equal(xs[i] - xs[i - 1], 1);
  assert.ok(g.index.count / 3 < 20000); g.dispose();
  const body = createWaterBody({ quality: { name: 'high' } }, { pool: false, level: 0, atlas: null, shared: {}, hide: () => [] });
  body.place(3.4, -7.6); assert.deepEqual([body.mesh.position.x, body.mesh.position.z], [3, -8]); body.dispose();
});

test('the ground atlas gives back the heights a tile wrote, across the seam where it wraps', () => {
  const atlas = createGroundAtlas(), res = 32, w = res + 1;
  for (const [ix, iz] of [[0, 0], [-1, 7], [9, -3]]) {
    const at = (x, z) => x * .05 - z * .02, heights = [], ones = new Float32Array(w * w).fill(.5), colours = new Float32Array(w * w * 3).fill(.25);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) heights.push(at((ix + i / res) * ATLAS.tile, (iz + j / res) * ATLAS.tile));
    atlas.write(ix, iz, res, heights, ones, ones, colours);
    for (const [u, v] of [[0, 0], [.25, .5], [.99, .99]]) {
      const x = Math.floor((ix + u) * ATLAS.tile / ATLAS.texel) * ATLAS.texel, z = Math.floor((iz + v) * ATLAS.tile / ATLAS.texel) * ATLAS.texel;
      assert.ok(Math.abs(atlas.heightAt(x, z) - at(x, z)) < 1e-3);
    }
  }
  atlas.dispose();
});

test('a crag keeps the outline it was given, faces outward everywhere and is the same every time', async () => {
  const { cragGeometry } = await import('../architecture/crag.js');
  for (let seed = 1; seed < 30; seed++) {
    const { P, N, I } = cragGeometry([[0, 20], [30, 14], [50, 10], [62, 7]], seed);
    for (let k = 0; k < P.length; k += 3) { assert.ok(Math.hypot(P[k], P[k + 2]) < 20 * 1.45 && P[k + 1] > -.01 && P[k + 1] < 62 * 1.08); assert.ok(Math.abs(Math.hypot(N[k], N[k + 1], N[k + 2]) - 1) < 1e-6); }
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => new THREE.Vector3().fromArray(P, I[t + q] * 3)), n = [0, 1, 2].reduce((s, q) => s.add(new THREE.Vector3().fromArray(N, I[t + q] * 3)), new THREE.Vector3());
      assert.ok(b.sub(a).cross(c.sub(a)).dot(n) > -1e-6);
    }
    assert.deepEqual(cragGeometry([[0, 20], [30, 14], [50, 10], [62, 7]], seed).P, P);
  }
});
