// The streaming population manager. It decides which placed sites are alive around the player, runs one small
// animaJS wildlife world and one draw layer for each, keeps the model packs they need in memory, and holds all
// of it inside the tier's budget. It knows nothing of the game: terrain, camera, loading and the clock are
// handed in, so the same code runs under node:test with models parsed from disk.
import { Group, Vector3 } from 'three';
import { makeAnimalView } from 'animajs';
import { createWildlife } from 'animajs/wildlife';
import { makeWildlifeLayer } from 'animajs/wildlife-motion';
import { addHarness, disposeHarness } from 'animajs/harness';
import { COMMUNITIES } from './habitats.js';
import { createSiteIndex, onShift } from './placement.js';
import { fits, planSites, wakeRange } from './budget.js';
import { createPackStore } from './packs.js';
import { buildSite, libraryWeather, siteConditions, siteDemand } from './sites.js';
import { createHeightField, makeTerrainSurface, makeWaterSurface } from './terrain.js';
import { createMicroLife } from './micro.js';

const PLAN_EVERY = .3;        // seconds between looks at which sites should be alive
const MICRO_WAKE = 46;        // metres: butterflies and beetles are not worth a site farther off
const SCARE_FOR = 1.4;        // seconds a spell keeps frightening
const MAX_STALE = 3;          // frames a distant site may go without a fresh pose

/**
 * @param parent   Object3D the animals are added to
 * @param camera   the camera they are culled against
 * @param env      { heightAt, sampleTerrain, waterLevelAt, normalY, regionAt, cityRadius, blocked? } (see placement.js)
 * @param tier     a row of budget.js TIERS
 * @param load     (pack, 'far'|'pair') → Promise<Map<key, model>>
 * @param release  (library) → void
 * @param sizes    (pack) → { near, far } bytes
 * @param trees    optional (site) → [{ x, z }] real trunks near a site, for perches
 */
