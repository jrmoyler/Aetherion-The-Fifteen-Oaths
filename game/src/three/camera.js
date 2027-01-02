// Third-person over-the-shoulder orbit camera: mouse/pointer-lock/touch look, zoom,
// terrain + architecture avoidance, follow lag, sprint FOV kick, shake, cinematic intro.
import { Box3, Vector3 } from 'three';
import { prefs } from '../ui/prefs.js';

export const CAM = { minDist: 2.5, maxDist: 18, defaultDist: 5.6, pitch: 0.11, minPitch: -0.45, maxPitch: 1.3, sens: 0.0032, touchSens: 0.0045, fov: 0.9, lag: 12, shoulder: 0.66 };
/** While travelling without touching the look, a view left steep (or low) drifts back to the edge of this band and stops there. */
export const REST = { low: 0.02, high: 0.3, after: 1.8, rate: 0.55 };
// Depth precision: a 24-bit depth buffer resolves ~z²/(near·2²⁴) metres, so the near plane is the
// single biggest lever against z-fighting on a 12 km far plane. 0.3 m keeps 3× the resolution of the
// old 0.1 m (2 cm at 250 m instead of 80 m) and the body is faded out when the camera comes closer.
// About 46 degrees at 16:9: the horizon sits a quarter of the way down, the hero stands in the lower middle third.
// A wide window trades some height for width, a portrait phone gains height so that the sides are not a slot.
export const fieldOfView = aspect => 360/Math.PI * Math.atan(aspect >= 1 ? .53/Math.pow(aspect,.38) : .53 + .1*(1-aspect));
export const NEAR_PLANE = 0.3;
/** Small steps of the hero (metres) hardly stir the camera: a shuffle, a lunge, a turn on the spot. */
export const DEAD_ZONE = .24;
/** How fast the camera closes a gap to the hero, per second. Inside the zone it only drifts home; walking away from it is followed at once. */
export const followRate = (gap, speed) => { const u = Math.min(1, gap / DEAD_ZONE), t = Math.min(1, Math.max(0, (speed - .8) / 2)); return CAM.lag * Math.max(.05 + .95 * u ** 4, t); };
/** The furthest the hero may run ahead of the camera: a share of what is seen to the side at that distance, so he never leaves the picture. */
export const longestLag = (dist, fov, aspect) => Math.min(2.2, .45 * dist * Math.tan(fov * Math.PI / 360) * Math.min(1.6, aspect));
/** 0 at a run .. 1 in a full dive, from metres per second: a sprint shows a little, a gallop plainly. */
export const paceOf = (speed) => Math.min(1, Math.max(0, (speed - 7) / 15)) ** .75;
/** Any shake is over in half a second, whatever it was asked for. */
export const LONGEST_SHAKE = .5;
/** A blow's push along its direction, 0..1 over `PUSH_TIME` seconds: out in a frame or two, then eased home. */
export const PUSH_TIME = .22;
export const pushCurve = (t) => t <= 0 || t >= PUSH_TIME ? 0 : Math.min(1, t / .025) * (1 - t / PUSH_TIME) ** 2;
/** Camera–pivot distance below which the local player's body fades out (it would cut the near plane). */
/** Metres from a point to the walls and ceiling of a room along a direction, short of them by a hand. */
function roomFor(room, x, y, z, bx, by, bz) {
  let far = by > 0 ? Math.max(0, (room.top - .35 - y) / by) : Infinity; for (const w of room.sides) { const v = bx * w.nx + bz * w.nz; if (v < 0) far = Math.min(far, Math.max(0, ((x - w.x) * w.nx + (z - w.z) * w.nz - .3) / -v)); }
  return far;
}
export const BODY_FADE_DIST = 1.35;

// Shares of the half screen: a boss's head stays below the bar with its name if there is room for it.
const HEAD_ROOM = .34;
/**
 * How far under the middle of the screen the ground in front of the hero's feet may lie, in half screens. The hotbar is as
 * many pixels tall on every window (with the name of the technique over it), so a low window leaves less. Thumbs cover the lower corners of an upright phone.
 */
export const feetRoom = (aspect, height = 768) => aspect < .8 ? .46 : Math.max(.5, Math.min(.68, 1 - (height < 480 ? 120 : 262) / height));
/** The ground around the feet that has to be seen with them, metres towards the lens. */
const FOOTING = 1;
// Measured once from the body as it stands: crowns, towers and wings are what the name bar would cut off.
const measured = new WeakMap(), box = new Box3();
const bossTall = (a) => {
  const body = a.body; if (body?.root?.isObject3D && !measured.has(body)) { box.setFromObject(body.root); measured.set(body, Number.isFinite(box.max.y) ? Math.max(1, (box.max.y - a.position.y) / (a.root?.scale?.y || 1)) : 0); }
  return Math.max((body?.height ?? a.height ?? 3), Math.min((measured.get(body) ?? 0) * .9, (body?.height ?? 3) * 2.2)) * (a.root?.scale?.y ?? 1);
};

