// Local player controller: camera-relative movement with acceleration, turn smoothing,
// walk/run/sprint, jump with coyote time + buffering, dodge roll with i-frames, slope limits,
// step-up onto architecture, swimming, world bounds, and net move sync at MOVE_HZ.
// Travel modes on top of that: the glider (open in the air, bank, dive, flare, loft meter), the mount,
// landing rolls and staggers, knock-back, statuses from the sim, and abilities that carry the caster.
// The numbers and the pure flight/mount steps are in shared/sim/motion.js so the sim checks the same rules.
import { DODGE_DURATION, setTravelDirection } from '../three/character/locomotion.js';
import { CLASSES, HALL_X, OATHS, regionAt } from '@shared/oaths.js';
import { trialHeight } from '../../../shared/ward-trials.js';
import { MOVE_HZ } from '@shared/protocol.js';
import { WORLD_HALF, offMap, roadInfo } from '@shared/terrain.js';
import { currentAt, windAt, waveHeightAt, thermalAt, SWIM_DEPTH, FLOAT_RATIO } from '@shared/environment.js';
import { rideOf, footing, snowy } from '@shared/beasts.js';
import { GROUND, paceOn } from '@shared/weather.js'; // soft ground after weather
import { SPRINT, STRIDE_RESERVE, strideLeft, strideFactor, GLIDE, MOUNT, LANDING, CASTER_MOVES, openGlide, stepGlide, drainLoft, liftAt, landingKind, stepMount, motionFromStatuses, casterMoveTarget, walkLine } from '@shared/sim/motion.js';

/** The edge of the map, unless (x, z) is in a dungeon's hall, which lies beyond it. */
export const edge = (v, x, z) => offMap(x, z) ? Math.max(-WORLD_HALF, Math.min(WORLD_HALF, v)) : v;
export const TUNING = {
  accelGround: 11, decelGround: 13, accelAir: 2.2,
  turnRate: 13, walkFactor: 0.38, sprintFactor: SPRINT, backFactor: 1.0,
  gravity: 24, jumpVel: 7.0, coyote: 0.12, jumpBuffer: 0.14, terminal: 42,
  dodgeTime: DODGE_DURATION, dodgeSpeed: 9.5, dodgeIFrames: [0.06, 0.42], dodgeCooldown: 0.75, dodgeBuffer: 0.2,
  stepInSpeed: 9, stepInTime: 0.2, // a melee strike closes the last metre itself
  stepUp: 0.55, stepDown: 0.65, slopeLimitDeg: 48, radius: 0.38,
  swimDepth: SWIM_DEPTH, swimFactor: 0.55, swimSprint: 1.24, buoyancy: 8,
};

