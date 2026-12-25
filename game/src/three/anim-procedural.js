// Procedural pose layer, applied after the mixer each evaluated frame (presentation only):
//   lean into turns and on starts/stops · directed additive hit flinch · head/spine look-at ·
//   two-bone foot IK with hip drop on uneven ground · spring secondary motion on helper bones.
// Every stage discovers its bones by name (anim-rig.js) and silently skips what a rig does not have.
// Phones (q=low) run lean + flinch only; IK, look-at and springs are skipped there and for distant actors.
import { Quaternion, Vector3 } from 'three';
import { Spring, clamp, damp } from './anim-blend.js';
import { applyWorldRotation, legIK } from './anim-ik.js';
import { springParams, norm } from './anim-rig.js';

const UP = new Vector3(0, 1, 0);
const _q = new Quaternion(), _q2 = new Quaternion(), _bq = new Quaternion(), _inv = new Quaternion();
const _v = new Vector3(), _v2 = new Vector3(), _fwd = new Vector3(), _left = new Vector3();
const _f = { L: new Vector3(), R: new Vector3() }, _t = new Vector3(), _n = new Vector3(), _pole = new Vector3();

export class ProceduralPose {
  constructor(root, rig, clips, { quality = 'high', humanoid = true, extraBones = [], baked = false, stance = null } = {}) {
    this.root = root; this.rig = rig; this.humanoid = humanoid;
    this.full = quality !== 'low';
    // The mixer only rewrites a property when its animated value changed since the last frame, so anything this
    // layer writes would otherwise stick (and accumulate). Every bone it may touch is snapshotted right after the
    // mixer evaluates and restored before the next evaluation; untracked helper bones thus stay at bind + spring.
    const touched = new Set([rig.hips, ...rig.spine, rig.neck, rig.head].filter(Boolean));
    for (const side of ['L', 'R']) { const l = rig.legs[side]; if (l) { touched.add(l.thigh); touched.add(l.shin); touched.add(l.foot); } }
    this.stance = humanoid && rig.biped ? stance : null; this.stand = 0;
    this.arms = { L: rig.get?.('upperarm.L') ?? null, R: rig.get?.('upperarm.R') ?? null };
    if (humanoid) for (const b of [this.arms.L, this.arms.R]) if (b) touched.add(b);
    const chains = baked ? [] : rig.springs;
    for (const chain of chains) for (const b of chain) touched.add(b);
    for (const bone of extraBones) touched.add(bone);
    this.rest = [...touched].map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
    void clips;
    // Lean / flinch / look springs.
    this.roll = new Spring(60); this.pitch = new Spring(60);
    this.hitP = new Spring(150, 11); this.hitR = new Spring(150, 11);
    this.look = { yaw: 0, pitch: 0, w: 0 };
    this.ik = { w: 0, drop: 0, off: { L: 0, R: 0 } };
    this.springs = chains.map(chain => chain.map(b => ({ b, tip: null, vel: new Vector3(), p: springParams(norm(b.name)), child: b.children.find(c => c.isBone) ?? null })));
    this.lastForward = 0;
    this.lastLateral = 0;
    this.landing = new Spring(240, 23);
    this.carry = { was: null, spin: new Vector3(), x: new Vector3(), v: new Vector3() };
  }

  /** Undo last frame's procedural edits (back to the animated pose) before the mixer evaluates. */
  reset() { for (const r of this.rest) { r.b.quaternion.copy(r.q); r.b.position.copy(r.p); } }
  /** Snapshot the freshly evaluated animated pose. */
  capture() { for (const r of this.rest) { r.q.copy(r.b.quaternion); r.p.copy(r.b.position); } }

  /** Directed flinch: (lx, lz) blow direction in body space (+z forward, +x left), k severity 0..1. */
  flinch(lx, lz, k) {
    const s = 7 * clamp(k, 0, 1.4);
    this.hitP.kick(lz * s); this.hitR.kick(-lx * s);
    // A burst of contacts in one simulation tick must not fold the torso.
    const scale = Math.min(1, 8 / Math.max(.001, Math.hypot(this.hitP.v, this.hitR.v)));
    this.hitP.v *= scale; this.hitR.v *= scale;
  }

