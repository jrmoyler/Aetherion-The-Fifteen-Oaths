// The fifteen named dungeons: where each hall stands, the shape of its rooms, the rule of its puzzle and what is found at the
// end. Pure data and rules, used alike by the simulation (sim/dungeons.js) and the drawing (game/src/three/dungeons).
// A hall is an indoor place. It is kept outside the map square, in a grid of its own: one row for each dungeon, one column for
// each company inside, so that nobody walks in on somebody else's puzzle and no ground of the continent had to move.
import { HALL_X, HALL_ROW, OATHS } from './oaths.js';
import { hallFloor } from './terrain.js';

export { HALL_X };
export const HALL_Y = 300, HALL_COL = 320, HALL_COLS = 21;
export const DOOR_W = 4.6, WALL = 1.4;            // how wide a doorway is, and how deep the wall it goes through
export const ROOM_COUNT = 5;

// ---------------------------------------------------------------- the rooms
// [width, depth, way on, what is done there, name]. The way on is the side the next room is entered by: n is inward.
// What is done: board, fight, puzzle, boss, evidence; `rest` is a place to recover, and the run is kept from there.
const R = (...a) => a;
const PLAN = [
  [R(14, 15, 'n', 'board rest', 'the dry inspection stair'), R(30, 26, 'n', 'fight puzzle', 'the flooded gallery'), R(36, 34, 'e', 'boss', 'the inactive kiln hall'), R(15, 14, 'n', 'evidence rest', 'the evidence office'), R(10, 18, 'n', 'exit', 'the rescue adit')],
  [R(18, 14, 'n', 'board rest', 'the public catalogue room'), R(24, 26, 'w', 'fight', 'the trolley siding'), R(24, 30, 'n', 'puzzle rest', 'the cold specimen hall'), R(36, 32, 'n', 'boss evidence', 'the testimony chamber'), R(11, 14, 'n', 'exit', 'the transfer door')],
  [R(16, 14, 'n', 'board rest', 'the dispatch room'), R(34, 24, 'e', 'fight', 'the routing decks'), R(16, 16, 'e', 'rest', 'the repair refuge'), R(36, 34, 'n', 'puzzle boss', 'the isolation chamber'), R(13, 18, 'n', 'evidence exit', 'the cable-anchor stair')],
  [R(17, 14, 'n', 'board rest', 'the shore records office'), R(16, 16, 'n', 'rest', 'the air refuge'), R(38, 36, 'n', 'fight puzzle boss', 'the sluice overlook'), R(18, 16, 'w', 'evidence rest', 'the relief archive'), R(18, 10, 'w', 'exit', 'the landward stair')],
  [R(15, 15, 'n', 'board rest', 'the survey gate'), R(24, 24, 'n', 'fight rest', 'the worker shelter'), R(38, 36, 'w', 'puzzle boss', 'the counterweight chamber'), R(16, 18, 'n', 'evidence rest', 'the load archive'), R(10, 16, 'n', 'exit', 'the daylight adit')],
  [R(18, 15, 'n', 'board rest', 'the quiet foyer'), R(28, 24, 'n', 'puzzle', 'the blocked sound chamber'), R(16, 40, 'e', 'fight rest', 'the backstage gallery'), R(38, 36, 'e', 'boss', 'the refuge stage'), R(14, 14, 'e', 'evidence exit', 'the sheltered ground door')],
  [R(18, 15, 'n', 'board rest', 'the ground care ward'), R(20, 30, 'n', 'fight', 'the seed vault passage'), R(38, 36, 'n', 'puzzle boss', 'the disputed junction'), R(18, 16, 'e', 'evidence rest', 'the consent archive'), R(16, 16, 'n', 'exit', 'the disconnect court')],
  [R(14, 14, 'n', 'board rest', 'the wash vestibule'), R(20, 18, 'e', 'puzzle rest', 'the worker refuge'), R(36, 34, 'n', 'fight boss', 'the still chamber'), R(16, 16, 'n', 'evidence rest', 'the dependency archive'), R(10, 14, 'n', 'exit', 'the clean-side door')],
  [R(20, 16, 'n', 'board rest', 'the appeal foyer'), R(28, 22, 'n', 'fight rest', 'the waiting rooms'), R(14, 28, 'n', 'puzzle', 'the evidence corridor'), R(38, 36, 'n', 'boss', 'the judgment chamber'), R(16, 14, 'n', 'evidence exit', 'the sanctuary-side door')],
  [R(18, 18, 'n', 'board rest', 'the instrument hall'), R(30, 28, 'n', 'puzzle rest', 'the lift siding'), R(38, 36, 'e', 'fight boss', 'the platform control'), R(16, 16, 'e', 'evidence rest', 'the calibration archive'), R(18, 10, 'e', 'exit', 'the mainland ramp')],
  [R(11, 20, 'n', 'board rest', 'the service tunnel'), R(22, 22, 'n', 'fight rest', 'the protected waiting room'), R(38, 36, 'e', 'puzzle boss', 'the shifting ceremonial chamber'), R(15, 15, 's', 'evidence rest', 'the redacted office'), R(11, 15, 's', 'exit', 'the daylight stair')],
  [R(18, 15, 'n', 'board rest', 'the care receiving room'), R(16, 32, 'n', 'fight', 'the ritual gallery'), R(24, 22, 'w', 'puzzle rest', 'the disputed records'), R(38, 36, 'n', 'boss', 'the care junction'), R(14, 14, 'n', 'evidence exit', 'the recovery-side door')],
  [R(16, 15, 'n', 'board rest', 'the backstage entrance'), R(34, 28, 'n', 'fight puzzle', 'the competing wings'), R(16, 14, 'n', 'rest', 'the occupied refuge set'), R(38, 36, 'w', 'boss evidence', 'the patron archive'), R(14, 11, 'w', 'exit', 'the plain anchor door')],
  [R(20, 14, 'n', 'board rest', 'the present-day siding'), R(16, 34, 'n', 'puzzle', 'the repeating repair bay'), R(24, 22, 'e', 'fight rest', 'the traveller shelter'), R(38, 34, 'e', 'boss evidence', 'the accident record room'), R(14, 12, 'e', 'exit', 'the terrace door')],
  [R(18, 14, 'n', 'board rest', 'the worker reception'), R(20, 36, 'n', 'fight', 'the halted lane'), R(20, 18, 'e', 'puzzle rest', 'the protected refuge'), R(38, 36, 'n', 'boss', 'the control chamber'), R(14, 15, 'n', 'evidence exit', 'the fire-and-flood door')],
];
const STEP = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };

