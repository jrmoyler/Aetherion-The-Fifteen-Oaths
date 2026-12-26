import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('@shared/') ? new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const { waystones, kerbstones } = await import('./roadside.js');
const { sampleTerrain } = await import('../../../shared/terrain.js');
const { OATH_BY_ID, ROUTES } = await import('../../../shared/oaths.js');
const middle = ([a, b]) => { const p = OATH_BY_ID[a].center, q = OATH_BY_ID[b].center; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };

test('every road is lined, and nothing stands where people walk', () => {
  let bare = 0;
  for (const route of ROUTES) {
    const [x, z] = middle(route), posts = waystones(x, z, 260), kerbs = kerbstones(x, z, 80); if (!posts.length) bare++;
    for (const p of [...posts, ...kerbs]) { const s = sampleTerrain(p.x, p.z, {}); assert.ok(s.road > 4.3, `${s.road} m from the middle of the road`); assert.ok(Math.abs(s.h - p.y) < 1e-6); assert.ok(s.plaza <= .3); }
  }
  assert.ok(bare <= 2, `${bare} roads without a waystone`);
});
test('everybody meets the same waystones, wherever they stand', () => {
  const [x, z] = middle(ROUTES[4]), here = waystones(x, z, 200), there = new Set(waystones(x + 30, z - 20, 260).map((p) => p.key));
  assert.ok(here.length > 3); for (const p of here) assert.ok(there.has(p.key));
});
