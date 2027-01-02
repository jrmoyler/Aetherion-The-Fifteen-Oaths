// Player motion rules shared by the client controller and the simulation: glide flight, the mount,
// server-known dodge i-frames and the abilities that move their caster.
//
// Movement stays client-predicted (game/src/actors/controller.js). The numbers and the pure step
// functions live here so both sides read the same table, and the simulation holds one small state
// object per player (`p.mo`) to bound what a client may claim:
//   - mode: 'ground' | 'glide' | 'ride' decides the horizontal speed cap (modeSpeed)
//   - ceil: the highest y the player may reach. It follows the ground they stand on, rises only by
//     walking up something or by lift where the world has lift, and sinks while they glide
//   - dodge and mount timers
// No colliders are known here, so "standing on something" is bounded, not verified: see STRUCT_MAX.
import { CLASSES } from '../oaths.js';
import { heightAt, sampleTerrain, waterLevelAt, offMap } from '../terrain.js';
import { windAt, thermalAt, SWIM_DEPTH, FLOAT_RATIO, MOLTEN_THRESHOLD } from '../environment.js';
import { STATUSES } from './data.js';
import { rideOf, isShape, bestPace, SHAPE_REST_MS } from '../beasts.js';
import { opens } from '../unlocks.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------------------------------- tables
/** Glider. Angles are flight-path angles in radians (negative = descending). */
export const GLIDE = Object.freeze({
  g: 14,              // m/s² felt under the wing (free fall is 24)
  cruise: 13,         // m/s at trim
  ratio: 6,           // metres forward per metre down at trim
  maxSpeed: 27,       // m/s, terminal in a full dive
  stall: 6.5,         // m/s: below this the nose drops whatever the stick says
  trim: -Math.atan(1 / 6),
  dive: -0.82,        // stick forward
  flare: 0.42,        // stick back: trades speed for height
  pitchRate: 2.8,     // 1/s, how fast the path follows the stick
  bankMax: 0.78,      // rad
  bankRate: 5,        // 1/s
  bankDrag: 0.7,      // extra drag per (load factor - 1)
  bankSink: 0.3,      // rad the path steepens per (load factor - 1)
  minOpen: 1.6,       // m of air under the feet needed to open
  autoClose: 0.85,    // m: folds by itself this close to the ground
  loft: 100,          // meter
  loftDrain: 4,       // per second (25 s of level cruise)
  loftFlare: 5,       // extra per second at full flare
  loftOpen: 6,        // paid when the wing opens
  loftMin: 12,        // needed to open
  loftRefill: 45,     // per second on the ground
  loftLift: 7,        // per second per (m/s of lift / liftMax) inside rising air
  openSnap: 0.22,     // s for the wing to spread
});

/** Rising air. Velocities in m/s; both fade with height above the terrain. */
export const LIFT = Object.freeze({
  thermal: 4.4, thermalFull: 30, thermalTop: 70,   // over molten ground
  ridge: 3.2, ridgeFull: 25, ridgeTop: 45,         // wind pushed up a steep slope
  ridgeSlope: 0.25,                                // rise over run that counts as a cliff
  max: 4.4 + 3.2,
});

/** The mount. One body (the stag), dressed per Oath by the client. */
export const MOUNT = Object.freeze({
  id: 'stag',
  walk: 3.2, trot: 9.2, gallop: 14.5,  // m/s: stick part way, full stick, full stick + sprint
  accel: 7.5, brake: 13,               // m/s²
  turnSlow: 4.2, turnFast: 1.65,       // rad/s at a stand and at a gallop (9 m turning circle)
  jumpVel: 8.4,                        // m/s (the rider alone: 7.0)
  saddle: 1.26,                        // m: rider's seat above the ground
  summonMs: 1000,                      // between two calls
  heavyHit: 0.08,                      // share of max HP in one blow that throws the rider
  soundSeat: 1.75,                     // times heavier a blow must be while the mount is freshly looked over (sim/services.js)
  unlockStep: 3,                       // campaign step from which the stable answers
});