  land(impactSpeed) {
    if (!this.humanoid || !Number.isFinite(impactSpeed)) return;
    // Add momentum to the torso over the authored knee bend. The impulse
    // decays through a small rebound without translating the controller.
    this.landing.kick(clamp((impactSpeed - 3) * .4, 0, 3.6));
  }

  /**
   * @param {number} dt  evaluated step
   * @param {object} o   { state, speed, yawVel, lookAt:Vector3|null, lookWeight, ground(x,z,y), baseY, near, ikWeight }
   */
  apply(dt, o) {
    if (!(dt > 0)) return;
    const root = this.root, rig = this.rig;
    // World-space getters refresh their own ancestor chain. Traversing the
    // entire dressed skeleton here would also visit every mesh and accessory.
    root.getWorldQuaternion(_bq);
    _fwd.set(0, 0, 1).applyQuaternion(_bq); _left.set(1, 0, 0).applyQuaternion(_bq);
    const alive = o.state !== 'dead';
    // ---- lean into turns (roll) and onto acceleration (pitch)
    // Acceleration in body space includes lateral cuts and backpedalling.
    // The yaw term rotates the previous velocity into the current frame, so
    // simply turning to face a target does not simulate a change of momentum.
    const forward = o.speed * (o.forward ?? 1), lateral = o.speed * (o.lateral ?? 0);
    const sin = Math.sin(o.yawVel * dt), cos = Math.cos(o.yawVel * dt);
    const accelF = (forward - cos * this.lastForward - sin * this.lastLateral) / dt;
    const accelL = (lateral - cos * this.lastLateral + sin * this.lastForward) / dt;
    this.lastForward = forward; this.lastLateral = lateral;
    const loco = o.state === 'loco';
    const roll = loco ? clamp(-accelL * .013 - lateral * .012, -.2, .2) : 0;
    const pitch = loco ? clamp(accelF * .013 + forward * .013, -.13, .17) : 0;
    // Give authored strike and spell poses priority over the running lean.
    const freedom = 1 - .72 * (o.actionWeight ?? 0);
    if (!loco && o.state !== 'land') this.landing.reset();
    const landing = this.landing.step(0, dt);
    const r = this.roll.step(roll, dt) * freedom;
    const p = (this.pitch.step(pitch, dt) + landing) * freedom;
    const hp = this.hitP.step(0, dt), hr = this.hitR.step(0, dt);
    if (this.humanoid && rig.spine.length) {
      if (rig.hips && Math.abs(r) > 1e-4) applyWorldRotation(rig.hips, _q.setFromAxisAngle(_fwd, r * 0.6));
      const n = rig.spine.length;
      for (const b of rig.spine) {
        _q.setFromAxisAngle(_left, (p + hp) / n);
        _q2.setFromAxisAngle(_fwd, (r * 0.4 + hr) / n);
        applyWorldRotation(b, _q.premultiply(_q2));
      }
      // Counter the lean at the neck so the gaze stays level through a cut.
      if (rig.neck && Math.abs(p) + Math.abs(r) + Math.abs(hp) + Math.abs(hr) > 1e-3) {
        _q.setFromAxisAngle(_left, -.45 * p - .35 * hp);
        _q2.setFromAxisAngle(_fwd, -.55 * r - .3 * hr);
        applyWorldRotation(rig.neck, _q.premultiply(_q2));
      }
    } else if (rig.spine.length && (Math.abs(hp) + Math.abs(hr)) > 1e-4) {
      // Creatures: flinch through the spine only.
      for (const b of rig.spine) applyWorldRotation(b, _q.setFromAxisAngle(_left, hp * 0.4).premultiply(_q2.setFromAxisAngle(_fwd, hr * 0.4)));
    }
    if (this.humanoid && rig.spine.length) this.momentum(dt, o);
    if (this.stance) this.plant(dt, o);
    if (!this.full || !o.near) { this.look.w = 0; this.ik.w = 0; return; }
    this.lookAt(dt, o, alive);
    if (rig.biped) this.feet(dt, o, alive);
    if (this.springs.length) this.secondary(dt);
  }

