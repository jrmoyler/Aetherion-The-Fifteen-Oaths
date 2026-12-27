// Where the plaza pieces of the fifteen sanctuaries stand (models: tools/blender/sanctuary, loader: plazaKit.js).
// Runs once per town, after its walls, stalls and people are placed, and only on numbers: the bodies are in the
// collision world before anyone spawns, on every tier, whether or not the models have arrived.
import { PIECES } from './plaza-pieces.js';
import { polar } from './kit.js';

const RAD = Math.PI / 180;
/** Open floor kept for fighting, and the least gap between two bodies: nobody gets caught between props. */
export const ARENA = 15.5, GAP = 1.5;

// One line per realm: which way its landmark and its two relics stand (compass degrees, 0 = towards the hall; distance
// from the middle), how the furniture is laid out, and the colour of its lamps.
//   court  - an even ring of lamps with benches between them        grove - loose clusters, no two alike
//   avenue - lamps and masts in file on both sides of the approach  works - stacked along one flank, open on the other
export const PLANS = {
  'oath-01': { hero: [-52, 29], relics: [[60, 30], [-138, 30]], lay: 'works', flank: -95, light: '#ff8a3c' },
  'oath-02': { hero: [-48, 30], relics: [[58, 29], [150, 30]], lay: 'avenue', light: '#a6e2ff' },
  'oath-03': { hero: [54, 31], relics: [[-50, 29], [-140, 30]], lay: 'works', flank: 100, light: '#c6b8ff' },
  'oath-04': { hero: [-50, 28], relics: [[62, 30], [140, 30]], lay: 'court', light: '#a8ecff' },
  'oath-05': { hero: [52, 31], relics: [[-54, 29], [-130, 31]], lay: 'grove', light: '#b88aff' },
  'oath-06': { hero: [-46, 29], relics: [[58, 30], [130, 29]], lay: 'grove', light: '#ffd07a' },
  'oath-07': { hero: [-54, 29], relics: [[52, 30], [145, 30]], lay: 'grove', light: '#ffae48' },
  'oath-08': { hero: [53, 31], relics: [[-52, 29], [-128, 30]], lay: 'works', flank: 95, light: '#c8f04a' },
  'oath-09': { hero: [-49, 29], relics: [[57, 31], [135, 31]], lay: 'avenue', light: '#ffd890' },
  'oath-10': { hero: [-53, 29], relics: [[52, 30], [-140, 30]], lay: 'court', light: '#a894ff' },
  'oath-11': { hero: [-50, 30], relics: [[60, 30], [128, 31]], lay: 'grove', light: '#a07cff' },
  'oath-12': { hero: [-47, 29], relics: [[56, 31], [-135, 30]], lay: 'avenue', light: '#ff5a4a' },
  'oath-13': { hero: [52, 31], relics: [[-50, 29], [140, 31]], lay: 'court', light: '#e2c4ff' },
  'oath-14': { hero: [-51, 29], relics: [[58, 31], [-142, 31]], lay: 'avenue', light: '#ffc878' },
  'oath-15': { hero: [-54, 30], relics: [[56, 31], [148, 31]], lay: 'works', flank: -100, light: '#ffb060' },
};

/** [piece, compass degrees, distance, quarter-turn away from the middle?] in the order they claim ground. */
function wishes(id, roads, shrineZ) {
  const plan = PLANS[id], out = [['hero', ...plan.hero], ...plan.relics.map(r => ['relic', ...r])];
  // Two masts at the mouth of every road, and two behind the shrine, on whichever plan.
  for (const a of roads) for (const s of [-1, 1]) out.push(['post', a / RAD + s * 13.5, 36]);
  for (const s of [-1, 1]) out.push(['post', s * Math.atan2(8, shrineZ + 2) / RAD, Math.hypot(8, shrineZ + 2)]);
  if (plan.lay === 'court') {
    for (let i = 0; i < 10; i++) out.push(['lamp', 18 + i * 36, 22.5]);
    for (let i = 0; i < 10; i++) out.push(['seat', 36 + i * 36, 25]);
    for (const a of [80, -88, 172]) out.push(['rack', a, 34.5], ['urn', a + 7, 33], ['urn', a - 7.5, 34]);
  } else if (plan.lay === 'avenue') {
    for (const s of [-1, 1]) for (const [k, z] of [15.5, 21.5, 27.5].entries()) out.push(['lamp', s * Math.atan2(8.2, z) / RAD, Math.hypot(8.2, z)], ['seat', s * Math.atan2(11.6, z + 3) / RAD, Math.hypot(11.6, z + 3), s * 90], [k === 1 ? 'post' : 'urn', s * Math.atan2(17, z) / RAD, Math.hypot(17, z)]);
    for (const a of [92, -92, 118, -118, 165, -165]) out.push(['lamp', a, 25], ['seat', a + 11, 27.5]);
    for (const a of [78, -80, 155]) out.push(['rack', a, 34], ['urn', a + 8, 33.5]);
  } else if (plan.lay === 'works') {
    for (let i = -2; i <= 2; i++) out.push(['rack', plan.flank + i * 13, 32.5 + (i & 1) * 2.4], ['urn', plan.flank + i * 13 + 6.5, 30.5 + (i & 1) * 3]);
    for (const [a, r] of [[-28, 24], [28, 24], [-74, 24], [74, 24], [-118, 23], [118, 23], [-160, 25], [160, 25]]) out.push(['lamp', a, r]);
    for (const a of [-38, 40, 84, -84, 128, -128, 168]) out.push(['seat', a, 25.5]);
  } else {
    for (const [k, [a, r]] of [[-24, 25], [31, 26], [84, 29], [-88, 28], [113, 24], [-116, 27], [160, 28], [-162, 25]].entries()) {
      out.push(['lamp', a, r], ['urn', a + 7, r + 2.2], ['seat', a - 8, r + .8, k % 2 ? 24 : -20]);
      if (k % 3 === 2) out.push(['rack', a + 3, r + 6.6, 12]);
    }
  }
  return out;
}

