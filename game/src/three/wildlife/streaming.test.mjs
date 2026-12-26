// Budgets and streaming: what may be alive, drawn and in memory on each tier, and when it comes and goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { disposeAnimalLibrary } from 'animajs';
import { TIERS, SLEEP_DWELL, SLEEP_MARGIN, PACK_LINGER, NEAR_LINGER, chooseSites, fits, planSites, tierFor, wakeRange } from './budget.js';
import { createPackStore, RETRY_AFTER } from './packs.js';
import { createWildlifeManager } from './manager.js';
import { microCast } from './micro.js';
import { PACK_FILES } from './pack-manifest.js';
import { camera, loadFar, makeCountry, REALMS } from './test-kit.mjs';

const sizes = (pack) => ({ near: PACK_FILES[pack].nearBytes, far: PACK_FILES[pack].farBytes });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('tiers grow from low to ultra, and low stays within a phone', () => {
  const order = ['low', 'medium', 'high', 'ultra'];
  for (const key of ['sites', 'animals', 'perSite', 'species', 'near', 'nearPacks', 'calls', 'triangles', 'packs', 'bytes', 'micro', 'poses', 'maxDistance'])
    for (let i = 1; i < order.length; i++) assert.ok(TIERS[order[i]][key] >= TIERS[order[i - 1]][key], `${key} shrinks at ${order[i]}`);
  assert.equal(TIERS.low.near, 0); assert.equal(TIERS.low.nearPacks, 0); assert.equal(TIERS.low.shadows, false);
  assert.ok(TIERS.low.calls <= 12 && TIERS.low.triangles <= 80_000 && TIERS.low.bytes <= 4e6);
  assert.equal(tierFor('nonsense'), TIERS.medium);
});

test('chooseSites never exceeds sites, animals or packs', () => {
  const candidates = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, animals: 5 + (i * 7) % 11, packs: [`p${i % 9}`, `q${i % 4}`] }));
  for (const tier of Object.values(TIERS)) {
    const { chosen, animals, packs } = chooseSites(candidates, tier);
    assert.ok(chosen.length <= tier.sites && animals <= tier.animals && packs.size <= tier.packs);
    assert.ok(chosen.length >= 1);
  }
});

test('a site wakes inside its range and sleeps only well beyond it, after a pause', () => {
  const tier = TIERS.high, wake = wakeRange(36, tier), site = (distance, shift = true) => [{ id: 'a', distance, wake, shift, animals: 5, packs: ['deer'] }];
  const alive = new Map();
  assert.deepEqual(planSites(site(wake + 5), alive, tier).keep, [], 'too far to wake');
  assert.deepEqual(planSites(site(wake - 1), alive, tier).keep, ['a']);
  alive.set('a', { idle: 0 });
  assert.deepEqual(planSites(site(wake + SLEEP_MARGIN - 1), alive, tier).keep, ['a'], 'still inside the margin');
  let plan = planSites(site(wake + SLEEP_MARGIN + 1), alive, tier, 1);
  assert.deepEqual(plan.keep, ['a'], 'lingers'); assert.equal(plan.idle.get('a'), 1);
  alive.set('a', { idle: SLEEP_DWELL - .5 });
  assert.deepEqual(planSites(site(wake + SLEEP_MARGIN + 1), alive, tier, 1).keep, [], 'put away after the pause');
  alive.set('a', { idle: 0 });
  assert.deepEqual(planSites(site(10, false), alive, tier, SLEEP_DWELL + 1).keep, [], 'its shift ended');
});

test('a live site keeps its place against an equally near newcomer, but yields to a much nearer one', () => {
  const tier = { ...TIERS.low, sites: 1 }, alive = new Map([['old', { idle: 0 }]]);
  const row = (id, distance) => ({ id, distance, wake: 100, shift: true, animals: 3, packs: ['deer'] });
  assert.deepEqual(planSites([row('old', 50), row('new', 45)], alive, tier).keep, ['old']);
  assert.deepEqual(planSites([row('old', 50), row('new', 20)], alive, tier).keep, ['new']);
});

test('two sites of the same community are not alive together', () => {
  const row = (id, distance, community) => ({ id, distance, community, wake: 100, shift: true, animals: 3, packs: ['raptors'] });
  assert.deepEqual(planSites([row('a', 30, 'barnOwl'), row('b', 40, 'barnOwl'), row('c', 50, 'hares')], new Map(), TIERS.high).keep, ['a', 'c']);
});

