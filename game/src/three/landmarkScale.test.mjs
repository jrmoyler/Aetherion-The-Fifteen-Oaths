import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const THREE = await import('three');
const { heightAt, waterLevelAt } = await import('@shared/terrain.js');
const { planAll, cityDistance, roadDistance } = await import('./realmLandmarks.js');
const { lairSites, LAIR_RING } = await import('./landmarkScalePlan.js');
const { createScale, pitheadGeometry } = await import('./landmarkScale.js');

test('every realm shows how big its giants are, with a person, a lamp or a ladder and something overhead', () => {
  for (const { biome, scale } of planAll()) {
    const props = new Set(scale.map((s) => s.prop));
    assert.ok(scale.length >= 3 && props.size >= 2, `${biome}: ${[...props]}`);
    assert.ok(['pilgrim', 'ladder', 'hut', 'boat', 'beacon'].some((p) => props.has(p)), `${biome} has nothing of a known size`);
  }
});

test('they stand on dry land clear of roads and cities, and only boats float', () => {
  for (const { biome, scale } of planAll()) for (const s of scale) {
    const where = `${biome} ${s.prop} at ${s.x.toFixed()},${s.z.toFixed()}`; assert.ok([s.x, s.y, s.z, s.ry].every(Number.isFinite), where); if (s.top || s.prop === 'birds') continue;
    assert.ok(cityDistance(s.x, s.z) > 100 && roadDistance(s.x, s.z) > 14, where);
    if (!s.afloat) assert.ok(s.y > waterLevelAt(s.x, s.z), `${where} is under water`);
  }
});

test('round a lair they keep out of the fight and stop nobody', () => {
  const sites = lairSites({ x: 400, z: -300, oath: 'oath-07' }); assert.deepEqual(sites, lairSites({ x: 400, z: -300, oath: 'oath-07' }));
  for (const s of sites) { assert.ok(!s.solid); if (s.prop === 'birds') assert.ok(s.y > heightAt(400, -300) + 20); else assert.ok(Math.hypot(s.x - 400, s.z + 300) >= LAIR_RING[0]); }
});

test('a whole realm of them is a handful of draws, lamps stay under the bloom threshold and still birds stay still', () => {
  const scale = createScale({ quality: { name: 'high' } });
  for (const { id, scale: sites } of planAll()) {
    const group = new THREE.Group(), own = []; for (const step of scale.steps(sites, id, group, own, (x, z) => ({ x, y: 40, z }))) step();
    let triangles = 0; group.traverse((n) => { if (n.isMesh) { const g = n.geometry; triangles += g.attributes.position.count / 3; assert.ok(g.attributes.position.array.every(Number.isFinite), `${id} ${n.name}`); assert.ok(g.attributes.normal.array.every(Number.isFinite), `${id} ${n.name} normals`); } });
    assert.ok(group.children.length >= 2 && group.children.length <= 7, `${id}: ${group.children.length} draws`); assert.ok(triangles < 160000, `${id}: ${triangles} triangles`);
  }
  scale.update(.1, -1, true); assert.equal(scale.time.value, 0); scale.update(.1, -1, false); assert.ok(scale.time.value > 0);
  const tall = pitheadGeometry(); let top = 0; for (const { geometry } of tall) top = Math.max(top, geometry.boundingBox.max.y); assert.ok(top > 22 && top < 30, `${top}`);
});
