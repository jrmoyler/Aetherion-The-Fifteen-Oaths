// The public cars of the covenant roads. The transport record (p2-route-01-AA-BB) names a grounded storm relay carrier on four
// roads and a wound road vehicle on four more; each has one car that goes to and fro by the clock. Where a car is follows from
// server time and the closed roads, as the carts do (shared/trade.js), so everybody sees the same one. Riding: shared/sim/coach.js.
import { ROADS, GATE, isClosed } from './trade.js';
import { OATH_BY_ID } from './oaths.js';
import { heightAt, waterLevelAt } from './terrain.js';

/** m/s, a mount's gallop and no more; coins (the record asks 2 to 4); ms at each end; s to gather way; m from ground to floor. */
export const COACH = Object.freeze({ pace: 14, fare: 3, stand: 45000, ramp: 5, floor: .8, reach: 5 });
const KIND = { relay: ['oath-02:oath-03', 'oath-03:oath-05', 'oath-03:oath-06', 'oath-03:oath-09'], spring: ['oath-11:oath-14', 'oath-12:oath-14', 'oath-13:oath-14', 'oath-14:oath-15'] };
export const COACH_NAME = Object.freeze({ relay: 'relay car', spring: 'wound car', sea: 'coast ferry', inlet: 'inlet ferry', punt: 'marsh barge', lift: 'cable cabin', ballast: 'ballast platform' });
const CARS = Object.entries(KIND).flatMap(([kind, keys]) => keys.map((key) => ROADS.find((r) => r.key === key)).map((r) => ({ kind, r }))).map(({ kind, r }, n) => {
  const A = OATH_BY_ID[r.a].center, B = OATH_BY_ID[r.b].center, L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, run = L - 2 * GATE;
  const drive = (run / COACH.pace + COACH.ramp) * 1000;
  return Object.freeze({ n, kind, key: r.key, name: r.name, a: r.a, b: r.b, pace: COACH.pace, fare: COACH.fare, stand: COACH.stand, floor: COACH.floor, reach: COACH.reach, x: A[0] + ux * GATE, z: A[1] + uz * GATE, ux, uz, run, yaw: Math.atan2(ux, uz), half: COACH.stand + drive, shift: n * 23000 });
});
/**
 * What goes where no cart can: three boats, a cable lift with a cabin at each end, and a platform that floats on ballast. Each
 * serves one realm, runs on the same clock as the cars, and only ever saves a walk: every landing is reached on foot as well.
 * A, B: the landing, where people stand, and the way the vessel leaves it. bend: how far a boat holds that course, in m.
 */