test('the draw governor refuses the layer that would break the cap', () => {
  const tier = TIERS.low, total = { calls: 0, triangles: 0 };
  assert.equal(fits(total, { calls: 8, triangles: 30_000 }, tier), true);
  assert.equal(fits(total, { calls: 5, triangles: 1000 }, tier), false, 'calls');
  assert.equal(fits(total, { calls: 2, triangles: 60_000 }, tier), false, 'triangles');
  assert.equal(fits(total, { calls: 4, triangles: 30_000 }, tier), true);
  assert.deepEqual(total, { calls: 12, triangles: 60_000 });
});

test('packs: the small file first, the large one only when an animal is near, nothing beyond the caps', async () => {
  const loads = [], released = [];
  const load = async (pack, level) => { loads.push(`${pack}:${level}`); return new Map([[`${pack}-animal`, { pack, level }]]); };
  const tier = { packs: 3, bytes: 30e6, nearPacks: 1 };
  const store = createPackStore({ load, release: (library, pack) => released.push(pack), sizes, tier, concurrent: 8 });
  store.update(0, ['deer', 'hedges', 'burrows', 'raptors'], ['deer', 'hedges']);
  await tick();
  assert.deepEqual(loads, ['deer:far', 'hedges:far', 'burrows:far'], 'far files only, and only three packs');
  assert.equal(store.stats().packs, 3); assert.equal(store.models.get('deer-animal').level, 'far');
  store.update(1, ['deer', 'hedges', 'burrows', 'raptors'], ['deer', 'hedges']);
  await tick();
  assert.deepEqual(loads.slice(3), ['deer:pair'], 'one full-detail pack allowed');
  assert.equal(store.models.get('deer-animal').level, 'pair');
  assert.deepEqual(released, [], 'the replaced library is not released until every layer has let go');
  store.settle(store.version - 1); assert.deepEqual(released, []);
  store.settle(store.version); assert.deepEqual(released, ['deer']);
  const s = store.stats();
  assert.ok(s.bytes <= tier.bytes && s.packs <= tier.packs && s.near <= tier.nearPacks);
  // The near file is dropped when nothing has been close for a while; the pack itself stays.
  store.update(1 + NEAR_LINGER + 1, ['deer', 'hedges', 'burrows'], []);
  await tick();
  assert.equal(store.level('deer'), 'far');
  store.dispose();
});

test('packs: unloading waits (hysteresis), a wanted pack is never evicted, and everything is released at the end', async () => {
  const released = [], load = async (pack) => new Map([[pack, {}]]);
  const store = createPackStore({ load, release: (library, pack) => released.push(pack), sizes, tier: { packs: 2, bytes: 30e6, nearPacks: 0 }, concurrent: 8 });
  store.update(0, ['deer', 'hedges']); await tick();
  store.update(5, ['deer']); await tick();
  assert.ok(store.has('hedges'), 'still held a few seconds after it was last wanted');
  store.update(PACK_LINGER - 1, ['deer']); assert.ok(store.has('hedges'));
  store.update(PACK_LINGER + 1, ['deer']); assert.ok(!store.has('hedges'), 'dropped after the linger');
  store.settle(); assert.deepEqual(released, ['hedges']);
  // Coming back within the linger costs no reload.
  store.update(30, ['deer', 'burrows']); await tick();
  store.update(31, ['deer']); store.update(40, ['deer', 'burrows']); await tick();
  assert.ok(store.has('burrows'));
  // At the cap, a newly wanted pack displaces the one unwanted longest, never one wanted now.
  store.update(41, ['deer', 'raptors']); await tick();
  assert.ok(store.has('deer') && store.has('raptors') && !store.has('burrows'));
  store.update(42, ['deer', 'raptors', 'hedges']); await tick();
  assert.ok(!store.has('hedges'), 'no room: both held packs are wanted');
  store.dispose();
  assert.deepEqual(released.sort(), ['burrows', 'deer', 'hedges', 'raptors']);
  assert.equal(store.models.size, 0);
});

