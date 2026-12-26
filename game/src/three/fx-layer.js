import { createCastTraces } from './cast-trace.js';
import { combatFloor } from '../combat/surface.js';
// Action-FX layer around the Ability Matrix source effects: weapon trails, cast anticipation
// (charge glow + ground sigil), muzzle flashes, layered per-school impacts, projectile heads with
// ribbons, on-body status effects and kill flourishes. Presentation only: it reads confirmed events
// (net:ev hit, juice:hit, juice:kill) and the casts the combat module hands to vfx.js; it never
// touches the simulation or moves an actor.
//
// Tiers (fx-palette.js FX_TIERS): low = fewer particles, no borrowed lights, no shells/distortion;
// medium = lights on medium+ hits; high = everything incl. screen-space pressure rings / heat haze.
import { Group, Vector3 } from 'three';
import {
  DEBRIS_MOTION, DEBRIS_SHAPE, DECAL_VARIANT, fxKey, fxPalette, fxTier, hdr, impactLevel, statusFx, tierCount,
} from './fx-palette.js';
import { Emission } from './fx-pool.js';
import { boltBodies } from './matrix-forms.js';
import { createFxSystems } from './fx-systems.js';
import { TrailBuffer, buildRibbon, billboardRows } from './fx-trail.js';
import { facingOf, handPoint, swingPoint, weaponReach, weaponSegment } from './fx-weapon.js';
import { groundNormal, lineWindup, zoneWindup } from './combat-trails.js';
import { BOLT_GRACE, BOLT_TURN } from '../../../shared/sim/combat.js';
import { ABILITY_BY_ID } from '../../../shared/abilities.js';

const UP = new Vector3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SHELL_MODE = { ice: 0, shield: 1, miasma: 2, heat: 3, wet: 4, glow: 5 };
// Ribbon width behind a bolt. A thrown solid leaves a scratch in the air; a flame or a curse leaves a wake.
const WAKE = { frost: .055, crystal: .055, earth: .07, tech: .045, light: .05, storm: .05, sound: .06, motion: .05, time: .06, fire: .15, shadow: .13, void: .13, poison: .12 };
const SMOKY = new Set(['earth', 'fire', 'force', 'gravity', 'shadow', 'poison', 'void', 'storm', 'tech']);

function colorsFor(key) {
  const p = fxPalette(key);
  return {
    key, pal: p,
    core: hdr(p.core, 1.7), hot: hdr(p.core, 1.25), mid: hdr(p.mid, 1.25), glow: hdr(p.mid, 1.6), rim: hdr(p.rim, 0.9),
    smoke: hdr(p.smoke, 0.55), light: hdr(p.light ?? p.mid, 1), decalMain: hdr(p.mid, 0.8), decalGlow: hdr(p.mid, 1.8),
  };
}
const COLOR_CACHE = new Map();
const colors = (key) => { let c = COLOR_CACHE.get(key); if (!c) COLOR_CACHE.set(key, c = colorsFor(key)); return c; };
const heightOf = (a) => (a?.body?.height ?? a?.height ?? 1.8) * (a?.root?.scale?.y ?? 1);

