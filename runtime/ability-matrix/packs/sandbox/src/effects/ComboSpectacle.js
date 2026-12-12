import { Color, Group, Vector3 } from 'three';
import { ParticleShape } from '../particles/ParticleSystem.js';
import { DecalType } from './GroundDecals.js';
import { BurstMode } from './BurstSphere.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';
import { ACCENT, footprintOf, lookOf, meetingOf, planSpectacle, scaleOf } from '../combat/ucsm/comboPlan.js';
import { makeLayer } from './ComboLayers.js';

/**
 * What a combination of abilities and elements looks like.
 *
 * The combat manager decides *what* a reaction does; this decides how you see
 * it. It listens to the same cues the feed does:
 *
 *   region    an element landed on the floor. If another element landed
 *             nearby a moment ago, the two mingle: wind and earth become a dust
 *             tornado, water and frost an ice bloom. Pairs the spec leaves as
 *             independent effects are drawn smaller and shorter.
 *   reaction  a committed reaction (Firestorm, Wildfire, Storm Conduction …)
 *             takes the same scene and *upgrades* it: a fire reaction lands on
 *             the dust tornado and the tornado catches fire.
 *   refused   an incompatible pair (lightning into earth): a dull discharge,
 *             nothing combines.
 *
 * One `Scene` per place. Elements that meet there are added to it, and the
 * scene's layers (vortex, plume, bloom, arcs, nova — see comboPlan.js) read the
 * element set each frame, so a layer can change what it is wearing mid-life.
 * Presentation only: nothing here deals damage or touches combat state.
 */

const WINDOW = 5.0; // s a landing stays a candidate to mingle with the next
const MAX_SCENES = 4;
const MAX_FIELDS = 24;

const _c = new Color();
const _v = new Vector3();
const _d = new Vector3();
const _tint = new Color();
const UP = new Vector3(0, 1, 0);

/** The shared particle pools. Palette comes per particle (`tint`), shape and motion per system. */
const POOLS = {
  smoke: { shape: ParticleShape.SMOKE, additive: false, curl: true, capacity: 1600, u: { uGravity: [0, 0.55, 0], uDrag: 0.7, uTurbulence: 0.9, uTurbFrequency: 0.33, uEndSize: 1.8, uSizeIn: 0.25, uFadeIn: 0.2, uFadeOut: 0.55, uOpacity: 0.85, uGlow: 1, uSoftFade: 1.2, grad: [[1, 1, 1], [0.92, 0.92, 0.92], [0.72, 0.72, 0.72], [0.5, 0.5, 0.5]] } },
  mist: { shape: ParticleShape.SMOKE, additive: false, curl: true, capacity: 1600, u: { uGravity: [0, 0.7, 0], uDrag: 0.8, uTurbulence: 1.0, uTurbFrequency: 0.3, uEndSize: 2.0, uSizeIn: 0.3, uFadeIn: 0.25, uFadeOut: 0.55, uOpacity: 0.34, uGlow: 1.0, uSoftFade: 0.9, grad: [[1, 1, 1], [0.95, 0.95, 0.95], [0.8, 0.8, 0.8], [0.6, 0.6, 0.6]] } },
  dust: { shape: ParticleShape.SMOKE, additive: false, curl: true, swirl: true, capacity: 900, u: { uGravity: [0, 0.25, 0], uDrag: 1.4, uTurbulence: 0.7, uSwirl: 1.7, uSwirlExpand: 0.55, uEndSize: 1.5, uSizeIn: 0.2, uFadeIn: 0.2, uFadeOut: 0.6, uOpacity: 0.8, uGlow: 1, uSoftFade: 0.9, grad: [[1, 1, 1], [0.9, 0.9, 0.9], [0.7, 0.7, 0.7], [0.5, 0.5, 0.5]] } },
  flame: { shape: ParticleShape.SMOKE, additive: true, curl: true, capacity: 2600, u: { uGravity: [0, 5.5, 0], uDrag: 1.2, uTurbulence: 1.3, uTurbFrequency: 0.5, uEndSize: 0.25, uSizeIn: 0.1, uFadeIn: 0.05, uFadeOut: 0.5, uOpacity: 1, uGlow: 1.7, uSoftFade: 0.5, grad: [[1, 0.92, 0.55], [1, 0.55, 0.14], [0.75, 0.16, 0.04], [0.12, 0.03, 0.01]] } },
  whirl: { shape: ParticleShape.SMOKE, additive: true, curl: true, swirl: true, capacity: 1800, u: { uGravity: [0, 0.8, 0], uDrag: 1.0, uTurbulence: 0.9, uSwirl: 3.0, uSwirlExpand: 0.25, uEndSize: 0.7, uSizeIn: 0.15, uFadeIn: 0.15, uFadeOut: 0.55, uOpacity: 0.55, uGlow: 1.5, uSoftFade: 0.5, grad: [[1, 0.9, 0.7], [1, 0.62, 0.3], [0.8, 0.3, 0.12], [0.2, 0.08, 0.04]] } },
  ember: { shape: ParticleShape.STREAK, additive: true, stretch: true, capacity: 2200, u: { uGravity: [0, -1.4, 0], uDrag: 0.6, uTurbulence: 1.6, uStretch: 0.12, uEndSize: 0.3, uSizeIn: 0.05, uFadeIn: 0.03, uFadeOut: 0.6, uOpacity: 1, uGlow: 2.4, grad: [[1, 1, 1], [1, 0.9, 0.8], [0.8, 0.55, 0.4], [0.35, 0.2, 0.15]] } },
  glow: { shape: ParticleShape.SOFT, additive: true, capacity: 1800, u: { uGravity: [0, 0.5, 0], uDrag: 1.0, uTurbulence: 0.8, uEndSize: 0.2, uSizeIn: 0.08, uFadeIn: 0.05, uFadeOut: 0.6, uOpacity: 1, uGlow: 1.7, grad: [[1, 1, 1], [1, 1, 1], [0.8, 0.8, 0.8], [0.4, 0.4, 0.4]] } },
  chip: { shape: ParticleShape.CHIP, additive: false, lit: true, capacity: 900, u: { uGravity: [0, -9, 0], uDrag: 0.3, uTurbulence: 0.2, uEndSize: 0.8, uSizeIn: 0.03, uFadeIn: 0.02, uFadeOut: 0.7, uOpacity: 1, uGlow: 1, grad: [[1, 1, 1], [0.95, 0.95, 0.95], [0.8, 0.8, 0.8], [0.5, 0.5, 0.5]] } }
};