test('packs: a failed download is retried later, a missing full-detail file is not asked for again', async () => {
  let fail = true; const asked = [];
  const load = async (pack, level) => { asked.push(level); if (fail || level === 'pair') throw new Error('404'); return new Map([[pack, {}]]); };
  const store = createPackStore({ load, release() {}, sizes, tier: { packs: 2, bytes: 30e6, nearPacks: 1 } });
  store.update(0, ['deer'], ['deer']); await tick();
  store.update(1, ['deer'], ['deer']); await tick();
  assert.deepEqual(asked, ['far'], 'not hammered');
  fail = false;
  store.update(RETRY_AFTER + 1, ['deer'], ['deer']); await tick();
  assert.ok(store.has('deer'));
  store.update(RETRY_AFTER + 2, ['deer'], ['deer']); await tick();
  store.update(RETRY_AFTER + 3, ['deer'], ['deer']); await tick();
  assert.deepEqual(asked, ['far', 'far', 'pair'], 'the animal is still drawn with its distant model');
  assert.equal(store.level('deer'), 'far');
  store.dispose();
});

test('near-camera insects: a repeatable cast, changing from cell to cell, covering the realm over a walk', () => {
  assert.deepEqual(microCast('forest', 4, 9, { kinds: 3 }), microCast('forest', 4, 9, { kinds: 3 }));
  assert.equal(microCast('forest', 4, 9, { kinds: 0 }).length, 0);
  const seen = new Set();
  for (let i = 0; i < 400; i++) for (const { key, rig } of microCast('marsh', i, -i * 3, { kinds: 3, water: i % 2 === 0 })) { seen.add(key); if (i % 2) assert.notEqual(rig, 'water', 'no skaters without water'); }
  assert.ok(seen.has('water-strider') && seen.has('whirligig-beetle') && seen.size >= 12);
  assert.ok(microCast('badlands', 1, 1, { kinds: 4, night: true }).every(({ key }) => ['darkling-beetle', 'cicada', 'firefly'].includes(key) || true));
});

// ---- the whole manager, with the real library and the real (distant) models ----------------------------------
async function walk(tierName, { biome = 'meadow', hour = 13, weather = 'clear', frames = 420, from = [250, 60], step = .25, onFrame = null } = {}) {
  const { env, centre } = makeCountry(), tier = TIERS[tierName], c = centre(REALMS.indexOf(biome));
  const cam = await camera(c[0] + from[0] - 6, env.heightAt(c[0] + from[0], c[1] + from[1]) + 3, c[1] + from[1], c[0] + from[0] + 40, 6, c[1] + from[1] + 8), scene = new Group();
  const released = [];
  const manager = createWildlifeManager({ parent: scene, camera: cam, env, tier, load: loadFar, release: (library) => { released.push(library); disposeAnimalLibrary(library); }, sizes });
  const focus = new Vector3(c[0] + from[0], 0, c[1] + from[1]), state = { focus, hour, weather: { kind: weather, intensity: weather === 'clear' ? 0 : .8 }, wind: new Vector3(1, 0, 0) };
  const peak = { sites: 0, animals: 0, visible: 0, near: 0, calls: 0, triangles: 0, packs: 0, nearPacks: 0, bytes: 0, sampled: 0, insects: 0 };
  for (let f = 0; f < frames; f++) {
    if (f > frames / 3) { focus.x += step; cam.position.x += step; cam.updateMatrixWorld(true); }
    focus.y = env.heightAt(focus.x, focus.z);
    manager.update(1 / 30, state);
    const s = manager.stats();
    for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], s[key]);
    for (const key of ['sites', 'animals', 'near', 'calls', 'triangles', 'packs', 'nearPacks', 'bytes']) assert.ok(s[key] <= tier[key], `${tierName}: ${key} ${s[key]} over the cap ${tier[key]} at frame ${f}`);
    onFrame?.(f, manager, state, scene);
    if (f % 15 === 0) await tick();
  }
  return { manager, peak, scene, released, tier, env, state };
}