  /**
   * Weight. An authored blow stops the ribs on one key and holds; a body carries on past it and comes back. The
   * chest's own change of spin drives a loose spring, so every move overshoots in the direction it was going, by as
   * much as it was going, with the arms trailing further than the ribs and the head less.
   */
  momentum(dt, o) {
    const C = this.carry, rig = this.rig, w = (o.actionWeight ?? 0) * (o.state === 'dead' ? 0 : 1), chest = rig.spine.at(-1);
    if (w < .02) { C.was = null; C.spin.set(0, 0, 0); C.x.multiplyScalar(Math.exp(-12 * dt)); C.v.set(0, 0, 0); if (C.x.lengthSq() < 1e-6) return; } else {
      chest.getWorldQuaternion(_q).premultiply(_inv.copy(_bq).invert());
      if (C.was) {
        _q2.copy(C.was).invert().premultiply(_q); if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
        _v.set(_q2.x, _q2.y, _q2.z).multiplyScalar(2 / dt).clampLength(0, 16);   // body-space spin, rad/s
        C.v.addScaledVector(_v2.subVectors(C.spin, _v), .42); C.spin.copy(_v);
      } else C.was = new Quaternion();
      C.was.copy(_q);
      const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
      for (let i = 0; i < n; i++) { C.v.addScaledVector(C.x, -95 * h).multiplyScalar(Math.exp(-8.5 * h)); C.x.addScaledVector(C.v, h); }
      C.x.clampLength(0, .2);
    }
    const a = C.x.length() * Math.max(w, .02); if (a < 1e-3) return;
    _v.copy(C.x).normalize().applyQuaternion(_bq);
    const turn = (bone, k) => { if (bone) applyWorldRotation(bone, _q.setFromAxisAngle(_v, a * k)); };
    for (const b of rig.spine) turn(b, .8 / rig.spine.length);
    turn(rig.neck, -.45); turn(this.arms.L, .7); turn(this.arms.R, .7);
  }

