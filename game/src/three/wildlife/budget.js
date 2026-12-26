// What wildlife may cost on each quality tier. Every number here is a hard cap enforced by index.js and checked
// by the tests; `stats()` reports the live values beside them.
//
//  sites       communities alive at once (each is one small simulation and one draw layer)
//  animals     simulated animals in all of them together
//  perSite     animals in one community, species  kinds of animal in one community
//  density     multiplier on the cast counts of habitats.js
//  near        animals drawn at full detail (30-45 thousand triangles each); the rest use the distant models
//  nearPacks   packs whose full-detail file may be in memory, nearSpans  full detail inside this many body spans
//  calls       draw calls of all wildlife in the main pass, triangles  triangles submitted
//  packs       model packs in memory, bytes  their GLB size
//  micro       near-camera insects, microKinds  kinds of them
//  poses       fresh pose evaluations in one frame before distant sites drop to every other frame
//  range       multiplier on how far away a community wakes, maxDistance  nothing is drawn beyond it,
//  reach       draw distance in body radii (a deer is seen much farther than a sparrow)
//  shadows     animals cast shadows
export const TIERS = Object.freeze({
  low: Object.freeze({ sites: 3, animals: 26, perSite: 9, species: 3, density: .5, near: 0, nearPacks: 0, nearSpans: 0, calls: 12, triangles: 70_000, packs: 6, bytes: 3.5e6, micro: 2, microKinds: 1, poses: 14, range: .85, maxDistance: 130, reach: 42, shadows: false }),
  medium: Object.freeze({ sites: 5, animals: 60, perSite: 14, species: 5, density: .75, near: 2, nearPacks: 1, nearSpans: 5, calls: 34, triangles: 260_000, packs: 10, bytes: 22e6, micro: 5, microKinds: 2, poses: 30, range: .95, maxDistance: 150, reach: 55, shadows: false }),
  high: Object.freeze({ sites: 8, animals: 110, perSite: 20, species: 7, density: 1, near: 5, nearPacks: 2, nearSpans: 7, calls: 64, triangles: 560_000, packs: 14, bytes: 42e6, micro: 9, microKinds: 3, poses: 60, range: 1, maxDistance: 200, reach: 65, shadows: true }),
  ultra: Object.freeze({ sites: 11, animals: 160, perSite: 26, species: 9, density: 1.2, near: 8, nearPacks: 3, nearSpans: 9, calls: 100, triangles: 1_000_000, packs: 18, bytes: 70e6, micro: 14, microKinds: 4, poses: 100, range: 1.15, maxDistance: 240, reach: 80, shadows: true }),
});

export const tierFor = (name) => TIERS[name] ?? TIERS.medium;

/** How far from the player a site of roaming radius `r` wakes, and how much farther it must fall behind to sleep. */
export const wakeRange = (r, tier) => Math.min(tier.maxDistance, Math.max(70, r * 3.6) * tier.range);
export const SLEEP_MARGIN = 28;   // metres beyond the wake range
export const SLEEP_DWELL = 4;     // seconds a site must stay unwanted before it is put away
export const PACK_LINGER = 20;    // seconds an unused pack stays in memory
export const NEAR_LINGER = 30;    // seconds an unused full-detail file stays in memory

/**
 * Choose which candidate sites are alive. `candidates` are nearest first, each { id, animals, packs: string[] };
 * sites already alive are kept ahead of new ones at the same rank so that two herds at the same distance do not
 * trade places. Returns the chosen ids in order.
 */
export function chooseSites(candidates, tier) {
  const chosen = [], packs = new Set();
  let animals = 0;
  for (const c of candidates) {
    if (chosen.length >= tier.sites) break;
    if (animals + c.animals > tier.animals) continue;
    let extra = 0;
    for (const pack of c.packs) if (!packs.has(pack)) extra++;
    if (packs.size + extra > tier.packs) continue;
    for (const pack of c.packs) packs.add(pack);
    animals += c.animals;
    chosen.push(c.id);
  }
  return { chosen, animals, packs };
}

/**
 * Draw governor. Layers are visited nearest first; a layer that would push the frame over the tier's draw calls
 * or triangles is not drawn. Returns true when the layer fits (and adds it to `total`).
 */
export function fits(total, stats, tier) {
  if (total.calls + stats.calls > tier.calls || total.triangles + stats.triangles > tier.triangles) return false;
  total.calls += stats.calls; total.triangles += stats.triangles;
  return true;
}

export const RANK_BONUS = 12;     // metres by which a live site outranks a new one at the same distance

/**
 * Which sites should be alive now. `candidates`: [{ id, distance, wake, shift, animals, packs }] for every site in
 * reach; `alive`: Map<id, { idle }> of the sites that are (idle = seconds since last wanted). A site wakes inside
 * its wake range and is only put away once it is SLEEP_MARGIN farther off (or its shift has ended) for
 * SLEEP_DWELL seconds, unless a nearer site needs its place. Returns { keep: id[], idle: Map<id, seconds> }.
 */
export function planSites(candidates, alive, tier, dt = 0) {
  const wanted = [], lingering = [], idle = new Map();
  for (const c of candidates) {
    const live = alive.get(c.id);
    const inReach = c.shift && c.distance < c.wake + (live ? SLEEP_MARGIN : 0);
    if (inReach) wanted.push({ ...c, rank: c.distance - (live ? RANK_BONUS : 0) });
    else if (live) {
      const waited = (live.idle ?? 0) + dt;
      if (waited < SLEEP_DWELL) { idle.set(c.id, waited); lingering.push({ ...c, rank: c.distance }); }
    }
  }
  const byRank = (a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1);
  wanted.sort(byRank); lingering.sort(byRank);
  // Variety: of two sites with the same community only the better ranked is alive (four barn owls in a row read as a bug).
  const kinds = new Set(), varied = [];
  for (const c of [...wanted, ...lingering]) { if (c.community && kinds.has(c.community)) continue; kinds.add(c.community); varied.push(c); }
  const { chosen } = chooseSites(varied, tier);
  return { keep: chosen, idle };
}
