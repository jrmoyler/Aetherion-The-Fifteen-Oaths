// node --test src/three/wildlife/   (from game/)
// The habitat tables against the animaJS catalogue: nothing unplaced, nothing misplaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { animalSpecies, animalPacks, animalPackFiles, regionalAnimalKeys } from 'animajs';
import { animalActivity, habitatRules } from 'animajs/ecology';
import { COMMUNITIES, GROUNDS, MICRO, REALM_HABITATS, castFor, communitySpecies, microRig, parseCast, placedSpecies, realmCommunities, realmMicro } from './habitats.js';
import { MONTH, SUNRISE, SUNSET, footing } from './sites.js';
import { PACK_FILES, ANIMAJS } from './pack-manifest.js';
import { TIERS } from './budget.js';
import { REALMS } from './test-kit.mjs';

const simulated = new Set(regionalAnimalKeys);
const HOURS = [[13, 'sun'], [13, 'rain'], [6.5, 'sun'], [19.2, 'sun'], [23, 'sun'], [2, 'sun']];
const active = (key, biome, hour, weather, nearWater = true) => animalActivity(key, { biome, month: MONTH, hour, sunrise: SUNRISE, sunset: SUNSET, weather, nearWater, flowers: true }).active;

test('the catalogue is the one the tables were written for', () => {
  assert.equal(Object.keys(animalSpecies).length, 318);
  assert.equal(Object.keys(animalPacks).length, 53);
});

test('every species of the catalogue is placed in at least one realm', () => {
  const placed = placedSpecies();
  const unplaced = Object.keys(animalSpecies).filter((key) => !placed.has(key));
  assert.deepEqual(unplaced, [], `unplaced species: ${unplaced.join(', ')}`);
});

test('every pack of the catalogue is used', () => {
  const used = new Set([...placedSpecies().keys()].map((key) => animalSpecies[key].pack));
  assert.deepEqual(Object.keys(animalPacks).filter((pack) => !used.has(pack)), []);
});

test('all fifteen realms have a table, with life on open land, at the city edge and inside the walls', () => {
  assert.deepEqual(Object.keys(REALM_HABITATS).sort(), [...REALMS].sort());
  for (const [biome, realm] of Object.entries(REALM_HABITATS)) {
    for (const ground of ['land', 'edge', 'city']) assert.ok(realm[ground].length, `${biome} has nothing on ${ground}`);
    assert.ok(MICRO[realm.micro], `${biome} names an unknown insect set`);
    assert.ok(realm.density > 0 && realm.density <= 1);
    for (const ground of GROUNDS) for (const id of realm[ground]) assert.ok(COMMUNITIES[id], `${biome}.${ground} lists unknown community ${id}`);
  }
});

test('a community stands on the ground it was written for', () => {
  for (const [biome, realm] of Object.entries(REALM_HABITATS)) for (const ground of GROUNDS) for (const id of realm[ground]) {
    const where = COMMUNITIES[id].where;   // frogs and dragonflies of the bank also live on wet land
    assert.ok(where === ground || (where === 'shore' && ground === 'land'), `${id} (${where}) is listed on ${ground} in ${biome}`);
  }
  const used = new Set(Object.keys(REALM_HABITATS).flatMap(realmCommunities));
  assert.deepEqual(Object.keys(COMMUNITIES).filter((id) => !used.has(id)), [], 'communities no realm uses');
});

test('every cast member exists, is simulated, and is at home in its habitat at some hour of the day', () => {
  for (const [id, community] of Object.entries(COMMUNITIES)) {
    assert.ok(habitatSet.has(community.lib), `${id}: unknown habitat ${community.lib}`);
    const seen = new Set();
    for (const entry of community.cast) {
      const { key, count, leader } = parseCast(entry);
      assert.ok(animalSpecies[key], `${id}: ${key} is not in the catalogue`);
      assert.ok(simulated.has(key), `${id}: ${key} has no simulation profile (belongs in MICRO)`);
      assert.ok(count >= 1 && count <= 12, `${id}: ${key} count`);
      assert.ok(!seen.has(key), `${id}: ${key} listed twice`); seen.add(key);
      if (leader) assert.ok(seen.has(leader), `${id}: ${key} follows ${leader}, who must come first`);
      const hours = HOURS.filter(([hour, weather]) => active(key, community.lib, hour, weather));
      assert.ok(hours.length, `${id}: ${key} is never active in ${community.lib} (lives in ${habitatRules[key].biomes.join('/')})`);
      if (community.hours === 'day') assert.ok(hours.some(([hour]) => hour > 6 && hour < 18), `${id}: ${key} is not about by day`);
      if (community.hours === 'night') assert.ok(hours.some(([hour]) => hour > 18 || hour < 6), `${id}: ${key} is not about by night`);
    }
  }
});
const habitatSet = new Set(['meadow', 'garden', 'hedgerow', 'farmland', 'woodland', 'pond', 'river', 'town', 'alpine']);