  /**
   * How this hero stands. The authored idle is a neutral attention pose shared by everyone; at rest the feet are
   * set apart and turned out, the weight goes onto one leg, hips and shoulders counter-rotate and the arms hang
   * clear of the body. It fades with the first step, a strike or a cast, so no authored move is altered.
   */
  plant(dt, o) {
    const S = this.stance, rig = this.rig;
    const want = o.state === 'loco' ? (o.idleWeight ?? 0) * (1 - (o.actionWeight ?? 0)) : 0;
    this.stand = damp(this.stand, want, want > this.stand ? 5 : 12, dt);
    const w = this.stand; if (w < .004) return;
    const turn = (bone, axis, angle) => { if (bone) applyWorldRotation(bone, _q.setFromAxisAngle(axis, angle * w)); };
    for (const side of ['L', 'R']) rig.legs[side].foot.getWorldPosition(_f[side]);
    const lead = S.lead >= 0 ? 'L' : 'R', far = Math.abs(S.lead), h = S.height;
    // Pelvis: over the back leg, a little lower, turned open.
    const back = lead === 'L' ? -1 : 1;
    _v.set(0, 0, 0).addScaledVector(_left, back * S.shift * h).addScaledVector(UP, -S.sink * h).multiplyScalar(w);
    // On guard: weight rolls from foot to foot in a slow figure of eight, never quite repeating; the ribs and blade follow late.
    const g = clamp(o.guard ?? 0, 0, 1) * (1 - (o.actionWeight ?? 0)), t = (o.clock ?? 0) * (1.9 + S.lead * .25);
    const sway = Math.sin(t) + .3 * Math.sin(t * .37 + 1.3), bob = Math.sin(t * 2 + .6), late = Math.sin(t - .7) + .3 * Math.sin(t * .37 + .9);
    if (g > .01) _v.addScaledVector(_left, sway * .013 * h * g).addScaledVector(UP, (bob - 1) * .0065 * h * g).addScaledVector(_fwd, Math.cos(t) * .008 * h * g);
    const parent = rig.hips.parent; parent.getWorldQuaternion(_q); _v.applyQuaternion(_q.invert()); parent.getWorldScale(_v2); _v.divide(_v2);
    rig.hips.position.add(_v); rig.hips.updateWorldMatrix(false, false);
    turn(rig.hips, UP, back * S.open); turn(rig.hips, _fwd, -back * S.tilt);
    if (g > .01) {
      const roll = (bone, axis, angle) => { if (bone) applyWorldRotation(bone, _q.setFromAxisAngle(axis, angle * g)); };
      for (const b of rig.spine) { roll(b, UP, late * .045 / rig.spine.length); roll(b, _left, (.5 - .5 * bob) * .035 / rig.spine.length); }
      roll(rig.neck, UP, -late * .035); roll(this.arms.L, _left, Math.sin(t * 2 - .4) * .035); roll(this.arms.R, _left, Math.sin(t * 2 - .9) * .045);
    }
    const n = rig.spine.length;
    for (const b of rig.spine) { turn(b, UP, -back * S.open * .72 / n); turn(b, _fwd, back * S.tilt * 1.35 / n); turn(b, _left, S.chest / n); }
    if (rig.neck) { turn(rig.neck, UP, -back * S.open * .28); turn(rig.neck, _fwd, -back * S.tilt * .35); turn(rig.neck, _left, -S.chest * .8); }
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1, leg = rig.legs[side];
      _t.copy(_f[side]).addScaledVector(_left, s * S.wide * h * w).addScaledVector(_fwd, (side === lead ? 1 : -.45) * far * h * w);
      leg.shin.getWorldPosition(_pole).sub(_f[side]).add(_fwd).addScaledVector(_left, s * .35);
      legIK(leg, _t, _pole, 1);
      turn(leg.foot, UP, s * S.toes * (side === lead ? .6 : 1.25));
      const arm = this.arms[side]; turn(arm, _fwd, s * S.arms * (side === lead ? 1 : .8)); turn(arm, _left, S.swing * (side === lead ? 1 : -.7));
    }
  }

  lookAt(dt, o, alive) {
    const rig = this.rig, L = this.look;
    const { chain, share } = this.lookChain ??= (() => {
      const c = [...rig.spine.slice(1), rig.neck, rig.head].filter(Boolean);
      const spines = c.filter(b => b !== rig.neck && b !== rig.head);
      const raw = c.map(b => (b === rig.head ? (rig.neck ? 0.4 : 0.6) : b === rig.neck ? 0.3 : 0.3 / spines.length));
      const total = raw.reduce((x, y) => x + y, 0);
      return { chain: c, share: raw.map(v => v / total) };
    })();
    if (!chain.length || !rig.head) return;
    let wantW = 0, yaw = L.yaw, pitch = L.pitch;
    if (o.lookAt && alive) {
      rig.head.getWorldPosition(_v);
      _v2.subVectors(o.lookAt, _v);
      _inv.copy(_bq).invert(); _v2.applyQuaternion(_inv);
      const horiz = Math.hypot(_v2.x, _v2.z);
      const y = Math.atan2(_v2.x, _v2.z), pt = Math.atan2(_v2.y, Math.max(0.3, horiz));
      // Fade out for targets behind the shoulder instead of snapping the neck round.
      wantW = (o.lookWeight ?? 1) * clamp((2.3 - Math.abs(y)) / 0.6, 0, 1);
      yaw = clamp(y, -1.2, 1.2); pitch = clamp(pt, -0.55, 0.45);
    }
    L.w = damp(L.w, wantW, 6, dt); L.yaw = damp(L.yaw, yaw, 9, dt); L.pitch = damp(L.pitch, pitch, 9, dt);
    if (L.w < 1e-3) return;
    for (let i = 0; i < chain.length; i++) {
      // Keep tracking with the eyes/head while the authored torso drives a cast.
      const spine = chain[i] !== rig.neck && chain[i] !== rig.head;
      const k = share[i] * L.w * (spine ? 1 - .9 * (o.actionWeight ?? 0) : 1);
      _q.setFromAxisAngle(UP, L.yaw * k);
      _q2.setFromAxisAngle(_left, -L.pitch * k);
      applyWorldRotation(chain[i], _q.multiply(_q2));
    }
  }

  feet(dt, o, alive) {
    const rig = this.rig, ik = this.ik;
    const planted = alive && (o.state === 'loco' || o.state === 'land' || o.state === 'emote');
    const contact = this.humanoid ? 1 : 1 - (o.actionWeight ?? 0);
    const want = planted && o.ground ? contact * (o.ikWeight ?? 1) * (o.speed > 3 ? 0.65 : 1) : 0;
    ik.w = damp(ik.w, want, 10, dt);
    if (ik.w < 0.01 || !o.ground) { ik.drop = 0; ik.off.L = ik.off.R = 0; return; }
    const baseY = o.baseY;
    let lo = 0;
    for (const side of ['L', 'R']) {
      const leg = rig.legs[side];
      leg.foot.getWorldPosition(_f[side]);
      let g = o.ground(_f[side].x, _f[side].z, baseY + 0.6);
      if (!Number.isFinite(g)) g = baseY;
      // A swinging foot should clear an uphill step but must not be pulled
      // down into the hollow beneath it. Fade the downhill solve by heel lift.
      const gap = clamp(g - baseY, -.42, .42);
      const support = clamp(1 - (_f[side].y - baseY - .125) / .145, 0, 1);
      const aim = gap < 0 ? gap*support : Math.max(gap*support, gap - Math.max(0,_f[side].y-baseY-.11));
      ik.off[side] = damp(ik.off[side], aim, 16, dt);
      lo = Math.min(lo, ik.off[side]);
    }
    ik.drop = damp(ik.drop, lo, 14, dt);
    // Hip drop: lower the pelvis so the downhill foot can reach; the uphill knee bends instead.
    if (rig.hips && ik.drop < -1e-3) {
      const parent = rig.hips.parent;
      _v.set(0, ik.drop * ik.w, 0);
      if (parent) { parent.getWorldQuaternion(_q); _v.applyQuaternion(_q.invert()); parent.getWorldScale(_v2); _v.divide(_v2); }
      rig.hips.position.add(_v);
      rig.hips.updateWorldMatrix(false, false);
    }
    for (const side of ['L', 'R']) {
      const leg = rig.legs[side];
      _t.copy(_f[side]); _t.y += ik.off[side];
      // Do not straighten authored knees by re-solving a leg on level ground.
      if (Math.abs(ik.off[side]) + Math.abs(ik.drop) > .001) {
        leg.shin.getWorldPosition(_pole).sub(_f[side]).add(_fwd);
        legIK(leg, _t, _pole, ik.w);
      }
      // Ankle: tilt the planted foot onto the slope.
      const lift = _f[side].y - baseY;
      if (lift < 0.16 && o.ground) {
        const x = _t.x, z = _t.z, e = 0.18, gy = _t.y - lift;
        const hx = o.ground(x + e, z, gy + 0.5) - o.ground(x - e, z, gy + 0.5);
        const hz = o.ground(x, z + e, gy + 0.5) - o.ground(x, z - e, gy + 0.5);
        if (Number.isFinite(hx) && Number.isFinite(hz)) {
          _n.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
          if (_n.y > 0.7 && _n.y < .999999) {
            _q.setFromUnitVectors(UP, _n).slerp(_q2.identity(), 1 - 0.75 * ik.w * clamp(1 - lift / 0.16, 0, 1));
            applyWorldRotation(leg.foot, _q);
          }
        }
      }
    }
  }

  secondary(dt) {
    const h = Math.min(dt, 1 / 30);
    for (const chain of this.springs) for (const s of chain) {
      const b = s.b;
      b.getWorldPosition(_v);
      // Animated tip: the child joint, or a short virtual tip along the bone's local +Y.
      if (s.child) s.child.getWorldPosition(_v2); else _v2.set(0, 0.12, 0).applyMatrix4(b.matrixWorld);
      if (!s.tip || s.tip.distanceTo(_v2) > 2) { s.tip = _v2.clone(); s.vel.set(0, 0, 0); continue; }
      const { k, c, max, g } = s.p;
      let n = Math.max(1, Math.ceil(dt / h)); const st = dt / n;
      while (n--) {
        s.vel.addScaledVector(_t.subVectors(_v2, s.tip), k * st).addScaledVector(s.vel, -c * st);
        s.vel.y -= 9.8 * g * st;
        s.tip.addScaledVector(s.vel, st);
      }
      // Rotate the bone toward the simulated tip, limited to `max` radians from the animated pose.
      _t.subVectors(_v2, _v).normalize(); _n.subVectors(s.tip, _v);
      const len = _n.length(); if (len < 1e-5) continue;
      _n.multiplyScalar(1 / len);
      _q.setFromUnitVectors(_t, _n);
      const ang = 2 * Math.acos(clamp(_q.w, -1, 1));
      if (ang > max) _q.slerp(_q2.identity(), 1 - max / ang);
      applyWorldRotation(b, _q);
      // Keep the simulated tip at bone length so the chain never stretches.
      s.tip.copy(_v).addScaledVector(_n, _v2.distanceTo(_v));
    }
  }
}
