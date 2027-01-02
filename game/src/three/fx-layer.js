import { guardEffects } from './fight-clarity.js';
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
  DEBRIS_MOTION, DEBRIS_SHAPE, DECAL_VARIANT, RIBBON_STYLE, fxKey, fxPalette, fxTier, hdr, impactLevel, statusFx, tierCount,
} from './fx-palette.js';
import { Emission } from './fx-pool.js';
import { boltBodies } from './matrix-forms.js';
import { createSignatures } from './signature-fx.js';
import { flightAt } from './signature-flight.js';
import { signatureOf } from '../../../shared/signatures.js';
import { createFxSystems } from './fx-systems.js';
import { createStatusMark } from './fx-status.js';
import { createVolumes } from './fx-volume.js';
import { moveFacts } from './fx-facts.js';
import { FACE, FORM, PALE, formRecipe, paleOf, throwForms } from './fx-forms.js';
import { TrailBuffer, buildRibbon, billboardRows } from './fx-trail.js';
import { CUT, bladeArc, slashEdge, facingOf, handPoint, swingPoint, weaponReach, weaponSegment } from './fx-weapon.js';
import { groundNormal, lineWindup, zoneWindup } from './combat-trails.js';
import { BOLT_GRACE, BOLT_TURN } from '../../../shared/sim/combat.js';
import { windAt } from '../../../shared/environment.js';
import { ABILITY_BY_ID } from '../../../shared/abilities.js';

const UP = new Vector3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SHELL_MODE = { ice: 0, shield: 1, miasma: 2, heat: 3, wet: 4, glow: 5 };
// Ribbon width behind a bolt. A thrown solid leaves a scratch in the air; a flame or a curse leaves a wake.
const WAKE = { frost: .055, crystal: .055, earth: .07, tech: .045, light: .05, storm: .05, sound: .06, motion: .05, time: .06, fire: .15, shadow: .13, void: .13, poison: .12 };

function colorsFor(key) {
  const p = fxPalette(key);
  return {
    key, pal: p, style: RIBBON_STYLE[key] ?? 0,
    core: hdr(p.core, 1.7), hot: hdr(p.core, 1.25), mid: hdr(p.mid, 1.25), glow: hdr(p.mid, 1.6), rim: hdr(p.rim, 0.9),
    smoke: hdr(p.smoke, 0.55), light: hdr(p.light ?? p.mid, 1), decalMain: hdr(p.mid, 0.8), decalGlow: hdr(p.mid, 1.8),
    form: { mid: hdr(p.mid, 1.15), core: hdr(p.core, 1.55), stone: hdr(p.debris === 'rock' ? p.smoke : p.mid, p.debris === 'rock' ? 2.7 : .8), dark: hdr(p.rim, 1.2) },
  };
}
const COLOR_CACHE = new Map();
const colors = (key) => { let c = COLOR_CACHE.get(key); if (!c) COLOR_CACHE.set(key, c = colorsFor(key)); return c; };
const heightOf = (a) => (a?.body?.height ?? a?.height ?? 1.8) * (a?.root?.scale?.y ?? 1);

const DONE = Object.freeze({ done: true, stop() {}, update() {} });