class Scene {
  constructor(spectacle, id, spot, elements, tier, name) {
    this.spectacle = spectacle;
    this.id = id;
    this.x = spot.x;
    this.z = spot.z;
    this.radius = spot.radius;
    this.height = spot.height;
    this.power = spot.power;
    this.tier = tier;
    this.names = new Set(name ? [name] : []);
    this.elements = new Set(elements);
    this.age = 0;
    this.group = new Group();
    this.group.name = `ComboSpectacle:${id}`;
    spectacle.group.add(this.group);
    this.layers = [];
    this.light = null;
    this.acc = {};
    this.col = new Color();
    /** The colours of everything here blended, which every layer tints itself toward. */
    this.blend = new Color();
    this.blendHot = new Color();
    /** 0..1 flash shared by all layers: a bolt striking, a fusion, a reaction pulse. */
    this.pulse = 0;
    this.fused = new Set();
  }

  _palette() {
    const els = this.orderedElements;
    this.blend.setRGB(0, 0, 0);
    this.blendHot.setRGB(0, 0, 0);
    for (const e of els) {
      const l = lookOf(e);
      this.blend.add(_tint.set(l.mid));
      this.blendHot.add(_tint.set(l.hot));
    }
    this.blend.multiplyScalar(1 / Math.max(1, els.length));
    this.blendHot.multiplyScalar(1 / Math.max(1, els.length));
  }

  /** An element joining the scene: a two-colour ring and a flash in the blended colour, so the meeting is seen. */
  _fuse(el) {
    if (this.fused.has(el)) return;
    this.fused.add(el);
    if (this.elements.size < 2) return;
    const { app } = this.spectacle;
    const others = [...this.elements].filter((e) => e !== el);
    const a = new Color(lookOf(others[0]).mid);
    const b = new Color(lookOf(el).hot);
    _v.set(this.x, 0, this.z);
    app.decals.spawn(DecalType.SHOCKWAVE, _v, { radius: this.radius * 1.9, life: 0.75, width: 0.14, intensity: 1.5, colorA: a, colorB: b, height: 0.06 });
    app.bursts.spawn(BurstMode.AIR, _v.setY(0.7), { radius: this.radius * 0.3, endRadius: this.radius * 1.4, life: 0.45, intensity: 1.1, opacity: 0.65, squash: 0.55, colorA: this.blendHot.clone(), colorB: this.blend.clone(), colorC: a.clone().multiplyScalar(0.5) });
    this.pulse = 1;
    this.spectacle.ctx.shake(0.15 * this.power, 3, 10);
  }

  /** Add elements (and a reaction name); grow the footprint a little; add the layers they call for. */
  absorb(elements, name, spot, tier) {
    const fresh = elements.filter((e) => !this.elements.has(e));
    for (const e of elements) this.elements.add(e);
    if (name) this.names.add(name);
    if (tier < this.tier) this.tier = tier;
    if (spot) {
      this.radius = Math.max(this.radius, spot.radius);
      this.height = Math.max(this.height, spot.height);
      this.power = Math.max(this.power, spot.power);
    }
    if (fresh.length) this.sync();
    for (const e of fresh) this._fuse(e);
  }

