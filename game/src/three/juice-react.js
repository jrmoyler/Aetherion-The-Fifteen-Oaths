// Body-level hit reactions layered on top of the skeletal animation, presentation only:
// knockback lean + squash on hits, and a sink-and-dissolve for fallen creatures. Offsets are applied to
// the body's scene root (never the actor root, which interpolation owns), and fully restored.

const DEATH_HOLD = 1.15;   // s of death animation before the body starts to sink
const DEATH_SINK = 1.4;    // s to sink and dissolve

function rest(body) {
  if (!body.root) return null;
  if (!body._jx) body._jx = { px: body.root.position.x, py: body.root.position.y, pz: body.root.position.z, rx: body.root.rotation.x, rz: body.root.rotation.z, sx: body.root.scale.x, sy: body.root.scale.y, sz: body.root.scale.z, touched: false, faded: false };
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

/** Death sink/dissolve progress 0..1 for a creature `deadT` seconds after it fell. */
export function deathProgress(deadT) {
  return Math.max(0, Math.min(1, (deadT - DEATH_HOLD) / DEATH_SINK));
}

/**
 * Per-frame: apply lean/squash and death sink to `actor.body`. `scale` is the hit-stop animation rate.
 * Returns the fade multiplier the caller should apply (1 = untouched).
 */
export function applyReaction(actor, dt, scale = 1) {
  const body = actor?.body;
  if (!body?.root) return 1;
  const r = actor._react;
  const reacting = r && r.t < 0.4;
  const sinking = actor.kind === 'mob' && actor.alive === false;
  const base = body._jx;
  if (!reacting && !sinking) {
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
  const sink = sinking ? deathProgress(actor.deadT ?? 0) : 0;
  body.root.rotation.x = b.rx + lz * lean;
  body.root.rotation.z = b.rz - lx * lean;
  body.root.scale.set(b.sx * (1 + squash * 0.5), b.sy * (1 - squash), b.sz * (1 + squash * 0.5));
  body.root.position.x = b.px + lx * shove;
  body.root.position.z = b.pz + lz * shove;
  body.root.position.y = b.py - sink * sink * h * 0.55;
  if (sink > 0) { b.faded = true; return 1 - sink; }
  return 1;
}

export function restore(body) {
  const b = body?._jx; if (!b || !body.root) return;
  body.root.rotation.x = b.rx; body.root.rotation.z = b.rz;
  body.root.scale.set(b.sx, b.sy, b.sz);
  body.root.position.set(b.px, b.py, b.pz);
  b.touched = false;
}