export class OrbitCamera {
  constructor(ctx) {
    this.ctx = ctx;
    const cam = ctx.camera;
    cam.near = NEAR_PLANE;
    cam.far = Math.max(1500, (ctx.quality?.drawDistance ?? 1500) * 1.4);
    cam.fov = CAM.fov * 180 / Math.PI;
    cam.inertia = 0;
    this.cam = cam;
    this.yaw = 0; this.pitch = CAM.pitch; this.dist = CAM.defaultDist; this.curDist = CAM.defaultDist; this.swing = 0; this.swingTo = 0; this.swingT = 0;
    this.pivot = new Vector3(0, 0, 0); this.pivotInit = false;
    this.target = null; // actor
    this.shake = 0; this.shakeDur = 0; this.shakeT = 0;
    // Hit kick: a short pull along the boom + look nudge, and a brief FOV narrowing on heavy blows.
    this.push = { x: 0, z: 0, far: 0, t: 9 }; this.pace = 0;
    this.kick = 0; this.kickDir = { x: 0, z: 0 }; this.fovPunch = 0; this.fovSmooth = null;
    this.bodyFade = 1;
    this.intro = null;
    this.drag = null;
    this.tmp = new Vector3(); this.tmp2 = new Vector3(); this.look = new Vector3();
    ctx.scene.onDisposeObservable?.addOnce(() => this.dispose());
    this.time = 0;
    this.cleanup = [];
    const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const refresh = () => {
      this.reducedMotion = Boolean(media?.matches || prefs.get('reduceMotion'));
      const override = Number(prefs.get('cameraFov'));
      this.baseFov = override >= 40 ? Math.min(80,override) : 0;
      this.shakeScale = Math.max(0, Math.min(1, Number(prefs.get('cameraShake')) || 0));
      this.leadEnabled = Boolean(prefs.get('cameraLead'));
      this.shutter = Math.max(0, Math.min(1, Number(prefs.get('motionBlur')) || 0));
      if (this.reducedMotion) { this.shake = 0; this.intro = null; this.kick = 0; this.fovPunch = 0; this.push.far = 0; }
    };
    refresh(); this.cleanup.push(prefs.subscribe(refresh));
    media?.addEventListener?.('change', refresh);
    this.cleanup.push(() => media?.removeEventListener?.('change', refresh));
    this.lead = new Vector3(); this.previousPosition = null;
    this.lookIdle = 0; this.speed = 0; this.combatT = 0; this.combatK = 0; this.sprintK = 0; this.slopeK = 0;
    const offShake = ctx.bus?.on('camera:shake', (e) => { if (this.reducedMotion) return; const s = e?.strength ?? e?.intensity ?? 0.3; if (s >= this.shake * 0.7) { this.shake = Math.min(1.5, s); this.shakeDur = Math.min(LONGEST_SHAKE, Math.max(.05, e?.duration ?? 0.35)); this.shakeT = 0; } });
    if (offShake) this.cleanup.push(offShake);
    const offShow = ctx.bus?.on('net:ev', (p) => { const e = p?.e ?? p; this.noteCombat(e); if (e?.type === 'ult' && (e.src == null || e.src === ctx.net?.selfId)) this.showT = e.op === 'start' ? 12 : e.op === 'end' ? Math.min(this.showT ?? 0, 1.2) : e.op === 'fail' ? 0 : this.showT; });
    const offKick = ctx.bus?.on('camera:kick', (e) => this.punch(e?.strength ?? 0.1, e?.fov ?? 0, e?.dir ?? (e?.dx || e?.dz ? { x: e.dx ?? 0, z: e.dz ?? 0 } : null), e?.push));
    if (offKick) this.cleanup.push(offKick); if (offShow) this.cleanup.push(offShow);
    // left-drag orbits the camera (input only tracks right-drag / pointer lock)
    const canvas = ctx.canvas;
    if (canvas?.addEventListener) {
      const listen = (target, type, fn) => { target.addEventListener(type, fn); this.cleanup.push(() => target.removeEventListener(type, fn)); };
      listen(canvas, 'pointerdown', (e) => { if (ctx.input?.gameplayEnabled !== false && e.pointerType === 'mouse' && e.button === 0) this.drag = { x: e.clientX, y: e.clientY, moved: false }; });
      listen(globalThis, 'pointermove', (e) => {
        if (ctx.input?.gameplayEnabled === false) { this.drag = null; return; }
        if (!this.drag || e.pointerType !== 'mouse' || document.pointerLockElement === canvas) return;
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        if (!this.drag.moved && Math.hypot(dx, dy) < 4) return;
        this.drag.moved = true; this.drag.x = e.clientX; this.drag.y = e.clientY;
        if (!(ctx.input?.state?.mouseRight)) this.addLook(dx, dy, CAM.sens);
      });
      listen(globalThis, 'pointerup', (e) => { if (e.button === 0) this.drag = null; });
      listen(globalThis, 'blur', () => { this.drag = null; });
      listen(globalThis, 'pointercancel', () => { this.drag = null; });
    }
  }