export function createFxLayer(ctx, { getLightPool = () => null } = {}) {
  const tier = fxTier(ctx.quality);
  const root = new Group(); root.name = 'ActionFX'; ctx.scene.add(guardEffects(root));
  const sys = createFxSystems(root, tier, { getLightPool });
  const effects = new Set();
  const volumes = createVolumes(root, ctx.quality?.name === 'ultra' ? 'ultra' : tier.name);
  const bodies = boltBodies(ctx.actors?.orbit?.reducedMotion);
  const signs = createSignatures(root, tier, () => ctx.render?.sun);
  const traces = createCastTraces(ctx, root, bodies);
  let clock = 0, others = 0;
  /** Who the smoke goes round, and the wind it goes with. Filled in place. */
  const people = [null, null, null], airs = { sun: null, hemi: null, flow: { x: 0, z: 0 }, people, motion: 1, flash: 1 };
  function breathe() {
    const p = ctx.actors?.player ?? null; airs.sun = ctx.render?.sun ?? null; airs.hemi = ctx.render?.hemi ?? null; airs.motion = calm() ? .4 : 1; airs.flash = flashOf();
    people[0] = p; people[1] = ctx.combat?.target ? ctx.actors?.get?.(ctx.combat.target) ?? null : null;
    if (p?.position) windAt(p.position.x, p.position.z, ctx.clock?.time ?? clock, airs.flow); return airs;
  }
  /** 0 over dark or green ground, 1 over snow or dry sand in daylight: the forms choose deep colours there (fx-forms.js). */
  let paleAt = -9, pale = 0;
  function paleness() {
    if (clock - paleAt < .4 && clock >= paleAt) return pale; paleAt = clock;
    const p = ctx.actors?.player?.position, c = p && ctx.surface?.under?.(p.x, p.z)?.colour;
    return pale = c ? paleOf(c, ctx.surface.sample?.(p.x, p.z), ctx.render?.sun?.intensity, ctx.render?.hemi?.intensity) : 0;
  }
  const camera = () => ctx.camera ?? ctx.actors?.camera ?? null;
  const pixelHeight = () => ctx.postprocessing?.field?.y ?? ctx.renderer?.domElement?.height ?? 720;
  const calm = () => !!ctx.actors?.orbit?.reducedMotion, flashOf = () => ctx.flashScale ?? 1;
  /** Throw this element's shapes, scaled to the tier. Reduced motion keeps the shapes and thins the count. */
  const shapes = (c, at, o = {}) => throwForms(sys.forms, c.key, c.form, at, { ...o, amount: (o.amount ?? 1) * (.45 + .55 * tier.particles) * (calm() ? .7 : 1) });
  const _eye = new Vector3(), _lamp = new Vector3();
  /** Where a blow on a body shows: on the side of it that faces the player. */
  function skin(x, y, z, r, to) { const cam = camera(); to.set(x, y, z); if (cam) { _eye.copy(cam.position).sub(to); const l = _eye.length(); if (l > .1) to.addScaledVector(_eye, Math.min(r, l * .4) / l); } return to; }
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
  /** What a blow does to the air: the school's own smoke, steam, dust or dark, lit by the sun (fx-volume.js). */
  function smoke(c, x, y, z, count, scale = 1, o = undefined) { volumes.burst(c.key, c.glow, x, y, z, { count, scale, ...o }); }

  // ---- timed mesh helpers --------------------------------------------------------------------
  /** A flash that lives `life` s at a fixed point (or follows `follow()`), growing from s0 to s1. */
  function flash(c, x, y, z, { life = 0.1, s0 = 0.8, s1 = 1.3, rays = 0, rayAmt = 0, intensity = 1, coreSize = 18, follow = null } = {}) {
    const owner = {}, item = sys.flashes.claim(owner);
    item.u.uCore.value.set(...c.core); item.u.uRim.value.set(...c.mid);
    item.u.uRays.value = rays || 6; item.u.uRayAmt.value = rayAmt; item.u.uRot.value = Math.random() * 6.28; item.u.uCoreSize.value = coreSize;
    item.mesh.position.set(x, y, z);
    billboard(item.mesh);
    item.mesh.scale.setScalar(s0);
    item.u.uIntensity.value = intensity * flashOf();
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
        item.u.uIntensity.value = intensity * flashOf() * (1 - k) ** 1.6;
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.flashes.release(item, owner); },
    });
  }
  function ring(c, x, y, z, radius, life = 0.34, width = 0.07, normal = UP, delay = 0) {
    const owner = {}, item = sys.rings.claim(owner);
    item.u.uCore.value.set(...c.core); item.u.uRim.value.set(...c.mid); item.u.uWidth.value = width; item.u.uSeed.value = Math.random() * 40;
    item.mesh.position.set(x, y, z); item.mesh.scale.setScalar(radius);
    item.mesh.quaternion.setFromUnitVectors(UP, normal);
    item.u.uOpacity.value = 0;
    let age = -delay, alive = true; owner.evicted = () => { alive = false; };
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt; if (age < 0) return true; const k = age / life;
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
        const creep = Math.min(1, age / .32); item.mesh.scale.setScalar(radius * (.35 + .65 * (1 - (1 - creep) ** 3))); // the mark spreads, it is not stamped
        item.u.uFade.value = Math.min(1, age / 0.06) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
        item.u.uHot.value = Math.max(0, 1 - age / 1.1) ** 1.5;
        return true;
      },
      stop() { if (!alive) return; alive = false; sys.decals.release(item, owner); },
    });
  }
  function distortion(x, y, z, size, life, mode, strength) {
    if (!sys.distorts || calm()) return null;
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
  // A cast can outlive the WebGL context. Release the renderer's old buffer
  // and VAO listeners now. Three re-uploads the CPU geometry on the next
  // draw, without resetting the warning, delaying release or replaying a hit.
  on('render:lost', () => {
    for (const effect of effects) effect.releaseBindings?.();
  });
  on('net:ev', (p) => {
    const e = p?.e ?? p;
    if (e?.type !== 'hit') return;
    pending = { at: clock, wall: now(), ability: e.ability, school: ABILITY_BY_ID[e.ability]?.school ?? null, crit: !!e.crit, dot: !!e.dot, src: e.src, dst: e.dst, severity: null };
  });
  on('player:dodge', () => { const me = ctx.actors?.player; if (me) dodge(me, ctx.character?.element); });
  on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'dodged' && e.perfect) perfectDodge(actor(e.dst)); });
  on('juice:hit', (j) => { if (pending && j?.dst === pending.dst) pending.severity = j.severity; });
  on('juice:kill', (k) => { try { killFlourish(k); } catch (err) { console.warn('[fx] kill', err); } });
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function takePending() { const p = pending; pending = null; return p && now() - p.wall < 60 ? p : null; }
  const actor = (id) => (id == null ? null : ctx.actors?.get?.(id) ?? null);

  const _dir = new Vector3(), _skin = new Vector3(), _aim = new Vector3(), PACK_FULL = 6;
  let packAt = -1, pack = 0, lastBlow = null, popAt = -1, popX = 0, popZ = 0;
  /** A critical is a different sentence, not a louder one: an inked star across the body, then lines flung out of it. */
  function critMark(c, at, S, lead) {
    const F = sys.forms, tilt = .5 + rand(-.25, .25);
    F.spawn(FORM.star, FACE.camera, at.x, at.y, at.z, 0, 0, 0, Math.random() < .5 ? tilt : -tilt, 0, 0, .88 * S, 1.2 * S, .24, 0, c.form.mid, c.form.core, 0, 0, 0, .12, .035, .75, Math.random());
    const n = lead ? tierCount(9, tier) : 0, cam = camera(), turn = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = turn + (i + rand(-.3, .3)) / n * Math.PI * 2, len = rand(.5, 1.1) * S;
      _aim.set(Math.cos(a), Math.sin(a), 0); if (cam) _aim.applyQuaternion(cam.quaternion);
      F.spawn(FORM.ray, FACE.axis, at.x + _aim.x * .7 * S, at.y + _aim.y * .7 * S, at.z + _aim.z * .7 * S, _aim.x * 4, _aim.y * 4, _aim.z * 4, _aim.x, _aim.y, _aim.z, .05 * S, len, .2, .07, c.form.mid, c.form.core, 0, 6, 0, .2, .03, .5, Math.random());
    }
  }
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
    const S = lv.scale, crit = !!(hit?.crit || opts.crit) && lv.level !== 'tick';
    const kind = c.pal.debris, r = dst?.body?.radius ?? .4, at = skin(gx, hy, gz, r + .12, _skin), n = groundNormal(ctx.world, pos);
    // One blow that lands on a whole pack: the first few get every layer, the rest keep their shapes only.
    if (clock - packAt > .12) { packAt = clock; pack = 0; }
    const lead = ++pack <= PACK_FULL, body = { x: gx, y: hy, z: gz, gy };
    // 1. flash, on the struck side of the body. 2. sparks and debris along the blow. 3. the element's own shapes.
    // 4. what it leaves behind: the feet layer first, then the decal.
    if (lv.flash && lead) flash(c, at.x, at.y, at.z, { life: 0.06 + 0.04 * S, s0: 0.4 * S, s1: .8 * S, rays: c.pal.sigil[0], rayAmt: crit ? 0.9 : 0.35, intensity: lv.level === 'light' ? 0.4 : .6 });
    if (lv.ring && lead) ring(c, gx, gy + 0.06, gz, (lv.level === 'heavy' ? 1.3 : 0.95) * S, 0.26 + 0.05 * S, 0.035, n, crit ? .07 : 0);
    shapes(c, body, { size: lv.level === 'tick' ? .45 : lv.level === 'light' ? 1 : lv.level === 'medium' ? 1.25 : Math.min(1.55, S * 1.04), amount: (lv.level === 'tick' ? .3 : lv.level === 'light' ? .6 : lv.level === 'medium' ? 1 : 1.3) * (lead ? 1 : .5), dir, residue: lv.level === 'medium' || lv.level === 'heavy' });
    if (crit) critMark(c, body, S, lead);
    if (lv.sparks) {
      if (kind === 'droplet') debris(c, 'droplet', at.x, at.y, at.z, tierCount(lv.sparks * (lead ? 1 : .4), tier), S, dir);
      else sparks(c, at.x, at.y, at.z, tierCount(lv.sparks * (lead ? 1 : .4), tier), S, dir, 0.9, !!c.pal.jitter);
    }
    if (lv.debris && kind !== 'droplet') debris(c, kind, at.x, lv.level === 'tick' ? hy : gy + 0.25 + (hy - gy) * 0.4, at.z, tierCount(lv.debris * (lead ? .7 : .3), tier), S * (lv.level === 'tick' ? 0.6 : 1), dir);
    if (lead && lv.level !== 'tick' && lv.level !== 'light') smoke(c, gx, gy + .05, gz, 3 * S, .8 * S, { dir, alpha: .8 });
    if (lv.decal && lead) decal(c, gx, gy, gz, (lv.level === 'heavy' ? 1.0 : 0.72) * S, lv.level === 'heavy' ? 9 : 6, n);
    // A lamp inside a body burns one white spot on it: it stands a stride off, on the player's side.
    if (lv.light && lead) { skin(at.x, hy + .5, at.z, .7, _lamp); sys.light(c.light, _lamp.x, _lamp.y, _lamp.z, 6.5 * S * (.5 + .5 * flashOf()), 4.5 * S + .6, 0.13 + 0.05 * S); }
    if (lv.distort && lead && tier.distortion) distortion(at.x, hy, at.z, c.pal.haze ? 2.2 * S : 2.6 * S, c.pal.haze ? 0.6 : 0.26, c.pal.haze ? 1 : 0, c.pal.haze ? 0.4 : 0.42);
    if (hit) lastBlow = { dst: hit.dst, key: c.key, at: clock };
    return { level: lv.level, key: c.key, get done() { return true; }, stop() {} };
  }

  function pop(c, x, y, z, S, own) {
    popAt = clock; popX = x; popZ = z;
    const n = groundNormal(ctx.world, new Vector3(x, y, z)), at = skin(x, y + 1.05, z, .5, _skin), body = { x, y: y + 1, z, gy: y };
    // The body goes up as its killer's element: a hard beat, the shapes blown outward and up, then what is left standing.
    flash(c, at.x, at.y, at.z, { life: 0.12, s0: 0.9 * S, s1: 1.8 * S, rays: c.pal.sigil[0], rayAmt: 1, intensity: .9 });
    shapes(c, body, { size: 1.35 * S, amount: own ? 1.6 : 1, lift: .35, hold: 1.25 });
    if (own) { sys.forms.spawn(FORM.star, FACE.camera, x, body.y, z, 0, 0, 0, 0, 0, 0, 1.05 * S, 1.45 * S, .18, 0, c.form.mid, c.form.core, 0, 0, 0, .1, .03, .7, Math.random()); shapes(c, { ...body, y: y + 1.5 }, { size: .8 * S, amount: .8, lift: 1.4, residue: false, hold: 1.5 }); }
    ring(c, x, y + 0.07, z, 2.1 * S, 0.42, 0.03, n, .05);
    debris(c, c.pal.debris === 'rock' ? 'mote' : c.pal.debris, at.x, y + 0.9, at.z, tierCount(14 * S, tier), S);
    smoke(c, x, y + .05, z, 5 * S, S, { rank: own ? 2 : 1 });
    decal(c, x, y, z, 1.15 * S, 8, n);
    sys.light(c.light, x, y + 1.4, z, 7 * S * (.5 + .5 * flashOf()), 6 * S, 0.22);
    if (tier.distortion && own) distortion(x, y + 1, z, 5 * S, 0.45, 0, 1);
  }
  const _pop = new Vector3();
  function killFlourish({ id, x, y = 0, z, element, boss } = {}) {
    if (!Number.isFinite(x) || !near(_pop.set(x, y, z), 70)) return;
    // The school of the blow that did it, when we saw it land; the victim's own element otherwise.
    const blow = lastBlow && id != null && lastBlow.dst === id && clock - lastBlow.at < 1.5 ? lastBlow.key : null;
    pop(colors(fxKey(blow, element)), x, y, z, boss ? 1.8 : 1.15, true);
  }
  /** Any other death nearby. A kill the player made has already popped, so it is not drawn twice. */
  function death(element, pos) {
    if (!pos || !Number.isFinite(pos.x) || !near(_pop.set(pos.x, pos.y ?? 0, pos.z), 60)) return null;
    if (clock - popAt > .1 || Math.hypot(pos.x - popX, pos.z - popZ) > .5) pop(colors(fxKey(null, element)), pos.x, pos.y ?? 0, pos.z, .9, false);
    return DONE;
  }
  /** Mending: crosses and shoots of light that climb the body, over a ring that opens at the feet. */
  function heal(actorOrOpts = {}) {
    const a = actorOrOpts.caster ?? actorOrOpts, p = a?.position ?? actorOrOpts.pos; if (!p || !near(p, 60)) return null;
    const c = colors('nature'), warm = colors('light'), h = heightOf(a), y = p.y ?? 0, F = sys.forms, n = tierCount(9, tier);
    ring(c, p.x, y + .07, p.z, 1.15, .55, .05);
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2 * 1.6, r = .5 + rand(0, .16), s = rand(.1, .17), k = i % 3 ? c : warm;
      F.spawn(FORM.plus, FACE.camera, p.x + Math.cos(t) * r, y + .15 + i / n * h * .5, p.z + Math.sin(t) * r, -Math.sin(t) * .5, rand(1.1, 1.7), Math.cos(t) * .5, 0, 0, 0, s, s, rand(.7, 1), i * .035, k.form.mid, k.form.core, 0, 1.2, 0, 0, .1, .1, Math.random());
    }
    for (let i = 0; i < 4; i++) { const t = i * 1.571 + .5; F.spawn(FORM.ray, FACE.axis, p.x + Math.cos(t) * .45, y, p.z + Math.sin(t) * .45, 0, .3, 0, 0, 1, 0, .14, h * 1.15, .6, .04 * i, c.form.mid, warm.form.core, 0, 1, 0, 0, .15, 0, Math.random()); }
    return DONE;
  }
  // ---- dodge ---------------------------------------------------------------------------------
  /** Echoes of the body left along the roll, wind off the heels, and the player's own element underfoot. */
  function dodge(a, element) {
    const p = a?.position; if (!p) return null;
    const c = colors(fxKey(null, element ?? a.element ?? a.look?.element ?? 'wind')), air = colors('wind'), h = heightOf(a), quiet = calm(), from = new Vector3().copy(p), F = sys.forms;
    const right = new Vector3(1, 0, 0);
    let age = 0, next = 0, left = quiet ? 1 : tier.name === 'low' ? 2 : 4, alive = true;
    F.spawn(FORM.gust, FACE.ground, p.x, (p.y ?? 0) + .06, p.z, 0, 0, 0, 0, 0, 0, .7, .7, .4, 0, air.form.mid, air.form.core, 0, 1, -5, .8, .04, 0, Math.random());
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt; if (age > .5 || !left || a.alive === false) { alive = false; return false; }
        if (age >= next) {
          next += .075; left--;
          _aim.copy(p).sub(from);
          const cam = camera();
          if (cam?.quaternion) right.set(1, 0, 0).applyQuaternion(cam.quaternion);
          const side = _aim.dot(right) < 0 ? -1 : 1;
          F.spawn(FORM.ghost, FACE.axis, p.x, p.y ?? 0, p.z, 0, 0, 0, 0, 1, 0, h * .48, h, .32, .02, c.form.mid, c.form.core, 0, 1, 0, 0, .01, 0, side * (.1 + .9 * Math.random()));
          if (_aim.lengthSq() > .01) { _aim.normalize(); shapes(c, { x: p.x, y: (p.y ?? 0) + .5, z: p.z, gy: p.y ?? 0 }, { size: .5, amount: .4, skin: false }); if (!quiet) sparks(air, p.x, (p.y ?? 0) + .5, p.z, tierCount(3, tier), .5, _aim.multiplyScalar(-1), .5); }
        }
        return true;
      },
      stop() { alive = false; }, get done() { return !alive; },
    });
  }
  /** A strike that met the roll at its first instant: the moment is stopped, and shown. */
  function perfectDodge(a) {
    const p = a?.position; if (!p || !near(p, 40)) return;
    const c = colors('time'), y = (p.y ?? 0) + 1, F = sys.forms;
    F.spawn(FORM.dial, FACE.camera, p.x, y, p.z, 0, 0, 0, 0, 0, 0, 1.15, 1.15, .55, 0, c.form.mid, c.form.core, 0, 1, 0, .25, .04, .5, 0);
    F.spawn(FORM.star, FACE.camera, p.x, y, p.z, 0, 0, 0, -.6, 0, 0, .9, 1.3, .22, .02, c.form.mid, c.form.core, 0, 1, 0, .1, .03, .6, .5);
    ring(c, p.x, (p.y ?? 0) + .07, p.z, 2.4, .4, .03);
  }

  // ---- what an Oath does with its hands ---------------------------------------------------------
  /** The signature of a hero. A creature, a pet and a body with no Oath have none and keep the common effects. */
  const oathOf = (a) => a && a.kind !== 'mob' && a.oath ? signatureOf(a.oath) : null;
  // What each strike leaves as it lands: how far out its middle is (m), whether it breaks the floor there, and shakes.
  const LANDS = { frost: [2.1, 1], earth: [2.05, 1.4], storm: [2.25, .8], light: [2.1, .6], tech: [2.4, .9], cosmic: [2.4, .7], time: [2, 0], water: [2.4, .5], fire: [2.35, .5] };
  let hands = 0;
  /** An Oath's melee strike: the cut of the blade itself, then the Oath's own solid shape at the instant the arm arrives. */
  function oathStrike(sig, opts, anchor) {
    const caster = opts.caster, key = sig.element, c = colors(key), foe = opts.targetActor;
    const n = caster.strikeStep > 0 ? caster.strikeStep : Number.isFinite(opts.combo) ? opts.combo : ++hands, hand = n % 2 ? 1 : -1, end = caster.strikeStep > 0 ? !!caster.strikeLast : n % 3 === 0;
    const clip = caster.lastMove, contact = caster.strikeContact > 0 ? caster.strikeContact : clip === 'cast_release' ? .16 : clip === 'attack_4' ? .34 : .14;
    const DELAY = Math.max(.015, contact - .05), [out, crack] = LANDS[key] ?? [2.1, 0];
    let age = 0, alive = true, grown = null; const arc = bladeArc(ctx, sys, tier, caster, c, contact);
    const land = () => {
      const x = anchor.x, z = anchor.z, floor = combatFloor(ctx.world, x, z, anchor.y), y = Number.isFinite(floor) && Math.abs(floor - anchor.y) < 1.2 ? floor : anchor.y ?? 0;
      let ry = facingOf(caster, opts.dir), size = heightOf(caster) / 1.8;
      // Drawn for a body three steps off: it reaches the skin of a giant and stands as tall as the giant deserves.
      const to = foe?.position && foe.alive !== false ? foe.position : null, gap = to ? Math.hypot(to.x - x, to.z - z) : 0;
      if (gap > .3) { ry = Math.atan2(to.x - x, to.z - z); size *= Math.max(.82, Math.min(1.4, (gap - (foe.body?.radius ?? .45) * .55) / 2.1 * .75 + heightOf(foe) / 1.9 * .25)); }
      grown = signs.strike(key, { x, y, z, yaw: ry, size, hand, end });
      const fx = x + Math.sin(ry) * out * size, fz = z + Math.cos(ry) * out * size, gy = combatFloor(ctx.world, fx, fz, y) ?? y, S = end ? 1.3 : .95, near25 = !caster.body || opts.local || near(anchor, 25);
      if (near25) shapes(c, { x: fx, y: y + 1.05 * size, z: fz, gy }, { size: .7 * S, amount: .6, dir: _aim.set(Math.sin(ry), 0, Math.cos(ry)), residue: false });
      debris(c, c.pal.debris, fx, y + .9 * size, fz, tierCount(end ? 12 : 7, tier), S, _aim.set(Math.sin(ry), .25, Math.cos(ry)));
      if (crack) { const g = groundNormal(ctx.world, { x: fx, y: gy, z: fz }); ring(c, fx, gy + .06, fz, .95 * crack * S * size, .3, .05, g, 0); if (opts.local || end) decal(c, fx, gy, fz, .62 * crack * S * size, 4, g); smoke(c, fx, gy + .1, fz, 4 * S, S); }
      if (opts.local) sys.light(c.light, fx, y + 1.3, fz, (end ? 7 : 4.5) * (.5 + .5 * flashOf()), 5, .16);
    };
    return add({
      update(dt) {
        if (!alive) return false;
        age += dt;
        if (caster.alive === false || caster.disposed) { this.stop(); return false; }
        arc?.update(dt, clock);
        if (!grown) { if (age >= DELAY) land(); return true; }
        if (!grown.live && !arc?.live) alive = false;
        return alive;
      },
      stop() { if (!alive) return; alive = false; grown?.stop(); arc?.stop(); },
      get done() { return !alive; },
    });
  }

  /** A creature drawing its element in before a heavy blow: matter runs to it from the ground, faster and faster, until it falls. */
  function brew(key, a, wind, boss) {
    if (!a?.position) return null;
    const c = colors(key), kind = c.pal.debris, take = new Emission(), drawn = new Emission(), form = formRecipe(c.key)[0], tall = heightOf(a), R = Math.min(6, 1.4 + tall * .9); let age = 0, alive = true, beat = 0;
    return add({
      update(dt) {
        age += dt; if (!alive || age >= wind || a.alive === false || a.disposed) { alive = false; return false; }
        const p = a.position, k = age / wind, n = take.take((boss ? 90 : 34) * tier.particles * (.35 + k), dt);
        for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, r = R * rand(.55, 1.05), life = rand(.32, .5) * (1.2 - .5 * k), x = Math.sin(w) * r, z = Math.cos(w) * r, y0 = rand(.05, .5), to = tall * rand(.4, .75);
          sys.glow.store.spawn(p.x + x, p.y + y0, p.z + z, -x / life * .9, (to - y0) / life, -z / life * .9, { color: i % 3 ? c.glow : c.hot, life, size: rand(.06, .13) * (boss ? 1.5 : 1), sizeEnd: .03, shape: DEBRIS_SHAPE[kind] ?? 0, gravity: 0, drag: 0 }); }
        // The element's own shapes run in with the motes: from across a field, and on snow, they are what is seen.
        for (let i = drawn.take((boss ? 20 : 11) * (.4 + .6 * tier.particles) * (calm() ? .5 : 1) * (.5 + k), dt); i-- > 0;) {
          const w = Math.random() * 6.283, sx = Math.sin(w), sz = Math.cos(w), life = rand(.34, .46), to = tall * rand(.35, .7), s = (boss ? 1.5 : 1) * rand(.8, 1.2), axis = form.face === FACE.axis, up = (to - .2) / life;
          sys.forms.spawn(form.kind, form.face, p.x + sx * R, p.y + .2, p.z + sz * R, -sx * R / life * .85, up, -sz * R / life * .85, axis ? -sx * R : rand(0, 6.28), axis ? to : 0, axis ? -sz * R : 0, Math.min(.5, form.w * 1.5) * s, Math.min(.8, form.h) * s, life, 0, form.tint === 'stone' ? c.form.stone : c.form.mid, c.form.core, 0, 0, form.spin, -.3, .08, 0, Math.random());
        }
        if (boss && k > beat / 3 && beat < 3) { beat++; ring(c, p.x, p.y + .08, p.z, R * (.6 + beat * .2), .3, .05, groundNormal(ctx.world, p), 0); sys.light(c.light, p.x, p.y + tall * .6, p.z, 4 + beat * 2.5, 6 + tall, .3); }
        return true;
      },
      stop() { alive = false; }, get done() { return !alive; },
    });
  }

  /**
   * A creature's blow landing on the ground it marked: the element's own pieces torn up over the whole shape, a front
   * of pressure, dust, light. `w` is the warning that has just run out (combat/strike-warning.js), in world metres.
   */
  function eruption(key, w = {}) {
    const c = colors(key), reach = Math.max(.8, w.reach ?? 3), y = w.y ?? 0, at = { x: w.x, y, z: w.z }; if (!Number.isFinite(at.x + at.z) || !near(at, 90)) return null;
    const kind = w.line ? 'line' : 'circle', half = w.area || w.line ? Math.PI : w.halfAngle ?? Math.PI, sx = Math.sin(w.heading ?? 0), cx = Math.cos(w.heading ?? 0), big = Math.min(2.2, .7 + reach * .16);
    const h = signs.erupt(key, at, w.line || half < Math.PI ? w.heading : 0, { kind, reach, half, width: w.width, inner: w.inner });
    // Where its weight falls: the middle of a circle, or three places down a lane or across a cone.
    const spots = kind === 'line' || half < 2 ? [.3, .6, .9].map((f) => [w.x + sx * reach * f, w.z + cx * reach * f, .6 + f * .4]) : w.inner > 0 ? [0, 1, 2, 3].map((i) => [w.x + Math.sin(i * 1.57) * (reach + w.inner) / 2, w.z + Math.cos(i * 1.57) * (reach + w.inner) / 2, .8]) : [[w.x, w.z, 1]];
    for (const [x, z, k] of spots) {
      const gy = combatFloor(ctx.world, x, z, y) ?? y, S = big * k, n = groundNormal(ctx.world, { x, y: gy, z });
      shapes(c, { x, y: gy + 1, z, gy }, { size: 1.05 * S, amount: 1.1, residue: true });
      debris(c, 'rock', x, gy + .2, z, tierCount(12, tier), S); debris(c, c.pal.debris, x, gy + .5, z, tierCount(14, tier), S);
      smoke(c, x, gy + .03, z, 5, Math.min(1.15, S * .7), { spread: Math.min(1.6, reach * .3), rank: 2 }); decal(c, x, gy, z, Math.min(3.2, .9 * S), 8, n);
    }
    const g = groundNormal(ctx.world, at);
    if (kind !== 'line' && half > 2) { ring(c, w.x, y + .08, w.z, reach, .34, .07, g, 0); ring(c, w.x, y + .1, w.z, reach * .62, .24, .05, g, 0); }
    const [lx, lz] = spots[spots.length >> 1]; sys.light(c.light, lx, y + 1.8, lz, 11 * (.5 + .5 * flashOf()), Math.min(16, 5 + reach), .3);
    return h;
  }

  // ---- melee weapon trails -------------------------------------------------------------------
  let swingSerial = 0;
  function melee(key, opts = {}) {
    const caster = opts.caster;
    const anchor = caster?.position ?? opts.pos;
    if (!anchor) return null;
    const sig = oathOf(caster);
    if (sig) return oathStrike(sig, opts, anchor);
    const c = colors(key);
    const trace = traces.start({shape: 'melee'}, opts, c);
    const owner = {}, ribbon = sys.weaponRibbons.claim(owner);
    ribbon.setColors(c.core, c.mid, slashEdge(c), c.style);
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
    let clawed = caster?.kind !== 'mob';
    let age = 0, alive = true, procedural = !!opts.strike || !caster?.body?.sockets, pathLen = 0, sparked = false, shed = 0, swept = 0;
    const tang = new Vector3();
    const emberShape = DEBRIS_SHAPE[c.pal.debris] ?? 0, emberMotion = DEBRIS_MOTION[c.pal.debris] ?? DEBRIS_MOTION.mote;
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
        // A beast's claws leave the gashes a beast's claws leave, in its own colour and to its own size.
        if (!clawed && age >= DELAY + .03) { clawed = true; const size = Math.max(.7, Math.min(2.6, opts.strike?.reach > .4 ? opts.strike.reach / 2.7 : height / 1.8)); signs.strike('beast', { x: anchor.x, y: anchor.y, z: anchor.z, yaw: ry, size, hand: swing % 2 ? 1 : -1, paint: c.key }); }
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
          // Velocity-stretched tangential sparks & fine elemental embers cast off the active cutting edge.
          if (tier.particles > 0.5 && !calm() && (!caster?.body || opts.local || near(anchor, 25))) {
            while (swept < 3 && age > DELAY + ACTIVE * (.24 + swept * .26)) {
              swept++;
              const l = buf.last(); if (l < 0) break;
              const j = l * 3, bx = buf.b[j], by = buf.b[j + 1], bz = buf.b[j + 2];
              const ax = buf.a[j], ay = buf.a[j + 1], az = buf.a[j + 2];
              if (buf.count >= 2) {
                const p = buf.idx(buf.count - 2) * 3;
                tang.set(bx - buf.b[p], by - buf.b[p + 1], bz - buf.b[p + 2]);
              } else {
                tang.set(bx - anchor.x, 0, bz - anchor.z);
              }
              if (tang.lengthSq() > 1e-6) tang.normalize(); else tang.set(0, 0.25, 1).normalize();
              sparks(c, bx, by, bz, tierCount(3, tier), 0.52, tang, 0.35, !!c.pal.jitter);
              const embers = tierCount(3, tier);
              for (let e = 0; e < embers; e++) {
                const f = rand(0.35, 1.0);
                const ex = ax + (bx - ax) * f, ey = ay + (by - ay) * f, ez = az + (bz - az) * f;
                const spd = rand(1.4, 3.6);
                sys.glow.store.spawn(ex, ey, ez, tang.x * spd + rand(-0.4, 0.4), tang.y * spd + rand(0.35, 1.15), tang.z * spd + rand(-0.4, 0.4), {
                  color: e === 0 ? c.hot : c.glow, life: rand(0.24, 0.52),
                  size: rand(0.032, 0.068), sizeEnd: 0.01,
                  gravity: emberMotion.gravity * 0.4, drag: Math.max(1.8, emberMotion.drag), shape: emberShape, flicker: emberMotion.flicker,
                });
              }
            }
          }
          // Three times across the arc the blade throws off a little of its element.
          if (!caster?.body || opts.local || near(anchor, 25)) while (shed < 3 && age > DELAY + ACTIVE * (.3 + shed * .25)) {
            shed++; const l = buf.last(); if (l < 0) break;
            const bx = buf.b[l * 3], by = buf.b[l * 3 + 1], bz = buf.b[l * 3 + 2]; _aim.set(bx - anchor.x, 0, bz - anchor.z).normalize();
            shapes(c, { x: bx, y: by, z: bz, gy: anchor.y ?? 0 }, { size: .42, amount: .34, dir: _aim, residue: false });
          }
        }
        const n = buildRibbon(buf, age, ribbon.rows, { life: LIFE, maxSub: tier.trailSub, maxPoints: ribbon.maxPoints, refSpeed: 9, minWidth: 0.12, crescent: 1, over: opts.strike ? 1 : CUT.over }); // a beast's reach is the one its warning drew
        ribbon.upload(n, age > DELAY + ACTIVE ? 1 - (age - DELAY - ACTIVE) / LIFE : 1, clock);
        return true;
      },
      stop() { trace?.stop(); if (!alive) return; alive = false; sys.weaponRibbons.release(ribbon, owner); },
      get done() { return !alive; },
    });
  }

  // ---- projectiles (basic bolts, creature spit) ------------------------------------------------
  /** One beat of a bolt's head: its first shape, travelling with it, plus a smaller one dropped behind. */
  function comb(c, p, yaw, speed, size) {
    const r = formRecipe(c.key)[0], dx = Math.sin(yaw), dz = Math.cos(yaw), F = sys.forms, solo = r.n === 1, axis = r.face === FACE.axis, mid = r.tint === 'stone' ? c.form.stone : c.form.mid;
    const w = (axis ? r.w * .85 : solo ? .34 : Math.min(.4, r.w * 1.4)) * size, h = (axis ? Math.min(1, r.h) * .8 : solo ? .34 : Math.min(.4, r.h * 1.4)) * size, roll = r.kind === FORM.dial ? 0 : Math.random() * 6.28, jx = axis ? rand(-.22, .22) : 0, jy = axis ? rand(-.16, .3) : 0;
    F.spawn(r.kind, r.face, p.x, p.y, p.z, dx * speed, 0, dz * speed, axis ? -dx + dz * jx : roll, jy, axis ? -dz - dx * jx : 0, w, h, .11, 0, mid, c.form.core, 0, 0, r.spin, 0, .012, 0, Math.random());
    if (tier.particles > .5) F.spawn(r.kind, r.face, p.x, p.y, p.z, rand(-.8, .8), rand(-.2, .9), rand(-.8, .8), axis ? -dx + dz * jx * 2 : roll + 1, jy * 2, axis ? -dz - dx * jx * 2 : 0, w * .6, h * .6, .26, .02, mid, c.form.core, r.g * .4, 3, r.spin, 0, .03, 0, Math.random());
  }
  let serialShot = 0;
  function projectile(key, opts = {}) {
    const caster = opts.caster;
    const from = new Vector3();
    if (caster?.position) handPoint(caster, 'R', from); else if (opts.pos) from.set(opts.pos.x, (opts.pos.y ?? 0) + 1.15, opts.pos.z); else return null;
    const to = new Vector3(opts.target?.x ?? from.x, (opts.target?.y ?? from.y - 1.15) + 1.1, opts.target?.z ?? from.z);
    const sig = oathOf(caster), c = colors(sig?.element ?? key);
    const mob = caster?.kind === 'mob';
    const lock = opts.targetActor;
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    const speed = opts.speed > 0 ? opts.speed : mob ? 22 : 34;
    const size = (opts.speed > 0 ? 1.35 : 1) * (opts.local ? 1.38 : 1);
    const turn = mob ? BOLT_TURN.mob : BOLT_TURN.player;
    const contact = (mob ? .35 : .6) + (lock?.body?.radius ?? .5) + BOLT_GRACE;
    let yaw = Math.atan2(to.x - from.x, to.z - from.z);
    let left = dist + (lock ? mob ? 4 : 6 : 0);
    const owner = {}, ribbon = sys.projRibbons.claim(owner), paint = sig ? signs.paintOf(sig.element) : null;
    // An Oath's trail is in its own deep colours: the common ones go white over snow.
    if (paint) ribbon.setColors(paint.core, paint.mid, paint.dark, c.style); else if (PALE.value > .5) ribbon.setColors(c.mid, c.rim, c.smoke, c.style); else ribbon.setColors(c.core, c.mid, c.rim, c.style);
    const headOwner = {}, head = sys.flashes.claim(headOwner);
    head.u.uCore.value.set(...c.core); head.u.uRim.value.set(...c.mid); head.u.uRays.value = 4; head.u.uRayAmt.value = 0.25; head.u.uCoreSize.value = 10;
    const buf = new TrailBuffer(40), p = new Vector3(), wake = new Emission(), shed = new Emission(), ribbonLife = (opts.local ? .25 : .16) + (sig ? .06 : 0);
    let age = 0, alive = true, arrived = false, arrivedAt = 0, comet = .045;
    p.copy(from);
    // Including the launch point keeps even a one-frame, point-blank bolt visible.
    buf.push(0, p.x, p.y, p.z, p.x, p.y, p.z);
    head.mesh.position.copy(p);
    head.mesh.scale.setScalar(.64 * size);
    head.u.uIntensity.value = 1;
    billboard(head.mesh);
    // The bolt is a thing of its school, a shard or a tongue of flame, inside a smaller glow.
    // A hero's is the thing their Oath throws, on the path their Oath throws it; a creature's is as big as the creature.
    const bulk = mob ? caster.creature?.role === 'boss' || caster.creature?.tier === 'boss' || heightOf(caster) > 3.2 ? 2.1 : heightOf(caster) > 1.9 ? 1.5 : 1.25 : 1;
    const shot = sig ? signs.shot(sig.element, opts.local ? 1.5 : 1.3) : mob ? signs.shot(c.key, bulk, { mob: true }) : null, path = sig?.shot.flight ?? null, bend = {}, seed = serialShot++, drawn = from.clone();
    const body = shot ? shot.holder : bodies.take(c.key), aim = new Vector3(), was = from.clone(), wide = sig ? 2.3 : mob ? 1.2 + bulk * .7 : 1;
    if (!shot) { body.scale.setScalar(.72 * size); body.quaternion.setFromUnitVectors(UP, aim.subVectors(to, from).normalize()); root.add(body); }
    body.position.copy(p); if (shot) body.rotation.set(0, yaw, 0, 'YXZ');
    const gone = () => { if (shot) shot.stop(); else body.removeFromParent(); };
    /** Put the picture where this Oath's path has it. The honest point `p` still decides what is hit. */
    const pose = (u) => {
      const b = flightAt(path, u, Math.max(1, dist), age, seed, bend), sx = Math.sin(yaw), cx = Math.cos(yaw), floor = combatFloor(ctx.world, p.x, p.z, p.y);
      const y = b.ground > 0 && Number.isFinite(floor) ? p.y + (floor + b.up - p.y) * b.ground : p.y + b.up * (1 - b.ground);
      drawn.set(p.x + cx * b.side - sx * b.back, y, p.z - sx * b.side - cx * b.back);
      if (Number.isFinite(floor)) drawn.y = Math.max(floor + .3, drawn.y);
      shot.uniforms.uSpread.value = b.spread;
      if (aim.subVectors(drawn, was).lengthSq() > 1e-5) { const flat = Math.hypot(aim.x, aim.z), back = aim.x * sx + aim.z * cx < 0; if (path !== 'fork' && path !== 'tick' && !back) body.rotation.set(-Math.atan2(aim.y, Math.max(1e-3, flat)), Math.atan2(aim.x, aim.z), b.roll, 'YXZ'); else body.rotation.set(0, yaw, b.roll, 'YXZ'); if (b.tumble) body.rotation.x = path === 'tick' ? b.tumble : body.rotation.x * .2 + b.tumble; }
      was.copy(drawn); body.position.copy(drawn);
    };
    owner.evicted = headOwner.evicted = () => {
      gone();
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
            if (path) pose(u);
            const q = path ? drawn : p;
            buf.push(age - remaining, q.x, q.y, q.z, q.x, q.y, q.z, .002);
            arrived = touches || left <= 1e-6;
          }
          const q = path ? drawn : p;
          head.mesh.position.copy(q); billboard(head.mesh);
          head.mesh.scale.setScalar(size * (0.5 + 0.04 * Math.sin(age * 60)) * (mob ? bulk : 1));
          head.u.uIntensity.value = path ? .2 : .32;
          if (!path) {
            if (aim.subVectors(p, was).lengthSq() > 1e-6) { if (shot) body.rotation.set(-Math.atan2(aim.y, Math.hypot(aim.x, aim.z)), Math.atan2(aim.x, aim.z), age * 7, 'YXZ'); else body.quaternion.setFromUnitVectors(UP, aim.normalize()); }
            was.copy(p); body.position.copy(p);
          }
          const n = wake.take(70 * tier.particles, dt);
          for (let i = 0; i < n; i++) sys.glow.store.spawn(q.x + rand(-0.05, 0.05) * wide, q.y + rand(-0.05, 0.05) * wide, q.z + rand(-0.05, 0.05) * wide, rand(-0.4, 0.4), rand(-0.2, 0.6), rand(-0.4, 0.4),
            { color: c.glow, life: rand(0.2, 0.4), size: rand(0.05, 0.1), sizeEnd: 0.01, shape: DEBRIS_SHAPE[kind] ?? 0, gravity: DEBRIS_MOTION[kind]?.gravity ?? 0, drag: 2 });
          // What a thrown thing sheds on its way: bits of itself, solid enough to be seen by day.
          if (path) for (let k = shed.take(26 * tier.particles, dt); k > 0; k--) sys.soft.store.spawn(q.x + rand(-.18, .18), q.y + rand(-.18, .18), q.z + rand(-.18, .18), rand(-.7, .7) + Math.sin(yaw) * speed * .12, rand(-.2, 1), rand(-.7, .7) + Math.cos(yaw) * speed * .12,
            { color: k % 3 ? paint.mid : paint.dark, life: rand(.28, .55), size: rand(.05, .11), sizeEnd: .02, shape: DEBRIS_SHAPE[kind] ?? 0, gravity: DEBRIS_MOTION[kind]?.gravity ?? 0, drag: 1.5, alpha: 1 });
          // The head wears its element: the shape is re-thrown forward with the bolt, and streams back off it.
          for (comet += dt; comet >= .045; comet -= .045) if (!arrived && !path) comb(c, p, yaw, speed, size);
          if (arrived) {
            arrivedAt = age;
            const floor = combatFloor(ctx.world, p.x, p.z, p.y);
            this.landed = new Vector3(p.x, Number.isFinite(floor) ? floor : opts.target?.y ?? 0, p.z);
            gone();
            sys.flashes.release(head, headOwner);
            if (path) signs.burst(sig.element, q, yaw, opts.local ? 1.15 : 1);
            // A shot that ends on nobody still ends as what it is.
            if (path && !(tracking && Math.hypot(to.x - p.x, to.z - p.z) <= contact)) shapes(c, { x: p.x, y: p.y, z: p.z, gy: this.landed.y }, { size: .7, amount: .7, residue: false });
          }
        }
        const n = buildRibbon(buf, age, ribbon.rows, { life: ribbonLife, maxSub: 3, maxPoints: ribbon.maxPoints, refSpeed: 1, minWidth: 1, taper: 0 });
        billboardRows(ribbon.rows, n, sys.eye, (WAKE[c.key] ?? .09) * size * wide);
        ribbon.upload(n, 1, clock);
        if (arrived && age > arrivedAt + ribbonLife) { this.stop(); return false; }
        return true;
      },
      stop() { if (!alive) return; alive = false; gone(); sys.projRibbons.release(ribbon, owner); if (!arrived) sys.flashes.release(head, headOwner); },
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
    const ult = !!opts.ultimate, ninja = caster.cls === 'ninja', mine = opts.local !== false;
    if (!mine && !near(caster.position, 75)) return null;
    // Yours in full. A teammate's is a step quieter, and quieter again the more of them cast at once.
    const share = mine ? 1 : Math.max(.3, .75 - .12 * others), rank = mine ? 2 : 0;
    const trace = traces.start(ab, { ...opts, castTime }, c);
    const shape = ab?.shape ?? 'line';
    const charge = castTime > 0;
    const dir = new Vector3(opts.dir?.x ?? 0, 0, opts.dir?.z ?? 0);
    if (dir.lengthSq() < 1e-6 && opts.target) dir.set(opts.target.x - caster.position.x, 0, opts.target.z - caster.position.z);
    if (dir.lengthSq() < 1e-6) dir.set(Math.sin(facingOf(caster)), 0, Math.cos(facingOf(caster)));
    dir.normalize();
    const origin = opts.pos ?? caster.position;
    const line = shape === 'line' && ab.range > 0;
    const facts = moveFacts(ab, { ultimate: ult, distance: opts.target ? Math.hypot(opts.target.x - origin.x, opts.target.z - origin.z) : 0 });
    let marker = !charge ? null : line
      ? lineWindup(root, opts.quiet ? null : ctx.world, origin, dir, ab.range, facts.radius, ab.accent)
      : shape === 'zone' && opts.target
        ? zoneWindup(root, ctx.world, opts.target, facts.radius, ab.accent)
        : null;
    let preview;
    if (marker) {
      let time = 0, ended = false;
      const start = line ? new Vector3().copy(origin) : null;
      // The footprint stays until the last blow has fallen on it: a zone lands up to a second after the release, and one
      // that strikes again fills its rim again for each beat.
      const beats = facts.beats, travel = line ? facts.sweep : beats.at(-1);
      // Keep the preview independent of pooled hand glows. A busy brawl
      // can recycle a spark, but must never erase a cast's footprint.
      preview = add({
        releaseBindings() { if (!ended) marker.releaseBindings(); },
        update(dt) {
          if (ended) return false;
          const charging = time < castTime;
          time += dt;
          if (time >= castTime + travel) { this.stop(); return false; }
          if (line && charging && opts.local && start.distanceToSquared(caster.position) > .01 && time >= castTime) {
            // Re-sample the ground only once, when a moving player releases.
            marker.dispose();
            marker = lineWindup(root, ctx.world, caster.position, dir, ab.range, facts.radius, ab.accent);
          }
          const t = time - castTime; let fill = clamp01(time / castTime);
          if (!line && t > beats[0]) { let i = 1; while (i < beats.length && beats[i] <= t) i++; if (i < beats.length) fill = clamp01((t - beats[i - 1]) / (beats[i] - beats[i - 1])); }
          marker.update(fill, t < 0 ? -1 : t / Math.max(.05, travel));
          return true;
        },
        stop() { if (!ended) marker.dispose(); ended = true; },
      });
    }
    // Light alone vanishes on snow and at noon: every landing also breaks the ground and marks it dark.
    const ground = (x, y, z, yaw, area, mark, normal) => { signs.erupt(c.key, { x, y, z }, yaw, area); decal(c, x, y, z, Math.min(3.2, mark), 5, normal); };
    // One front for every blow the simulation lands (fx-facts.js), an ultimate's three later ticks included. It reads
    // even while a staged shot is still compiling.
    let pulses;
    if (shape === 'zone' && opts.target) {
      const own = !ab.family; // Mechanics and Foundry strike their own ground (matrix-additions.js): here only the reach and the air
      const target = new Vector3().copy(opts.target), radius = facts.radius, normal = groundNormal(ctx.world, target);
      let time = -castTime, next = 0;
      pulses = add({
        update(dt) {
          time += dt;
          if (time + 1e-6 < (facts.beats[next] ?? Infinity)) return next < facts.beats.length;
          // The front stops on the circle the blow reaches (ringMaterial's own front ends at .93 of its square).
          ring(c, target.x, target.y + .085, target.z, radius / .93, .42, .04, normal);
          if (own) flash(c, target.x, target.y + .45, target.z, { life:.15, s0:.65, s1:1.4, rays:c.pal.sigil[0], rayAmt:.65 });
          if (own) debris(c, c.pal.debris, target.x, target.y + .3, target.z, tierCount(10 * share, tier), .8);
          if (own && !ult) ground(target.x, target.y, target.z, 0, { kind: 'circle', reach: Math.max(.9, radius - .8), half: Math.PI }, radius * .8, normal);
          smoke(c, target.x, target.y + .03, target.z, (5 + radius) * share, Math.min(1.9, .62 + radius * .2) * (next ? .75 : 1), { spread: radius * .5, rank, alpha: .55 + .45 * share });
          return ++next < facts.beats.length;
        },
        stop() { next = 99; },
      });
    }
    // Down a lane the same, as the front passes: the blow reaches each place when it is struck there.
    if (line && !ult && !ab.family && charge) {
      let time = -castTime, torn = false, at = 0; const places = [.3, .62, .92], yaw = Math.atan2(dir.x, dir.z), from = new Vector3(), far = Math.min(24, facts.length);
      pulses = add({
        update(dt) {
          if (time < 0) from.copy(caster.position);
          time += dt;
          if (time < 0) return true;
          if (!torn && time >= Math.max(0, (facts.sweep - .22) / 2)) { torn = true; signs.erupt(c.key, from, yaw, { kind: 'line', reach: far, half: Math.PI, width: facts.radius * 2 }); }
          while (at < 3 && time >= facts.sweep * places[at]) {
            const k = places[at++], x = from.x + dir.x * far * k, z = from.z + dir.z * far * k, y = combatFloor(ctx.world, x, z, from.y) ?? from.y;
            decal(c, x, y, z, Math.min(3.2, facts.radius * 1.3), 5, groundNormal(ctx.world, { x, y, z })); smoke(c, x, y + .03, z, 4 * share, Math.min(1.5, .6 + facts.radius * .3), { spread: facts.radius * .6, dir, rank, alpha: .55 + .45 * share });
          }
          return at < 3 || !torn;
        },
        stop() { at = 3; torn = true; },
      });
    }
    // Round the caster: as far as it strikes, when it strikes.
    if (facts.kind === 'nova' && ab.damage !== 0) {
      let time = -castTime;
      pulses = add({
        update(dt) {
          time += dt; if (time < facts.beats[0]) return true;
          const p = caster.position, n = groundNormal(ctx.world, p);
          ring(c, p.x, p.y + .08, p.z, facts.radius / .93, .4, .05, n);
          if (!ult) ground(p.x, p.y, p.z, 0, { kind: 'circle', reach: facts.radius - .8, half: Math.PI, inner: 1.2 }, facts.radius * .7, n);
          smoke(c, p.x, p.y + .03, p.z, 7 * share, 1.1, { spread: facts.radius * .55, rank, alpha: .6 }); return false;
        },
        stop() { time = Infinity; },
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
    let age = 0, alive = true, released = !charge, cancelled = false, after = 0, gather = 0, beats = 1;
    if (!mine) others++; let counted = !mine; const leave = () => { if (counted) { counted = false; others--; } };
    const releaseGlows = () => { for (const g of glows.splice(0)) sys.flashes.release(g, owner); };
    owner.evicted = () => {
      if (sigil) sys.sigils.release(sigil, owner);
      releaseGlows(); leave();
      alive = false;
    };
    const releaseBurst = () => {
      const n = focusPoints(caster, ninja, _h, _h2);
      const hp = shape === 'zone' || shape === 'self' || shape === 'summon' ? _h.clone().setY(_h.y + 0.15) : _h;
      flash(c, hp.x, hp.y, hp.z, { life: ult ? 0.16 : 0.1, s0: ult ? 1.2 : 0.55, s1: ult ? 2.2 : 1.15, rays: c.pal.sigil[0], rayAmt: 0.9 });
      shapes(c, { x: hp.x, y: hp.y, z: hp.z, gy: caster.position.y }, { size: ult ? .95 : .6, amount: .8 * share, dir: shape === 'zone' || shape === 'self' || shape === 'summon' ? null : dir, residue: false });
      if (n === 2) flash(c, _h2.x, _h2.y, _h2.z, { life: 0.09, s0: 0.4, s1: 0.8, rays: 4, rayAmt: 0.6 });
      const aim = shape === 'zone' ? dir.clone().multiplyScalar(0.6).add(UP).normalize() : shape === 'self' || shape === 'summon' ? UP : dir;
      sparks(c, hp.x, hp.y, hp.z, tierCount((ult ? 18 : 8) * share, tier), ult ? 1.1 : 0.7, aim, 0.55, !!c.pal.jitter);
      if (mine) sys.light(c.light, hp.x, hp.y + 0.2, hp.z, ult ? 8 : 4, ult ? 7 : 4, ult ? 0.2 : 0.12);
      if (shape === 'summon' || shape === 'self' && facts.kind !== 'nova' || ult && facts.kind !== 'nova') ring(c, caster.position.x, caster.position.y + 0.07, caster.position.z, 2.2, 0.42, 0.05);
      if (shape === 'self' || shape === 'summon') smoke(c, caster.position.x, caster.position.y + .05, caster.position.z, 4 * share, .9, { spread: .8, rank });
      if (ult && mine && tier.distortion) distortion(hp.x, hp.y, hp.z, 4.5, 0.4, 0, 0.8);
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
          sigil.u.uOpacity.value = (ult ? .75 : .5) * k * fadeOut;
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
            g.u.uIntensity.value = (0.25 + 0.45 * prog) * (.4 + .6 * flashOf());
          });
          // The element gathers: small shapes at the hand, and its ground layer waking under the caster.
          for (gather += dt; gather >= .11; gather -= .11) {
            shapes(c, { x: _h.x, y: _h.y, z: _h.z, gy: p.y }, { size: .2 + .24 * prog, amount: .34, residue: false });
            if (beats % 3 === 1) smoke(c, p.x, p.y + .02, p.z, 2.2 * share, .5 + .35 * prog, { spread: .7, rank, alpha: .55 });
            if (++beats % 3 === 0) shapes(c, { x: p.x, y: p.y + .5, z: p.z, gy: p.y }, { size: .55 + .5 * prog, amount: .7, skin: false, hold: .6 });
          }
          // motes converge on the focus, faster as the charge peaks
          const m = motes.take((26 + 60 * prog) * tier.particles * (ult ? 1.6 : 1), dt);
          for (let i = 0; i < m; i++) {
            const a = Math.random() * Math.PI * 2, b = rand(-1, 1), r = rand(0.45, 0.85);
            const sx = Math.cos(a) * Math.sqrt(1 - b * b) * r, sy = b * r, sz = Math.sin(a) * Math.sqrt(1 - b * b) * r;
            const life = rand(0.22, 0.34);
            sys.glow.store.spawn(_h.x + sx, _h.y + sy, _h.z + sz, -sx / life, -sy / life, -sz / life, { color: Math.random() < 0.3 ? c.hot : c.glow, life, size: rand(0.04, 0.08), sizeEnd: 0.02, shape: DEBRIS_SHAPE[c.pal.debris] ?? 0, drag: 0 });
          }
        }
        return true;
      },
      stop() { if (!alive) return; alive = false; leave(); if (sigil) sys.sigils.release(sigil, owner); releaseGlows(); },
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
    const emit = new Emission(), arcs = new Emission(), mark = createStatusMark(sys.forms, kind, c, (tier.name === 'low' ? 2 : 1) * (calm() ? 1.6 : 1));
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
        if (life - age > .3 && near(p, 45)) mark.update(dt, p, h, r);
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
        if (Math.random() < .4) volumes.burst(c.key, c.glow, p.x, p.y + h * rand(.1, .6), p.z, { count: 1, scale: .5 + r * .3, spread: r * .8, rank: 0, alpha: .6 });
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
    clock += dt; bodies.update(clock); traces.update(dt); signs.update(dt, camera());
    for (const e of [...effects]) { try { if (!e.update(dt)) effects.delete(e); } catch (err) { console.warn('[fx] effect', err); e.stop?.(); effects.delete(e); } }
    sys.update(dt, camera(), pixelHeight(), calm() ? .4 : 1, flashOf()); PALE.value = paleness();
    volumes.update(dt, camera(), volumes.alive ? breathe() : undefined);
  }
  function stopAll() { traces.clear(); signs.clear(); for (const e of [...effects]) e.stop(); effects.clear(); sys.clear(); volumes.clear(); others = 0; pending = lastBlow = null; packAt = popAt = -1; }

  return {
    tier, root, systems: sys, volumes,
    impact, melee, projectile, eruption, brew, signatures: signs, cast, status, killFlourish, death, heal, dodge, perfectDodge, update, stopAll,
    get distorting() { return sys.distorting; },
    get activeCount() { return effects.size; },
    get stats() {
      return {
        tier: tier.name, effects: effects.size, glow: sys.glow.store.alive, soft: sys.soft.store.alive, sparks: sys.streaks.store.alive, volumes: volumes.alive, forms: sys.forms.alive,
        flashes: sys.flashes.inUse, rings: sys.rings.inUse, decals: sys.decals.inUse, sigils: sys.sigils.inUse, shells: sys.shells?.inUse ?? 0,
        distortion: sys.distorts?.inUse ?? 0, trails: sys.weaponRibbons.inUse, ribbons: sys.projRibbons.inUse, lights: sys.lightsInUse,
      };
    },
    dispose() { stopAll(); for (const off of offs.splice(0)) off(); sys.dispose(); volumes.dispose(); traces.dispose(); bodies.dispose(); signs.dispose(); root.removeFromParent(); },
  };
}
