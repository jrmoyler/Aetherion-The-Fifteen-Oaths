import { Mesh, Vector3 } from 'three';
import { AbilityPhase } from '../Ability.js';
import { createWellGeometry, createQuadGeometry } from '../../assets/codex/DarkMatterWellGeometry.js';
import {
  createGravitySheetMaterial,
  createGravityLensMaterial,
  createGravityWarpMaterial,
  createGravityFloorWarpMaterial,
  createGravityMassMaterial
} from '../../materials/gravity/GravitySignatureMaterials.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';
import { RateEmitter } from '../../particles/ParticleEngine.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';
import { saturate, Easing } from '../../utils/math.js';

/**
 * GRAVITY SIGNATURE — what makes a cast read as *gravity* before you read its
 * name. Every gravity cast keeps its own hero object (a lance, a pendulum, a
 * ring of stone, a gyroscope…); this layer adds the physics of the element
 * around it, so the object is plainly sitting in bent space:
 *
 *  1. **sheet** — a polar grid sunk into a gravity well under the cast: gold
 *     lines on near-black that flow inward and wind into a spiral, light dying
 *     with depth. Space is visibly stretched down toward the mass.
 *  2. **lens** — a camera-facing Einstein ring of bent light at the mass (an
 *     optional black core and tilted accretion band), brightest on the side the
 *     matter moves toward.
 *  3. **warp** — the ring and a disc over the well on `LAYER.DISTORTION`, so
 *     the world behind them bends toward the mass.
 *  4. **infall** — streaks and chips drawn in from the rim along spiral
 *     paths: matter being pulled, speeding as it nears the centre.
 *
 * Timeline (from the host's phase machine, so it works on any `Ability`):
 * telegraph on the floor while the cast travels (the sheet's faint grid, then
 * the first infall), the sheet sags to full depth on the impact beat and the
 * lens flares, it lingers winding inward, and on the fade the sheet relaxes
 * and the debris falls in last.
 *
 * Every dimension is a `settings[id].gs*` key with a default here; the editor
 * folder is `buildGravitySignatureEditor`. A zone cast centres on the circle
 * (`zoneRadius`); a line cast (`follow: 'front'`) rides the front and leaves
 * the well where the line ended.
 */

export const GRAVITY_SIGNATURE_DEFAULTS = {
  gsWell: 1, // 0..1 how solid the sagging sheet is
  gsRadius: 3.2, // metres, the sheet's radius when the cast has no zone (line casts)
  gsReach: 1.2, // × zone radius for zone casts
  gsDepth: 0.75, // metres the sheet sags at the centre
  gsThroat: 0.3, // how narrow the funnel is
  gsBowl: 0.55, // 0 pure funnel .. 1 broad bowl
  gsPit: 0, // 0..0.35 black pit at the eye (0 = none)
  gsRings: 9, // grid rings
  gsSpokes: 24, // grid spokes
  gsLine: 0.011, // grid line width
  gsGlow: 2, // grid brightness
  gsFlow: 0.5, // rings per second flowing inward
  gsTwist: 0.7, // spiral wind per second
  gsLens: 0.9, // distortion strength of the warp
  gsRing: 0.9, // 0..1 Einstein ring brightness (0 = none)
  gsRingSize: 1.5, // metres, the ring's half-size
  gsRingHeight: 1.2, // metres above the floor
  gsCore: 0, // 0..1 black core inside the ring
  gsDisc: 0, // 0..1 tilted accretion band
  gsMass: 1, // 0..1 dark dense core mass with converging infall streaks (0 = none)
  gsMassSize: 2.1, // metres, the mass billboard's half-size
  gsPull: 30, // infall streaks per second
  gsPullSpeed: 4.5, // m/s the infall moves at the rim
  gsPullSize: 0.06, // streak width
  gsDebris: 9, // infall chips per second
  gsColorA: '#fff6dc', // white-hot
  gsColorB: '#f0cf84', // pale gold tint
  gsColorC: '#7b4ce0', // saturated violet body
  gsColorD: '#0b0720' // deep
};