test('farm animals stay on farms and town animals in town', () => {
  for (const [id, community] of Object.entries(COMMUNITIES)) for (const key of communitySpecies(id)) {
    const biomes = habitatRules[key].biomes;
    if (biomes.length === 1 && biomes[0] === 'farmland') assert.equal(community.where, 'edge', `${key} (${id}) is a farm animal away from the farms`);
    if (community.where === 'city') assert.ok(biomes.includes('town'), `${key} (${id}) does not live in towns`);
  }
});

test('fish are only cast in deep water, swimmers only where there is water', () => {
  for (const [id, community] of Object.entries(COMMUNITIES)) for (const key of communitySpecies(id)) {
    const { swims, submerged } = footing(key);
    if (submerged) assert.ok(['deep', 'shore'].includes(community.where), `${key} (${id}) is a fish on ${community.where}`);
    if (community.where === 'water' || community.where === 'deep') assert.ok(swims || submerged, `${key} (${id}) cannot swim`);
  }
});

test('the near-camera insects are exactly the species the simulation does not know', () => {
  const micro = new Set(Object.values(MICRO).flatMap((set) => Object.values(set).flat()));
  const expected = Object.keys(animalSpecies).filter((key) => !simulated.has(key));
  assert.deepEqual([...micro].sort(), expected.sort());
  for (const biome of REALMS) for (const key of realmMicro(biome)) assert.ok(['ground', 'perch', 'flower', 'water'].includes(microRig(biome, key)));
});

test('harnesses are only put on animals that can wear them', async () => {
  const { harnessKeys, harnessSets } = await import('animajs/harness');
  for (const [id, community] of Object.entries(COMMUNITIES)) for (const [key, set] of Object.entries(community.harness ?? {})) {
    assert.ok(harnessKeys.includes(key) && communitySpecies(id).includes(key), `${id}: ${key}`);
    assert.ok(harnessSets[set], `${id}: unknown tack ${set}`);
  }
});

test('a cast thins with the tier but always keeps its first kind', () => {
  for (const id of Object.keys(COMMUNITIES)) {
    let previous = 0;
    for (const tier of Object.values(TIERS)) {
      const cast = castFor(id, { maxSpecies: tier.species, density: tier.density, maxAnimals: tier.perSite });
      const animals = cast.reduce((sum, member) => sum + member.count, 0);
      assert.ok(cast.length >= 1 && cast.length <= tier.species, id);
      assert.ok(animals >= 1 && animals <= tier.perSite, `${id}: ${animals} animals`);
      assert.equal(cast[0].key, parseCast(COMMUNITIES[id].cast[0]).key);
      assert.ok(animals >= previous, `${id} has fewer animals on a higher tier`);
      previous = animals;
    }
  }
});

test('the pack manifest matches the installed package', () => {
  const assets = new URL('../../../node_modules/animajs/assets/', import.meta.url);
  assert.deepEqual(Object.keys(PACK_FILES).sort(), Object.keys(animalPacks).sort());
  for (const [pack, row] of Object.entries(PACK_FILES)) {
    const files = animalPackFiles(pack);
    assert.equal(row.near, files.near); assert.equal(row.far, files.far);
    assert.equal(fs.statSync(new URL(row.near, assets)).size, row.nearBytes, `${pack}: run node scripts/sync-animals.mjs --manifest`);
    assert.equal(fs.statSync(new URL(row.far, assets)).size, row.farBytes);
  }
  assert.match(ANIMAJS.commit, /^[0-9a-f]{40}$/);
});