export function createWildlifeManager({ parent, camera, env, tier, load, release, sizes, trees = null, shadows = false, lattice = 2 }) {
  const root = new Group(); root.name = 'Wildlife (animaJS)'; parent.add(root);
  const field = createHeightField(env.heightAt, lattice);
  const index = createSiteIndex(env), store = createPackStore({ load, release, sizes, tier });
  const micro = tier.micro > 0 ? createMicroLife({ parent: root, models: store.models, field, env, tier }) : null;
  const base = makeAnimalView({ maxDistance: tier.maxDistance, nearSpans: tier.nearSpans, closeSpans: 0 });
  // Small animals are not drawn as far away as large ones: a sparrow at 150 m is a draw call nobody sees.
  const sized = Object.create(base);
  sized.visible = (position, radius = 0) => {
    const limit = Math.min(tier.maxDistance, 9 + radius * tier.reach * 2.2);
    return position.distanceToSquared(base.eye) <= limit * limit && base.visible(position, radius);
  };
  const distant = Object.create(sized); distant.nearSpans = 0;

  const alive = new Map(), barren = new Set(), found = [], order = [], scares = [], observers = [], wanted = [], nearWanted = [];
  const eye = new Vector3(), last = new Vector3(Infinity, 0, Infinity), noRay = () => {}, swept = new WeakSet();
  const stats = { tier: null, sites: 0, animals: 0, visible: 0, near: 0, far: 0, calls: 0, triangles: 0, culled: 0, sampled: 0, missing: 0, held: 0, insects: 0,
    packs: 0, nearPacks: 0, bytes: 0, loading: 0, woken: 0, slept: 0, stepMs: 0, communities: [], packNames: [], caps: tier };
  let time = 0, planIn = 0, sweepIn = 0, hour = 13, weather = 'sun', frame = 0, disposed = false, speed = 0, biome = '';

  const waterOver = (site) => makeWaterSurface((x, z) => Math.max(env.waterLevelAt(x, z), field.at(x, z)), site.x, site.z);

  /** Carters' horses wear their tack; the same horse in a paddock does not. */
  function harnessed(record, tack) {
    const cache = new Map();
    record.tack = cache;
    const view = new Map(); // the library insists on a real Map; only `get` is ever asked
    view.get = (key) => {
      const model = store.models.get(key);
      if (!model || !tack[key]) return model;
      let entry = cache.get(key);
      if (entry?.from !== model) {
        if (entry) record.spent.push(entry.model);
        try { entry = { from: model, model: addHarness(model, { set: tack[key] }) }; } catch { entry = { from: model, model }; }
        cache.set(key, entry);
      }
      return entry.model;
    };
    return view;
  }

  function wake(site) {
    const built = buildSite(site, tier, env, { hour, weather, trees });
    if (!built.animals) { barren.add(site.id); return null; }
    const world = createWildlife(built.options), community = COMMUNITIES[site.community];
    const record = { site, built, world, layer: null, idle: 0, pending: 0, stale: MAX_STALE, seen: -1, noNearUntil: 0, shown: true, spent: [], tack: null, distance: 0, stats: null };
    record.layer = makeWildlifeLayer({ parent: root, world, models: community.harness ? harnessed(record, community.harness) : store.models,
      ground: makeTerrainSurface(field, site.x, site.z), water: waterOver(site), batchFar: true, castShadow: shadows && tier.shadows });
    record.layer.root.name = `Wildlife ${site.community} ${site.id}`;
    alive.set(site.id, record); stats.woken++;
    return record;
  }
  function sleep(record) {
    record.layer.dispose();
    for (const model of record.spent) disposeHarness(model);
    if (record.tack) for (const entry of record.tack.values()) if (entry.model !== entry.from) disposeHarness(entry.model);
    alive.delete(record.site.id); stats.slept++;
  }

  function plan(focus, dt) {
    index.around(focus.x, focus.z, tier.maxDistance + 70, found);
    const candidates = [];
    for (const site of found) {
      if (barren.has(site.id)) continue;
      const live = alive.get(site.id), community = COMMUNITIES[site.community];
      const demand = live ? { animals: live.world.actors.length, packs: live.built.packs } : siteDemand(site, tier);
      candidates.push({ id: site.id, site, community: site.community, distance: Math.hypot(site.x - focus.x, site.z - focus.z), animals: demand.animals, packs: demand.packs,
        wake: community.micro ? Math.min(MICRO_WAKE, wakeRange(site.r, tier)) : wakeRange(site.r, tier), shift: onShift(site.hours, hour, !!live) });
    }
    for (const record of alive.values()) if (!found.includes(record.site)) candidates.push({ id: record.site.id, site: record.site, distance: Infinity, wake: 0, shift: false, animals: 0, packs: [] });
    const { keep, idle } = planSites(candidates, alive, tier, dt);
    for (const record of [...alive.values()]) {
      if (!keep.includes(record.site.id)) sleep(record); else record.idle = idle.get(record.site.id) ?? 0;
    }
    // One new site a pass: waking samples the terrain a few hundred times and must not stall a frame.
    wanted.length = 0;
    let woke = false;
    for (const id of keep) {
      let record = alive.get(id);
      const candidate = candidates.find((c) => c.id === id);
      for (const pack of candidate.packs) if (!wanted.includes(pack)) wanted.push(pack);
      if (!record && !woke) {
        woke = true;
        // Ambient animals must never cost the player a frame: a site that cannot be built is left out for good.
        try { record = wake(candidate.site); } catch (error) { barren.add(candidate.site.id); console.warn(`[wildlife] ${candidate.site.community} left out`, error); }
      }
      if (record) record.distance = candidate.distance;
    }
    order.length = 0;
    for (const record of alive.values()) order.push(record);
    order.sort((a, b) => a.distance - b.distance);
  }

  /**
   * Once a frame. `state`: { focus: {x, y, z} the player, hour, weather: {kind, intensity}, wind: Vector3, biome }.
   */
  function update(dt, state) {
    if (disposed) return stats;
    const started = performance.now();
    dt = Math.min(Math.max(dt, 0), .1); time += dt; frame++;
    const focus = state.focus, nextWeather = libraryWeather(state.weather);
    const moved = Math.hypot(focus.x - last.x, focus.z - last.z);
    if (dt > 0 && Number.isFinite(moved)) speed += (Math.min(moved / dt, 14) - speed) * Math.min(1, dt * 6);
    const conditions = Math.abs(state.hour - hour) > .08 || nextWeather !== weather;
    if (conditions) { hour = state.hour; weather = nextWeather; for (const record of alive.values()) record.world.setSite(siteConditions(record.site, hour, weather)); }
    biome = state.biome ?? env.regionAt(focus.x, focus.z).biome;
    planIn -= dt;
    if (planIn <= 0 || moved > 12) { plan(focus, PLAN_EVERY - planIn); planIn = PLAN_EVERY; }
    last.copy(focus);

    base.update(camera); eye.copy(base.eye);
    for (let i = scares.length - 1; i >= 0; i--) if (scares[i].until < time) scares.splice(i, 1);
    // A walking hero is heard at about twenty metres by a deer, a running one at thirty.
    const noise = 1.1 + Math.min(1, speed / 9) * 2.6;

    for (const key of ['visible', 'near', 'far', 'calls', 'triangles', 'culled', 'sampled', 'missing', 'animals', 'held']) stats[key] = 0;
    nearWanted.length = 0;
    const total = { calls: 0, triangles: 0 };
    let nearLeft = tier.near, seen = store.version;
    for (const record of order) {
      const { site, world, layer } = record;
      record.pending += dt;
      const estimate = record.stats?.sampled ?? 0;
      const fresh = stats.sampled + estimate <= tier.poses || record.stale >= MAX_STALE || record === order[0];
      if (fresh) {
        observers.length = 0;
        observers.push({ id: 'hero', x: focus.x - site.x, z: focus.z - site.z, radius: .5, noise });
        for (const scare of scares) observers.push({ id: scare.id, x: scare.x - site.x, z: scare.z - site.z, radius: scare.radius, noise: 3 });
        world.step(record.pending, { eye: { x: eye.x - site.x, y: Math.max(0, eye.y - site.height), z: eye.z - site.z }, players: observers });
        record.pending = 0; record.stale = 0;
        const detail = nearLeft > 0 && record.noNearUntil < time ? sized : distant;
        let report = layer.update(detail, world.elapsed);
        if (report.near > nearLeft) { record.noNearUntil = time + 2; report = layer.update(distant, world.elapsed); }
        nearLeft -= report.near;
        record.stats = { ...report }; record.seen = store.version;
        stats.sampled += report.sampled;
        if (report.near || (tier.nearPacks && record.distance < site.r + 18)) for (const pack of record.built.packs) if (!nearWanted.includes(pack)) nearWanted.push(pack);
      } else record.stale++;
      const report = record.stats;
      seen = Math.min(seen, record.seen);
      stats.animals += world.actors.length;
      // The governor: a layer that would take the frame over its draw calls or triangles is not drawn at all.
      record.shown = !!report && fits(total, report, tier);
      layer.root.visible = record.shown;
      if (!record.shown) { stats.held++; continue; }
      stats.visible += report.visible; stats.near += report.near; stats.far += report.far; stats.culled += report.culled; stats.missing += report.missing;
    }
    if (micro) {
      const room = { calls: tier.calls - total.calls, triangles: tier.triangles - total.triangles };
      const report = micro.update(time, focus, { hour, weather, wind: state.wind ?? ZERO, biome }, wanted, store.version);
      if (report.calls > room.calls || report.triangles > room.triangles) micro.hide();
      total.calls += micro.stats.calls; total.triangles += micro.stats.triangles; stats.insects = micro.stats.insects;
    }
    stats.calls = total.calls; stats.triangles = total.triangles;

    store.update(time, wanted, tier.nearPacks ? nearWanted : []);
    store.settle(seen);
    { root.traverse((object) => { if (object.isMesh && !swept.has(object)) { object.raycast = noRay; swept.add(object); } }); }
    stats.stepMs += (performance.now() - started - stats.stepMs) * .1;
    return stats;
  }

  /** Something loud happened at (x, z): everything within `radius` (and a little beyond, by its own nerve) takes fright. */
  function scare(x, z, radius = 8) {
    if (scares.length >= 6) scares.shift();
    scares.push({ id: `scare${frame}:${scares.length}`, x, z, radius, until: time + SCARE_FOR });
  }

  function report() {
    const packs = store.stats();
    stats.tier = tier; stats.sites = alive.size; stats.packs = packs.packs; stats.nearPacks = packs.near; stats.bytes = packs.bytes; stats.loading = packs.loading;
    stats.packNames = packs.names; stats.failed = packs.failed; stats.biome = biome;
    stats.communities = order.map((record) => `${record.site.community}@${Math.round(record.distance)}m:${record.world.actors.length}${record.shown ? '' : ' held'}`);
    return stats;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const record of [...alive.values()]) sleep(record);
    micro?.dispose(); store.dispose(); root.removeFromParent(); field.clear(); index.clear();
  }

  return { root, update, scare, stats: report, dispose, alive, store, field, index };
}

const ZERO = new Vector3();
