// Deterministic world layout for the simulation: sanctuaries (spawn, shrine, NPC spots),
// creature camps and boss lairs. Pure function of the world seed + shared terrain.
import { OATHS, OATH_BY_ID, SANCTUARY, ROUTES } from '../oaths.js';
import { heightAt, waterLevelAt, roadInfo, SANCTUARY_HEIGHT, WORLD_HALF } from '../terrain.js';
import { CREATURES, NPC_ROLES } from '../creatures.js';
import { makeRng, clamp } from './util.js';
import { SANCTUARY_LAYOUT } from '../sanctuary-layout.js';

export const SAFE_RADIUS = SANCTUARY.cityRadius; // 150 m: no mobs, no aggro inside
export const SHRINE_DISCOVER_RADIUS = 12;
export const NPC_RING = 30;

/** Mob level for a distance from the nearest sanctuary center: 1-6 near the city, ~30 in the border wilds. */
/** Nearest distance from a sanctuary centre at which a camp may stand (see buildCamps). */
export const CAMP_RING = SAFE_RADIUS + 40;
// Level 1 begins at the camp ring itself. Measuring from the sanctuary wall instead put the weakest camp in
// the world at level 3, so a new character's first fight was always against creatures two to four levels up.
export function levelForDistance(d) {
  return clamp(Math.round(1 + (d - CAMP_RING) / 24), 1, 30);
}

export function buildSanctuaries() {
  return OATHS.map((o, i) => {
    const [cx, cz] = o.center;
    const y = SANCTUARY_HEIGHT[o.id];
    const L = SANCTUARY_LAYOUT[o.id];
    // Prefer the architecture module's measured layout so NPCs stand where the city expects them.
    const npcs = L ? NPC_ROLES.map((role) => ({ ...L.npcs.find((n) => n.role === role) })).filter((n) => n.role) : NPC_ROLES.map((role, k) => {
      const a = (k / NPC_ROLES.length) * Math.PI * 2 + Math.PI / 6;
      const x = cx + Math.cos(a) * NPC_RING, z = cz + Math.sin(a) * NPC_RING;
      return { role, x, y, z, ry: Math.atan2(cx - x, cz - z) };
    });
    const neighbours = ROUTES.filter((r) => r.includes(o.id)).map((r) => (r[0] === o.id ? r[1] : r[0]));
    return {
      oathId: o.id, index: i, oath: o, center: [cx, cz], y,
      shrine: L ? { ...L.shrine } : { x: cx, y, z: cz },
      spawn: L ? { ...L.spawn, ry: Math.atan2(L.shrine.x - L.spawn.x, L.shrine.z - L.spawn.z) } : { x: cx, y, z: cz - 14, ry: 0 },
      npcs, neighbours,
    };
  });
}

export function landOk(x, z) {
  if (Math.abs(x) > WORLD_HALF - 60 || Math.abs(z) > WORLD_HALF - 60) return null;
  const h = heightAt(x, z);
  if (h < Math.max(1.5, waterLevelAt(x, z) + 0.4)) return null; // water / shoreline
  // reject steep cliffs: sample a small cross
  const e = 4;
  const s = Math.max(Math.abs(heightAt(x + e, z) - h), Math.abs(heightAt(x, z + e) - h), Math.abs(heightAt(x - e, z) - h), Math.abs(heightAt(x, z - e) - h));
  if (s > 4.5) return null;
  return h;
}

function nearestCenterDist(x, z) {
  let bd = Infinity, id = null;
  for (const o of OATHS) {
    const d = Math.hypot(o.center[0] - x, o.center[1] - z);
    if (d < bd) { bd = d; id = o.id; }
  }
  return { d: bd, id };
}

/**
 * Camps: per region, ~`campsPerRegion` clusters of that region's creatures on land, off roads,
 * outside the sanctuary radius. Returns [{oath, x, y, z, level, members:[creatureId...]}].
 */
export function buildCamps(seed, campsPerRegion = 22) {
  const camps = [];
  for (const o of OATHS) {
    const rng = makeRng(seed * 31 + o.index * 977);
    const roster = CREATURES.filter((c) => c.oath === o.id);
    const common = roster.find((c) => c.role === 'common');
    const veteran = roster.find((c) => c.role === 'veteran');
    const elite = roster.find((c) => c.role === 'elite');
    const mine = [];
    let tries = 0;
    while (mine.length < campsPerRegion && tries++ < campsPerRegion * 30) {
      const a = rng() * Math.PI * 2;
      // bias toward the near ring so starter areas are populated
      const t = rng();
      const d = CAMP_RING + Math.pow(t, 1.35) * 900;
      const x = o.center[0] + Math.cos(a) * d, z = o.center[1] + Math.sin(a) * d;
      const nc = nearestCenterDist(x, z);
      if (nc.id !== o.id || nc.d < SAFE_RADIUS + 30) continue;
      if (roadInfo(x, z).d < 32) continue;
      if (mine.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < 55 * 55)) continue;
      const y = landOk(x, z);
      if (y == null) continue;
      const level = levelForDistance(nc.d);
      const members = [common.id, common.id];
      if (level >= 3 || rng() < 0.4) members.push(rng() < 0.5 ? veteran.id : common.id);
      if (level >= 6 && rng() < 0.6) members.push(veteran.id);
      if (level >= 12 && rng() < 0.35) members.push(elite.id);
      mine.push({ oath: o.id, x, y, z, level, members });
    }
    // Every realm keeps a first fight a new character can win: its nearest camp is two common creatures at level 1.
    const starter = mine.reduce((best, c) => (Math.hypot(c.x - o.center[0], c.z - o.center[1]) < Math.hypot(best.x - o.center[0], best.z - o.center[1]) ? c : best), mine[0]);
    if (starter) { starter.level = 1; starter.members = [common.id, common.id]; starter.starter = true; }
    camps.push(...mine);
  }
  return camps;
}