  dispose() {
    if (this.disposed) return; this.disposed = true;
    for (const off of this.cleanup.splice(0)) off();
     this.target = null; this.drag = null;
  }

  /** Impact kick (presentation only). Respects reduced motion and scales with the camera-shake setting. `dir` (unit, world) with `push` (metres) shoves the whole view that way. */
  punch(strength = 0.1, fov = 0, dir = null, push = 0) {
    if (this.reducedMotion || !(this.shakeScale > 0)) return;
    const s = Math.min(0.6, Math.max(0, strength)) * this.shakeScale;
    if (s >= this.kick * 0.6) { this.kick = s; this.kickDir.x = dir?.x ?? 0; this.kickDir.z = dir?.z ?? 0; }
    const far = Math.min(.2, Math.max(0, push || 0)) * this.shakeScale, P = this.push;
    if (dir && far > 0 && far >= P.far * pushCurve(P.t)) { P.x = dir.x ?? 0; P.z = dir.z ?? 0; P.far = far; P.t = 0; }
    if (fov > 0) this.fovPunch = Math.min(6, Math.max(this.fovPunch, fov * this.shakeScale));
  }

  /** A blow given or taken opens the view for a few seconds, so that wind-ups and marks on the ground are readable. */
  noteCombat(e) {
    const self = this.ctx.net?.selfId ?? this.target?.id;
    if (e?.type === 'hit' && self != null && e.src !== e.dst && (e.src === self || e.dst === self)) this.combatT = 4.5;
  }

  /** Cut to the resting view behind the hero at `yaw`: what play looks like before anyone touches the camera. */
  settle(yaw = this.yaw) {
    this.intro = this.focusTurn = null;
    this.yaw = yaw; this.pitch = CAM.pitch;
    this.pivotInit = false; this.curDist = this.dist;
    this.shake = this.kick = this.fovPunch = this.lookIdle = this.speed = this.combatT = this.combatK = this.sprintK = this.slopeK = this.pace = this.push.far = 0;
    this.lead.set(0, 0, 0); this.fovSmooth = null;
    this.update(0);
    return { position: this.cam.position, look: this.look, fov: this.cam.fov };
  }

  faceHeading(heading) {
    if (!Number.isFinite(heading) || this.ctx.input?.gameplayEnabled === false) return;
    this.intro = null;
    const delta = heading - this.yaw;
    this.focusTurn = { yaw: this.yaw, pitch: this.pitch, arc: Math.atan2(Math.sin(delta), Math.cos(delta)), t: 0 };
    this.advanceFocus(0);
  }

  advanceFocus(dt) {
    const turn = this.focusTurn;
    if (!turn) return;
    const t = turn.t = this.reducedMotion ? 1 : Math.min(1, turn.t + dt / .36);
    const eased = t * t * (3 - 2 * t);
    this.yaw = turn.yaw + turn.arc * eased;
    this.pitch = turn.pitch + (CAM.pitch - turn.pitch) * eased;
    if (t === 1) this.focusTurn = null;
  }

  addLook(dx, dy, sens) {
    this.focusTurn = null; this.lookIdle = 0;
    this.yaw -= dx * sens;
    this.pitch = Math.max(CAM.minPitch, Math.min(CAM.maxPitch, this.pitch + dy * sens));
    if (this.intro) this.intro = null;
  }

  follow(actor, snap = true) {
    this.target = actor;
    if (snap && actor) {
      this.yaw = actor.root.rotation.y; this.pivotInit = false; this.previousPosition = null; this.lead.set(0,0,0);
    }
  }