export const DODGE = Object.freeze({
  cooldownMs: 750,   // the controller's own cooldown
  slackMs: 110,      // the server accepts a dodge this much early (latency jitter)
  iframeMs: 400,     // strikes are ignored for this long after the server hears the dodge
  perfectMs: 200,    // a strike dodged this early in the window opens a counter
  counterMs: 1600,
});

/** Landing. Impact speeds in m/s (a plain jump lands at about 7, a 6 m drop at 17). */
export const LANDING = Object.freeze({ roll: 13, hard: 17, crash: 26, staggerHard: 0.45, staggerCrash: 0.75, rollSpeed: 3 });

/** Server bounds. */
export const BOUNDS = Object.freeze({
  head: 2.8,        // m above support that a jump, a knock-up or a step may reach
  ground: 0.6,      // m above terrain or water that still counts as standing on it
  climb: 9.5,       // m/s sustained rise without a wing (jump take-off is 7)
  glideClimb: 12.5, // m/s rise when a dive is pulled up
  slope: 1.25,      // rise per metre walked that a stair or ramp may have
  step: 0.6,        // m stepped up without walking (a kerb, a stair riser); refilled by walking
  stepRate: 1,      // m of step budget per metre walked
  settle: 12,       // m a body may stand above where the simulation placed it (a floor the server cannot see)
  STRUCT_MAX: 60,   // m above terrain that walkable architecture may reach
  minSink: 0.8,     // m/s the ceiling sinks while gliding in still air (true sink at trim: 2.1)
  glideGrace: 1.15, // loft overrun allowed before the server folds the wing
  lavaSkim: 3,      // m: lower than this over molten ground is not "clear" for long
  lavaSkimMs: 1600,
});

/**
 * Abilities that move their caster. kind: blink (vanish, reappear), portal (step through a pair),
 * dash (run the line), leap (arc). dist = metres at most; toAim = stop at the aim point instead of
 * always travelling the full distance; short = metres to stop before the aim point.
 */
export const CASTER_MOVES = Object.freeze({
  'collective/blink': { kind: 'blink', dist: 10, ms: 160 },
  'atlas/parallax': { kind: 'portal', dist: 12, ms: 220, toAim: true },
  'matrix-new/voidstep': { kind: 'portal', dist: 11, ms: 220, toAim: true },
  'codex/shearstep': { kind: 'dash', dist: 8, ms: 200 },
  'foundry/spindle-rush': { kind: 'dash', dist: 9, ms: 240 },
  'matrix-atelier/leap-second': { kind: 'leap', dist: 11, ms: 520, toAim: true },
  'matrix-atelier/vaulting-spar': { kind: 'leap', dist: 8, ms: 560, toAim: true, short: 2 },
  'linear-ext/portal': { kind: 'portal', dist: 14, ms: 260, toAim: true, short: 3 },
  'linear-ext/firePortal': { kind: 'portal', dist: 14, ms: 260, toAim: true, short: 3 },
});
const MOVE_SLACK = 0.75; // m a client's resolved end point may lie beyond the table distance (rounding)

// ---------------------------------------------------------------------------------------- glide flight
/** Fresh glide state from the velocity the player has when the wing opens. `fallen` = metres below the apex. */
export function openGlide(vx, vy, vz, yaw, fallen = 0) {
  const G = GLIDE;
  const h = Math.hypot(vx, vz);
  // The wing cannot carry more energy than the fall gave it in the wing's own gravity, or opening
  // late would buy more height than was lost.
  const cap = Math.sqrt(h * h + 2 * G.g * Math.max(0, fallen));
  const s = clamp(Math.min(Math.hypot(h, vy), cap), G.stall * 0.6, G.maxSpeed);
  const gamma = clamp(Math.atan2(vy, Math.max(h, 2)), G.dive, G.flare * 0.5);
  return { s, gamma, yaw: h > 1.5 ? Math.atan2(vx, vz) : yaw, bank: 0, t: 0 };
}

