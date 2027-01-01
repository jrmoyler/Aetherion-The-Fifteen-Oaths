import { bodyMotion, maulMotion } from './signature-flight.js';
import { lungeCurve } from './anim-moves.js';
// Body-level hit reactions layered on top of the skeletal animation, presentation only:
// knockback lean + squash on hits, the forward lunge of melee strikes (actor._lunge, see anim-moves.js), and a
// topple-sink-and-dissolve for fallen creatures that waits for their death clip to finish. Offsets are applied to
// the body's scene root (never the actor root, which interpolation owns), and fully restored.

const DEATH_HOLD = 1.15;   // s of death animation before the body starts to sink
const DEATH_SINK = 1.4;    // s to sink and dissolve

const _form = {};
function rest(body) {
  if (!body.root) return null;
  if (!body._jx) body._jx = { px: body.root.position.x, py: body.root.position.y, pz: body.root.position.z, rx: body.root.rotation.x, ry: body.root.rotation.y, rz: body.root.rotation.z, sx: body.root.scale.x, sy: body.root.scale.y, sz: body.root.scale.z, touched: false, faded: false };
  return body._jx;
}

/** Start a hit reaction. `k` 0..1 severity, (dx,dz) world direction the blow travels (attacker → victim). */
export function startReaction(actor, k, dx = 0, dz = 0) {
  if (!actor) return;
  const r = actor._react ?? (actor._react = { t: 1, k: 0, dx: 0, dz: 0 });
  const d = Math.hypot(dx, dz);
  r.t = 0; r.k = Math.max(r.k * 0.5, Math.min(1, Math.max(0.15, k)));
  if (d > 1e-3) { r.dx = dx / d; r.dz = dz / d; }
  else { const ry = actor.root?.rotation?.y ?? 0; r.dx = -Math.sin(ry); r.dz = -Math.cos(ry); } // unknown source: lean back
}

/** Reaction envelope at time t: snaps to the peak in ~40 ms, recovers with a small overshoot by ~0.32 s. */
export function reactionCurve(t) {
  if (t < 0) return 0;
  if (t < 0.04) return t / 0.04;
  const u = (t - 0.04) / 0.28;
  if (u >= 1) return 0;
  return Math.cos(u * Math.PI * 1.15) * (1 - u) ** 1.5;
}

/** Death sink/dissolve progress 0..1 for a creature `deadT` seconds after it fell (`hold` = death clip length). */
export function deathProgress(deadT, hold = DEATH_HOLD) {
  return Math.max(0, Math.min(1, (deadT - Math.max(DEATH_HOLD, hold)) / DEATH_SINK));
}

/** Start a presentation lunge: `dist` metres forward (body space) peaking at `contact` s, back to 0 by `dur` s. */
export function startLunge(actor, dist, contact, dur) {
  if (!actor || !(dist > 0.01)) return;
  actor._lunge = { t: 0, dist, contact, dur };
}

/** Where a held body shivers, in metres along the blow, `j.t` s into the freeze. Dies away before the freeze ends, and ends on nothing. */
export function joltAt(j) {
  if (!j || j.t >= j.dur) return 0;
  return Math.sin(j.t * 90) * j.amp * Math.min(1, (1 - j.t / j.dur) * 3);
}

/**
 * Per-frame: apply lean/squash and death sink to `actor.body`. `scale` is the hit-stop animation rate.
 * Returns the fade multiplier the caller should apply (1 = untouched).
 */
export function applyReaction(actor, dt, scale = 1, calm = false) {
  const body = actor?.body;
  if (!body?.root) return 1;
  const r = actor._react;
  const reacting = r && r.t < 0.4;
  const sinking = actor.kind === 'mob' && actor.alive === false;
  const L = actor._lunge;
  const lunging = !!L && L.t < L.dur && actor.alive !== false;
  if (L && !lunging) actor._lunge = null;
  let form = actor._form;
  if (form && ((form.t += dt * scale) >= form.dur || actor.alive === false || calm)) form = actor._form = null;
  // The shiver keeps real time: everything else about the body is what the freeze holds.
  const j = actor._jolt; let jolt = 0;
  if (j && j.t < j.dur) { j.t += dt; jolt = calm ? 0 : joltAt(j) / (actor.root?.scale?.x || 1); }
  const base = body._jx;
  if (!jolt && !reacting && !sinking && !lunging && !form) {
    if (base?.touched) restore(body);
    return 1;
  }
  const b = rest(body); b.touched = true;
  let lean = 0, squash = 0, shove = 0, lx = 0, lz = 0;
  if (reacting) {
    r.t += dt * scale;
    const e = reactionCurve(r.t) * r.k;
    // world knock direction → body-local (body root inherits the actor yaw)
    const ry = actor.root?.rotation?.y ?? 0, c = Math.cos(ry), s = Math.sin(ry);
    lx = r.dx * c - r.dz * s; lz = r.dx * s + r.dz * c;
    lean = e * 0.32; squash = e * 0.1; shove = e * 0.14;
  }
  const h = body.height ?? 1.8;
  const sink = sinking ? deathProgress(actor.deadT ?? 0, actor.deathHold) : 0;
  // A fallen creature keeps toppling the way the killing blow travelled while it sinks.
  if (sinking && r) {
    const ry = actor.root?.rotation?.y ?? 0, c = Math.cos(ry), s = Math.sin(ry);
    const tl = Math.min(1, (actor.deadT ?? 0) / 0.6) * 0.16 + sink * 0.22;
    if (!reacting) { lx = r.dx * c - r.dz * s; lz = r.dx * s + r.dz * c; }
    lean += tl;
  }
  let jx = 0, jz = 0;
  if (jolt) { const ry = actor.root?.rotation?.y ?? 0, c = Math.cos(ry), s = Math.sin(ry); jx = (j.dx * c - j.dz * s) * jolt; jz = (j.dx * s + j.dz * c) * jolt; }
  let fwd = 0;
  if (lunging) {
    L.t += dt * scale;
    const sc = actor.root?.scaling?.z || actor.root?.scale?.z || 1;
    fwd = lungeCurve(L.t, L.contact, L.dur) * L.dist / sc;
  }
  const F = form ? form.creature ? maulMotion(form.kind, form.t, form.contact, form.dur, form.hand, _form) : bodyMotion(form.kind, form.t, form.contact, form.dur, form.hand, _form) : null, g = form?.gain ?? 0;
  body.root.rotation.x = b.rx + lz * lean + (F ? F.pitch * g : 0);
  body.root.rotation.y = b.ry + (F ? F.yaw * (form.kind === 'whirl' ? 1 : g) : 0);
  body.root.rotation.z = b.rz - lx * lean + (F ? F.roll * g : 0);
  body.root.scale.set(b.sx * (1 + squash * 0.5), b.sy * (1 - squash), b.sz * (1 + squash * 0.5));
  body.root.position.x = b.px + jx + lx * shove + (F ? F.side * g : 0);
  body.root.position.z = b.pz + jz + lz * shove + fwd + (F ? F.fwd * g : 0);
  body.root.position.y = b.py - sink * sink * h * 0.55 + (F ? F.up * g : 0);
  if (sink > 0) { b.faded = true; return 1 - sink; }
  return 1;
}

export function restore(body) {
  const b = body?._jx; if (!b || !body.root) return;
  body.root.rotation.x = b.rx; body.root.rotation.y = b.ry; body.root.rotation.z = b.rz;
  body.root.scale.set(b.sx, b.sy, b.sz);
  body.root.position.set(b.px, b.py, b.pz);
  b.touched = false;
}
