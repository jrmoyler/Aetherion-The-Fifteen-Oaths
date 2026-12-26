import { frame } from '../../core/FrameUniforms.js';

/**
 * Binds the motion kit to the generated Codex casts, which all share one cast
 * body (`_pose(committed, fadeT)`, `this.origin`, `this.direction`, `this.u`,
 * `this.length`, `this._state.center`). A cast keeps its own hero; this only
 * writes the per-frame description of the speed lines, afterimage chain and
 * skid grooves (see MotionKit.js).
 */

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** The per-cast scratch description the rig reads (allocated once). */
export function motionSpec() {
  return {
    ramp: ['#ffffff', '#ffd9b0', '#ff7a30', '#3a0e08'],
    glow: 1,
    opacity: 1,
    streak: {
      on: false, strength: 0, ox: 0, oy: 1, oz: 0, dx: 0, dy: 0, dz: 1, len: 4, width: 0.07,
      spread: 1.6, rise: 0.9, rate: 1.8, heat: 1, lift: 0, follow: false, point: null, orbit: null,
      minSpeed: 1.2, maxSpeed: 9
    },
    ghost: { on: false, strength: 0.9, interval: 0.04, life: 0.4 },
    skid: { on: false, mode: 0, x: 0, z: 0, dx: 0, dz: 1, length: 1, width: 2.4, radius: 1, reveal: 0, fade: 1, heat: 1, lanes: 11, seed: 0, y: 0.035 },
    skid2: { on: false, mode: 1, x: 0, z: 0, dx: 0, dz: 1, length: 1, width: 2.4, radius: 1, reveal: 0, fade: 1, heat: 1, lanes: 8, seed: 0, y: 0.04 }
  };
}

/**
 * @param {object} cast the ability
 * @param {object} rig createMotionRig() result
 * @param {object} spec motionSpec()
 * @param {boolean} committed impact has happened
 * @param {number} fadeT 0..1 through the impact, 1..2 through the fade
 * @param {object} c the cast's settings block
 * @param {object} g settings.global
 * @param {object} o per-cast look: { ramp:[hot,pale,body,deep keys], follow (hero-velocity speed lines), orbit
 *   ({dir,speed,cy}: tangent speed lines round the zone after the beat), line (straight skid strip), ring (arc skid
 *   round the zone), fit, len, spread, width, rise, skidWidth, lanes, ringLanes, center, ghostInterval, ghostLife }
 */
export function driveCodex(cast, rig, spec, committed, fadeT, c, g, o) {
  spec.ramp[0] = c[o.ramp[0]];
  spec.ramp[1] = c[o.ramp[1]];
  spec.ramp[2] = c[o.ramp[2]];
  spec.ramp[3] = c[o.ramp[3]];
  spec.glow = g.glow;
  spec.opacity = g.opacity;
  const live = cast.isActive;
  const after = committed ? fadeT : 0;
  const tail = after < 1 ? 1 : sat(1 - (after - 1));
  const radius = Math.max(0.5, o.radius ?? c.zoneRadius ?? 0) * (o.fit ?? 1);
  const sk = spec.streak;
  sk.len = o.len;
  sk.spread = o.spread;
  sk.width = o.width;
  sk.rise = o.rise ?? 0.9;
  sk.flat = !!o.flat;
  sk.follow = o.follow !== false && (o.hero ? o.hero.visible : true);
  sk.minSpeed = o.minSpeed ?? 1.2;
  sk.maxSpeed = o.maxSpeed ?? 9;
  if (o.orbit && committed) {
    const ctr = (o.center ?? cast._state.center);
    sk.orbit = o.orbit;
    sk.orbit.cx = ctr.x;
    sk.orbit.cz = ctr.z;
    sk.orbit.radius = radius * 0.95;
    sk.on = live;
    sk.strength = tail * sat(fadeT * 4);
  } else {
    sk.orbit = null;
    sk.on = live && sk.follow;
    sk.strength = tail;
  }
  const gh = spec.ghost;
  gh.on = live && (o.hero ? o.hero.visible : true) && (!committed || after < 1.15);
  gh.strength = (o.ghostStrength ?? 0.9) * Math.max(0.2, tail);
  gh.interval = o.ghostInterval ?? 0.04;
  gh.life = o.ghostLife ?? 0.42;
  // These casts leave persistent trails of their own. Fade launch copies
  // sooner so an upright wheel cannot follow the caster through the slam.
  if (cast.element === 'kinethalo') {
    gh.life = .16;
    gh.strength *= .34;
  } else if (cast.element === 'vectorlance' || cast.element === 'slingvolley') {
    gh.strength *= .52;
  }
  const kd = spec.skid;
  kd.on = live && !!o.line;
  kd.lanes = o.lanes ?? 11;
  kd.width = o.skidWidth ?? 2.4;
  kd.mode = 0;
  kd.x = cast.origin.x;
  kd.z = cast.origin.z;
  kd.dx = cast.direction.x;
  kd.dz = cast.direction.z;
  kd.length = Math.max(0.5, cast.length);
  kd.reveal = (committed ? 1 : sat(cast.u)) * 1.04;
  kd.fade = tail;
  kd.heat = committed ? Math.max(0, 1 - after * 0.55) : 1;
  const kr = spec.skid2;
  kr.on = live && !!o.ring && committed;
  if (kr.on) {
    const ctr = (o.center ?? cast._state.center);
    kr.mode = 1;
    kr.lanes = o.ringLanes ?? 8;
    kr.x = ctr.x;
    kr.z = ctr.z;
    kr.radius = radius * 1.04;
    kr.reveal = Math.min(1.04, sat(fadeT * 2.2) * 1.06);
    kr.fade = tail;
    kr.heat = Math.max(0, 1 - after * 0.55);
  }
  rig.update(frame.uDelta.value, spec);
}