const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class PlayerController {
  constructor(ctx, actor, getCameraYaw) {
    this.ctx = ctx;
    this.deck = 0;
    this.actor = actor;
    this.getCameraYaw = getCameraYaw;
    this.vel = { x: 0, y: 0, z: 0 };
    this.flow = { x: 0, z: 0 };
    this.clearance = 0;
    this.yaw = actor.root.rotation.y;
    this.grounded = true; this.lastGrounded = 0; this.jumpReq = -1; this.airT = 0;
    this.dodgeT = -1; this.dodgeCd = 0; this.dodgeReq = -1; this.dodgeDir = { x: 0, z: 1 };
    this.step_ = { t: 0, x: 0, z: 0, v: 0 };
    this.swimming = false; this.walking = false;
    this.time = 0;
    this.sendT = 0; this.heartbeatT = 0; this.seq = 0;
    this.last = { x: NaN, y: 0, z: 0, ry: 0, anim: '' };
    this.region = null; this.regionT = 0;
    this.movedT = 0; this.lastEmit = { x: NaN, z: NaN };
    this.stride = STRIDE_RESERVE;
    this.speed = CLASSES[actor.cls]?.moveSpeed ?? 6.2;
    this.faceOverride = null; this.faceT = 0;
    this.prevJumpHeld = false;
    this.frozen = false;
    this.pos = { x: 0, y: 0, z: 0 };
    this.groundSpeed = 0;
    // travel modes
    this.glide = null; this.loft = GLIDE.loft; this.apexY = 0; this.glideLock = false; this.eCap = 0;
    this.lift = 0; this.liftT = 0; this.out = { dx: 0, dy: 0, dz: 0, vy: 0 };
    this.mount = null; this.mountAsk = 0;
    this.status = { mul: 1, held: false, stunned: false };
    this.knockT = 0; this.staggerT = 0; this.rollT = -1;
    this.script = null;
    this.rush = 0;
  }

  get gliding() { return !!this.glide; }
  get mounted() { return !!this.mount; }

  /** Status ids from the sim (snapshot `fx` of the local player): slows, roots and stuns reach the feet. */
  setStatuses(ids) {
    this.status = motionFromStatuses(ids);
    if (this.status.held) { this.closeGlide('held'); }
  }

  /** A blow that throws the body: metres per second along x/z and up. Input is ignored while it carries. */
  knock(x = 0, z = 0, up = 0) {
    if (this.mount?.ride.anchor) return; // a stone shell is not pushed
    if (this.actor.alive === false || this.script) return;
    const k = Math.min(1, 14 / Math.max(14, Math.hypot(x, z)));
    this.closeGlide('hit');
    this.vel.x = x * k; this.vel.z = z * k;
    if (up > 0) { this.vel.y = Math.min(8, up); this.grounded = false; this.lastGrounded = -1; }
    this.knockT = 0.35; this.dodgeT = -1; this.rollT = -1;
  }

  /** The sim granted or took the mount. */
  setMounted(on, kind = null) {
    if (!!this.mount === !!on) return;
    this.closeGlide('mount');
    if (on) { const ride = rideOf(kind); this.mount = { ride, kind: ride.id, fallT: 0, speed: Math.min(ride.trot, Math.hypot(this.vel.x, this.vel.z)), yaw: this.yaw }; this.dodgeT = -1; this.rollT = -1; }
    else { this.mount = null; }
    this.ctx.bus?.emit('player:mount', { on: !!on, kind: this.mount?.kind });
  }

  /** What mud, ice or ash leaves of the pace: a few hundredths at most, off the road and out of doors, and never in a fight. */
  softness(pos) {
    const net = this.ctx.net, seed = net?.welcome?.world?.seed;
    if (seed == null || !net.serverTime || net.you?.combat || !this.grounded || this.swimming || pos.x > HALL_X) return 1;
    if (this.time >= (this.softAt ?? 0)) {
      this.softAt = this.time + .5; const oath = regionAt(pos.x, pos.z)?.id, g = GROUND[oath], t = g && this.ctx.world?.sampleTerrain?.(pos.x, pos.z), ride = this.mount?.ride;
      const firm = !g || !t || t.roadW > .5 || t.plaza > .3 || pos.y - t.h > .4 || (ride && (g.kind === 'ice' ? ride.snow > 1 : g.kind === 'mud' && (ride.wade || ride.float)));
      this.soft = firm ? 1 : paceOn(seed, oath, net.serverTime());
    }
    return this.soft ?? 1;
  }

  /** What is under the ride's feet, asked five times a second: road, snow or water change its pace. */
  footing(ride, pos) {
    if (this.time >= (this.footAt ?? 0)) { this.footAt = this.time + .2; const wet = this.waterLevel(pos.x, pos.z) - pos.y > -.2; let o = null, bd = Infinity; for (const q of OATHS) { const d = (q.center[0] - pos.x) ** 2 + (q.center[1] - pos.z) ** 2; if (d < bd) { bd = d; o = q; } } this.foot = footing(ride, { water: wet, snow: snowy(o.biome, pos.y), road: roadInfo(pos.x, pos.z).d < 5 }); }
    return this.foot ?? 1;
  }

  /** Why a mount cannot be called here, or null. The sim checks the story and combat; walls are known only here. */
  mountBlocked() {
    const p = this.actor.root.position, c = this.ctx.collision;
    if (this.actor.alive === false || this.frozen) return 'now';
    if (this.swimming) return this.ctx.net?.send ? null : 'water'; // a hull comes to a swimmer: the sim knows what would answer
    if (!this.grounded || this.glide) return 'air';
    if (c?.ceilingAt && c.ceilingAt(p.x, p.z, 1.1, p.y + 1.2, p.y + 4.2) < Infinity) return 'roof';
    if (c?.segmentHit) for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (c.segmentHit(p.x, p.y + 1.1, p.z, p.x + dx, p.y + 1.1, p.z + dz, 0.2, false) < 1) return 'room';
    return null;
  }

  dismountNow() {
    if (!this.mount) return;
    try { this.ctx.net?.send?.({ t: 'mount', on: false }); } catch { /* offline */ }
    this.setMounted(false);
  }

  toggleMount() {
    if (this.time < this.mountAsk) return;
    this.mountAsk = this.time + 0.4;
    const on = !this.mount;
    const why = on ? this.mountBlocked() : null;
    if (why) { this.ctx.bus?.emit('player:mount-refused', { why }); return; }
    try { this.ctx.net?.send?.({ t: 'mount', on }); } catch { /* offline */ }
    // Without a simulation (tests, the model viewer) the controller grants it itself.
    if (!this.ctx.net?.send) this.setMounted(on);
  }

  openGlide() {
    const r = this.actor.root.position;
    this.glide = openGlide(this.vel.x, this.vel.y, this.vel.z, this.yaw, Math.max(0, this.apexY - r.y));
    this.eCap = r.y + this.glide.s * this.glide.s / (2 * GLIDE.g);
    this.loft = Math.max(0, this.loft - GLIDE.loftOpen);
    this.jumpReq = -1; this.dodgeT = -1; this.glideLock = true; this.liftT = 0;
    this.actor.body?.animator.setState('glide');
    this.ctx.bus?.emit('player:glide', { on: true });
  }

  closeGlide(reason = 'fold') {
    const g = this.glide;
    if (!g) return;
    const h = g.s * Math.cos(g.gamma);
    this.vel.x = Math.sin(g.yaw) * h; this.vel.z = Math.cos(g.yaw) * h; this.vel.y = g.s * Math.sin(g.gamma);
    this.yaw = g.yaw; this.glide = null; this.glideLock = true; this.actor.glideView = null; this.airT = Math.max(this.airT, 0.36);
    if (this.actor.body?.animator?.state === 'glide') this.actor.body.animator.setState('fall');
    this.ctx.bus?.emit('player:glide', { on: false, reason });
  }

  /**
   * Where a caster-moving ability may carry this body: the table distance, shortened by steep
   * terrain, walls and trunks. Sent with the cast so the sim lands the caster where the client can stand.
   */
  castMoveTo(ab, aim, dir) {
    const mv = CASTER_MOVES[ab?.id];
    if (!mv || this.status.held) return undefined;
    const p = this.actor.root.position, ctx = this.ctx;
    const want = casterMoveTarget(mv, p.x, p.z, aim, dir);
    let end = walkLine(p.x, p.z, want.x, want.z, mv.kind === 'leap');
    let k = 1;
    const y = p.y + 1, ey = this.terrainH(end.x, end.z) + 1;
    const wall = ctx.collision?.segmentHit?.(p.x, y, p.z, end.x, mv.kind === 'leap' ? Math.max(y, ey) : ey, end.z, TUNING.radius, false) ?? 1;
    k = Math.min(k, wall, ctx.world?.trunkHit?.(p.x, p.z, end.x, end.z, TUNING.radius, p.y) ?? 1);
    if (k < 1) { const back = Math.max(0, k * end.d - 0.15) / Math.max(end.d, 1e-3); end = { x: p.x + (end.x - p.x) * back, z: p.z + (end.z - p.z) * back }; }
    return { x: +end.x.toFixed(2), z: +end.z.toFixed(2) };
  }

  /** The sim moved the caster (teleport event, reason 'ability'): travel there instead of snapping. */
  abilityMove(e) {
    const r = this.actor.root.position;
    // The sim knows no walls. A technique's end was checked before it was cast (castMoveTo); an ultimate's is stopped here.
    const far = Math.hypot(e.x - r.x, e.z - r.z), wall = far > 0.3 && far <= 40 ? this.ctx.collision?.segmentHit?.(r.x, r.y + 1, r.z, e.x, Math.max(r.y, e.y) + 1, e.z, TUNING.radius, false) ?? 1 : 1;
    if (wall < 1) { const k = Math.max(0, wall - 0.15 / far), x = r.x + (e.x - r.x) * k, z = r.z + (e.z - r.z) * k; e = { ...e, x, z, y: this.terrainH(x, z) }; }
    const d = Math.hypot(e.x - r.x, e.z - r.z);
    if (d < 0.3 || d > 40) return this.teleport(e.x, e.y, e.z, e.ry);
    this.closeGlide('ability');
    const kind = e.kind ?? 'blink';
    this.script = { kind, t: 0, dur: Math.max(0.08, (e.ms ?? 180) / 1000), x0: r.x, y0: r.y, z0: r.z, x1: e.x, y1: e.y, z1: e.z, arc: kind === 'leap' ? Math.min(3.2, 0.9 + d * 0.16) : 0 };
    this.yaw = Math.atan2(e.x - r.x, e.z - r.z); this.actor.root.rotation.y = this.yaw;
    this.vel.x = this.vel.y = this.vel.z = 0; this.dodgeT = -1; this.jumpReq = -1;
    this.ctx.bus?.emit('player:ability-move', { kind, from: { x: r.x, y: r.y, z: r.z }, to: { x: e.x, y: e.y, z: e.z }, dur: this.script.dur });
  }

  stepScript(dt) {
    const s = this.script, root = this.actor.root;
    s.t += dt;
    const k = Math.min(1, s.t / s.dur);
    // blinks and portals hold the body out of sight and put it down at the far end; dashes and leaps travel
    const hidden = s.kind === 'blink' || s.kind === 'portal';
    const e = hidden ? (k < 0.6 ? 0 : 1) : 1 - (1 - k) * (1 - k);
    root.position.set(s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e + s.arc * 4 * k * (1 - k), s.z0 + (s.z1 - s.z0) * e);
    this.hidden = hidden && k > 0.08 && k < 0.85;
    const anim = this.actor.body?.animator;
    if (anim) anim.speed = hidden ? 0 : Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / s.dur;
    if (k >= 1) {
      this.script = null; this.hidden = false;
      const g = this.groundAt(s.x1, s.z1, s.y1 + 0.5);
      root.position.set(s.x1, Math.max(g, Math.min(s.y1, g + 0.5)), s.z1);
      this.grounded = true; this.lastGrounded = this.time; this.airT = 0; this.clearance = 0; this.apexY = root.position.y;
      this.sendT = 0;
      this.ctx.bus?.emit('player:moved', { x: s.x1, y: root.position.y, z: s.z1 });
    }
  }

  /** Carried by one of the public cars (three/caravans/coach.js). Facing the way it goes; the camera stays free. */
  sitIn(seat, dt) {
    const r = this.actor.root, anim = this.actor.body?.animator; this.closeGlide('coach'); r.position.set(seat.x, seat.y, seat.z); this.yaw = r.rotation.y = seat.yaw;
    this.vel.x = this.vel.y = this.vel.z = 0; this.groundSpeed = 0; this.grounded = true; this.swimming = false; this.lastGrounded = this.time; this.airT = this.clearance = 0; this.apexY = seat.y; this.dodgeT = -1; this.jumpReq = -1; this.actor.sprinting = false;
    for (const k of ['jump', 'dodge', 'mount']) this.ctx.input?.consume?.(k); // no hands free, and nothing saved up for the step down
    if (anim) { anim.speed = 0; anim.forward = anim.lateral = 0; if (anim.state !== 'loco') anim.setState('loco'); }
    this.emitMoved(dt, seat.x, seat.y, seat.z);
  }

  get iframes() { return this.rollT < 0 && this.dodgeT >= 0 && this.dodgeT >= TUNING.dodgeIFrames[0] && this.dodgeT <= TUNING.dodgeIFrames[1]; }

  teleport(x, y, z, ry) {
    this.deck = 0;
    const r = this.actor.root;
    const g = this.groundAt(x, z, y ?? this.terrainH(x, z));
    r.position.set(x, Math.max(y ?? g, g), z);
    if (ry != null) { this.yaw = ry; r.rotation.y = ry; }
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.dodgeT = -1; this.dodgeCd = 0; this.dodgeReq = -1; this.step_.t = 0;
    if (this.glide) { this.glide = null; this.actor.body?.animator?.setState?.('fall'); this.ctx.bus?.emit('player:glide', { on: false, reason: 'teleport' }); }
    this.script = null; this.hidden = false; this.knockT = 0; this.staggerT = 0; this.rollT = -1; this.apexY = r.position.y; this.glideLock = true;
    if (this.mount) { this.mount.speed = 0; if (ry != null) this.mount.yaw = ry; }
    this.swimming = false; this.airT = 0; this.jumpReq = -1; this.faceT = 0;
    this.grounded = r.position.y <= g + 0.001;
    this.clearance = r.position.y - g;
    this.lastGrounded = this.grounded ? this.time : -Infinity;
    this.prevJumpHeld = !!this.ctx.input?.state?.jump;
    this.groundSpeed = 0;
    this.actor.sprinting = false;
    this.sendT = this.heartbeatT = this.regionT = 0;
  }

  /** face a world point briefly (casting at a target) */
  faceToward(x, z, dur = 0.6) {
    const p = this.actor.root.position;
    if (Math.hypot(x - p.x, z - p.z) < 0.05) return;
    this.faceOverride = Math.atan2(x - p.x, z - p.z); this.faceT = dur;
  }

  /** A melee strike may step in only from the feet, and never against the way the player is steering. */
  canStepIn() { return this.grounded && !this.mount && !this.swimming && !this.glide && !this.script && this.dodgeT < 0 && this.knockT <= 0 && this.staggerT <= 0 && !this.status.held && !this.frozen; }
  /** Close `dist` metres toward a point through the ordinary walking path (walls, slopes and the sim's speed rule all apply). */
  stepIn(x, z, dist) {
    const p = this.actor.root.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (!this.canStepIn() || !(dist > 0) || d < .05) return false;
    const st = this.ctx.input?.state, mx = st?.moveX ?? 0, my = st?.moveY ?? 0;
    if (Math.hypot(mx, my) > .3) {
      const cy = this.getCameraYaw(), lat = this.actor.root.isObject3D ? -1 : 1;
      const wx = Math.sin(cy) * my + lat * Math.cos(cy) * mx, wz = Math.cos(cy) * my - lat * Math.sin(cy) * mx;
      if ((wx * dx + wz * dz) / d < -.2 * Math.hypot(wx, wz)) return false;
    }
    const T = TUNING, v = Math.min(T.stepInSpeed, this.speed * T.sprintFactor) * this.status.mul;
    Object.assign(this.step_, { x: dx / d, z: dz / d, v, t: Math.min(T.stepInTime, dist / v) });
    this.ctx.bus?.emit('player:step-in', { x: p.x, y: p.y, z: p.z });
    return true;
  }
  /** Tell the sim where the feet are now, so a swing is judged from here and not from the last heartbeat. */
  flushMove() { const p = this.actor.root.position; this.sendT = 0; this.sync(0, p.x, p.y, p.z); }

  groundAt(x, z, yHint) {
    // Sample the pavement below the moving deck, ignoring raised rail tops.
    if (this.deck) return this.deck + (this.ctx.collision?.groundAt?.(
      x, z, yHint - this.deck, TUNING.stepUp) ?? this.ctx.world?.heightAt?.(x, z) ?? 0);
    const c = this.ctx.collision;
    // `true`: a body coming down on a roof or wall top stands on it instead of sinking through.
    if (c?.groundAt) return c.groundAt(x, z, yHint, TUNING.stepUp, true);
    return this.ctx.world?.heightAt?.(x, z) ?? 0;
  }
  terrainH(x, z) { return this.ctx.world?.heightAt?.(x, z) ?? this.groundAt(x, z, 1e9); }
  waterLevel(x, z) { return this.ctx.world?.waterLevelAt?.(x, z) ?? this.ctx.world?.waterLevel ?? -1e9; }
  clipRise(x, z, y, next, head) {
    if (next <= y || !this.ctx.collision?.ceilingAt) return next;
    const ceiling = this.ctx.collision.ceilingAt(x, z, TUNING.radius, y + head, next + head);
    if (ceiling < Infinity) { this.vel.y = 0; return ceiling - head; }
    return next;
  }
  normalY(x, z) {
    const w = this.ctx.world;
    if (w?.normalAt) { const n = w.normalAt(x, z); const ny = n.y ?? n[1]; const nx = n.x ?? n[0]; const nz = n.z ?? n[2]; return { x: nx, y: ny, z: nz }; }
    const e = 0.8, h = (a, b) => this.terrainH(a, b);
    const dx = h(x + e, z) - h(x - e, z), dz = h(x, z + e) - h(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz);
    return { x: -dx / l, y: (2 * e) / l, z: -dz / l };
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    // Private trial platforms move in the local frame. The shared world
    // continues to receive coordinates relative to its own pavement.
    const trial = this.ctx.net?.you?.districts?.trial;
    const height = trial ? trialHeight(trial, this.ctx.net.serverTime()) : 0;
    this.actor.root.position.y += height - this.deck;
    this.deck = height;
    // Bound each sweep so a dodge cannot cross a thin wall between contacts.
    const elapsed = Math.min(dt, 0.1);
    const steps = Math.ceil(elapsed * 60);
    for (let i = 0; i < steps; i++) this.step(elapsed / steps);
  }

  step(dt) {
    const ctx = this.ctx, input = ctx.input, a = this.actor, root = a.root, T = TUNING;
    this.time += dt;
    const envTime = ctx.clock?.time ?? this.time;
    const pos = root.position;
    const alive = a.alive !== false;
    const st = input?.state ?? { moveX: 0, moveY: 0, sprint: false };
    if (this.script) { this.stepScript(dt); this.sync(dt, pos.x, pos.y, pos.z, true); return; }
    const seat = ctx.net?.you?.coach?.line != null && alive ? ctx.caravans?.coaches?.seat() : null; // a public car carries the body; the sim does the same
    if (seat) return this.sitIn(seat, dt);
    if (input?.consume?.('walkToggle')) this.walking = !this.walking;
    if (input?.consume?.('mount') && alive && !this.frozen) this.toggleMount();
    this.knockT = Math.max(0, this.knockT - dt); this.staggerT = Math.max(0, this.staggerT - dt);
    const held = this.status.held || this.staggerT > 0, knocked = this.knockT > 0;
    const riding = this.mount;
    // ---- wish direction (camera relative)
    const cy = this.getCameraYaw();
    const fx = Math.sin(cy), fz = Math.cos(cy);
    // Three uses a right-handed view (screen right = forward cross up).
    // The legacy Babylon actor harness uses its default left-handed view.
    const lateralSign = root.isObject3D ? -1 : 1;
    const rx = lateralSign * Math.cos(cy), rz = -lateralSign * Math.sin(cy);
    let mx = st.moveX ?? 0, my = st.moveY ?? 0;
    if (!alive || this.frozen) { mx = 0; my = 0; this.dodgeT = -1; this.jumpReq = -1; this.vel.x = 0; this.vel.z = 0; if (this.glide) this.closeGlide('stop'); }
    else if (held || knocked) { mx = 0; my = 0; }
    if (this.glide) return this.stepGlide(dt, st, mx, my, lateralSign, envTime);
    let wx = fx * my + rx * mx, wz = fz * my + rz * mx;
    const mag = Math.min(1, Math.hypot(wx, wz));
    if (mag > 1e-3) { const wl0 = Math.hypot(wx, wz); wx /= wl0; wz /= wl0; }
    const soft = this.softness(pos);
    let speed = this.speed * mag * this.status.mul * soft;
    if (this.walking || (mag > 0 && mag < 0.45)) speed = this.speed * soft * T.walkFactor * (this.walking ? 1 : Math.max(0.5, mag / 0.45));
    const sprinting = st.sprint && mag > 0.5 && !this.walking && this.grounded && !this.swimming && !riding;
    if (sprinting) speed *= strideFactor(this.stride);

    // ---- jump / dodge requests
    const jumpHeld = !!st.jump;
    const jumpTap = !!(input?.consume?.('jump') || (jumpHeld && !this.prevJumpHeld)) && alive && !this.frozen;
    // Kept even while the body cannot answer (a landing stagger, the end of a knock): it jumps on the first step it can.
    if (jumpTap) this.jumpReq = this.time;
    const jumpPressed = jumpTap && !held && !knocked;
    if (!jumpHeld) this.glideLock = false;
    this.prevJumpHeld = jumpHeld;
    this.dodgeCd -= dt;
    // A press a breath too early (cooldown, stagger, still in the air) is kept and answered when the body can.
    if (input?.consume?.('dodge') && alive && !this.frozen) this.dodgeReq = this.time;
    if (this.dodgeReq >= 0 && this.time - this.dodgeReq > T.dodgeBuffer) this.dodgeReq = -1;
    if (this.dodgeReq >= 0 && alive && !this.frozen && !held && !knocked && !riding && this.dodgeT < 0 && this.dodgeCd <= 0 && !this.swimming) {
      this.dodgeReq = -1; this.step_.t = 0;
      this.dodgeT = 0; this.dodgeCd = T.dodgeCooldown; this.rollT = -1;
      // The sim grants the i-frames: without this message a dodge is only a step.
      try { ctx.net?.send?.({ t: 'dodge' }); } catch { /* offline */ }
      const dx = mag > 0.1 ? wx : Math.sin(this.yaw), dz = mag > 0.1 ? wz : Math.cos(this.yaw);
      this.dodgeDir.x = dx; this.dodgeDir.z = dz;
      this.yaw = Math.atan2(dx, dz);
      a.body?.animator.setState('dodge');
      ctx.bus?.emit('player:dodge', { x: pos.x, y: pos.y, z: pos.z, air: !this.grounded });
    }

    // ---- horizontal velocity
    let tx = wx * speed, tz = wz * speed;
    const immersion = this.swimming ? 1 : this.grounded
      ? Math.max(0, Math.min(1, (this.waterLevel(pos.x, pos.z) - pos.y) / T.swimDepth)) : 0;
    if (immersion > 0) {
      const drag = 1 - (1 - T.swimFactor) * immersion;
      const stroke = this.swimming && st.sprint && !this.walking ? T.swimSprint : 1;
      tx *= drag * stroke; tz *= drag * stroke;
      if (alive && !this.frozen) {
        const flow = currentAt(pos.x, pos.z, envTime, this.flow);
        tx += flow.x * immersion * immersion; tz += flow.z * immersion * immersion;
      }
    } else if (!this.grounded && alive && !this.frozen) {
      // Little crosswind close to the ground. The longer the fall, the more
      // drift accumulates, while the player retains air steering.
      const exposure = Math.min(1, Math.max(0, (this.clearance - .35) / 4));
      const wind = windAt(pos.x, pos.z, envTime, this.flow);
      tx += wind.x * exposure * .32; tz += wind.z * exposure * .32;
    }
    if (this.dodgeT >= 0) {
      this.dodgeT += dt;
      const k = this.dodgeT / T.dodgeTime;
      const s = T.dodgeSpeed * (k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3));
      this.vel.x = this.dodgeDir.x * s; this.vel.z = this.dodgeDir.z * s;
      if (k >= 1) { this.dodgeT = -1; a.body?.animator.setState('loco'); }
    } else if (this.step_.t > 0 && !riding && !knocked && !held && !this.swimming) {
      this.step_.t -= dt; this.vel.x = this.step_.x * this.step_.v; this.vel.z = this.step_.z * this.step_.v;
      if (this.step_.t <= 0) { this.vel.x *= .35; this.vel.z *= .35; } // plant the foot
    } else if (riding && this.grounded && !knocked) {
      // The mount carries its own speed and heading: no strafing, a turning circle that widens with pace.
      stepMount(riding, { x: wx, z: wz }, held ? 0 : mag, !!st.sprint, dt, this.status.mul * soft * this.footing(riding.ride, pos), riding.ride);
      const flowX = tx - wx * speed, flowZ = tz - wz * speed;
      this.vel.x = Math.sin(riding.yaw) * riding.speed + flowX; this.vel.z = Math.cos(riding.yaw) * riding.speed + flowZ;
    } else if (riding && !knocked) {
      // in the air on a mount: momentum carries, nothing steers
    } else if (knocked) {
      const kk = 1 - Math.exp(-(this.grounded ? 3.5 : 0.6) * dt);
      this.vel.x -= this.vel.x * kk; this.vel.z -= this.vel.z * kk;
    } else {
      const accel = this.grounded || this.swimming ? (tx * tx + tz * tz > this.vel.x * this.vel.x + this.vel.z * this.vel.z ? T.accelGround : T.decelGround) : T.accelAir;
      const kk = 1 - Math.exp(-accel * dt);
      this.vel.x += (tx - this.vel.x) * kk; this.vel.z += (tz - this.vel.z) * kk;
    }

    // ---- slope limit (block uphill component on steep terrain)
    const n = this.grounded && !this.swimming && this.normalY(pos.x + this.vel.x * 0.15, pos.z + this.vel.z * 0.15);
    const limit = Math.cos((T.slopeLimitDeg + (riding?.ride.slope ?? 0)) * Math.PI / 180), stepUp = T.stepUp + (riding?.ride.step ?? 0);
    if (n && n.y < limit) {
      const hl = Math.hypot(n.x, n.z) || 1, dx = n.x / hl, dz = n.z / hl; // downhill direction
      const up = -(this.vel.x * dx + this.vel.z * dz);
      if (up > 0) { this.vel.x += up * dx; this.vel.z += up * dz; }
      const slide = (limit - n.y) * 14;
      this.vel.x += dx * slide * dt * 10; this.vel.z += dz * slide * dt * 10;
    }

    // ---- integrate horizontal with step / wall checks
    const ox = pos.x, oz = pos.z, oy = pos.y;
    let nx = ox + this.vel.x * dt, nz = oz + this.vel.z * dt;
    const tryMove = (x, z) => {
      const g = this.groundAt(x, z, pos.y);
      if ((this.grounded || this.swimming) && g - pos.y > stepUp) return false;
      return true;
    };
    if (!tryMove(nx, nz)) {
      if (tryMove(nx, oz)) nz = oz; else if (tryMove(ox, nz)) nx = ox; else { nx = ox; nz = oz; }
    }
    const p = this.pos; p.x = nx; p.y = pos.y; p.z = nz;
    ctx.collision?.resolve?.(p, riding ? riding.ride.width : T.radius, (a.body?.height ?? 1.8) * 0.95 + (riding && !riding.ride.morph ? MOUNT.saddle * 0.6 : 0), stepUp);
    ctx.world?.resolveTrunks?.(p, riding ? riding.ride.width : T.radius * 0.8, pos.y); // trees are solid up to their crown
    nx = edge(p.x, p.x, p.z); nz = edge(p.z, p.x, p.z);

    // ---- water
    const wl = this.waterLevel(nx, nz);
    const terrain = ctx.world?.sampleTerrain?.(nx, nz);
    const terr = terrain?.h ?? this.terrainH(nx, nz);
    const lava = terrain?.lava ?? ctx.world?.lavaAt?.(nx, nz) ?? 0;
    const bed = ctx.collision?.groundAt ? this.groundAt(nx, nz, pos.y + 0.05) : terr;
    // A hull, or a swimmer's shape, treats the surface as the floor; stilts only find the water shallower.
    const g = riding?.ride.float && wl - bed > .35 ? wl - .12 : bed, depth = wl - g - (riding?.ride.wade ?? 0);
    const h = a.body?.height ?? 1.8;
    // Predict contact so even a terminal-speed fall can't hit the bed first.
    if (!this.swimming && depth > T.swimDepth && pos.y + Math.min(0, this.vel.y) * dt < wl - .9) {
      this.swimming = true; this.dodgeT = -1;
      if (riding) this.dismountNow(); // the mount will not swim
      ctx.bus?.emit('player:splash', { x: nx, z: nz, y: wl, impactSpeed: Math.max(0, -this.vel.y) });
      this.vel.y = Math.max(-3, Math.min(1, this.vel.y * .2));
    } else if (this.swimming && depth < T.swimDepth - .15) this.swimming = false;

    // ---- vertical
    let ny = pos.y;
    if (this.swimming) {
      // Exact critically damped spring for a moving waterline. A submerged
      // body follows part of the surface displacement, filtering short chop.
      const target = wl - h * FLOAT_RATIO + waveHeightAt(nx, nz, envTime) * .4;
      const offset = pos.y - target, rate = T.buoyancy;
      const impulse = this.vel.y + rate * offset, decay = Math.exp(-rate * dt);
      ny = target + (offset + impulse * dt) * decay;
      this.vel.y = (this.vel.y - rate * impulse * dt) * decay;
      if (ny <= g) { ny = g; this.vel.y = Math.max(0, this.vel.y); }
      ny = this.clipRise(nx, nz, pos.y, ny, h * .95);
      this.grounded = false; this.airT = 0; this.lastGrounded = this.time;
    } else {
      // Once the untouchable part of a roll is over it can be jumped out of.
      const rolled = this.dodgeT < 0 || (this.rollT < 0 && this.dodgeT >= T.dodgeIFrames[1]);
      const canJump = this.time - this.lastGrounded <= T.coyote && rolled;
      if (this.jumpReq >= 0 && this.time - this.jumpReq <= T.jumpBuffer && canJump && alive && !this.frozen && !held && !knocked) {
        this.dodgeT = -1; this.step_.t = 0;
        this.vel.y = riding ? riding.ride.jump : T.jumpVel; this.grounded = false; this.lastGrounded = -1; this.jumpReq = -1; this.glideLock = false;
        a.body?.animator.setState('jump');
        ctx.bus?.emit('player:jump', { x: nx, y: pos.y, z: nz });
      }
      else if (!this.grounded && !riding && alive && !this.frozen && !held && !knocked && this.dodgeT < 0 && !canJump
        && this.clearance >= GLIDE.minOpen && this.loft >= GLIDE.loftMin
        && (jumpPressed || (jumpHeld && !this.glideLock && this.vel.y <= 0 && this.airT > 0.22))) {
        // Jump again in the air, or keep it held past the top of the arc: the wing opens.
        this.openGlide();
        return this.stepGlide(dt, st, mx, my, lateralSign, envTime);
      }
      const initialVy = this.vel.y;
      const lift = !this.grounded && lava > 0 && terr >= wl
        ? thermalAt(nx, nz, lava) * Math.max(0, 1 - Math.max(0, pos.y - terr) / 18) : 0;
      // Some rides come down slowly, for as long as they can hold it.
      const floating = riding?.ride.fall && !this.grounded && initialVy < 0 && riding.fallT < riding.ride.fall;
      if (floating) riding.fallT += dt; else if (riding && this.grounded) riding.fallT = 0;
      this.vel.y = Math.max(floating ? -3.2 : -T.terminal, initialVy - (T.gravity - lift) * (floating ? .4 : 1) * dt);
      ny = pos.y + (initialVy + this.vel.y) * 0.5 * dt;
      ny = this.clipRise(nx, nz, pos.y, ny, h * .95);
      if (this.vel.y <= 0 && (ny <= g || (this.grounded && pos.y - g <= T.stepDown))) {
        const wasAir = !this.grounded && this.airT > 0.35;
        const impactSpeed = -this.vel.y;
        ny = g; this.vel.y = 0;
        if (!this.grounded) {
          this.grounded = true;
          // A fast landing is rolled out when the player is moving and steering, otherwise it staggers.
          const hsLand = Math.hypot(this.vel.x, this.vel.z);
          const kind = wasAir ? landingKind(impactSpeed, hsLand, mag > 0.3 && !riding) : 'soft';
          if (kind === 'roll' && this.dodgeT < 0) {
            this.dodgeT = 0; this.rollT = 0;
            this.dodgeDir.x = this.vel.x / hsLand; this.dodgeDir.z = this.vel.z / hsLand; this.yaw = Math.atan2(this.vel.x, this.vel.z);
            a.body?.animator.setState('dodge');
          } else if (kind === 'hard' || kind === 'crash') {
            if (a.body?.animator) a.body.animator.hardLanding = kind === 'crash' ? 2 : 1;
            this.staggerT = kind === 'crash' ? LANDING.staggerCrash : LANDING.staggerHard;
            this.vel.x *= 0.2; this.vel.z *= 0.2; if (riding) riding.speed *= 0.2;
            if (this.dodgeT < 0) a.body?.animator.setState('land');
          } else if (wasAir && this.dodgeT < 0) a.body?.animator.setState('land');
          else if (this.dodgeT < 0) a.body?.animator.setState('loco');
          if (wasAir) ctx.bus?.emit('player:land', { speed: this.airT, impactSpeed, x: nx, y: g, z: nz, kind });
        }
        this.lastGrounded = this.time; this.airT = 0;
      } else {
        if (this.grounded && this.vel.y <= 0 && pos.y - g > T.stepDown) this.grounded = false;
        if (this.vel.y > 0) this.grounded = false;
        if (!this.grounded) this.airT += dt;
        if (!this.grounded && this.dodgeT < 0 && this.airT > 0.12) a.body?.animator.setState(this.vel.y > 0.5 ? 'jump' : 'fall');
      }
      // never fall through the world
      if (ny < terr - 0.6) { ny = Math.max(g, terr); this.vel.y = 0; this.grounded = true; }
    }
    this.clearance = ny - g;
    root.position.set(nx, ny, nz);
    if (this.grounded || this.swimming) { this.apexY = ny; this.loft = Math.min(GLIDE.loft, this.loft + GLIDE.loftRefill * dt); }
    else this.apexY = Math.max(this.apexY, ny);
    if (this.rollT >= 0 && this.dodgeT < 0) this.rollT = -1;

    // ---- facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.groundSpeed = Math.hypot(nx - ox, nz - oz) / Math.max(dt, 1e-4);
    let targetYaw = this.yaw;
    if (this.faceT > 0) { this.faceT -= dt; targetYaw = this.faceOverride; }
    else if (st.mouseRight && mag > 0.1 && !this.swimming) targetYaw = cy; // mouse steering: face camera direction
    else if (hs > 0.4 && this.dodgeT < 0 && mag > 0.05) targetYaw = Math.atan2(this.vel.x, this.vel.z);
    const prev = this.yaw;
    if (riding) {
      if (this.grounded && !knocked) this.yaw = riding.yaw; else riding.yaw = this.yaw;
      if (this.grounded) riding.speed = Math.min(riding.speed, this.groundSpeed + 2.5); // a wall stops the animal, not just the rider
    }
    else if (this.dodgeT < 0 && !this.status.stunned) this.yaw += angDiff(this.yaw, targetYaw) * (1 - Math.exp(-T.turnRate * dt));
    root.rotation.y = this.yaw;
    const yawVel = angDiff(prev, this.yaw) / Math.max(dt, 1e-4);

    // ---- animation drive
    const anim = a.body?.animator;
    if (anim) {
      setTravelDirection(anim, nx - ox, nz - oz, this.yaw);
      anim.speed = this.swimming && !mag ? 0 : this.groundSpeed;
      anim.yawVel = anim.yawVel + (yawVel - anim.yawVel) * Math.min(1, dt * 8);
      if (!alive) anim.setState('dead');
      else if (this.swimming) anim.setState('swim');
      else if (riding) anim.setState('ride');
      else if (anim.state === 'swim' || anim.state === 'dead' || anim.state === 'ride' || anim.state === 'glide') anim.setState(this.grounded ? 'loco' : 'fall');
    }
    const base = this.speed * Math.max(.2, this.status.mul);
    this.stride = Math.max(0, strideLeft(this.stride, dt, riding ? 0 : Math.hypot(nx - ox, nz - oz), base));
    // Drive the sprint lens with actual displacement. Pushing against a
    // wall can leave the requested velocity high even at a dead stop.
    a.sprinting = sprinting && this.groundSpeed > this.speed * 1.1 && this.dodgeT < 0;
    // 0..1 for the lens: how far past a sprint the body is travelling
    const rushT = riding ? Math.max(0, Math.min(1, (this.groundSpeed - riding.ride.trot) / (riding.ride.gallop - riding.ride.trot))) * 0.45 : 0;
    this.rush += (rushT - this.rush) * (1 - Math.exp(-4 * dt)); a.rush = this.rush;

    // ---- events + network
    this.emitMoved(dt, nx, ny, nz);
    this.sync(dt, nx, ny, nz);
  }

  /** One step with the wing open. Stick: forward dives, back flares, sideways banks. */
  stepGlide(dt, st, mx, my, lateralSign, envTime) {
    const ctx = this.ctx, a = this.actor, root = a.root, pos = root.position, T = TUNING, g = this.glide, out = this.out;
    const jumpHeld = !!st.jump;
    const pressed = !!(ctx.input?.consume?.('jump') || (jumpHeld && !this.prevJumpHeld));
    this.prevJumpHeld = jumpHeld;
    if (!jumpHeld) this.glideLock = false;
    const dodge = ctx.input?.consume?.('dodge');
    if ((pressed && g.t > 0.12) || dodge) { this.closeGlide('fold'); this.jumpReq = -1; return this.finishAir(dt, pos.x, pos.y, pos.z); }
    // rising air, sampled a few times a second
    this.liftT -= dt;
    if (this.liftT <= 0) {
      this.liftT = 0.1;
      const sample = ctx.world?.sampleTerrain?.(pos.x, pos.z) ?? null;
      this.lift = liftAt(pos.x, pos.z, pos.y, envTime, sample, sample ? ctx.world?.normalAt?.(pos.x, pos.z) : null);
    }
    const wind = windAt(pos.x, pos.z, envTime, this.flow);
    wind.x *= 0.3; wind.z *= 0.3;
    stepGlide(g, { pitch: my, turn: mx * lateralSign }, this.lift, dt, out, wind);
    this.eCap += this.lift * dt;
    this.loft = drainLoft(this.loft, my, this.lift, dt);
    const ox = pos.x, oz = pos.z, h = a.body?.height ?? 1.8;
    const p = this.pos; p.x = ox + out.dx; p.y = pos.y; p.z = oz + out.dz;
    const wx = p.x, wz = p.z;
    ctx.collision?.resolve?.(p, T.radius, h * 0.95, 0);
    ctx.world?.resolveTrunks?.(p, T.radius * 0.8, pos.y);
    const pushed = Math.hypot(p.x - wx, p.z - wz);
    if (pushed > 1e-4) {
      // a wall or a trunk: the wing loses what it flew into, and a hard hit folds it
      g.s = Math.max(0.5, g.s - (pushed / Math.max(dt, 1e-4)) * 0.8);
      if (g.s < GLIDE.stall * 0.7) { this.closeGlide('wall'); return this.finishAir(dt, p.x, pos.y, p.z); }
    }
    const nx = edge(p.x, p.x, p.z), nz = edge(p.z, p.x, p.z);
    let ny = this.clipRise(nx, nz, pos.y, pos.y + out.dy, h * 0.95);
    // no free height: the wing never carries more energy than it opened with, plus the lift it met
    const spare = this.eCap - ny;
    if (g.s * g.s > 2 * GLIDE.g * Math.max(0, spare)) g.s = Math.max(0.5, Math.sqrt(2 * GLIDE.g * Math.max(0, spare)));
    const ground = this.groundAt(nx, nz, ny + 0.05), wl = this.waterLevel(nx, nz);
    this.clearance = ny - ground;
    this.apexY = Math.max(this.apexY, ny);
    this.yaw = g.yaw; root.rotation.y = g.yaw;
    root.position.set(nx, Math.max(ny, ground), nz);
    this.vel.x = out.dx / dt; this.vel.z = out.dz / dt; this.vel.y = out.vy;
    this.airT += dt; this.grounded = false;
    this.groundSpeed = Math.hypot(out.dx, out.dz) / Math.max(dt, 1e-4);
    const anim = a.body?.animator;
    if (anim) { anim.speed = this.groundSpeed; anim.setState('glide'); }
    a.sprinting = false;
    const rushT = Math.max(0, Math.min(1, (g.s - GLIDE.cruise * 0.7) / (GLIDE.maxSpeed - GLIDE.cruise * 0.7)));
    this.rush += (rushT - this.rush) * (1 - Math.exp(-4 * dt)); a.rush = this.rush;
    a.glideView = g; // the wing and the body pose read bank, path and speed
    if (this.clearance <= GLIDE.autoClose && out.vy <= 0.5) this.closeGlide('ground');
    else if (wl - ground > T.swimDepth && ny < wl + 0.4) this.closeGlide('water');
    else if (this.loft <= 0) this.closeGlide('spent');
    this.emitMoved(dt, nx, ny, nz);
    this.sync(dt, nx, root.position.y, nz);
  }

  /** After the wing shuts mid-step: keep the frame's bookkeeping going; the next step falls normally. */
  finishAir(dt, x, y, z) {
    this.actor.root.position.set(x, y, z);
    this.emitMoved(dt, x, y, z);
    this.sync(dt, x, y, z);
  }

  emitMoved(dt, nx, ny, nz) {
    const dxm = nx - this.lastEmit.x, dzm = nz - this.lastEmit.z;
    this.movedT += dt;
    if (!(Math.abs(dxm) < 0.05 && Math.abs(dzm) < 0.05) && this.movedT > 0.1) {
      this.movedT = 0; this.lastEmit.x = nx; this.lastEmit.z = nz;
      this.ctx.bus?.emit('player:moved', { x: nx, y: ny, z: nz });
    }
    this.regionT -= dt;
    if (this.regionT <= 0) {
      this.regionT = 0.5;
      const reg = (this.ctx.world?.regionAt ?? regionAt)(nx, nz);
      const id = reg?.id ?? reg;
      if (id && id !== this.region) { this.region = id; this.ctx.bus?.emit('player:region', { oath: id, name: reg?.name }); }
    }
  }

  animString() {
    const a = this.actor, an = a.body?.animator;
    if (a.alive === false) return 'dead';
    if (this.swimming) return 'swim';
    if (this.glide) return 'glide';
    if (this.mount) return 'ride';
    if (this.dodgeT >= 0) return 'dodge';
    if (!this.grounded && this.airT > 0.1) return this.vel.y > 0 ? 'jump' : 'fall';
    if (an?.action) { const n = typeof an.action === 'string' ? an.action : an.action.name ?? ''; return n.startsWith('cast') ? 'cast' : n.startsWith('attack') ? 'attack' : n === 'emote' ? 'emote' : 'attack'; }
    if (an?.channel) return 'cast';
    if (an?.state === 'emote') return 'emote';
    const s = this.groundSpeed;
    if (s < 0.25) return 'idle';
    if (s < 2.6) return 'walk';
    if (s < this.speed * 1.15) return 'run';
    return 'sprint';
  }

  sync(dt, x, y, z, hold = false) {
    const net = this.ctx.net;
    if (!net?.send) return;
    this.sendT -= dt; this.heartbeatT -= dt;
    // An ability is carrying the body: the sim already has the end point, so nothing is sent on the way.
    if (this.sendT > 0 || hold) return;
    const anim = this.animString();
    y -= this.deck;
    const L = this.last;
    const moved = !(Math.abs(L.x - x) < 0.01 && Math.abs(L.y - y) < 0.01 && Math.abs(L.z - z) < 0.01);
    const turned = Math.abs(angDiff(L.ry, this.yaw)) > 0.02;
    if (moved || turned || anim !== L.anim || this.heartbeatT <= 0) {
      const ry = Math.round(this.yaw * 1000) / 1000;
      const move = { t: 'move', x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), ry, anim, seq: ++this.seq };
      if (this.glide) move.mv = 'glide';
      try { net.send(move); } catch (e) { /* offline */ }
      L.x = x; L.y = y; L.z = z; L.ry = this.yaw; L.anim = anim;
      this.heartbeatT = 1.0;
    }
    this.sendT = 1 / MOVE_HZ;
  }
}