/** Commanded path angle for a stick position (pitch: +1 dive, -1 flare) at speed s. */
function wantedPath(pitch, s, bank) {
  const G = GLIDE;
  // a banked wing carries less of the weight: the path steepens, so a turn costs height
  const steep = (1 / Math.max(0.35, Math.cos(bank)) - 1) * G.bankSink;
  let want = (pitch >= 0 ? G.trim + (G.dive - G.trim) * pitch : G.trim + (G.flare - G.trim) * -pitch) - steep;
  if (s < G.stall) want = Math.min(want, G.dive * 0.7 + (G.trim - G.dive * 0.7) * clamp01((s - G.stall * 0.5) / (G.stall * 0.5)));
  return want;
}
const dragK = GLIDE.g * Math.sin(-GLIDE.trim) / (GLIDE.cruise * GLIDE.cruise);
function accel(s, gamma, bank) {
  const load = 1 / Math.max(0.35, Math.cos(bank));
  return -GLIDE.g * Math.sin(gamma) - dragK * s * s * (1 + GLIDE.bankDrag * (load - 1));
}

/**
 * Advance a glide by dt. `ctl` = { pitch: -1..1 (+ dives), turn: -1..1 (+ banks right) }, `lift` =
 * rising air in m/s, `wind` = optional {x,z} drift. Writes the displacement into `out` {dx,dy,dz}
 * and returns it. Midpoint integration: 30, 60 and 120 Hz agree to a fraction of a percent.
 * Without lift, y + s²/2g never increases.
 */
export function stepGlide(st, ctl, lift, dt, out = {}, wind = null) {
  const G = GLIDE;
  const pitch = clamp(ctl?.pitch ?? 0, -1, 1), turn = clamp(ctl?.turn ?? 0, -1, 1);
  const kb = 1 - Math.exp(-G.bankRate * dt), kp = 1 - Math.exp(-G.pitchRate * dt);
  const bank0 = st.bank, gamma0 = st.gamma, s0 = st.s, yaw0 = st.yaw;
  st.bank += (turn * G.bankMax - st.bank) * kb;
  st.gamma += (wantedPath(pitch, s0, st.bank) - st.gamma) * kp;
  const bankM = (bank0 + st.bank) / 2, gammaM = (gamma0 + st.gamma) / 2;
  const sMid = Math.max(0.5, s0 + accel(s0, gammaM, bankM) * dt / 2);
  st.s = clamp(s0 + accel(sMid, gammaM, bankM) * dt, 0.5, G.maxSpeed);
  // coordinated turn: yaw rate = g tan(bank) / speed
  st.yaw = yaw0 + G.g * Math.tan(bankM) / Math.max(sMid, G.stall) * dt;
  st.t += dt;
  const sm = (s0 + st.s) / 2, yawM = (yaw0 + st.yaw) / 2, fwd = sm * Math.cos(gammaM) * dt;
  out.dx = Math.sin(yawM) * fwd + (wind ? wind.x * dt : 0);
  out.dz = Math.cos(yawM) * fwd + (wind ? wind.z * dt : 0);
  out.dy = (sm * Math.sin(gammaM) + (lift || 0)) * dt;
  out.vy = sm * Math.sin(gammaM) + (lift || 0);
  return out;
}

/** Loft left after dt of gliding. */
export function drainLoft(loft, pitch, lift, dt) {
  const G = GLIDE;
  const cost = G.loftDrain + G.loftFlare * clamp01(-(pitch ?? 0)) - G.loftLift * clamp01((lift || 0) / LIFT.max) * 2;
  return clamp(loft - cost * dt, 0, G.loft);
}

const _w = { x: 0, z: 0 };
/**
 * Rising air at a point, m/s. Thermals stand over molten ground; ridge lift is the wind climbing a
 * steep slope that faces it. `sample` may pass {h, lava} and `normal` a terrain normal to save lookups.
 */
