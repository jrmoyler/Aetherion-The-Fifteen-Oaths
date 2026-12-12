import { InstancedMesh, Matrix4, Mesh, PlaneGeometry, Vector3 } from 'three';
import { Ability } from '../Ability.js';
import { attachRadiance } from '../light/LightRadiance.js';
import { paintLatticeFlare } from '../light/choreographies.js';
import { DetailLayer } from './DetailLayer.js';
import { RigHero } from './RigHero.js';
import { createSpellBodyGeometry } from './PureBodyGeometries.js';
import { createLatticeFlarePieceGeometry, createLatticeFlareHeroGeometry } from '../../assets/codex/LatticeFlareGeometry.js';
import {
  createLatticeFlareColumnGeometry,
  createLatticeFlareBladeGeometry,
  createLatticeFlareStrutGeometry
} from '../../assets/codex/LatticeFlareSignatureGeometry.js';
import {
  createLatticeFlareBodyMaterial,
  createLatticeFlareLensMaterial,
  createLatticeFlareGroundMaterial,
  createLatticeFlareVoiceMaterial,
  createLatticeFlareDetailMaterial,
  createLatticeFlareGiltMaterial,
  createLatticeFlareFloorMaterial
} from '../../materials/codex/LatticeFlareMaterials.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';
import { RateEmitter } from '../../particles/ParticleEngine.js';
import { DecalType } from '../../effects/GroundDecals.js';
import { BurstMode } from '../../effects/BurstSphere.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';
import { saturate, Easing } from '../../utils/math.js';

export const ID = 'latticeflare';

const TWIST = 'topple';
const ARCH = 'spire';
const HIT = 'out';
const CARRY = 'none';
const WHEN = 'commit';
const ECHO = null;
const OFFSET = false;
const DISSOLVE_TRAVEL = false;
const COUNTER = false;
const ZONE = true;
const LIFT = 1;
const SLICE = false;

const _emit = {};
const _pos = new Vector3();
const _dir = new Vector3();
const _end = new Vector3();
const _focus = new Vector3();
const _body = new Vector3();
const _up = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _s = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _radial = new Vector3();
const TAU = Math.PI * 2;

/** Posts the ring can stand (the `latticeColumns` slider is clamped to it). */
const MAX_POSTS = 12;
/** Petals a crown can carry. */
const MAX_BLADES = 8;
/** Small posts that can spring along the floor in travel. */
const MAX_STAKES = 12;