/** The opening chapter follows an actual road out of each sanctuary. */
export function buildStoryEncounters() {
  return OATHS.flatMap((oath) => {
    const [cx, cz] = oath.center;
    const neighbors = ROUTES.filter((route) => route.includes(oath.id))
      .map((route) => OATH_BY_ID[route.find((id) => id !== oath.id)]);
    // These departures avoid the quay structure at Vitrial and Kinhold's western relief shelf.
    const preferred = { 'oath-08': 'oath-05', 'oath-12': 'oath-14' }[oath.id];
    if (preferred) neighbors.sort((a, b) => (b.id === preferred) - (a.id === preferred));
    for (const neighbor of neighbors) {
      const dx = neighbor.center[0] - cx, dz = neighbor.center[1] - cz;
      const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
      const at = (distance, shoulder = 0) => ({ x: cx + ux * distance - uz * shoulder, z: cz + uz * distance + ux * shoulder });
      const site = (distance) => {
        for (const shoulder of [12, -12, 8, -8, 0]) {
          const point = at(distance, shoulder);
          const y = landOk(point.x, point.z);
          const breakaway = at(distance, shoulder / 2);
          if (y != null && nearestCenterDist(point.x, point.z).id === oath.id &&
              [-4, 0, 4].every((offset) => {
                const spawn = at(distance + offset, shoulder);
                return landOk(spawn.x, spawn.z) != null;
              }) && landOk(breakaway.x, breakaway.z) != null) return { ...point, y };
        }
      };
      for (const distance of [SAFE_RADIUS + 35, SAFE_RADIUS + 50, SAFE_RADIUS + 65]) {
        const ambush = site(distance), breach = site(distance + 80);
        if (!ambush || !breach) continue;
        const common = CREATURES.find((c) => c.oath === oath.id && c.role === 'common');
        const elite = CREATURES.find((c) => c.oath === oath.id && c.role === 'elite');
        const approach = { origin: at(0), inner: at(44), gate: at(SAFE_RADIUS + 5) };
        // Keep Counterpoise traffic on the road axis through the freight yard.
        if (oath.id === 'oath-15') approach.alignWidth = 5;
        const arrival = { origin: at(length), inner: at(length - 44), gate: at(length - SAFE_RADIUS - 5) };
        const camp = { oath: oath.id, roadTo: neighbor.id, approach, arrival, direction: { x: ux, z: uz } };
        return [
          { ...camp, ...ambush, storyEncounter: 'ambush', label: 'Broken Ward', level: 1, members: [common.id, common.id] },
          { ...camp, ...breach, storyEncounter: 'breach', label: 'Fracture Breach', level: 2, members: [elite.id] },
        ];
      }
    }
    throw new Error(`No story route out of ${oath.id}`);
  });
}

/** One boss lair per region on a fixed point of interest (deterministic). */
export function buildLairs(seed) {
  return OATHS.map((o) => {
    const rng = makeRng(seed * 7 + o.index * 131 + 5);
    const boss = CREATURES.find((c) => c.oath === o.id && c.role === 'boss');
    for (let i = 0; i < 400; i++) {
      const a = rng() * Math.PI * 2;
      const d = 430 + rng() * 260;
      const x = o.center[0] + Math.cos(a) * d, z = o.center[1] + Math.sin(a) * d;
      const nc = nearestCenterDist(x, z);
      if (nc.id !== o.id || nc.d < 380) continue;
      if (roadInfo(x, z).d < 60) continue;
      const y = landOk(x, z);
      if (y == null) continue;
      return { oath: o.id, boss: boss.id, x, y, z, level: clamp(levelForDistance(nc.d) + 4, 10, 30) };
    }
    // fallback: offset from center (should not happen for valid terrain)
    const x = o.center[0] + 420, z = o.center[1];
    return { oath: o.id, boss: boss.id, x, y: heightAt(x, z), z, level: 14 };
  });
}

/**
 * Contested border war zones: named points of interest on three region boundaries (the midpoint
 * of a covenant road between two sanctuaries). Walking in flags nobody: heroes raise the banner there by choice. Pure data,
 * shared with the client through welcome.world.warZones.
 */
export const WAR_ZONE_RADIUS = 110;
export const WAR_ZONES = [
  { id: 'wz-cinderreach', name: 'Cinderreach Marches', between: ['oath-01', 'oath-07'] },
  { id: 'wz-reedstorm', name: 'The Reedstorm Ford', between: ['oath-03', 'oath-06'] },
  { id: 'wz-bloodclock', name: 'Bloodclock Pass', between: ['oath-12', 'oath-14'] },
].map((z) => {
  const a = OATHS.find((o) => o.id === z.between[0]).center, b = OATHS.find((o) => o.id === z.between[1]).center;
  return { ...z, x: Math.round((a[0] + b[0]) / 2), z: Math.round((a[1] + b[1]) / 2), r: WAR_ZONE_RADIUS };
});

/** War zone containing (x, z), or null. */
export function warZoneAt(x, z) {
  for (const w of WAR_ZONES) if ((w.x - x) ** 2 + (w.z - z) ** 2 < w.r * w.r) return w;
  return null;
}

/** True inside any sanctuary's safe radius (no PvP, no mob aggro). Pure: uses the canonical centres. */
export function inSafeZone(x, z) {
  for (const o of OATHS) if ((o.center[0] - x) ** 2 + (o.center[1] - z) ** 2 < SAFE_RADIUS * SAFE_RADIUS) return true;
  return false;
}
