// Local player controller: camera-relative movement with acceleration, turn smoothing,
// walk/run/sprint, jump with coyote time + buffering, dodge roll with i-frames, slope limits,
// step-up onto architecture, swimming, world bounds, and net move sync at MOVE_HZ.
import { DODGE_DURATION, setTravelDirection } from '../three/character/locomotion.js';
import { CLASSES, regionAt } from '@shared/oaths.js';
import { trialHeight } from '../../../shared/ward-trials.js';
import { MOVE_HZ } from '@shared/protocol.js';
import { WORLD_HALF } from '@shared/terrain.js';
import { currentAt, windAt, waveHeightAt, thermalAt, SWIM_DEPTH, FLOAT_RATIO } from '@shared/environment.js';

export const TUNING = {
  accelGround: 11, decelGround: 13, accelAir: 2.2,
  turnRate: 13, walkFactor: 0.38, sprintFactor: 1.45, backFactor: 1.0,
  gravity: 24, jumpVel: 7.0, coyote: 0.12, jumpBuffer: 0.14, terminal: 42,
  dodgeTime: DODGE_DURATION, dodgeSpeed: 9.5, dodgeIFrames: [0.06, 0.42], dodgeCooldown: 0.75,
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
    this.dodgeT = -1; this.dodgeCd = 0; this.dodgeDir = { x: 0, z: 1 };
    this.swimming = false; this.walking = false;
    this.time = 0;
    this.sendT = 0; this.heartbeatT = 0; this.seq = 0;
    this.last = { x: NaN, y: 0, z: 0, ry: 0, anim: '' };
    this.region = null; this.regionT = 0;
    this.movedT = 0; this.lastEmit = { x: NaN, z: NaN };
    this.speed = CLASSES[actor.cls]?.moveSpeed ?? 6.2;
    this.faceOverride = null; this.faceT = 0;
    this.prevJumpHeld = false;
    this.frozen = false;
    this.pos = { x: 0, y: 0, z: 0 };
    this.groundSpeed = 0;
  }

  get iframes() { return this.dodgeT >= 0 && this.dodgeT >= TUNING.dodgeIFrames[0] && this.dodgeT <= TUNING.dodgeIFrames[1]; }

  teleport(x, y, z, ry) {
    this.deck = 0;
    const r = this.actor.root;
    const g = this.groundAt(x, z, y ?? this.terrainH(x, z));
    r.position.set(x, Math.max(y ?? g, g), z);
    if (ry != null) { this.yaw = ry; r.rotation.y = ry; }
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.dodgeT = -1; this.dodgeCd = 0;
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

  groundAt(x, z, yHint) {
    // Sample the pavement below the moving deck, ignoring raised rail tops.
    if (this.deck) return this.deck + (this.ctx.collision?.groundAt?.(
      x, z, yHint - this.deck, TUNING.stepUp) ?? this.ctx.world?.heightAt?.(x, z) ?? 0);
    const c = this.ctx.collision;
    if (c?.groundAt) return c.groundAt(x, z, yHint, TUNING.stepUp);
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
    if (input?.consume?.('walkToggle')) this.walking = !this.walking;
    // ---- wish direction (camera relative)
    const cy = this.getCameraYaw();
    const fx = Math.sin(cy), fz = Math.cos(cy);
    // Three uses a right-handed view (screen right = forward cross up).
    // The legacy Babylon actor harness uses its default left-handed view.
    const lateralSign = root.isObject3D ? -1 : 1;
    const rx = lateralSign * Math.cos(cy), rz = -lateralSign * Math.sin(cy);
    let mx = st.moveX ?? 0, my = st.moveY ?? 0;
    if (!alive || this.frozen) { mx = 0; my = 0; this.dodgeT = -1; this.jumpReq = -1; this.vel.x = 0; this.vel.z = 0; }
    let wx = fx * my + rx * mx, wz = fz * my + rz * mx;
    const mag = Math.min(1, Math.hypot(wx, wz));
    if (mag > 1e-3) { const wl0 = Math.hypot(wx, wz); wx /= wl0; wz /= wl0; }
    let speed = this.speed * mag;
    if (this.walking || (mag > 0 && mag < 0.45)) speed = this.speed * T.walkFactor * (this.walking ? 1 : Math.max(0.5, mag / 0.45));
    const sprinting = st.sprint && mag > 0.5 && !this.walking && this.grounded && !this.swimming;
    if (sprinting) speed *= T.sprintFactor;

    // ---- jump / dodge requests
    const jumpHeld = !!st.jump;
    if ((input?.consume?.('jump') || (jumpHeld && !this.prevJumpHeld)) && alive && !this.frozen) this.jumpReq = this.time;
    this.prevJumpHeld = jumpHeld;
    this.dodgeCd -= dt;
    if (input?.consume?.('dodge') && alive && !this.frozen && this.dodgeT < 0 && this.dodgeCd <= 0 && !this.swimming) {
      this.dodgeT = 0; this.dodgeCd = T.dodgeCooldown;
      const dx = mag > 0.1 ? wx : Math.sin(this.yaw), dz = mag > 0.1 ? wz : Math.cos(this.yaw);
      this.dodgeDir.x = dx; this.dodgeDir.z = dz;
      this.yaw = Math.atan2(dx, dz);
      a.body?.animator.setState('dodge');
      ctx.bus?.emit('player:dodge', { x: pos.x, y: pos.y, z: pos.z });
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
    } else {
      const accel = this.grounded || this.swimming ? (tx * tx + tz * tz > this.vel.x * this.vel.x + this.vel.z * this.vel.z ? T.accelGround : T.decelGround) : T.accelAir;
      const kk = 1 - Math.exp(-accel * dt);
      this.vel.x += (tx - this.vel.x) * kk; this.vel.z += (tz - this.vel.z) * kk;
    }

    // ---- slope limit (block uphill component on steep terrain)
    const n = this.grounded && !this.swimming && this.normalY(pos.x + this.vel.x * 0.15, pos.z + this.vel.z * 0.15);
    const limit = Math.cos(T.slopeLimitDeg * Math.PI / 180);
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
      if ((this.grounded || this.swimming) && g - pos.y > T.stepUp) return false;
      return true;
    };
    if (!tryMove(nx, nz)) {
      if (tryMove(nx, oz)) nz = oz; else if (tryMove(ox, nz)) nx = ox; else { nx = ox; nz = oz; }
    }
    const p = this.pos; p.x = nx; p.y = pos.y; p.z = nz;
    ctx.collision?.resolve?.(p, T.radius, (a.body?.height ?? 1.8) * 0.95, T.stepUp);
    ctx.world?.resolveTrunks?.(p, T.radius * 0.8); // trees are solid
    nx = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, p.x)); nz = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, p.z));

    // ---- water
    const wl = this.waterLevel(nx, nz);
    const terrain = ctx.world?.sampleTerrain?.(nx, nz);
    const terr = terrain?.h ?? this.terrainH(nx, nz);
    const lava = terrain?.lava ?? ctx.world?.lavaAt?.(nx, nz) ?? 0;
    const g = ctx.collision?.groundAt ? this.groundAt(nx, nz, pos.y + 0.05) : terr;
    const depth = wl - g;
    const h = a.body?.height ?? 1.8;
    // Predict contact so even a terminal-speed fall can't hit the bed first.
    if (!this.swimming && depth > T.swimDepth && pos.y + Math.min(0, this.vel.y) * dt < wl - .9) {
      this.swimming = true; this.dodgeT = -1;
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
      const canJump = this.time - this.lastGrounded <= T.coyote && this.dodgeT < 0;
      if (this.jumpReq >= 0 && this.time - this.jumpReq <= T.jumpBuffer && canJump && alive && !this.frozen) {
        this.vel.y = T.jumpVel; this.grounded = false; this.lastGrounded = -1; this.jumpReq = -1;
        a.body?.animator.setState('jump');
        ctx.bus?.emit('player:jump', {});
      }
      const initialVy = this.vel.y;
      const lift = !this.grounded && lava > 0 && terr >= wl
        ? thermalAt(nx, nz, lava) * Math.max(0, 1 - Math.max(0, pos.y - terr) / 18) : 0;
      this.vel.y = Math.max(-T.terminal, initialVy - (T.gravity - lift) * dt);
      ny = pos.y + (initialVy + this.vel.y) * 0.5 * dt;
      ny = this.clipRise(nx, nz, pos.y, ny, h * .95);
      if (this.vel.y <= 0 && (ny <= g || (this.grounded && pos.y - g <= T.stepDown))) {
        const wasAir = !this.grounded && this.airT > 0.35;
        const impactSpeed = -this.vel.y;
        ny = g; this.vel.y = 0;
        if (!this.grounded) {
          this.grounded = true;
          if (wasAir && this.dodgeT < 0) a.body?.animator.setState('land');
          else if (this.dodgeT < 0) a.body?.animator.setState('loco');
          if (wasAir) ctx.bus?.emit('player:land', { speed: this.airT, impactSpeed, x: nx, y: g, z: nz });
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

    // ---- facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.groundSpeed = Math.hypot(nx - ox, nz - oz) / Math.max(dt, 1e-4);
    let targetYaw = this.yaw;
    if (this.faceT > 0) { this.faceT -= dt; targetYaw = this.faceOverride; }
    else if (st.mouseRight && mag > 0.1 && !this.swimming) targetYaw = cy; // mouse steering: face camera direction
    else if (hs > 0.4 && this.dodgeT < 0 && mag > 0.05) targetYaw = Math.atan2(this.vel.x, this.vel.z);
    const prev = this.yaw;
    if (this.dodgeT < 0) this.yaw += angDiff(this.yaw, targetYaw) * (1 - Math.exp(-T.turnRate * dt));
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
      else if (anim.state === 'swim' || anim.state === 'dead') anim.setState('loco');
    }
    // Drive the sprint lens with actual displacement. Pushing against a
    // wall can leave the requested velocity high even at a dead stop.
    a.sprinting = sprinting && this.groundSpeed > this.speed * 1.1 && this.dodgeT < 0;

    // ---- events + network
    const dxm = nx - this.lastEmit.x, dzm = nz - this.lastEmit.z;
    this.movedT += dt;
    if (!(Math.abs(dxm) < 0.05 && Math.abs(dzm) < 0.05) && this.movedT > 0.1) {
      this.movedT = 0; this.lastEmit.x = nx; this.lastEmit.z = nz;
      ctx.bus?.emit('player:moved', { x: nx, y: ny, z: nz });
    }
    this.regionT -= dt;
    if (this.regionT <= 0) {
      this.regionT = 0.5;
      const reg = (ctx.world?.regionAt ?? regionAt)(nx, nz);
      const id = reg?.id ?? reg;
      if (id && id !== this.region) { this.region = id; ctx.bus?.emit('player:region', { oath: id, name: reg?.name }); }
    }
    this.sync(dt, nx, ny, nz);
  }

  animString() {
    const a = this.actor, an = a.body?.animator;
    if (a.alive === false) return 'dead';
    if (this.swimming) return 'swim';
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

  sync(dt, x, y, z) {
    const net = this.ctx.net;
    if (!net?.send) return;
    this.sendT -= dt; this.heartbeatT -= dt;
    if (this.sendT > 0) return;
    const anim = this.animString();
    y -= this.deck;
    const L = this.last;
    const moved = !(Math.abs(L.x - x) < 0.01 && Math.abs(L.y - y) < 0.01 && Math.abs(L.z - z) < 0.01);
    const turned = Math.abs(angDiff(L.ry, this.yaw)) > 0.02;
    if (moved || turned || anim !== L.anim || this.heartbeatT <= 0) {
      const ry = Math.round(this.yaw * 1000) / 1000;
      try { net.send({ t: 'move', x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), ry, anim, seq: ++this.seq }); } catch (e) { /* offline */ }
      L.x = x; L.y = y; L.z = z; L.ry = this.yaw; L.anim = anim;
      this.heartbeatT = 1.0;
    }
    this.sendT = 1 / MOVE_HZ;
  }
}