/** The rooms and doorways of dungeon n, in the hall's own metres: the first room is centred on the origin. */
function lay(plan) {
  const rooms = [], doors = [];
  let cx = 0, cz = 0;
  plan.forEach(([w, d, way, jobs, name], i) => {
    if (i) {
      const was = rooms[i - 1], [sx, sz] = STEP[was.way];
      cx = was.cx + sx * (was.w / 2 + WALL + w / 2); cz = was.cz + sz * (was.d / 2 + WALL + d / 2);
      doors.push({ x: was.cx + sx * (was.w / 2 + WALL / 2), z: was.cz + sz * (was.d / 2 + WALL / 2), along: sx ? 'x' : 'z', sx, sz });
    }
    rooms.push({ i, cx, cz, w, d, way, name, jobs: jobs.split(' '), x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });
  });
  return { rooms, doors };
}
// The public rooms of the capitals (shared/town.js) are small halls of one plan for each kind. They are numbered 16 to 75, stand in
// the last four columns, and everyone who goes in meets there.
const ROOMS = [
  [R(17, 14, 'n', 'record', 'the hearing room'), R(9, 8, 'n', 'rest', 'the quiet niche')],
  [R(18, 15, 'n', 'repair', 'the benches')],
  [R(16, 13, 'e', 'refuge', 'the watch room'), R(13, 10, 'e', 'rest way', 'the bunk room')],
  (i) => [R(15 + i % 3, 12 + i % 2, 'new'[i % 3], 'kitchen', 'the shared kitchen'), R(10, 9 + i % 2, 'new'[i % 3], 'lent', 'the lent room')], // no two capitals build a house alike
];
export const ROOM_LAST = 75, isRoom = (n) => n > 15;
export const HALLS = [...PLAN, ...ROOMS.flatMap((plan) => PLAN.map((_, i) => (typeof plan === 'function' ? plan(i) : plan)))].map(lay);
export const hallOf = (n) => HALLS[n - 1];
export const does = (room, job) => room.jobs.includes(job);

const TASKS = ['board', 'fight', 'puzzle', 'boss', 'evidence'];
/** The tasks of a hall in the order they are met. */
export const tasksOf = (() => { const memo = []; return (n) => (memo[n] ??= hallOf(n).rooms.flatMap((r) => r.jobs.filter((j) => TASKS.includes(j)).map((job) => ({ room: r.i, job })))); })();
/** The furthest room that may be entered with `at` tasks done. */
export const openRoom = (n, at) => tasksOf(n)[at]?.room ?? hallOf(n).rooms.length - 1;

/** Where a hall's own origin stands in the world. */
export const originOf = (n, slot) => (n > 15 ? originOf((n - 1) % 15 + 1, HALL_COLS + Math.floor((n - 16) / 15)) : { x: HALL_X + 200 + slot * HALL_COL, z: (n - 8) * HALL_ROW - 70 });
/** Which hall a world position belongs to, and where in it. */
export function hallAt(x, z) {
  if (!(x > HALL_X)) return null;
  const slot = Math.max(0, Math.round((x - HALL_X - 200) / HALL_COL)), n = Math.min(15, Math.max(1, Math.round((z - 0) / HALL_ROW) + 8)), o = originOf(n, slot);
  return slot < HALL_COLS ? { n, slot, x: x - o.x, z: z - o.z } : { n: n + 15 * (Math.min(slot, HALL_COLS + 3) - HALL_COLS + 1), slot: 0, x: x - o.x, z: z - o.z };
}
/** The room a point of the hall is in, or -1 (a doorway belongs to no room). */
export function roomAt(n, x, z, inset = 0) {
  for (const r of hallOf(n).rooms) if (x >= r.x0 + inset && x <= r.x1 - inset && z >= r.z0 + inset && z <= r.z1 - inset) return r.i;
  return -1;
}
export function doorAt(n, x, z) {
  const doors = hallOf(n).doors;
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i], a = d.along === 'z' ? x - d.x : z - d.z, b = d.along === 'z' ? z - d.z : x - d.x;
    if (Math.abs(a) <= DOOR_W / 2 && Math.abs(b) <= WALL / 2 + .5) return i;
  }
  return -1;
}
/** May a body stand here, with the doors before `open` unlocked? The same answer for the server and for what the client builds. */
export function standable(n, x, z, open) {
  const r = roomAt(n, x, z, .3); if (r >= 0) return r <= open;
  const d = doorAt(n, x, z); return d >= 0 && d < open;
}
/** The nearest point of room i to (x, z), at least `inset` from its walls. */
export function keepIn(n, i, x, z, inset = 1) {
  const r = hallOf(n).rooms[i];
  return { x: Math.min(r.x1 - inset, Math.max(r.x0 + inset, x)), z: Math.min(r.z1 - inset, Math.max(r.z0 + inset, z)) };
}
/** The side of a room its people come in by: a unit vector pointing into the room. */
export const inward = (n, i) => { const d = hallOf(n).doors[i - 1]; return d ? { x: d.sx, z: d.sz } : { x: 0, z: 1 }; };
/** A place in a room: `f` of the way in from its entrance, `s` across it, both -1..1 of what is free. */
export function spot(n, i, f, s, edge = 2) {
  const r = hallOf(n).rooms[i], v = inward(n, i), hw = r.w / 2 - edge, hd = r.d / 2 - edge;
  return { x: r.cx + (v.x ? v.x * f * hw : v.z * s * hw), z: r.cz + (v.z ? v.z * f * hd : -v.x * s * hd) };
}

// ---------------------------------------------------------------- what stands in the rooms
/** The four things a fight can be fought around: braziers, plates, plinths, pillars, as the realm has it. */
export function posts(n, i) {
  const r = hallOf(n).rooms[i], a = r.w * .27, b = r.d * .27;
  return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, z]) => ({ x: r.cx + x, z: r.cz + z }));
}
/** Everything a hand can be laid on: {k, kind, room, x, z}. */
export function fixtures(n) {
  const { rooms } = hallOf(n), out = [], put = (k, kind, room, f, s, edge) => out.push({ k, kind, room, ...spot(n, room, f, s, edge) });
  if (isRoom(n)) { // what a public room has, by the work done in it
    for (const r of rooms) {
      if (does(r, 'record')) { [-.62, 0, .62].forEach((s, j) => put(`c${j}`, 'lectern', r.i, .25, s)); put('desk', 'desk', r.i, -.1, -.96, 1.6); }
      if (does(r, 'repair')) { put('bench', 'bench', r.i, .3, -.28); put('rack', 'rack', r.i, .1, .97, 1); }
      if (does(r, 'refuge')) { put('stores', 'stores', r.i, .97, -.35, 1.1); put('book', 'desk', r.i, .2, .5); }
      if (does(r, 'rest')) put(`rest${r.i}`, 'rest', r.i, .1, .95, 1.6);
      if (does(r, 'kitchen')) { put('table', 'table', r.i, .3, -.42); put('rule', 'rule', r.i, -.3, .97, 1); }
      if (does(r, 'lent')) put('bed', 'bed', r.i, .5, -.7, 1.7);
      if (!r.i) put('out0', 'street', 0, -.98, 0, .7); else if (does(r, 'way')) put(`out${r.i}`, 'street', r.i, .98, 0, .7);
    }
    return out;
  }
  for (const r of rooms) {
    if (does(r, 'board')) put('board', 'board', r.i, .55, -.72);
    if (does(r, 'rest')) put(`rest${r.i}`, 'rest', r.i, r.i ? .1 : -.1, .95, 2.2);
    put(`out${r.i}`, r.i === ROOM_COUNT - 1 ? 'exit' : 'out', r.i, r.i === ROOM_COUNT - 1 ? 1 : -.86, r.i === ROOM_COUNT - 1 ? 0 : -.9, r.i === ROOM_COUNT - 1 ? 1.4 : 1.6);
    if (does(r, 'evidence')) put('case', 'case', r.i, does(r, 'boss') ? .96 : .2, does(r, 'boss') ? .62 : -.6, 2.2);
    if (does(r, 'puzzle')) for (const [k, f, s] of PUZZLES[n - 1].at) out.push({ k, kind: 'part', room: r.i, ...spot(n, r.i, f, s) });
  }
  put('secret', 'secret', SECRET_ROOM[n - 1], -.55, .99, 1);
  return out;
}
const SECRET_ROOM = [1, 2, 1, 2, 2, 1, 1, 1, 1, 1, 1, 2, 1, 2, 1];

