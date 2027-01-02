// The public cars of the covenant roads. The transport record (p2-route-01-AA-BB) names a grounded storm relay carrier on four
// roads and a wound road vehicle on four more; each has one car that goes to and fro by the clock. Where a car is follows from
// server time and the closed roads, as the carts do (shared/trade.js), so everybody sees the same one. Riding: shared/sim/coach.js.
import { ROADS, GATE, isClosed } from './trade.js';
import { OATH_BY_ID } from './oaths.js';

/** m/s, a mount's gallop and no more; coins (the record asks 2 to 4); ms at each end; s to gather way; m from ground to floor. */
export const COACH = Object.freeze({ pace: 14, fare: 3, stand: 45000, ramp: 5, floor: .8, reach: 5 });
const KIND = { relay: ['oath-02:oath-03', 'oath-03:oath-05', 'oath-03:oath-06', 'oath-03:oath-09'], spring: ['oath-11:oath-14', 'oath-12:oath-14', 'oath-13:oath-14', 'oath-14:oath-15'] };
export const COACH_NAME = Object.freeze({ relay: 'relay car', spring: 'wound car' });
export const LINES = Object.freeze(Object.entries(KIND).flatMap(([kind, keys]) => keys.map((key) => ROADS.find((r) => r.key === key)).map((r) => ({ kind, r }))).map(({ kind, r }, n) => {
  const A = OATH_BY_ID[r.a].center, B = OATH_BY_ID[r.b].center, L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, run = L - 2 * GATE;
  const drive = (run / COACH.pace + COACH.ramp) * 1000;
  return Object.freeze({ n, kind, key: r.key, name: r.name, a: r.a, b: r.b, x: A[0] + ux * GATE, z: A[1] + uz * GATE, ux, uz, run, yaw: Math.atan2(ux, uz), half: COACH.stand + drive, shift: n * 23000 });
}));
/** How far it has come after s seconds: it gathers way, keeps it, and slows for the far gate. */
function along(run, s) {
  const r = COACH.ramp, v = COACH.pace, T = run / v + r; s = Math.max(0, Math.min(T, s));
  return s < r ? v * s * s / (2 * r) : s > T - r ? run - v * (T - s) ** 2 / (2 * r) : v * (s - r / 2);
}
/**
 * Where the car of a line is at time t. `leg` counts its journeys, `to` is the realm it goes to next, `wait` the ms until it
 * leaves (0 on the way), `left` the ms until it arrives. A car does not set out on a broken road: it stands at its first gate.
 */
export function coachAt(line, t, closed, out = {}) {
  const leg = Math.floor((t - line.shift) / line.half), start = leg * line.half + line.shift, gone = t - start, back = ((leg % 2) + 2) % 2 === 1;
  const shut = isClosed(closed, line.key, start + COACH.stand) || (gone < COACH.stand && isClosed(closed, line.key, t)), d = shut ? 0 : along(line.run, (gone - COACH.stand) / 1000), m = back && !shut ? line.run - d : d;
  out.x = line.x + line.ux * m; out.z = line.z + line.uz * m; out.leg = leg; out.shut = shut; out.back = back; out.to = back && !shut ? line.a : line.b; out.m = m;
  out.wait = Math.max(0, COACH.stand - gone); out.left = line.half - gone; out.moving = !shut && gone > COACH.stand; return out;
}