  /** 0..1: how much a boss crowds the point `p`. One that has not been hurt yet counts too, from a little nearer: the
   *  fight opens with its entrance, not with the first wound. Remembers which one (this.boss). */
  /** How far a boom could reach in a room before its walls, its ceiling or something standing in it. */
  boomIn(room, yaw, pitch, dist, clearance) {
    const c = Math.cos(pitch), bx = -Math.sin(yaw) * c, by = Math.sin(pitch), bz = -Math.cos(yaw) * c, y = this.pivot.y, x = this.pivot.x - Math.cos(yaw) * .2, z = this.pivot.z + Math.sin(yaw) * .2; // from the shoulder, as the boom itself
    return Math.min(dist * (this.ctx.collision?.segmentHit?.(x, y, z, x + bx * dist, y + by * dist, z + bz * dist, clearance) ?? 1), roomFor(room, x, y, z, bx, by, bz));
  }
  bossPresence(p) {
    let most = 0; this.boss = null;
    this.ctx?.actors?.forEach?.((a) => {
      if (a.creature?.role !== 'boss' || a.alive === false) return;
      const d = Math.hypot(a.position.x - p.x, a.position.z - p.z), k = Math.min(1, Math.max(0, ((a.hp < a.mhp ? 30 : 25) - d) / 8));
      if (k > most) { most = k; this.boss = a; }
    });
    return most;
  }
  /**
   * Where to look in a boss fight. The hero's body and the ground at their feet stay above the hotbar, whatever the boss
   * and wherever it stands; within that, its head clears the bar with its name, and is cropped when both do not fit.
   * Angles above the horizon, seen from the lens; `pitch` is where the camera looks anyway.
   */
  frameBoss(pitch, cx, cy, cz, feet) {
    const b = this.boss, half = Math.tan(this.cam.fov * Math.PI / 360); let want = pitch;
    if (b?.position) {
      const x = b.position.x - cx, z = b.position.z - cz, away = Math.hypot(x, z), side = (x * Math.sin(this.yaw) + z * Math.cos(this.yaw)) / (away || 1);
      const least = Math.atan2(b.position.y + bossTall(b) - cy, away) - Math.atan(half * HEAD_ROOM);
      if (side > .8 && least > pitch) want += (least - pitch) * this.bossK * Math.min(1, (side - .8) / .1);
    }
    const low = Math.atan2(feet.y - cy, Math.max(.3, Math.hypot(feet.x - cx, feet.z - cz) - FOOTING));
    return Math.min(want, low + Math.atan(half * feetRoom(this.cam.aspect, this.ctx.canvas?.clientHeight || undefined)));
  }
  /**
   * The boss you have targeted winds up behind your back: standing still, the view comes round to it, unhurried, until it
   * is inside the picture. A hand on the look or a step in any direction ends it at once (steps follow the camera, so a
   * turn under them would lead you astray). Off with reduced motion, and with the camera's other habits.
   */
  faceCaster(dt, p, st) {
    const b = this.boss, now = (this.ctx.gameplayNow?.() ?? 0) / 1000;
    const on = b?.position && !this.reducedMotion && this.leadEnabled && !this.intro && !this.focusTurn && !this.drag && this.lookIdle > .8 && !st?.moveX && !st?.moveY && this.ctx.input?.gameplayEnabled !== false
      && b.id != null && b.id === this.ctx.combat?.target && (b.strikeUntil ?? 0) > now;
    const turn = on ? Math.atan2(b.position.x - p.x, b.position.z - p.z) - this.yaw : 0, off = Math.atan2(Math.sin(turn), Math.cos(turn)), over = Math.abs(off) - .45;
    // Starts for one that is out of the picture, and then carries through.
    if (!on || over <= 0) this.turning = false; else if (over > .3) this.turning = true;
    const speed = this.turning ? Math.sign(off) * Math.min(1.9, over * 2.6) : 0;
    this.turnSpeed = on ? (this.turnSpeed ?? 0) + (speed - (this.turnSpeed ?? 0)) * (1 - Math.exp(-5 * dt)) : 0;
    this.yaw += this.turnSpeed * dt;
  }
  startIntro() {
    if (this.reducedMotion || !this.target || this.ctx.params?.get?.('nointro') === '1') return;
    this.intro = { t: 0, dur: 4.2, yaw0: this.yaw + Math.PI * 0.85, yaw1: this.yaw, d0: 15, p0: 0.5 };
  }

  /** The camera's own small habits. None of them runs against a hand on the look, and none with reduced motion. */
  assist(dt, p, a) {
    const calm = !this.reducedMotion, ease = (rate) => 1 - Math.exp(-rate * dt);
    this.lookIdle += dt; this.combatT = Math.max(0, this.combatT - dt);
    this.combatK += ((calm && this.combatT > 0 ? 1 : 0) - this.combatK) * ease(this.combatT > 0 ? 2.4 : 1.1);
    this.sprintK += ((calm && a.sprinting ? 1 : 0) - this.sprintK) * ease(a.sprinting ? 6 : 4);
    const travelling = calm && this.leadEnabled && this.speed > 1.5 && this.lookIdle > REST.after && !this.intro && !this.focusTurn;
    if (travelling && !(this.combatT > 0) && !a.controller?.swimming) {
      const rest = Math.max(REST.low, Math.min(REST.high, this.pitch));
      this.pitch += (rest - this.pitch) * ease(REST.rate);
    }
    // On a hillside look along the ground: up the climb, down the descent.
    let slope = 0;
    const height = this.ctx.world?.heightAt;
    if (calm && this.leadEnabled && height && !a.controller?.swimming) {
      const x = Math.sin(this.yaw) * 7, z = Math.cos(this.yaw) * 7, rise = height(p.x + x, p.z + z) - height(p.x - x * .5, p.z - z * .5);
      if (Number.isFinite(rise)) slope = Math.max(-.13, Math.min(.16, -.45 * rise / 10.5));
      if (Math.abs(slope) < .02) slope = 0;
    }
    this.slopeK += (slope - this.slopeK) * ease(1.4);
    this.faceCaster(dt, p, this.ctx.input?.state);
  }