/** Ground that stays open, as [x, z, clear radius] in town metres: everyone and everything a player walks up to. */
export function openGround(shrineZ) {
  return [
    [0, -12, 7], [0, -19, 4], [0, shrineZ, 6.4], [4.2, shrineZ - 1.5, 3],
    [-27, 4, 3.6], [14, 16, 3.4], [3, -1, 6.5],               // trainer; quartermaster and witness of the first act
    // The residents who keep to the square (citizens.js, seen from the spawn).
    ...[[-7, 0], [8, 4], [-10, -10], [9, -15], [-12, 11], [4.8, 10], [11, 11], [12.5, 11], [-4, 20], [-15, 16]].map(([x, z]) => [x, z, 1.4]),
  ];
}

const reach = (solid) => solid[0] === 'round' ? solid[1] : Math.hypot(solid[1], solid[3]) / 2;
/** Distance from a point to a recorded body's footprint. */
export function gapTo(body, x, z) {
  const dx = x - body.x, dz = z - body.z;
  if (body.r) return Math.hypot(dx, dz) - body.r;
  const c = Math.cos(body.ry), s = Math.sin(body.ry);          // world = [lx*c + lz*s, -lx*s + lz*c]
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - body.hw), Math.max(0, Math.abs(dx * s + dz * c) - body.hd));
}

/** Chooses, records and gives a body to every piece. S.solids holds what the town has already built. */
export function layPlaza(S) {
  const id = S.meta.id, plan = PLANS[id], pieces = PIECES[id], shrineZ = S.style.shrineZ ?? 31, square = S.style.plaza === 'square';
  const open = openGround(shrineZ), placed = [];
  const solids = S.solids.filter(b => Math.hypot(b.x, b.z) < 60 && b.y0 < 2.4 && b.y1 > .45);
  function free(x, z, r) {
    const far = square ? Math.max(Math.abs(x), Math.abs(z)) + r > 36.4 : Math.hypot(x, z) + r > 38.4;
    if (far || Math.hypot(x, z) - r < ARENA) return false;
    if (Math.abs(x) < 4.6 + r && z > -21 && z < shrineZ + 3) return false;            // the approach
    for (const a of S.roads) { const dx = Math.sin(a), dz = Math.cos(a); if (x * dx + z * dz > 0 && Math.abs(x * dz - z * dx) < 5 + r) return false; }
    return open.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > or + r) &&
      solids.every(b => gapTo(b, x, z) > r + GAP) && placed.every(p => Math.hypot(x - p.x, z - p.z) > p.r + r + GAP);
  }
  for (const [name, angle, distance, turn = 0] of wishes(id, S.roads, shrineZ)) {
    const solid = pieces[name], r = reach(solid);
    search: for (const push of [0, 1.8, -1.8, 3.6, -3.6, 5.4]) for (const swing of [0, 4, -4, 8, -8, 13, -13, 19, -19, 26, -26]) {
      const a = (angle + swing) * RAD, [x, z] = polar(distance + push, a);
      if (!free(x, z, r)) continue;
      placed.push({ name, x, z, r, ry: a + turn * RAD }); break search;
    }
  }
  for (const p of placed) {
    const solid = pieces[p.name], top = .16 + solid[2];
    if (solid[0] === 'round') S.col.circle(p.x, p.z, solid[1], -.5, top, false);
    else S.col.box(p.x, p.z, solid[1] / 2, solid[3] / 2, p.ry, -.5, top, p.name === 'seat');
    if (p.name === 'hero') S.light(p.x, 3.4, p.z, plan.light, 22, 5, true);
    if (p.name === 'lamp') S.light(p.x, 2.7, p.z, plan.light, 13, 2.2);
  }
  return placed;
}