  sync() {
    this.orderedElements = [...this.elements].sort();
    this._palette();
    const plan = planSpectacle(this.orderedElements);
    this.plan = plan;
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i];
      if (layer.done || !plan.forms.includes(layer.form)) {
        layer.dispose(this);
        this.layers.splice(i, 1);
      }
    }
    for (const form of plan.forms) {
      const retained = this.layers.find((layer) => layer.form === form);
      if (retained) {
        // Give a late arrival time to read without replaying the entrance.
        if (retained.total !== undefined) {
          retained.total = Math.max(retained.total, this.age - retained.t0 + 2.4);
        }
        retained.retarget?.(this);
      } else {
        const layer = makeLayer(form, this.spectacle.ctx, this);
        if (layer) this.layers.push(layer);
      }
    }
  }

  /** Every element in the scene adds a few particles of its own, and the scene lights its surroundings in their blended colour. */
  _accents(dt) {
    if (!(dt > 0) || this.layers.length === 0) return;
    const { ctx } = this.spectacle;
    const k = (ctx.reduced ? 0.5 : 1) * this.power * Math.min(1, this.age / 0.4);
    const R = this.radius;
    const els = this.orderedElements;
    this.col.setRGB(0, 0, 0);
    for (const e of els) {
      const a = ACCENT[e];
      if (!a) continue;
      const look = lookOf(e);
      this.col.r += _tint.set(look.mid).r / els.length;
      this.col.g += _tint.g / els.length;
      this.col.b += _tint.b / els.length;
      this.acc[e] = (this.acc[e] ?? 0) + a.rate * k * dt;
      const n = Math.floor(this.acc[e]);
      this.acc[e] -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * R * 0.9;
        const cx = this.x + Math.cos(th) * rr;
        const cz = this.z + Math.sin(th) * rr;
        _v.set(cx, a.at * (0.6 + Math.random() * 0.8), cz);
        if (a.dir === 'up') _d.set(0, 1, 0);
        else if (a.dir === 'down') _d.set(0, -1, 0);
        else if (a.dir === 'out') _d.set(Math.cos(th), 0.35, Math.sin(th));
        else if (a.dir === 'in') { _d.set(this.x - cx, 0.1, this.z - cz).normalize(); _v.setY(a.at * (0.4 + Math.random())); _v.x = this.x + Math.cos(th) * R * 1.4; _v.z = this.z + Math.sin(th) * R * 1.4; _d.set(this.x - _v.x, 0.1, this.z - _v.z).normalize(); }
        else _d.set(-Math.sin(th), 0.15, Math.cos(th)); // orbit: tangent to the ring
        ctx.emit(a.pool, 1, { position: _v, direction: _d, speed: a.speed, spread: 0.25, size: a.size, sizeVariance: 0.4, life: a.life, tint: _tint.set(i % 3 === 0 ? look.hot : look.mid) });
      }
    }
    // A coloured glow on the floor so dark smoke (shadow, void, blood) has something to be seen by.
    const { lights } = this.spectacle.app;
    if (!this.light) this.light = lights.acquire();
    if (this.light) lights.set(this.light, _v.set(this.x, 1.8, this.z), this.col, (2.6 + 5 * this.pulse) * this.power * Math.min(1, this.age / 0.5), R * 3.2, dt);
  }

  update(dt) {
    this.age += dt;
    this.pulse = Math.max(0, this.pulse - dt * 4.5);
    for (const l of this.layers) l.update(dt, this);
    this._accents(dt);
    for (let i = this.layers.length - 1; i >= 0; i--) {
      if (this.layers[i].done) { this.layers[i].dispose(this); this.layers.splice(i, 1); }
    }
    if (this.layers.length === 0) this._releaseLight();
  }

  _releaseLight() { if (this.light) { this.spectacle.app.lights.release(this.light); this.light = null; } }

  get done() { return this.layers.length === 0 && this.age > 0.3; }

  dispose() {
    this._releaseLight();
    for (const l of this.layers) l.dispose(this);
    this.layers.length = 0;
    this.group.parent?.remove(this.group);
  }
}

export class ComboSpectacle {
  constructor(app) {
    this.app = app;
    this.enabled = true;
    this.group = new Group();
    this.group.name = 'ComboSpectacle';
    app.scene.add(this.group);
    this.scenes = [];
    this.fields = [];
    this.clock = 0;
    this.counter = 0;
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.systems = {};
    for (const [key, spec] of Object.entries(POOLS)) {
      const { u, ...opts } = spec;
      const system = app.particles.get(`combo-${key}`, opts);
      const un = system.uniforms;
      for (const [name, value] of Object.entries(u)) {
        if (name === 'grad') value.forEach((c, i) => un[`uColor${i}`].value.setRGB(c[0], c[1], c[2]));
        else if (Array.isArray(value)) un[name].value.set(...value);
        else un[name].value = value;
      }
      this.systems[key] = system;
    }
    const self = this;
    /** What the layers see. */
    this.ctx = {
      app,
      reduced: this.reduced,
      rate: 1,
      emit(key, count, params) { self.systems[key].emit(count, { time: app.elapsed, ...params }); },
      shake(amount, a, b) { if (!self.reduced) app.shake.add(amount, a, b); }
    };
  }

