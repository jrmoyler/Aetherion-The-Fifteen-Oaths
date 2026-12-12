import { Euler, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, Vector4 } from 'three';
import { Ability } from '../Ability.js';
import { DetailLayer } from './DetailLayer.js';
import { RigHero } from './RigHero.js';
import { createSpellBodyGeometry } from './PureBodyGeometries.js';
import { LineTrail } from './LineTrail.js';
import { createArcaneSeal } from '../../assets/arcane/ArcaneSeal.js';
import { sealPose } from '../../assets/arcane/wearSeal.js';
import { createLeyWhipPieceGeometry, createLeyWhipHeroGeometry } from '../../assets/codex/LeyWhipGeometry.js';
import { createLeyWhipCordGeometry, createLeyWhipSlabGeometry, WHIP_RINGS, WHIP_SIDES } from '../../assets/codex/LeyWhipSignatureGeometry.js';
import {
  createLeyWhipBodyMaterial,
  createLeyWhipLensMaterial,
  createLeyWhipGroundMaterial,
  createLeyWhipVoiceMaterial,
  createLeyWhipDetailMaterial,
  createLeyWhipTrailMaterial,
  createLeyWhipScarMaterial,
  createLeyWhipCordMaterial,
  createLeyWhipHaloMaterial,
  createLeyWhipFissureMaterial,
  createLeyWhipSlabMaterial,
  MAX_BRANCHES
} from '../../materials/codex/LeyWhipMaterials.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';
import { RateEmitter } from '../../particles/ParticleEngine.js';
import { DecalType } from '../../effects/GroundDecals.js';
import { BurstMode } from '../../effects/BurstSphere.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';
import { saturate, Easing } from '../../utils/math.js';

export const ID = 'leywhip';

const TWIST = 'shear';
const ARCH = 'whip';
const HIT = 'side';
const CARRY = 'none';
const WHEN = 'travel';
const ECHO = null;
const OFFSET = false;
const DISSOLVE_TRAVEL = false;
const COUNTER = false;
const ZONE = false;
const LIFT = 1;
const SLICE = true;

const _emit = {};
const _pos = new Vector3();
const _dir = new Vector3();
const _end = new Vector3();
const _focus = new Vector3();
const _body = new Vector3();
const _mid = new Vector3();
const _up = new Vector3(0, 1, 0);

/** Felled bodies one cast can keep marked at once. */
const MAX_MARKS = 12;

/** Sideways cracks along the line; the last `FAN` are the fan at the tip. */
const FAN = 3;
const MAX_SLABS = MAX_BRANCHES * 2;
const _a = new Vector3();
const _b = new Vector3();
const _t = new Vector3();
const _n = new Vector3();
const _bn = new Vector3();
const _ref = new Vector3();
const _m4 = new Matrix4();
const _q = new Quaternion();
const _eu = new Euler(0, 0, 0, 'YXZ');
const _sc = new Vector3();
const _zero = new Matrix4().makeScale(0, 0, 0);

