import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Group } from 'three';

registerHooks({ resolve: (id, context, next) => next(id.startsWith('@shared/') ? new URL('../../../../shared/' + id.slice(8), import.meta.url).href : id, context) });
const { planOutcrops, createOutcrops, SHEER } = await import('./outcrops.js');
const { OATHS } = await import('../../../../shared/oaths.js');
const { heightAt, sampleTerrain } = await import('../../../../shared/terrain.js');

const TILE = 160;
const tiles = OATHS.flatMap(({ center: [x, z] }) => { const a = Math.floor(x / TILE), b = Math.floor(z / TILE), out = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) out.push([a + i, b + j]); return out; });

test('outcrops are planned the same every time and only on ground too steep for soil', () => {
  let crags = 0;
  for (const [ix, iz] of tiles) {
    const plan = planOutcrops(ix, iz, TILE);
    crags += plan.crags.length;
    if (plan.crags.length) assert.deepEqual(planOutcrops(ix, iz, TILE), plan);
    assert.ok(planOutcrops(ix, iz, TILE, .55).crags.length <= plan.crags.length);
  }
  assert.ok(crags > 1000, `${crags} buttresses around fifteen cities`);
  assert.ok(SHEER < .8);
});

test('no buttress stands on a road, in a plaza or in the lava', () => {
  for (const [ix, iz] of tiles) for (const c of planOutcrops(ix, iz, TILE).crags) {
    const s = sampleTerrain(c.x, c.z, {});
    assert.ok(s.plaza < .9 && s.lava < .5, `${c.biome} ${c.x.toFixed(0)},${c.z.toFixed(0)}`);
    // Any road surface inside its footprint must lie above its summit.
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12, r = Math.min(c.wide, c.deep) * (k % 2 ? 1 : .6), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      if (sampleTerrain(x, z, {}).road < 4) assert.ok(c.y + c.tall < heightAt(x, z) + .1, `${c.biome} ${c.x.toFixed(0)},${c.z.toFixed(0)} breaks through a road by ${(c.y + c.tall - heightAt(x, z)).toFixed(1)} m`);
    }
  }
});

// Distance is the business of lean.js, which cuts these shapes down for far tiles and shadow maps.
test('a tile stands in few draws, the low tier in a coarser cut, and every shape is freed once', () => {
  const crags = tiles.map(([x, z]) => planOutcrops(x, z, TILE).crags).find((list) => list.length > 20), count = (g) => g.index.count, sizes = {};
  for (const tier of ['high', 'low']) {
    const outcrops = createOutcrops(tier, (colour) => colour.set('#888')), group = outcrops.build(crags), covers = new Set(group.children.map((m) => m.material));
    assert.ok(group instanceof Group && group.children.length > 0 && group.children.length <= covers.size * 2);
    assert.equal(group.children.reduce((n, m) => n + m.count, 0), crags.length);
    const shapes = new Set(group.children.map((m) => m.geometry)); sizes[tier] = count(group.children[0].geometry);
    let freed = 0; for (const g of shapes) g.addEventListener('dispose', () => freed++);
    outcrops.dispose(); assert.equal(freed, shapes.size);
  }
  assert.ok(sizes.low < sizes.high * .7);
});
