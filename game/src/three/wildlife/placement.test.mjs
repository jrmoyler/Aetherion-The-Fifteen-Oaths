// Where animals may and may not stand, and that the same place always holds the same animals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMUNITIES } from './habitats.js';
import { CELL, CITY_MARGIN, FISH, LAVA_LIMIT, ROAD_CLEAR, SLOPE_LIMIT, SWIM, WADE, cellSites, classify, createSiteIndex, hash, onShift, walkableAt } from './placement.js';
import { buildSite, footing, libraryWeather } from './sites.js';
import { TIERS } from './budget.js';
import { createHeightField, makeTerrainSurface, makeWaterSurface } from './terrain.js';
import { makeCountry, REALMS } from './test-kit.mjs';

const { env, centre } = makeCountry();
const all = () => { const index = createSiteIndex(env, { limit: 5000 }), out = []; for (let i = 0; i < REALMS.length; i++) out.push(...index.around(centre(i)[0], centre(i)[1], 590)); return out; };
const sites = all();

test('the hash is repeatable and spread over [0, 1)', () => {
  assert.equal(hash(12, -7, 3), hash(12, -7, 3));
  let sum = 0; const n = 4000;
  for (let i = 0; i < n; i++) { const v = hash(i, i * 7 - 300, i % 5); assert.ok(v >= 0 && v < 1); sum += v; }
  assert.ok(Math.abs(sum / n - .5) < .03);
});

test('placement is deterministic and never asks Math.random', () => {
  const random = Math.random;
  Math.random = () => { throw new Error('Math.random used in placement'); };
  try {
    const again = all();
    assert.deepEqual(again, sites);
    assert.deepEqual(cellSites(3, -2, env), cellSites(3, -2, env));
    for (const site of sites.slice(0, 80)) {
      const a = buildSite(site, TIERS.high, env), b = buildSite(site, TIERS.high, env);
      assert.deepEqual(a.options.animals, b.options.animals);
      assert.deepEqual(a.options.patches, b.options.patches);
    }
  } finally { Math.random = random; }
});

test('the synthetic country offers every kind of ground and every realm has sites', () => {
  const grounds = new Set(sites.map((site) => site.ground));
  for (const ground of ['land', 'shore', 'water', 'deep', 'edge', 'city']) assert.ok(grounds.has(ground), `no site on ${ground}`);
  for (const biome of REALMS) assert.ok(sites.some((site) => site.biome === biome), `${biome} is empty`);
  assert.ok(sites.length > 1500);
});

test('harsh realms are sparser than gentle ones', () => {
  const wild = (biome) => sites.filter((site) => site.biome === biome && site.ground === 'land').length;
  assert.ok(wild('volcanic') < wild('meadow') * .7);
  assert.ok(wild('badlands') < wild('forest') * .7);
});

test('no site stands on lava, a road, a rock face, the waterline or the city wall', () => {
  const s = {};
  for (const site of sites) {
    env.sampleTerrain(site.x, site.z, s);
    const region = env.regionAt(site.x, site.z), city = Math.hypot(site.x - region.center[0], site.z - region.center[1]), depth = env.waterLevelAt(site.x, site.z) - s.h;
    assert.ok(s.lava <= LAVA_LIMIT, `${site.community} on lava`);
    if (site.ground === 'city') { assert.ok(city < env.cityRadius, 'city set outside the wall'); assert.ok(!env.blocked(site.x, site.z), 'city set inside a building'); }
    else {
      assert.ok(city >= env.cityRadius + CITY_MARGIN, `${site.community} (${site.ground}) inside the city`);
      if (site.ground === 'deep') assert.ok(depth > FISH);
      else if (site.ground === 'water') assert.ok(depth > SWIM);
      else { assert.ok(depth < 0, `${site.community} under water`); assert.ok(s.road >= ROAD_CLEAR, `${site.community} on the road`); assert.ok(env.normalY(site.x, site.z) >= SLOPE_LIMIT, `${site.community} on a rock face`); }
    }
    assert.equal(COMMUNITIES[site.community].where === 'city', site.ground === 'city', 'only the city set lives inside the walls');
    assert.equal(site.biome, region.biome);
  }
});

test('every animal starts on ground it may stand on, and inside its site', () => {
  const s = {};
  let animals = 0, placed = 0;
  for (const tier of [TIERS.low, TIERS.ultra]) for (const site of sites) {
    const built = buildSite(site, tier, env);
    placed += built.animals ? 1 : 0;
    assert.ok(built.animals <= tier.perSite);
    for (const animal of built.options.animals) {
      animals++;
      const x = site.x + animal.x, z = site.z + animal.z, flags = footing(animal.key);
      assert.ok(Math.abs(animal.x) <= site.r && Math.abs(animal.z) <= site.r, 'outside its bounds');
      assert.ok(walkableAt(site, x, z, env, flags), `${animal.key} of ${site.community} starts on forbidden ground`);
      env.sampleTerrain(x, z, s);
      const depth = env.waterLevelAt(x, z) - s.h, region = env.regionAt(x, z), city = Math.hypot(x - region.center[0], z - region.center[1]);
      assert.ok(s.lava <= LAVA_LIMIT);
      if (site.ground === 'city') assert.ok(city < env.cityRadius, `${animal.key} left the city`); else assert.ok(city > env.cityRadius, `${animal.key} inside the walls`);
      if (flags.submerged) assert.ok(depth > 0, 'a fish on land');
      else if (!flags.swims && !flags.flies) { assert.ok(depth <= WADE, `${animal.key} under water`); if (site.ground !== 'city') assert.ok(s.road >= ROAD_CLEAR, `${animal.key} on the road`); }
    }
    assert.equal(typeof built.options.walkable, 'function');
  }
  assert.ok(animals > 5000 && placed > sites.length * 1.8, 'nearly every site holds animals');
});

