// The war grounds: three places set aside for matches, and the rules both the realm and the client read. Pure.
// Canon: AETHERION_CANON/16_PVP_AND_TERRITORY. Entered by choice only; whoever did not sign up crosses them unharmed.
//
// A ground is laid out in metres around its own middle (x east, z south). Sides are numbered; a side's name is a duty, not a people.
import { OATH_BY_ID } from './oaths.js';

const KEEP = { x: 0, z: -18, r: 24 }; // the keep: eight equal walls, r metres from its middle to each
/** What everyone is told before they sign up, and the realm holds itself to. */
export const STAKES = Object.freeze({
  win: 'The winners hold the ground for two days: their banner flies over it, and both towns beside it sell to them a twentieth cheaper. Whoever did most for them picks one work that helps everybody.',
  lose: 'Nobody loses gold, gear, a home, a road or an Oath. What you pledge and do not use comes back.',
  leave: 'You may walk away at any time. A friendly blade takes your place.',
});
export const WARS = Object.freeze({
  registerMs: 45000, musterMs: 15000, rebuildMs: 30000, restMs: 15000,
  waveMs: 12000, lateWave: 1.65, shieldMs: 5000, rallyR: 13, campR: 30, campers: 2,
  seatMs: 60000, emptyMs: 45000, farOut: 120,
  leaseMs: 48 * 3600e3, discount: .95, pledgeMax: 6, perPledge: 3, // three pledged pieces make one load
  level: 9, fullPay: 3, latePay: .3, minDeed: 12,
  seasonMs: 28 * 864e5, // a season is only a page in the book: it takes nothing away when it turns, and it pays nothing
});
export const seasonOf = (wallMs) => Math.floor(wallMs / WARS.seasonMs);
/**
 * What a lease does for everybody, whoever they are: the holder who did most picks one, once. Until then it is the first.
 * None of them closes, taxes or withholds anything where the ground is not held.
 */
export const WORKS = Object.freeze([
  { id: 'stalls', name: 'Open stalls', what: 'Everybody buys a fortieth cheaper in the towns beside it.' },
  { id: 'carts', name: 'Lent carts', what: 'Everybody who gathers within 900 m of it takes home one piece more.' },
  { id: 'watch', name: 'A watch on the roads', what: 'Nobody lies in wait for travellers within 900 m of it.' },
]);
export const WORK = Object.freeze({ reach: 900, stalls: .975 });
/** A hero's standing: a number to read and nothing else. It opens no door and pays nothing. */
export const STANDING = Object.freeze({ start: 1000, k: 24, min: 600, max: 2000 });
/** How far one result moves it. `means`: each side's average, adventurers counted at the start value. */
export function standingShift(mine, means, side, winner) {
  let d = 0; for (let j = 0; j < means.length; j++) if (j !== side) d += (winner === side ? 1 : winner === j ? 0 : .5) - 1 / (1 + 10 ** ((means[j] - mine) / 400));
  return Math.round(STANDING.k * d / (means.length - 1));
}