/** Stable 0..1 dice from a seed and an index. */
function dice(seed, i, k) {
  const h = Math.sin(seed * 91.7 + i * 12.9898 + k * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

/** Felled bodies one cast can keep marked at once. */
const MAX_MARKS = 12;

/**
 * LATTICE FLARE — light, zone cast.
 *
 * Light — a lattice of flares stands up and blooms outward.
 *
 * Flares stand in a lattice and bloom outward together. The hit is the bloom, not the rise.
 *
 * The read is `topple`: hit timing `commit`, blow `out`.
 *
 * ## Layers
 *
 *   1. **body** — the topple placement, in its own shader.
 *   2. **lens** — the same placement into the distortion buffer.
 *   3. **ground** — a filled light field under the circle: it lands behind a hot lip on the beat, holds through the linger with the element's pattern carved in, cools and breaks up; a filled residue decal outlives the cast.
 *   4. **voice** — a crown riding alongside the body, spun with the cast.
 *   5. **detail** — an InstancedMesh of the cast's own authored piece (`createLatticeFlarePieceGeometry`); each piece folds part by part as the cast rises and beats.
 *   6. **hero** — one larger authored rig (`createLatticeFlareHeroGeometry`), stood by its archetype (spire): thrust up through the floor, then left to lean and topple.
 *      Hero and pieces are energy: emissive over a dark body with a fresnel shell (LAYER.VFX). The rig is framed to the circle (`heroFit`) and kept under `heroMaxHeight`.
 *   7. **shed** — dust, streaks, chips and motes on RateEmitters.
 *   8. **aftershock** — a second, smaller beat when the fade starts.
 *   9. **bodies** — `handlesOwnHits`: flares stand in a lattice and bloom outward together. The hit is the bloom, not the rise.
 *  10. **mark** — a felled body is seared white: `corrode` stains it toward the
 *      element's look over `markTime` and it sheds motes for `markLife`.
 *
 * The cast leaves the fist in a flare of sparks (`handFlare`, `handSparks`).
 *
 * ## The lattice (upgrade pass — the cast's own silhouette)
 *
 * The template body, voice, wire-tower rig, pieces, field and lens are off by
 * default (their opacity / count keys are 0). The spell's noun is now a real
 * lattice of gilt posts that stands up and blooms:
 *
 *  - **travel** — small gilt posts (`stakeCount`) spring up out of the floor
 *    one after another along the line from the hand to the circle, flare and
 *    sink; inside the circle the post tips and a faint pool of light show.
 *  - **impact** — `latticeColumns` faceted gilt posts
 *    (`createLatticeFlareColumnGeometry`, lit dark gilt with light running
 *    inside, `LAYER.WORLD`, shadows) stand round the circle at `latticeRing`;
 *    cross-braced bars (`createLatticeFlareStrutGeometry`) lock between them
 *    bay by bay and a top ring closes the lattice. Then every post's crown of
 *    flare petals (`createLatticeFlareBladeGeometry`) bursts open, throwing
 *    sparks, while a band of light rolls out across the pool.
 *  - **linger — the bloom** — the whole lattice leans outward (`bloomLean`),
 *    the open crowns turn and shed motes, and the light drains down the posts
 *    from the tip (`drainTime`), cooling the pool from gold to deep amber.
 *  - **exit** — from `sinkFrom` the petals fold and the lattice sinks back into
 *    the floor; the pool breaks up from the rim and the scorch stays.
 *
 * All placement is derived from `zoneRadius` each frame. The dark gilt carries
 * the mass; the gold runs inside it and only the joints go white.
 *
 * Every metre, rate and colour is read from `settings.latticeflare` each frame.
 * A cast only captures a seed and an integrated spin.
 */
export class LatticeFlareAbility extends Ability {
  constructor(ctx) {
    super(ID, ctx);
  }

  get handlesOwnHits() {
    return true;
  }

  get instanceCount() {
    return this._hits;
  }

  createShaders() {
    this.bodyGeometry = createSpellBodyGeometry(ID);
    this.voiceGeometry = new PlaneGeometry(1, 1, 64, 8);
    this.groundGeometry = new PlaneGeometry(1, 1, 1, 1);
    this.bodyMaterial = createLatticeFlareBodyMaterial();
    this.lensMaterial = createLatticeFlareLensMaterial();
    this.groundMaterial = createLatticeFlareGroundMaterial();
    this.voiceMaterial = createLatticeFlareVoiceMaterial();
    this.detailMaterial = createLatticeFlareDetailMaterial();
    this.heroMaterial = createLatticeFlareDetailMaterial(true);
    this.detail = new DetailLayer(createLatticeFlarePieceGeometry(), this.detailMaterial);
    this.group.add(this.detail.mesh);
    this.rig = new RigHero(createLatticeFlareHeroGeometry(), this.heroMaterial, ARCH, ZONE);
    this.group.add(this.rig.mesh);
    this.radiance = attachRadiance(this, paintLatticeFlare);
    this.body = this._mesh(this.bodyGeometry, this.bodyMaterial, LAYER.VFX, 12);
    this.voice = this._mesh(this.voiceGeometry, this.voiceMaterial, LAYER.VFX, 13);
    this.lens = this._mesh(this.bodyGeometry, this.lensMaterial, LAYER.DISTORTION, 0);
    this.ground = this._mesh(this.groundGeometry, this.groundMaterial, LAYER.VFX, 1);
    this._state = {
      center: new Vector3(),
      origin: new Vector3(),
      dir: new Vector3(0, 0, 1),
      side: new Vector3(1, 0, 0),
      radius: 1,
      length: 1,
      height: 1,
      thickness: 0.3,
      count: 6,
      spin: 0,
      voiceSpin: 0,
      open: 1,
      beat: 0,
      grow: 1,
      along: 0,
      seed: 0,
      fade: 1,
      dissolve: 0,
      phrase: 0,
      foot: 1,
      footWidth: 1,
      groundCenter: new Vector3(),
      land: 0,
      pre: 0,
      heat: 0,
      erode: 0,
      pulse: 1
    };
    this._seed = 0;
    this._settled = false;
    this._spin = 0;
    this._hits = 0;
    this._echoed = false;
    this._struck = [];
    this._carried = [];
    this._parts = Array.from({ length: 12 }, () => ({ armed: true }));
    this._force = { impulse: 0, lift: 0, spin: 0 };
    this._flow = { vx: 0, vy: 0, vz: 0 };
    this._field = (x, y, z, out) => out.set(this._flow.vx, this._flow.vy, this._flow.vz);
    this._found = [];
    this._marks = Array.from({ length: MAX_MARKS }, () => ({ dummy: null, time: 0, emitter: new RateEmitter() }));
    this._markCount = 0;
    this._look = { color: '#000000', rimColor: '#000000', rimEmissive: 0, edgeColor: '#000000', edgeEmissive: 0, edgeWidth: 0 };

    // The lattice and its floor — the cast's own hero (see the class comment).
    this.postGeometry = createLatticeFlareColumnGeometry();
    this.bladeGeometry = createLatticeFlareBladeGeometry();
    this.strutGeometry = createLatticeFlareStrutGeometry();
    this.postMaterial = createLatticeFlareGiltMaterial();
    this.bladeMaterial = createLatticeFlareGiltMaterial();
    this.strutMaterial = createLatticeFlareGiltMaterial();
    this.stakeMaterial = createLatticeFlareGiltMaterial();
    this.posts = new InstancedMesh(this.postGeometry, this.postMaterial, MAX_POSTS);
    this.blades = new InstancedMesh(this.bladeGeometry, this.bladeMaterial, MAX_POSTS * MAX_BLADES);
    this.struts = new InstancedMesh(this.strutGeometry, this.strutMaterial, MAX_POSTS * 3);
    this.stakes = new InstancedMesh(this.postGeometry, this.stakeMaterial, MAX_STAKES);
    for (const m of [this.posts, this.blades, this.struts, this.stakes]) {
      m.count = 0;
      m.layers.set(LAYER.WORLD);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
    }
    this.floorGeometry = new PlaneGeometry(2, 2, 1, 1);
    this.floorMaterial = createLatticeFlareFloorMaterial();
    this.floor = this._mesh(this.floorGeometry, this.floorMaterial, LAYER.VFX, 2);
    this.floor.rotation.x = -Math.PI / 2;
    this._since = -1;
    this._bloomed = false;
    this._stakeAge = new Float32Array(MAX_STAKES).fill(-1);
    // Per-post pose this frame: foot, axis and height (struts and crowns hang off them).
    this._foot = Array.from({ length: MAX_POSTS }, () => new Vector3());
    this._axis = Array.from({ length: MAX_POSTS }, () => new Vector3(0, 1, 0));
    this._tall = new Float32Array(MAX_POSTS);
    this.crownEmitter = new RateEmitter();
  }

  /** How far the bloom's drain has gone, 0..1 (eased), from the beat's own clock. */
  _drainT() {
    if (this._since < 0) return 0;
    const c = settings[ID];
    const x = saturate(this._since / Math.max(0.05, c.drainTime * settings.global.lifetime));
    return 0.5 - 0.5 * Math.cos(Math.PI * x);
  }

  /** Point `f` (0..1) up post `i` as posed this frame. */
  _postPoint(i, f, out) {
    return out.copy(this._foot[i]).addScaledVector(this._axis[i], this._tall[i] * f);
  }

  /**
   * Pose the posts, bars, crowns, travel stakes and the pool this frame.
   * Presentation only: hits are the template's, untouched.
   *
   * @param {number} dt
   * @param {number} fadeT -1 in travel; the onFade clock (0..2) after the beat
   */
  _lattice(dt, fadeT) {
    const c = settings[ID];
    const g = settings.global;
    const R = Math.max(0.2, c.zoneRadius);
    this.pointAt(1, _focus);
    const committed = fadeT >= 0;
    if (committed) this._since += dt;
    const since = Math.max(0, this._since);
    const drain = this._drainT();
    const sink = committed && fadeT > c.sinkFrom ? Easing.inCubic(saturate((fadeT - c.sinkFrom) / Math.max(0.05, 2 - c.sinkFrom))) : 0;
    const flash = committed ? Math.exp(-since / 0.3) : 0;
    const n = Math.max(0, Math.min(MAX_POSTS, Math.round(c.latticeColumns)));
    const ring = R * c.latticeRing;
    const fit = Math.min(1, c.heroMaxHeight / Math.max(0.1, c.columnHeight * (1 + c.columnVary * 0.5) + c.bladeLength));

    // Posts round the circle.
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + this._seed;
      _radial.set(Math.cos(ang), 0, Math.sin(ang));
      const h = c.columnHeight * fit * (1 - c.columnVary * 0.5 + c.columnVary * dice(this._seed, i, 2));
      let rise;
      let lean = 0;
      if (!committed) rise = c.columnTease * Easing.outCubic(saturate(this.u * 1.5 - dice(this._seed, i, 4) * 0.4));
      else {
        const local = since - i * c.columnStagger;
        rise = c.columnTease + (1 - c.columnTease) * Easing.outBack(saturate(local / Math.max(0.02, c.columnRise)));
        lean = c.bloomLean * Easing.outCubic(saturate((since - c.bloomDelay) / Math.max(0.05, c.drainTime * g.lifetime * 0.7)));
      }
      const foot = this._foot[i].copy(_focus).addScaledVector(_radial, ring);
      foot.y = -h * (1 - rise) - sink * (h + 0.5);
      // Lean outward: the axis tips from up toward the radial.
      this._axis[i].set(_radial.x * Math.sin(lean), Math.cos(lean), _radial.z * Math.sin(lean));
      this._tall[i] = h;
      _y.copy(this._axis[i]);
      _z.copy(_radial).addScaledVector(_y, -_radial.dot(_y)).normalize();
      _x.crossVectors(_y, _z);
      const w = c.columnWidth * (0.9 + 0.2 * dice(this._seed, i, 3));
      _m.makeBasis(_x, _y, _z).scale(_s.set(w, h, w)).setPosition(foot);
      this.posts.setMatrixAt(i, _m);
    }
    this.posts.count = n;
    this.posts.instanceMatrix.needsUpdate = true;
    const standing = n > 0 && (committed || this.u > 0.02) && sink < 0.999;
    this.posts.visible = standing;
    const heat = (committed ? 1 + c.latticeFlash * flash : 0.5) * (1 - sink * 0.5);
    this.postMaterial.userData.sync(committed ? 1 - c.drainLight * drain : 1, heat);

    // Bars: two cross-braces and a top ring per bay, locking in after their posts stand.
    let k = 0;
    if (committed && n > 1) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const lock = Easing.outCubic(saturate((since - (i + 1) * c.columnStagger - c.columnRise - c.strutDelay) / 0.16));
        if (lock <= 0.001) continue;
        for (let b = 0; b < 3; b++) {
          const f0 = b === 0 ? c.strutLow : c.strutHigh;
          const f1 = b === 1 ? c.strutLow : c.strutHigh;
          this._postPoint(i, f0, _a);
          this._postPoint(j, f1, _b);
          _y.subVectors(_b, _a);
          const len = _y.length() * lock;
          if (len < 0.01) continue;
          _y.normalize();
          _z.copy(_a).sub(_focus).setY(0);
          _z.addScaledVector(_y, -_z.dot(_y));
          if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1);
          _z.normalize();
          _x.crossVectors(_y, _z);
          _m.makeBasis(_x, _y, _z).scale(_s.set(c.strutWidth, len, c.strutWidth)).setPosition(_a);
          this.struts.setMatrixAt(k++, _m);
        }
      }
    }
    this.struts.count = k;
    this.struts.instanceMatrix.needsUpdate = true;
    this.struts.visible = k > 0 && sink < 0.999;
    this.strutMaterial.userData.sync(committed ? 1 - c.drainLight * drain * 0.8 : 1, heat * 0.85);

    // Crowns: petals hinged at each post top, a closed bud until the bloom bursts them open.
    const blades = Math.max(0, Math.min(MAX_BLADES, Math.round(c.bloomBlades)));
    let q = 0;
    for (let i = 0; i < n && blades > 0; i++) {
      const open = committed ? Easing.outBack(saturate((since - c.bloomDelay - i * c.columnStagger) / Math.max(0.02, c.bloomTime))) : 0;
      const theta = (0.14 + (c.bloomAngle - 0.14) * open) * (1 - 0.7 * sink);
      const spin = this._seed * 3 + i + (committed ? c.bloomSpin * g.animationSpeed * Math.max(0, since - c.bloomDelay) : 0);
      this._postPoint(i, 0.95, _a);
      const L = c.bladeLength * fit * (committed ? 0.75 + 0.25 * open : 0.6) * (1 - sink * 0.5);
      for (let b = 0; b < blades; b++) {
        const phi = (b / blades) * TAU + spin;
        // The petal's outward direction, square to the post's axis.
        _radial.set(Math.cos(phi), 0, Math.sin(phi));
        _radial.addScaledVector(this._axis[i], -_radial.dot(this._axis[i])).normalize();
        _y.copy(this._axis[i]).multiplyScalar(Math.cos(theta)).addScaledVector(_radial, Math.sin(theta)).normalize();
        _z.copy(_radial).addScaledVector(_y, -_radial.dot(_y)).normalize();
        _x.crossVectors(_y, _z);
        const wide = c.bladeWidth * (0.9 + 0.2 * dice(this._seed, i * 8 + b, 6));
        _m.makeBasis(_x, _y, _z).scale(_s.set(wide, L, wide)).setPosition(_a);
        this.blades.setMatrixAt(q++, _m);
      }
    }
    this.blades.count = q;
    this.blades.instanceMatrix.needsUpdate = true;
    this.blades.visible = standing && q > 0;
    // The petals keep their light longest: they drain last.
    this.bladeMaterial.userData.sync(committed ? 1 - c.drainLight * drain * 0.55 : 1, (committed ? 1 + c.latticeFlash * 1.5 * flash : 0.6) * (1 - sink * 0.5));

    // Travel stakes: small posts springing up along the line from the hand to the circle.
    const stakes = Math.max(0, Math.min(MAX_STAKES, Math.round(c.stakeCount)));
    const start = Math.min(c.handForward + c.stakeStart, this.length * 0.5);
    const end = Math.max(start + 0.1, this.length - R * 1.05);
    let sCount = 0;
    for (let i = 0; i < stakes; i++) {
      const d = stakes > 1 ? start + ((end - start) * i) / (stakes - 1) : start;
      if (this._stakeAge[i] < 0 && this.front >= d) {
        this._stakeAge[i] = 0;
        this._stakeSpark(d);
      } else if (this._stakeAge[i] >= 0) this._stakeAge[i] += dt;
      const t = this._stakeAge[i];
      if (t < 0) continue;
      const up = Easing.outBack(saturate(t / 0.12)) * (1 - Easing.inCubic(saturate((t - c.stakeLife) / 0.25)));
      if (up <= 0.001) continue;
      const h = c.stakeHeight * (0.8 + 0.4 * dice(this._seed, i, 9));
      this.pointAt(d / Math.max(0.1, this.length), _a);
      // Stakes stand in two staggered files either side of the line (a lattice fence), never on the aim itself.
      _a.addScaledVector(this.side, (i % 2 === 0 ? 1 : -1) * c.stakeSide * (0.85 + 0.3 * dice(this._seed, i, 10)));
      _a.y = -h * (1 - up);
      _y.copy(this.direction).multiplyScalar(0.18).add(_up).normalize();
      _z.copy(this.side);
      _x.crossVectors(_y, _z);
      _m.makeBasis(_x, _y, _z).scale(_s.set(c.columnWidth * 0.75, h, c.columnWidth * 0.75)).setPosition(_a);
      this.stakes.setMatrixAt(sCount++, _m);
    }
    this.stakes.count = sCount;
    this.stakes.instanceMatrix.needsUpdate = true;
    this.stakes.visible = sCount > 0;
    this.stakeMaterial.userData.sync(1, 1.1);

    // The pool of light on the circle.
    let reach;
    let erode = 0;
    let wave = 0;
    let fheat;
    if (!committed) {
      reach = c.floorTelegraph * Easing.outCubic(saturate(this.u * 1.3 - 0.2));
      fheat = 0.45;
    } else {
      reach = Math.max(c.floorTelegraph, Easing.outCubic(saturate(since / Math.max(0.05, c.groundLand))));
      wave = saturate((since - c.bloomDelay) / Math.max(0.05, c.floorWave)) * 1.3;
      fheat = (0.95 + 0.35 * flash) * (1 - 0.4 * drain) * (1 - sink * 0.4);
      erode = fadeT > 1.7 ? saturate((fadeT - 1.7) / 0.3) : 0;
    }
    this.floor.position.copy(_focus).setY(0.03);
    this.floor.scale.set(R * c.floorReach, R * c.floorReach, 1);
    this.floorMaterial.userData.sync(this._seed, reach, fheat, wave, erode, c.latticeRing / Math.max(0.2, c.floorReach));
    this.floor.visible = c.floorOpacity > 0.01 && reach > 0.01 && erode < 0.99;
  }

  /** A stake springs: a spray of sparks up off its foot. */
  _stakeSpark(d) {
    const c = settings[ID];
    const n = Math.round(c.handSparks * 0.25 * settings.global.particleCount);
    if (n <= 0) return;
    this.pointAt(d / Math.max(0.1, this.length), _pos).setY(0.2);
    _dir.copy(this.direction).multiplyScalar(0.3).add(_up).normalize();
    this._fillEmit(_pos, 0.15, _dir, c.streakSpeed * 0.8, 0.45, 0.06, c.streakLife, 2);
    this.streaks.emit(n, _emit);
  }

  /** The crowns burst: sparks thrown out and up off every post top. */
  _bloomBurst() {
    const c = settings[ID];
    const g = settings.global;
    const n = Math.max(0, Math.min(MAX_POSTS, Math.round(c.latticeColumns)));
    const per = Math.round(c.bloomSparks * g.particleCount * g.explosionIntensity);
    if (per <= 0) return;
    this.pointAt(1, _focus);
    for (let i = 0; i < n; i++) {
      this._postPoint(i, 0.98, _pos);
      _dir.copy(_pos).sub(_focus).setY(0).normalize().multiplyScalar(0.8).add(_up).normalize();
      this._fillEmit(_pos, 0.2, _dir, c.streakSpeed * 1.1, 0.75, 0.07, c.streakLife * 1.3, 2);
      this.streaks.emit(per, _emit);
    }
  }

  /** Motes shed off the open crowns through the linger. */
  _crownMotes(dt, strength) {
    const c = settings[ID];
    const g = settings.global;
    const n = Math.round(this.crownEmitter.tick(dt, c.crownMotes * strength) * g.particleCount);
    const posts = this.posts.count;
    if (n <= 0 || posts === 0) return;
    for (let k = 0; k < n; k++) {
      const i = Math.floor(Math.random() * posts);
      this._postPoint(i, 1, _pos);
      _pos.y += c.bladeLength * 0.4;
      _dir.set((Math.random() - 0.5) * 0.8, 1, (Math.random() - 0.5) * 0.8);
      this._fillEmit(_pos, c.bladeLength * 0.5, _dir, c.moteSpeed, 0.6, 0.08, c.moteLife, 1);
      this.motes.emit(1, _emit);
    }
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

  createParticles() {
    const particles = this.ctx.particles;
    this.dust = particles.get('latticeflare.dust', {
      capacity: 900,
      shape: ParticleShape.SMOKE,
      additive: false,
      curl: true,
      softFade: 0.65
    });
    this.streaks = particles.get('latticeflare.streak', {
      capacity: 1200,
      shape: ParticleShape.SOFT,
      additive: true,
      stretch: true,
      softFade: 0.2
    });
    this.chips = particles.get('latticeflare.chip', {
      capacity: 500,
      shape: ParticleShape.CHIP,
      additive: false,
      lit: true,
      softFade: 0.15
    });
    this.motes = particles.get('latticeflare.mote', {
      capacity: 600,
      shape: ParticleShape.SOFT,
      additive: true,
      softFade: 0.2
    });
    this.dustEmitter = new RateEmitter();
    this.streakEmitter = new RateEmitter();
    this.chipEmitter = new RateEmitter();
    this.moteEmitter = new RateEmitter();
  }

  get impactDuration() {
    return Math.max(0.05, settings[ID].impactTime * settings.global.lifetime);
  }

  get fadeDuration() {
    return Math.max(0.1, settings[ID].fadeTime * settings.global.lifetime);
  }

  lightShimmer() {
    const f = settings[ID].lightFlicker;
    return 1 - f + f * Math.sin(this.age * 11.00);
  }

  onSpawn() {
    this._seed = Math.random() * 10;
    this._spin = Math.random() * Math.PI * 2;
    this._hits = 0;
    this._echoed = false;
    this._settled = false;
    this._struck.length = 0;
    this._carried.length = 0;
    for (let i = 0; i < this._parts.length; i++) this._parts[i].armed = true;
    this.dustEmitter.reset();
    this.streakEmitter.reset();
    this.chipEmitter.reset();
    this.moteEmitter.reset();
    this.detail.reseed(this._seed);
    this.detail.hide();
    this.rig.hide();
    this.radiance.hide();
    this.body.visible = false;
    this.voice.visible = false;
    this.lens.visible = false;
    this.ground.visible = false;
    this._since = -1;
    this._bloomed = false;
    this._stakeAge.fill(-1);
    this.crownEmitter.reset();
    for (const m of [this.posts, this.blades, this.struts, this.stakes]) {
      m.count = 0;
      m.visible = false;
    }
    this.floor.visible = false;
    this._releaseMarks();
    this._palette();
    this._hand();
    if (ZONE) this._telegraph();
  }

  /** The cast leaves the fist: a small flare, a spray of sparks along the aim, motes left hanging. */
  _hand() {
    const c = settings[ID];
    const g = settings.global;
    _pos.copy(this.origin).addScaledVector(this.direction, c.handForward).addScaledVector(this.side, c.handSide);
    _pos.y = c.handHeight;
    if (c.handFlare > 0.01) {
      this.ctx.bursts.spawn(BurstMode.AIR, _pos, {
        radius: 0.05,
        endRadius: c.handFlare,
        life: 0.22,
        intensity: 0.6,
        opacity: 0.4 * g.opacity,
        squash: 1,
        colorA: getColor(c.colorBurstA),
        colorB: getColor(c.colorBurstB),
        colorC: getColor(c.colorBurstC)
      });
    }
    const sparks = Math.round(c.handSparks * g.particleCount);
    if (sparks > 0) {
      this._fillEmit(_pos, 0.08, this.direction, c.streakSpeed * 1.2, 0.5, 0.06, c.streakLife * 0.8, 2);
      this.streaks.emit(sparks, _emit);
    }
    const motes = Math.round(c.handMotes * g.particleCount);
    if (motes > 0) {
      this._fillEmit(_pos, 0.15, _up, c.moteSpeed * 0.5, 0.9, 0.08, c.moteLife, 1);
      this.motes.emit(motes, _emit);
    }
  }

  _focusPoint(out) {
    if (ZONE) return this.pointAt(1, out);
    return this.pointAt(this.u, out);
  }

  _aim(out) {
    this._focusPoint(out);
    if (OFFSET) out.addScaledVector(this.side, settings[ID].thickness * 4);
    return out;
  }

  _pose(committed, fadeT) {
    const u = this.u;
    const rise = committed ? 1 : Easing.outCubic(saturate(u));
    const beat = committed ? Easing.outCubic(saturate(fadeT < 1 ? fadeT : 1)) : 0;
    let grow;
    let open;
    let along;
    along = 1; grow = rise; open = beat;
    let dissolve = 0;
    if (committed && fadeT >= 1) dissolve = saturate((fadeT - 1) * 1.15);
    else if (DISSOLVE_TRAVEL && !committed) dissolve = saturate(u * 0.55);
    const fade = committed && fadeT >= 1 ? 1 - (fadeT - 1) : 1;
    const phrase = committed ? (fadeT < 1 ? 1 : 2) : 0;
    this._groundPose(committed, fadeT);
    this._write(open, grow, along, dissolve, fade, phrase);
  }

  /**
   * The floor's own clock. Before the beat a zone shows its footprint faintly
   * and a line lays its strip behind the head; on the beat the field lands out
   * to the rim over `groundLand` seconds (a line's strip is already down),
   * hot; it cools through the fade and breaks up over its last stretch. The
   * residue decal outlives it.
   */
  _groundPose(committed, fadeT) {
    const c = settings[ID];
    const st = this._state;
    if (!committed) {
      st.land = 0;
      st.pre = c.groundTelegraph * saturate(this.u * 1.4);
      st.heat = 0;
      st.erode = 0;
      return;
    }
    const since = fadeT < 1 ? fadeT * this.impactDuration : this.impactDuration + (fadeT - 1) * this.fadeDuration;
    const landed = saturate(since / Math.max(0.05, c.groundLand));
    st.land = 1.25 * Easing.outCubic(landed);
    st.pre = c.groundTelegraph * (1 - landed);
    st.heat = fadeT < 1 ? 1 - 0.3 * fadeT : 0.7 * (1 - saturate((fadeT - 1) * 1.5));
    st.erode = fadeT < 1 ? 0 : saturate((fadeT - 1.4) / 0.6);
  }

  _write(open, grow, along, dissolve, fade, phrase) {
    const c = settings[ID];
    const g = settings.global;
    const st = this._state;
    this._focusPoint(_focus);
    st.center.copy(_focus);
    st.origin.copy(this.origin);
    st.dir.copy(this.direction);
    st.side.copy(this.side);
    st.radius = ZONE ? Math.max(0.2, c.zoneRadius) : Math.max(0.2, c.sweep);
    st.length = Math.max(0.2, this.length);
    st.height = c.height * g.shaderIntensity;
    st.thickness = c.thickness;
    st.count = Math.max(1, c.count);
    st.spin = this._spin;
    st.voiceSpin = this._spin * (COUNTER ? -1.35 : 1);
    st.open = open * (0.35 + Math.max(0, c.lean));
    st.beat = open;
    st.grow = grow;
    st.along = along;
    st.seed = this._seed;
    st.fade = fade;
    st.dissolve = dissolve;
    st.phrase = phrase;
    st.foot = ZONE ? c.zoneRadius * 2 : Math.max(0.4, this.front);
    st.footWidth = ZONE ? c.zoneRadius * 2 : c.groundWidth;
    // A zone's field sits on the circle; a line's covers the strip already crossed.
    if (ZONE) st.groundCenter.copy(_focus);
    else st.groundCenter.copy(this.origin).addScaledVector(this.direction, st.foot * 0.5);
    st.pulse = 1 + c.bodyPulse * Math.sin(this.age * c.bodyPulseRate);
    this.bodyMaterial.userData.sync(st);
    this.lensMaterial.userData.sync(st);
    this.groundMaterial.userData.sync(st);
    this.voiceMaterial.userData.sync(st);
    this.detailMaterial.userData.sync(st);
    this.heroMaterial.userData.sync(st);
    this.radiance.update(st, c, g);
    this.detail.update(TWIST, ZONE, st, c, this.age);
    this.rig.update(st, c, this.age);
    const show = fade > 0.02 && (grow > 0.02 || open > 0.02);
    this.body.visible = show && c.bodyOpacity > 0.01;
    this.voice.visible = show && c.voiceOpacity > 0.01;
    this.lens.visible = show && c.lensWarp > 0.01;
    this.ground.visible = c.groundOpacity > 0.01 && st.erode < 0.99 && (st.land > 0.001 || st.pre > 0.01);
    this.position.copy(_focus);
    this.position.y = c.height * 0.45;
  }

  _palette() {
    const c = settings[ID];
    const g = settings.global;
    const sync = (p, a, b, cc, d, size, glow, grav) => {
      p.setGradient(getColor(a), getColor(b), getColor(cc), getColor(d));
      p.uniforms.uSizeScale.value = size * g.particleSize * 7;
      p.uniforms.uLifeScale.value = g.particleLifetime;
      p.uniforms.uSpeedScale.value = g.particleSpeed;
      p.uniforms.uOpacity.value = g.opacity;
      p.uniforms.uGlow.value = glow;
      p.uniforms.uGravity.value.set(0, grav, 0);
    };
    sync(this.dust, c.colorDustA, c.colorDustB, c.colorDustC, c.colorDustD, c.dustSize, 1, 0.4);
    this.dust.uniforms.uOpacity.value = c.dustOpacity * g.opacity;
    sync(this.streaks, c.colorStreakA, c.colorStreakB, c.colorStreakC, c.colorStreakD, c.streakSize, 2 * g.glow, 0);
    this.streaks.uniforms.uStretch.value = c.streakStretch;
    sync(this.motes, c.colorMoteA, c.colorMoteB, c.colorMoteC, c.colorMoteD, c.moteSize, 1.6 * g.glow, 0.5);
    this.motes.uniforms.uOpacity.value = 0.9 * g.opacity;
    sync(this.chips, c.colorChipA, c.colorChipB, c.colorChipC, c.colorChipD, c.chipSize, 1, 2.5);
  }

  _fillEmit(position, radius, direction, speed, spread, size, life, spin) {
    _emit.position = position;
    _emit.radius = radius;
    _emit.direction = direction;
    _emit.speed = speed;
    _emit.speedVariance = 0.4;
    _emit.spread = spread;
    _emit.inherit = null;
    _emit.anchor = null;
    _emit.size = size;
    _emit.sizeVariance = 0.5;
    _emit.life = life;
    _emit.lifeVariance = 0.35;
    _emit.spin = spin;
    _emit.tint = null;
    _emit.time = frame.uTime.value;
  }

  _shed(dt, strength) {
    const c = settings[ID];
    const g = settings.global;
    this._focusPoint(_end);
    const dustN = Math.round(this.dustEmitter.tick(dt, c.dustRate * strength) * g.particleCount);
    if (dustN > 0) {
      this._fillEmit(_end, ZONE ? c.zoneRadius * 0.35 : 0.3, _dir, c.dustSpeed, 0.45, 0.45, c.dustLife, 0.4);
      for (let i = 0; i < dustN; i++) {
        const ang = this._spin + i * 0.7;
        _dir.set(Math.cos(ang) * 0.2, 1.6, Math.sin(ang) * 0.2);
        _emit.direction = _dir;
        this.dust.emit(1, _emit);
      }
    }
    const streakN = Math.round(this.streakEmitter.tick(dt, c.streakRate * strength) * g.particleCount);
    if (streakN > 0) {
      this._fillEmit(_end, 0.2, _dir, c.streakSpeed, 0.22, 0.08, c.streakLife, 2);
      for (let i = 0; i < streakN; i++) {
        const ang = this._spin * 1.7 + i;
        _dir.set(0, 1.8, 0);
        _emit.direction = _dir;
        this.streaks.emit(1, _emit);
      }
    }
    const chipN = Math.round(this.chipEmitter.tick(dt, c.chipRate * strength) * g.particleCount);
    if (chipN > 0) {
      this._fillEmit(_end, 0.16, _dir, c.chipSpeed, 0.4, 0.08, c.chipLife, 6);
      for (let i = 0; i < chipN; i++) {
        const ang = this._spin + i * 1.3;
        _dir.set(Math.cos(ang), 0.7, Math.sin(ang));
        _emit.direction = _dir;
        this.chips.emit(1, _emit);
      }
    }
    this._motes(dt, strength);
  }

  /** Motes drift off whichever detail pieces are standing. */
  _motes(dt, strength) {
    const c = settings[ID];
    const g = settings.global;
    const n = Math.round(this.moteEmitter.tick(dt, c.moteRate * strength * (this.detail.live / Math.max(1, c.detailCount))) * g.particleCount);
    if (n <= 0) return;
    const count = Math.round(c.detailCount);
    for (let k = 0; k < n; k++) {
      const pick = Math.floor(Math.random() * count);
      if (!this.detail.pointOf(pick, _pos)) continue;
      _dir.set((Math.random() - 0.5) * 0.6, 1, (Math.random() - 0.5) * 0.6);
      this._fillEmit(_pos, 0.12, _dir, c.moteSpeed, 0.5, 0.08, c.moteLife, 1);
      this.motes.emit(1, _emit);
    }
  }

  _already(dummy) {
    for (let i = 0; i < this._struck.length; i++) if (this._struck[i] === dummy) return true;
    return false;
  }

  _remember(dummy) {
    if (this._struck.length < 24) this._struck.push(dummy);
    if (CARRY !== 'none' && this._carried.length < 16) this._carried.push(dummy);
    this._hits++;
    this._mark(dummy);
  }

  /** Start a felled body wearing the element. */
  _mark(dummy) {
    if (this._markCount >= MAX_MARKS) return;
    const slot = this._marks[this._markCount++];
    slot.dummy = dummy;
    slot.time = 0;
    slot.emitter.reset();
  }

  /** Stain the marked bodies toward the element's look and keep them shedding. */
  _updateMarks(dt) {
    if (this._markCount === 0) return;
    const c = settings[ID];
    const g = settings.global;
    const look = this._look;
    look.color = c.colorMarkBody;
    look.rimColor = c.colorMarkRim;
    look.rimEmissive = c.markRimGlow;
    look.edgeColor = c.colorMarkEdge;
    look.edgeEmissive = c.markEdgeGlow;
    look.edgeWidth = c.markEdgeWidth;
    for (let i = 0; i < this._markCount; i++) {
      const slot = this._marks[i];
      const dummy = slot.dummy;
      if (!dummy || dummy.finished) continue;
      slot.time += dt;
      dummy.corrode(saturate(slot.time / Math.max(0.02, c.markTime)) * c.markAmount, look);
      const left = 1 - saturate(slot.time / Math.max(0.05, c.markLife * g.lifetime));
      if (left <= 0) continue;
      const n = Math.round(slot.emitter.tick(dt, c.markMotes * left) * g.particleCount);
      if (n <= 0) continue;
      const at = dummy.bodyPoint?.(_body) ?? _body.copy(dummy.position).setY(0.9);
      this._fillEmit(at, 0.3, _up, c.moteSpeed, 0.7, 0.08, c.moteLife, 1);
      this.motes.emit(n, _emit);
    }
  }

  _releaseMarks() {
    for (let i = 0; i < this._markCount; i++) this._marks[i].dummy = null;
    this._markCount = 0;
  }


  _killDir(dummy) {
    this._aim(_focus);
    _dir.set(dummy.position.x - _focus.x, 0, dummy.position.z - _focus.z);
    if (_dir.lengthSq() < 1e-4) _dir.copy(this.direction);
    else _dir.normalize();
    
    
  }

  _blow(dummy, mode) {
    const c = settings[ID];
    const g = settings.global;
    if (mode && mode !== HIT) this._killEcho(dummy, mode);
    else this._killDir(dummy);
    this._force.impulse = c.hitImpulse * g.explosionIntensity;
    this._force.lift = c.hitLift * g.explosionIntensity * LIFT;
    if (mode === 'up') this._force.lift *= 1.4;
    this._force.spin = c.hitSpin;
    if (dummy.kill(_dir.x, _dir.z, this._force, SLICE || mode === 'swing')) this._remember(dummy);
  }

  _killEcho(dummy, mode) {
    this._aim(_focus);
    if (mode === 'up') {
      _dir.copy(this.direction).multiplyScalar(0.2);
      return;
    }
    _dir.set(dummy.position.x - _focus.x, 0, dummy.position.z - _focus.z);
    if (_dir.lengthSq() < 1e-4) _dir.copy(this.direction);
    else _dir.normalize();
    if (mode === 'in') _dir.multiplyScalar(-1);
    if (mode === 'tangent') {
      const x = _dir.x;
      _dir.set(-_dir.z, 0, x);
    }
  }

  _gather(x, z, radius, mode) {
    const field = this.ctx.dummies;
    if (!field?.findTargets) return;
    const found = field.findTargets(x, z, radius, this._found);
    for (let i = 0; i < found.length; i++) {
      const dummy = found[i];
      if (this._already(dummy)) continue;
      this._blow(dummy, mode);
    }
    this._found.length = 0;
  }


  _head(i, n) {
    return saturate(this.u * n - i);
  }

  _partPoint(i, n, out) {
    const c = settings[ID];
    const lane = ((i + 0.5) / n - 0.5) * 2 * c.sweep;
    const s = (i + 0.5) / n;
    return this.pointAt(s, out).addScaledVector(this.side, lane);
  }

  _strikeParts(forceAll) {
    const c = settings[ID];
    const n = Math.max(1, Math.min(12, Math.round(c.count)));
    for (let i = 0; i < n; i++) {
      if (!forceAll && this._head(i, n) < 0.98) continue;
      if (!this._parts[i].armed) continue;
      this._parts[i].armed = false;
      this._partPoint(i, n, _end);
      this._gather(_end.x, _end.z, Math.max(0.45, c.thickness * 4 + 0.5));
    }
  }

  _strike(forceAll) {
    const c = settings[ID];
    if (WHEN === 'part') {
      this._strikeParts(forceAll);
      return;
    }
    if (WHEN === 'late' && this.u < 0.42 && !forceAll) return;
    this._aim(_end);
    const reach = ZONE ? Math.max(c.zoneRadius, c.hitRadius) : Math.max(0.35, c.hitRadius);
    this._gather(_end.x, _end.z, reach);
  }

  _echo() {
    if (!ECHO) return;
    const c = settings[ID];
    this._aim(_end);
    const reach = (ZONE ? Math.max(c.zoneRadius, c.hitRadius) : c.hitRadius) * 1.15;
    this._gather(_end.x, _end.z, reach, ECHO);
    this.ctx.flash.trigger(getColor(c.colorFlash), c.impactFlash * 0.45 * settings.global.explosionIntensity);
    this.ctx.shake.add(c.impactShake * 0.4 * settings.global.cameraShake, 6, 16);
  }

  _drag(dt, fade) {
    if (CARRY === 'none' || fade <= 0.02) return;
    const c = settings[ID];
    this._focusPoint(_focus);
    const grab = saturate(6 * dt) * fade;
    for (let i = this._carried.length - 1; i >= 0; i--) {
      const dummy = this._carried[i];
      if (!dummy || dummy.finished || dummy.alive) {
        dummy?.release?.();
        this._carried.splice(i, 1);
        continue;
      }
      const at = dummy.bodyPoint ? dummy.bodyPoint(_pos) : dummy.position;
      if (!at) continue;
      const dx = _focus.x - at.x;
      const dz = _focus.z - at.z;
      const d = Math.max(0.2, Math.hypot(dx, dz));
      const inward = CARRY === 'in' ? 1 : CARRY === 'out' ? -1 : 0.25;
      const spin = CARRY === 'orbit' ? 4.2 : 1.15;
      const lift = CARRY === 'up' ? 7 : 1.3;
      this._flow.vx = (dx / d) * inward * 6 * c.sweep + (-dz / d) * spin;
      this._flow.vz = (dz / d) * inward * 6 * c.sweep + (dx / d) * spin;
      this._flow.vy = lift * fade;
      dummy.carry(this._field, grab, grab, CARRY === 'up' ? 0.35 : 0);
    }
  }

  _telegraph() {
    const c = settings[ID];
    this.pointAt(1, _end);
    this.ctx.decals.spawn(DecalType.DUSTRING, _end, {
      radius: Math.max(0.4, c.zoneRadius) * 0.85,
      life: Math.max(0.4, c.shockLife),
      width: 0.05,
      intensity: 0.45,
      colorA: getColor(c.colorShockA),
      colorB: getColor(c.colorShockB),
      height: 0.02
    });
  }

  /**
   * The beat lands as a hit, not a pop: shake, flash and a light punch, a
   * burst, real fragments thrown up and out with dust rolled along
   * the floor, and a filled residue decal sized to the circle that stays on the
   * floor after the cast is gone. The thin shock ring is only a trace now (`shockRing`).
   */
  _beat() {
    const c = settings[ID];
    const g = settings.global;
    const power = g.explosionIntensity;
    this._aim(_end);
    this.ctx.shake.add(c.impactShake * power * g.cameraShake, 4, 18);
    this.ctx.flash.trigger(getColor(c.colorFlash), c.impactFlash * power);
    this.lightBoost = c.impactLight * power;
    if (c.burstOpacity > 0.01) {
      this.ctx.bursts.spawn(BurstMode.AIR, _pos.copy(_end).setY(Math.max(0.4, c.height * 0.35)), {
        radius: 0.35,
        endRadius: c.burstRadius * power,
        life: c.burstLife,
        intensity: 0.85,
        opacity: c.burstOpacity * g.opacity,
        squash: 0.38,
        colorA: getColor(c.colorBurstA),
        colorB: getColor(c.colorBurstB),
        colorC: getColor(c.colorBurstC)
      });
    }
    this._debris(_end);
    this.ctx.decals.spawn(DecalType.SCORCH, _end, {
      radius: Math.max(0.5, c.zoneRadius * c.groundStainReach) * power,
      life: c.groundLife * g.lifetime,
      width: 0.8,
      intensity: c.groundStain,
      colorA: getColor(c.colorGroundStain),
      colorB: getColor(c.colorGroundA),
      height: 0.025
    });
    if (c.shockRing > 0.01) {
      this.ctx.decals.spawn(DecalType.SHOCKWAVE, _end, {
        radius: c.shockRadius * 0.8,
        life: c.shockLife * 0.75,
        width: 0.08,
        intensity: 0.85 * c.shockRing,
        colorA: getColor(c.colorShockB),
        colorB: getColor(c.colorShockA),
        height: 0.03
      });
    }
  }

  /** Fragments thrown up and out of the strike, and dust rolled out along the floor. */
  _debris(at) {
    const c = settings[ID];
    const g = settings.global;
    const spread = ZONE ? c.zoneRadius * 0.4 : 0.5;
    _pos.copy(at).setY(0.15);
    const chips = Math.round(c.impactChips * g.particleCount * g.explosionIntensity);
    if (chips > 0) {
      this._fillEmit(_pos, spread, _up, c.chipSpeed * 1.5, 0.8, c.chipSize * 1.4, c.chipLife * 1.3, 8);
      this.chips.emit(chips, _emit);
    }
    const dust = Math.round(c.impactDust * g.particleCount);
    for (let i = 0; i < dust; i++) {
      const ang = (i / Math.max(1, dust)) * Math.PI * 2 + this._spin;
      _dir.set(Math.cos(ang), 0.12, Math.sin(ang));
      this._fillEmit(_pos, spread * 0.6, _dir, c.dustSpeed * 1.8, 0.25, 0.6, c.dustLife * 1.4, 0.4);
      this.dust.emit(1, _emit);
    }
  }

  /** The smaller second beat: a low dust roll settling over the field, a thud and a last flare of light. */
  _aftershock() {
    const c = settings[ID];
    const g = settings.global;
    const power = g.explosionIntensity;
    this._aim(_end);
    this.ctx.shake.add(c.aftershockShake * power * g.cameraShake, 3, 12);
    this.lightBoost += c.aftershockLight * power;
    this.ctx.decals.spawn(DecalType.DUSTRING, _end, {
      radius: c.aftershockRadius * power,
      life: c.aftershockLife,
      width: 0.06,
      intensity: 0.55,
      colorA: getColor(c.colorGroundB),
      colorB: getColor(c.colorGroundA),
      height: 0.03
    });
  }

  onTravel(dt) {
    const c = settings[ID];
    const g = settings.global;
    this._spin += dt * c.spinSpeed * g.animationSpeed;
    this._pose(false, 0);
    this._palette();
    this._shed(dt, 0.35 + 0.65 * this._state.grow);
    this._lattice(dt, -1);
    if (WHEN === 'travel' || WHEN === 'part' || WHEN === 'late') this._strike(false);
    this._updateMarks(dt);
    this.ctx.shake.rumble(0.035 * c.impactShake * g.cameraShake, dt);
  }

  onImpact() {
    this._beat();
    this._since = 0;
    if (WHEN === 'commit' || WHEN === 'part') this._strike(true);
  }

  onFade(dt, t) {
    const c = settings[ID];
    const g = settings.global;
    const fade = t < 1 ? 1 : 1 - (t - 1);
    this._spin += dt * c.spinSpeed * g.animationSpeed * 0.40;
    this._pose(true, t);
    this._palette();
    this._shed(dt, fade * 0.7);
    this._lattice(dt, t);
    if (!this._bloomed && this._since >= c.bloomDelay) {
      this._bloomed = true;
      this._bloomBurst();
    }
    this._crownMotes(dt, this._bloomed && t < c.sinkFrom ? 1 : 0);
    if (WHEN === 'return') this._strike(false);
    if (!this._settled && t > c.aftershockAt) {
      this._settled = true;
      this._aftershock();
    }
    if (ECHO && !this._echoed && t > 1.08) {
      this._echoed = true;
      this._echo();
    }
    this._drag(dt, fade);
    this._updateMarks(dt);
  }

  onDestroy() {
    this._releaseMarks();
    for (let i = 0; i < this._carried.length; i++) this._carried[i].release?.();
    this._carried.length = 0;
    this.body.visible = false;
    this.voice.visible = false;
    this.lens.visible = false;
    this.ground.visible = false;
    this.detail.hide();
    this.rig.hide();
    this.radiance.hide();
    for (const m of [this.posts, this.blades, this.struts, this.stakes]) m.visible = false;
    this.floor.visible = false;
  }

  dispose() {
    this.postGeometry.dispose();
    this.bladeGeometry.dispose();
    this.strutGeometry.dispose();
    this.postMaterial.dispose();
    this.bladeMaterial.dispose();
    this.strutMaterial.dispose();
    this.stakeMaterial.dispose();
    this.floorGeometry.dispose();
    this.floorMaterial.dispose();
    for (const m of [this.posts, this.blades, this.struts, this.stakes]) m.dispose();
    this.detail.dispose();
    this.rig.dispose();
    this.detailMaterial.dispose();
    this.heroMaterial.dispose();
    this.bodyGeometry.dispose();
    this.voiceGeometry.dispose();
    this.groundGeometry.dispose();
    this.bodyMaterial.dispose();
    this.lensMaterial.dispose();
    this.groundMaterial.dispose();
    this.voiceMaterial.dispose();
    this.radiance.dispose();
    super.dispose();
  }
}

