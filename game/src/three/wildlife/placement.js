// Where the animals are. The world is cut into cells; each cell offers a few spots, and what stands on a spot
// follows from its position alone (a hash, never Math.random), so every visit and every player sees the same
// herd in the same clearing. Nothing here imports Three.js or the game: the terrain is handed in.
import { COMMUNITIES, REALM_HABITATS } from './habitats.js';

export const CELL = 96;          // metres
export const ATTEMPTS = 4;       // spots tried per cell
export const SEPARATION = 30;    // least distance between two sites of one cell
export const CITY_INSET = 12;    // the city set stays this far inside the wall
export const CITY_MARGIN = 20;   // wild animals stay this far outside it
export const EDGE_DEPTH = 150;   // farms and paddocks reach this far beyond the wall
export const ROAD_CLEAR = 7;     // nothing stands or walks within this distance of a road centreline
export const LAVA_LIMIT = .05;
export const SLOPE_LIMIT = .72;  // normal.y below this is rock face: nobody
export const SLOPE_GENTLE = .86; // below this only the sure-footed
export const WADE = .25;         // land animals may stand in water this deep
export const SWIM = .45;         // swimmers need at least this much
export const FISH = 1.4;         // fish need this much over their heads

/** Repeatable value in [0, 1) for a lattice point and a salt. */
export function hash(ix, iz, salt = 0) {
  let h = (Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul((salt | 0) + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Seeded generator for a site's own choices (headings, spacing). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SCRATCH = {};

/**
 * What kind of ground a point is, for wildlife.
 * `env`: { sampleTerrain(x,z,out) → {h, lava, road}, waterLevelAt(x,z), normalY(x,z), regionAt(x,z) → {biome, center},
 *          cityRadius, blocked?(x,z) }.
 * Returns { ground: 'land'|'shore'|'water'|'deep'|'edge'|'city'|null, why, biome, height, level, depth, steep, road, city }.
 */
export function classify(x, z, env, out = {}) {
  const s = env.sampleTerrain(x, z, SCRATCH), level = env.waterLevelAt(x, z), realm = env.regionAt(x, z);
  const city = Math.hypot(x - realm.center[0], z - realm.center[1]), depth = level - s.h;
  out.biome = realm.biome; out.height = s.h; out.level = level; out.depth = depth; out.road = s.road; out.city = city; out.steep = false; out.why = '';
  const no = (why) => { out.ground = null; out.why = why; return out; };
  if (s.lava > LAVA_LIMIT) return no('lava');
  if (city < env.cityRadius - CITY_INSET) {
    if (depth > WADE) return no('water in the city');
    if (env.blocked?.(x, z)) return no('building');
    out.ground = 'city'; return out;
  }
  if (city < env.cityRadius + CITY_MARGIN) return no('city wall');
  if (depth > FISH) { out.ground = 'deep'; return out; }
  if (depth > SWIM) { out.ground = 'water'; return out; }
  if (depth > -.1) return no('waterline');
  if (s.road < ROAD_CLEAR) return no('road');
  const ny = env.normalY(x, z);
  if (ny < SLOPE_LIMIT) return no('rock face');
  out.steep = ny < SLOPE_GENTLE;
  if (depth > -2.4 && nearWater(x, z, env)) { out.ground = 'shore'; return out; }
  out.ground = city < env.cityRadius + EDGE_DEPTH ? 'edge' : 'land';
  return out;
}

function nearWater(x, z, env) {
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, px = x + 14 * Math.cos(a), pz = z + 14 * Math.sin(a);
    if (env.waterLevelAt(px, pz) - env.sampleTerrain(px, pz, SCRATCH).h > SWIM) return true;
  }
  return false;
}

/** May an animal of this site stand at (x, z)? `swims`: lives on the water; `submerged`: under it; `flies`: no footing needed. */
export function walkableAt(site, x, z, env, { swims = false, submerged = false, flies = false } = {}) {
  const s = env.sampleTerrain(x, z, SCRATCH), depth = env.waterLevelAt(x, z) - s.h;
  if (s.lava > LAVA_LIMIT) return false;
  const realm = env.regionAt(x, z), city = Math.hypot(x - realm.center[0], z - realm.center[1]);
  if (site.ground === 'city') { if (city > env.cityRadius - 4) return false; }
  else if (city < env.cityRadius + CITY_MARGIN - 8) return false;
  if (flies) return true;
  if (submerged) return depth > FISH * .7;
  if (swims) return depth > SWIM * .6 || (depth > -1.2 && s.road >= ROAD_CLEAR);   // dabblers come ashore, not on to the road
  if (depth > WADE) return false;
  if (site.ground === 'city') return !env.blocked?.(x, z);
  if (s.road < ROAD_CLEAR) return false;
  return env.normalY(x, z) >= SLOPE_LIMIT;
}

/** The sites a cell offers. Same input, same answer. */
export function cellSites(ix, iz, env) {
  const sites = [], info = {};
  for (let i = 0; i < ATTEMPTS; i++) {
    const x = (ix + .08 + .84 * hash(ix, iz, i * 7 + 1)) * CELL, z = (iz + .08 + .84 * hash(ix, iz, i * 7 + 2)) * CELL;
    classify(x, z, env, info);
    if (!info.ground) continue;
    const realm = REALM_HABITATS[info.biome];
    if (!realm) continue;
    const settled = info.ground === 'city' || info.ground === 'edge';
    if (hash(ix, iz, i * 7 + 3) >= (settled ? Math.max(.75, realm.density) : realm.density)) continue;
    let list = realm[info.ground];
    if (!list.length && info.ground === 'edge') list = realm.land;
    if (!list.length && info.ground === 'shore') list = realm.land;
    if (!list.length) continue;
    // Walk the list from a hashed start until a community fits this spot (sure-footed on a slope, carters by a road).
    const start = Math.floor(hash(ix, iz, i * 7 + 4) * list.length);
    let id = null;
    for (let k = 0; k < list.length && !id; k++) {
      const candidate = list[(start + k) % list.length], c = COMMUNITIES[candidate];
      if (info.steep && !c.steep) continue;
      if (c.road && info.road > 45) continue;
      id = candidate;
    }
    if (!id) continue;
    if (sites.some((other) => Math.hypot(other.x - x, other.z - z) < SEPARATION)) continue;
    const c = COMMUNITIES[id];
    sites.push(Object.freeze({
      id: `${ix}:${iz}:${i}`, x, z, community: id, biome: info.biome, ground: info.ground, r: c.r, hours: c.hours,
      height: info.height, level: info.level, seed: Math.floor(hash(ix, iz, i * 7 + 5) * 0x7fffffff),
    }));
  }
  return sites;
}

/** Cached lookup of every site within `radius` of a point. */
export function createSiteIndex(env, { limit = 600 } = {}) {
  const cells = new Map();
  function cell(ix, iz) {
    const key = ix * 100003 + iz;
    let sites = cells.get(key);
    if (!sites) { if (cells.size >= limit) cells.clear(); sites = cellSites(ix, iz, env); cells.set(key, sites); }
    return sites;
  }
  return {
    cell,
    around(x, z, radius, out = []) {
      out.length = 0;
      const x0 = Math.floor((x - radius) / CELL), x1 = Math.floor((x + radius) / CELL), z0 = Math.floor((z - radius) / CELL), z1 = Math.floor((z + radius) / CELL);
      for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) for (const site of cell(ix, iz)) if (Math.hypot(site.x - x, site.z - z) <= radius) out.push(site);
      return out;
    },
    clear() { cells.clear(); },
  };
}

/** Is a site's community about at this hour? Dusk and dawn belong to both shifts. */
export function onShift(hours, hour, wasOn = false) {
  if (hours === 'any') return true;
  const pad = wasOn ? .35 : 0;   // hysteresis: a shift that has started is not sent home by a minute's jitter
  return hours === 'day' ? hour > 5.4 - pad && hour < 18.6 + pad : hour > 17.7 - pad || hour < 6.4 + pad;
}