test('the walkable rule the simulation is given keeps animals off forbidden ground', () => {
  const land = sites.find((site) => site.ground === 'land'), c = centre(REALMS.indexOf(land.biome));
  assert.equal(walkableAt(land, c[0] + 300, c[1] + 2, env), false, 'road');
  assert.equal(walkableAt(land, c[0] - 330, c[1] + 300, env), false, 'lava');
  assert.equal(walkableAt(land, c[0], c[1] - 380, env), false, 'lake');
  assert.equal(walkableAt(land, c[0], c[1] - 380, env, { swims: true }), true, 'a duck may');
  assert.equal(walkableAt(land, c[0], c[1] - 380, env, { submerged: true }), true, 'a fish may');
  assert.equal(walkableAt(land, c[0] + 320, c[1] + 300, env, { submerged: true }), false, 'a fish on land');
  assert.equal(walkableAt(land, c[0] + 100, c[1] + 440, env), false, 'cliff');
  assert.equal(walkableAt(land, c[0] + 60, c[1] + 60, env), false, 'inside the city');
  assert.equal(walkableAt(land, c[0] + 60, c[1] + 60, env, { flies: true }), false, 'not even on the wing');
  const town = sites.find((site) => site.ground === 'city');
  const t = centre(REALMS.indexOf(town.biome));
  assert.equal(walkableAt(town, t[0] + 60, t[1] + 15, env), true);
  assert.equal(walkableAt(town, t[0] + 2, t[1] + 2, env), false, 'a house');
  assert.equal(walkableAt(town, t[0] + 200, t[1] + 15, env), false, 'city animals stay in');
});

test('classify names the ground', () => {
  const c = centre(8), at = (dx, dz) => classify(c[0] + dx, c[1] + dz, env, {});
  assert.equal(at(60, 15).ground, 'city');
  assert.equal(at(150, 40).why, 'city wall');
  assert.equal(at(220, 60).ground, 'edge');
  assert.equal(at(400, 200).ground, 'land');
  assert.equal(at(400, 3).why, 'road');
  assert.equal(at(-330, 300).why, 'lava');
  assert.equal(at(0, -380).ground, 'deep');
  assert.equal(at(200, 460).why, 'rock face');
});

test('shifts change at dawn and dusk with a margin against flicker', () => {
  assert.equal(onShift('any', 3), true);
  assert.equal(onShift('day', 12), true); assert.equal(onShift('day', 23), false);
  assert.equal(onShift('night', 23), true); assert.equal(onShift('night', 12), false);
  assert.equal(onShift('day', 18.7), false); assert.equal(onShift('day', 18.7, true), true);
  assert.equal(onShift('night', 18.2), true, 'both shifts share the dusk');
  assert.equal(libraryWeather({ kind: 'storm', intensity: .8 }), 'rain');
  assert.equal(libraryWeather({ kind: 'clear', intensity: 0 }), 'sun');
  assert.equal(libraryWeather({ kind: 'ash', intensity: .7 }), 'cloud');
});

test('feet meet the ground: the surface adapter returns the terrain height and an upright frame', async () => {
  const { Vector3 } = await import('three');
  const field = createHeightField(env.heightAt, 2), c = centre(8), surface = makeTerrainSurface(field, c[0] + 400, c[1] + 200);
  const frame = { position: new Vector3(), up: new Vector3(), forward: new Vector3(), across: new Vector3() };
  for (const [x, z] of [[0, 0], [7.3, -4.1], [-20, 33]]) {
    surface.sample(x, z, 0, frame);
    assert.ok(Math.abs(frame.position.y - env.heightAt(c[0] + 400 + x, c[1] + 200 + z)) < .03, 'height off by more than 3 cm');
    assert.ok(Math.abs(frame.up.length() - 1) < 1e-6 && frame.up.y > .9);
    assert.ok(Math.abs(frame.up.dot(frame.forward)) < 1e-6 && Math.abs(frame.across.length() - 1) < 1e-6);
    assert.deepEqual(surface.point(x, z, 0, new Vector3()).toArray(), frame.position.toArray());
  }
  const water = makeWaterSurface(() => 0, c[0], c[1] - 380);
  assert.equal(water.sample(3, 4, 0, frame).position.y, 0);
  assert.equal(CELL, 96);
});