export function createFxLayer(ctx, { getLightPool = () => null } = {}) {
  const tier = fxTier(ctx.quality);
  const root = new Group(); root.name = 'ActionFX'; ctx.scene.add(root);
  const sys = createFxSystems(root, tier, { getLightPool });
  const effects = new Set();
  const bodies = boltBodies(ctx.actors?.orbit?.reducedMotion);
  const traces = createCastTraces(ctx, root, bodies);
  let clock = 0;
  const camera = () => ctx.camera ?? ctx.actors?.camera ?? null;
  const pixelHeight = () => ctx.postprocessing?.field?.y ?? ctx.renderer?.domElement?.height ?? 720;
  const near = (p, d = 80) => { const c = camera(); return !c || c.position.distanceTo(p) < d; };

  function add(effect) { effects.add(effect); return effect; }
  function billboard(mesh) { const c = camera(); if (c) mesh.quaternion.copy(c.quaternion); }

  // ---- emitters ------------------------------------------------------------------------------
  const _d = new Vector3();
  /** Debris / embers of the palette's family, flung from (x,y,z) along `dir` (or radially). */
  function debris(c, kind, x, y, z, count, scale = 1, dir = null) {
    const m = DEBRIS_MOTION[kind] ?? DEBRIS_MOTION.mote, shape = DEBRIS_SHAPE[kind] ?? 0;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, up = rand(0.3, 1);
      _d.set(Math.cos(a), up * 1.2, Math.sin(a));
      if (dir) _d.addScaledVector(dir, 1.3);
      _d.normalize().multiplyScalar(rand(2, 5.5) * m.speed * scale);
      if (kind === 'rock') {
        sys.soft.store.spawn(x, y, z, _d.x, _d.y + 1.5, _d.z, { color: c.smoke.map(v => v * 0.9), life: rand(0.6, 1.1), size: rand(0.09, 0.2) * scale, gravity: m.gravity, drag: m.drag, shape: 3, alpha: 1 });
      } else {
        const hot = Math.random() < 0.3;
        sys.glow.store.spawn(x, y, z, _d.x, _d.y, _d.z, {
          color: hot ? c.hot : c.glow, life: rand(0.35, 0.85) * (kind === 'ember' || kind === 'mote' ? 1.4 : 1),
          size: rand(0.05, 0.12) * scale * (shape === 0 ? 1 : 1.4), sizeEnd: shape === 0 ? 0.02 : undefined,
          gravity: m.gravity, drag: m.drag, shape, flicker: m.flicker, swirl: kind === 'leaf' ? rand(-3, 3) : 0,
        });
      }
    }
  }
  /** Directional spark streaks in a cone around `dir` (radial when null). */
  function sparks(c, x, y, z, count, scale = 1, dir = null, spread = 0.9, jitter = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      _d.set(Math.cos(a) * spread, rand(0.2, 1.1), Math.sin(a) * spread);
      if (dir) _d.addScaledVector(dir, 1.6);
      _d.normalize().multiplyScalar(rand(4, 10) * scale * (jitter ? 1.3 : 1));
      if (jitter) _d.x += rand(-3, 3);
      sys.streaks.store.spawn(x, y, z, _d.x, _d.y, _d.z, { color: Math.random() < 0.4 ? c.core : c.glow, life: rand(0.14, 0.34) * (jitter ? 0.6 : 1), size: rand(0.012, 0.026) * Math.max(0.8, scale), sizeEnd: 1, gravity: jitter ? 2 : 9, drag: 2.2 });
    }
  }
  function smoke(c, x, y, z, count, scale = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0.1, 0.5) * scale;
      sys.soft.store.spawn(x + Math.cos(a) * r, y + rand(0, 0.3), z + Math.sin(a) * r, Math.cos(a) * rand(0.4, 1.2) * scale, rand(0.3, 0.9), Math.sin(a) * rand(0.4, 1.2) * scale,
        { color: c.smoke, life: rand(0.7, 1.3), size: rand(0.45, 0.7) * scale, sizeEnd: rand(1.2, 1.8) * scale, gravity: -0.15, drag: 1.8, shape: 0, alpha: 0.38 });
    }
  }

  // ---- timed mesh helpers --------------------------------------------------------------------
  /** A flash that lives `life` s at a fixed point (or follows `follow()`), growing from s0 to s1. */
  function flash(c, x, y, z, { life = 0.1, s0 = 0.8, s1 = 1.3, rays = 0, rayAmt = 0, intensity = 1, coreSize = 18, follow = null } = {}) {
    const owner = {}, item = sys.flashes.claim(owner);
    item.u.uCore.value.set(...c.core); item.u.uRim.value.set(...c.mid);
    item.u.uRays.value = rays || 6; item.u.uRayAmt.value = rayAmt; item.u.uRot.value = Math.random() * 6.28; item.u.uCoreSize.value = coreSize;
    item.mesh.position.set(x, y, z);
    billboard(item.mesh);
    item.mesh.scale.setScalar(s0);
    item.u.uIntensity.value = intensity * (ctx.flashScale ?? 1); // ultimates: honour the flash setting (ctx.flashScale, 0..1)
    let age = 0, alive = true, first = true;
    owner.evicted = () => { alive = false; };
    return add({
      update(dt) {
        if (!alive) return false;
        // A 100 ms frame can otherwise erase a bolt's entire muzzle flash.
        age += first ? Math.min(dt, life * .22) : dt;
        first = false;
        const k = age / life;
        if (k >= 1) { this.stop(); return false; }
        if (follow) follow(item.mesh.position);
        billboard(item.mesh);
        item.mesh.scale.setScalar(s0 + (s1 - s0) * (1 - (1 - k) ** 2));
        item.u.uIntensity.value = intensity * (1 - k) ** 1.6;
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.flashes.release(item, owner); },
    });
  }
  function ring(c, x, y, z, radius, life = 0.34, width = 0.07, normal = UP) {
    const owner = {}, item = sys.rings.claim(owner);
    item.u.uCore.value.set(...c.core); item.u.uRim.value.set(...c.mid); item.u.uWidth.value = width; item.u.uSeed.value = Math.random() * 40;
    item.mesh.position.set(x, y, z); item.mesh.scale.setScalar(radius);
    item.mesh.quaternion.setFromUnitVectors(UP, normal);
    let age = 0, alive = true; owner.evicted = () => { alive = false; };
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt; const k = age / life;
        if (k >= 1) { this.stop(); return false; }
        item.u.uFront.value = 0.08 + 0.85 * (1 - (1 - k) ** 2.4);
        item.u.uOpacity.value = 0.85 * (1 - k) ** 1.6;
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.rings.release(item, owner); },
    });
  }
  function decal(c, x, y, z, radius, life, normal = UP) {
    const owner = {}, item = sys.decals.claim(owner);
    item.u.uVariant.value = DECAL_VARIANT[c.pal.decal] ?? 4; item.u.uMain.value.set(...c.decalMain); item.u.uGlow.value.set(...c.decalGlow);
    item.u.uSeed.value = Math.random() * 50; item.u.uSides.value = c.pal.sigil[0];
    item.mesh.position.set(x, y + 0.03, z); item.mesh.scale.setScalar(radius);
    item.mesh.quaternion.setFromUnitVectors(UP, normal);
    item.mesh.rotateY(Math.random() * Math.PI * 2);
    let age = 0, alive = true; owner.evicted = () => { alive = false; };
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt; const k = age / life;
        if (k >= 1) { this.stop(); return false; }
        item.u.uFade.value = Math.min(1, age / 0.06) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
        item.u.uHot.value = Math.max(0, 1 - age / 1.1) ** 1.5;
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.decals.release(item, owner); },
    });
  }
  function distortion(x, y, z, size, life, mode, strength) {
    if (!sys.distorts) return null;
    const owner = {}, item = sys.distorts.claim(owner);
    item.u.uMode.value = mode; item.mesh.position.set(x, y, z); item.mesh.scale.setScalar(size);
    let age = 0, alive = true; owner.evicted = () => { alive = false; };
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt; const k = age / life;
        if (k >= 1) { this.stop(); return false; }
        billboard(item.mesh);
        item.u.uTime.value += dt;
        item.u.uFront.value = 0.1 + 0.85 * (1 - (1 - k) ** 2);
        item.u.uStrength.value = strength * (mode ? Math.sin(Math.PI * k) : (1 - k) ** 1.5);
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.distorts.release(item, owner); },
    });
  }

  // ---- impacts -------------------------------------------------------------------------------
  // The hit event (net:ev) arrives on the bus before combat calls vfx.impact for it, so the impact
  // can learn the ability's school, crit/dot, the victim's height and the blow direction.
  let pending = null;
  const offs = [];
  const on = (type, fn) => { const off = ctx.bus?.on?.(type, fn); if (typeof off === 'function') offs.push(off); };
  on('net:ev', (p) => {
    const e = p?.e ?? p;
    if (e?.type !== 'hit') return;
    pending = { at: clock, wall: now(), ability: e.ability, school: ABILITY_BY_ID[e.ability]?.school ?? null, crit: !!e.crit, dot: !!e.dot, src: e.src, dst: e.dst, severity: null };
  });
  on('juice:hit', (j) => { if (pending && j?.dst === pending.dst) pending.severity = j.severity; });
  on('juice:kill', (k) => { try { killFlourish(k); } catch (err) { console.warn('[fx] kill', err); } });
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function takePending() { const p = pending; pending = null; return p && now() - p.wall < 60 ? p : null; }
  const actor = (id) => (id == null ? null : ctx.actors?.get?.(id) ?? null);

  const _n = new Vector3(), _dir = new Vector3();
  function impact(element, pos, strength = 0.65, opts = {}) {
    if (!pos || !Number.isFinite(pos.x)) return null;
    const hit = takePending();
    const c = colors(fxKey(opts.school ?? hit?.school, element));
    const lv = impactLevel(strength, { crit: hit?.crit || opts.crit, dot: hit?.dot || opts.dot, severity: hit?.severity });
    const dst = actor(hit?.dst), src = actor(hit?.src);
    const gx = pos.x, gz = pos.z, gy = pos.y ?? 0;
    const hy = dst ? dst.position.y + heightOf(dst) * 0.55 : gy + 1;
    let dir = null;
    if (src && dst) { _dir.set(dst.position.x - src.position.x, 0, dst.position.z - src.position.z); if (_dir.lengthSq() > 1e-4) dir = _dir.normalize().clone(); }
    const S = lv.scale;
    const kind = c.pal.debris;
    if (lv.flash) flash(c, gx, hy, gz, { life: 0.07 + 0.05 * S, s0: 0.6 * S, s1: 1.25 * S, rays: c.pal.sigil[0], rayAmt: lv.level === 'heavy' ? 0.9 : 0.25, intensity: lv.level === 'light' ? 0.7 : 1 });
    if (lv.ring) ring(c, gx, gy + 0.06, gz, (lv.level === 'heavy' ? 1.3 : 0.95) * S, 0.26 + 0.05 * S, 0.04, groundNormal(ctx.world, pos));
    if (lv.sparks) {
      if (kind === 'droplet') debris(c, 'droplet', gx, hy, gz, tierCount(lv.sparks, tier), S, dir);
      else sparks(c, gx, hy, gz, tierCount(lv.sparks, tier), S, dir, 0.9, !!c.pal.jitter);
    }
    if (lv.debris) debris(c, kind, gx, lv.level === 'tick' ? hy : gy + 0.25 + (hy - gy) * 0.4, gz, tierCount(lv.debris, tier), S * (lv.level === 'tick' ? 0.6 : 1), dir);
    if (lv.level !== 'tick' && lv.level !== 'light' && SMOKY.has(c.key)) smoke(c, gx, gy + 0.1, gz, tierCount(3 * S, tier), S);
    if (lv.decal) decal(c, gx, gy, gz, (lv.level === 'heavy' ? 0.95 : 0.65) * S, lv.level === 'heavy' ? 9 : 6, groundNormal(ctx.world, pos));
    if (lv.light) sys.light(c.light, gx, hy + 0.4, gz, 5 * S, 4.5 * S, 0.13 + 0.05 * S);
    if (lv.distort && tier.distortion) distortion(gx, hy, gz, c.pal.haze ? 2.6 * S : 4 * S, c.pal.haze ? 0.75 : 0.36, c.pal.haze ? 1 : 0, c.pal.haze ? 0.55 : 0.9);
    return { level: lv.level, key: c.key, get done() { return true; }, stop() {} };
  }

  function killFlourish({ x, y, z, element, boss } = {}) {
    if (!Number.isFinite(x)) return;
    const p = new Vector3(x, y ?? 0, z);
    if (!near(p, 70)) return;
    const c = colors(fxKey(null, element)), S = boss ? 2 : 1.25;
    flash(c, x, (y ?? 0) + 1.1, z, { life: 0.16, s0: 1 * S, s1: 2.2 * S, rays: 8, rayAmt: 1, intensity: 1 });
    ring(c, x, (y ?? 0) + 0.07, z, 2.2 * S, 0.45, 0.035, groundNormal(ctx.world, p));
    debris(c, c.pal.debris === 'rock' ? 'mote' : c.pal.debris, x, (y ?? 0) + 0.8, z, tierCount(16 * S, tier), S);
    sys.light(c.light, x, (y ?? 0) + 1.4, z, 7 * S, 6 * S, 0.22);
    if (tier.distortion) distortion(x, (y ?? 0) + 1, z, 5 * S, 0.45, 0, 1);
  }

  // ---- melee weapon trails -------------------------------------------------------------------
  let swingSerial = 0;
  function melee(key, opts = {}) {
    const caster = opts.caster;
    const anchor = caster?.position ?? opts.pos;
    if (!anchor) return null;
    const c = colors(key);
    const trace = traces.start({shape: 'melee'}, opts, c);
    const owner = {}, ribbon = sys.weaponRibbons.claim(owner);
    ribbon.setColors(c.core, c.mid, c.rim);
    const buf = new TrailBuffer(64), base = new Vector3(), tip = new Vector3();
    const swing = Number.isFinite(opts.combo) ? ((opts.combo - 1) % 3 + 3) % 3 : swingSerial++ % 3;
    const reach = opts.strike?.reach > .4 ? (opts.strike.reach - .32) / 1.05
      : weaponReach(caster) * (caster?.root?.scale?.x ?? 1);
    const height = heightOf(caster);
    const ry = facingOf(caster, opts.dir);
    // The analytic arc crosses forward roughly a third of the way through.
    // Time enemy claws to cross their warning sector as damage resolves.
    const DELAY = opts.castTime > 0 ? Math.max(0, opts.castTime - .075) :
      caster?.lastMove === 'attack_4' ? .34 : caster?.lastMove === 'attack_3' ? .12 : .05;
    const ACTIVE = 0.24, LIFE = 0.2, END = DELAY + ACTIVE + LIFE;
    let age = 0, alive = true, procedural = !!opts.strike || !caster?.body?.sockets, pathLen = 0, sparked = false;
    owner.evicted = () => { alive = false; };
    const sample = (t) => {
      const u = clamp01((t - DELAY) / ACTIVE);
      swingPoint(anchor, procedural ? ry : facingOf(caster, opts.dir), swing, u, reach, height, base, tip);
      buf.push(t, base.x, base.y, base.z, tip.x, tip.y, tip.z);
    };
    return add({
      update(dt) {
        if (!alive) return false;
        const prev = age; age += dt;
        if (age >= END || caster?.alive === false || caster?.disposed) { this.stop(); return false; }
        const t0 = Math.max(prev, DELAY), t1 = Math.min(age, DELAY + ACTIVE);
        if (t1 > t0 || (age >= DELAY && prev < DELAY)) {
          if (!procedural && weaponSegment(caster, base, tip, reach)) {
            const last = buf.last();
            if (last >= 0) pathLen += Math.hypot(tip.x - buf.b[last * 3], tip.y - buf.b[last * 3 + 1], tip.z - buf.b[last * 3 + 2]);
            buf.push(t1, base.x, base.y, base.z, tip.x, tip.y, tip.z);
            // the clip is not swinging this blade (idle, missing attack clip): fall back to the arc
            if (age > DELAY + ACTIVE * 0.45 && pathLen < 0.3) { procedural = true; buf.clear(); for (let t = DELAY; t <= t1; t += 1 / 120) sample(t); }
          } else {
            procedural = true;
            // analytic sub-frame samples: the arc is round at any frame rate
            for (let t = t0; t < t1; t += 1 / 120) sample(t);
            sample(t1);
          }
          if (!sparked && age > DELAY + ACTIVE * 0.45 && tier.particles > 0.5) {
            sparked = true;
            const l = buf.last(); if (l >= 0) debris(c, c.pal.debris === 'rock' ? 'spark' : c.pal.debris, buf.b[l * 3], buf.b[l * 3 + 1], buf.b[l * 3 + 2], tierCount(4, tier), 0.5);
          }
        }
        const n = buildRibbon(buf, age, ribbon.rows, { life: LIFE, maxSub: tier.trailSub, maxPoints: ribbon.maxPoints, refSpeed: 9, minWidth: 0.12 });
        ribbon.upload(n, age > DELAY + ACTIVE ? 1 - (age - DELAY - ACTIVE) / LIFE : 1, clock);
        return true;
      },
      stop() { trace?.stop(); if (!alive) return; alive = false; sys.weaponRibbons.release(ribbon, owner); },
      get done() { return !alive; },
    });
  }

  // ---- projectiles (basic bolts, creature spit) ------------------------------------------------
  function projectile(key, opts = {}) {
    const caster = opts.caster;
    const from = new Vector3();
    if (caster?.position) handPoint(caster, 'R', from); else if (opts.pos) from.set(opts.pos.x, (opts.pos.y ?? 0) + 1.15, opts.pos.z); else return null;
    const to = new Vector3(opts.target?.x ?? from.x, (opts.target?.y ?? from.y - 1.15) + 1.1, opts.target?.z ?? from.z);
    const c = colors(key);
    const mob = caster?.kind === 'mob';
    const lock = opts.targetActor;
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    const speed = opts.speed > 0 ? opts.speed : mob ? 22 : 34;
    const size = (opts.speed > 0 ? 1.35 : 1) * (opts.local ? 1.38 : 1);
    const turn = mob ? BOLT_TURN.mob : BOLT_TURN.player;
    const contact = (mob ? .35 : .6) + (lock?.body?.radius ?? .5) + BOLT_GRACE;
    let yaw = Math.atan2(to.x - from.x, to.z - from.z);
    let left = dist + (lock ? mob ? 4 : 6 : 0);
    const owner = {}, ribbon = sys.projRibbons.claim(owner);
    ribbon.setColors(c.core, c.mid, c.rim);
    const headOwner = {}, head = sys.flashes.claim(headOwner);
    head.u.uCore.value.set(...c.core); head.u.uRim.value.set(...c.mid); head.u.uRays.value = 4; head.u.uRayAmt.value = 0.25; head.u.uCoreSize.value = 10;
    const buf = new TrailBuffer(40), p = new Vector3(), wake = new Emission(), ribbonLife = opts.local ? .25 : .16;
    let age = 0, alive = true, arrived = false, arrivedAt = 0;
    p.copy(from);
    // Including the launch point keeps even a one-frame, point-blank bolt visible.
    buf.push(0, p.x, p.y, p.z, p.x, p.y, p.z);
    head.mesh.position.copy(p);
    head.mesh.scale.setScalar(.64 * size);
    head.u.uIntensity.value = 1;
    billboard(head.mesh);
    // The bolt is a thing of its school, a shard or a tongue of flame, inside a smaller glow.
    const body = bodies.take(c.key), aim = new Vector3(), was = from.clone();
    body.scale.setScalar(.72 * size); body.position.copy(p); body.quaternion.setFromUnitVectors(UP, aim.subVectors(to, from).normalize());
    root.add(body);
    owner.evicted = headOwner.evicted = () => {
      body.removeFromParent();
      sys.projRibbons.release(ribbon, owner);
      sys.flashes.release(head, headOwner);
      alive = false;
    };
    flash(c, from.x, from.y, from.z, { life: 0.08, s0: 0.35, s1: 0.75, rays: 5, rayAmt: 0.6 });
    _d.subVectors(to, from).normalize();
    sparks(c, from.x, from.y, from.z, tierCount(4, tier), 0.6, _d.clone(), 0.5);
    const kind = c.pal.debris === 'rock' ? 'mote' : c.pal.debris;
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt;
        if (!arrived) {
          // Match the simulation's bounded turn and travel budget. A dodge
          // can make a bolt miss. Only confirmed hits create impact effects.
          const tracking = lock?.position && lock.alive !== false && !lock.disposed;
          if (tracking) to.copy(lock.position).y += heightOf(lock) * .58;
          for (let remaining = dt; remaining > 1e-6 && !arrived;) {
            const step = Math.min(.05, remaining);
            remaining -= step;
            if (tracking) {
              const angle = Math.atan2(to.x - p.x, to.z - p.z) - yaw;
              const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
              yaw += Math.max(-turn * step, Math.min(turn * step, delta));
            }
            const stride = Math.min(left, speed * step);
            const dx = Math.sin(yaw), dz = Math.cos(yaw);
            const along = Math.max(0, Math.min(stride, (to.x - p.x) * dx + (to.z - p.z) * dz));
            const touches = tracking && Math.hypot(to.x - p.x - along * dx, to.z - p.z - along * dz) <= contact;
            p.x += dx * (touches ? along : stride);
            p.z += dz * (touches ? along : stride);
            left -= stride;
            const u = clamp01((age - remaining) * speed / Math.max(.01, dist));
            const floor = combatFloor(ctx.world, p.x, p.z, p.y);
            const arc = from.y + (to.y - from.y) * u + Math.sin(Math.PI * u) * dist * .04;
            p.y = Number.isFinite(floor) ? Math.max(floor + .38, arc) : arc;
            buf.push(age - remaining, p.x, p.y, p.z, p.x, p.y, p.z, .002);
            arrived = touches || left <= 1e-6;
          }
          head.mesh.position.copy(p); billboard(head.mesh);
          head.mesh.scale.setScalar(size * (0.5 + 0.04 * Math.sin(age * 60)));
          head.u.uIntensity.value = .32;
          if (aim.subVectors(p, was).lengthSq() > 1e-6) body.quaternion.setFromUnitVectors(UP, aim.normalize());
          was.copy(p); body.position.copy(p);
          const n = wake.take(70 * tier.particles, dt);
          for (let i = 0; i < n; i++) sys.glow.store.spawn(p.x + rand(-0.05, 0.05), p.y + rand(-0.05, 0.05), p.z + rand(-0.05, 0.05), rand(-0.4, 0.4), rand(-0.2, 0.6), rand(-0.4, 0.4),
            { color: c.glow, life: rand(0.2, 0.4), size: rand(0.05, 0.1), sizeEnd: 0.01, shape: DEBRIS_SHAPE[kind] ?? 0, gravity: DEBRIS_MOTION[kind]?.gravity ?? 0, drag: 2 });
          if (arrived) {
            arrivedAt = age;
            const floor = combatFloor(ctx.world, p.x, p.z, p.y);
            this.landed = new Vector3(p.x, Number.isFinite(floor) ? floor : opts.target?.y ?? 0, p.z);
            body.removeFromParent();
            sys.flashes.release(head, headOwner);
          }
        }
        const n = buildRibbon(buf, age, ribbon.rows, { life: ribbonLife, maxSub: 3, maxPoints: ribbon.maxPoints, refSpeed: 1, minWidth: 1, taper: 0 });
        billboardRows(ribbon.rows, n, sys.eye, (WAKE[c.key] ?? .09) * size);
        ribbon.upload(n, 1, clock);
        if (arrived && age > arrivedAt + ribbonLife) { this.stop(); return false; }
        return true;
      },
      stop() { if (!alive) return; alive = false; body.removeFromParent(); sys.projRibbons.release(ribbon, owner); if (!arrived) sys.flashes.release(head, headOwner); },
      get done() { return !alive; },
    });
  }

  // ---- cast anticipation + release -------------------------------------------------------------
  const _h = new Vector3(), _h2 = new Vector3(), _base = new Vector3();
  function focusPoints(caster, ninja, out1, out2) {
    if (ninja && weaponSegment(caster, _base, out1)) return 1;
    handPoint(caster, 'R', out1);
    if (!ninja && caster?.body?.sockets) { handPoint(caster, 'L', out2); return 2; }
    return 1;
  }
  /** Charge glow at the hands/weapon, a ground sigil, then a muzzle flash on release. */
  function cast(ab, opts = {}, handle = null) {
    const caster = opts.caster;
    if (!caster?.position || !Number.isFinite(caster.position.x)) return null;
    const c = colors(fxKey(ab?.school, opts.element ?? ab?.element));
    const castTime = Math.max(0, opts.castTime ?? opts.ant ?? ab?.castTime ?? 0);
    const ult = !!opts.ultimate, ninja = caster.cls === 'ninja';
    const trace = traces.start(ab, { ...opts, castTime }, c);
    const shape = ab?.shape ?? 'line';
    const charge = castTime > 0;
    const dir = new Vector3(opts.dir?.x ?? 0, 0, opts.dir?.z ?? 0);
    if (dir.lengthSq() < 1e-6 && opts.target) dir.set(opts.target.x - caster.position.x, 0, opts.target.z - caster.position.z);
    if (dir.lengthSq() < 1e-6) dir.set(Math.sin(facingOf(caster)), 0, Math.cos(facingOf(caster)));
    dir.normalize();
    const origin = opts.pos ?? caster.position;
    const line = shape === 'line' && ab.range > 0;
    let marker = !charge ? null : line
      ? lineWindup(root, ctx.world, origin, dir, ab.range, Math.max(.8, ab.radius ?? 1), ab.accent)
      : shape === 'zone' && opts.target
        ? zoneWindup(root, ctx.world, opts.target, Math.max(1.5, ab.radius ?? 3), ab.accent)
        : null;
    let preview;
    if (marker) {
      let time = 0, ended = false;
      const start = line ? new Vector3().copy(origin) : null;
      const travel = line && ab.speed > 0 ? Math.min(1, ab.range / ab.speed) : 0;
      // Keep the preview independent of pooled hand glows. A busy brawl
      // can recycle a spark, but must never erase a cast's footprint.
      preview = add({
        update(dt) {
          if (ended) return false;
          const charging = time < castTime;
          time += dt;
          if (time >= castTime + travel) { this.stop(); return false; }
          if (line && charging && opts.local && start.distanceToSquared(caster.position) > .01 && time >= castTime) {
            // Re-sample the ground only once, when a moving player releases.
            marker.dispose();
            marker = lineWindup(root, ctx.world, caster.position, dir, ab.range, Math.max(.8, ab.radius ?? 1), ab.accent);
          }
          marker.update(clamp01(time / castTime), time < castTime ? -1 : (time - castTime) / travel);
          return true;
        },
        stop() { if (!ended) marker.dispose(); ended = true; },
      });
    }
    // Ground pulses follow server area timing, including the three extra
    // one-second ticks for an ultimate. This stays readable while a cold TSL
    // pack is compiling. Mechanics/Foundry provide their own cadence.
    let pulses;
    if (shape === 'zone' && opts.target && !ab.family) {
      const target = new Vector3().copy(opts.target);
      const distance = Math.hypot(target.x - origin.x, target.z - origin.z);
      let due = castTime + (ab.speed ? Math.min(1, distance / ab.speed) : .25);
      let count = ult ? 4 : 1;
      const normal = groundNormal(ctx.world, target);
      pulses = add({
        update(dt) {
          if (!count) return false;
          due -= dt;
          if (due > 1e-6) return true;
          const radius = Math.max(1.5, ab.radius ?? 3);
          ring(c, target.x, target.y + .085, target.z, radius, .42, .04, normal);
          flash(c, target.x, target.y + .45, target.z, { life:.15, s0:.65, s1:1.4, rays:c.pal.sigil[0], rayAmt:.65 });
          debris(c, c.pal.debris, target.x, target.y + .3, target.z, tierCount(10, tier), .8);
          due += 1;
          return --count > 0;
        },
        stop() { count = 0; },
      });
    }
    const owner = {};
    const sigil = charge || ult ? sys.sigils.claim(owner) : null;
    const glows = [];
    if (charge) for (let i = 0; i < (ninja ? 1 : 2); i++) { const g = sys.flashes.claim(owner); g.u.uCore.value.set(...c.core); g.u.uRim.value.set(...c.mid); g.u.uRays.value = 4; g.u.uRayAmt.value = 0.35; g.u.uCoreSize.value = 12; glows.push(g); }
    const radius = ult ? 2.6 : 1.15 + Math.min(1, castTime) * 0.5;
    if (sigil) {
      sigil.mesh.quaternion.setFromUnitVectors(UP, groundNormal(ctx.world, caster.position));
      sigil.u.uCore.value.set(...c.core); sigil.u.uMid.value.set(...c.mid);
      sigil.u.uSides.value = c.pal.sigil[0]; sigil.u.uRunes.value = c.pal.sigil[1]; sigil.u.uTime.value = Math.random() * 10;
    }
    const motes = new Emission();
    let age = 0, alive = true, released = !charge, cancelled = false, after = 0;
    const releaseGlows = () => { for (const g of glows.splice(0)) sys.flashes.release(g, owner); };
    owner.evicted = () => {
      if (sigil) sys.sigils.release(sigil, owner);
      releaseGlows();
      alive = false;
    };
    const releaseBurst = () => {
      const n = focusPoints(caster, ninja, _h, _h2);
      const hp = shape === 'zone' || shape === 'self' || shape === 'summon' ? _h.clone().setY(_h.y + 0.15) : _h;
      flash(c, hp.x, hp.y, hp.z, { life: ult ? 0.16 : 0.1, s0: ult ? 1.2 : 0.55, s1: ult ? 2.2 : 1.15, rays: c.pal.sigil[0], rayAmt: 0.9 });
      if (n === 2) flash(c, _h2.x, _h2.y, _h2.z, { life: 0.09, s0: 0.4, s1: 0.8, rays: 4, rayAmt: 0.6 });
      const aim = shape === 'zone' ? dir.clone().multiplyScalar(0.6).add(UP).normalize() : shape === 'self' || shape === 'summon' ? UP : dir;
      sparks(c, hp.x, hp.y, hp.z, tierCount(ult ? 18 : 8, tier), ult ? 1.1 : 0.7, aim, 0.55, !!c.pal.jitter);
      sys.light(c.light, hp.x, hp.y + 0.2, hp.z, ult ? 8 : 4, ult ? 7 : 4, ult ? 0.2 : 0.12);
      if (ult || shape === 'self' || shape === 'summon') ring(c, caster.position.x, caster.position.y + 0.07, caster.position.z, ult ? 4 : 2.2, 0.42, 0.05);
      if (ult && tier.distortion) distortion(hp.x, hp.y, hp.z, 4.5, 0.4, 0, 0.8);
    };
    if (!charge) releaseBurst();
    const effect = add({
      update(dt) {
        if (!alive) return false;
        age += dt;
        const p = caster.position;
        if (!released && age >= castTime) { released = true; releaseGlows(); releaseBurst(); }
        if (released) after += dt;
        if (sigil) {
          const grow = Math.min(1, age / 0.18), k = 1 - (1 - grow) ** 3;
          sigil.mesh.position.set(p.x, p.y + 0.075, p.z);
          sigil.u.uTime.value += dt * (cancelled ? 0.2 : 1 + (released ? 2 : age / Math.max(0.1, castTime)));
          sigil.u.uProgress.value = released ? 1 : clamp01(age / Math.max(0.01, castTime));
          const fadeOut = released ? Math.max(0, 1 - after / (cancelled ? 0.12 : 0.38)) : 1;
          sigil.u.uPulse.value = released && !cancelled ? Math.max(0, 1 - after / 0.18) : 0;
          sigil.u.uOpacity.value = 0.85 * k * fadeOut;
          sigil.mesh.scale.setScalar(radius * (0.55 + 0.45 * k) * (1 + (released && !cancelled ? after * 0.5 : 0)));
          if (released && fadeOut <= 0) { this.stop(); return false; }
        } else if (released) { this.stop(); return false; }
        if (!released && glows.length) {
          const prog = clamp01(age / castTime);
          const n = focusPoints(caster, ninja, _h, _h2);
          glows.forEach((g, i) => {
            const at = i === 0 ? _h : (n === 2 ? _h2 : _h);
            g.mesh.position.copy(at); billboard(g.mesh);
            g.mesh.scale.setScalar((0.22 + 0.38 * prog) * (ult ? 1.5 : 1) * (1 + 0.08 * Math.sin(age * 41 + i)));
            g.u.uIntensity.value = 0.3 + 0.7 * prog;
          });
          // motes converge on the focus, faster as the charge peaks
          const m = motes.take((26 + 60 * prog) * tier.particles * (ult ? 1.6 : 1), dt);
          for (let i = 0; i < m; i++) {
            const a = Math.random() * Math.PI * 2, b = rand(-1, 1), r = rand(0.45, 0.85);
            const sx = Math.cos(a) * Math.sqrt(1 - b * b) * r, sy = b * r, sz = Math.sin(a) * Math.sqrt(1 - b * b) * r;
            const life = rand(0.22, 0.34);
            sys.glow.store.spawn(_h.x + sx, _h.y + sy, _h.z + sz, -sx / life, -sy / life, -sz / life, { color: Math.random() < 0.3 ? c.hot : c.glow, life, size: rand(0.04, 0.08), sizeEnd: 0.02, shape: 0, drag: 0 });
          }
        }
        return true;
      },
      stop() { if (!alive) return; alive = false; if (sigil) sys.sigils.release(sigil, owner); releaseGlows(); },
      cancel() { if (!released) { released = true; cancelled = true; releaseGlows(); } },
      get done() { return !alive; },
    });
    if (handle && typeof handle.stop === 'function') {
      const stop = handle.stop;
      handle.stop = function stopWithCharge() {
        preview?.stop();
        if (!released) trace?.stop();
        if (!released) pulses?.stop();
        effect.cancel();
        return stop.call(this ?? handle);
      };
    }
    return effect;
  }

  // ---- status bodies -----------------------------------------------------------------------------
  const _sp = new Vector3();
  function status(target, kind, duration = 3) {
    if (!target?.position) return null;
    const cfg = statusFx(kind), c = colors(cfg.key);
    const owner = {};
    const shell = cfg.shell && sys.shells ? sys.shells.claim(owner) : null;
    if (shell) { shell.u.uColor.value.set(...c.mid); shell.u.uCore.value.set(...c.core); shell.u.uMode.value = SHELL_MODE[cfg.shell] ?? 5; }
    const glyph = cfg.ring ? sys.sigils.claim(owner) : null;
    if (glyph) { glyph.mesh.quaternion.setFromUnitVectors(UP, groundNormal(ctx.world, target.position)); glyph.u.uCore.value.set(...c.mid); glyph.u.uMid.value.set(...c.rim); glyph.u.uSides.value = c.pal.sigil[0]; glyph.u.uRunes.value = c.pal.sigil[1]; glyph.u.uProgress.value = 1; }
    const emit = new Emission(), arcs = new Emission();
    const life = Math.max(0.3, Math.min(60, duration));
    let age = 0, alive = true;
    owner.evicted = () => {
      if (shell) sys.shells.release(shell, owner);
      if (glyph) sys.sigils.release(glyph, owner);
      alive = false;
    };
    const handle = add({
      update(dt) {
        if (!alive) return false;
        age += dt;
        if (age >= life || target.alive === false || target.disposed) { this.stop(); return false; }
        const p = target.position, h = heightOf(target), r = Math.min(0.9, Math.max(0.3, (target.body?.radius ?? 0.4) * 1.05));
        const fade = Math.min(1, age / 0.3) * Math.min(1, (life - age) / 0.4);
        if (shell) {
          shell.mesh.position.set(p.x, p.y + h * 0.5, p.z); shell.mesh.scale.set(r * 1.25, h * 0.56, r * 1.25);
          shell.u.uTime.value += dt; shell.u.uOpacity.value = fade * (cfg.shell === 'shield' ? 0.75 : cfg.shell === 'heat' ? 0.8 : 0.5);
        }
        if (glyph) {
          glyph.mesh.position.set(p.x, p.y + 0.05, p.z); glyph.mesh.scale.setScalar(r * 2.1);
          glyph.u.uTime.value += dt * (kind === 'slowed' ? 0.25 : 0.7); glyph.u.uOpacity.value = 0.5 * fade;
        }
        const n = emit.take(cfg.rate * tier.particles, dt);
        for (let i = 0; i < n; i++) statusParticle(cfg.emit, c, p, h, r);
        if (cfg.arcs) { const a = arcs.take(14 * tier.particles, dt); for (let i = 0; i < a; i++) arcBolt(c, p, h, r); }
        return true;
      },
      stop() { if (!alive) return; alive = false; if (shell) sys.shells.release(shell, owner); if (glyph) sys.sigils.release(glyph, owner); },
      get done() { return !alive; },
    });
    return handle;
  }
  function statusParticle(type, c, p, h, r) {
    const a = Math.random() * Math.PI * 2, rr = r * Math.sqrt(Math.random());
    const x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr, y = p.y + rand(0.05, 0.95) * h;
    const G = sys.glow.store;
    switch (type) {
      case 'flame': G.spawn(x, p.y + rand(0.1, 0.7) * h, z, rand(-0.2, 0.2), rand(1.2, 2.2), rand(-0.2, 0.2), { color: Math.random() < 0.35 ? c.hot : c.glow, life: rand(0.3, 0.55), size: rand(0.12, 0.22), sizeEnd: 0.03, shape: 0, flicker: 1, drag: 1 }); break;
      case 'snow': G.spawn(x, p.y + h * rand(0.6, 1.05), z, rand(-0.15, 0.15), rand(-0.5, -0.2), rand(-0.15, 0.15), { color: c.hot, life: rand(0.8, 1.3), size: rand(0.04, 0.07), shape: 2, drag: 1 }); break;
      case 'drip': G.spawn(x, y, z, 0, -0.2, 0, { color: c.mid, life: rand(0.35, 0.6), size: rand(0.035, 0.06), shape: 1, gravity: 9.8 }); break;
      case 'leaf': G.spawn(x, p.y + 0.05, z, Math.cos(a) * 0.4, rand(0.6, 1.2), Math.sin(a) * 0.4, { color: c.glow, life: rand(0.8, 1.3), size: rand(0.07, 0.11), shape: 4, swirl: rand(2, 4), drag: 1.5 }); break;
      case 'bubble': G.spawn(x, y, z, rand(-0.1, 0.1), rand(0.4, 0.8), rand(-0.1, 0.1), { color: c.glow, life: rand(0.6, 1), size: rand(0.06, 0.12), shape: 5, drag: 1 }); break;
      case 'implode': { const R = r * 3; const sx = Math.cos(a) * R, sz = Math.sin(a) * R, l = rand(0.4, 0.6); G.spawn(p.x + sx, y, p.z + sz, -sx / l, rand(-0.3, 0.3), -sz / l, { color: c.glow, life: l, size: rand(0.05, 0.09), sizeEnd: 0.02, shape: 0 }); break; }
      case 'wisp':
        sys.soft.store.spawn(x, y, z, rand(-0.1, 0.1), rand(0.3, 0.6), rand(-0.1, 0.1), { color: c.smoke, life: rand(0.8, 1.2), size: rand(0.25, 0.4), sizeEnd: 0.7, shape: 0, alpha: 0.32, drag: 1 });
        G.spawn(x, y, z, 0, rand(0.3, 0.7), 0, { color: c.glow, life: 0.7, size: 0.05, shape: 0 }); break;
      case 'orbit': { const R = r * 1.6, s = rand(2.5, 3.5); G.spawn(p.x + Math.cos(a) * R, y, p.z + Math.sin(a) * R, -Math.sin(a) * R * s, rand(0.1, 0.4), Math.cos(a) * R * s, { color: c.glow, life: rand(0.6, 0.9), size: rand(0.05, 0.08), shape: 0, swirl: s }); break; }
      case 'chip': sys.soft.store.spawn(x, y, z, rand(-0.5, 0.5), rand(0.4, 1), rand(-0.5, 0.5), { color: c.smoke, life: 0.6, size: rand(0.05, 0.09), shape: 3, gravity: 10, alpha: 1 }); break;
      case 'streak': sys.streaks.store.spawn(x, y, z, rand(-1, 1), rand(-0.2, 0.2), rand(-1, 1), { color: c.glow, life: 0.25, size: 0.012, sizeEnd: 3 }); break;
      case 'spark': sys.streaks.store.spawn(x, y, z, rand(-3, 3), rand(-1, 3), rand(-3, 3), { color: c.core, life: rand(0.08, 0.16), size: 0.014, sizeEnd: 1, gravity: 4, drag: 3 }); break;
      default: G.spawn(x, y, z, rand(-0.1, 0.1), rand(0.3, 0.8), rand(-0.1, 0.1), { color: c.glow, life: rand(0.6, 1), size: rand(0.05, 0.09), sizeEnd: 0.02, shape: 0 }); break;
    }
  }
  // A crackling arc: a short jagged chain of streak segments hugging the body.
  function arcBolt(c, p, h, r) {
    let a = Math.random() * Math.PI * 2, y = p.y + rand(0.15, 0.9) * h;
    for (let k = 0; k < 4; k++) {
      const a2 = a + rand(0.4, 0.9), y2 = y + rand(-0.25, 0.25);
      const x1 = p.x + Math.cos(a) * r * 1.1, z1 = p.z + Math.sin(a) * r * 1.1, x2 = p.x + Math.cos(a2) * r * 1.1, z2 = p.z + Math.sin(a2) * r * 1.1;
      _sp.set(x2 - x1, y2 - y, z2 - z1);
      const life = 0.07;
      // velocity * streak length (0.012 + 0.004 s) spans the segment; parked particles do not move far in 70 ms
      sys.streaks.store.spawn(x2, y2, z2, _sp.x * 18, _sp.y * 18, _sp.z * 18, { color: c.core, life, size: 0.016, sizeEnd: 1, drag: 30 });
      a = a2; y = y2;
    }
  }

  // ---- frame ----------------------------------------------------------------------------------
  function update(dt) {
    clock += dt; bodies.update(clock); traces.update(dt);
    for (const e of [...effects]) { try { if (!e.update(dt)) effects.delete(e); } catch (err) { console.warn('[fx] effect', err); e.stop?.(); effects.delete(e); } }
    sys.update(dt, camera(), pixelHeight());
  }
  function stopAll() { traces.clear(); for (const e of [...effects]) e.stop(); effects.clear(); sys.clear(); pending = null; }

  return {
    tier, root, systems: sys,
    impact, melee, projectile, cast, status, killFlourish, update, stopAll,
    get distorting() { return sys.distorting; },
    get activeCount() { return effects.size; },
    get stats() {
      return {
        tier: tier.name, effects: effects.size, glow: sys.glow.store.alive, soft: sys.soft.store.alive, sparks: sys.streaks.store.alive,
        flashes: sys.flashes.inUse, rings: sys.rings.inUse, decals: sys.decals.inUse, sigils: sys.sigils.inUse, shells: sys.shells?.inUse ?? 0,
        distortion: sys.distorts?.inUse ?? 0, trails: sys.weaponRibbons.inUse, ribbons: sys.projRibbons.inUse, lights: sys.lightsInUse,
      };
    },
    dispose() { stopAll(); for (const off of offs.splice(0)) off(); sys.dispose(); traces.dispose(); bodies.dispose(); root.removeFromParent(); },
  };
}