export const GROUNDS = Object.freeze([
  {
    id: 'keep', mode: 'siege', name: 'Hourglass Keep', oath: 'oath-14', between: ['oath-12', 'oath-14'], x: 840, z: -1165, r: 78,
    title: 'Castle siege', sides: ['Besiegers', 'Wardens'], team: 6, contestMs: 360000, occupyMs: 120000, overtimeMs: 45000,
    what: 'The besiegers break a way in, then hold the courtyard until the glass runs out. The wardens keep them from it.',
    tie: 'If time runs out the keep stands, unless the besiegers are in the courtyard at that moment: then the glass runs on, up to 45 seconds.',
    rallies: [[[0, 62], [46, 48]], [[0, -36], [38, -46]]], rallyR: [13, 7.5],
    heart: { x: KEEP.x, z: KEEP.z, r: 8, needS: 26 },
    pieces: { gate: { hp: 300, name: 'the gate' }, wall: { hp: 240, name: 'the cracked wall' } },
    engine: [-15, 42], stores: [[13, 47], [9, -33]], stock: [8, 6], depots: [[-60, 2], [60, -2]], depotLoads: 6, loadGives: [2, 2],
  },
  {
    id: 'fords', mode: 'nodes', name: 'The Reed Crossings', oath: 'oath-06', between: ['oath-03', 'oath-06'], x: 1150, z: 855, r: 74,
    title: 'Node war', sides: ['West road', 'East road'], team: 5, contestMs: 300000, goal: 150,
    what: 'Three posts: the relay, the crossing and the spring. Each one you hold scores, and a load carried to a post you hold scores more.',
    tie: 'Equal scores go to whoever holds more posts at the end, then to whoever reached the score first. Still equal, and it is a draw.',
    rallies: [[[-60, 0], [-44, 40]], [[60, 0], [44, -40]]],
    nodes: [{ id: 'relay', name: 'the relay', x: 0, z: -38 }, { id: 'crossing', name: 'the crossing', x: 0, z: 0 }, { id: 'spring', name: 'the spring', x: 0, z: 38 }],
    depots: [[-46, -16], [46, 16]], depotOf: [0, 1], depotLoads: 10, loadScore: 8,
  },
  {
    id: 'cairns', mode: 'three', name: 'The Three Cairns', oath: 'oath-07', between: ['oath-01', 'oath-07'], x: -1925, z: -240, r: 76,
    title: 'Three-way war', sides: ['North fire', 'East fire', 'West fire'], team: 4, contestMs: 300000, goal: 130,
    what: 'Three companies and four cairns. The cairn across from your own camp counts double for you, and for nobody else.',
    tie: 'Equal scores go to whoever holds more cairns at the end, then to whoever reached the score first. Still equal, and it is a draw.',
    rallies: [[[0, -60], [30, -58]], [[52, 30], [64, 4]], [[-52, 30], [-36, 54]]],
    exits: [[[-17, -50], [17, -50]], [[52, 10], [35, 40]], [[-52, 10], [-35, 40]]],
    nodes: [{ id: 'high', name: 'the high cairn', x: 0, z: 0 }, { id: 'south', name: 'the south cairn', x: 0, z: 34, own: 0 }, { id: 'west', name: 'the west cairn', x: -29, z: -17, own: 1 }, { id: 'east', name: 'the east cairn', x: 29, z: -17, own: 2 }],
  },
]);
export const GROUND_BY_ID = Object.freeze(Object.fromEntries(GROUNDS.map((g) => [g.id, g])));
export const PHASES = Object.freeze({
  siege: ['registration', 'muster', 'assault', 'occupation', 'reconstruction'],
  nodes: ['registration', 'routing', 'contest', 'settlement', 'reconstruction'],
  three: ['registration', 'muster', 'multi_front', 'resolution', 'reconstruction'],
});
/** Blows between sides land softer than in a duel: a fight over ground should outlast one exchange. */
export const MATCH_DAMAGE = .6;
/** A hero counts for more than an adventurer does, on whichever side they stand, so that turning up is what decides a match. */
export const matchBlow = (srcBot, dstBot) => MATCH_DAMAGE * (srcBot === dstBot ? 1 : srcBot ? .7 : 1.25);
export const LIVE = new Set(['assault', 'occupation', 'contest', 'multi_front']);
export const NODE = Object.freeze({ r: 7, takeS: 8, everyS: 2 });

/** The ground under a point, with `pad` metres around it. */
export function groundAt(x, z, pad = 0) {
  for (const g of GROUNDS) if ((g.x - x) ** 2 + (g.z - z) ** 2 < (g.r + pad) ** 2) return g;
  return null;
}
// ---------- the keep's walls: eight sides, three of them with an opening
const HALF = KEEP.r * Math.tan(Math.PI / 8);
const OPENING = { 0: ['gate', 4.2], 2: ['sally', 1.9], 6: ['wall', 4.2] }; // south gate, the wardens' east door, the cracked west wall
/** Wall segments in world metres: {id, kind:'stone'|'gate'|'wall'|'sally', ax, az, bx, bz, turn}. turn faces outward. */
export const WALLS = Object.freeze(Object.fromEntries(GROUNDS.map((g) => {
  const out = []; if (!g.heart) return [g.id, out];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, nx = Math.sin(a), nz = Math.cos(a), tx = nz, tz = -nx, at = (t) => [g.x + KEEP.x + nx * KEEP.r + tx * t, g.z + KEEP.z + nz * KEEP.r + tz * t];
    const put = (kind, t0, t1, id) => { const [ax, az] = at(t0), [bx, bz] = at(t1); out.push(Object.freeze({ id, kind, ax, az, bx, bz, turn: a })); };
    const open = OPENING[i];
    if (!open) { put('stone', -HALF, HALF, `s${i}`); continue; }
    put('stone', -HALF, -open[1], `s${i}a`); put(open[0], -open[1], open[1], open[0]); put('stone', open[1], HALF, `s${i}b`);
  }
  return [g.id, Object.freeze(out)];
})));
const side2 = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
const crosses = (w, x0, z0, x1, z1) => side2(w.ax, w.az, w.bx, w.bz, x0, z0) * side2(w.ax, w.az, w.bx, w.bz, x1, z1) < 0 && side2(x0, z0, x1, z1, w.ax, w.az) * side2(x0, z0, x1, z1, w.bx, w.bz) < 0;
/**
 * Does a wall stand between two points? `shut` holds the openings closed now ({gate, wall}); `side` passes its own sally door.
 * A traveller outside the match (side null) finds every door open.
 */