// ---------------------------------------------------------------- the lie of a room
// A great room has raised walks down its two sides behind a row of pillars, something low in the middle, and a few large things
// standing about. The simulation keeps what fights off the pillars; feet go up and down the steps, the same for both.
export const WALK = .42, DAIS = .34, TREAD = .8;
const RAISED = new Set([2, 6, 9, 11, 12]);        // the halls whose middle is a platform; the others have it let into the floor
const lies = new Map();
/** {v, s, hd, hs, side: [{g, D, doors}], mid: {r, h}, pillars: [{x, z, r, g}], things: [{x, z, r, ry, k}]} in the hall's metres. */
export function lie(n, i) {
  const key = n * 8 + i; let out = lies.get(key); if (out) return out;
  const hall = hallOf(n), r = hall.rooms[i], v = inward(n, i), s = { x: v.z, z: -v.x }, hd = (v.x ? r.w : r.d) / 2, hs = (v.x ? r.d : r.w) / 2;
  const to = (o) => [(o.x - r.cx) * v.x + (o.z - r.cz) * v.z, (o.x - r.cx) * s.x + (o.z - r.cz) * s.z], from = (t, q) => ({ x: r.cx + v.x * t + s.x * q, z: r.cz + v.z * t + s.z * q });
  const fight = does(r, 'fight') || does(r, 'boss'), fixed = fixtures(n).filter((f) => f.room === i), held = [...fixed, ...(fight ? posts(n, i) : [])].map(to), doors = hall.doors.filter((_, k) => k === i || k === i - 1).map(to);
  const gap = (t, q, list = held) => list.reduce((d, [a, b]) => Math.min(d, Math.hypot(a - t, b - q)), 99);
  out = { v, s, hd, hs, side: [], mid: null, pillars: [], things: [] }; lies.set(key, out);
  if (hs >= 11.9 && hd >= 10) for (const g of [-1, 1]) {
    const D = [4.4, 4, 4.8, 3.6, 3.2, 5.2].find((d) => hs - d > 7 && held.every(([, q]) => Math.abs(q * g - (hs - d) - .4) > 1)); if (!D) continue;
    const side = { g, D, doors: doors.filter(([, q]) => q * g > hs - 1).map(([t]) => t) }; out.side.push(side);
    const count = Math.max(2, Math.round(hd * 2 / 5.6));
    for (let k = 1; k < count; k++) { const t = -hd + k * hd * 2 / count, q = g * (hs - D + .45); if (gap(t, q) > 2.3 && side.doors.every((d) => Math.abs(d - t) > 4.2)) out.pillars.push({ ...from(t, q), r: .5, g }); }
  }
  if (Math.min(hd, hs) >= 10) {
    const rad = Math.min(6.4, Math.min(hd, hs) * .38, gap(0, 0) - 1.1); if (rad > 2.6) out.mid = { r: rad, h: RAISED.has(n) ? DAIS : 0 };
    const edge = Math.min(...out.side.map((x) => hs - x.D), hs - 1);
    for (const [f, q] of [[.84, 1], [0, -1], [.84, -1], [0, 1]]) {
      const t = f * (hd - 1.6), a = q * (edge - 1.9);
      if (out.things.length < 3 && gap(t, a) > 3.5 && gap(t, a, doors) > 4.6 && doors.every(([, b]) => Math.abs(b) > hs - 1 || Math.abs(a - b) > 4) && Math.hypot(t, a) > (out.mid?.r ?? 0) + 2) out.things.push({ ...from(t, a), r: 1.35, ry: Math.atan2(-s.x * q, -s.z * q), k: out.things.length });
    }
  }
  return out;
}
/** How high the floor of a hall stands above its own level. */
export function floorAt(n, x, z) {
  const i = roomAt(n, x, z); if (i < 0) return 0;
  const r = hallOf(n).rooms[i], L = lie(n, i), t = (x - r.cx) * L.v.x + (z - r.cz) * L.v.z, q = (x - r.cx) * L.s.x + (z - r.cz) * L.s.z, up = (d) => Math.max(0, Math.min(1, d / TREAD));
  if (L.mid?.h) { const h = L.mid.h * up(L.mid.r - Math.hypot(t, q)); if (h) return h; }
  for (const a of L.side) { const e = q * a.g - (L.hs - a.D); if (e > 0) return WALK * up(e) * a.doors.reduce((m, d) => Math.min(m, up(Math.abs(t - d) - 3.4)), 1); }
  return 0;
}
hallFloor.at = (x, z) => { const a = hallAt(x, z); return floorAt(a.n, a.x, a.z); };
/** Push a body of size `pad` out of what stands in a room. */
export function clearOf(n, i, a, pad = .6) { const L = lie(n, i); for (const p of [...L.pillars, ...L.things]) { const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 1e-3, want = p.r + pad; if (d < want) { a.x = p.x + dx / d * want; a.z = p.z + dz / d * want; } } return a; }