export function liftAt(x, z, y, t, sample = null, normal = null) {
  const s = sample ?? sampleTerrain(x, z);
  const h = s.h, above = y - Math.max(h, waterLevelAt(x, z));
  let w = 0;
  if (s.lava > 0 && above < LIFT.thermalTop) {
    const k = clamp01(thermalAt(x, z, s.lava) / (9 * MOLTEN_THRESHOLD));
    w += LIFT.thermal * k * clamp01((LIFT.thermalTop - above) / (LIFT.thermalTop - LIFT.thermalFull));
  }
  if (above < LIFT.ridgeTop) {
    let gx, gz;
    if (normal && normal.y > 1e-3) { gx = -normal.x / normal.y; gz = -normal.z / normal.y; }
    else { const e = 3; gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e); gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); }
    const slope = Math.hypot(gx, gz);
    if (slope > LIFT.ridgeSlope) {
      const wind = windAt(x, z, t, _w);
      // wind blowing up the slope: positive when it runs toward higher ground
      const up = (wind.x * gx + wind.z * gz) / slope;
      if (up > 0) w += Math.min(LIFT.ridge, up * Math.min(1, slope) * 0.9) * clamp01((LIFT.ridgeTop - above) / (LIFT.ridgeTop - LIFT.ridgeFull));
    }
  }
  return w;
}

/** The most lift a point could ever give, whatever the wind does. The server credits this much. */
export function liftCap(x, z, lava) {
  let w = lava > 0 ? LIFT.thermal : 0;
  const e = 3;
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  if (Math.hypot(gx, gz) > LIFT.ridgeSlope) w += LIFT.ridge;
  return w;
}

/** What a landing at `impact` m/s does: 'soft' | 'roll' | 'hard' | 'crash'. Rolling needs ground speed and a held direction. */
export function landingKind(impact, groundSpeed, steering) {
  const L = LANDING;
  if (impact < L.roll) return 'soft';
  if (impact >= L.crash) return 'crash';
  if (groundSpeed >= L.rollSpeed && steering) return 'roll';
  return impact >= L.hard ? 'hard' : 'soft';
}