  /* ---------------------------------------------------------------- cues */

  /** An element landed. If another one landed here a moment ago, the two mingle. */
  observeRegion(cue) {
    if (!this.enabled || cue.kind !== 'region' || cue.depth > 0) return;
    const fp = footprintOf(cue.shape);
    if (!fp || !(fp.r > 0)) return;
    this.fields = this.fields.filter((f) => this.clock - f.born < WINDOW);
    for (const f of this.fields) {
      if (f.element === cue.element) continue;
      const spot = meetingOf(f, fp);
      if (!spot) continue;
      const r = resolvePair(f.element, cue.element);
      if (r.tier === TIER.INCOMPATIBLE) continue;
      this._spawn({ elements: [f.element, cue.element], x: spot.x, z: spot.z, radius: spot.r, tier: r.tier, intensity: 1, name: r.tier <= TIER.RULE ? r.name : null });
    }
    this.fields.push({ element: cue.element, x: fp.x, z: fp.z, r: fp.r, born: this.clock });
    if (this.fields.length > MAX_FIELDS) this.fields.shift();
  }

  /** A committed reaction: draw it (or upgrade the scene already standing there). */
  reaction(cue) {
    if (!this.enabled || cue.kind !== 'reaction') return;
    this._spawn({ elements: cue.elements, x: cue.position[0], z: cue.position[2], radius: cue.radius, tier: cue.tier ?? TIER.RULE, intensity: cue.intensity, name: cue.name });
  }

  /** Two elements that refuse to combine: a dull discharge and nothing else. */
  refused(cue) {
    if (!this.enabled) return;
    const [a, b] = cue.elements;
    const la = lookOf(a);
    const lb = lookOf(b);
    _v.set(cue.position[0], 0, cue.position[2]);
    this.app.decals.spawn(DecalType.SHOCKWAVE, _v, { radius: 1.1, life: 0.5, width: 0.07, intensity: 0.5, colorA: _c.set(la.dark).clone(), colorB: new Color(lb.dark), height: 0.04 });
    this.ctx.emit('glow', 16, { position: _v.setY(0.12), radius: 0.5, direction: UP, speed: 1.4, spread: 0.9, size: 0.14, life: 0.7, tint: new Color(la.mid) });
    this.ctx.emit('glow', 16, { position: _v, radius: 0.5, direction: UP, speed: 1.4, spread: 0.9, size: 0.14, life: 0.7, tint: new Color(lb.mid) });
  }

  /**
   * Show a combination directly (the console's `matrix.combat.show`).
   * Elements added to a scene already standing at the spot upgrade it, so
   * `show(['wind','earth'])` and then `show(['fire'])` plays the whole sequence.
   */
  show(elements, { x = 0, z = 0, radius = 2.6, tier = TIER.RULE, intensity = 1, name = null } = {}) {
    return this._spawn({ elements, x, z, radius, tier, intensity, name });
  }

  /* ---------------------------------------------------------------- scenes */

  _spawn({ elements, x, z, radius, tier, intensity, name }) {
    const sc = scaleOf({ radius, tier, intensity });
    const spot = { x, z, radius: sc.radius, height: sc.height, power: sc.power };
    const near = this.scenes.find((s) => !s.leaving && Math.hypot(s.x - x, s.z - z) < Math.max(s.radius, sc.radius) + 0.4);
    if (near) {
      near.absorb(elements, name, spot, tier);
      return near;
    }
    while (this.scenes.length >= MAX_SCENES) this.scenes.shift().dispose();
    const scene = new Scene(this, ++this.counter, spot, elements, tier, name);
    this.scenes.push(scene);
    scene.sync();
    scene._fuse([...scene.elements].pop());
    for (const e of scene.elements) scene.fused.add(e);
    return scene;
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.clock += dt;
    for (let i = this.scenes.length - 1; i >= 0; i--) {
      const s = this.scenes[i];
      s.update(dt);
      if (s.done) { s.dispose(); this.scenes.splice(i, 1); }
    }
  }

  get active() { return this.scenes.length; }

  clear() {
    for (const s of this.scenes) s.dispose();
    this.scenes.length = 0;
    this.fields.length = 0;
  }

  dispose() {
    this.clear();
    this.app.scene.remove(this.group);
  }
}

export { BurstMode };