// ---------------------------------------------------------------- the puzzles
// Each is a small pure machine: start(seed) -> state, ask(state, key) -> what the hand is shown, act(state, key, value) -> a
// line of what happened (the state is changed in place), solved(state), tell(state) -> where it stands, in words. A wrong step is always recovered
// from, in the room, without starting again. Nothing asks for a colour or a sound: marks are shapes, numbers, words.
const row = (keys, f = .35, span = 1.5) => keys.map((k, i) => [k, f, keys.length > 1 ? -span / 2 + span * i / (keys.length - 1) : 0]);
const shuffled = (list, seed) => { const a = [...list]; let s = (seed >>> 0) || 1; for (let i = a.length - 1; i > 0; i--) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Heat, messages or water sent along gates: everything in `want` must be reached and nothing in `never`. */
const flow = ({ gates, from, want, never, names, rule, good, bad, at, verb }) => ({
  rule, at: at ?? row(Object.keys(gates)),
  start: () => ({ on: {} }),
  ask: (s, k) => ({ act: `${s.on[k] ? 'Close' : 'Open'} ${verb} ${k.toUpperCase()}: ${names[gates[k][0]]} to ${names[gates[k][1]]}` }),
  act(s, k) { s.on[k] = !s.on[k]; const r = this.reach(s), hurt = never.find((x) => r.has(x)); if (hurt) { s.on[k] = false; return bad(names[hurt]); } return this.solved(s) ? good : null; },
  reach(s) { const r = new Set([from]); for (let i = 0; i < 8; i++) for (const [k, [a, b]] of Object.entries(gates)) if (s.on[k] && r.has(a)) r.add(b); return r; },
  solved(s) { const r = this.reach(s); return want.every((x) => r.has(x)); },
  tell(s) { const r = this.reach(s); return want.map((x) => `${names[x]}: ${r.has(x) ? 'reached' : 'waiting'}`).join(' · '); },
  lit(s, k) { return s.on[k] ? 1 : 0; },
});
/** Things set in their right order, each with its own evidence of when it comes. */
const order = ({ items, rule, good, wrong, verb = 'Set down', at }) => ({
  rule, at: at ?? row(items.map((x) => x[0])),
  start: (seed) => ({ show: shuffled(items.map((x) => x[0]), seed), put: [] }),
  name: (s, k) => items.find((x) => x[0] === s.show[items.findIndex((y) => y[0] === k)]),
  ask(s, k) { const it = this.name(s, k); return s.put.includes(it[0]) ? null : { title: it[1], text: it[2], options: [['take', `${verb} this ${s.put.length ? 'next' : 'first'}`]] }; },
  act(s, k) { const it = this.name(s, k); if (s.put.includes(it[0])) return null; if (items[s.put.length][0] !== it[0]) { s.put.pop(); return wrong; } s.put.push(it[0]); return s.put.length === items.length ? good : `${it[1]}. It sits right.`; },
  solved: (s) => s.put.length === items.length,
  tell: (s) => `${s.put.length} of ${items.length} in order`,
  lit(s, k) { return s.put.includes(this.name(s, k)[0]) ? 1 : 0; },
});
/** Each thing belongs under one of two heads. The seal says how many are wrong, never which. */
const sort = ({ items, heads, rule, good, seal }) => ({
  rule, at: [...items.map((_, i) => [`i${i}`, -.55 + Math.floor(i / 2) * .5, i % 2 ? .85 : -.85]), ['seal', .85, 0]],
  start: () => ({ v: {}, said: null }),
  ask: (s, k) => (k === 'seal' ? { act: seal } : { title: items[+k[1]][0], text: items[+k[1]][1], options: heads.map((h, i) => [String(i), `${s.v[k] === i ? 'Keep it under' : 'Put it under'}: ${h}`]) }),
  act(s, k, v) {
    if (k !== 'seal') { if (v !== '0' && v !== '1') return null; s.v[k] = +v; s.said = null; return null; }
    const left = items.filter((_, i) => s.v[`i${i}`] === undefined).length, bad = items.filter((it, i) => s.v[`i${i}`] !== undefined && s.v[`i${i}`] !== it[2]).length;
    s.said = left ? `${left} still to be placed.` : bad ? `${bad} ${bad === 1 ? 'is' : 'are'} under the wrong head.` : null; s.ok = !left && !bad; return s.ok ? good : s.said;
  },
  solved: (s) => !!s.ok,
  tell: (s) => s.said ?? `${Object.keys(s.v).length} of ${items.length} placed`,
  lit: (s, k) => (k === 'seal' ? +!!s.ok : s.v[k] === undefined ? 0 : 1 + s.v[k]),
});
/** Several rounds; in each, one of the things standing there is the true one, and the clue says how to know it. */
const odd = ({ rounds, keys, rule, good, wrong, verb, at }) => ({
  rule, at: at ?? row(keys),
  start: (seed) => ({ r: 0, seed }),
  show: (s, k) => { const o = rounds[Math.min(s.r, rounds.length - 1)].marks; return shuffled(o, s.seed + s.r * 7)[keys.indexOf(k)]; },
  ask(s, k) { return s.r >= rounds.length ? null : { title: rounds[s.r].clue, text: this.show(s, k), options: [['take', verb]] }; },
  act(s, k) { const r = rounds[s.r]; if (!r) return null; if (this.show(s, k) !== r.marks[0]) { s.miss = (s.miss ?? 0) + 1; return wrong; } s.r++; return s.r >= rounds.length ? good : r.then ?? 'That is the one.'; },
  solved: (s) => s.r >= rounds.length,
  tell: (s) => (s.r >= rounds.length ? 'found' : `${s.r + 1} of ${rounds.length}: ${rounds[s.r].clue}`),
  lit: (s, k) => s.r,
});

const PUZZLES = [
  // 1 The Quench Below: route the heat, keep a way for it to come home, and keep it off the walkway people use.
  flow({
    gates: { a: ['furnace', 'north'], b: ['north', 'walk'], c: ['north', 'kiln'], d: ['kiln', 'return'], e: ['furnace', 'south'], f: ['south', 'return'] },
    names: { furnace: 'the old furnace', north: 'the north duct', south: 'the south duct', walk: 'the walkway', kiln: 'the cold kiln', return: 'the return loop' },
    from: 'furnace', want: ['kiln', 'return'], never: ['walk', 'south'], verb: 'ceramic gate',
    rule: 'Six ceramic gates send heat from the old furnace. Warm the cold kiln and bring the heat back round the return loop. The walkway has people on it, and the south duct is cracked: neither may take any.',
    good: 'The kiln ticks as it warms, and the return loop runs full. The inner door lets go.',
    bad: (w) => `Steam bursts toward ${w}. The gate drops shut by itself: nothing is lost.`,
  }),
  // 2 The Uncatalogued Vault: four thawed testimonies, oldest first, told by melt and wear.
  order({
    items: [['a', 'The slate with soft edges', 'Three separate thaw lines cross it, one over another. Its corners are worn round. It tells of a valley being emptied "before the lists were kept".'], ['b', 'The twice-thawed sheet', 'Two thaw lines. The hand that wrote it mentions the slate, and says it was already old.'], ['c', 'The once-thawed letter', 'One thaw line, low down. It argues with the sheet about who was warned first.'], ['d', 'The dry copy', 'No thaw line at all. A clean copy of the letter, with one sentence missing: the one that names who was not warned.']],
    rule: 'Four testimonies were thawed and shelved without numbers. Each thaw leaves a line. Set them in the order they were written, oldest first. The dates on the labels were added later and prove nothing.',
    good: 'In order, they read as one account with a hole in it. The chamber door frees itself from the frost.', wrong: 'The shelf tips it back out, and the one before it. Look at the thaw lines.', verb: 'Shelve',
  }),
  // 3 The Silent Junction: four messages, three lines with limits; an overload only trips the breaker.
  {
    rule: 'Four calls are waiting: the infirmary weighs 3, the pass watch 2, the ferry 2, the market 1. Three lines still hold: the heavy cable bears 4, the plain cable 3, the thin one 1. Give every call a line that can bear it, then close the main breaker.',
    at: [...row(['a', 'b', 'c', 'd'], .45, 1.5), ['pull', -.35, 0]],
    need: { a: ['the infirmary', 3], b: ['the pass watch', 2], c: ['the ferry', 2], d: ['the market', 1] }, hold: [4, 3, 1], lines: ['heavy', 'plain', 'thin'],
    start: () => ({ v: { a: 2, b: 2, c: 2, d: 2 } }),
    ask(s, k) { return k === 'pull' ? { act: 'Close the main breaker' } : { act: `Move ${this.need[k][0]} (weight ${this.need[k][1]}) off the ${this.lines[s.v[k]]} line` }; },
    act(s, k) {
      if (k !== 'pull') { s.v[k] = (s.v[k] + 1) % 3; return null; }
      const load = [0, 0, 0]; for (const x in s.v) load[s.v[x]] += this.need[x][1];
      const over = load.findIndex((l, i) => l > this.hold[i]); s.ok = over < 0;
      return s.ok ? 'Four lamps rise and stay up. Somebody answers, a long way off.' : `The ${this.lines[over]} line carries ${load[over]} and bears ${this.hold[over]}. The breaker trips. Nothing burns.`;
    },
    solved: (s) => !!s.ok,
    tell(s) { return Object.keys(s.v).map((k) => `${this.need[k][0]}: ${this.lines[s.v[k]]}`).join(' · '); },
    lit: (s, k) => (k === 'pull' ? +!!s.ok : 1 + s.v[k]),
  },
  // 4 The Undertide Ledger: three basins, water only runs down until it is level, and the tide comes back if asked.
  {
    rule: 'Three basins stand in a row: sea, middle, garden. Opening a gate lets two neighbours settle level. The tide gate fills the sea basin to 8; the drain empties it. The garden needs 3 of water, and the sea basin must be left at 3 or less, or the salt comes with it.',
    at: row(['tide', 'sm', 'mg', 'drain'], .4, 1.6),
    start: () => ({ v: [0, 0, 0] }),
    ask: (s, k) => ({ act: { tide: 'Open the tide gate: the sea basin fills to 8', drain: 'Open the drain: the sea basin empties', sm: 'Open the gate between sea and middle', mg: 'Open the gate between middle and garden' }[k] }),
    act(s, k) {
      const v = s.v, mix = (a, b) => { const m = (v[a] + v[b]) / 2; v[a] = v[b] = Math.round(m * 4) / 4; };
      if (k === 'tide') v[0] = 8; else if (k === 'drain') v[0] = 0; else if (k === 'sm') mix(0, 1); else mix(1, 2);
      if (this.solved(s)) return 'Fresh water stands in the garden channel and the sea stays out. The chamber drains.';
      if (v[2] > 5) { v[2] = 0; return 'Too much at once: the garden channel spills itself dry. Nothing is broken; fill it again.'; }
      return `Sea ${v[0]}, middle ${v[1]}, garden ${v[2]}.`;
    },
    solved: (s) => s.v[2] >= 3 && s.v[0] <= 3,
    tell: (s) => `Sea ${s.v[0]} · middle ${s.v[1]} · garden ${s.v[2]}`,
    lit: (s, k) => Math.round(s.v[{ tide: 0, sm: 1, mg: 2, drain: 0 }[k]]),
  },
  // 5 The Counterweight Halls: six known loads on three pans, and the floor hangs level when they agree.
  {
    rule: 'Six loads hang from three chains, and each is stamped with its weight. Move them until the three chains carry the same. The gauges read true; the survey sheet on the wall does not.',
    w: { a: 8, b: 7, c: 6, d: 4, e: 3, f: 2 }, at: row(['a', 'b', 'c', 'd', 'e', 'f'], .35, 1.7), chains: ['left', 'middle', 'right'],
    start: () => ({ v: { a: 0, b: 0, c: 0, d: 1, e: 1, f: 2 } }),
    sums(s) { const t = [0, 0, 0]; for (const k in s.v) t[s.v[k]] += this.w[k]; return t; },
    ask(s, k) { return { act: `Move the ${this.w[k]}-stone from the ${this.chains[s.v[k]]} chain to the ${this.chains[(s.v[k] + 1) % 3]}` }; },
    act(s, k) { s.v[k] = (s.v[k] + 1) % 3; return this.solved(s) ? 'The three chains draw level, and the whole floor settles by the width of a hand.' : null; },
    solved(s) { return this.sums(s).every((t) => t === 10); },
    tell(s) { const t = this.sums(s); return `left ${t[0]} · middle ${t[1]} · right ${t[2]}`; },
    lit: (s, k) => s.v[k],
  },
  // 6 The Muted Amphitheatre: five membranes, tuned by eye to the outline cut in the sounding wall.
  {
    rule: 'Five membranes stand before the sounding wall. Their heights must match the outline cut in the wall: 2, 3, 1, 3, 2. Tightening one raises it by one and slackens the membrane to its right. At the top it drops back to nothing.',
    goal: [2, 3, 1, 3, 2], at: row(['0', '1', '2', '3', '4'], .55, 1.7),
    start: () => ({ v: [0, 1, 2, 0, 1] }),
    ask: (s, k) => ({ act: `Tighten membrane ${+k + 1} (it stands at ${s.v[k]})` }),
    act(s, k) { const i = +k; s.v[i] = (s.v[i] + 1) % 4; if (i < 4 && s.v[i + 1] > 0) s.v[i + 1]--; return this.solved(s) ? 'The outline closes. The wall hums once, so low that it is only felt, and the door swings.' : null; },
    solved(s) { return this.goal.every((g, i) => s.v[i] === g); },
    tell(s) { return `membranes ${s.v.join(' ')} · the wall ${this.goal.join(' ')}`; },
    lit: (s, k) => s.v[+k],
  },
  // 7 The Common Root: lead one shoot from light to water to a prop, and never through a bed somebody is using.
  {
    rule: 'Lead the shoot from the light well to the open junction. It may only grow to a neighbour, and it needs water before it can climb. The ward bed and the seed store are in use: it is told no there, and a root that is told no goes back a step.',
    at: [['light', -.6, 0], ['ward', -.05, -.8], ['water', -.05, 0], ['store', -.05, .8], ['prop', .45, -.45], ['trellis', .45, .45], ['open', .92, 0]],
    near: { light: ['ward', 'water', 'store', 'trellis'], water: ['light', 'ward', 'store', 'prop'], prop: ['water', 'trellis', 'ward'], trellis: ['prop', 'light', 'store', 'open'], ward: [], store: [], open: [] },
    name: { light: 'the light well', ward: 'the ward bed', water: 'the water channel', store: 'the seed store', prop: 'the leaning prop', trellis: 'the trellis', open: 'the open junction' },
    start: () => ({ p: ['light'] }),
    ask(s, k) { return s.p.includes(k) ? null : { act: `Lead the shoot to ${this.name[k]}` }; },
    act(s, k) {
      const end = s.p[s.p.length - 1]; if (s.p.includes(k)) return null;
      if (!this.near[end].includes(k)) return `${this.name[end]} does not reach that far.`;
      if (k === 'ward' || k === 'store') { if (s.p.length > 1) s.p.pop(); return 'Somebody is using that. The shoot curls back a step.'; }
      if (k === 'trellis' && !s.p.includes('prop')) return 'It sags. It needs water, and something to lean on, before it can climb.';
      s.p.push(k); return k === 'open' ? 'The shoot finds the open junction by its own way, and nobody lost a bed to it.' : null;
    },
    solved: (s) => s.p.includes('open'),
    tell(s) { return `the shoot stands at ${this.name[s.p[s.p.length - 1]]}`; },
    lit: (s, k) => +s.p.includes(k),
  },
  // 8 The Sealed Distillatory: five shape-marked flasks set in line by what the workers wrote.
  {
    rule: 'Five flasks, each marked with a shape. The workers wrote: the ring stands at neither end. The square is right beside the ring. The wave comes before the square. The triangle is last. The drop is not first. Touch a flask to change places with the one on its right.',
    shapes: ['square', 'triangle', 'drop', 'wave', 'ring'], at: row(['0', '1', '2', '3', '4'], .4, 1.6),
    start: () => ({ v: ['square', 'triangle', 'drop', 'wave', 'ring'] }),
    ask: (s, k) => ({ act: +k < 4 ? `Change the ${s.v[+k]} with the ${s.v[+k + 1]}` : `The ${s.v[4]} stands last` }),
    act(s, k) { const i = +k; if (i > 3) return null; [s.v[i], s.v[i + 1]] = [s.v[i + 1], s.v[i]]; return this.solved(s) ? 'The line runs clear from end to end. The air in the room turns, and the inner door unseals.' : null; },
    solved(s) { const at = (x) => s.v.indexOf(x), ring = at('ring'); return ring > 0 && ring < 4 && Math.abs(at('square') - ring) === 1 && at('wave') < at('square') && at('triangle') === 4 && at('drop') > 0; },
    tell: (s) => s.v.join(', '),
    lit(s, k) { return this.shapes.indexOf(s.v[+k]); },
  },
  // 9 The Chamber of Appeals: what was seen, and what was made of it.
  sort({
    items: [['"The lamp was out."', 'The night porter, asked what was in front of him.', 0], ['"She meant to leave."', 'The same porter, asked why the lamp was out.', 1], ['"Nobody decent walks at that hour."', 'A neighbour, in the margin of her statement.', 1], ['"The gate opened twice."', 'The gate tally: two notches, one night.', 0], ['"It was for his own protection."', 'The ward\'s own note, under the order that kept him in.', 1], ['"He was carrying a child."', 'Two people who do not know each other, in the same words.', 0]],
    heads: ['what was seen', 'what was made of it'], seal: 'Close the record and have it read',
    rule: 'Six statements hang in the corridor. Put each under what was seen, or under what was made of it. Then close the record. It will tell you how many are in the wrong place, and not which.',
    good: 'Read aloud, the record is half as long and twice as plain. The chamber has to hear it.',
  }),
  // 10 The Falling Meridian: stand where the near mark hides the far one, by foot and eye.
  {
    rule: 'Three pairs of marks stand in the hall: a near post and a far post. Stand on the line where the near post hides the far one, and take the sight. Three sights fix the floor. Nothing here turns or tips.',
    at: [['a', .2, -.55], ['b', .2, .55], ['c', .75, 0]],
    start: () => ({ done: [] }),
    ask: (s, k) => (s.done.includes(k) ? null : { act: 'Stand so that this post hides the far one, and take the sight', sight: true }),
    far: { a: [.95, -.95], b: [.95, .95], c: [.98, .35] },
    /** How far off the line a body stands, in metres. */
    off(n, room, k, x, z) { const e = this.at.find((q) => q[0] === k), a = spot(n, room, e[1], e[2]), b = spot(n, room, ...this.far[k]), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz), t = ((x - a.x) * dx + (z - a.z) * dz) / l; return t < .8 ? 99 : Math.abs((x - a.x) * dz - (z - a.z) * dx) / l; },
    act(s, k, v, off) { if (s.done.includes(k)) return null; if (!(off <= .6)) return off > 90 ? 'You are on the wrong side of the post.' : `The far post still shows, ${off > 2 ? 'well' : 'just'} to one side.`; s.done.push(k); return s.done.length === 3 ? 'Three sights cross in one point, and the floor stops arguing with your feet.' : 'The far post goes behind the near one. Taken.'; },
    solved: (s) => s.done.length === 3, tell: (s) => `${s.done.length} of 3 sights taken`, lit: (s, k) => +s.done.includes(k),
  },
  // 11 The Unfiled Palace: what is missing from the list is still there in the dust.
  odd({
    keys: ['a', 'b', 'c', 'd'], verb: 'This is the one that was taken away', wrong: 'No. That was never here, or never left. The room waits.',
    rounds: [
      { clue: 'The list says four chairs. Somebody sat here who was struck off it.', marks: ['Four chair marks in the dust, and a fifth, rubbed but not gone.', 'A chair, never moved. The dust lies even on the seat.', 'A rolled carpet, tied with new string.', 'A bare hook, with no dust beneath it at all.'], then: 'A fifth chair. The far wall slides, and the room is another room.' },
      { clue: 'The list says the portrait was never hung.', marks: ['A pale square on the wall, where something kept the light off.', 'A nail, bright and new, holding nothing.', 'A frame with the back still sealed.', 'A wall without a mark.'], then: 'It hung here for years. The wall slides again.' },
      { clue: 'The list says no one left by this way.', marks: ['A threshold worn hollow in the middle.', 'A door painted on plaster.', 'A bolt rusted into its socket.', 'A step with the mason\'s mark still sharp.'] },
    ],
    rule: 'The palace keeps lists, and the lists leave people out. Each time, find the trace of what the list denies. The walls move after every answer. The stair behind you never does.',
    good: 'The list is short by one person. The room stops moving: it has nothing left to hide.',
  }),
  // 12 The Inheritance Engine: which bonds are still agreed to, and nothing cut before its replacement holds.
  {
    rule: 'Five care lines run through the engine. End those nobody living has agreed to. Keep those that were agreed to. Before you end a line that still feeds somebody, join that person to the plain replacement first.',
    lines: { a: ['The ration line', 'Signed by the household, renewed last season by every name on it.', 1, 0], b: ['The blood tithe', 'Signed for children not yet born. Nobody now living has put a hand to it. It still warms the old man in bed four.', 0, 1], c: ['The night watch', 'Agreed each month, by show of hands. The last show is chalked on the wall.', 1, 0], d: ['The debt of Arel\'s line', 'The family died out. It feeds nobody, and still collects.', 0, 0], e: ['The healer\'s share', 'Taken from a girl who said no twice. Her no is filed under "pending". It feeds the infirmary lamp.', 0, 1] },
    at: [...row(['a', 'b', 'c', 'd', 'e'], .45, 1.7), ['spare', -.3, 0]],
    start: () => ({ cut: [], spare: false }),
    ask(s, k) { return k === 'spare' ? (s.spare ? null : { act: 'Join bed four and the infirmary lamp to the plain replacement' }) : s.cut.includes(k) ? null : { title: this.lines[k][0], text: this.lines[k][1], options: [['cut', 'End this line'], ['keep', 'Leave it as it is']] }; },
    act(s, k, v) {
      if (k === 'spare') { s.spare = true; return 'Plain copper, plain water, no names on it. Bed four stays warm.'; }
      if (v !== 'cut' || s.cut.includes(k)) return null;
      const [name, , living, feeds] = this.lines[k];
      if (living) return `${name} was agreed to, and not by you. The lever will not take your hand.`;
      if (feeds && !s.spare) return 'Somebody still lives on that line. The engine holds it until they are joined to something else.';
      s.cut.push(k); return this.solved(s) ? 'Three lines go slack. Two go on, because people want them to. The engine is quieter than it has ever been.' : `${name} goes slack.`;
    },
    solved: (s) => ['b', 'd', 'e'].every((k) => s.cut.includes(k)),
    tell: (s) => `${s.cut.length} ended · replacement ${s.spare ? 'joined' : 'not joined'}`,
    lit: (s, k) => (k === 'spare' ? +s.spare : s.cut.includes(k) ? 1 : 0),
  },
  // 13 The Unfinished House: painted wings, and one plain thing among them.
  odd({
    keys: ['a', 'b', 'c', 'd'], verb: 'Push here', wrong: 'Canvas. It gives under your hand and springs back. Nobody laughs.',
    rounds: [
      { clue: 'Four doors. One of them has a back.', marks: ['It throws a shadow on the boards.', 'Its handle is painted, with a painted shine.', 'Its frame is thinner than your finger.', 'Lit from the left, in a room lit from the right.'], then: 'Wood, and a hinge. Behind it, another set.' },
      { clue: 'Four windows. One of them has weather in it.', marks: ['The sill is damp.', 'The same bird, in the same place, both times you look.', 'The curtain hangs still. It is drawn with a brush.', 'Sky down to the floor, and no glass.'], then: 'Cold air. Behind it, the last set.' },
      { clue: 'Four walls of a house somebody was promised.', marks: ['Bare boards, a carpenter\'s pencil, and a name.', 'A garden in flower in midwinter.', 'A family waving, with one face unfinished.', 'Gold leaf over nothing.'] },
    ],
    rule: 'The wings are painted to be believed. In each set one thing is real. Look for what paint does not do: a shadow, the weather, a mark made by someone working. The way out behind you is never painted.',
    good: 'Under the last set is the house itself: never built, drawn in pencil, and owed.',
  }),
  // 14 The Returned Mile: the bay comes round again, and something in it is not as it was.
  odd({
    keys: ['a', 'b', 'c', 'd'], verb: 'This has changed', wrong: 'No. That is how it always was. The bay comes round again, and you lose nothing by it.',
    at: [['a', -.1, -.8], ['b', .2, .8], ['c', .5, -.8], ['d', .8, .8]],
    rounds: [
      { clue: 'First time round. One of these was not so a moment ago.', marks: ['The lantern has burned down by a finger.', 'The jack stands under the third wheel, as the sheet says.', 'The coat hangs on its peg.', 'The clock says what it has always said.'], then: 'The bay comes round. You are at its door again.' },
      { clue: 'Second time round. Somebody has been here.', marks: ['A wet boot print, pointing out.', 'The lantern, as you left it.', 'The jack, as the sheet says.', 'The coat, on its peg.'], then: 'The bay comes round. Someone is calling, ahead, and it is not an echo.' },
      { clue: 'Third time round. An echo says the same thing twice. Who does not?', marks: ['"Who is that? Who is there?"', '"Mind the third wheel." "Mind the third wheel."', '"All aboard for the terrace." "All aboard for the terrace."', '"Nearly mended." "Nearly mended."'] },
    ],
    rule: 'This stretch of road happens over and over. Each time round, one thing in the bay is truly new. Find it, and the road goes on a little. There is no clock on you. Take as long as you like.',
    good: 'The road goes on. Ahead there is a light in the shelter, and people in it.',
  }),
  // 15 The Idle Assembly: a machine made safe in the order that keeps hands.
  order({
    items: [['a', 'Clear the lane', 'People first. Nobody stands on a belt that anyone means to touch.'], ['b', 'Stop the drive', 'The red bar. With nobody on the belt, it may be stopped without throwing anyone.'], ['c', 'Hang the lock', 'A lock with your own name on it. A stopped drive is not a locked one: anyone could start it.'], ['d', 'Let the press down', 'The ram is still up, and it weighs as much as a house. It comes down on its block, and not before the lock is on.'], ['e', 'Try the start bar', 'Press it, and nothing should happen. That is how you know.']],
    rule: 'Make the line safe before the control room. Five steps, in the order that keeps hands. Each plate says what it is for, and that is enough to know what must come before it.',
    good: 'You press the start bar. Nothing happens. It is the best sound this room has made in years.', wrong: 'A pawl drops and the last step undoes itself. Nobody is hurt. Think of who is standing where.', verb: 'Do',
  }),
];
export const puzzleOf = (n) => PUZZLES[n - 1];