// ---------------------------------------------------------------------------------------- mount
/** Advance a mount's ground speed and heading. st = {speed, yaw}; wish = {x,z} unit or zero, mag 0..1. */
export function stepMount(st, wish, mag, sprint, dt, slow = 1, ride = null) {
  const M = ride ? { ...MOUNT, trot: ride.trot, gallop: ride.gallop, accel: ride.accel, turnSlow: ride.turnSlow, turnFast: ride.turnFast } : MOUNT;
  const top = (mag < 0.45 ? M.walk + (M.trot - M.walk) * (mag / 0.45) * 0.5 : sprint ? M.gallop : M.trot) * slow;
  const target = mag > 0.05 ? top : 0;
  const rate = target > st.speed ? M.accel : M.brake;
  st.speed = target > st.speed ? Math.min(target, st.speed + rate * dt) : Math.max(target, st.speed - rate * dt);
  if (mag > 0.05) {
    const want = Math.atan2(wish.x, wish.z);
    let d = (want - st.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    const turn = M.turnSlow + (M.turnFast - M.turnSlow) * clamp01(st.speed / M.gallop);
    st.yaw += clamp(d, -turn * dt, turn * dt);
    // a hard turn scrubs speed: the animal cannot gallop sideways
    if (Math.abs(d) > 1.2) st.speed = Math.max(0, st.speed - M.brake * 0.6 * dt);
  }
  return st;
}

/** True once the opening chapter is behind the player (or the save never had one). */
export const mountUnlocked = (p) => p.campaignStep == null || p.campaignStep >= MOUNT.unlockStep;

// ---------------------------------------------------------------------------------------- statuses on the local player
/** Movement multiplier and hard stops from a list of status ids (what a snapshot's `fx` carries). */
export function motionFromStatuses(ids) {
  let mul = 1, held = false;
  for (const id of ids ?? []) {
    const k = STATUSES[id]?.kind;
    if (k === 'slow') mul *= 0.65;       // magnitudes are not sent; the usual slow is 30-40 %
    else if (k === 'haste') mul *= 1.15;
    else if (k === 'root' || k === 'stun') held = true;
  }
  return { mul, held, stunned: (ids ?? []).some((id) => STATUSES[id]?.kind === 'stun') };
}

// ---------------------------------------------------------------------------------------- simulation side
const newMo = () => ({
  mode: 'ground', ceil: null, px: NaN, py: NaN, pz: NaN, levelMs: 0, step: BOUNDS.step, glideMs: 0,
  dodgeAt: 0, iAt: 0, iUntil: 0, perfect: -1, mountAt: 0, lowSince: 0, lowSeen: -1e9,
});
const mo = (p) => (p.mo ??= newMo());

/** A sprint against a run (TUNING.sprintFactor in game/src/actors/controller.js). A dodge every 0.75 s is slower than this. */
export const SPRINT = 1.45, CRUISE = 1.28;
// Seconds at normal run speed. Thirty-two seconds of sprint before easing to a road pace.
// Charging actual horizontal distance also counts hops, rolls and changes of direction.
export const STRIDE_RESERVE = (SPRINT - CRUISE) * 32;
export function strideLeft(left, dt, metres, speed) {
  return Math.min(STRIDE_RESERVE, left + CRUISE * dt - metres / speed);
}
export function strideFactor(left) {
  return CRUISE + (SPRINT - CRUISE) * clamp(left / .34, 0, 1);
}
/** Tolerance on the sustained speed of any mode, and the metres a late or bunched run of messages may bring at once. */
export const SPEED_SLACK = 1.1, SPEED_BURST = 6;

/** Horizontal speed (m/s) the current mode allows before the usual tolerance. */
export function modeSpeed(p) {
  const m = p.mo?.mode;
  if (m === 'glide') return GLIDE.maxSpeed + 5.6; // full dive with the strongest tail wind
  if (m === 'ride') return bestPace(rideOf(p.mount)) + 1.5;
  return CLASSES[p.cls].moveSpeed * SPRINT;
}

/** Public motion tag for snapshots: 'glide' | 'ride' | ''. Clears a mount left on a corpse. */
export function motionTag(e) {
  const m = e.mo;
  if (!m) return '';
  if (!e.alive) { if (e.mount || m.mode !== 'ground') { e.mount = null; m.mode = 'ground'; } return ''; }
  return m.mode === 'glide' ? 'glide' : e.mount ? 'ride' : '';
}

function floorOf(p, x, z) { return Math.max(p.h, waterLevelAt(x, z) - 1.8 * FLOAT_RATIO); }
function rebase(m, p, y) { m.ceil = y + BOUNDS.head; m.levelMs = 0; m.step = BOUNDS.step; m.glideMs = 0; m.settle = true; if (m.mode === 'glide') m.mode = 'ground'; }

/**
 * Before the speed check: accept or refuse the mode a move message claims. A wing only opens in
 * the air and only from a jump or a fall, never from the ground; a mount is the server's to grant.
 */
export function claimMode(S, p, msg) {
  const m = mo(p);
  // The simulation moved the player (spawn, travel, correction, ability, a test): start from there.
  if (m.px !== p.x || m.py !== p.y || m.pz !== p.z) { rebase(m, p, p.y); m.px = p.x; m.py = p.y; m.pz = p.z; }
  if (p.mount) {
    if (isHeld(p)) dismount(S, p, 'held'); else { m.mode = 'ride'; return; }
  }
  if (msg.mv === 'glide') {
    if (m.mode === 'glide') return;
    const above = p.y - Math.max(p.h ?? -1e9, waterLevelAt(p.x, p.z));
    const rising = msg.y - Math.max(heightAt(msg.x, msg.z), waterLevelAt(msg.x, msg.z));
    if (Math.max(above, rising) > GLIDE.minOpen - 0.6 && !isHeld(p)) { m.mode = 'glide'; m.glideMs = 0; }
    return;
  }
  m.mode = 'ground';
}

const isHeld = (p) => p.st.some((s) => { const k = STATUSES[s.id]?.kind; return k === 'stun' || k === 'root'; });

/**
 * After the speed check, with the floor sampled (p.h): bound the vertical part of a move.
 * Returns a correction reason, or null when the move stands. `d` = horizontal metres this message.
 */
export function checkMove(S, p, x, y, z, d, elapsed) {
  const m = mo(p), B = BOUNDS;
  const dt = clamp(elapsed, 0.02, 1);
  const floor = floorOf(p, x, z), above = y - floor, dy = y - p.y;
  const glide = m.mode === 'glide';
  if (m.ceil == null) m.ceil = p.y + B.head;
  // The simulation puts a body on the terrain; the client may find a floor above it (a plaza, a
  // bridge deck). Its first report after being placed may stand up to `settle` higher.
  if (m.settle) { m.settle = false; if (above <= B.STRUCT_MAX && dy <= B.settle) m.ceil = Math.max(m.ceil, y + B.head); }
  // Terrain may be as steep as it likes: only a body in the air is held to a climb rate.
  if (above > B.ground && dy > (glide ? B.glideClimb : B.climb) * dt + 0.9 && !(dy <= B.settle && m.ceil >= y + B.head)) return 'climb';
  if (above <= B.ground) {
    // standing on terrain or afloat: the wing is shut, the ceiling follows the ground
    m.ceil = y + B.head; m.levelMs = 0; m.step = B.step; m.glideMs = 0;
    if (glide) m.mode = 'ground';
  } else if (glide) {
    m.glideMs += dt * 1000;
    const lift = liftCap(x, z, p.lava);
    if (lift <= 0 && m.glideMs > GLIDE.loft / GLIDE.loftDrain * 1000 * B.glideGrace) { m.mode = 'ground'; return 'loft'; }
    if (lift > 0) m.glideMs = Math.max(0, m.glideMs - dt * 1000); // rising air refills the meter
    m.ceil += (lift - B.minSink) * dt;
  } else {
    m.step = Math.min(B.step, m.step + B.stepRate * d); // a step budget is earned by walking, not by waiting
    if (above <= B.STRUCT_MAX) {
      // Something walkable may be under the feet. It can lift the ceiling only the way a stair,
      // a ledge or a floor would: by walking up it, by a short step, or by standing level on it.
      if (dy > 0.02) {
        const walked = B.slope * d;
        if (dy <= walked) m.ceil = Math.max(m.ceil, y + B.head);
        else if (dy <= walked + m.step) { m.step -= dy - walked; m.ceil = Math.max(m.ceil, y + B.head); }
        m.levelMs = 0;
      } else if (dy > -0.02) {
        m.levelMs += dt * 1000;
        if (m.levelMs >= 200) m.ceil = Math.max(m.ceil, y + B.head);
      } else m.levelMs = 0;
    }
  }
  if (y > m.ceil + 0.05) return 'height';
  return null;
}

/** Remember the position the last accepted move left the player at (see claimMode). */
export function noteMove(p) { const m = mo(p); m.px = p.x; m.py = p.y; m.pz = p.z; }

/** Animation string for the public state: a mode the server did not grant falls back. */
export function motionAnim(p, anim) {
  if (anim === 'glide') return p.mo?.mode === 'glide' ? 'glide' : 'fall';
  if (anim === 'ride') return p.mount ? 'ride' : 'idle';
  return p.mount ? 'ride' : anim;
}

/**
 * Over molten ground: true while the player is clear of the heat. A jump clears it as before; a
 * body that hangs lower than lavaSkim for longer than lavaSkimMs is not clear, whatever holds it up.
 */
export function clearOfLava(S, p) {
  const m = mo(p), crust = p.mount ? rideOf(p.mount).crust : 0;
  // Ceramic feet and ember scales bear the crust for a while, and need as long again to cool.
  if (crust && p.y <= p.h + 0.6) {
    if (S.t - (m.crustSeen ?? -1e9) > 3000) m.crustAt = S.t;
    m.crustSeen = S.t;
    if (S.t - m.crustAt < crust) return true;
  }
  if (p.y <= p.h + 0.25) { m.lowSeen = -1e9; return false; }
  if (p.y > p.h + BOUNDS.lavaSkim) { m.lowSeen = -1e9; return true; }
  if (S.t - m.lowSeen > 300) m.lowSince = S.t;
  m.lowSeen = S.t;
  return S.t - m.lowSince < BOUNDS.lavaSkimMs;
}

// ---- dodge
export function onDodge(S, p) {
  const m = mo(p);
  if (!p.alive || p.mount || isHeld(p) || S.t < m.dodgeAt) return false;
  m.dodgeAt = S.t + DODGE.cooldownMs - DODGE.slackMs;
  m.iAt = S.t; m.iUntil = S.t + DODGE.iframeMs; m.perfect = -1;
  if (m.mode === 'glide') m.mode = 'ground';
  return true;
}

/** Strikes pass through a hero for `ms`, without counting as a dodge: the staging of a finisher. */
export function protect(S, p, ms) { const m = mo(p); m.iUntil = Math.max(m.iUntil, S.t + ms); }

/**
 * Called by dealDamage. True when the blow meets a dodge: it does nothing. Damage over time and
 * the world's own hazards (lava, storms) are not strikes and still land. The first strike avoided
 * early in the roll opens the attacker to a counter, like a sidestepped claw.
 */
export function dodgeBlocks(S, src, dst, opts) {
  const m = dst.mo;
  if (!m || !(m.iUntil > S.t) || !src || opts?.dot || opts?.retaliation) return false;
  const perfect = S.t - m.iAt <= DODGE.perfectMs && m.perfect !== m.iAt;
  S.ev({ type: 'dodged', src: src.id, dst: dst.id, perfect }, dst.x, dst.z);
  if (perfect && src.k === 'm') {
    m.perfect = m.iAt;
    src.counterOpening = { player: dst.id, until: S.t + DODGE.counterMs };
    S.ev({ type: 'opening', src: src.id, dst: dst.id }, src.x, src.z);
  }
  return true;
}

// ---- mount
export function dismount(S, p, reason = 'self') {
  if (!p.mount) return;
  const shape = isShape(p.mount), m = mo(p);
  p.mount = null; m.mode = 'ground'; m.mountAt = S.t + MOUNT.summonMs;
  if (shape && p.beasts) { p.beasts.restAt = S.t + SHAPE_REST_MS; p.beasts.v++; p.youDirty = true; }
  S.ev({ type: 'mount', id: p.id, on: false, reason }, p.x, p.z);
  // Nobody is set down in the fire: back to the last cool ground they stood on.
  if (m.cool && reason !== 'hit' && p.alive && p.lava >= MOLTEN_THRESHOLD && Math.hypot(m.cool.x - p.x, m.cool.z - p.z) < 200) S.place(p, m.cool.x, m.cool.z, 'footing');
}

export function onMount(S, p, msg) {
  const m = mo(p);
  if (!msg?.on) return dismount(S, p, 'self');
  if (p.mount || !p.alive || p.casting || isHeld(p) || S.t < m.mountAt) return;
  if (!mountUnlocked(p)) return S.sysTo(p, 'No mount answers you yet. Finish the first chapter of your Oath\'s story.');
  if (p.hall) return S.sysTo(p, 'No mount will go under a roof like this.');
  if (p.combatUntil > S.t) return S.sysTo(p, 'You cannot call a mount in the middle of a fight.');
  if (m.mode === 'glide') return;
  // A borrowed shape when one is chosen and rested, otherwise the chosen mount, otherwise the stag.
  const w = p.beasts, shape = w?.shape && opens('shape', p.lvl) && S.t >= w.restAt, kind = shape ? w.shape : w?.mount ?? MOUNT.id;
  if (waterLevelAt(p.x, p.z) - heightAt(p.x, p.z) > SWIM_DEPTH) {
    if (!rideOf(kind).float) return S.sysTo(p, 'A mount will not come into deep water.');
    m.settle = true; // it lifts the swimmer out to stand on it
  }
  p.mount = kind; m.shapeUntil = shape ? S.t + rideOf(p.mount).seconds * 1000 : 0; m.cool = null; m.mode = 'ride'; m.mountAt = S.t + MOUNT.summonMs;
  S.ev({ type: 'mount', id: p.id, on: true, mt: p.mount }, p.x, p.z);
}

/** Message handler for {t:'dodge'} and {t:'mount', on}. */
export function motionMessage(S, p, msg) {
  if (msg.t === 'dodge') onDodge(S, p);
  else if (msg.t === 'mount') onMount(S, p, msg);
}

/** Called by dealDamage once the amount is known: a heavy blow throws the rider, any blow shuts the wing. */
export function onStruck(S, dst, amount) {
  const m = dst.mo;
  if (!m || amount <= 0) return;
  if (m.mode === 'glide') m.mode = 'ground';
  if (dst.mount && (amount >= dst.mhp * rideOf(dst.mount).hit * (!m.shapeUntil && dst.company?.sound > S.t ? MOUNT.soundSeat : 1) || dst.hp - amount <= 0)) dismount(S, dst, 'hit');
}

/** Once a tick for a rider: remember cool ground, and hand a borrowed shape back when its moments are up. */
export function rideTick(S, p) {
  const m = mo(p); if (!p.mount) return;
  if (!(p.lava > 0) && p.y <= p.h + 1) { m.cool ??= { x: 0, z: 0 }; m.cool.x = p.x; m.cool.z = p.z; }
  if (m.shapeUntil && S.t >= m.shapeUntil) { m.shapeUntil = 0; dismount(S, p, 'spent'); }
}

// ---- abilities that move the caster
/**
 * Walk a straight line over the terrain and return the last point a body could reach: it stops at
 * the world's edge and at a rise too steep to run (a leap clears more). No buildings are known here;
 * the client stops at walls and trees itself and reports its end point in the cast.
 */
export function walkLine(x0, z0, x1, z1, leap = false) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 1e-3) return { x: x0, z: z0, d: 0 };
  const n = Math.max(1, Math.ceil(len)), step = len / n, rise = (leap ? 2.6 : 1.6) * step + 0.4;
  let px = x0, pz = z0, ph = heightAt(x0, z0), i = 1;
  for (; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    if (offMap(x, z, 1)) break;
    const h = heightAt(x, z);
    if (h - ph > rise) break;
    px = x; pz = z; ph = h;
  }
  return { x: px, z: pz, d: step * (i - 1) };
}