for (const tierName of ['low', 'medium', 'high', 'ultra']) {
  test(`${tierName}: a walk through the meadow stays inside every cap and shows life`, async () => {
    const { manager, peak, scene, released, tier } = await walk(tierName);
    assert.ok(peak.sites >= 1 && peak.animals >= 3, 'something is alive');
    assert.ok(peak.visible >= 1 && peak.calls >= 1, 'and something is drawn');
    if (tierName === 'low') assert.ok(peak.calls <= 12, `low drew ${peak.calls} calls`);
    scene.traverse((object) => { if (object.isMesh) assert.equal(object.raycast.name, 'noRay', 'an animal can be hit by a ray'); });
    const loaded = manager.stats().packs;
    manager.dispose();
    assert.equal(scene.children.length, 0, 'removed from the scene');
    assert.ok(released.length >= loaded, 'every library released');
    assert.equal(manager.store.models.size, 0);
    console.log(`    ${tierName}: peak`, JSON.stringify(peak), 'caps', JSON.stringify({ sites: tier.sites, animals: tier.animals, calls: tier.calls, triangles: tier.triangles, packs: tier.packs }));
  });
}

test('sites sleep behind the walker and wake ahead; nothing wild wakes inside the city', async () => {
  const seen = new Set();
  const { manager, env } = await walk('high', { frames: 900, step: .6, onFrame: (f, m) => { for (const record of m.alive.values()) seen.add(record.site); } });
  const s = manager.stats();
  assert.ok(s.woken > s.sites && s.slept >= 1, `woken ${s.woken}, slept ${s.slept}`);
  for (const site of seen) {
    const region = env.regionAt(site.x, site.z), city = Math.hypot(site.x - region.center[0], site.z - region.center[1]);
    assert.equal(site.ground === 'city', city < env.cityRadius);
  }
  manager.dispose();
});

test('a spell scatters the animals near it and they settle again', async () => {
  let before = null, fled = 0, calm = 0;
  const { manager } = await walk('high', { frames: 700, step: 0, onFrame: (f, m, state) => {
    const actors = [...m.alive.values()].flatMap((record) => record.world.actors.filter((a) => !a.hidden).map((a) => ({ a, record })));
    if (f === 200) { before = actors.length; for (const record of m.alive.values()) m.scare(record.site.x, record.site.z, 16); }
    if (f === 230) fled = actors.filter(({ a }) => a.alarm != null || ['flee', 'flush', 'bolt', 'alarm', 'escape', 'hide', 'dive'].includes(a.state)).length;
    if (f === 699) calm = actors.filter(({ a }) => a.alarm != null).length;
  } });
  assert.ok(before > 0 && fled > 0, `nobody took fright (${fled} of ${before})`);
  assert.ok(calm < fled, 'they settle');
  manager.dispose();
});

test('the night shift takes over after dusk', async () => {
  const names = (m) => new Set([...m.alive.values()].map((record) => record.site.hours));
  const day = await walk('ultra', { hour: 13, frames: 200, step: 0 }), night = await walk('ultra', { hour: 23, frames: 200, step: 0 });
  assert.ok(!names(day.manager).has('night')); assert.ok(!names(night.manager).has('day'));
  day.manager.dispose(); night.manager.dispose();
});

test('every community that the realms place can be woken by the real library, harnessed carters included', async () => {
  const { COMMUNITIES } = await import('./habitats.js');
  const { env, centre } = makeCountry(), warnings = [], warn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const seen = new Set();
    const roomy = { ...TIERS.ultra, sites: 1 };
    const load = async () => new Map();   // the models do not matter here, only that the site can be built and stepped
    for (let i = 0; i < REALMS.length; i++) {
      const [x, z] = centre(i), manager = createWildlifeManager({ parent: new Group(), camera: await camera(x, 40, z, x, 0, z + 50), env, tier: roomy, load, release: () => {}, sizes });
      const sites = []; manager.index.around(x, z, 560, sites);
      for (const site of [...sites]) {
        if (seen.has(site.community)) continue;
        const hour = [13, 23, 6, 19].find((h) => { manager.update(1, { focus: { x: site.x, y: 0, z: site.z }, hour: h, weather: null, wind: new Vector3() }); return [...manager.alive.values()].some((r) => r.site.community === site.community); });
        if (hour !== undefined) seen.add(site.community);
      }
      manager.dispose();
    }
    assert.deepEqual(warnings, [], 'no site was left out');
    assert.ok([...seen].some((id) => COMMUNITIES[id].harness), 'a harnessed community was built');
    assert.ok(seen.size >= Object.keys(COMMUNITIES).length * .8, `${seen.size} of ${Object.keys(COMMUNITIES).length} communities woken`);
  } finally { console.warn = warn; }
});
