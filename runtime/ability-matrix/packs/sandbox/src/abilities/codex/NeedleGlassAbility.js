import { InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { Ability } from '../Ability.js';
import { DetailLayer } from './DetailLayer.js';
import { RigHero } from './RigHero.js';
import { createSpellBodyGeometry } from './PureBodyGeometries.js';
import { LineTrail } from './LineTrail.js';
import { createNeedleGlassPieceGeometry, createNeedleGlassHeroGeometry } from '../../assets/codex/NeedleGlassGeometry.js';
import { createNeedleGlassPrismGeometry, createNeedleGlassSheetGeometry } from '../../assets/codex/NeedleGlassSignatureGeometry.js';
import {
  createNeedleGlassBodyMaterial,
  createNeedleGlassLensMaterial,
  createNeedleGlassGroundMaterial,
  createNeedleGlassVoiceMaterial,
  createNeedleGlassDetailMaterial,
  createNeedleGlassTrailMaterial,
  createNeedleGlassScarMaterial,
  createNeedleGlassGlassMaterial,
  createNeedleGlassSheetMaterial
} from '../../materials/codex/NeedleGlassMaterials.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';
import { RateEmitter } from '../../particles/ParticleEngine.js';
import { DecalType } from '../../effects/GroundDecals.js';
import { BurstMode } from '../../effects/BurstSphere.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { getColor } from '../../utils/color.js';
import { saturate, lerp, Easing } from '../../utils/math.js';

export const ID = 'needleglass';

const TWIST = 'hinge';
const ARCH = 'pendulum';
const HIT = 'swing';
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
const _up = new Vector3(0, 1, 0);

/** Felled bodies one cast can keep marked at once. */
const MAX_MARKS = 12;
/** Sections the needle can be built of (and shards it breaks into). */
const MAX_SEG = 12;
/** Big shards that can burst out at the far stop. */
const MAX_CLUSTER = 7;
const MAX_GLASS = MAX_SEG + 1 + MAX_CLUSTER;
const TAU = Math.PI * 2;
const _o = new Object3D();
const _q = new Quaternion();
const _qa = new Quaternion();
const _qb = new Quaternion();
const _hinge = new Vector3();
const _tip = new Vector3();
const _axis = new Vector3();
const _a = new Vector3();
const _p0 = new Vector3();
const _p1 = new Vector3();
const _g = new Vector3();
const _tilt = new Vector3();
const _s0 = new Vector3();
const _s1 = new Vector3();

/** Stable 0..1 dice from a seed and two indices. */
function dice(seed, i, k) {
  const h = Math.sin(seed * 91.7 + i * 12.9898 + k * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * NEEDLE GLASS — crystal, line cast.
 *
 * Crystal — a needle of glass swings across the cast and shatters on the far side.
 *
 * The needle is hinged at the hand and shatters at the far stop, not on the way through.
 *
 * The read is `hinge`: hit timing `travel`, blow `swing`.
 *
 * ## Layers
 *
 *   1. **body** — the hinge placement, in its own shader.
 *   2. **lens** — the same placement into the distortion buffer.
 *   3. **ground** — a filled crystal field under the strip the head has crossed: it lands behind a hot lip on the beat, holds through the linger with the element's pattern carved in, cools and breaks up; a filled residue decal outlives the cast.
 *   4. **voice** — a bore riding alongside the body, spun with the cast.
 *   5. **detail** — an InstancedMesh of the cast's own authored piece (`createNeedleGlassPieceGeometry`); each piece folds part by part as the cast rises and beats.
 *   6. **hero** — one larger authored rig (`createNeedleGlassHeroGeometry`), stood by its archetype (pendulum): hinged at the hand, swung across the cast.
 *      Hero and pieces are matter: sun-lit, opaque, shadow-casting (LAYER.SHAPED), the ramp as albedo, only hot parts glowing. The rig is framed to the body height (`heroMinSpan`) and kept under `heroMaxHeight`.
 *   7. **shed** — dust, streaks, chips and motes on RateEmitters.
 *   8. **aftershock** — a second, smaller beat when the fade starts.
 *   9. **bodies** — `handlesOwnHits`: the needle is hinged at the hand and shatters at the far stop, not on the way through.
 *  10. **mark** — a felled body is glassed over: `corrode` stains it toward the
 *      element's look over `markTime` and it sheds motes for `markLife`.
 *
 * The cast leaves the fist in a flare of sparks (`handFlare`, `handSparks`).
 *
 * ## The needle (upgrade pass — the cast's own silhouette)
 *
 * The template body, voice, lens, rig (the stray white arc), pieces, strip
 * field, ribbon, scar and wake are off by default (their opacity / count keys
 * are 0). The spell's noun is now a needle of dark smoky amethyst glass
 * (`createNeedleGlassPrismGeometry` sections, `createNeedleGlassGlassMaterial`:
 * opaque, glossy, `LAYER.WORLD`, shadows; the light is cut into its arrises
 * and refracted bands), and the glass it leaves on the floor
 * (`createNeedleGlassSheetMaterial`):
 *
 *  - **travel** — the needle grows out of a hinge stone at the hand and runs
 *    down the line with its point on the head, `needleSegments` tapering
 *    sections joined by lit seams, the point swinging a little either side of
 *    the line as it goes (`needleSway`, well inside `hitRadius`). Under it the
 *    floor turns to a strip of crazed glass. Hits are unchanged: bodies at the
 *    head are cut as it passes, thrown along the sweeping blow.
 *  - **impact** — the point drives into the floor at the end (`plunge*`).
 *  - **the swing** — then, hinged at the hand, the whole needle swings across
 *    the cast (`swingShare` × `sweep`), overshooting and settling at the far
 *    stop; the sheet follows it, a filled, hinge-centred sector of glass.
 *  - **the shatter (far side)** — at the far stop it breaks: every section
 *    hops free and lands standing as a shard (`shard*`), a cluster of big
 *    shards bursts out where the point was (`cluster*`), glass chips and pale
 *    sparks fly, the camera punches and the light flares — never white.
 *  - **linger** — the shards stand cooling, refracted light sliding across
 *    their facets, and settle and lean into the floor; the sheet's seams cool.
 *  - **exit** — from `exitFrom` the shards crumble into the floor in chips
 *    and the sheet breaks up pane by pane.
 *
 * Every metre, rate and colour is read from `settings.needleglass` each frame.
 * A cast only captures a seed and an integrated spin.
 */
export class NeedleGlassAbility extends Ability {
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
    this.bodyMaterial = createNeedleGlassBodyMaterial();
    this.lensMaterial = createNeedleGlassLensMaterial();
    this.groundMaterial = createNeedleGlassGroundMaterial();
    this.voiceMaterial = createNeedleGlassVoiceMaterial();
    this.detailMaterial = createNeedleGlassDetailMaterial();
    this.heroMaterial = createNeedleGlassDetailMaterial(true);
    this.detail = new DetailLayer(createNeedleGlassPieceGeometry(), this.detailMaterial);
    this.group.add(this.detail.mesh);
    this.rig = new RigHero(createNeedleGlassHeroGeometry(), this.heroMaterial, ARCH, ZONE);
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
    this.trailMaterial = createNeedleGlassTrailMaterial();
    this.scarMaterial = createNeedleGlassScarMaterial();
    this.trail = new LineTrail(TWIST, this.trailMaterial, this.scarMaterial);
    this.trail.onWake = (point, lane, s) => this._wake(point, lane, s);
    this.group.add(this.trail.scarMesh, this.trail.trailMesh);
    this._buildGlass();
  }

  /** The needle, its shards and the swept sheet — the cast's own hero. */
  _buildGlass() {
    this.prismGeometry = createNeedleGlassPrismGeometry();
    this.glassTaper = new InstancedBufferAttribute(new Float32Array(MAX_GLASS), 1);
    this.glassFresh = new InstancedBufferAttribute(new Float32Array(MAX_GLASS), 1);
    this.prismGeometry.setAttribute('aTaper', this.glassTaper);
    this.prismGeometry.setAttribute('aFresh', this.glassFresh);
    this.glassMaterial = createNeedleGlassGlassMaterial();
    this.glass = new InstancedMesh(this.prismGeometry, this.glassMaterial, MAX_GLASS);
    this.glass.count = 0;
    this.glass.layers.set(LAYER.WORLD);
    this.glass.castShadow = true;
    this.glass.receiveShadow = true;
    this.glass.customDepthMaterial = this.glassMaterial.userData.depth;
    this.glass.frustumCulled = false;
    this.glass.visible = false;
    this.group.add(this.glass);
    this.sheetGeometry = createNeedleGlassSheetGeometry();
    this.sheetMaterial = createNeedleGlassSheetMaterial();
    this.sheet = this._mesh(this.sheetGeometry, this.sheetMaterial, LAYER.VFX, 2);
    this._sheetP = { hinge: new Vector3(), dir: new Vector3(0, 0, 1), side: new Vector3(1, 0, 0), reach: 1, swept: 0, heat: 1, erode: 0 };
    this._shattered = false;
    this._crumbled = false;
  }

  /** Seconds since the beat (−1 before it). */
  _since(fadeT) {
    if (fadeT < 0) return -1;
    return fadeT < 1 ? fadeT * this.impactDuration : this.impactDuration + (fadeT - 1) * this.fadeDuration;
  }

  /** Seconds after the beat the needle shatters at its far stop. */
  _shatterAt() {
    const c = settings[ID];
    const L = settings.global.lifetime;
    return (c.plungeTime + c.swingDelay + c.swingTime + c.shatterDelay) * L;
  }

  /** The swing's angle at `since` seconds after the beat: across, overshooting, settling. */
  _swingAngle(since) {
    const c = settings[ID];
    const L = settings.global.lifetime;
    if (since < 0) return 0;
    const f = saturate((since - (c.plungeTime + c.swingDelay) * L) / Math.max(0.02, c.swingTime * L));
    const sn = Math.sin(Math.PI * f);
    return c.sweep * c.swingShare * (Easing.inOutCubic(f) + c.swingOvershoot * sn * sn * f);
  }

  /** The radius of the needle at s (0 hinge .. 1 point). */
  _radiusAt(s) {
    const c = settings[ID];
    return c.needleBase * Math.pow(Math.max(0, 1 - s), Math.max(0.05, c.needleTaper));
  }

  /**
   * Where the hinge and the point are at `since` (−1 = in flight): the hinge at
   * the hand, the point on the head (swaying) or, after the beat, plunged and
   * swung across on the hinge.
   */
  _needleEnds(since, hinge, tip) {
    const c = settings[ID];
    const L = settings.global.lifetime;
    hinge.copy(this.origin).addScaledVector(this.direction, c.handForward).addScaledVector(this.side, c.handSide).setY(c.handHeight);
    if (since < 0) {
      this.pointAt(this.u, tip);
      const reach = Math.max(0, this.front - c.handForward);
      tip.addScaledVector(this.side, c.needleSway * Math.sin(this.age * c.needleSwayRate) * saturate(reach / 4));
      tip.y = c.needleTipHeight;
      if (tip.distanceTo(hinge) < 0.4) tip.copy(hinge).addScaledVector(this.direction, 0.4);
      return;
    }
    this.pointAt(1, tip);
    const plunge = Easing.outCubic(saturate(since / Math.max(0.02, c.plungeTime * L)));
    const phi = this._swingAngle(since);
    const dx = tip.x - hinge.x;
    const dz = tip.z - hinge.z;
    const along = dx * this.direction.x + dz * this.direction.z;
    const across = dx * this.side.x + dz * this.side.z;
    const al = along * Math.cos(phi) - across * Math.sin(phi);
    const ac = along * Math.sin(phi) + across * Math.cos(phi);
    tip.copy(hinge).addScaledVector(this.direction, al).addScaledVector(this.side, ac);
    tip.y = c.needleTipHeight * (1 - plunge) - c.plungeDepth * plunge;
  }

  /** Pose section k of n of the needle between hinge and point into `_o` (scale and taper too). */
  _section(k, n, hinge, tip) {
    const c = settings[ID];
    _a.subVectors(tip, hinge);
    const D = Math.max(0.05, _a.length());
    _a.divideScalar(D);
    const s0 = k / n;
    const s1 = (k + 1) / n;
    const r0 = Math.max(0.01, this._radiusAt(s0));
    const segLen = (D / n) * (1 - c.needleGap);
    _o.position.copy(hinge).addScaledVector(_a, D * s0);
    _o.quaternion.setFromUnitVectors(_up, _a);
    _o.scale.set(r0, segLen, r0);
    return k === n - 1 ? 0 : this._radiusAt(s1) / r0;
  }

  /** Write the current `_o` as glass instance i. */
  _put(i, taper, fresh) {
    _o.updateMatrix();
    this.glass.setMatrixAt(i, _o.matrix);
    this.glassTaper.array[i] = taper;
    this.glassFresh.array[i] = fresh;
  }

  /**
   * Pose the needle (or its shards) and the sheet this frame. Presentation only.
   *
   * @param {number} fadeT -1 in travel; the onFade clock (0..2) after the beat
   */
  _poseGlass(fadeT) {
    const c = settings[ID];
    const g = settings.global;
    const L = g.lifetime;
    const n = Math.max(1, Math.min(MAX_SEG, Math.round(c.needleSegments)));
    const since = this._since(fadeT);
    const shatterAt = this._shatterAt();
    const broken = since >= shatterAt;
    const exit = fadeT > c.exitFrom ? Easing.inOutCubic(saturate((fadeT - c.exitFrom) / Math.max(0.05, 2 - c.exitFrom))) : 0;
    const total = this.impactDuration + this.fadeDuration;
    let count = 0;
    this._needleEnds(since, _hinge, _tip);
    if (!broken) {
      // The needle, whole: sections hinge to point, the point hottest.
      const grow = Easing.outCubic(saturate(this.age / Math.max(0.02, c.needleGrow)));
      if (grow < 1) _tip.lerpVectors(_hinge, _tip, grow);
      const swinging = since >= 0 ? 0.5 + 0.5 * Math.sin(Math.PI * saturate(since / Math.max(0.05, shatterAt))) : 0;
      for (let k = 0; k < n; k++) {
        const taper = this._section(k, n, _hinge, _tip);
        this._put(count++, taper, 0.35 + 0.55 * ((k + 1) / n) + 0.5 * swinging);
      }
      // The hinge stone at the hand: a short point turned back, so the needle is double-terminated.
      _a.subVectors(_tip, _hinge).normalize().multiplyScalar(-1);
      _o.position.copy(_hinge);
      _o.quaternion.setFromUnitVectors(_up, _a);
      const r0 = Math.max(0.01, this._radiusAt(0));
      _o.scale.set(r0, c.hingeSize, r0);
      this._put(count++, 0, 0.6);
    } else {
      // Shattered: each section hops free and stands as a shard where it fell.
      const local = since - shatterAt;
      const f = saturate(local / Math.max(0.02, c.shardFly * L));
      const settle = saturate((local - c.shardFly * L) / Math.max(0.1, total - shatterAt - c.shardFly * L));
      const fresh = 0.3 + 1.2 * Math.exp(-local / Math.max(0.05, c.glassCool * L));
      for (let k = 0; k < n; k++) {
        const taper0 = this._section(k, n, _hinge, _tip);
        _s0.copy(_o.position);
        _qa.copy(_o.quaternion);
        const len0 = _o.scale.y;
        const w0 = _o.scale.x;
        // Where it stands: under the middle of its section, scattered a little off the line.
        _g.copy(_s0).addScaledVector(_a, len0 * 0.5);
        _g.addScaledVector(this.side, (dice(this._seed, k, 1) - 0.5) * 0.6).addScaledVector(this.direction, (dice(this._seed, k, 2) - 0.5) * 0.4);
        _g.y = -0.08 - c.shardSettle * settle - 0.6 * exit;
        const h = Math.min(c.shardMaxHeight, Math.max(0.45, len0 * c.shardHeight)) * (1 - exit);
        const w = Math.max(c.shardMinWidth, w0 * 1.15);
        const ta = dice(this._seed, k, 3) * TAU;
        _tilt.set(Math.cos(ta), 0, Math.sin(ta));
        _axis.crossVectors(_up, _tilt).normalize();
        _qb.setFromAxisAngle(_axis, (c.shardTilt * (0.4 + 0.6 * dice(this._seed, k, 4)) + c.shardLean * settle) * (k % 2 === 0 ? 1 : -1));
        _q.setFromAxisAngle(_up, dice(this._seed, k, 5) * TAU);
        _qb.multiply(_q);
        const e = Easing.outCubic(f);
        _o.position.lerpVectors(_s0, _g, e);
        _o.position.y += c.shardHop * 4 * f * (1 - f) * (0.6 + 0.6 * dice(this._seed, k, 6));
        _o.quaternion.copy(_qa).slerp(_qb, e);
        _o.scale.set(w0 + (w - w0) * e, len0 + (h - len0) * e, w0 + (w - w0) * e);
        if (_o.scale.y < 0.02) continue;
        this._put(count++, taper0 + (c.shardPoint - taper0) * e, fresh);
      }
      // The cluster bursting out where the point stopped.
      const K = Math.max(0, Math.min(MAX_CLUSTER, Math.round(c.clusterShards)));
      _p1.copy(_tip).setY(0);
      for (let k = 0; k < K; k++) {
        const t = local - k * 0.03;
        if (t <= 0) continue;
        const pop = Easing.outBack(saturate(t / 0.2));
        const h = c.clusterHeight * (k === 0 ? 1 : 0.5 + 0.4 * dice(this._seed, k, 7)) * pop * (1 - exit) * (1 - 0.15 * settle);
        if (h < 0.02) continue;
        const ang = (k / Math.max(1, K)) * TAU + dice(this._seed, 9, k) * 0.8;
        _tilt.set(Math.cos(ang), 0, Math.sin(ang));
        _axis.crossVectors(_up, _tilt).normalize();
        _o.position.copy(_p1).addScaledVector(_tilt, k === 0 ? 0 : 0.3 + 0.25 * dice(this._seed, k, 8));
        _o.position.y = -0.12 - 0.5 * exit;
        _o.quaternion.setFromAxisAngle(_axis, k === 0 ? 0.1 : c.clusterSplay * (0.7 + 0.5 * dice(this._seed, k, 10)));
        _q.setFromAxisAngle(_up, dice(this._seed, k, 11) * TAU);
        _o.quaternion.multiply(_q);
        const w = c.clusterWidth * (k === 0 ? 1 : 0.6 + 0.3 * dice(this._seed, k, 12)) * Math.min(1, pop + 0.2);
        _o.scale.set(w, h, w);
        this._put(count++, c.shardPoint, fresh * 1.1);
      }
    }
    this.glass.count = count;
    this.glass.instanceMatrix.needsUpdate = true;
    this.glassTaper.needsUpdate = true;
    this.glassFresh.needsUpdate = true;
    this.glass.visible = count > 0;
    this.glassMaterial.userData.sync();
    // The sheet: a strip under the needle in flight, then the swept sector.
    const p = this._sheetP;
    p.hinge.copy(_hinge).setY(0);
    p.dir.copy(this.direction);
    p.side.copy(this.side);
    const reachNow = since < 0 ? Math.max(0.3, this.front - c.handForward) : Math.max(0.3, this.length - c.handForward);
    p.reach = reachNow + (since < 0 ? 0 : 0.6);
    p.swept = since < 0 ? 0 : this._swingAngle(Math.min(since, shatterAt));
    p.heat = since < 0 ? 1 : 0.35 + 0.65 * Math.exp(-since / Math.max(0.05, c.glassCool * 2 * L));
    p.erode = exit;
    this.sheetMaterial.userData.sync(p);
    this.sheet.position.copy(p.hinge).setY(0.03);
    const size = 2 * (p.reach + 1.5);
    this.sheet.scale.set(size, 1, size);
    this.sheet.visible = c.sheetOpacity > 0.01 && exit < 0.999;
  }

  /** The far stop: the needle breaks — glass chips and pale sparks along it, a crack, a punch. */
  _shatter() {
    const c = settings[ID];
    const g = settings.global;
    this._needleEnds(this._shatterAt(), _hinge, _tip);
    const chips = Math.round(c.shatterChips * g.particleCount * g.explosionIntensity);
    const sparks = Math.round(c.shatterSparks * g.particleCount);
    const spots = 4;
    for (let k = 0; k < spots; k++) {
      _pos.lerpVectors(_hinge, _tip, (k + 0.5) / spots + 0.12);
      _pos.y = Math.max(0.2, _pos.y);
      if (chips > 0) {
        this._fillEmit(_pos, 0.35, _up, c.chipSpeed * 1.2, 0.85, c.chipSize * 1.6, c.chipLife * 1.3, 9);
        this.chips.emit(Math.ceil(chips / spots), _emit);
      }
      if (sparks > 0) {
        this._fillEmit(_pos, 0.25, _up, c.streakSpeed, 0.9, 0.06, c.streakLife * 1.3, 2);
        this.streaks.emit(Math.ceil(sparks / spots), _emit);
      }
    }
    _pos.copy(_tip).setY(0);
    this.ctx.decals.spawn(DecalType.CRACK, _pos, {
      radius: 1.6,
      life: c.groundLife * g.lifetime,
      width: 0.08,
      intensity: 0.7,
      colorA: getColor(c.colorGlassDeep),
      colorB: getColor(c.colorGlassBody),
      height: 0.034
    });
    this.ctx.decals.spawn(DecalType.FROST, _pos, {
      radius: 1.4,
      life: c.groundLife * g.lifetime,
      width: 0.5,
      intensity: 0.8,
      colorA: getColor(c.colorSheet),
      colorB: getColor(c.colorSheetSeam),
      height: 0.028
    });
    this.ctx.shake.add(c.shatterShake * g.cameraShake * g.explosionIntensity, 5, 20);
    this.lightBoost += c.shatterLight * g.explosionIntensity;
  }

  /** The exit: every shard crumbles into the floor in chips. */
  _crumble() {
    const c = settings[ID];
    const g = settings.global;
    const m = Math.round(c.crumbleChips * g.particleCount);
    if (m <= 0) return;
    const n = Math.max(1, Math.min(MAX_SEG, Math.round(c.needleSegments)));
    for (let k = 0; k < n; k++) {
      _pos.lerpVectors(_hinge, _tip, (k + 0.5) / n).setY(0.5);
      this._fillEmit(_pos, 0.3, _up, c.chipSpeed * 0.6, 0.7, c.chipSize * 1.2, c.chipLife, 6);
      this.chips.emit(m, _emit);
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
    this.dust = particles.get('needleglass.dust', {
      capacity: 900,
      shape: ParticleShape.SMOKE,
      additive: false,
      curl: true,
      softFade: 0.65
    });
    this.streaks = particles.get('needleglass.streak', {
      capacity: 1200,
      shape: ParticleShape.CHIP,
      additive: true,
      stretch: true,
      softFade: 0.2
    });
    this.chips = particles.get('needleglass.chip', {
      capacity: 500,
      shape: ParticleShape.CHIP,
      additive: false,
      lit: true,
      softFade: 0.15
    });
    this.motes = particles.get('needleglass.mote', {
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
    this.trail.reset();
    this._shattered = false;
    this._crumbled = false;
    this.glass.count = 0;
    this.glass.visible = false;
    this.sheet.visible = false;
    this.detail.hide();
    this.rig.hide();
    this.body.visible = false;
    this.voice.visible = false;
    this.lens.visible = false;
    this.ground.visible = false;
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
    this.trail.show(this.isActive && (c.trailOpacity > 0.01 || c.scarOpacity > 0.01));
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
        _dir.set(Math.cos(ang), 0.85, Math.sin(ang));
        _emit.direction = _dir;
        this.dust.emit(1, _emit);
      }
    }
    const streakN = Math.round(this.streakEmitter.tick(dt, c.streakRate * strength) * g.particleCount);
    if (streakN > 0) {
      this._fillEmit(_end, 0.2, _dir, c.streakSpeed, 0.22, 0.08, c.streakLife, 2);
      for (let i = 0; i < streakN; i++) {
        const ang = this._spin * 1.7 + i;
        _dir.set(Math.cos(ang) * 0.3, 1.4, Math.sin(ang) * 0.3);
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
    const ang = lerp(-settings[ID].sweep, settings[ID].sweep, saturate(this._state.along));
    _dir.copy(this.direction).multiplyScalar(Math.cos(ang)).addScaledVector(this.side, Math.sin(ang));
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
   * low dust shell, real fragments thrown up and out with dust rolled along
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
    this.ctx.decals.spawn(DecalType.FROST, _end, {
      radius: Math.max(0.5, c.groundWidth * c.groundStainReach) * power,
      life: c.groundLife * g.lifetime,
      width: 0.8,
      intensity: c.groundStain,
      colorA: getColor(c.colorGroundA),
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

  /** Seconds the head takes over the whole line — the trail's clock. */
  _travelTime() {
    return Math.max(0.05, this.length / Math.max(1, settings[ID].speed * settings.global.speed));
  }

  /** Where the head crosses each `wakeSpacing` metre: a frost decal and a few chips. */
  _wake(point, lane, s) {
    const c = settings[ID];
    const g = settings.global;
    _pos.copy(point).setY(0);
    this.ctx.decals.spawn(DecalType.FROST, _pos, {
      radius: c.wakeRadius * (0.8 + 0.4 * Math.random()),
      life: c.wakeLife * g.lifetime,
      width: 0.08,
      intensity: 0.75,
      colorA: getColor(c.colorScarA),
      colorB: getColor(c.colorB),
      height: 0.03
    });
    const chips = Math.round(c.wakeChips * g.particleCount);
    if (chips > 0) {
      this._fillEmit(_pos.setY(0.1), 0.25, _up, c.chipSpeed * 0.6, 0.8, c.chipSize, c.chipLife, 3);
      this.chips.emit(chips, _emit);
    }
  }

  onTravel(dt) {
    const c = settings[ID];
    const g = settings.global;
    this._spin += dt * c.spinSpeed * g.animationSpeed;
    this._pose(false, 0);
    this._palette();
    this._shed(dt, 0.35 + 0.65 * this._state.grow);
    this.trail.tick(dt, this._state.along, this._state, c.wakeSpacing);
    if (WHEN === 'travel' || WHEN === 'part' || WHEN === 'late') this._strike(false);
    this._poseGlass(-1);
    this._updateMarks(dt);
    this.ctx.shake.rumble(0.035 * c.impactShake * g.cameraShake, dt);
  }

  onImpact() {
    this._beat();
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
    this.trail.tick(dt, 1, this._state, c.wakeSpacing);
    if (WHEN === 'return') this._strike(false);
    this._poseGlass(t);
    if (!this._shattered && this._since(t) >= this._shatterAt()) {
      this._shattered = true;
      this._shatter();
    }
    if (!this._crumbled && t > c.exitFrom) {
      this._crumbled = true;
      this._crumble();
    }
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
    this.glass.visible = false;
    this.sheet.visible = false;
  }

  dispose() {
    this.glass.dispose();
    this.prismGeometry.dispose();
    this.glassMaterial.dispose();
    this.sheetGeometry.dispose();
    this.sheetMaterial.dispose();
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
  const folder = gui.addFolder('Needle Glass');
  const R = Editor.range;

  const cast = folder.addFolder('The cast');
  R(cast, c, 'range', 4, 40, 0.1, 'max range');
  R(cast, c, 'minRange', 0, 12, 0.1, 'min range');
  R(cast, c, 'speed', 2, 60, 0.5, 'travel (m/s)');
  R(cast, c, 'cooldown', 0, 8, 0.05, 'cooldown');
  R(cast, c, 'impactTime', 0.05, 3, 0.01, 'impact (s)');
  R(cast, c, 'fadeTime', 0.05, 4, 0.01, 'fade (s)');
  
  Editor.castAnimation(cast, c);

  const hand = folder.addFolder('0 · Hand');
  R(hand, c, 'handForward', -0.5, 2, 0.01, 'forward (m)');
  R(hand, c, 'handSide', -1, 1, 0.01, 'side (m)');
  R(hand, c, 'handHeight', 0.2, 2.5, 0.01, 'height (m)');
  R(hand, c, 'handFlare', 0, 3, 0.01, 'flare (m)');
  R(hand, c, 'handSparks', 0, 120, 1, 'sparks');
  R(hand, c, 'handMotes', 0, 80, 1, 'motes');

  const shape = folder.addFolder('1 · Shape — hinge');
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
  R(pieces, c, 'detailRough', 0, 1, 0.01, 'roughness');
  R(pieces, c, 'detailMetal', 0, 1, 0.01, 'metalness');
  R(pieces, c, 'detailShadow', 0, 1, 1, 'cast shadow');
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
  R(hero, c, 'heroRough', 0, 1, 0.01, 'roughness');
  R(hero, c, 'heroMetal', 0, 1, 0.01, 'metalness');
  R(hero, c, 'heroShadow', 0, 1, 1, 'cast shadow');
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

  const mark = folder.addFolder('13 · Mark — glassed over');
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

  const needle = folder.addFolder('15 · The needle');
  R(needle, c, 'needleSegments', 1, 12, 1, 'sections');
  R(needle, c, 'needleBase', 0.02, 1.5, 0.01, 'radius at the hinge (m)');
  R(needle, c, 'needleTaper', 0.1, 2, 0.01, 'taper');
  R(needle, c, 'needleGap', 0, 0.3, 0.005, 'seams');
  R(needle, c, 'needleTipHeight', 0, 3, 0.01, 'point height (m)');
  R(needle, c, 'needleSway', 0, 1.1, 0.01, 'point sway (m)');
  R(needle, c, 'needleSwayRate', 0, 30, 0.1, 'sway rate');
  R(needle, c, 'hingeSize', 0, 2, 0.01, 'hinge stone (m)');
  R(needle, c, 'needleGrow', 0.02, 1, 0.01, 'leaves the hand in (s)');
  R(needle, c, 'plungeDepth', 0, 2, 0.01, 'plunge (m)');
  R(needle, c, 'plungeTime', 0.02, 0.5, 0.01, 'plunge (s)');
  R(needle, c, 'swingShare', 0, 1.5, 0.01, 'swing (× sweep)');
  R(needle, c, 'swingDelay', 0, 0.5, 0.01, 'swings after (s)');
  R(needle, c, 'swingTime', 0.05, 1.5, 0.01, 'swing (s)');
  R(needle, c, 'swingOvershoot', 0, 0.6, 0.01, 'overshoot');

  const shatter = folder.addFolder('16 · The shatter');
  R(shatter, c, 'shatterDelay', 0, 0.6, 0.01, 'at the stop for (s)');
  R(shatter, c, 'shardFly', 0.02, 1, 0.01, 'shards land in (s)');
  R(shatter, c, 'shardHop', 0, 3, 0.01, 'hop (m)');
  R(shatter, c, 'shardHeight', 0.2, 4, 0.01, 'height (× section)');
  R(shatter, c, 'shardMaxHeight', 0.2, 5, 0.01, 'tallest (m)');
  R(shatter, c, 'shardMinWidth', 0.02, 1, 0.01, 'thinnest (m)');
  R(shatter, c, 'shardPoint', 0, 1, 0.01, 'top (× root)');
  R(shatter, c, 'shardTilt', 0, 1.2, 0.01, 'lean (rad)');
  R(shatter, c, 'shardSettle', 0, 1.5, 0.01, 'sinks (m)');
  R(shatter, c, 'shardLean', 0, 1, 0.01, 'leans over (rad)');
  R(shatter, c, 'clusterShards', 0, 7, 1, 'far-stop shards');
  R(shatter, c, 'clusterHeight', 0, 5, 0.05, 'their height (m)');
  R(shatter, c, 'clusterWidth', 0.02, 1.5, 0.01, 'their radius (m)');
  R(shatter, c, 'clusterSplay', 0, 1.4, 0.01, 'splay (rad)');
  R(shatter, c, 'shatterChips', 0, 200, 1, 'chips');
  R(shatter, c, 'shatterSparks', 0, 200, 1, 'sparks');
  R(shatter, c, 'shatterShake', 0, 2, 0.01, 'camera punch');
  R(shatter, c, 'shatterLight', 0, 40, 0.5, 'light punch');
  R(shatter, c, 'exitFrom', 1, 1.95, 0.01, 'crumbles from');
  R(shatter, c, 'crumbleChips', 0, 60, 1, 'crumble chips');

  const glass = folder.addFolder('17 · The glass');
  R(glass, c, 'glassGlow', 0, 8, 0.05, 'glow');
  R(glass, c, 'glassEdge', 0.005, 0.4, 0.005, 'arris width');
  R(glass, c, 'glassRefract', 0, 3, 0.01, 'refracted bands');
  R(glass, c, 'glassRefractScale', 0.1, 12, 0.1, 'band scale');
  R(glass, c, 'glassCool', 0.05, 4, 0.05, 'cools in (s)');
  R(glass, c, 'glassRim', 0, 3, 0.01, 'rim');
  R(glass, c, 'glassRough', 0, 1, 0.01, 'roughness');
  R(glass, c, 'glassMetal', 0, 1, 0.01, 'metalness');
  glass.addColor(c, 'colorGlass').name('glass');
  glass.addColor(c, 'colorGlassCore').name('core');
  glass.addColor(c, 'colorGlassTint').name('tint');
  glass.addColor(c, 'colorGlassBody').name('body');
  glass.addColor(c, 'colorGlassDeep').name('deep');

  const sheet = folder.addFolder('18 · The swept sheet');
  R(sheet, c, 'sheetOpacity', 0, 1.5, 0.01, 'opacity');
  R(sheet, c, 'sheetGlow', 0, 4, 0.05, 'seam glow');
  R(sheet, c, 'sheetCells', 0.2, 6, 0.05, 'panes / m');
  R(sheet, c, 'sheetStrip', 0, 4, 0.05, 'strip half-width (m)');
  R(sheet, c, 'sheetInner', 0, 4, 0.05, 'bare round the hinge (m)');
  sheet.addColor(c, 'colorSheet').name('sheet');
  sheet.addColor(c, 'colorSheetSeam').name('seams');

  const light = folder.addFolder('Light');
  light.addColor(c, 'lightColor').name('colour');
  R(light, c, 'lightIntensity', 0, 30, 0.1, 'intensity');
  R(light, c, 'lightRadius', 1, 40, 0.1, 'radius');
  R(light, c, 'lightFlicker', 0, 1, 0.01, 'flicker');
  R(light, c, 'impactLight', 0, 40, 0.5, 'light punch');
}
