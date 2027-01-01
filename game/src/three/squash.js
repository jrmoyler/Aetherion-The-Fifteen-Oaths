// Squash and stretch of a whole body in the air and on landing, presentation only. A body going fast up or down is
// drawn a little longer and thinner, a landing presses it flat for a few frames, and a spring brings it back with a
// small overshoot. Volume never changes (x * y * z = 1), and the scale is about the feet, so soles stay on the ground.
// It multiplies whatever juice-react.js left on the body's root and is taken off again before the next pose is made,
// so neither layer reads the other's scale as its own rest. Never on the actor root: collision and nameplates keep
// their numbers.

/*
 * damping() and coast() are from neko-animator, src/core/spring-step.ts ("a game can copy this file and run it live").
 * MIT License, Copyright (c) 2026 Neko Legends. Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software, to deal in it without restriction, provided this notice is included. Provided "as is",
 * without warranty of any kind. Full text: public/licenses/character-tools.txt.
 */
/** The part of critical damping that goes with a bounce. Half a swing later, about `bounce` of it is left. */
export function damping(bounce) {
  const left = Math.min(1, Math.max(0, bounce)) * .92;
  if (left < 1e-6) return 1;
  const l = Math.log(left);
  return -l / Math.sqrt(Math.PI ** 2 + l * l);
}
/** Swinging freely for dt seconds, solved exactly, so it is stable at any frame time. Writes x and v of `s` about `goal`. */
export function coast(s, goal, speed, bounce, dt) {
  const w = Math.PI * 2 * speed, z = damping(bounce), e = Math.exp(-z * w * dt), own = w * Math.sqrt(Math.max(0, 1 - z * z));
  const cos = Math.cos(own * dt), sin = own > w * 1e-4 ? Math.sin(own * dt) / own : dt, x = s.x - goal, v = s.v;
  s.x = goal + e * ((cos + z * w * sin) * x + sin * v);
  s.v = e * (-w * w * sin * x + (cos - z * w * sin) * v);
}

const SPEED = 3.4, BOUNCE = .3, W = Math.PI * 2 * SPEED, Z = damping(BOUNCE);
// A kick of v carries the spring to v / KICK at its furthest.
const KICK = W * Math.exp(Z * Math.acos(Z) / Math.sqrt(1 - Z * Z));
const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** 0..1 for a speed up or down: nothing on a stair, about .6 for an ordinary jump, all of it from 14 m/s. */
export const swiftness = (v) => Math.sqrt(clamp01((Math.abs(v) - 2.5) / 11.5));

/** Most a body gives, as a share of its height: heroes are people, a small beast is softer, a giant hardly gives. */
export function give(kind, height = 1.8) {
  if (kind !== 'mob') return { stretch: .055, squash: .08 };
  const light = clamp01((2.2 - height) / 1.4);
  return { stretch: .04 + .07 * light, squash: .05 + .09 * light };
}

export const makeFlex = () => ({ x: 0, v: 0, y: NaN, vy: 0, air: false, root: null, sx: 1, sy: 1, sz: 1 });

/** One step of the spring. `air`: off the ground and free; `y`: height of the body. Returns the stretch x (height is e^x). */
export function stepFlex(f, dt, { air, y, max, calm = false }) {
  if (!(dt > 0)) return f.x;
  const pace = Number.isFinite(f.y) ? (y - f.y) / dt : 0; f.y = y;
  if (Math.abs(pace) > 60) f.air = air = false; // carried somewhere, not fallen
  if (calm) { f.x = f.v = f.vy = 0; f.air = air; return 0; }
  // The landing frame ends short of its full fall, so the speed before it is the one that counts.
  if (f.air && !air && f.vy < 0) f.v = -KICK * max.squash * swiftness(f.vy) - f.x * W * .9;
  f.vy = air ? (f.air ? f.vy + (pace - f.vy) * (1 - Math.exp(-40 * dt)) : pace) : 0; f.air = air;
  coast(f, air ? max.stretch * swiftness(f.vy) : 0, SPEED, BOUNCE, dt);
  f.x = Math.min(max.stretch * 1.3, Math.max(-max.squash * 1.1, f.x));
  return f.x;
}

const FREE = new Set(['jump', 'fall']);
/** Is this body falling or leaping, and how high does it stand? Own hero from the controller, others from their pose. */
function flight(actor, controller, out) {
  const body = actor.body, lift = body._jx?.touched ? (body.root.position.y - body._jx.py) * (actor.root.scale?.y ?? 1) : 0;
  out.y = actor.root.position.y;
  if (controller) out.air = controller.script ? controller.script.kind === 'leap' : !controller.grounded && !controller.swimming && !controller.glide && !controller.mount;
  else if (actor.kind === 'mob') { out.y = lift; out.air = lift > .05; } // a beast leaps inside its blow (signature-flight.js)
  else out.air = FREE.has(body.animator?.state);
  if (actor.alive === false) out.air = false;
  return out;
}

const _o = { air: false, y: 0, max: null, calm: false };
/** Take the last frame's scale off, before the pose, the foot IK and the reactions are worked out. */
export function unflex(actor) {
  const f = actor._flex; if (!f?.root) return;
  f.root.scale.set(f.sx, f.sy, f.sz); f.root = null;
}
/** After juice-react: lay this frame's stretch over the body as it now stands. */
export function flex(actor, dt, calm = false, controller = null) {
  const root = actor.body?.root; if (!root) return;
  const f = actor._flex ??= makeFlex();
  _o.max = f.max ??= give(actor.kind, (actor.body.height ?? 1.8) * (actor.root.scale?.y ?? 1)); _o.calm = calm;
  const x = stepFlex(f, dt, flight(actor, controller, _o));
  if (Math.abs(x) < 5e-4) return;
  f.root = root; f.sx = root.scale.x; f.sy = root.scale.y; f.sz = root.scale.z;
  const up = Math.exp(x), wide = Math.exp(-x / 2);
  root.scale.set(f.sx * wide, f.sy * up, f.sz * wide);
}