/** Where a caster-moving ability would carry a body, before walls. Used by the client to predict. */
export function casterMoveTarget(mv, x, z, aim, dir) {
  let dist = mv.dist, dx = dir.x, dz = dir.z;
  if (mv.toAim && aim) {
    const ax = aim.x - x, az = aim.z - z, l = Math.hypot(ax, az);
    if (l > 0.5) { dx = ax / l; dz = az / l; dist = clamp(l - (mv.short ?? 0), 0, mv.dist); }
  }
  return { x: x + dx * dist, z: z + dz * dist };
}

/** A client-resolved end point from a cast message, or null. */
export function castTo(msg) {
  const to = msg?.to;
  return to && Number.isFinite(to.x) && Number.isFinite(to.z) ? { x: to.x, z: to.z } : null;
}

/**
 * Called by resolveAbility after the ability has struck from where the caster stood. Moves the
 * caster and tells everyone with a 'teleport' event (reason 'ability'). The client may send the
 * point it resolved against walls (`c.moveTo`); it is used only inside the ability's distance.
 */
export function moveCaster(S, c, ab, aim, dir) {
  const mv = CASTER_MOVES[ab.id];
  const to = c.moveTo; c.moveTo = null;
  if (!mv || c.k !== 'p' || !c.alive || isHeld(c)) return null;
  let want = casterMoveTarget(mv, c.x, c.z, aim, dir);
  if (to) {
    const l = Math.hypot(to.x - c.x, to.z - c.z);
    if (l <= mv.dist + MOVE_SLACK) want = to;
    else want = { x: c.x + (to.x - c.x) / l * mv.dist, z: c.z + (to.z - c.z) / l * mv.dist };
  }
  const end = walkLine(c.x, c.z, want.x, want.z, mv.kind === 'leap');
  if (end.d < 0.5) return null;
  const from = { x: c.x, z: c.z };
  S.place(c, end.x, end.z, 'ability', { kind: mv.kind, ms: mv.ms, fx: Math.round(from.x * 100) / 100, fz: Math.round(from.z * 100) / 100, ability: ab.id });
  return end;
}