  update(dt) {
    const ctx = this.ctx, st = ctx.input?.state;
    this.time += dt;
    if (ctx.input?.gameplayEnabled === false) {
      this.drag = this.focusTurn = null;
    } else this.advanceFocus(dt);
    const a = this.target;
    if (st && ctx.input?.gameplayEnabled !== false) {
      // The opening orbit is presentation only: the first player intent immediately owns the camera.
      if (this.intro && (st.moveX || st.moveY || st.jump || st.mouseLeft)) this.intro = null;
      if (st.lookDX || st.lookDY) {
        const touch = !st.pointerLocked && !st.mouseRight && !this.drag;
        this.addLook(st.lookDX ?? 0, st.lookDY ?? 0, touch ? CAM.touchSens : CAM.sens);
      }
      if (st.zoom) { this.dist = Math.max(CAM.minDist, Math.min(CAM.maxDist, this.dist * Math.pow(1.12, st.zoom))); if (this.intro) this.intro = null; }
    }
    const cam = this.cam;
    if (!a) {
      // idle preview orbit
      this.yaw += dt * 0.05;
      const c = this.pivot;
      cam.position.set(c.x - Math.sin(this.yaw) * 40, c.y + 22, c.z - Math.cos(this.yaw) * 40);
      cam.lookAt(c);
      return;
    }
    // Motion blur (motionBlur.js): never in the opening orbit, never with reduced motion.
    const paceGoal = this.reducedMotion || this.intro ? 0 : Math.max(paceOf(this.speed), (a.rush ?? 0) * .9);
    this.pace += (paceGoal - this.pace) * (1 - Math.exp(-(paceGoal > this.pace ? 7 : 4) * dt));
    if (cam.userData) { cam.userData.shutter = this.intro || this.reducedMotion ? 0 : this.shutter; cam.userData.pace = this.pace; }
    const h = (a.body?.height ?? 1.8) * (a.root.scaling.y || 1);
    const ap = a.root.position;
    const swimming = a.controller?.swimming;
    const surface = swimming ? ctx.world?.waterLevelAt?.(ap.x, ap.z) ?? ctx.world?.waterLevel : null;
    const desiredPivotY = swimming && Number.isFinite(surface)
      ? Math.max(surface + .43, ap.y + h * .7)
      : ap.y + h * .88;
    const world = ctx.world, col = ctx.collision;
    const clearance = NEAR_PLANE + 0.05;
    // A reconnect can restore a new position without a teleport event. Reset
    // the boom as well as the pivot instead of flying through unloaded ground.
    if (!this.pivotInit || (this.previousPosition && this.previousPosition.distanceToSquared(ap) >= 25)) {
      this.pivot.set(ap.x, desiredPivotY, ap.z);
      this.pivotInit = true;
      this.curDist = this.dist;
      this.lead.set(0, 0, 0);
      this.previousPosition = null;
    }
    const gap = Math.hypot(ap.x - this.pivot.x, ap.z - this.pivot.z), k = 1 - Math.exp(-followRate(gap, this.speed) * dt), ky = 1 - Math.exp(-CAM.lag * 0.6 * dt);
    this.pivot.x += (ap.x - this.pivot.x) * k;
    this.pivot.z += (ap.z - this.pivot.z) * k;
    const lag = gap * (1 - k), most = longestLag(Math.max(CAM.minDist, this.curDist), cam.fov, cam.aspect);
    if (lag > most) { this.pivot.x += (ap.x - this.pivot.x) * (1 - most / lag); this.pivot.z += (ap.z - this.pivot.z) * (1 - most / lag); }
    this.pivot.y += (desiredPivotY - this.pivot.y) * ky;

    // Follow lag can cut the inside of a corner, leave the pivot beneath a
    // step or on the wrong side of a trunk. Sweep from the actual hero first.
    const pivot = this.pivot;
    if (Math.abs(pivot.x - ap.x) + Math.abs(pivot.z - ap.z) + Math.abs(pivot.y - desiredPivotY) > .001) {
      pivot.y = Math.max(desiredPivotY - .65, Math.min(desiredPivotY + .85, pivot.y));
      const safe = Math.min(
        col?.segmentHit?.(ap.x, desiredPivotY, ap.z, pivot.x, pivot.y, pivot.z, clearance) ?? 1,
        world?.trunkHit?.(ap.x, ap.z, pivot.x, pivot.z) ?? 1,
      );
      if (safe < 1) {
        const t = Math.max(0, safe - .01);
        pivot.set(ap.x + (pivot.x - ap.x) * t, desiredPivotY + (pivot.y - desiredPivotY) * t, ap.z + (pivot.z - ap.z) * t);
      }
    }

    // Ahead of where he runs, and standing still a little to the side he faces.
    // A bounded velocity lead opens the view into travel without moving the
    // collision-tested camera origin. Teleports reset it instead of whipping.
    if (this.previousPosition) {
      this.tmp.copy(ap).sub(this.previousPosition);
      if (dt > 0) this.speed += (Math.min(30, Math.hypot(this.tmp.x, this.tmp.z) / dt) - this.speed) * (1 - Math.exp(-8 * dt));
      if (dt > 0 && !this.reducedMotion && this.leadEnabled) {
        const reach = 1.15 * Math.min(1, .35 + .5 * cam.aspect);
        this.tmp.multiplyScalar(.15 / dt); this.tmp.y = 0; this.tmp.clampLength(0, reach);
        const side = -Math.sin((a.root.rotation?.y ?? this.yaw) - this.yaw) * .3 * Math.max(0, 1 - this.speed / 2);   // along the camera's right
        this.tmp.x += -Math.cos(this.yaw) * side; this.tmp.z += Math.sin(this.yaw) * side;
      } else { this.tmp.set(0,0,0); this.lead.set(0,0,0); }
      this.lead.lerp(this.tmp, 1-Math.exp(-(this.speed > 1 ? 4.5 : 2)*dt));
    }
    this.previousPosition = this.previousPosition || new Vector3(); this.previousPosition.copy(ap);
    if (this.reducedMotion || !this.leadEnabled) this.lead.set(0,0,0);

    this.assist(dt, ap, a);
    // Movement is camera-relative. Re-centering yaw on the actor here
    // would turn a held diagonal (or a targeted attack) into a spiral.
    let yaw = this.yaw, pitch = this.pitch, dist = this.dist * (1 + .16 * this.combatK - .09 * this.sprintK) * (1 + (this.reducedMotion ? 0 : (this.target?.rush ?? 0) * 0.3)); // motion: pull back with speed
    // A boss is twice a hero's height or more: step back and up while one is fighting nearby, so its wind-up and the marks on the ground stay in view.
    this.bossT = (this.bossT ?? 0) - dt;
    if (this.bossT <= 0) { this.bossT = .25; this.bossNear = this.bossPresence(ap); }
    // Your own ultimate is worth seeing whole: the same step back while it runs, unless motion is reduced.
    const want = Math.max(this.bossNear ?? 0, this.showT > 0 && !this.reducedMotion ? .8 : 0), brisk = this.showT > 0 && want > (this.bossK ?? 0) ? 3.5 : 1.6; this.showT = Math.max(0, (this.showT ?? 0) - dt);
    this.bossK = (this.bossK ?? 0) + (want - (this.bossK ?? 0)) * (1 - Math.exp(-brisk * dt));
    const tall = this.boss ? Math.max(0, Math.min(1, (bossTall(this.boss) - 4) / 5)) : 0; this.bossTallK = (this.bossTallK ?? 0) + (tall - (this.bossTallK ?? 0)) * (1 - Math.exp(-1.6 * dt));
    dist *= 1 + (.8 + (this.cam.aspect < .8 ? .9 : .55) * this.bossTallK) * this.bossK;
    pitch = Math.min(CAM.maxPitch, pitch + .06 * this.bossK + .07 * this.combatK * (1 - this.bossK) + this.slopeK);
    if (this.intro) {
      const I = this.intro; I.t += dt;
      const u = Math.min(1, I.t / I.dur), e = u * u * (3 - 2 * u);
      I.yaw1 = this.yaw;
      yaw = I.yaw0 + (I.yaw1 - I.yaw0) * e;
      dist = I.d0 + (this.dist - I.d0) * e;
      pitch = I.p0 + (this.pitch - I.p0) * e;
      if (u >= 1) this.intro = null;
    }
    // With a wall close behind, the camera goes round the hero rather than into the back of their head: the smallest turn that
    // leaves room to see them whole, and straight again when they step away from the wall.
    const home = ctx.openworld?.homes?.roomAt?.(ap) ?? null;
    if (home) {
      if ((this.swingT -= dt) <= 0) {
        this.swingT = .1; const sees = (o) => this.boomIn(home, yaw + o, pitch, dist, clearance); let to = 0, most = sees(0);
        if (most < (this.swingTo ? 2.5 : 2.1)) { const side = this.swingTo < 0 ? -1 : 1; for (let i = 1; i <= 12 && most < 2.3; i++) { const o = Math.ceil(i / 2) * .42 * (i % 2 ? side : -side), l = sees(o); if (l > most + .15) { most = l; to = o; } } }
        this.swingTo = to;
      }
      this.swing += (this.swingTo - this.swing) * (1 - Math.exp(-5 * dt));
    } else if (this.swing) { this.swingT = this.swingTo = 0; this.swing *= Math.exp(-5 * dt); if (Math.abs(this.swing) < .002) this.swing = 0; }
    yaw += this.swing;
    // shoulder offset (right), smaller when zoomed out
    const shoulder = (home ? .2 : 1) * CAM.shoulder * Math.min(1, 4.5 / Math.max(dist, 2.5)) * Math.min(1, .3 + .7 * cam.aspect) + 0.08; // a portrait frame has no side to give away, nor has a small room
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const bx = -Math.sin(yaw) * cp, by = sp, bz = -Math.cos(yaw) * cp;
    const { x: anchorX, z: anchorZ } = this.pivot, py = this.pivot.y + 1.4 * this.bossK; // hero low in the frame, the boss's head in it
    // Leave the boom origin outside the padded wall, including contacts at full shoulder reach.
    const shoulderMargin = 0.005;
    const shoulderSweep = shoulder + shoulderMargin;
    const sx = anchorX + rx * shoulderSweep, sz = anchorZ + rz * shoulderSweep;
    const shoulderHit = Math.min(
      col?.segmentHit?.(anchorX, py, anchorZ, sx, py, sz, clearance) ?? 1,
      world?.trunkHit?.(anchorX, anchorZ, sx, sz) ?? 1,
    );
    const shoulderDistance = Math.max(0, shoulderSweep * shoulderHit - shoulderMargin);
    const px = anchorX + rx * shoulderDistance;
    const pz = anchorZ + rz * shoulderDistance;
    const hit = col?.segmentHit?.(px, py, pz, px + bx * dist, py + by * dist, pz + bz * dist, clearance) ?? 1;
    let allowed = dist * hit;
    // Terrain follows a height field. Refine the first crossing on the shortened boom.
    const steps = Math.max(1, Math.ceil(allowed / 0.75));
    const interval = allowed / steps;
    for (let i = 1; world?.heightAt && i <= steps; i++) {
      const t = i * interval;
      if (py + by * t >= world.heightAt(px + bx * t, pz + bz * t) + clearance) continue;
      let low = t - interval, high = t;
      for (let pass = 0; pass < 4; pass++) {
        const mid = (low + high) * 0.5;
        if (py + by * mid < world.heightAt(px + bx * mid, pz + bz * mid) + clearance) high = mid;
        else low = mid;
      }
      allowed = low;
      break;
    }
    // A tree trunk between the camera and the character pulls the camera in front of it, like a wall would.
    if (world?.trunkHit && allowed > 0) {
      const k = world.trunkHit(px, pz, px + bx * allowed, pz + bz * allowed);
      if (k < 1) allowed = Math.max(0, k * allowed - .05); // trunk grid already pads by 25 cm
    }
    // Obstruction pull-in must be immediate: smoothing can leave the camera inside a wall.
    if (allowed < this.curDist) this.curDist = allowed;
    else this.curDist += (allowed - this.curDist) * (1 - Math.exp(-3.5 * dt));
    // Pivot, shoulder and boom can each be clear while a slim post stands inside their triangle, between hero and lens.
    const seen = (t) => (col?.segmentHit?.(ap.x, desiredPivotY, ap.z, px + bx * t, py + by * t, pz + bz * t, .04) ?? 1) === 1;
    if (!seen(this.curDist)) {
      let low = 0, high = this.curDist;
      for (let pass = 0; pass < 6; pass++) { const mid = (low + high) * .5; if (seen(mid)) low = mid; else high = mid; }
      this.curDist = low;
    }
    // In a home the camera is in the room with the hero, never left behind in the porch or up in the rafters. The boom is free to
    // follow through the doorway for a moment, and then the walls hold it.
    const room = home;
    if (room) {
      const far = Math.min(this.curDist, roomFor(room, px, py, pz, bx, by, bz));
      this.roomK = this.reducedMotion || this.roomWas !== room ? (this.roomWas || this.reducedMotion ? 1 : 0) : Math.min(1, this.roomK + dt * 4); this.curDist += (far - this.curDist) * this.roomK;
    }
    this.roomWas = room;
    const d = this.curDist;
    let cx = px + bx * d, cy = py + by * d, cz = pz + bz * d;
    const gh = world?.heightAt ? world.heightAt(cx, cz) : -1e9;
    if (cy < gh + 0.3) cy = gh + 0.3;
    const wl = world?.waterLevelAt?.(cx, cz) ?? world?.waterLevel;
    if (wl != null && cy < wl + 0.25 && (swimming || py > wl || cy > wl - .5)) cy = wl + 0.25; // never dive behind a dry shore
    // Keep feet and nearby danger marks above the hotbar. Ease back to
    // eye height when a wall pulls the boom in or the hero is swimming.
    const lens = this.baseFov || fieldOfView(cam.aspect);
    const aimDrop = .3 + Math.max(0, (52-lens)*.033);
    const framing = swimming ? .08 : -aimDrop * Math.max(0, Math.min(1, (d - 2) / 3));
    // When the boom retracts the velocity lead can be longer than the
    // camera-to-pivot vector. Ease it out before that can reverse the view.
    const ease = Math.max(0, Math.min(1, (d - BODY_FADE_DIST) / 1.5));
    let lx = px + this.lead.x * ease, ly = py + framing * Math.min(1, d / 6), lz = pz + this.lead.z * ease;
    // shake
    if (this.shake > 0) {
      this.shakeT += dt;
      const f = Math.max(0, 1 - this.shakeT / this.shakeDur);
      const s = this.shake * this.shakeScale * f * f * 0.12 * ease;
      const t = this.time * 38;
      cx += Math.sin(t * 1.1) * s; cy += Math.sin(t * 1.7 + 1) * s * 0.8; cz += Math.cos(t * 1.3) * s;
      lx += Math.sin(t * 0.9 + 2) * s * 0.5; ly += Math.cos(t * 1.5) * s * 0.5;
      if (f <= 0) this.shake = 0;
    }
    // kick: pull toward the shoulder pivot along the (already collision-tested) boom, nudge the look
    if (this.kick > 0.0005) {
      const kick = this.kick * ease;
      const pull = Math.min(kick * 0.9, Math.max(0, d - NEAR_PLANE * 2));
      cx -= bx * pull; cy -= by * pull; cz -= bz * pull;
      lx += this.kickDir.x * kick * 0.35; lz += this.kickDir.z * kick * 0.35; ly -= kick * 0.12;
      this.kick *= Math.exp(-16 * dt);
    } else this.kick = 0;
    // push: the whole view is shoved the way the blow went and eases back. Never into a wall.
    const P = this.push;
    if (P.far > 0) {
      P.t += dt; const far = P.far * pushCurve(P.t) * ease; if (P.t >= PUSH_TIME) P.far = 0;
      const tx = cx + P.x * far, tz = cz + P.z * far;
      if (far > 0 && (col?.segmentHit?.(cx, cy, cz, tx, cy, tz, clearance) ?? 1) === 1 && (world?.trunkHit?.(cx, cz, tx, tz) ?? 1) === 1 && (world?.heightAt?.(tx, tz) ?? -1e9) + .3 <= cy) { cx = tx; cz = tz; lx += P.x * far * .8; lz += P.z * far * .8; }
    }
    // A giant that has walked over the lens: slide the lens round its skin. Seen from within it is only loose limbs.
    const giant = this.boss;
    if (giant?.position && giant.alive !== false && giant.visible !== false) {
      const wide = Math.min(4.5, Math.max(.8, (giant.body?.radius ?? .8) * (giant.root?.scale?.x ?? 1)) * 1.15 + .5), ox = cx - giant.position.x, oz = cz - giant.position.z, off = Math.hypot(ox, oz);
      if (off < wide && cy > giant.position.y - .3 && cy < giant.position.y + bossTall(giant) + .3) {
        const nx = off > .05 ? ox / off : -Math.cos(yaw), nz = off > .05 ? oz / off : Math.sin(yaw), tx = giant.position.x + nx * wide, tz = giant.position.z + nz * wide;
        if ((col?.segmentHit?.(px, py, pz, tx, cy, tz, .1) ?? 1) === 1 && (world?.heightAt?.(tx, tz) ?? -1e9) + .3 < cy) { cx = tx; cz = tz; }
      }
    }
    cam.position.set(cx, cy, cz);
    // Preserve the view direction when a tight corner retracts the boom to zero.
    if (d < NEAR_PLANE) { lx = cx - bx; ly = cy - by; lz = cz - bz; }
    else if (this.bossK > .02) {
      const flat = Math.hypot(lx - cx, lz - cz), now = Math.atan2(ly - cy, flat), then = this.frameBoss(now, cx, cy, cz, ap);
      ly = cy + Math.tan(Math.max(-1.3, Math.min(1.3, then))) * flat;
    }
    this.look.set(lx, ly, lz);
    cam.lookAt(this.look);
    // 0 → the body would intersect the near plane, 1 → comfortably clear (read by actors/index.js)
    this.bodyFade = Math.max(0, Math.min(1, (d - NEAR_PLANE * 1.5) / (BODY_FADE_DIST - NEAR_PLANE * 1.5)));
    // FOV kick
    // motion: speed past a sprint (a dive, a gallop) opens the lens, on top of the player's own FOV setting
    const fovT = lens + (this.reducedMotion ? 0 : (a.rush ?? 0) * 9);
    if (this.fovSmooth == null || this.lastAspect !== cam.aspect) this.fovSmooth = fovT;
    this.lastAspect = cam.aspect;
    this.fovSmooth += (fovT - this.fovSmooth) * (1 - Math.exp(-dt * 5));
    this.fovPunch = this.fovPunch > 0.01 ? this.fovPunch * Math.exp(-9 * dt) : 0;
    // A dash or a gallop opens the lens by itself; where sprint and rush already did, only the rest is added.
    cam.fov = this.fovSmooth + Math.max(5 * this.sprintK, Math.min(6, 9 * this.pace) - (a.rush ?? 0) * 9 * (this.reducedMotion ? 0 : 1)) - this.fovPunch; cam.updateProjectionMatrix();
  }
}