const CROSSINGS = [
  { kind: 'sea', oath: 'oath-15', name: 'Coast route', ends: ['the north beach', 'the south beach'], A: [1670, -1870, .707, -.707], B: [2182, -1366, .383, -.924], bend: 179, pace: 9, fare: 4 },
  { kind: 'inlet', oath: 'oath-01', name: 'Inlet crossing', ends: ['the south shore', 'the east shore'], A: [-1970, 878, 0, -1], B: [-1823, 815, -.707, -.707], bend: 39, pace: 6, fare: 2 },
  { kind: 'punt', oath: 'oath-08', name: 'Marsh channel', ends: ['the east bank', 'the west bank'], A: [-708, -894, -.707, -.707], B: [-942, -912, .707, .707], bend: 58, pace: 4.5, fare: 2 },
  { kind: 'lift', oath: 'oath-06', name: 'Cliff cable', ends: ['the lower station', 'the upper station'], A: [710, 1520], B: [506.7, 1604.2], side: 1.9, pace: 6, fare: 2 },
  { kind: 'lift', oath: 'oath-06', name: 'Cliff cable', ends: ['the lower station', 'the upper station'], A: [710, 1520], B: [506.7, 1604.2], side: -1.9, pace: 6, fare: 2, far: true },
  { kind: 'ballast', oath: 'oath-10', name: 'Observatory ballast', ends: ['the lower dock', 'the upper dock'], A: [2222, 566], B: [2342, 566], side: 0, pace: 4, fare: 4 },
];
const OFF = 6, STEPS = 80, HANG = Object.freeze({ lift: [.35, 9, 26], ballast: [.4, 3, 18] }); // m a boat lies off its landing; floor at a dock, height gained past it, over how many m
/** A boat's course as points a few metres apart: [x, z, metres so far]. */
function course({ A, B, bend }) {
  const p = [[A[0] + A[2] * OFF, A[1] + A[3] * OFF]], out = []; p[3] = [B[0] + B[2] * OFF, B[1] + B[3] * OFF]; p[1] = [p[0][0] + A[2] * bend, p[0][1] + A[3] * bend]; p[2] = [p[3][0] + B[2] * bend, p[3][1] + B[3] * bend];
  for (let i = 0, d = 0; i <= STEPS; i++) { const t = i / STEPS, s = 1 - t, [x, z] = [0, 1].map((j) => s * s * s * p[0][j] + 3 * s * s * t * p[1][j] + 3 * s * t * t * p[2][j] + t * t * t * p[3][j]); if (i) d += Math.hypot(x - out[i - 1][0], z - out[i - 1][1]); out.push([x, z, d]); }
  return out;
}
export const LINES = Object.freeze([...CARS, ...CROSSINGS.map((c, i) => {
  const n = CARS.length + i, boat = !!c.bend, path = boat ? course(c) : null, L = Math.hypot(c.B[0] - c.A[0], c.B[1] - c.A[1]), ux = (c.B[0] - c.A[0]) / L, uz = (c.B[1] - c.A[1]) / L, run = boat ? path[STEPS][2] : L;
  const stand = 30000, drive = (run / c.pace + COACH.ramp) * 1000, half = stand + drive;
  return Object.freeze({ n, kind: c.kind, key: `${c.kind}:${n}`, name: c.name, a: c.oath, b: c.oath, ends: c.ends, boat, path, pace: c.pace, fare: c.fare, stand, floor: boat ? .55 : 0, reach: boat ? 8 : 5,
    x: boat ? path[0][0] : c.A[0] - uz * c.side, z: boat ? path[0][1] : c.A[1] + ux * c.side, ux, uz, run, yaw: Math.atan2(ux, uz), half, shift: n * 23000 + (c.far ? half - 23000 : 0),
    land: boat ? [[c.A[0], c.A[1]], [c.B[0], c.B[1]]] : [[c.A[0] - ux * 4, c.A[1] - uz * 4], [c.B[0] + ux * 4, c.B[1] + uz * 4]] });
})]);
/** Every landing and station, with the room it needs, and the cleared way under the cable: nothing else may stand there. */
export const LANDINGS = Object.freeze(LINES.filter((l) => l.ends && !(l.kind === 'lift' && LINES[l.n - 1].kind === 'lift')).flatMap((l) => l.land.map(([x, z], i) => ({ line: l, end: i, x, z, r: 6 }))));
/** The way a line goes, in the words a rider reads. */
export const endName = (l, back) => (l.ends ? l.ends[back ? 0 : 1] : OATH_BY_ID[back ? l.a : l.b].name.replace(/^The /, 'the '));
const ground = new Map(), high = (x, z) => { const k = `${x},${z}`; if (!ground.has(k)) ground.set(k, heightAt(x, z)); return ground.get(k); };
/** Where a line is m metres from its first end: the place, the way it points and, off the road, the height of its floor. */
export function wayAt(l, m, out = {}) {
  if (l.path) {
    const P = l.path; let i = Math.min(STEPS - 1, Math.floor(m / l.run * STEPS)); while (i > 0 && P[i][2] > m) i--; while (i < STEPS - 1 && P[i + 1][2] < m) i++;
    const a = P[i], b = P[i + 1], t = Math.max(0, Math.min(1, (m - a[2]) / (b[2] - a[2]))), way = (k) => { const p = P[Math.max(0, k - 1)], q = P[Math.min(STEPS, k + 1)]; return [q[0] - p[0], q[1] - p[1]]; }, u = way(i), v = way(i + 1), dx = u[0] + (v[0] - u[0]) * t, dz = u[1] + (v[1] - u[1]) * t, d = Math.hypot(dx, dz);
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.ux = dx / d; out.uz = dz / d; out.yaw = Math.atan2(dx, dz); out.y = waterLevelAt(out.x, out.z) + l.floor;
  } else {
    out.x = l.x + l.ux * m; out.z = l.z + l.uz * m; out.ux = l.ux; out.uz = l.uz; out.yaw = l.yaw; const H = HANG[l.kind];
    if (H) { const t = m / l.run, s = Math.min(1, Math.min(m, l.run - m) / H[2]), h0 = high(l.x, l.z), h1 = high(l.x + l.ux * l.run, l.z + l.uz * l.run); out.y = h0 + (h1 - h0) * t + H[0] + H[1] * s * (2 - s); } else out.y = null;
  }
  return out;
}
/** How far it has come after s seconds: it gathers way, keeps it, and slows for the far gate. */
function along(run, s, v) {
  const r = COACH.ramp, T = run / v + r; s = Math.max(0, Math.min(T, s));
  return s < r ? v * s * s / (2 * r) : s > T - r ? run - v * (T - s) ** 2 / (2 * r) : v * (s - r / 2);
}
/**
 * Where the car of a line is at time t. `leg` counts its journeys, `to` is the realm it goes to next, `wait` the ms until it
 * leaves (0 on the way), `left` the ms until it arrives. A car does not set out on a broken road: it stands at its first gate.
 */
export function coachAt(line, t, closed, out = {}) {
  const leg = Math.floor((t - line.shift) / line.half), start = leg * line.half + line.shift, gone = t - start, back = ((leg % 2) + 2) % 2 === 1;
  const shut = isClosed(closed, line.key, start + line.stand) || (gone < line.stand && isClosed(closed, line.key, t)), d = shut ? 0 : along(line.run, (gone - line.stand) / 1000, line.pace), m = back && !shut ? line.run - d : d;
  wayAt(line, m, out); out.leg = leg; out.shut = shut; out.back = back; out.to = back && !shut ? line.a : line.b; out.m = m;
  out.wait = Math.max(0, line.stand - gone); out.left = line.half - gone; out.moving = !shut && gone > line.stand; return out;
}
