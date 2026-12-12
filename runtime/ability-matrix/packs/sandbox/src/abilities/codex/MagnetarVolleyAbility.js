import { Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { Ability } from '../Ability.js';
import { DetailLayer } from './DetailLayer.js';
import { RigHero } from './RigHero.js';
import { createSpellBodyGeometry } from './PureBodyGeometries.js';
import { LineTrail } from './LineTrail.js';
import { createMagnetarVolleyPieceGeometry, createMagnetarVolleyHeroGeometry } from '../../assets/codex/MagnetarVolleyGeometry.js';
import {
  createMagnetarCoreGeometry,
  createMagnetarJetGeometry,
  createMagnetarFieldGeometry,
  createMagnetarArcGeometry
} from '../../assets/codex/MagnetarVolleySignatureGeometry.js';
import {
  createMagnetarVolleyBodyMaterial,
  createMagnetarVolleyLensMaterial,
  createMagnetarVolleyGroundMaterial,
  createMagnetarVolleyVoiceMaterial,
  createMagnetarVolleyDetailMaterial,
  createMagnetarVolleyTrailMaterial,
  createMagnetarVolleyScarMaterial,
  createMagnetarCoreMaterial,
  createMagnetarJetMaterial,
  createMagnetarFieldMaterial,
  createMagnetarFloorMaterial,
  createMagnetarArcMaterial
} from '../../materials/codex/MagnetarVolleyMaterials.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';
import { RateEmitter } from '../../particles/ParticleEngine.js';
import { DecalType } from '../../effects/GroundDecals.js';
import { BurstMode } from '../../effects/BurstSphere.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';
import { saturate, Easing } from '../../utils/math.js';

export const ID = 'magnetar';

const TWIST = 'pair';
const ARCH = 'volley';
const HIT = 'bolt';
const CARRY = 'none';
const WHEN = 'part';
const ECHO = null;
const OFFSET = false;
const DISSOLVE_TRAVEL = false;
const COUNTER = false;
const ZONE = false;
const LIFT = 1;
const SLICE = false;

const _emit = {};
const _pos = new Vector3();
const _dir = new Vector3();
const _end = new Vector3();
const _focus = new Vector3();
const _body = new Vector3();
const _up = new Vector3(0, 1, 0);

/** Felled bodies one cast can keep marked at once. */
const MAX_MARKS = 12;

/** Pairs of seeds (each lands as one magnetar); two seeds per pair. */
const MAX_PAIRS = 6;
const MAX_SEEDS = MAX_PAIRS * 2;
const _hand = new Vector3();
const _land = new Vector3();
const _p2 = new Vector3();
const _axis = new Vector3();
const _m4 = new Matrix4();
const _qa = new Quaternion();
const _qs = new Quaternion();
const _qc = new Quaternion();
const _eu = new Euler(0, 0, 0, 'YXZ');
const _sc = new Vector3();
const _zero = new Matrix4().makeScale(0, 0, 0);

/**
 * MAGNETAR VOLLEY — cosmic, line cast.
 *
 * Cosmic — magnetar seeds arc, then burst into paired flares.
 *
 * Seeds travel in pairs. A pair bursts together, offset to either side of the line.
 *
 * The read is `pair`: hit timing `part`, blow `bolt`.
 *
 * ## Layers
 *
 *   1. **body** — the pair placement, in its own shader.
 *   2. **lens** — the same placement into the distortion buffer.
 *   3. **ground** — a filled cosmic field under the strip the head has crossed: it lands behind a hot lip on the beat, holds through the linger with the element's pattern carved in, cools and breaks up; a filled residue decal outlives the cast.
 *   4. **voice** — a bore riding alongside the body, spun with the cast.
 *   5. **detail** — an InstancedMesh of the cast's own authored piece (`createMagnetarVolleyPieceGeometry`); each piece folds part by part as the cast rises and beats.
 *   6. **hero** — one larger authored rig (`createMagnetarVolleyHeroGeometry`), stood by its archetype (volley): riding a ballistic arc, pitched along it.
 *      Hero and pieces are energy: emissive over a dark body with a fresnel shell (LAYER.VFX). The rig is framed to the body height (`heroMinSpan`) and kept under `heroMaxHeight`.
 *   7. **shed** — dust, streaks, chips and motes on RateEmitters.
 *   8. **aftershock** — a second, smaller beat when the fade starts.
 *   9. **bodies** — `handlesOwnHits`: seeds travel in pairs. A pair bursts together, offset to either side of the line.
 *  10. **mark** — a felled body is starred through: `corrode` stains it toward the
 *      element's look over `markTime` and it sheds motes for `markLife`.
 *
 * The cast leaves the fist in a flare of sparks (`handFlare`, `handSparks`).
 *
 * ## The magnetars (cast-local signature, `15 · Seeds`, `16 · Magnetars`, `17 · Field on the floor`)
 *
 * The template layers above are switched off through their own keys (the
 * curtains that stood round the caster and hid him, voice, lens, field,
 * detail pieces, rig, ribbon, scar, wake discs, burst shell, arc decal,
 * shock and dust rings). What carries the read is the spell's noun:
 *
 *   - **seeds** — one dense seed (a small core, `seedSize`) per part, in
 *     pairs: the two seeds of a pair leave the hand together, braiding
 *     (`seedBraid`, `seedTwists`) on high arcs (`seedArc`) and splitting to
 *     their strike points either side of the line. Each arrives exactly as
 *     its part is struck (the hits are unchanged), the pairs staggered down
 *     the line, and leaves its arc hanging as a trail that cools to plum.
 *   - **landing** — each seed bursts into a magnetar: a dense crusted core
 *     (near-black plates, lit by the sun, magenta pressing up through the
 *     fractures, a hot pale limb), swelling in `coreGrow`; a bright-cored
 *     burst with a deep plum edge, sparks fired both ways along its axis, a
 *     small punch.
 *   - **paired flares** — two polar jets out of the core (`jetLength`,
 *     `jetWidth`), leaning `jetTilt` off vertical: hot pale down the axis,
 *     magenta body, a dark plum edge drawn over the scene.
 *   - **field** — dipole field lines (r = L sin²θ) round the axis, light
 *     running pole to pole; and on the floor, a dark burn with the dipole's
 *     own filings pattern written into it.
 *   - **linger** — every axis leans away from the line and sweeps round
 *     that lean (`precessRate`, `precessSwing`) like a lighthouse, so the
 *     near pair never leans over the caster; the field turns with it and the
 *     filings on the floor turn too, cooling from magenta to plum.
 *   - **exit** — from `collapseAt` the flares gutter out, the field draws in
 *     and the cores collapse to nothing (`collapseEnd`); the burns fade last.
 *
 * Every metre, rate and colour is read from `settings.magnetar` each frame.
 * A cast only captures a seed and an integrated spin.
 */
export class MagnetarVolleyAbility extends Ability {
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
    this.bodyMaterial = createMagnetarVolleyBodyMaterial();
    this.lensMaterial = createMagnetarVolleyLensMaterial();
    this.groundMaterial = createMagnetarVolleyGroundMaterial();
    this.voiceMaterial = createMagnetarVolleyVoiceMaterial();
    this.detailMaterial = createMagnetarVolleyDetailMaterial();
    this.heroMaterial = createMagnetarVolleyDetailMaterial(true);
    this.detail = new DetailLayer(createMagnetarVolleyPieceGeometry(), this.detailMaterial);
    this.group.add(this.detail.mesh);
    this.rig = new RigHero(createMagnetarVolleyHeroGeometry(), this.heroMaterial, ARCH, ZONE);
    this.group.add(this.rig.mesh);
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
    this.trailMaterial = createMagnetarVolleyTrailMaterial();
    this.scarMaterial = createMagnetarVolleyScarMaterial();
    this.trail = new LineTrail(TWIST, this.trailMaterial, this.scarMaterial);
    this.trail.onWake = (point, lane, s) => this._wake(point, lane, s);
    this.group.add(this.trail.scarMesh, this.trail.trailMesh);
    this._buildMagnetars();
  }

  _instanced(geometry, material, count, layer, order, stateSize = 4) {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.layers.set(layer);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.visible = false;
    if (stateSize) {
      const attr = new InstancedBufferAttribute(new Float32Array(count * stateSize), stateSize);
      geometry.setAttribute('aState', attr);
    }
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, _zero);
    this.group.add(mesh);
    return mesh;
  }

  /** Cores (and seed heads), flares, field, floor burns, seed arcs. */
  _buildMagnetars() {
    this.coreGeometry = createMagnetarCoreGeometry();
    this.coreMaterial = createMagnetarCoreMaterial();
    this.cores = this._instanced(this.coreGeometry, this.coreMaterial, MAX_SEEDS * 2, LAYER.SHAPED, 14);
    this.cores.castShadow = true;
    this.jetGeometry = createMagnetarJetGeometry();
    this.jetMaterial = createMagnetarJetMaterial();
    this.jets = this._instanced(this.jetGeometry, this.jetMaterial, MAX_SEEDS, LAYER.VFX, 16);
    this.fieldGeometry = createMagnetarFieldGeometry();
    this.fieldMaterial = createMagnetarFieldMaterial();
    this.fields = this._instanced(this.fieldGeometry, this.fieldMaterial, MAX_SEEDS, LAYER.VFX, 15);
    this.floorGeometry = new PlaneGeometry(1, 1, 1, 1);
    this.floorMaterial = createMagnetarFloorMaterial();
    this.floors = this._instanced(this.floorGeometry, this.floorMaterial, MAX_SEEDS, LAYER.VFX, 2);
    this.arcGeometry = createMagnetarArcGeometry();
    this.arcA = new InstancedBufferAttribute(new Float32Array(MAX_SEEDS * 4), 4);
    this.arcB = new InstancedBufferAttribute(new Float32Array(MAX_SEEDS * 4), 4);
    this.arcC = new InstancedBufferAttribute(new Float32Array(MAX_SEEDS * 4), 4);
    this.arcGeometry.setAttribute('aA', this.arcA);
    this.arcGeometry.setAttribute('aB', this.arcB);
    this.arcGeometry.setAttribute('aC', this.arcC);
    this.arcMaterial = createMagnetarArcMaterial();
    this.arcs = this._instanced(this.arcGeometry, this.arcMaterial, MAX_SEEDS, LAYER.VFX, 17, 0);
    this._seedLanded = new Float32Array(MAX_SEEDS);
    this._seedDice = new Float32Array(MAX_SEEDS);
    this._mag = { dt: 0 };
    this._sparkEmitter = new RateEmitter();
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
    this.dust = particles.get('magnetar.dust', {
      capacity: 900,
      shape: ParticleShape.SMOKE,
      additive: false,
      curl: true,
      softFade: 0.65
    });
    this.streaks = particles.get('magnetar.streak', {
      capacity: 1200,
      shape: ParticleShape.STREAK,
      additive: true,
      stretch: true,
      softFade: 0.2
    });
    this.chips = particles.get('magnetar.chip', {
      capacity: 500,
      shape: ParticleShape.CHIP,
      additive: false,
      lit: true,
      softFade: 0.15
    });
    this.motes = particles.get('magnetar.mote', {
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
    return 1 - f + f * Math.sin(this.age * 8.00);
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
    this.trail.reset();
    this.detail.hide();
    this.rig.hide();
    this.body.visible = false;
    this.voice.visible = false;
    this.lens.visible = false;
    this.ground.visible = false;
    this._releaseMarks();
    this._resetMagnetars();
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
      this.ctx.bursts.spawn(BurstMode.STORM, _pos, {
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
    this._magnetarPose(committed, fadeT);
    const u = this.u;
    
    
    let grow;
    let open;
    let along;
    along = committed ? 1 : u; grow = 1; open = 1;
    let dissolve = 0;
    if (committed && fadeT >= 1) dissolve = saturate((fadeT - 1) * 1.15);
    else if (DISSOLVE_TRAVEL && !committed) dissolve = saturate(u * 0.55);
    const fade = committed && fadeT >= 1 ? 1 - (fadeT - 1) : 1;
    const phrase = committed ? (fadeT < 1 ? 1 : 2) : 0;
    this._groundPose(committed, fadeT);
    this._write(open, grow, along, dissolve, fade, phrase);
  }

  _resetMagnetars() {
    for (let j = 0; j < MAX_SEEDS; j++) {
      this._seedLanded[j] = -1;
      this._seedDice[j] = Math.random();
    }
    this._sparkEmitter.reset();
    this._mag.dt = 0;
    this._hideMagnetars();
  }

  _hideMagnetars() {
    this.cores.visible = false;
    this.jets.visible = false;
    this.fields.visible = false;
    this.floors.visible = false;
    this.arcs.visible = false;
  }

  /** How many parts strike, and so how many pairs land. */
  _partCount() {
    return Math.max(1, Math.min(12, Math.round(settings[ID].count)));
  }

  /** The seed of pair `k`, lane `lane`, `x` of the way along its arc (as the shader bends it). */
  _arcPoint(x, lane, out) {
    const c = settings[ID];
    out.copy(_hand).lerp(_land, x);
    out.y += 4 * c.seedArc * x * (1 - x);
    let lx = -(_land.z - _hand.z);
    let lz = _land.x - _hand.x;
    const l = Math.hypot(lx, lz) || 1;
    lx /= l;
    lz /= l;
    const env = Math.sin(Math.PI * x);
    const ang = x * c.seedTwists * Math.PI * 2 + lane * Math.PI;
    out.x += lx * Math.cos(ang) * c.seedBraid * env;
    out.z += lz * Math.cos(ang) * c.seedBraid * env;
    out.y += Math.sin(ang) * c.seedBraid * env;
    return out;
  }

  /**
   * Every frame: the seeds on their arcs, the magnetars they land as (core,
   * paired flares, field, floor burn), precessing through the linger and
   * collapsing on the exit.
   */
  _magnetarPose(committed, fadeT) {
    const c = settings[ID];
    const g = settings.global;
    const dt = this._mag.dt;
    const n = this._partCount();
    const seeds = Math.min(MAX_SEEDS, n);
    const pairs = Math.ceil(seeds / 2);
    const collapse = committed && fadeT >= 1 ? saturate((fadeT - c.collapseAt) / Math.max(0.05, c.collapseEnd - c.collapseAt)) : 0;
    const floorAlpha = committed && fadeT >= 1 ? 1 - saturate((fadeT - 1.5) / 0.48) : 1;
    _hand.copy(this.origin).addScaledVector(this.direction, c.handForward).addScaledVector(this.side, c.handSide);
    _hand.y = c.handHeight;
    const coreState = this.cores.geometry.attributes.aState.array;
    const jetState = this.jets.geometry.attributes.aState.array;
    const fieldState = this.fields.geometry.attributes.aState.array;
    const floorState = this.floors.geometry.attributes.aState.array;
    const A = this.arcA.array;
    const B = this.arcB.array;
    const C = this.arcC.array;
    let flying = 0;
    let anyLanded = false;
    let anyArc = false;
    for (let j = 0; j < MAX_SEEDS; j++) {
      const head = MAX_SEEDS + j;
      if (j >= seeds) {
        this.cores.setMatrixAt(j, _zero);
        this.cores.setMatrixAt(head, _zero);
        this.jets.setMatrixAt(j, _zero);
        this.fields.setMatrixAt(j, _zero);
        this.floors.setMatrixAt(j, _zero);
        C[j * 4] = 0;
        continue;
      }
      const k = Math.floor(j / 2);
      const lane = j % 2;
      const dice = this._seedDice[j];
      this._partPoint(j, n, _land);
      _land.y = c.coreHeight;
      // It lands when its part is struck (the hit path decides; we only follow it).
      if (this._seedLanded[j] < 0 && !this._parts[j].armed) {
        this._seedLanded[j] = this.age;
        this._landing(j, _land);
      }
      const landed = this._seedLanded[j] >= 0;
      const uLand = (j + 0.98) / n;
      const x = landed ? 1 : saturate(this.u / uLand);
      const since = landed ? this.age - this._seedLanded[j] : -1;
      // The arc.
      const trail = landed ? Math.exp(-since / Math.max(0.05, c.seedTrailLife)) : 1;
      A[j * 4] = _hand.x;
      A[j * 4 + 1] = _hand.y;
      A[j * 4 + 2] = _hand.z;
      A[j * 4 + 3] = c.seedArc;
      B[j * 4] = _land.x;
      B[j * 4 + 1] = _land.y;
      B[j * 4 + 2] = _land.z;
      B[j * 4 + 3] = x;
      C[j * 4] = x > 0.001 ? trail * (1 - collapse) : 0;
      C[j * 4 + 1] = dice;
      C[j * 4 + 2] = lane;
      C[j * 4 + 3] = 1;
      if (C[j * 4] > 0.01) anyArc = true;
      // The seed's own dense core, riding the head of its arc.
      if (!landed && x > 0.001) {
        this._arcPoint(x, lane, _pos);
        _sc.setScalar(c.seedSize);
        _qs.identity();
        this.cores.setMatrixAt(head, _m4.compose(_pos, _qs, _sc));
        coreState[head * 4] = 1;
        coreState[head * 4 + 1] = 0.15;
        coreState[head * 4 + 2] = dice * 10;
        coreState[head * 4 + 3] = 0;
        flying++;
        const ns = dt > 0 ? Math.round(this._sparkEmitter.tick(dt, c.seedSparks) * g.particleCount) : 0;
        if (ns > 0) {
          _dir.copy(_pos).sub(_hand).setY(0).normalize().multiplyScalar(-1).setY(0.3);
          this._fillEmit(_pos, 0.05, _dir, c.streakSpeed * 0.4, 0.6, 0.05, c.streakLife * 0.8, 2);
          this.streaks.emit(ns, _emit);
        }
      } else {
        this.cores.setMatrixAt(head, _zero);
      }
      if (!landed) {
        this.cores.setMatrixAt(j, _zero);
        this.jets.setMatrixAt(j, _zero);
        this.fields.setMatrixAt(j, _zero);
        this.floors.setMatrixAt(j, _zero);
        continue;
      }
      anyLanded = true;
      const size = c.nearScale + (1 - c.nearScale) * (pairs > 1 ? k / (pairs - 1) : 1);
      const growK = saturate(since / Math.max(0.02, c.coreGrow));
      const grow = growK < 1 ? Easing.outCubic(growK) * (1 + 0.25 * Math.sin(growK * Math.PI)) : 1;
      const phi = this._seedAzimuth(j, since);
      const tilt = c.jetTilt;
      _axis.set(Math.sin(tilt) * Math.cos(phi), Math.cos(tilt), Math.sin(tilt) * Math.sin(phi));
      _qa.setFromUnitVectors(_up, _axis);
      const coreK = 1 - collapse * collapse;
      // Core.
      _qs.setFromAxisAngle(_up, since * c.coreSpin * g.animationSpeed);
      _qc.copy(_qa).multiply(_qs);
      _sc.setScalar(Math.max(0.0001, c.coreRadius * size * grow * coreK));
      this.cores.setMatrixAt(j, _m4.compose(_land, _qc, _sc));
      const ci = j * 4;
      coreState[ci] = (1 - collapse) * (0.75 + 0.25 * Math.sin(this.age * 9 + j));
      coreState[ci + 1] = Math.exp(-since / 0.15);
      coreState[ci + 2] = dice * 10;
      coreState[ci + 3] = 0;
      // Paired flares.
      const jetK = (1 - saturate(collapse * 1.6)) * grow;
      const flick = 1 - c.jetFlicker + c.jetFlicker * (0.5 + 0.5 * Math.sin(this.age * 17 + j * 2.1));
      _sc.set(c.jetWidth * size * jetK, Math.max(0.0001, c.jetLength * size * jetK * flick), c.jetWidth * size * jetK);
      if (jetK > 0.01) this.jets.setMatrixAt(j, _m4.compose(_land, _qa, _sc));
      else this.jets.setMatrixAt(j, _zero);
      jetState[ci] = jetK;
      jetState[ci + 1] = dice * 10;
      // Field lines.
      const fieldK = 1 - collapse;
      _sc.setScalar(Math.max(0.0001, c.fieldSize * size * grow * (1 - 0.7 * collapse)));
      if (fieldK > 0.01) this.fields.setMatrixAt(j, _m4.compose(_land, _qa, _sc));
      else this.fields.setMatrixAt(j, _zero);
      fieldState[ci] = fieldK * growK;
      fieldState[ci + 1] = dice;
      fieldState[ci + 2] = this.age * c.fieldFlow * g.animationSpeed + dice;
      // The field burned on the floor, its axis the flares' axis.
      _eu.set(-Math.PI / 2, -phi, 0, 'YXZ');
      _qs.setFromEuler(_eu);
      _pos.set(_land.x, 0.04 + j * 0.002, _land.z);
      _sc.setScalar(c.floorRadius * 2 * size * Math.max(0.3, Easing.outCubic(saturate(since / 0.25))));
      this.floors.setMatrixAt(j, _m4.compose(_pos, _qs, _sc));
      floorState[ci] = (0.2 + 0.8 * Math.exp(-since / Math.max(0.05, c.floorHeatLife))) * (1 - 0.5 * collapse);
      floorState[ci + 1] = floorAlpha;
      floorState[ci + 2] = dice * 10;
    }
    for (const mesh of [this.cores, this.jets, this.fields, this.floors]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.aState.needsUpdate = true;
    }
    this.arcA.needsUpdate = true;
    this.arcB.needsUpdate = true;
    this.arcC.needsUpdate = true;
    this.coreMaterial.userData.sync();
    this.jetMaterial.userData.sync();
    this.fieldMaterial.userData.sync();
    this.floorMaterial.userData.sync();
    this.arcMaterial.userData.sync();
    this.cores.visible = flying > 0 || (anyLanded && collapse < 0.999);
    this.jets.visible = anyLanded && collapse < 0.62 && c.jetOpacity > 0.01;
    this.fields.visible = anyLanded && collapse < 0.999 && c.fieldGlow > 0.01;
    this.floors.visible = anyLanded && floorAlpha > 0.01 && c.floorOpacity > 0.01;
    this.arcs.visible = anyArc && c.seedTrailGlow > 0.01;
  }

  /**
   * The flare axis's azimuth: it leans away from the line on its own side
   * (so the near pair never leans over the caster) and rocks round that
   * lean (`precessSwing`) at `precessRate` — the pulsar's sweep.
   */
  _seedAzimuth(j, since) {
    const c = settings[ID];
    const out = j % 2 === 0 ? -1 : 1;
    const base = Math.atan2(this.side.z * out, this.side.x * out) + (this._seedDice[j] - 0.5) * 0.6;
    const t = Math.max(0, since);
    return base + c.precessSwing * Math.sin(t * c.precessRate * settings.global.animationSpeed + this._seedDice[j] * 6.283);
  }

  /** A seed lands: a bright-cored burst with a deep edge, sparks both ways along the axis, a punch. */
  _landing(j, at) {
    const c = settings[ID];
    const g = settings.global;
    const power = g.explosionIntensity;
    this.ctx.shake.add(c.landShake * power * g.cameraShake, 5, 20);
    this.lightBoost += c.landLight * power;
    if (c.landBurst > 0.01) {
      this.ctx.bursts.spawn(BurstMode.STORM, at, {
        radius: 0.1,
        endRadius: c.landBurst * power,
        life: 0.35,
        intensity: 0.75,
        opacity: 0.45 * g.opacity,
        squash: 1,
        colorA: getColor(c.colorMagSeam),
        colorB: getColor(c.colorMagDeep),
        colorC: getColor(c.colorCoreDeep)
      });
    }
    const sparks = Math.round(c.landSparks * g.particleCount);
    const phi = this._seedAzimuth(j, 0);
    _axis.set(Math.sin(c.jetTilt) * Math.cos(phi), Math.cos(c.jetTilt), Math.sin(c.jetTilt) * Math.sin(phi));
    for (let i = 0; i < sparks; i++) {
      _dir.copy(_axis).multiplyScalar(i % 2 === 0 ? 1 : -1);
      this._fillEmit(at, 0.1, _dir, c.streakSpeed * 1.4, 0.25, 0.07, c.streakLife * 1.2, 2);
      this.streaks.emit(1, _emit);
    }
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
      st.land = 1;
      st.pre = 0;
      st.heat = 0.85;
      st.erode = 0;
      return;
    }
    st.land = 1;
    st.pre = 0;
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
    this.trailMaterial.userData.sync(st, this.trail, this._travelTime());
    this.scarMaterial.userData.sync(st, this.trail, this._travelTime());
    this.trail.show(this.isActive);
    this.trail.trailMesh.visible = this.trail.trailMesh.visible && c.trailOpacity > 0.01;
    this.trail.scarMesh.visible = this.trail.scarMesh.visible && c.scarOpacity > 0.01;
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
    sync(this.chips, c.colorChipA, c.colorChipB, c.colorChipC, c.colorChipD, c.chipSize, 1, -9);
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
        _dir.copy(this.direction).setY(0.35 + Math.random() * 0.4);
        _emit.direction = _dir;
        this.dust.emit(1, _emit);
      }
    }
    const streakN = Math.round(this.streakEmitter.tick(dt, c.streakRate * strength) * g.particleCount);
    if (streakN > 0) {
      this._fillEmit(_end, 0.2, _dir, c.streakSpeed, 0.22, 0.08, c.streakLife, 2);
      for (let i = 0; i < streakN; i++) {
        const ang = this._spin * 1.7 + i;
        _dir.copy(this.direction).multiplyScalar(-0.4).setY(0.8);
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


  _killDir() {
    _dir.copy(this.direction);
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
    const pairs = Math.max(1, Math.ceil(n / 2));
    return saturate(this.u * pairs - Math.floor(i / 2));
  }

  _partPoint(i, n, out) {
    const c = settings[ID];
    const pair = Math.floor(i / 2);
    const sign = i % 2 === 0 ? -1 : 1;
    const s = (pair + 0.5) / Math.max(1, Math.ceil(n / 2));
    return this.pointAt(s, out).addScaledVector(this.side, sign * (0.45 + pair * 0.18) * c.sweep);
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
    this.ctx.decals.spawn(DecalType.ARC, _end, {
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
   * the floor, and a filled residue decal sized to the strip that stays on the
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
      this.ctx.bursts.spawn(BurstMode.STORM, _pos.copy(_end).setY(Math.max(0.4, c.height * 0.35)), {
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
      radius: Math.max(0.5, c.groundWidth * c.groundStainReach) * power,
      life: c.groundLife * g.lifetime,
      width: 0.8,
      intensity: c.groundStain,
      colorA: getColor(c.colorGroundStain),
      colorB: getColor(c.colorGroundA),
      height: 0.025
    });
    if (c.shockRadius > 0.01) this.ctx.decals.spawn(DecalType.ARC, _end, {
      radius: c.shockRadius * (ZONE ? 1 : 0.65) * power,
      life: c.shockLife,
      width: 0.08,
      intensity: 1,
      colorA: getColor(c.colorShockA),
      colorB: getColor(c.colorShockB),
      height: 0.03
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
    if (c.aftershockRadius > 0.01) this.ctx.decals.spawn(DecalType.DUSTRING, _end, {
      radius: c.aftershockRadius * power,
      life: c.aftershockLife,
      width: 0.06,
      intensity: 0.55,
      colorA: getColor(c.colorGroundB),
      colorB: getColor(c.colorGroundA),
      height: 0.03
    });
  }

  /** Seconds the head takes over the whole line — the trail's clock. */
  _travelTime() {
    return Math.max(0.05, this.length / Math.max(1, settings[ID].speed * settings.global.speed));
  }

  /** Where the head crosses each `wakeSpacing` metre: a scorch decal and a few chips. */
  _wake(point, lane, s) {
    const c = settings[ID];
    const g = settings.global;
    _pos.copy(point).setY(0);
    this.ctx.decals.spawn(DecalType.SCORCH, _pos, {
      radius: c.wakeRadius * (0.8 + 0.4 * Math.random()),
      life: c.wakeLife * g.lifetime,
      width: 0.08,
      intensity: 0.75,
      colorA: getColor(c.colorScarB),
      colorB: getColor(c.colorScarA),
      height: 0.03
    });
    const chips = Math.round(c.wakeChips * g.particleCount);
    if (chips > 0) {
      this._fillEmit(_pos.setY(0.1), 0.25, _up, c.chipSpeed * 0.6, 0.8, c.chipSize, c.chipLife, 3);
      this.chips.emit(chips, _emit);
    }
  }

  onTravel(dt) {
    this._mag.dt = dt;
    const c = settings[ID];
    const g = settings.global;
    this._spin += dt * c.spinSpeed * g.animationSpeed;
    this._pose(false, 0);
    this._palette();
    this._shed(dt, 0.35 + 0.65 * this._state.grow);
    this.trail.tick(dt, this._state.along, this._state, c.wakeSpacing);
    if (WHEN === 'travel' || WHEN === 'part' || WHEN === 'late') this._strike(false);
    this._updateMarks(dt);
    this.ctx.shake.rumble(0.035 * c.impactShake * g.cameraShake, dt);
  }

  onImpact() {
    this._beat();
    if (WHEN === 'commit' || WHEN === 'part') this._strike(true);
  }

  onFade(dt, t) {
    this._mag.dt = dt;
    const c = settings[ID];
    const g = settings.global;
    const fade = t < 1 ? 1 : 1 - (t - 1);
    this._spin += dt * c.spinSpeed * g.animationSpeed * 0.40;
    this._pose(true, t);
    this._palette();
    this._shed(dt, fade * 0.7);
    this.trail.tick(dt, 1, this._state, c.wakeSpacing);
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
    this.trail.hide();
    this._hideMagnetars();
  }

  dispose() {
    for (const mesh of [this.cores, this.jets, this.fields, this.floors, this.arcs]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.trail.dispose();
    this.trailMaterial.dispose();
    this.scarMaterial.dispose();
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
    super.dispose();
  }
}

export function buildEditor(gui, c, Editor) {
  const folder = gui.addFolder('Magnetar Volley');
  const R = Editor.range;

  const cast = folder.addFolder('The cast');
  R(cast, c, 'range', 4, 40, 0.1, 'max range');
  R(cast, c, 'minRange', 0, 12, 0.1, 'min range');
  R(cast, c, 'speed', 2, 60, 0.5, 'travel (m/s)');
  R(cast, c, 'cooldown', 0, 8, 0.05, 'cooldown');
  R(cast, c, 'impactTime', 0.05, 3, 0.01, 'impact (s)');
  R(cast, c, 'fadeTime', 0.05, 4, 0.01, 'fade (s)');
  R(cast, c, 'zoneRadius', 0, 12, 0.05, 'circle (m, unused by a line)');
  
  Editor.castAnimation(cast, c);

  const hand = folder.addFolder('0 · Hand');
  R(hand, c, 'handForward', -0.5, 2, 0.01, 'forward (m)');
  R(hand, c, 'handSide', -1, 1, 0.01, 'side (m)');
  R(hand, c, 'handHeight', 0.2, 2.5, 0.01, 'height (m)');
  R(hand, c, 'handFlare', 0, 3, 0.01, 'flare (m)');
  R(hand, c, 'handSparks', 0, 120, 1, 'sparks');
  R(hand, c, 'handMotes', 0, 80, 1, 'motes');

  const shape = folder.addFolder('1 · Shape — pair');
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
  R(hero, c, 'heroMinSpan', 0, 6, 0.05, 'min span (m)');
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

  const mark = folder.addFolder('13 · Mark — starred through');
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

  const trail = folder.addFolder('14 · Trail');
  R(trail, c, 'trailWidth', 0, 3, 0.01, 'ribbon width (m)');
  R(trail, c, 'trailLife', 0.05, 6, 0.05, 'ribbon life (s)');
  R(trail, c, 'trailOpacity', 0, 2, 0.01, 'ribbon opacity');
  R(trail, c, 'trailGlow', 0, 4, 0.01, 'ribbon glow');
  R(trail, c, 'trailCore', 0, 1, 0.01, 'white core');
  R(trail, c, 'trailBreakup', 0, 3, 0.01, 'break-up');
  R(trail, c, 'scarWidth', 0, 4, 0.01, 'scar width (m)');
  R(trail, c, 'scarLife', 0.05, 8, 0.05, 'scar life (s)');
  R(trail, c, 'scarOpacity', 0, 1, 0.01, 'scar opacity');
  R(trail, c, 'scarGlow', 0, 6, 0.05, 'seam glow');
  trail.addColor(c, 'colorScarA').name('seam');
  trail.addColor(c, 'colorScarB').name('bed');
  R(trail, c, 'wakeSpacing', 0, 6, 0.05, 'wake every (m)');
  R(trail, c, 'wakeRadius', 0, 4, 0.01, 'wake decal (m)');
  R(trail, c, 'wakeLife', 0.05, 6, 0.05, 'wake life (s)');
  R(trail, c, 'wakeChips', 0, 40, 1, 'wake chips');

  const seeds = folder.addFolder('15 · Seeds');
  R(seeds, c, 'seedArc', 0, 8, 0.05, 'arc height (m)');
  R(seeds, c, 'seedBraid', 0, 1.5, 0.01, 'braid (m)');
  R(seeds, c, 'seedTwists', 0, 8, 0.1, 'braids per flight');
  R(seeds, c, 'seedSize', 0.02, 0.6, 0.005, 'seed core (m)');
  R(seeds, c, 'seedTrailWidth', 0, 0.6, 0.005, 'trail width (m)');
  R(seeds, c, 'seedTrailLife', 0.05, 3, 0.01, 'trail lingers (s)');
  R(seeds, c, 'seedTrailGlow', 0, 5, 0.05, 'trail glow');
  R(seeds, c, 'seedSparks', 0, 600, 1, 'sparks / s');

  const mags = folder.addFolder('16 · Magnetars');
  R(mags, c, 'coreRadius', 0.05, 1.5, 0.01, 'core (m)');
  R(mags, c, 'coreHeight', 0.2, 4, 0.01, 'core height (m)');
  R(mags, c, 'coreGrow', 0.02, 1, 0.01, 'swells in (s)');
  R(mags, c, 'coreSpin', -12, 12, 0.1, 'crust turn (rad/s)');
  R(mags, c, 'coreSeamGlow', 0, 6, 0.05, 'fracture glow');
  R(mags, c, 'coreRimGlow', 0, 6, 0.05, 'limb glow');
  R(mags, c, 'coreSpecular', 0, 4, 0.05, 'specular');
  R(mags, c, 'nearScale', 0.2, 1.5, 0.01, 'first one size');
  R(mags, c, 'jetLength', 0, 6, 0.05, 'flare length (m)');
  R(mags, c, 'jetWidth', 0.02, 2, 0.01, 'flare width (m)');
  R(mags, c, 'jetTilt', 0, 1.5, 0.01, 'axis lean (rad)');
  R(mags, c, 'jetFlicker', 0, 1, 0.01, 'flare pulse');
  R(mags, c, 'jetGlow', 0, 5, 0.05, 'flare glow');
  R(mags, c, 'jetOpacity', 0, 1.5, 0.01, 'flare opacity');
  R(mags, c, 'precessRate', -10, 10, 0.05, 'sweep (rad/s)');
  R(mags, c, 'precessSwing', 0, 3.2, 0.01, 'sweep reach (rad)');
  R(mags, c, 'fieldSize', 0.1, 4, 0.01, 'field reach (m)');
  R(mags, c, 'fieldThickness', 0.005, 0.2, 0.001, 'field line (m)');
  R(mags, c, 'fieldGlow', 0, 5, 0.05, 'field glow');
  R(mags, c, 'fieldFlow', -6, 6, 0.05, 'field flow');
  R(mags, c, 'landBurst', 0, 5, 0.01, 'landing burst (m)');
  R(mags, c, 'landSparks', 0, 300, 1, 'landing sparks');
  R(mags, c, 'landShake', 0, 2, 0.01, 'landing punch');
  R(mags, c, 'landLight', 0, 30, 0.5, 'landing light');
  R(mags, c, 'collapseAt', 1, 1.95, 0.01, 'collapses at (fade)');
  R(mags, c, 'collapseEnd', 1.05, 2, 0.01, 'gone by (fade)');
  mags.addColor(c, 'colorCoreDeep').name('crust, deep');
  mags.addColor(c, 'colorCore').name('crust');
  mags.addColor(c, 'colorMagSeam').name('fracture / flare');
  mags.addColor(c, 'colorMagDeep').name('flare, deep edge');
  mags.addColor(c, 'colorMagHot').name('flare, hot');

  const burn = folder.addFolder('17 · Field on the floor');
  R(burn, c, 'floorRadius', 0.1, 5, 0.01, 'radius (m)');
  R(burn, c, 'floorOpacity', 0, 1.5, 0.01, 'opacity');
  R(burn, c, 'floorGlow', 0, 5, 0.05, 'filings glow');
  R(burn, c, 'floorLines', 1, 16, 0.1, 'filing lines');
  R(burn, c, 'floorHeatLife', 0.05, 5, 0.05, 'heat life (s)');
  burn.addColor(c, 'colorFloorDeep').name('burn, deep');
  burn.addColor(c, 'colorFloor').name('burn');

  const light = folder.addFolder('Light');
  light.addColor(c, 'lightColor').name('colour');
  R(light, c, 'lightIntensity', 0, 30, 0.1, 'intensity');
  R(light, c, 'lightRadius', 1, 40, 0.1, 'radius');
  R(light, c, 'lightFlicker', 0, 1, 0.01, 'flicker');
  R(light, c, 'impactLight', 0, 40, 0.5, 'light punch');
}