/**
 * LEY WHIP — arcane, line cast.
 *
 * Arcane — a ley line cracks sideways off the cast.
 *
 * The ley line cracks off to the side of the cast. The sheet is the crack, not a beam down the line.
 *
 * The read is `shear`: hit timing `travel`, blow `side`.
 *
 * ## Layers
 *
 *   1. **body** — the shear placement, in its own shader.
 *   2. **lens** — the same placement into the distortion buffer.
 *   3. **ground** — a filled arcane field under the strip the head has crossed: it lands behind a hot lip on the beat, holds through the linger with the element's pattern carved in, cools and breaks up; a filled residue decal outlives the cast.
 *   4. **voice** — a bore riding alongside the body, spun with the cast.
 *   5. **detail** — an InstancedMesh of the cast's own authored piece (`createLeyWhipPieceGeometry`); each piece folds part by part as the cast rises and beats.
 *   6. **hero** — one larger authored rig (`createLeyWhipHeroGeometry`), stood by its archetype (whip): riding the head, swept sideways as it travels.
 *      Hero and pieces are energy: emissive over a dark body with a fresnel shell (LAYER.VFX). The rig is framed to the body height (`heroMinSpan`) and kept under `heroMaxHeight`.
 *   7. **shed** — dust, streaks, chips and motes on RateEmitters.
 *   8. **aftershock** — a second, smaller beat when the fade starts.
 *   9. **bodies** — `handlesOwnHits`: the ley line cracks off to the side of the cast. The sheet is the crack, not a beam down the line.
 *  10. **mark** — a felled body is inscribed: `corrode` stains it toward the
 *      element's look over `markTime` and it sheds motes for `markLife`.
 *
 * The cast leaves the fist in a flare of sparks (`handFlare`, `handSparks`).
 *
 * ## The whip and the fissure (cast-local signature, `15 · Whip`, `16 · Fissure`, `17 · Slabs`)
 *
 * The template layers above are switched off through their own keys (body,
 * voice, lens, field, detail pieces, rig, ribbon, scar, wake discs, burst
 * shell, arc decal, shock and dust rings). What carries the read is a whip
 * made of a ley line, and the floor it splits:
 *
 *   - **the cord** — a tapered tube (`LeyWhipSignatureGeometry.js`) rebuilt
 *     every frame along the whip's curve: a braided sheath of deep indigo,
 *     lit by the sun, with two ley strands twisted round it whose seams glow
 *     body blue and pulses running down to a hot tip; a soft additive halo
 *     round it. It leaves the hand and lashes down the line in an overhead
 *     arc (`whipCrest`) with a ripple running to the tip (`lashAmp`).
 *   - **travel** — the tip runs the line with the head (hits land as it
 *     passes, unchanged); behind it the ley path splits open along a snaking
 *     line (`whipAmp`, `whipWavelength`), and as the head passes each
 *     `branchSpacing` metres a crack runs out *sideways* (`branchLength`,
 *     `branchAngle`) — the spell's name — throwing dust.
 *   - **the crack (impact)** — at the end the cord slams flat into the split
 *     (`slamTime`), the tip cracks sideways (`flickAmp`) in a fan of sparks,
 *     a small dark-blue burst, a camera punch and a light punch, and three
 *     more cracks fan out from the tip.
 *   - **the slabs** — beside every sideways crack the floor heaves: plates of
 *     dark lit stone shoved up and tipped away from the crack (`slabHeave`,
 *     `slabTilt`), their broken edges lit from below by the ley light.
 *   - **linger** — the cord lies writhing in the split (`writheAmp`) while
 *     ley pulses run out along every crack; the seams cool from white-hot
 *     through pale and body blue to deep indigo; the slabs settle back.
 *   - **exit** — the cord is eaten into the crack (`whipSinkAt`), the slabs
 *     sink back (`slabSinkAt`) and the fissure seals (`fissureLetGo`).
 *
 * Every metre, rate and colour is read from `settings.leywhip` each frame.
 * A cast only captures a seed and an integrated spin.
 */
