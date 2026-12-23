// Locomotion blend space and small numeric helpers for the animation graph. Pure functions (no three.js).
//
// The base layer is a 2D blend: forward gaits (idle → walk → run → sprint by speed) mixed with backpedal and the
// two strafes by travel direction in character space. Every gait clip is driven from ONE shared foot phase, so
// changing speed or direction never restarts a step: phase 0 is the left heel strike in every clip (measured from
// the skeleton by anim-analysis.js).
import { GAIT_SPEED } from './character/locomotion.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth01 = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent exponential approach. */
export const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
/** Move `cur` toward `target` by at most `step`. */
export const approach = (cur, target, step) => (cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step));

/** Speed weights over idle / walk / run / sprint (sum 1). Missing gaits hand their share to the nearest present. */
export function gaitWeights(speed, has = () => true, nominal = GAIT_SPEED) {
  const out = { idle: 0, walk: 0, run: 0, sprint: 0 };
  const pts = ['walk', 'run', 'sprint'].filter(k => has(k)).map(k => [k, nominal[k]]);
  const s = Math.max(0, speed);
  if (!pts.length) { out.idle = 1; return out; }
  // Idle hands over to the first gait early so the first step starts with the stick, not at full walk speed.
  const idleEdge = Math.min(0.9, pts[0][1] * 0.45);
  if (s <= idleEdge) { const k = smooth01(s / Math.max(1e-3, idleEdge)); out.idle = 1 - k; out[pts[0][0]] = k; return out; }
  if (s <= pts[0][1]) { out[pts[0][0]] = 1; return out; }
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, va] = pts[i], [b, vb] = pts[i + 1];
    if (s <= vb) { const k = (s - va) / Math.max(1e-3, vb - va); out[a] = 1 - k; out[b] = k; return out; }
  }
  out[pts[pts.length - 1][0]] = 1;
  return out;
}

/**
 * Direction weights from the travel vector in character space (forward, lateral ∈ [-1,1], +lateral = left).
 * cos² weighting sums to 1 on the unit circle. Missing clips fold into the forward group.
 */
export function directionWeights(forward, lateral, has = () => true) {
  const len = Math.hypot(forward, lateral);
  if (len < 1e-4) return { fwd: 1, back: 0, left: 0, right: 0 };
  const f = forward / len, l = lateral / len;
  const out = { fwd: f > 0 ? f * f : 0, back: f < 0 ? f * f : 0, left: l > 0 ? l * l : 0, right: l < 0 ? l * l : 0 };
  if (!has('backpedal')) { out.fwd += out.back; out.back = 0; }
  if (!has('strafe_l')) { out.fwd += out.left; out.left = 0; }
  if (!has('strafe_r')) { out.fwd += out.right; out.right = 0; }
  return out;
}

/**
 * Full locomotion weight table {clip: weight} for speed / direction / turning, plus the playback rates.
 * `turn` 0..1 blends a stepping-in-place walk when the character pivots without travelling.
 */
export function locomotionWeights({ speed = 0, forward = 1, lateral = 0, combat = 0, turn = 0 }, has = () => true, nominal = GAIT_SPEED) {
  const g = gaitWeights(speed, has, nominal);
  const moving = 1 - g.idle;
  const d = directionWeights(forward, lateral, has);
  const w = {};
  const add = (k, v) => { if (v > 1e-4) w[k] = (w[k] ?? 0) + v; };
  // Standing: idle / idle_combat; in-place pivots step on the walk cycle.
  const stand = g.idle * (1 - turn);
  const idleC = has('idle_combat') ? clamp(combat, 0, 1) : 0;
  add('idle', stand * (1 - idleC)); add('idle_combat', stand * idleC);
  add(has('walk') ? 'walk' : 'idle', g.idle * turn);
  // Travelling: the forward group carries its gait mix, the side/back clips carry the rest.
  add('walk', moving * d.fwd * g.walk / Math.max(1e-4, moving));
  add('run', moving * d.fwd * g.run / Math.max(1e-4, moving));
  add('sprint', moving * d.fwd * g.sprint / Math.max(1e-4, moving));
  add('backpedal', moving * d.back); add('strafe_l', moving * d.left); add('strafe_r', moving * d.right);
  // Normalise (guards rounding and folded clips).
  let sum = 0; for (const k in w) sum += w[k];
  if (sum > 0) for (const k in w) w[k] /= sum;
  return w;
}

/** Playback rate for a gait clip at `speed` (stride matching), bounded so feet never blur or crawl. */
export function gaitRate(clip, speed, nominal = GAIT_SPEED) {
  const n = nominal[clip];
  if (!n) return 1;
  return clamp(speed / n, 0.55, nominal.quickest ?? 1.7);
}

/** Cycles per second of the shared phase: the weighted stride frequency of the active gait clips. */
export function phaseRate(weights, durations, speed, turnRate = 0, nominal = GAIT_SPEED) {
  let num = 0, den = 0;
  for (const k in weights) {
    const dur = durations[k];
    if (!dur || !nominal[k]) continue;
    num += weights[k] * gaitRate(k, Math.max(speed, turnRate), nominal) / dur; den += weights[k];
  }
  return den > 0 ? num / den : 0;
}

/** Critically damped scalar spring (used for leans, reactions, IK offsets). */
export class Spring {
  constructor(stiffness = 120, damping = null) { this.k = stiffness; this.c = damping ?? 2 * Math.sqrt(stiffness); this.x = 0; this.v = 0; }
  step(target, dt) {
    const h = Math.min(dt, 1 / 30); let n = Math.max(1, Math.ceil(dt / h));
    const s = dt / n;
    while (n--) { const a = this.k * (target - this.x) - this.c * this.v; this.v += a * s; this.x += this.v * s; }
    return this.x;
  }
  kick(v) { this.v += v; }
  reset(x = 0) { this.x = x; this.v = 0; }
}

/**
 * Retime a blow without moving its contact: into the wind-up quickly, hang there, then snap through. The clip still
 * passes `contact` at exactly that instant, so the damage number, the sound and the blade agree as before.
 */
export function windup(t, contact, amount) {
  if (!(contact > 0.08) || t <= 0 || t >= contact || !amount) return t;
  const u = t / contact;
  return contact * (u + amount * Math.sin(u * Math.PI * 2) / (Math.PI * 2));
}