const _focus = new Vector3();
const _pos = new Vector3();
const _dir = new Vector3();
const _emit = {};
const TAU = Math.PI * 2;


export class GravitySignature {
  /**
   * @param {object} ctx    ability context
   * @param {THREE.Group} group the host's group
   * @param {string} id     settings key of the host
   * @param {object} [opts] { follow: 'zone'|'front' }
   */
  constructor(ctx, group, id, opts = {}) {
    this.ctx = ctx;
    this.group = group;
    this.id = id;
    this.follow = opts.follow ?? 'zone';
    this.defaults = { ...GRAVITY_SIGNATURE_DEFAULTS, ...(opts.defaults ?? {}) };
    this.cfg = null;
    this.wellGeometry = createWellGeometry(64, 128);
    this.quad = createQuadGeometry();
    this.floorQuad = createQuadGeometry();
    this.sheetMaterial = createGravitySheetMaterial();
    this.lensMaterial = createGravityLensMaterial();
    this.warpMaterial = createGravityWarpMaterial();
    this.floorWarpMaterial = createGravityFloorWarpMaterial();
    this.massMaterial = createGravityMassMaterial();
    this.mass = this._mesh(this.quad, this.massMaterial, LAYER.VFX, 16);
    this.sheet = this._mesh(this.wellGeometry, this.sheetMaterial, LAYER.VFX, 2);
    this.lens = this._mesh(this.quad, this.lensMaterial, LAYER.VFX, 15);
    this.warp = this._mesh(this.quad, this.warpMaterial, LAYER.DISTORTION, 0);
    this.floorWarp = this._mesh(this.floorQuad, this.floorWarpMaterial, LAYER.DISTORTION, 0);
    // A host with no particle engine (the Atelier's spec-built casts) gets the
    // sheet, lens and warp only.
    const p = ctx?.particles;
    this.pull = p ? p.get('gsig.pull', { capacity: 1600, shape: ParticleShape.STREAK, additive: true, stretch: true, softFade: 0.2 }) : null;
    this.debris = p ? p.get('gsig.debris', { capacity: 500, shape: ParticleShape.CHIP, additive: false, lit: true, softFade: 0.15 }) : null;
    this.pullEmitter = new RateEmitter();
    this.debrisEmitter = new RateEmitter();
    this.seed = 0;
    this.flow = 0;
    this.twist = 0;
    this.spin = 0;
    this.focus = new Vector3();
    this.radius = 3;
  }

  /** A setting of the host, or the signature's default for it. */
  v(key) {
    return this.cfg?.[key] ?? this.defaults[key];
  }