export function walled(id, shut, side, x0, z0, x1, z1, sight = false) {
  for (const w of WALLS[id] ?? []) {
    if (w.kind === 'sally' ? side == null || (side === 1 && !sight) : w.kind !== 'stone' && (side == null || !shut?.[w.kind])) continue;
    if (crosses(w, x0, z0, x1, z1)) return w;
  }
  return null;
}
export const inKeep = (g, x, z, pad = 0) => { if (!g.heart) return false; const lx = x - g.x - KEEP.x, lz = z - g.z - KEEP.z; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (lx * Math.sin(a) + lz * Math.cos(a) > KEEP.r + pad) return false; } return true; };
/** Points just outside and just inside an opening. */
export function portal(g, kind) {
  const w = WALLS[g.id].find((s) => s.kind === kind), x = (w.ax + w.bx) / 2, z = (w.az + w.bz) / 2, nx = Math.sin(w.turn), nz = Math.cos(w.turn);
  return { kind, x, z, out: { x: x + nx * 2.6, z: z + nz * 2.6 }, in: { x: x - nx * 2.6, z: z - nz * 2.6 } };
}
/** Next point to walk to on the way from a to b without crossing a closed wall. */
export function wayPoint(g, shut, side, ax, az, bx, bz) {
  if (!g.heart || !walled(g.id, shut, side, ax, az, bx, bz)) return { x: bx, z: bz };
  const from = inKeep(g, ax, az), to = inKeep(g, bx, bz), cx = g.x + KEEP.x, cz = g.z + KEEP.z;
  if (from && !to || !from && to) {
    const open = ['gate', 'wall', 'sally'].filter((k) => (k === 'sally' ? side !== 0 : !shut?.[k])).map((k) => portal(g, k));
    if (!open.length) return null;
    let best = null, bd = Infinity;
    for (const p of open) { const e = from ? p.in : p.out, q = from ? p.out : p.in, d = Math.hypot(e.x - ax, e.z - az) + Math.hypot(q.x - bx, q.z - bz); if (d < bd) { bd = d; best = p; } }
    const near = from ? best.in : best.out, far = from ? best.out : best.in;
    if (Math.hypot(near.x - ax, near.z - az) < 2.2 || !walled(g.id, shut, side, ax, az, far.x, far.z)) return far;
    if (from || !walled(g.id, shut, side, ax, az, near.x, near.z)) return near;
    bx = near.x; bz = near.z;
  } else if (from) return { x: bx, z: bz };
  // Round the outside: keep to a circle clear of the walls, the short way.
  const a = Math.atan2(ax - cx, az - cz), b = Math.atan2(bx - cx, bz - cz), turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)), n = a + Math.sign(turn || 1) * Math.min(.5, Math.abs(turn)), R = Math.max(KEEP.r * 1.2, Math.min(Math.hypot(ax - cx, az - cz), KEEP.r * 1.5));
  return { x: cx + Math.sin(n) * R, z: cz + Math.cos(n) * R };
}

// ---------- rules that need no world
/** Inside ground where a side gathers: nothing there can be hurt, or hurt others. */
export function sheltered(g, side, fallback, x, z) {
  const [rx, rz] = g.rallies[side][fallback ? 1 : 0], lx = x - g.x, lz = z - g.z;
  return (lx - rx) ** 2 + (lz - rz) ** 2 < (g.rallyR?.[side] ?? WARS.rallyR) ** 2 || (g.exits?.[side] ?? []).some(([ex, ez]) => (lx - ex) ** 2 + (lz - ez) ** 2 < 49);
}
/** The published order of a scored match: [{side, score, held, at}] best first, and the winner or -1 for a draw. */
export function ranking(sides) {
  const list = sides.map((s, side) => ({ side, score: s.score, held: s.held ?? 0, at: s.at ?? Infinity })).sort((a, b) => b.score - a.score || b.held - a.held || a.at - b.at || a.side - b.side);
  const [a, b] = list, tied = a.score === b.score && a.held === b.held && a.at === b.at;
  return { list, winner: tied ? -1 : a.side };
}
/** What one hero is paid. `deed` is what they did for their side, whatever it was; today: matches already paid in full. */
export function payFor({ result, deed, level, today }) {
  if (!(deed >= WARS.minDeed)) return { gold: 0, shards: 0, xp: 0 };
  const part = (.5 + .5 * Math.min(1, deed / 100)) * (today >= WARS.fullPay ? WARS.latePay : 1), k = { won: 1, draw: .75, lost: .55 }[result] ?? 0;
  return { gold: Math.round((20 + 2 * level) * k * part), shards: Math.round(6 * k * part), xp: .1 * k * part };
}
export const stageOf = (hp, max) => (hp <= 0 ? 'breached' : hp < max * .55 ? 'damaged' : 'intact');
export const townsOf = (g) => g.between.map((o) => OATH_BY_ID[o].name).join(' and ');
export const modeStep = (g, phase) => PHASES[g.mode].indexOf(phase);