export function buildEditor(gui, c, Editor) {
  const folder = gui.addFolder('Lattice Flare');
  const R = Editor.range;

  const cast = folder.addFolder('The cast');
  R(cast, c, 'range', 4, 40, 0.1, 'max range');
  R(cast, c, 'minRange', 0, 12, 0.1, 'min range');
  R(cast, c, 'speed', 2, 60, 0.5, 'travel (m/s)');
  R(cast, c, 'cooldown', 0, 8, 0.05, 'cooldown');
  R(cast, c, 'impactTime', 0.05, 3, 0.01, 'impact (s)');
  R(cast, c, 'fadeTime', 0.05, 4, 0.01, 'fade (s)');
  R(cast, c, 'zoneRadius', 0.5, 12, 0.05, 'circle (m)');
  Editor.castAnimation(cast, c);

  const hand = folder.addFolder('0 · Hand');
  R(hand, c, 'handForward', -0.5, 2, 0.01, 'forward (m)');
  R(hand, c, 'handSide', -1, 1, 0.01, 'side (m)');
  R(hand, c, 'handHeight', 0.2, 2.5, 0.01, 'height (m)');
  R(hand, c, 'handFlare', 0, 3, 0.01, 'flare (m)');
  R(hand, c, 'handSparks', 0, 120, 1, 'sparks');
  R(hand, c, 'handMotes', 0, 80, 1, 'motes');

  const shape = folder.addFolder('1 · Shape — topple');
  R(shape, c, 'count', 1, 16, 1, 'count');
  R(shape, c, 'height', 0.2, 10, 0.05, 'height (m)');
  R(shape, c, 'thickness', 0.02, 2, 0.01, 'thickness (m)');
  R(shape, c, 'sweep', 0, 8, 0.05, 'reach');
  R(shape, c, 'lean', 0, 3, 0.01, 'lean');

  const motion = folder.addFolder('2 · Timing');
  R(motion, c, 'spinSpeed', -20, 20, 0.1, 'spin (rad/s)');
  R(motion, c, 'lifetime', 0.1, 5, 0.05, 'hold (s)');

  const look = folder.addFolder('3 · Body');
  R(look, c, 'bodyOpacity', 0, 2, 0.01, 'opacity');
  R(look, c, 'bodyGlow', 0, 4, 0.01, 'body glow');
  R(look, c, 'radiance', 0, 2, 0.01, 'radiance (light shafts)');
  R(look, c, 'edgeGlow', 0, 10, 0.05, 'edge glow');
  R(look, c, 'softFade', 0.01, 2, 0.01, 'soft fade (m)');
  R(look, c, 'bodyPulse', 0, 1, 0.01, 'pulse');
  R(look, c, 'bodyPulseRate', 0, 20, 0.1, 'pulse rate');
  R(look, c, 'lensWarp', 0, 3, 0.01, 'lens warp');
  look.addColor(c, 'colorA').name('edge');
  look.addColor(c, 'colorB').name('core');
  look.addColor(c, 'colorC').name('deep');

  const voice = folder.addFolder('4 · Voice');
  R(voice, c, 'voiceOpacity', 0, 2, 0.01, 'opacity');
  voice.addColor(c, 'colorVoiceA').name('voice');
  voice.addColor(c, 'colorVoiceB').name('voice, hot');

  const floor = folder.addFolder('5 · Ground');
  R(floor, c, 'groundWidth', 0.2, 16, 0.05, 'width (m)');
  R(floor, c, 'groundGlow', 0, 6, 0.05, 'glow');
  R(floor, c, 'groundLife', 0.1, 12, 0.05, 'residue life (s)');
  R(floor, c, 'groundOpacity', 0, 2, 0.01, 'opacity');
  R(floor, c, 'groundHeat', 0, 4, 0.05, 'heat');
  R(floor, c, 'groundCoat', 0, 1, 0.01, 'stain .. coat');
  R(floor, c, 'groundLand', 0.05, 2, 0.01, 'lands in (s)');
  R(floor, c, 'groundTelegraph', 0, 1, 0.01, 'footprint before the beat');
  R(floor, c, 'groundStain', 0, 1.5, 0.01, 'residue');
  R(floor, c, 'groundStainReach', 0.1, 2, 0.01, 'residue reach');
  floor.addColor(c, 'colorGroundA').name('ground');
  floor.addColor(c, 'colorGroundB').name('ground, deep');
  floor.addColor(c, 'colorGroundStain').name('stain');

  const pieces = folder.addFolder('6 · Detail pieces');
  R(pieces, c, 'detailCount', 0, 48, 1, 'count');
  R(pieces, c, 'detailSize', 0.05, 2, 0.01, 'size (m)');
  R(pieces, c, 'detailSizeJitter', 0, 1, 0.01, 'size jitter');
  R(pieces, c, 'detailSpread', 0.1, 2, 0.01, 'spread');
  R(pieces, c, 'detailLift', 0, 8, 0.05, 'lift (m)');
  R(pieces, c, 'detailSpin', -4, 4, 0.05, 'orbit');
  R(pieces, c, 'detailGlow', 0, 6, 0.05, 'rim glow');
  R(pieces, c, 'detailOpacity', 0, 1.5, 0.01, 'opacity');
  R(pieces, c, 'detailSwing', 0, 2.5, 0.01, 'fold');
  R(pieces, c, 'detailEdge', 0, 4, 0.05, 'arris light');
  R(pieces, c, 'detailDeep', 0, 1, 0.01, 'colour depth');
  pieces.addColor(c, 'colorDetailA').name('rim');
  pieces.addColor(c, 'colorDetailB').name('lit');
  pieces.addColor(c, 'colorDetailC').name('shade');

  const hero = folder.addFolder('7 · Hero rig');
  R(hero, c, 'heroSize', 0.2, 8, 0.05, 'size (m)');
  R(hero, c, 'heroReach', 0.1, 1.4, 0.01, 'ring fit');
  R(hero, c, 'heroLift', 0, 8, 0.05, 'travel (m)');
  R(hero, c, 'heroSpin', -4, 4, 0.05, 'turn');
  R(hero, c, 'heroSwing', 0, 2.5, 0.01, 'fold');
  R(hero, c, 'heroGlow', 0, 6, 0.05, 'rim glow');
  R(hero, c, 'heroEdge', 0, 4, 0.05, 'arris light');
  R(hero, c, 'heroOpacity', 0, 1.5, 0.01, 'opacity');
  R(hero, c, 'heroDeep', 0, 1, 0.01, 'colour depth');
  R(hero, c, 'heroMaxHeight', 1, 12, 0.05, 'max height (m)');
  R(hero, c, 'heroFit', 0, 1.5, 0.01, 'fit to circle');
  hero.addColor(c, 'colorHeroA').name('rim');
  hero.addColor(c, 'colorHeroB').name('lit');
  hero.addColor(c, 'colorHeroC').name('shade');

  const parts = folder.addFolder('8 · Shed');
  R(parts, c, 'dustRate', 0, 400, 1, 'dust / s');
  R(parts, c, 'dustSize', 0.02, 2, 0.01, 'dust size');
  R(parts, c, 'dustSpeed', 0, 20, 0.1, 'dust speed');
  R(parts, c, 'dustLife', 0.05, 3, 0.01, 'dust life');
  R(parts, c, 'dustOpacity', 0, 1, 0.01, 'dust opacity');
  Editor.gradient(parts, c, 'colorDust', 'dust colour');
  R(parts, c, 'streakRate', 0, 400, 1, 'shed / s');
  R(parts, c, 'streakSize', 0.005, 0.4, 0.005, 'shed size');
  R(parts, c, 'streakSpeed', 0, 30, 0.1, 'shed speed');
  R(parts, c, 'streakLife', 0.05, 2, 0.01, 'shed life');
  R(parts, c, 'streakStretch', 0, 4, 0.01, 'shed stretch');
  Editor.gradient(parts, c, 'colorStreak', 'shed colour');
  R(parts, c, 'chipRate', 0, 200, 1, 'chips / s');
  R(parts, c, 'chipSize', 0.01, 0.4, 0.005, 'chip size');
  R(parts, c, 'chipSpeed', 0, 20, 0.1, 'chip speed');
  R(parts, c, 'chipLife', 0.05, 3, 0.01, 'chip life');
  Editor.gradient(parts, c, 'colorChip', 'chip colour');

  const motes = folder.addFolder('9 · Motes');
  R(motes, c, 'moteRate', 0, 200, 1, 'motes / s');
  R(motes, c, 'moteSize', 0.01, 0.4, 0.005, 'size');
  R(motes, c, 'moteSpeed', 0, 10, 0.1, 'speed');
  R(motes, c, 'moteLife', 0.1, 4, 0.05, 'life');
  Editor.gradient(motes, c, 'colorMote', 'mote colour');

  const beat = folder.addFolder('10 · The beat');
  R(beat, c, 'impactShake', 0, 2, 0.01, 'camera punch');
  R(beat, c, 'impactFlash', 0, 1, 0.01, 'flash');
  beat.addColor(c, 'colorFlash').name('flash');
  R(beat, c, 'burstRadius', 0, 12, 0.05, 'burst (m)');
  R(beat, c, 'burstLife', 0.05, 3, 0.01, 'burst life');
  R(beat, c, 'burstOpacity', 0, 1.5, 0.01, 'burst opacity');
  R(beat, c, 'impactChips', 0, 200, 1, 'fragments');
  R(beat, c, 'impactDust', 0, 120, 1, 'dust roll');
  beat.addColor(c, 'colorBurstA').name('burst, hot');
  beat.addColor(c, 'colorBurstB').name('burst, body');
  beat.addColor(c, 'colorBurstC').name('burst, deep');
  R(beat, c, 'shockRadius', 0, 16, 0.05, 'decal (m)');
  R(beat, c, 'shockLife', 0.05, 3, 0.01, 'decal life');
  R(beat, c, 'shockRing', 0, 1.5, 0.01, 'shock ring');
  beat.addColor(c, 'colorShockA').name('decal');
  beat.addColor(c, 'colorShockB').name('decal, hot');

  const after = folder.addFolder('11 · Aftershock');
  R(after, c, 'aftershockAt', 1, 1.9, 0.01, 'lands at');
  R(after, c, 'aftershockRadius', 0, 12, 0.05, 'dust roll (m)');
  R(after, c, 'aftershockShake', 0, 2, 0.01, 'camera punch');
  R(after, c, 'aftershockLight', 0, 40, 0.5, 'light punch');
  R(after, c, 'aftershockLife', 0.05, 3, 0.01, 'dust life');

  const bodies = folder.addFolder('12 · Bodies');
  R(bodies, c, 'hitRadius', 0.1, 12, 0.05, 'reach (m)');
  R(bodies, c, 'hitImpulse', 0, 24, 0.1, 'impulse');
  R(bodies, c, 'hitLift', 0, 20, 0.1, 'lift');
  R(bodies, c, 'hitSpin', 0, 8, 0.05, 'spin');

  const mark = folder.addFolder('13 · Mark — seared white');
  R(mark, c, 'markAmount', 0, 1, 0.01, 'stain');
  R(mark, c, 'markTime', 0.02, 3, 0.01, 'sets in (s)');
  R(mark, c, 'markLife', 0, 8, 0.05, 'sheds for (s)');
  R(mark, c, 'markMotes', 0, 120, 1, 'motes / s');
  mark.addColor(c, 'colorMarkBody').name('body');
  mark.addColor(c, 'colorMarkRim').name('rim');
  R(mark, c, 'markRimGlow', 0, 6, 0.05, 'rim glow');
  mark.addColor(c, 'colorMarkEdge').name('edge');
  R(mark, c, 'markEdgeGlow', 0, 8, 0.05, 'edge glow');
  R(mark, c, 'markEdgeWidth', 0, 0.3, 0.005, 'edge width');

  const lattice = folder.addFolder('14 · The lattice');
  R(lattice, c, 'latticeColumns', 0, 12, 1, 'posts');
  R(lattice, c, 'latticeRing', 0.2, 1.3, 0.01, 'ring (× circle)');
  R(lattice, c, 'columnHeight', 0, 6, 0.05, 'post height (m)');
  R(lattice, c, 'columnVary', 0, 1, 0.01, 'height jitter');
  R(lattice, c, 'columnWidth', 0.2, 5, 0.05, 'post girth (× 0.1 m)');
  R(lattice, c, 'columnTease', 0, 0.6, 0.01, 'tips before the beat');
  R(lattice, c, 'columnRise', 0.02, 1.5, 0.01, 'stands in (s)');
  R(lattice, c, 'columnStagger', 0, 0.2, 0.005, 'stagger (s)');
  R(lattice, c, 'strutWidth', 0.02, 0.6, 0.005, 'bar width (m)');
  R(lattice, c, 'strutLow', 0, 1, 0.01, 'braces lock low');
  R(lattice, c, 'strutHigh', 0, 1, 0.01, 'braces lock high');
  R(lattice, c, 'strutDelay', 0, 0.6, 0.01, 'bars lock after (s)');
  R(lattice, c, 'bloomBlades', 0, 8, 1, 'petals per crown');
  R(lattice, c, 'bladeLength', 0.1, 3, 0.05, 'petal length (m)');
  R(lattice, c, 'bladeWidth', 0.2, 4, 0.05, 'petal width (× 0.2 m)');
  R(lattice, c, 'bloomDelay', 0, 1, 0.01, 'bloom after the beat (s)');
  R(lattice, c, 'bloomTime', 0.02, 1.5, 0.01, 'petals open in (s)');
  R(lattice, c, 'bloomAngle', 0.1, 2.2, 0.01, 'petals open (rad)');
  R(lattice, c, 'bloomSpin', -4, 4, 0.05, 'crown turn (rad/s)');
  R(lattice, c, 'bloomLean', 0, 1, 0.01, 'lattice leans out (rad)');
  R(lattice, c, 'bloomSparks', 0, 120, 1, 'sparks per crown');
  R(lattice, c, 'crownMotes', 0, 300, 1, 'crown motes / s');
  R(lattice, c, 'drainTime', 0.2, 5, 0.05, 'light drains over (s)');
  R(lattice, c, 'drainLight', 0, 1, 0.01, 'light drained');
  R(lattice, c, 'sinkFrom', 1, 1.95, 0.01, 'sinks from');
  R(lattice, c, 'latticeGlow', 0, 6, 0.05, 'inner light');
  R(lattice, c, 'latticeBase', 0, 1.5, 0.01, 'body glow (0 = joints only)');
  R(lattice, c, 'latticeFlash', 0, 3, 0.05, 'flash on the beat');
  R(lattice, c, 'latticeRim', 0, 3, 0.01, 'rim');
  R(lattice, c, 'latticeRough', 0, 1, 0.01, 'roughness');
  R(lattice, c, 'latticeMetal', 0, 1, 0.01, 'metalness');
  lattice.addColor(c, 'colorLattice').name('gilt');
  lattice.addColor(c, 'colorLatticeCore').name('light, core');
  lattice.addColor(c, 'colorLatticeTint').name('light, pale');
  lattice.addColor(c, 'colorLatticeBody').name('light, body');
  lattice.addColor(c, 'colorLatticeDeep').name('light, deep');

  const pool = folder.addFolder('15 · The pool and the stakes');
  R(pool, c, 'floorOpacity', 0, 1.5, 0.01, 'pool opacity');
  R(pool, c, 'floorReach', 0.2, 1.6, 0.01, 'pool (× circle)');
  R(pool, c, 'floorTelegraph', 0, 1, 0.01, 'opens before the beat');
  R(pool, c, 'floorGlow', 0, 4, 0.05, 'pool glow');
  R(pool, c, 'floorLines', 0, 1.5, 0.01, 'etched lattice');
  R(pool, c, 'floorCells', 0.5, 10, 0.1, 'lattice cells');
  R(pool, c, 'floorWave', 0.05, 2, 0.01, 'bloom wave (s)');
  pool.addColor(c, 'colorFloorVoid').name('burnt');
  R(pool, c, 'stakeCount', 0, 12, 1, 'travel stakes');
  R(pool, c, 'stakeHeight', 0.1, 4, 0.05, 'stake height (m)');
  R(pool, c, 'stakeStart', 0, 4, 0.05, 'first past the hand (m)');
  R(pool, c, 'stakeSide', 0, 3, 0.05, 'files either side (m)');
  R(pool, c, 'stakeLife', 0.05, 2, 0.01, 'each stands for (s)');

  const light = folder.addFolder('Light');
  light.addColor(c, 'lightColor').name('colour');
  R(light, c, 'lightIntensity', 0, 30, 0.1, 'intensity');
  R(light, c, 'lightRadius', 1, 40, 0.1, 'radius');
  R(light, c, 'lightFlicker', 0, 1, 0.01, 'flicker');
  R(light, c, 'impactLight', 0, 40, 0.5, 'light punch');
}
