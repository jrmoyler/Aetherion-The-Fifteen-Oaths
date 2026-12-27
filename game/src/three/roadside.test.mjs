import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('@shared/') ? new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const { createRoadside, poolDrape, waystones, kerbstones } = await import('./roadside.js');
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

test('it stands on every tier, in open country as on a road, and leaves nothing behind', async () => {
  const { Scene, Color } = await import('three'), [x, z] = middle(ROUTES[0]); globalThis.document ??= {};
  try {
    for (const name of ['low', 'medium', 'high']) {
      const scene = new Scene(), solid = new Set(), trunks = { add(list) { for (const t of list) solid.add(t); return () => { for (const t of list) solid.delete(t); }; } };
      const roadside = createRoadside({ scene, quality: { name }, render: { timeOfDay: 22 } }, trunks, () => new Color('#777'));
      roadside.update(.016, { x: 9000, z: 9000 }); assert.equal(roadside.stats().posts, 0);
      roadside.update(.016, { x, z }); assert.ok(roadside.stats().posts > 2); assert.equal(solid.size, roadside.stats().posts); assert.equal(roadside.stats().kerbs > 0, name !== 'low');
      roadside.dispose(); assert.equal(scene.children.length, 0); assert.equal(solid.size, 0);
    }
  } finally { delete globalThis.document; }
});

test('a lantern lights the ground as it lies, over the edge of a raised road too', () => {
  const bank = (x) => (x > 1 ? -4 : 0), at = poolDrape(10, 20, (x) => bank(x - 10)); assert.equal(at.length % 3, 0);
  for (let i = 0; i < at.length; i += 3) { assert.ok(Math.abs(at[i + 1] - bank(at[i] - 10) - .1) < 1e-5); assert.ok(Math.abs(at[i] - 10) <= 4.5 && Math.abs(at[i + 2] - 20) <= 4.5); }
});