export class LeyWhipAbility extends Ability {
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
    this.bodyMaterial = createLeyWhipBodyMaterial();
    this.lensMaterial = createLeyWhipLensMaterial();
    this.groundMaterial = createLeyWhipGroundMaterial();
    this.voiceMaterial = createLeyWhipVoiceMaterial();
    this.detailMaterial = createLeyWhipDetailMaterial();
    this.heroMaterial = createLeyWhipDetailMaterial(true);
    this.detail = new DetailLayer(createLeyWhipPieceGeometry(), this.detailMaterial);
    this.group.add(this.detail.mesh);
    // Arcane identity: the whip lands on a ley circle, and bands of glyphs turn about its end.
    this.arcaneSeal = createArcaneSeal({ rings: 2 });
    this.group.add(this.arcaneSeal.group);
    this._sealPose = {};
    this.rig = new RigHero(createLeyWhipHeroGeometry(), this.heroMaterial, ARCH, ZONE);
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
    this.trailMaterial = createLeyWhipTrailMaterial();
    this.scarMaterial = createLeyWhipScarMaterial();
    this.trail = new LineTrail(TWIST, this.trailMaterial, this.scarMaterial);
    this.trail.onWake = (point, lane, s) => this._wake(point, lane, s);
    this.group.add(this.trail.scarMesh, this.trail.trailMesh);
    this._buildWhip();
  }

  /** The cord, its halo, the fissure and the slabs, with their reusable state. */
  _buildWhip() {
    this.cordGeometry = createLeyWhipCordGeometry();
    this.cordMaterial = createLeyWhipCordMaterial();
    this.haloMaterial = createLeyWhipHaloMaterial();
    this.cord = new Mesh(this.cordGeometry, this.cordMaterial);
    this.cord.layers.set(LAYER.SHAPED);
    this.cord.castShadow = true;
    this.cord.receiveShadow = false;
    this.cord.frustumCulled = false;
    this.cord.renderOrder = 14;
    this.cord.visible = false;
    this.halo = this._mesh(this.cordGeometry, this.haloMaterial, LAYER.VFX, 15);
    this.group.add(this.cord);
    this.fissureGeometry = new PlaneGeometry(1, 1, 1, 1);
    this.fissureMaterial = createLeyWhipFissureMaterial();
    this.fissure = this._mesh(this.fissureGeometry, this.fissureMaterial, LAYER.VFX, 2);
    this.fissure.rotation.order = 'YXZ';
    this.slabGeometry = createLeyWhipSlabGeometry();
    this.slabMaterial = createLeyWhipSlabMaterial();
    this.slabs = new InstancedMesh(this.slabGeometry, this.slabMaterial, MAX_SLABS);
    this.slabs.layers.set(LAYER.SHAPED);
    this.slabs.castShadow = true;
    this.slabs.receiveShadow = true;
    this.slabs.frustumCulled = false;
    this.slabs.renderOrder = 13;
    this.slabs.visible = false;
    this.group.add(this.slabs);
    this._curve = new Float32Array(WHIP_RINGS * 3);
    this._radii = new Float32Array(WHIP_RINGS);
    // Per-crack dice (four each) and the moment the head crossed it.
    this._branchDice = new Float32Array(MAX_BRANCHES * 4);
    this._branchBorn = new Float32Array(MAX_BRANCHES);
    this._branchDust = new Uint8Array(MAX_BRANCHES);
    this._whip = { phase: 0, slammed: false, since: -1, dt: 0, tipX: 0, tipY: 0, tipZ: 0, sink: 0 };
    this._cordSync = { len: 1, sink: 0, slam: 0, seed: 0 };
    this._fissureSync = {
      origin: new Vector3(),
      dir: new Vector3(),
      side: new Vector3(),
      front: 0,
      amp: 0,
      wave: 1,
      phase: 0,
      ramp: 1,
      open: 0,
      heat: 0,
      seal: 0,
      alpha: 0,
      seed: 0,
      count: 0,
      branchA: Array.from({ length: MAX_BRANCHES }, () => new Vector4()),
      branchB: Array.from({ length: MAX_BRANCHES }, () => new Vector4())
    };
    this._slabSync = { heat: 0, seed: 0 };
    this._tipEmitter = new RateEmitter();
    this._seamEmitter = new RateEmitter();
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
    this.dust = particles.get('leywhip.dust', {
      capacity: 900,
      shape: ParticleShape.SMOKE,
      additive: false,
      curl: true,
      softFade: 0.65
    });
    this.streaks = particles.get('leywhip.streak', {
      capacity: 1200,
      shape: ParticleShape.STREAK,
      additive: true,
      stretch: true,
      softFade: 0.2
    });
    this.chips = particles.get('leywhip.chip', {
      capacity: 500,
      shape: ParticleShape.CHIP,
      additive: false,
      lit: true,
      softFade: 0.15
    });
    this.motes = particles.get('leywhip.mote', {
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
    this._resetWhip();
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
    this._whipPose(committed, fadeT);
    const u = this.u;
    const rise = committed ? 1 : Easing.outCubic(saturate(u));
    
    let grow;
    let open;
    let along;
    along = committed ? 1 : u; grow = 0.4 + 0.6 * rise; open = 1;
    let dissolve = 0;
    if (committed && fadeT >= 1) dissolve = saturate((fadeT - 1) * 1.15);
    else if (DISSOLVE_TRAVEL && !committed) dissolve = saturate(u * 0.55);
    const fade = committed && fadeT >= 1 ? 1 - (fadeT - 1) : 1;
    const phrase = committed ? (fadeT < 1 ? 1 : 2) : 0;
    this._groundPose(committed, fadeT);
    this._write(open, grow, along, dissolve, fade, phrase);
  }

  _resetWhip() {
    const w = this._whip;
    w.phase = this._seed > 5 ? Math.PI : 0;
    w.slammed = false;
    w.since = -1;
    w.dt = 0;
    w.sink = 0;
    for (let i = 0; i < MAX_BRANCHES; i++) {
      this._branchDice[i * 4] = Math.random();
      this._branchDice[i * 4 + 1] = Math.random();
      this._branchDice[i * 4 + 2] = Math.random();
      this._branchDice[i * 4 + 3] = Math.random();
      this._branchBorn[i] = -1;
      this._branchDust[i] = 0;
    }
    this._tipEmitter.reset();
    this._seamEmitter.reset();
    this._hideWhip();
  }

  _hideWhip() {
    this.cord.visible = false;
    this.halo.visible = false;
    this.fissure.visible = false;
    this.slabs.visible = false;
  }

  /** Seconds since the beat (negative in flight). */
  _since(committed, fadeT) {
    if (!committed) return -1;
    return fadeT < 1 ? fadeT * this.impactDuration : this.impactDuration + (fadeT - 1) * this.fadeDuration;
  }

  /** The ley path's sideways offset `s` metres down the line. */
  _lat(s) {
    const c = settings[ID];
    const w = (Math.PI * 2) / Math.max(0.5, c.whipWavelength);
    const ramp = Math.max(0.05, c.whipRamp);
    const x = saturate(s / ramp);
    return c.whipAmp * x * x * (3 - 2 * x) * Math.sin(s * w + this._whip.phase);
  }

  /**
   * The whip, every frame: the cord's curve (lash in flight, slam and crack
   * on the beat, writhe in the split, sink on the exit), the fissure and its
   * sideways cracks, and the heaved slabs.
   */
  _whipPose(committed, fadeT) {
    const c = settings[ID];
    const g = settings.global;
    const w = this._whip;
    const dt = w.dt;
    const since = this._since(committed, fadeT);
    if (committed && !w.slammed) {
      w.slammed = true;
      this._crack();
    }
    const length = Math.max(0.3, this.length);
    const sHand = c.handForward;
    const front = committed ? length : Math.max(this.front, sHand + 0.4);
    const slam = committed ? Easing.outCubic(saturate(since / Math.max(0.02, c.slamTime))) : 0;
    const sink = committed && fadeT >= 1 ? saturate((fadeT - c.whipSinkAt) / Math.max(0.05, c.whipSinkEnd - c.whipSinkAt)) : 0;
    w.sink = sink;
    const grow = committed ? 1 : 0.3 + 0.7 * Easing.outCubic(saturate(this.age / 0.1));
    const flick = committed ? c.flickAmp * Math.sin(since * c.flickRate) * Math.exp(-since / Math.max(0.02, c.flickDecay)) : 0;
    const writhe = committed ? c.writheAmp * saturate(since / 0.3) : 0;
    const t = this.age * g.animationSpeed;

    // The curve.
    const P = this._curve;
    const R = this._radii;
    const n = WHIP_RINGS;
    for (let r = 0; r < n; r++) {
      const q = r / (n - 1);
      const s = sHand + (front - sHand) * q;
      const path = this._lat(s);
      const blend = saturate(q * 4);
      const handLat = c.handSide + (path - c.handSide) * blend * blend * (3 - 2 * blend);
      const env = Math.sin(Math.PI * q);
      const lash = c.lashAmp * env * Math.sin(q * Math.PI * 2.6 - t * c.lashRate);
      const flightLat = handLat + lash;
      const flightY = c.handHeight + (c.whipTipHeight - c.handHeight) * q + c.whipCrest * Math.pow(env, 1.3);
      const rad = (c.whipRadius + (c.whipTipRadius - c.whipRadius) * Math.pow(q, 0.8)) * grow;
      const lieY = rad * 0.85 - sink * 0.4;
      let lat = flightLat + (path - flightLat) * slam;
      lat += flick * q * q * q * q;
      lat += writhe * Math.sin(s * 2.6 - t * c.writheRate);
      const y = flightY + (lieY - flightY) * slam;
      P[r * 3] = this.origin.x + this.direction.x * s + this.side.x * lat;
      P[r * 3 + 1] = y;
      P[r * 3 + 2] = this.origin.z + this.direction.z * s + this.side.z * lat;
      R[r] = rad;
    }
    this._writeCord();
    w.tipX = P[(n - 1) * 3];
    w.tipY = P[(n - 1) * 3 + 1];
    w.tipZ = P[(n - 1) * 3 + 2];
    const cs = this._cordSync;
    cs.len = front - sHand;
    cs.sink = sink;
    cs.slam = committed ? Math.exp(-since / 0.12) : 0;
    cs.seed = this._seed;
    this.cordMaterial.userData.sync(cs);
    this.haloMaterial.userData.sync(cs);
    this.cord.visible = sink < 0.999;
    this.halo.visible = this.cord.visible && c.whipHalo > 0.001 && c.whipHaloGlow > 0.01;

    this._fissurePose(committed, fadeT, since, length, front);
    this._whipShed(dt, committed, since, sink);
  }

  /** Rebuild the tube round the curve: a parallel-transport-free frame off the up axis. */
  _writeCord() {
    const P = this._curve;
    const R = this._radii;
    const n = WHIP_RINGS;
    const pos = this.cordGeometry.attributes.position.array;
    const nor = this.cordGeometry.attributes.normal.array;
    for (let r = 0; r < n; r++) {
      const r0 = Math.max(0, r - 1);
      const r1 = Math.min(n - 1, r + 1);
      _t.set(P[r1 * 3] - P[r0 * 3], P[r1 * 3 + 1] - P[r0 * 3 + 1], P[r1 * 3 + 2] - P[r0 * 3 + 2]);
      if (_t.lengthSq() < 1e-10) _t.copy(this.direction);
      _t.normalize();
      _ref.set(0, 1, 0);
      if (Math.abs(_t.y) > 0.95) _ref.copy(this.side);
      _n.crossVectors(_t, _ref).normalize();
      _bn.crossVectors(_n, _t).normalize();
      const rad = R[r];
      for (let k = 0; k < WHIP_SIDES; k++) {
        const a = (k / WHIP_SIDES) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = _n.x * ca + _bn.x * sa;
        const ny = _n.y * ca + _bn.y * sa;
        const nz = _n.z * ca + _bn.z * sa;
        const i = (r * WHIP_SIDES + k) * 3;
        pos[i] = P[r * 3] + nx * rad;
        pos[i + 1] = P[r * 3 + 1] + ny * rad;
        pos[i + 2] = P[r * 3 + 2] + nz * rad;
        nor[i] = nx;
        nor[i + 1] = ny;
        nor[i + 2] = nz;
      }
    }
    this.cordGeometry.attributes.position.needsUpdate = true;
    this.cordGeometry.attributes.normal.needsUpdate = true;
  }

  /** How many sideways cracks run along this line (the fan at the tip is extra). */
  _branchCount(length) {
    const c = settings[ID];
    return Math.max(0, Math.min(MAX_BRANCHES - FAN, Math.floor(length / Math.max(0.3, c.branchSpacing))));
  }

  /** The fissure's clock: the main split, each sideways crack and its slabs. */
  _fissurePose(committed, fadeT, since, length, front) {
    const c = settings[ID];
    const g = settings.global;
    const f = this._fissureSync;
    const heatLife = Math.max(0.05, c.fissureHeatLife);
    const seal = committed && fadeT >= 1 ? saturate((fadeT - c.fissureLetGo) / Math.max(0.05, 2 - c.fissureLetGo)) : 0;
    f.origin.copy(this.origin);
    f.dir.copy(this.direction);
    f.side.copy(this.side);
    f.front = committed ? length : this.front;
    f.amp = c.whipAmp;
    f.wave = (Math.PI * 2) / Math.max(0.5, c.whipWavelength);
    f.phase = this._whip.phase;
    f.ramp = Math.max(0.05, c.whipRamp);
    f.open = committed ? 0.6 + 0.4 * Easing.outCubic(saturate(since / 0.15)) : 0.6;
    f.heat = committed ? 0.18 + 0.82 * Math.exp(-since / heatLife) : 1;
    f.seal = seal * seal;
    f.alpha = saturate(1 - seal * 1.15);
    f.seed = this._seed;

    // The sideways cracks: born as the head crosses them, the fan on the beat.
    const nb = this._branchCount(length);
    const spacing = Math.max(0.3, c.branchSpacing);
    const settleK = committed ? saturate(since / 1.2) : 0;
    const slabSink = committed && fadeT >= 1 ? saturate((fadeT - c.slabSinkAt) / Math.max(0.05, 1.9 - c.slabSinkAt)) : 0;
    const slabsPer = Math.max(0, Math.min(2, Math.round(c.slabCount)));
    let count = 0;
    let slab = 0;
    for (let j = 0; j < nb + FAN; j++) {
      const d0 = this._branchDice[j * 4];
      const d1 = this._branchDice[j * 4 + 1];
      const d2 = this._branchDice[j * 4 + 2];
      const d3 = this._branchDice[j * 4 + 3];
      const fan = j >= nb;
      let sAt;
      let sign;
      let slant;
      let len;
      if (!fan) {
        sAt = (j + 0.5 + (d0 - 0.5) * 0.6) * spacing;
        if (sAt < 1 || sAt > length - 0.2) continue;
        sign = (j % 2 === 0 ? 1 : -1) * (d1 < 0.18 ? -1 : 1);
        slant = c.branchAngle * (0.5 + d2);
        len = c.branchLength * (0.6 + 0.6 * d3);
      } else {
        const k = j - nb;
        sAt = length;
        sign = k === 0 ? 1 : k === 1 ? -1 : (d1 < 0.5 ? 1 : -1);
        slant = k === 2 ? 1.25 : c.branchAngle * (1 + d2);
        len = c.branchLength * (0.5 + 0.35 * d3);
      }
      // Born when the head crosses it (the fan on the beat).
      if (this._branchBorn[j] < 0 && ((committed) || (!fan && this.front >= sAt))) this._branchBorn[j] = this.age;
      const born = this._branchBorn[j];
      const growK = born < 0 ? 0 : Easing.outCubic(saturate((this.age - born) / Math.max(0.02, c.branchGrow)));
      const path = this._lat(sAt);
      _a.copy(this.origin).addScaledVector(this.direction, sAt).addScaledVector(this.side, path);
      // Square to the line, slanted away from the caster.
      _b.copy(this.side).multiplyScalar(sign * Math.cos(slant)).addScaledVector(this.direction, Math.sin(slant)).normalize();
      const age = born < 0 ? 0 : this.age - born;
      const heat = (0.18 + 0.82 * Math.exp(-age / heatLife)) * (1 - seal);
      f.branchA[count].set(_a.x, _a.z, _b.x, _b.z);
      f.branchB[count].set(len, growK, heat, d0 * 10 + j);
      count++;
      if (growK > 0.01 && this._branchDust[j] === 0) {
        this._branchDust[j] = 1;
        this._crackDust(_a, _b, len);
      }
      // The slabs heaved beside it.
      for (let k = 0; k < slabsPer && slab < MAX_SLABS; k++) {
        const side = k === 0 ? 1 : -1;
        const along = len * growK * (0.42 + 0.2 * ((d2 + k * 0.37) % 1));
        const off = c.branchWidth * 1.6 + c.slabSize * 0.32;
        const px = _a.x + _b.x * along + -_b.z * side * off;
        const pz = _a.z + _b.z * along + _b.x * side * off;
        const heave = c.slabHeave * growK * (1 - c.slabSettle * settleK) * (0.75 + 0.5 * d3);
        const wobble = committed ? Math.sin(since * 9 + j) * Math.exp(-since / 0.35) * 0.08 : 0;
        const tilt = (c.slabTilt * growK * (1 - c.slabSettle * 0.6 * settleK) + wobble) * side;
        const yaw = Math.atan2(-_b.z, _b.x) + (d1 - 0.5) * 0.4;
        const sz = c.slabSize * (0.8 + 0.45 * ((d0 + k * 0.53) % 1));
        const y = heave - slabSink * (c.slabThickness + c.slabHeave + 0.12) + 0.02;
        _eu.set(tilt, yaw, 0, 'YXZ');
        _q.setFromEuler(_eu);
        _pos.set(px, y, pz);
        _sc.set(sz, Math.max(0.02, c.slabThickness), sz);
        if (growK < 0.01 || slabSink >= 0.999) this.slabs.setMatrixAt(slab, _zero);
        else this.slabs.setMatrixAt(slab, _m4.compose(_pos, _q, _sc));
        slab++;
      }
    }
    for (let i = count; i < MAX_BRANCHES; i++) f.branchB[i].set(0, 0, 0, 0);
    f.count = count;
    this.fissureMaterial.userData.sync(f);
    const width = 2 * (c.whipAmp + c.branchLength * 1.3 + c.fissureBed + 0.6);
    _mid.copy(this.origin).addScaledVector(this.direction, length * 0.5 + 0.6);
    this.fissure.position.set(_mid.x, 0.035, _mid.z);
    this.fissure.rotation.set(-Math.PI / 2, Math.atan2(this.direction.x, this.direction.z), 0);
    this.fissure.scale.set(width, length + c.branchLength * 1.4 + 1.2, 1);
    this.fissure.visible = f.alpha > 0.01 && c.fissureOpacity > 0.01;

    this.slabs.count = slab;
    this.slabs.instanceMatrix.needsUpdate = true;
    this.slabs.visible = slab > 0 && slabSink < 0.999;
    const ss = this._slabSync;
    ss.heat = committed ? (0.2 + 0.8 * Math.exp(-since / heatLife)) * (1 - seal) : 1;
    ss.seed = this._seed;
    this.slabMaterial.userData.sync(ss);
  }

  /** A crack runs out: dust and chips thrown along it. */
  _crackDust(at, dir, len) {
    const c = settings[ID];
    const g = settings.global;
    const n = Math.round(c.fissureDust * 0.25 * g.particleCount);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / Math.max(1, n);
      _pos.copy(at).addScaledVector(dir, len * k * 0.9).setY(0.08);
      _dir.copy(dir).multiplyScalar(0.6).setY(0.8);
      this._fillEmit(_pos, 0.15, _dir, c.dustSpeed * 0.5, 0.5, 0.5, c.dustLife * 1.4, 0.4);
      this.dust.emit(1, _emit);
    }
    const chips = Math.round(c.fissureDust * 0.15 * g.particleCount);
    if (chips > 0) {
      _pos.copy(at).addScaledVector(dir, len * 0.3).setY(0.1);
      this._fillEmit(_pos, len * 0.25, _up, c.chipSpeed * 0.7, 0.6, c.chipSize * 1.2, c.chipLife, 6);
      this.chips.emit(chips, _emit);
    }
  }

  /** The tip cracks sideways on the beat: a fan of sparks, a small dark burst, a punch. */
  _crack() {
    const c = settings[ID];
    const g = settings.global;
    const power = g.explosionIntensity;
    this.pointAt(1, _pos).addScaledVector(this.side, this._lat(this.length)).setY(0.35);
    this.ctx.shake.add(c.crackShake * power * g.cameraShake, 6, 24);
    this.lightBoost += c.crackLight * power;
    if (c.crackBurst > 0.01) {
      this.ctx.bursts.spawn(BurstMode.STORM, _pos, {
        radius: 0.12,
        endRadius: c.crackBurst * power,
        life: 0.3,
        intensity: 0.7,
        opacity: 0.45 * g.opacity,
        squash: 0.55,
        colorA: getColor(c.colorWhipHot),
        colorB: getColor(c.colorWhipSeam),
        colorC: getColor(c.colorWhipDeep)
      });
    }
    const sparks = Math.round(c.crackSparks * g.particleCount);
    for (let i = 0; i < sparks; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      _dir.copy(this.side).multiplyScalar(sign).addScaledVector(this.direction, 0.35).setY(0.35);
      this._fillEmit(_pos, 0.1, _dir, c.streakSpeed * 1.5, 0.35, 0.07, c.streakLife * 1.1, 2);
      this.streaks.emit(1, _emit);
    }
  }

  /** Sparks off the tip in flight; motes rising off the open seams in the linger. */
  _whipShed(dt, committed, since, sink) {
    const c = settings[ID];
    const g = settings.global;
    const w = this._whip;
    if (!committed) {
      const n = Math.round(this._tipEmitter.tick(dt, c.whipSparks) * g.particleCount);
      if (n > 0) {
        _pos.set(w.tipX, w.tipY, w.tipZ);
        _dir.copy(this.direction).multiplyScalar(-0.6).setY(0.5);
        this._fillEmit(_pos, 0.12, _dir, c.streakSpeed * 0.8, 0.7, 0.06, c.streakLife, 2);
        this.streaks.emit(n, _emit);
      }
    }
    const f = this._fissureSync;
    const rate = c.fissureMotes * (committed ? Math.max(0.15, f.heat) * (1 - f.seal) : 0.4);
    const m = Math.round(this._seamEmitter.tick(dt, rate) * g.particleCount);
    for (let i = 0; i < m; i++) {
      const pick = Math.floor(Math.random() * Math.max(1, f.count + 1));
      if (pick < f.count && f.branchB[pick].y > 0.05) {
        const A = f.branchA[pick];
        const B = f.branchB[pick];
        const along = Math.random() * B.x * B.y;
        _pos.set(A.x + A.z * along, 0.06, A.y + A.w * along);
      } else {
        const along = 1 + Math.random() * Math.max(0.1, f.front - 1);
        _pos.copy(this.origin).addScaledVector(this.direction, along).addScaledVector(this.side, this._lat(along)).setY(0.06);
      }
      this._fillEmit(_pos, 0.06, _up, c.moteSpeed, 0.3, 0.07, c.moteLife, 1);
      this.motes.emit(1, _emit);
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
    this._wearSeal(st, g);
  }

  /** The ley circle opens under the point the whip is reaching, and holds at the target. */
  _wearSeal(st, g) {
    this.pointAt(1, _end);
    const o = sealPose(this._sealPose, this, _end.x, _end.z, Math.max(2.4, st.radius * 2.2), st.fade, st.spin, g, 2);
    o.ringRadius = 0.62;
    o.ringLift = 1.0;
    this.arcaneSeal.update(o);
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
        _dir.set(Math.cos(ang + 1.2), 0.7, Math.sin(ang + 1.2));
        _emit.direction = _dir;
        this.dust.emit(1, _emit);
      }
    }
    const streakN = Math.round(this.streakEmitter.tick(dt, c.streakRate * strength) * g.particleCount);
    if (streakN > 0) {
      this._fillEmit(_end, 0.2, _dir, c.streakSpeed, 0.22, 0.08, c.streakLife, 2);
      for (let i = 0; i < streakN; i++) {
        const ang = this._spin * 1.7 + i;
        _dir.set(Math.cos(-ang), 1.0, Math.sin(-ang));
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
    const lateral = (dummy.position.x - _focus.x) * this.side.x + (dummy.position.z - _focus.z) * this.side.z;
    _dir.copy(this.side).multiplyScalar(lateral < 0 ? -1 : 1);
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
    this._whip.dt = dt;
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
    this._whip.dt = dt;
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
    this._hideWhip();
    this.arcaneSeal.hide();
  }

  dispose() {
    this.arcaneSeal.group.removeFromParent();
    this.arcaneSeal.dispose();
    this.cordGeometry.dispose();
    this.cordMaterial.dispose();
    this.haloMaterial.dispose();
    this.fissureGeometry.dispose();
    this.fissureMaterial.dispose();
    this.slabGeometry.dispose();
    this.slabMaterial.dispose();
    this.slabs.dispose();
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
  const folder = gui.addFolder('Ley Whip');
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

  const shape = folder.addFolder('1 · Shape — shear');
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

  const mark = folder.addFolder('13 · Mark — inscribed');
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

  const whip = folder.addFolder('15 · Whip');
  R(whip, c, 'whipRadius', 0.02, 0.6, 0.005, 'cord radius (m)');
  R(whip, c, 'whipTipRadius', 0.005, 0.3, 0.005, 'tip radius (m)');
  R(whip, c, 'whipCrest', 0, 4, 0.01, 'lash arc (m)');
  R(whip, c, 'whipTipHeight', 0, 2.5, 0.01, 'tip height (m)');
  R(whip, c, 'whipAmp', 0, 3, 0.01, 'path snake (m)');
  R(whip, c, 'whipWavelength', 0.5, 20, 0.1, 'snake wavelength (m)');
  R(whip, c, 'whipRamp', 0.05, 6, 0.05, 'snake ramps in (m)');
  R(whip, c, 'lashAmp', 0, 3, 0.01, 'lash ripple (m)');
  R(whip, c, 'lashRate', -60, 60, 0.5, 'lash rate (rad/s)');
  R(whip, c, 'slamTime', 0.02, 1, 0.01, 'slam (s)');
  R(whip, c, 'flickAmp', 0, 4, 0.01, 'crack sideways (m)');
  R(whip, c, 'flickRate', 0, 80, 0.5, 'crack rate (rad/s)');
  R(whip, c, 'flickDecay', 0.02, 2, 0.01, 'crack dies (s)');
  R(whip, c, 'writheAmp', 0, 1, 0.005, 'writhe (m)');
  R(whip, c, 'writheRate', -20, 20, 0.1, 'writhe rate (rad/s)');
  R(whip, c, 'whipSinkAt', 1, 1.95, 0.01, 'sinks at (fade)');
  R(whip, c, 'whipSinkEnd', 1.05, 2, 0.01, 'gone by (fade)');
  R(whip, c, 'whipSeamGlow', 0, 6, 0.05, 'seam glow');
  R(whip, c, 'whipPulseGlow', 0, 8, 0.05, 'pulse glow');
  R(whip, c, 'whipPulseRate', -10, 10, 0.05, 'pulses / s');
  R(whip, c, 'whipRimGlow', 0, 4, 0.05, 'rim glow');
  R(whip, c, 'whipHalo', 0, 0.6, 0.005, 'halo (m)');
  R(whip, c, 'whipHaloGlow', 0, 4, 0.05, 'halo glow');
  whip.addColor(c, 'colorWhipDeep').name('sheath, deep');
  whip.addColor(c, 'colorWhip').name('sheath');
  whip.addColor(c, 'colorWhipSeam').name('seam');
  whip.addColor(c, 'colorWhipHot').name('seam, hot');
  R(whip, c, 'whipSparks', 0, 600, 1, 'tip sparks / s');
  R(whip, c, 'crackSparks', 0, 400, 1, 'crack sparks');
  R(whip, c, 'crackBurst', 0, 4, 0.01, 'crack burst (m)');
  R(whip, c, 'crackShake', 0, 2, 0.01, 'crack punch');
  R(whip, c, 'crackLight', 0, 40, 0.5, 'crack light');

  const fissure = folder.addFolder('16 · Fissure');
  R(fissure, c, 'fissureOpacity', 0, 1.5, 0.01, 'opacity');
  R(fissure, c, 'fissureGlow', 0, 6, 0.05, 'seam glow');
  R(fissure, c, 'fissureWidth', 0.02, 1.5, 0.01, 'main crack (m)');
  R(fissure, c, 'fissureBed', 0.1, 5, 0.01, 'heaved bed (m)');
  R(fissure, c, 'branchSpacing', 0.3, 6, 0.05, 'cracks every (m)');
  R(fissure, c, 'branchLength', 0.1, 6, 0.05, 'crack length (m)');
  R(fissure, c, 'branchAngle', 0, 1.4, 0.01, 'crack slant (rad)');
  R(fissure, c, 'branchWidth', 0.02, 0.8, 0.005, 'crack width (m)');
  R(fissure, c, 'branchGrow', 0.02, 2, 0.01, 'crack runs out (s)');
  R(fissure, c, 'branchJag', 0, 1, 0.01, 'jag (m)');
  R(fissure, c, 'fissureHeatLife', 0.05, 5, 0.05, 'heat life (s)');
  R(fissure, c, 'fissurePulseRate', -8, 8, 0.05, 'ley pulses / s');
  R(fissure, c, 'fissurePulseGlow', 0, 6, 0.05, 'pulse glow');
  R(fissure, c, 'fissureLetGo', 1, 1.95, 0.01, 'seals at (fade)');
  R(fissure, c, 'fissureMotes', 0, 200, 1, 'motes / s');
  R(fissure, c, 'fissureDust', 0, 120, 1, 'dust per crack');
  fissure.addColor(c, 'colorFissureDeep').name('bed, deep');
  fissure.addColor(c, 'colorFissure').name('bed');

  const slabs = folder.addFolder('17 · Slabs');
  R(slabs, c, 'slabCount', 0, 2, 1, 'per crack');
  R(slabs, c, 'slabSize', 0.1, 3, 0.01, 'size (m)');
  R(slabs, c, 'slabThickness', 0.02, 1, 0.01, 'thickness (m)');
  R(slabs, c, 'slabHeave', 0, 1.5, 0.01, 'heave (m)');
  R(slabs, c, 'slabTilt', 0, 1.4, 0.01, 'tilt (rad)');
  R(slabs, c, 'slabSettle', 0, 1, 0.01, 'settles back');
  R(slabs, c, 'slabSinkAt', 1, 1.95, 0.01, 'sinks at (fade)');
  R(slabs, c, 'slabEdgeGlow', 0, 6, 0.05, 'edge glow');
  slabs.addColor(c, 'colorSlabDeep').name('stone, deep');
  slabs.addColor(c, 'colorSlab').name('stone');

  const light = folder.addFolder('Light');
  light.addColor(c, 'lightColor').name('colour');
  R(light, c, 'lightIntensity', 0, 30, 0.1, 'intensity');
  R(light, c, 'lightRadius', 1, 40, 0.1, 'radius');
  R(light, c, 'lightFlicker', 0, 1, 0.01, 'flicker');
  R(light, c, 'impactLight', 0, 40, 0.5, 'light punch');
}
