// Who steps where. Pure: what the ground gives under a foot, which foot a body is on, and where that foot comes down.
import { sampleTerrain, normalAt, waterLevelAt } from '@shared/terrain.js';
import { regionAt } from '@shared/oaths.js';
import { footingAt, PAVED } from '@shared/biome-ground.js';
import * as THREE from 'three';
import { growthAt } from './growth.js';

/** How a foot sinks into each ground: metres for a grown person, the height of its lip, how freely it is thrown up. */
export const YIELD = Object.freeze({
  snow: { depth: .075, rim: .3, loose: 1 }, sand: { depth: .034, rim: .5, loose: 1 }, mud: { depth: .046, rim: .42, loose: .75 },
  soil: { depth: .017, rim: .3, loose: .6 }, grass: { depth: .011, rim: .15, loose: .35 }, none: { depth: 0, rim: 0, loose: 0 },
});
const HARD = new Set(['marble', 'masonry', 'basalt', 'stone']), FROZEN = new Set(['glacial', 'alpine', 'highland']), s = {}, colour = new THREE.Color(), dust = new THREE.Color('#a69b81'), pale = new THREE.Color('#dfe7ec');
/**
 * What is underfoot at x, z: { kind, colour, wet }. `surface` is the surface-state sample (snow, ice, wetness), `paint` the
 * terrain's own colour function. Rock, paving, lava and water keep nothing, unless snow lies on them.
 */
export function groundUnder(x, z, surface = null, paint = null, out = { kind: 'none', colour: new THREE.Color(), wet: 0 }) {
  const material = footingAt(x, z); sampleTerrain(x, z, s); const biome = regionAt(x, z).biome, dry = s.h - waterLevelAt(x, z), up = normalAt(x, z, 1.5)[1];
  out.kind = 'none'; out.wet = Math.min(1, surface?.wetness ?? 0); out.colour.set('#8d8069');
  if (dry < .02 || s.lava > .1 || up < .72) return out;
  // Ice is walked on, not in; fallen snow takes a foot wherever it lies, on a road or a square too.
  if ((surface?.ice ?? 0) > .45) return out; const fallen = (surface?.snow ?? 0) > .35;
  const region = regionAt(x, z); if (biome === 'crimson') colour.setHex(0x76504a); else colour.setRGB(.2, .17, .12); paint?.(colour, region, x, z, s.h, up, s.lava);
  const white = FROZEN.has(biome) && Math.min(colour.r, colour.b) > .44; // what the terrain shader draws as snow
  if (fallen || white && !(s.roadW > .5 || s.plaza > PAVED)) { out.kind = 'snow'; out.colour.copy(pale); return out; }
  if (s.plaza > PAVED || s.roadW > .5) return out;
  const grown = growthAt(biome, x, z, dry, up, s, colour); colour.lerp(grown.rgb, grown.density * .5).lerp(dust, Math.min(.5, s.roadW * .8)); out.colour.copy(colour);
  // A realm named for its stone still has earth between the rocks: only slopes and lava beds are bare.
  if (HARD.has(material) && (material === 'basalt' || material === 'masonry' || up < .9)) return out;
  const shore = dry < .9;
  if (material === 'sand' && grown.density < .6) { out.kind = 'sand'; if (shore) out.wet = Math.max(out.wet, 1 - dry / .9); return out; }
  if (out.wet > .45 || material === 'organic' && dry < 3.5 || shore) { out.kind = 'mud'; out.wet = Math.max(out.wet, .55); return out; }
  out.kind = grown.density > .5 ? 'grass' : 'soil'; return out;
}

// length of one print, half the track width, stride (same foot to same foot) walking and running, pairs of feet, outline
const T = (kind, size, gauge, walk, run, pairs = 1, weight = 1, body = 0) => Object.freeze({ kind, size, gauge, walk, run, pairs, weight, body });
export const TREADS = Object.freeze({
  person: T('foot', .3, .095, 1.35, 2.5), hound: T('paw', .13, .13, 1, 2.1, 2, .6, .75), boar: T('hoof', .1, .17, .95, 1.9, 2, 1, .9), stag: T('hoof', .115, .15, 1.35, 2.9, 2, 1, 1.25),
  raptor: T('claw', .34, .14, 1.25, 2.6, 1, .9), drake: T('claw', .5, .42, 1.9, 3.2, 2, 1.3, 1.9), golem: T('foot', .62, .42, 2.1, 3, 1, 1.9), construct: T('hoof', .42, .32, 1.6, 2.6, 1, 1.5), treant: T('foot', .75, .5, 2.2, 3, 1, 2),
  spider: T('hoof', .06, .55, .8, 1.4, 3, .5, .9), serpent: T('skid', 1.1, 0, 1.6, 1.6, 1, .8),
});
export const treadOf = (archetype) => archetype == null ? TREADS.person : TREADS[archetype] ?? null; // nothing for what hovers
/** How far from its middle a body parts the grass, in metres: its stance, its length and a little for legs and cloth. */
export const wadeOf = (tread, scale = 1) => (.8 + .5 * tread.size + .45 * tread.body + tread.gauge) * scale;

/**
 * Steps of one body by the ground it covers, when its animation does not say. Call with its place now; `put(x, z, yaw, side,
 * tread)` is told of each foot that came down. A jump in place (a teleport, a respawn) starts afresh.
 */
export function walk(state, tread, x, z, yaw, speed, scale, put) {
  if (state.x == null || Math.hypot(x - state.x, z - state.z) > 3.5 * Math.max(1, scale)) { state.x = x; state.z = z; state.gone = 0; return 0; }
  const d = Math.hypot(x - state.x, z - state.z); if (d < .02) return 0;
  const way = Math.atan2(x - state.x, z - state.z), half = THREE.MathUtils.lerp(tread.walk, tread.run, THREE.MathUtils.clamp((speed - 2) / 5, 0, 1)) * scale / 2; state.x = x; state.z = z; state.gone = (state.gone ?? 0) + d;
  let n = 0;
  while (state.gone >= half && n < 3) {
    state.gone -= half; state.side = -(state.side ?? -1); n++;
    const back = Math.min(state.gone, d), px = x - Math.sin(way) * back, pz = z - Math.cos(way) * back;
    if (tread.kind === 'skid') { put(px - Math.sin(way) * tread.size * scale * .4, pz - Math.cos(way) * tread.size * scale * .4, way + .5 * state.side, state.side); continue; }
    // Four feet move in diagonal pairs: the left hind falls with the right fore, close behind where the left fore stood.
    for (let p = 0; p < tread.pairs; p++) {
      const along = tread.pairs < 2 ? 0 : (p / (tread.pairs - 1) - .5) * tread.body * scale, side = p % 2 ? -state.side : state.side;
      footAt(px, pz, yaw, side, tread.gauge * scale, along, put);
    }
  }
  if (n === 3) state.gone = 0;
  return n;
}
/** side 1 is the right foot. Yaw 0 faces +z, so a body's right is -x. */
export function footAt(x, z, yaw, side, gauge, along, put) { const sx = Math.sin(yaw), cz = Math.cos(yaw); put(x + sx * along - cz * gauge * side, z + cz * along + sx * gauge * side, yaw - .09 * side, side); }
/** Which foot strikes as a locked gait's phase passes: 0 is the left heel, a half the right. 0 when neither. */
export function strikeBetween(before, now) { if (before == null || before === now) return 0; const wrapped = now < before; return wrapped ? -1 : before < .5 && now >= .5 ? 1 : 0; }