// ---------------------------------------------------------------- the words
// [name, guardian, creature, the hall's rule in a fight, secret name, where, secret text, steward's words, evidence, [choice, what it does, standing] x2, after the fight]
const D = (name, boss, mob, title, how, secret, found, board, proof, a, b, yields) => ({ name, boss, mob, title, how, secret, found, board, proof, choices: [a, b], yields });
export const DUNGEONS = [
  D('The Quench Below', 'The Furnace Witness', 'furnace-wyrm-vahl', 'The floor vents', 'Steam comes up through every other lane of the floor, then through the ones between. Stand on a lane that has just blown.',
    'Stapled Cistern', 'Behind the plate a dry cistern. Stapled inside the door: two tallies of the safety fund for the same year. The seal on the larger one is older.',
    'A maintenance complex under the rim. Hazards: steam, deep water, one pressure automaton that still keeps its post. Anyone may leave by any ladder. What you have opened stays open for you.',
    'The safety fund paid for a second relief valve. The valve was never fitted. The signature is from the council, the protest is from the kiln crews, and both are here.',
    ['publish', 'Post both pages in the cistern forum', 2], ['crews', 'Give them to the kiln crews, who asked first', 1], 'The automaton lowers its arms and lets its pressure go. Behind the plate a small civic seal still turns. You leave it turning.'),
  D('The Uncatalogued Vault', 'The Unthawing Custodian', 'glacier-librarian', 'The cold breath', 'A cold breath crosses the room. Stand close to a lit brazier before it comes. One of the four is always out.',
    'Unnumbered Alcove', 'A shelf between 40 and 41. Its index card joins two witnesses who were always filed as disagreeing. They were describing the two sides of one hill.',
    'Open stacks, then closed ones. Hazards: cold, a trolley that still moves, and a keeper who will not let go of the keys. She is a person, and she is not to be killed.',
    'The custodian is Sera Pell. She stayed when the vault was sealed, and has answered no one since. The testimonies were sealed because they name who was not warned.',
    ['open', 'Open the shelf to anyone who was named in it', 2], ['sealed', 'Let those named decide, one by one', 1], 'The ice comes off her hands first. Sera Pell sits down on the steps and asks what year it is. Somebody brings a blanket.'),
  D('The Silent Junction', 'The Unanswered Circuit', 'thunderhead-colossus', 'Live floor', 'The charge runs across the whole floor. Stand on a grounded plate. The plate with the broken ring does not hold.',
    'Dead Letter Deck', 'Routing slips, never sent. On the night of the blackout somebody here asked four times for permission to warn the pass. The official account says nobody was on shift.',
    'A dispatch station that stopped answering. Hazards: live cable, tripping breakers, one bound storm. Cut what must be cut, and leave the infirmary its line.',
    'The blackout was ordered. The order says "to protect the relays". The slips say who was on the other end.',
    ['read', 'Read the slips out on every line that works', 2], ['families', 'Take them to the families at the pass first', 1], 'The circuit opens, loop by loop. What was bound in it goes up through the anchor stair, and the essential lamp stays lit.'),
  D('The Undertide Ledger', 'The Debt Leviathan', 'abyssal-maw', 'The tide', 'The water rises over the floor. Get up on a plinth and wait for it to draw back. One plinth is always under.',
    'Dry Ledger Niche', 'A service hatch above the tide mark. In it, three amendments to the relief contract, each signed on a night when the other party was under water.',
    'Records are kept below high water, which tells you something. Hazards: tide, sluices, one estuary guardian shut in with the contracts. It wants the corridor, not you.',
    'The relief was a loan. The people who took it were told so after the flood, in a footnote.',
    ['void', 'File the amendments as void, and say why', 2], ['rewrite', 'Call both sides to write the terms again', 1], 'The leviathan finds the gate open and the water level on both sides. It goes out slowly, and the gate does not touch it.'),
  D('The Counterweight Halls', 'The Buried Adjudicator', 'geode-titan', 'Falling loads', 'Loads come down where you stand, and where you stood. Keep walking, and never into the shadow of the next one.',
    'False Plumb Room', 'An old benchmark, a hand lower than the survey says. Every load sheet upstairs was drawn from the wrong floor, and somebody knew: the chalk note is dated.',
    'The terraces above hang from these chains. Hazards: falling loads, bad gauges, a judge of stone that will not hear a new weight. The workers\' shelter is always open.',
    'The load survey was altered to let one more terrace be sold. The terrace is lived in. The chains are not rated for it.',
    ['props', 'Close the terrace until it is propped', 2], ['move', 'Show the people who live there, and let them choose', 1], 'The adjudicator sets down what it was holding, a stone at a time, in three equal piles.'),
  D('The Muted Amphitheatre', 'The Perfect Chorus', 'hollow-chorus', 'The held note', 'One long note crosses the stage. Put a sounding board between you and the singers. They are willing people, and they are tired.',
    'Behind the Sounding Wall', 'A speaking tube, packed with felt. Someone pulled half of it out. Names are scratched inside, and next to each the day it was last allowed to speak.',
    'The quiet side is for anyone who needs it. Hazards: pressure waves, a stage that will not let the song end. The singers chose to be here. Nobody is to be struck down.',
    'The mute order was for one evening. It was renewed every evening since, by a clerk who was never told to stop.',
    ['end', 'End the order tonight, and say so aloud', 2], ['quiet', 'Keep one quiet hour, chosen by those who need it', 1], 'The note breaks. One singer laughs, out of breath. They sit down on the edge of the stage, and someone passes water along.'),
  D('The Common Root', 'The Unending Orchard', 'elder-graft-behemoth', 'Running roots', 'Roots run out from the middle in straight lines, then again between those lines. Step across once, not twice.',
    'Unjoined Root Chamber', 'A hand-sized wheel, grown over: the disconnect. Beside it the vote to extend the root, with more names on it than the village had people.',
    'The root feeds the ward above. Hazards: fast growth, closed beds, an orchard that was never asked to stop. Every line has a hand disconnect. Learn where it is first.',
    'The root was run under four farms. Two were asked. One said no. Their wells are on it now.',
    ['stop', 'Turn the disconnect for the farm that said no', 2], ['ask', 'Ask all four again, and keep the wells until they answer', 1], 'The orchard stops reaching. Leaves come down in the still air, like the end of a long day.'),
  D('The Sealed Distillatory', 'The Patient Still', 'mother-of-vials', 'Haze', 'Haze lies where it falls, and stays. Move to clean ground early, and keep a way out behind you.',
    'Bypassed Sample Box', 'A dry cabinet of sample flasks, each marked "not run". The dates match the days the fen was declared clean.',
    'Wash in, wash out. Hazards: haze, old glass, a still that has gone on working since the last shift left. The clean side is always to your left as you go in.',
    'The treatment was skipped on eleven days. The workers wrote it down each time. The reports say "no change".',
    ['post', 'Post the eleven days on the fen gate', 2], ['test', 'Test the wells first, then post what is true', 1], 'The still runs down. The last drop hangs for a while, and does not fall.'),
  D('The Chamber of Appeals', 'The Unblinking Witness', 'seraph-last-light', 'The gaze', 'The Witness looks out across the floor. Stand in the shadow of a pillar until it has looked. Shade is allowed here.',
    'Shadow of the Petition Wall', 'In the recess behind the wall, every correction a witness ever asked for, filed face down. They are in better order than the verdicts.',
    'A court that stayed in session. Hazards: light, and a ward intelligence that cannot tell looking from judging. You may ask for a break at any bench.',
    'The ward kept him in "for his protection" for two years. Nothing in the record says from whom.',
    ['lift', 'Lift the order, and give him the record', 2], ['hear', 'Reopen the hearing, with him in the room', 1], 'Six petals fold. The Witness looks down for the first time, and the room is only a room.'),
  D('The Falling Meridian', 'The Unmoored Atlas', 'gravemass', 'Two pulls', 'First the ground near the middle drops, then the ground around it. Stand out, then step in. The floor never turns.',
    'Second Baseline Niche', 'An old sight line, left off the chart. It runs through nine houses. The model was fitted without them, and it has been falling toward them since.',
    'Instruments on the mainland side, platforms beyond. Hazards: a drifting weight that is alive. The floor stays level, and the view stays still, whatever else moves.',
    'The calibration failed, and the failure was filed as an "outlier". The outlier is a street.',
    ['chart', 'Draw the street on the chart, and stop the run', 2], ['warn', 'Warn the street tonight, and argue tomorrow', 1], 'The Atlas finds the three sights and hangs still between them. Small stones settle round it like birds.'),
  D('The Unfiled Palace', 'The Nameless Bailiff', 'absent-magistrate', 'The one way left', 'Three quarters of the floor are struck off at once. Find the quarter with a footprint in it. Somebody stood there before you.',
    'Unclaimed Stair', 'A service stair, swept every day by someone who signs no book. On the wall, the one rule that matters: a judgment with no name on it binds no one.',
    'The palace is open to the public. Hazards: rooms that are moved while you are in them, and a bailiff with no orders. The service stair does not move.',
    'The judgment has a date, a seal and a sentence, and no name. It has been carried out every year on whoever was nearest.',
    ['strike', 'Strike the judgment, by its own rule', 2], ['name', 'Find the name first, so it can be answered', 1], 'The bailiff reads the page twice. Then it takes off the chain of office, folds it, and looks for somewhere to put it.'),
  D('The Inheritance Engine', 'The First Creditor', 'crimson-rite', 'The mark of debt', 'A mark is laid on you, and it will fall where you stand. Carry it to a name stone. Each stone takes one.',
    'Unrenewed Chamber', 'Agreements that ran out, kept with those still wanted. Someone has gone through them with two inks: one for "was made to", one for "said yes".',
    'Care is given here, and it is asked for first. Hazards: binding marks, old terms, a champion who believes them. He is living. He is to be stopped, not ended.',
    'The engine takes from people who never agreed, to keep people who never asked where it came from.',
    ['end', 'End every line that no living hand has signed', 2], ['tell', 'Tell those who are kept by it, and let them answer', 1], 'The creditor puts the ledger down. He is an old man, and out of breath. He asks if bed four is still warm. It is.'),
  D('The Unfinished House', 'The Audience of One', 'audience-of-one', 'Four performances', 'Blows come from all four mirrors, and only one is real. The real one throws a shadow on the boards.',
    'The Unpainted Door', 'Behind the donor wall, a plain door, and on its back the plans: thirty-one homes, cancelled the week the gold leaf was ordered.',
    'The entrance stays where it is. Hazards: painted rooms, loud light, a patron who needs to be watched. Ask for plain surfaces at the desk and you will have them.',
    'The money for the homes went into the set of the homes.',
    ['build', 'Hand the plans to the carpenters', 2], ['show', 'Hang the plans on stage, and let the town see', 1], 'The screens fold themselves away. An embarrassed person in very good shoes is standing in an empty room.'),
  D('The Returned Mile', 'The Final Schedule', 'final-schedule', 'What you just did', 'Blows land where you were a moment ago, and a moment ago again. Do not turn back on your own steps.',
    'Unstruck Minute Room', 'Two rows of marks on the wall: one for every time the call was played back, and one, much shorter, for every time it was answered by someone new.',
    'This stretch of road repeats. Hazards: your own past steps, a marshal who will not close the day. People are in the shelter. They are not echoes.',
    'The accident was reported on time. The report was held so that the timetable would balance. The people in the shelter are in the report.',
    ['stop', 'Stop the schedule until they are out', 2], ['amend', 'Write the lost hour into the schedule, for good', 1], 'The marshal looks at the watch, then closes it. "Late," he says, and it sounds like relief.'),
  D('The Idle Assembly', 'The Perfect Executor', 'bulwark-prime', 'The presses', 'The presses come down in order, lane after lane, from one side to the other. Walk against them, through the lane that has just struck.',
    'Manual Override Cell', 'A sealed inspection room. The stop bars from the whole line are in it, in a crate, with a receipt: "removed at the request of output".',
    'The line is stopped. It is not safe. Hazards: belts, presses, a controller that is still keeping its numbers. Lock it before you trust it.',
    'The right to stop the line was taken out of every worker\'s hands in one night shift. The crate proves it.',
    ['return', 'Put the stop bars back, every one', 2], ['vote', 'Let the shift vote on who holds them', 1], 'The controller counts to the end of its order, finds zero, and powers down one light at a time.'),
];
export const dungeonOf = (n) => DUNGEONS[n - 1];
export const oathOf = (n) => OATHS[n - 1].id;
/** The saga places these doors stand beside: [site key, metres aside]. */
export const DOOR_SITES = ['quench', 'vault', 'junction', 'sluice', 'counter', 'amphi', 'orchard', 'still', 'appeals', 'fall', 'palace', 'engine', 'house', 'loop', 'idle'];
export const LEVEL = 4; // the level a first visit is made for; the foes follow the company's own