  _mesh(geometry, material, layer, order) {
    const mesh = new Mesh(geometry, material);
    mesh.layers.set(layer);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  spawn() {
    this.seed = Math.random() * 10;
    this.flow = 0;
    this.twist = 0;
    this.spin = Math.random() * TAU;
    this.pullEmitter.reset();
    this.debrisEmitter.reset();
    this.hide();
  }

  hide() {
    this.sheet.visible = false;
    this.lens.visible = false;
    this.mass.visible = false;
    this.warp.visible = false;
    this.floorWarp.visible = false;
  }

  /** Drive from the host's phase machine. Call after the host's own hook. */
  tick(cast, dt, t) {
    const c = settings[this.id];
    this.cfg = c ?? null;
    const zone = !!c && c.zoneRadius > 0.05 && this.follow === 'zone';
    const R = zone ? c.zoneRadius * this.v('gsReach') : this.v('gsRadius');

    // Where: a zone is on the circle; a line rides its front until the end.
    if (zone || cast.phase !== AbilityPhase.TRAVEL) cast.pointAt(1, _focus);
    else _focus.copy(cast.position);
    _focus.y = 0;

    // When: telegraph while travelling, sag on the beat, linger, relax.
    let reveal;
    let open;
    let fade = 1;
    let beat = 0; // 0..1, the flare on impact
    let infall;
    if (cast.phase === AbilityPhase.TRAVEL) {
      const u = saturate(cast.u);
      reveal = (zone ? Easing.outCubic(u) * 0.55 : 0.9) * saturate(cast.age / 0.12);
      open = zone ? 0.18 * u : 0.7;
      infall = zone ? u * u : 0.6;
    } else if (t < 1) {
      reveal = 1;
      open = Easing.outCubic(saturate(t / 0.32));
      beat = Math.exp(-t * 3.2);
      infall = 1;
    } else {
      const f = saturate(t - 1);
      reveal = 1;
      open = 1 - Easing.inOutCubic(saturate(f * 1.1));
      fade = 1 - Easing.inQuad(f);
      infall = 1 - f * 0.55;
      beat = 0;
    }
    this.drive(dt, cast.age, _focus, R, reveal, open, fade, beat, infall, cast.phase === AbilityPhase.TRAVEL);
  }

  /** Seconds since the last tick (frame clock), clamped. */
  _clock() {
    const now = frame.uTime.value;
    let dt = this._last === undefined ? 0 : now - this._last;
    if (!(dt >= 0) || dt > 0.1) dt = 1 / 60;
    this._last = now;
    return dt;
  }

  /**
   * Drive from a world point and four envelopes the host owns (the mechanics'
   * presentation items, which have a position and an age but no phase machine).
   */
  tickWorld(x, z, R, age, reveal, open, fade, beat = 0) {
    const dt = this._clock();
    _focus.set(x, 0, z);
    this.drive(dt, age, _focus, R, reveal, open, fade, beat, 1, false);
  }

  /**
   * Drive a signature hosted in a spec-built group (the Atelier): the cast's
   * own art is in the group's local frame (scaled, turned, moved), so the
   * focus and radius are given locally and carried to the world here; `t` is
   * the cast's 0..1 clock.
   */
  tickGroup(group, lx, lz, lr, t) {
    const dt = this._clock();
    if (t < 0.02) this.spawn();
    const s = group.scale.x;
    const yaw = group.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    _focus.set(group.position.x + (cy * lx + sy * lz) * s, 0, group.position.z + (-sy * lx + cy * lz) * s);
    const open = Easing.outCubic(saturate((t - 0.08) / 0.32)) * (1 - Easing.inOutCubic(saturate((t - 0.74) / 0.22)));
    const fade = 1 - Easing.inQuad(saturate((t - 0.84) / 0.16));
    const beat = t > 0.4 ? Math.exp(-(t - 0.4) * 5) : 0;
    this.drive(dt, t * 3, _focus, lr * s, saturate(t / 0.1), open, fade, beat, 1, t < 0.3);
  }

  /**
   * Place and shade everything. `focus` is a world point on the floor, `R`
   * metres; reveal/open/fade/beat/infall are 0..1 envelopes the host decided.
   */
  drive(dt, age, focus, R, reveal, open, fade, beat, infall, travelling) {
    const c = this.cfg;
    const g = settings.global;
    this.focus.copy(focus);
    this.radius = R;
    this.flow += dt * this.v('gsFlow') * (0.4 + open);
    this.twist += dt * this.v('gsTwist') * (0.3 + open);
    this.spin += dt * 1.1;

    const A = getColor(this.v('gsColorA'));
    const B = getColor(this.v('gsColorB'));
    const C = getColor(this.v('gsColorC'));
    const D = getColor(this.v('gsColorD'));

    // 1. sheet
    const wellOn = this.v('gsWell') > 0.01 && reveal > 0.01 && fade > 0.01;
    this.sheet.visible = wellOn;
    if (wellOn) {
      const m = this.sheetMaterial.uniforms;
      m.uCenter.value.copy(focus);
      m.uRadius.value = Math.max(0.4, R);
      m.uDepth.value = this.v('gsDepth') * open * (0.8 + 0.2 * Math.min(R / 3, 1.5));
      m.uThroat.value = this.v('gsThroat');
      m.uBowl.value = this.v('gsBowl');
      m.uRipple.value = 0.06 * beat * g.noiseStrength;
      m.uRipplePhase.value = age * 9;
      m.uSeed.value = this.seed;
      m.uOpen.value = open;
      m.uRings.value = Math.max(1, this.v('gsRings'));
      m.uSpokes.value = Math.max(1, Math.round(this.v('gsSpokes')));
      m.uLineWidth.value = this.v('gsLine');
      m.uFlow.value = this.flow;
      m.uTwist.value = this.twist;
      m.uGlow.value = this.v('gsGlow') * g.glow * (1 + beat * 0.8);
      m.uReveal.value = reveal;
      m.uFade.value = fade * this.v('gsWell');
      m.uOpacity.value = g.opacity;
      m.uPit.value = this.v('gsPit') * open;
      m.uColorA.value.copy(A);
      m.uColorB.value.copy(B);
      m.uColorC.value.copy(C);
      m.uColorD.value.copy(D);
    }

    // 2. lens
    const ringOn = this.v('gsRing') > 0.01 && !travelling && fade > 0.01;
    this.lens.visible = ringOn;
    this.warp.visible = ringOn && this.v('gsLens') > 0.01;
    const size = this.v('gsRingSize') * Easing.outCubic(saturate(open * 1.3)) * (1 + beat * 0.35);
    _pos.copy(focus);
    _pos.y = this.v('gsRingHeight');
    if (ringOn) {
      const m = this.lensMaterial.uniforms;
      m.uFocus.value.copy(_pos);
      m.uSize.value = Math.max(0.05, size);
      m.uSeed.value = this.seed;
      m.uRing.value = this.v('gsRing') * (0.8 + beat * 0.5);
      m.uCore.value = this.v('gsCore');
      m.uDisc.value = this.v('gsDisc');
      m.uTilt.value = 0.35 + 0.15 * Math.sin(age * 0.7);
      m.uSpin.value = this.spin;
      m.uFade.value = fade;
      m.uOpacity.value = g.opacity;
      m.uGlow.value = this.v('gsGlow') * g.glow;
      m.uColorA.value.copy(A);
      m.uColorB.value.copy(B);
      m.uColorC.value.copy(C);
      m.uColorD.value.copy(D);
      const w = this.warpMaterial.uniforms;
      w.uFocus.value.copy(_pos);
      w.uSize.value = Math.max(0.05, size * 1.5);
      w.uStrength.value = this.v('gsLens') * g.distortion * fade;
    }
    // 2b. mass: dark dense core + converging infall streaks (billboard)
    const massOn = this.v('gsMass') > 0.01 && reveal > 0.05 && fade > 0.01;
    this.mass.visible = massOn;
    if (massOn) {
      const m = this.massMaterial.uniforms;
      m.uFocus.value.set(focus.x, this.v('gsRingHeight') * 0.9, focus.z);
      m.uSize.value = Math.max(0.3, this.v('gsMassSize') * (0.45 + 0.55 * Math.max(open, 0.25)) * (1 + beat * 0.25));
      m.uSeed.value = this.seed;
      m.uFlow.value = this.flow * 1.6;
      m.uStreaks.value = this.v('gsMass') * (0.35 + 0.65 * infall);
      m.uCore.value = this.v('gsMass') * saturate(open * 1.5 + 0.2);
      m.uFade.value = fade * saturate(reveal * 1.3);
      m.uOpacity.value = g.opacity;
      m.uGlow.value = this.v('gsGlow') * g.glow;
      m.uColorA.value.copy(A);
      m.uColorB.value.copy(B);
      m.uColorC.value.copy(C);
      m.uColorD.value.copy(D);
    }
    // 3. floor warp over the well
    const fw = wellOn && this.v('gsLens') > 0.01;
    this.floorWarp.visible = fw;
    if (fw) {
      const w = this.floorWarpMaterial.uniforms;
      w.uFocus.value.copy(focus);
      w.uSize.value = Math.max(0.4, R);
      w.uStrength.value = this.v('gsLens') * g.distortion * open * fade * 0.8;
    }

    // 4. infall
    if (this.pull) this._infall(dt, infall * fade, R, c, A, B, C, D);
  }

  _infall(dt, strength, R, c, A, B, C, D) {
    const g = settings.global;
    const pull = this.pull;
    const deb = this.debris;
    pull.setGradient(A, B, C, D);
    pull.uniforms.uSizeScale.value = this.v('gsPullSize') * g.particleSize * 7;
    pull.uniforms.uLifeScale.value = g.particleLifetime;
    pull.uniforms.uSpeedScale.value = g.particleSpeed;
    pull.uniforms.uOpacity.value = g.opacity;
    pull.uniforms.uGlow.value = 2.2 * g.glow;
    pull.uniforms.uStretch.value = 2.4;
    pull.uniforms.uGravity.value.set(0, 0, 0);
    deb.setGradient(B, C, D, D);
    deb.uniforms.uSizeScale.value = 0.1 * g.particleSize * 7;
    deb.uniforms.uLifeScale.value = g.particleLifetime;
    deb.uniforms.uSpeedScale.value = g.particleSpeed;
    deb.uniforms.uOpacity.value = g.opacity;
    deb.uniforms.uGlow.value = 0.6;
    deb.uniforms.uGravity.value.set(0, 0, 0);
    if (strength <= 0.02) return;
    const n = Math.round(this.pullEmitter.tick(dt, this.v('gsPull') * strength) * g.particleCount);
    for (let i = 0; i < n; i++) this._emitOne(pull, R, c, 0.06, 0.55, 1);
    const nd = Math.round(this.debrisEmitter.tick(dt, this.v('gsDebris') * strength) * g.particleCount);
    for (let i = 0; i < nd; i++) this._emitOne(deb, R, c, 0.12, 0.8, 0.55);
  }

  /** One particle on a spiral path in from the rim. */
  _emitOne(system, R, c, size, lifeK, speedK) {
    const a = Math.random() * TAU;
    const r = R * (0.5 + 0.5 * Math.random());
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const hY = 0.12 + Math.random() * this.v('gsRingHeight') * 0.7;
    _pos.set(this.focus.x + ca * r, hY, this.focus.z + sa * r);
    // inward, turned 0.9 rad so the path winds: matter does not fall straight.
    const k = 0.9;
    _dir.set(-ca * Math.cos(k) - sa * Math.sin(k), (this.v('gsRingHeight') * 0.5 - hY) / r, -sa * Math.cos(k) + ca * Math.sin(k));
    const speed = this.v('gsPullSpeed') * speedK * (0.8 + Math.random() * 0.5);
    _emit.position = _pos;
    _emit.radius = 0.05;
    _emit.direction = _dir;
    _emit.speed = speed;
    _emit.speedVariance = 0.2;
    _emit.spread = 0.08;
    _emit.inherit = null;
    _emit.anchor = null;
    _emit.size = size;
    _emit.sizeVariance = 0.5;
    _emit.life = Math.max(0.25, (r / speed) * lifeK * 1.4);
    _emit.lifeVariance = 0.2;
    _emit.spin = 3;
    _emit.tint = null;
    _emit.time = frame.uTime.value;
    system.emit(1, _emit);
  }

  dispose() {
    this.wellGeometry.dispose();
    this.quad.dispose();
    this.floorQuad.dispose();
    this.sheetMaterial.dispose();
    this.lensMaterial.dispose();
    this.massMaterial.dispose();
    this.warpMaterial.dispose();
    this.floorWarpMaterial.dispose();
  }
}

/**
 * Put the gravity signature *under* an ability class: `class X extends
 * withGravitySignature(Ability, ID, opts)`. Only the base class's public
 * lifecycle (`spawn`, `update`, `destroy`, `dispose`) is wrapped — the cast's
 * own hooks (`onSpawn`, `onTravel`, `onFade`…) override the base without ever
 * knowing — so its choreography, hits and timing are untouched. The signature
 * reads the base's phase machine: travel, then the impact phase 0..1, then the
 * fade 1..2. `opts.follow`: 'zone' (default) or 'front' for line casts.
 */
export function withGravitySignature(Base, id, opts = {}) {
  return class GravityHosted extends Base {
    spawn(origin, direction, distance) {
      super.spawn(origin, direction, distance);
      this._gsig ??= new GravitySignature(this.ctx, this.group, id, opts);
      this._gsig.spawn();
    }

    update(dt) {
      super.update(dt);
      const sig = this._gsig;
      if (!sig) return;
      if (!this.isActive) {
        sig.hide();
        return;
      }
      let t = 0;
      if (this.phase === AbilityPhase.IMPACT) t = saturate(this.impactTime / Math.max(1e-3, this.impactDuration));
      else if (this.phase === AbilityPhase.FADE) t = 1 + saturate(this.fadeTime / Math.max(1e-3, this.fadeDuration));
      sig.tick(this, dt, t);
    }

    destroy() {
      super.destroy();
      this._gsig?.hide();
    }

    dispose() {
      this._gsig?.dispose();
      this._gsig = null;
      super.dispose();
    }
  };
}

/**
 * Editor controls for the signature, in a folder of the host's own editor.
 * `kit` defaults to the production Editor (`{ range, addFolder, addColor }`);
 * hosts with an editor kit of their own pass `{ sub, R, C }`.
 */
export function buildGravitySignatureEditor(parent, c, kit) {
  const sub = kit?.sub ?? ((p, title) => (typeof p.addFolder === 'function' ? p.addFolder(title) : p));
  const R = kit?.R ?? ((f, obj, key, min, max, step, label) => kit.range(f, obj, key, min, max, step, label));
  const C = kit?.C ?? ((f, obj, key) => f.addColor(obj, key));
  const f = sub(parent, 'Gravity signature');
  R(f, c, 'gsWell', 0, 1, 0.01, 'sheet strength');
  R(f, c, 'gsRadius', 0.5, 12, 0.05, 'sheet radius, line casts (m)');
  R(f, c, 'gsReach', 0.6, 2, 0.01, 'sheet reach x zone radius');
  R(f, c, 'gsDepth', -3, 3, 0.01, 'sheet depth (m, negative = dome)');
  R(f, c, 'gsThroat', 0.05, 1, 0.01, 'funnel throat');
  R(f, c, 'gsBowl', 0, 1, 0.01, 'bowl vs funnel');
  R(f, c, 'gsPit', 0, 0.35, 0.005, 'black pit radius');
  R(f, c, 'gsRings', 2, 20, 1, 'grid rings');
  R(f, c, 'gsSpokes', 4, 48, 1, 'grid spokes');
  R(f, c, 'gsLine', 0.002, 0.04, 0.001, 'grid line width');
  R(f, c, 'gsGlow', 0, 6, 0.05, 'grid glow');
  R(f, c, 'gsFlow', -3, 3, 0.01, 'inward flow (rings/s)');
  R(f, c, 'gsTwist', -3, 3, 0.01, 'spiral wind (/s)');
  R(f, c, 'gsLens', 0, 3, 0.01, 'warp strength');
  R(f, c, 'gsRing', 0, 1, 0.01, 'Einstein ring');
  R(f, c, 'gsRingSize', 0.1, 6, 0.01, 'ring size (m)');
  R(f, c, 'gsRingHeight', 0, 5, 0.01, 'ring height (m)');
  R(f, c, 'gsCore', 0, 1, 0.01, 'black core');
  R(f, c, 'gsDisc', 0, 1, 0.01, 'accretion band');
  // The mass keys are optional in a host's settings (defaults live above).
  if (c.gsMass !== undefined) R(f, c, 'gsMass', 0, 1, 0.01, 'dark mass + infall streaks');
  if (c.gsMassSize !== undefined) R(f, c, 'gsMassSize', 0.3, 6, 0.05, 'mass size (m)');
  R(f, c, 'gsPull', 0, 140, 1, 'infall streaks /s');
  R(f, c, 'gsPullSpeed', 0.5, 14, 0.05, 'infall speed (m/s)');
  R(f, c, 'gsPullSize', 0.01, 0.3, 0.005, 'infall streak width');
  R(f, c, 'gsDebris', 0, 60, 1, 'infall chips /s');
  C(f, c, 'gsColorA');
  C(f, c, 'gsColorB');
  C(f, c, 'gsColorC');
  C(f, c, 'gsColorD');
  return f;
}
