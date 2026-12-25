import { frame } from '../../core/FrameUniforms.js';
import { receiverShader } from '../../materials/codex/receiverDepth.js';
import { Group, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { settings } from '../../config/settings.js';
import {
  Motes,
  Singularity,
  addMesh,
  createAnnulusGeometry,
  createBiteGeometry,
  createBladeGeometry,
  createCrescentGeometry,
  createPlateGeometry,
  createThroatGeometry,
  createSlitGeometry,
  createSpikeGeometry,
  createTearGeometry,
  createVoidMatterMaterial,
  createVoidRingMaterial,
  disposeTree
} from './VoidKit.js';

/**
 * VOID RIGS
 *
 * Each void cast keeps its gameplay (hit timing, damage, ranges, settings) and
 * has its presentation replaced by one of these rigs, which is built only from
 * the void kit: black solid hollows with a lit lip, singularities, jagged
 * tears and floor bites that are *eaten* away rather than faded. A rig reads the
 * cast's own phase and settings every frame (`zoneRadius`, `hitRadius`, the
 * line the cast was fired along), so nothing here is tuned to a fixed size:
 * changing a slider mid-cast keeps the rig on target.
 *
 * Timeline, shared by every rig (see `readTimeline`):
 *   anticipation  a seed of nothing leaves the hand, the floor telegraphs
 *   travel        the head / seed crosses the line
 *   impact        the hollow opens on one beat (`grow` 0 -> 1 in 0.34 s)
 *   linger        the shape keeps moving (closing, swinging, rising, opening)
 *   exit          the matter is eaten away by noise (`erase` 0 -> 1), never faded
 */

const _a = new Vector3();
const _b = new Vector3();
const _focus = new Vector3();
const _head = new Vector3();
const _up = new Vector3(0, 1, 0);
const _q = new Quaternion();
const _m4 = new Matrix4();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();

const sat = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - sat(t), 3);
const smooth = (t) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const rnd = (i, s = 0) => {
  const x = Math.sin((i + 1) * 91.7 + s * 33.1) * 43758.5453;
  return x - Math.floor(x);
};

function readTimeline(ab, s) {
  const imp = ab.impactDuration;
  const fad = ab.fadeDuration;
  s.phase = ab.phase;
  s.travel = ab.phase === 'travel';
  s.u = ab.phase === 'travel' ? ab.u : 1;
  s.age = ab.age;
  let e = -1;
  if (ab.phase === 'impact') e = ab.impactTime;
  else if (ab.phase === 'fade') e = imp + ab.fadeTime;
  else if (ab.phase === 'done') e = imp + fad + 1;
  s.e = e;
  s.L = Math.max(0.4, imp + fad);
  s.grow = e < 0 ? 0 : easeOut(e / 0.34);
  s.erase = e < 0 ? 0 : smooth((e - s.L * 0.55) / (s.L * 0.45));
  s.cam = ab.ctx.camera;
}

/** Casts that run on a fixed duration (the Atelier) have no impact/fade clocks: read age / duration. */
function readAgeTimeline(ab, s) {
  const t = ab.age / Math.max(0.2, ab.duration);
  s.phase = ab.phase;
  s.travel = !ab.contacted;
  s.u = ab.u;
  s.age = ab.age;
  s.e = ab.age;
  s.L = ab.duration;
  s.grow = easeOut(ab.age / 0.45);
  s.erase = smooth((t - 0.76) / 0.24);
  s.cam = ab.ctx.camera;
}

function zoneRadius(ab, fallback = 2.4) {
  const c = settings[ab.element];
  return Math.max(0.8, c?.zoneRadius ?? fallback);
}

/** Billboard about Y toward the camera. */
function faceCamera(mesh, cam) {
  if (!cam) return;
  mesh.rotation.set(0, Math.atan2(cam.position.x - mesh.position.x, cam.position.z - mesh.position.z), 0);
}

function keepActorsVisible(...materials) {
  for (const material of materials) {
    // Depth-writing matter must discard occluding fragments. Alpha alone
    // would leave an invisible wall in front of the receiver.
    const { uSceneDepth, uResolution, uCameraNear, uCameraFar } = frame;
    Object.assign(material.uniforms, { uSceneDepth, uResolution, uCameraNear, uCameraFar });
    material.fragmentShader = receiverShader + material.fragmentShader.replace(
      'gl_FragColor = vec4(col, uOpacity);',
      'if (bodyBehind(vW - cameraPosition) > .45) discard; gl_FragColor = vec4(col, uOpacity);'
    );
  }
}

// Intersect the upper frame margin with the vertical through the cast.
// Include the full horizontal footprint, so the rear cage posts also fit.
// Gameplay range and the world-space hit footprint never depend on the camera.
function verticalRoom(cam, at, radius, authored) {
  if (!cam?.projectionMatrix || !cam.matrixWorldInverse) return authored;
  const m = _m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const x = m[1] - .86 * m[3], y = m[5] - .86 * m[7], z = m[9] - .86 * m[11];
  if (y < .001) return authored;
  const room = (.86 * m[15] - m[13] - x * at.x - z * at.z - radius * Math.hypot(x, z)) / y;
  return Math.min(authored, Math.max(1.4, room));
}

class VoidRig {
  constructor(ab, seed = 1) {
    this.seed = seed;
    this.root = new Group();
    this.root.name = 'VoidIdentity';
    ab.group.add(this.root);
    this.mats = [];
  }

  matter(options) {
    const m = createVoidMatterMaterial(options);
    this.mats.push(m);
    return m;
  }

  setErode(value) {
    for (const m of this.mats) m.uniforms.uErode.value = value;
  }

  reset() {}

  hide() {
    for (const child of this.root.children) child.visible = false;
  }

  dispose() {
    this.root.parent?.remove(this.root);
    disposeTree(this.root);
  }

  /** The seed of nothing that leaves the hand toward the focus, and the floor telegraph. */
  seedAndTelegraph(s, ab, R, focus) {
    if (!this.seedSing) {
      this.seedSing = new Singularity(this.root, this.seed + 9, { noDisc: true });
      this.teleMat = this.matter({ seed: this.seed + 4, offset: true, noiseScale: 1.4 });
      this.tele = addMesh(this.root, createBiteGeometry(1, this.seed + 5, 0.32), this.teleMat, 12);
    }
    if (s.travel) {
      _a.copy(ab.position);
      _a.y = 1.25 + Math.sin(Math.PI * s.u) * 1.0;
      this.seedSing.update(_a, 0.2 + 0.1 * s.u, 1, 0, s.cam, s.age);
      const t = s.u;
      this.tele.visible = true;
      this.tele.position.set(focus.x, 0.02, focus.z);
      this.tele.scale.set(R * (0.15 + 0.5 * t), 1, R * (0.15 + 0.5 * t));
      this.teleMat.uniforms.uErode.value = 1 - 0.78 * t;
    } else {
      this.seedSing.update(_a, 0.0, 0, 0, s.cam, s.age);
      this.tele.visible = false;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Event Cage — pendants of absence drop and close on a caged hollow    */
/* ------------------------------------------------------------------ */
class CageRig extends VoidRig {
  constructor(ab) {
    super(ab, 11);
    this.N = 8;
    this.fangMat = this.matter({ seed: 1, noiseScale: 2.2, rimGain: 1.3 });
    this.fangGeo = createSpikeGeometry(1, 0.1, 5, 11);
    this.fangs = [];
    for (let i = 0; i < this.N; i++) this.fangs.push(addMesh(this.root, this.fangGeo, this.fangMat, 20));
    this.top = addMesh(this.root, new TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2), this.fangMat, 20);
    this.floorMat = this.matter({ seed: 3, offset: true, noiseScale: 1.2 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 13, 0.3), this.floorMat, 12);
    this.glowMat = createVoidRingMaterial({ thin: 1, swirl: 0.3, gain: 1.6, seed: 2 });
    this.glow = addMesh(this.root, createAnnulusGeometry(0.93, 1.08, 72).rotateX(-Math.PI / 2), this.glowMat, 13);
    this.core = new Singularity(this.root, 5, { disc: 2.8 });
    keepActorsVisible(this.fangMat, this.core.sphereMat);
    this.motes = new Motes(this.root, 30, 4);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 2.6);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const H = verticalRoom(s.cam, _focus, R * 1.05, Math.min(3.5, 1.85 + .36 * R)) * .89;
    const drop = easeOut(s.e / 0.3);
    const close = smooth((s.e - 0.3) / (s.L * 0.5));
    const live = s.e >= 0;
    const erode = Math.max(s.erase, (1 - drop) * 0.6);
    this.fangMat.uniforms.uErode.value = erode;
    const rr = R * (0.94 - 0.34 * close);
    // Extend downward from a bounded crown instead of starting a full
    // second cage height above the arena.
    const tipY = lerp(H * .84, .08, drop);
    for (let i = 0; i < this.N; i++) {
      const f = this.fangs[i];
      f.visible = live;
      const a = (i / this.N) * Math.PI * 2 + 0.2;
      const hh = (H - tipY) * (0.96 + 0.08 * rnd(i, 1));
      f.scale.set(hh * (0.9 + 0.2 * rnd(i, 4)), hh, hh * (0.9 + 0.2 * rnd(i, 4)));
      f.rotation.set(Math.PI - 0.07 * close * 3, -a, 0);
      f.position.set(_focus.x + Math.cos(a) * rr, tipY + hh, _focus.z + Math.sin(a) * rr);
    }
    this.top.visible = live;
    this.top.scale.setScalar(rr);
    this.top.position.set(_focus.x, H, _focus.z);
    this.floor.visible = live;
    this.floor.position.set(_focus.x, 0.02, _focus.z);
    this.floor.scale.set(R * 1.12 * (0.35 + 0.65 * s.grow), 1, R * 1.12 * (0.35 + 0.65 * s.grow));
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - s.grow) * 0.4);
    this.glow.visible = live;
    this.glow.position.set(_focus.x, 0.03, _focus.z);
    this.glow.scale.setScalar(R * 1.1 * (0.6 + 0.4 * s.grow));
    this.glowMat.uniforms.uAlpha.value = s.grow * (1 - s.erase);
    _a.set(_focus.x, 0.95 + 0.25 * close, _focus.z);
    this.core.update(_a, live ? (0.25 + 0.7 * close) * s.grow : 0, s.grow, s.erase, s.cam, s.age);
    this.motes.update(_focus, R, H, live ? s.grow * (1 - s.erase) : 0, s.age, 'in', 1.2);
  }
}

/* ------------------------------------------------------------------ */
/* Absence Lance — a blade of nothing, driven in, trailing a wound      */
/* ------------------------------------------------------------------ */
class LanceRig extends VoidRig {
  constructor(ab) {
    super(ab, 21);
    this.mat = this.matter({ seed: 2, noiseScale: 2.6, rimGain: 1.4 });
    this.lance = addMesh(this.root, createSpikeGeometry(1, 0.06, 4, 21), this.mat, 21);
    this.slitMat = this.matter({ seed: 6, offset: true, noiseScale: 1.6 });
    this.slit = addMesh(this.root, createSlitGeometry(1, 3), this.slitMat, 12);
    this.biteMat = this.matter({ seed: 7, offset: true, noiseScale: 1.4 });
    this.bite = addMesh(this.root, createBiteGeometry(1, 8, 0.3), this.biteMat, 12);
    this.tearMat = this.matter({ seed: 8, noiseScale: 2.0 });
    this.tearGeo = createTearGeometry(1, 1, 5);
    this.tears = [];
    for (let i = 0; i < 5; i++) this.tears.push(addMesh(this.root, this.tearGeo, this.tearMat, 19));
    this.tip = new Singularity(this.root, 3, { noDisc: true });
    keepActorsVisible(this.mat, this.tearMat, this.tip.sphereMat);
    this.motes = new Motes(this.root, 30, 9);
  }

  update(s, ab) {
    const c = settings[ab.element];
    ab.pointAt(1, _focus);
    const dir = ab.direction;
    const room = verticalRoom(s.cam, _focus, 1.6, 3.55);
    const len = lerp(4.3, room - .22, s.grow);
    const width = Math.max(0.9, (c?.hitRadius ?? 0.7) * 1.7);
    const headU = s.travel ? ab.u : 1;
    _head.copy(s.travel ? ab.position : _focus);
    const live = s.phase !== 'idle';
    // the lance: horizontal in flight, then driven into the floor at the end of the line
    const pitch = s.grow * 1.18 + (s.travel ? 0.04 * Math.sin(s.age * 9) : 0);
    _b.copy(dir).multiplyScalar(Math.cos(pitch)).addScaledVector(_up, -Math.sin(pitch)).normalize();
    const tipY = lerp(1.25, 0.12, s.grow);
    _a.copy(_head).addScaledVector(dir, 1.0 * (1 - s.grow));
    _a.y = tipY;
    this.lance.visible = live;
    this.lance.scale.set(len * (1 + 0.45 * s.grow), len, len * (1 + 0.45 * s.grow));
    _q.setFromUnitVectors(_up, _b);
    this.lance.quaternion.copy(_q);
    this.lance.position.copy(_a).addScaledVector(_b, -len);
    this.mat.uniforms.uErode.value = Math.max(s.erase, s.travel ? 0.0 : 0.0);
    // the tail is already unmade: a jagged wound along the crossed line
    const crossed = Math.max(0.01, s.travel ? ab.front : ab.length);
    this.slit.visible = live;
    this.slit.position.set(ab.origin.x, 0.02, ab.origin.z);
    this.slit.rotation.y = Math.atan2(dir.x, dir.z);
    this.slit.scale.set(width * (0.56 + 0.19 * s.grow), 1, crossed);
    this.slitMat.uniforms.uErode.value = Math.max(s.erase, 0.12 * (1 - s.grow));
    // The cut opens on alternating shoulders of the path, then closes
    // behind the lance. Leave the center clear for the actual hit.
    const shoulder = Math.min(1.05, width * .49);
    for (let k = 0; k < this.tears.length; k++) {
      const t = this.tears[k];
      const st = (k + 1) / (this.tears.length + 1);
      const ap = easeOut((headU - st) / 0.1);
      t.visible = ap > 0.01 && live;
      if (!t.visible) continue;
      ab.pointAt(st, _a);
      const sign = k % 2 ? 1 : -1;
      const settle = 1 - .86 * smooth((s.e - .10 * k) / .50);
      _a.addScaledVector(ab.side, sign * shoulder * (.71 + .24 * rnd(k, 3)));
      t.position.set(_a.x, 0.02, _a.z);
      faceCamera(t, s.cam);
      t.rotation.z = -sign * (.16 + .22 * rnd(k, 9));
      t.scale.set(shoulder * .38 * ap * settle, (1.04 + .54 * rnd(k, 5)) * ap * settle, 1);
    }
    this.tearMat.uniforms.uErode.value = s.erase;
    // pinpoint of nothing riding the tip
    _a.copy(_head).addScaledVector(dir, 1.0 * (1 - s.grow));
    _a.y = tipY;
    this.tip.update(_a, live ? 0.26 * (1 - s.erase) : 0, 1, s.erase, s.cam, s.age);
    // the end of the line: a bite where the lance lands
    this.bite.visible = live && s.grow > 0.01;
    this.bite.position.set(_focus.x, 0.025, _focus.z);
    this.bite.scale.set(width * .92 * s.grow, 1, width * .92 * s.grow);
    this.biteMat.uniforms.uErode.value = Math.max(s.erase, (1 - s.grow) * 0.5);
    this.motes.update(_focus, width * 1.2, 3, live ? s.grow * (1 - s.erase) : 0, s.age, 'up', 0.9);
  }
}

/* ------------------------------------------------------------------ */
/* Hollow Volley — a lane of small singularities, each leaves a hole    */
/* ------------------------------------------------------------------ */
class VolleyRig extends VoidRig {
  constructor(ab) {
    super(ab, 31);
    // The ability already animates one hollow per hit. Mount those meshes
    // inside the identity root so the generic body stays masked and the
    // rendered wells follow the same landing clock as the hit queries.
    this.borrowed = ab._seedRecs.flatMap(({ seed, implode, well, lip }) => [seed, implode, well, lip]);
    this.root.add(...this.borrowed);
    this.motes = new Motes(this.root, 24, 14);
  }

  dispose() {
    // HollowVolleyAbility owns the pooled geometry and materials.
    this.root.remove(...this.borrowed);
    super.dispose();
  }

  update(s, ab) {
    const c = settings[ab.element];
    const width = Math.max(0.7, (c?.hitRadius ?? 0.6) * 1.4);
    const u = s.travel ? ab.u : 1;
    const live = s.phase !== 'idle';
    ab.pointAt(0.7, _focus);
    this.motes.update(_focus, width * 4, 2, live ? sat((u - 0.3) * 2) * (1 - s.erase) : 0, s.age, 'in', 0.8);
  }
}

/* ------------------------------------------------------------------ */
/* Quietus Halo — an iris of black blades closing to a pupil            */
/* ------------------------------------------------------------------ */
class IrisRig extends VoidRig {
  constructor(ab) {
    super(ab, 41);
    this.N = 9;
    this.mat = this.matter({ seed: 4, noiseScale: 1.6, rimGain: 1.5 });
    keepActorsVisible(this.mat);
    this.geo = createBladeGeometry(1, 0.2, 0.022, 0.9, 0.04).rotateX(Math.PI / 2);
    this.blades = [];
    for (let i = 0; i < this.N; i++) {
      const b = addMesh(this.root, this.geo, this.mat, 20);
      b.rotation.order = 'YXZ';
      this.blades.push(b);
    }
    this.floorMat = this.matter({ seed: 9, offset: true, noiseScale: 1.1 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 19, 0.26), this.floorMat, 12);
    this.glowMat = createVoidRingMaterial({ thin: 1, swirl: 0.25, gain: 1.7, seed: 5 });
    this.glow = addMesh(this.root, createAnnulusGeometry(0.94, 1.1, 80).rotateX(-Math.PI / 2), this.glowMat, 13);
    this.pupil = new Singularity(this.root, 8, { disc: 2.4 });
    this.motes = new Motes(this.root, 26, 18);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 2.6);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const live = s.e >= 0;
    const close = smooth((s.e - 0.25) / (s.L * 0.55));
    const open = s.grow;
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.7);
    // Leave a channel between blades and keep their sweep inside the telegraph.
    const L = R * .79;
    for (let i = 0; i < this.N; i++) {
      const b = this.blades[i];
      b.visible = live;
      const a = (i / this.N) * Math.PI * 2;
      const rp = lerp(R * .37, R * .12, close);
      b.position.set(_focus.x + Math.cos(a) * rp, 0.12 + 0.55 * close + 0.08 * open, _focus.z + Math.sin(a) * rp);
      b.rotation.set(0, -a - lerp(0.55, 1.5, close), lerp(0.04, 0.5 + 0.1 * rnd(i, 2), close));
      b.scale.set(L * (0.6 + 0.4 * open), L, L);
    }
    this.floor.visible = live;
    this.floor.position.set(_focus.x, 0.02, _focus.z);
    this.floor.scale.set(R * .74 * (0.4 + 0.6 * open), 1, R * .74 * (0.4 + 0.6 * open));
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.4);
    this.glow.visible = live;
    this.glow.position.set(_focus.x, 0.03, _focus.z);
    this.glow.scale.setScalar(R * 1.06 * (0.5 + 0.5 * open));
    this.glowMat.uniforms.uAlpha.value = open * (1 - s.erase);
    _a.set(_focus.x, 0.55 + 0.35 * close, _focus.z);
    this.pupil.update(_a, live ? (0.2 + 0.45 * close) * open : 0, open, s.erase, s.cam, s.age);
    this.motes.update(_focus, R, 2.5, live ? open * (1 - s.erase) : 0, s.age, 'in', 1.1);
  }
}

/* ------------------------------------------------------------------ */
/* Rift Pendulum — a tear in the sky holds a black crescent that swings */
/* ------------------------------------------------------------------ */
class PendulumRig extends VoidRig {
  constructor(ab) {
    super(ab, 51);
    this.mat = this.matter({ seed: 5, noiseScale: 1.8, rimGain: 1.5, lipGain: 1.3 });
    this.crescent = addMesh(this.root, createCrescentGeometry(1, 1.2, 0.72, 0.28), this.mat, 21);
    this.arm = addMesh(this.root, createSpikeGeometry(1, 0.05, 4, 6), this.mat, 21);
    this.tearMat = this.matter({ seed: 3, noiseScale: 1.7 });
    this.tear = addMesh(this.root, createTearGeometry(1, 1, 4), this.tearMat, 19);
    keepActorsVisible(this.mat, this.tearMat);
    this.pivot = new Singularity(this.root, 6, { noDisc: true });
    this.floorMat = this.matter({ seed: 1, offset: true, noiseScale: 1.3 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 23, 0.26), this.floorMat, 12);
    this.slitMat = this.matter({ seed: 2, offset: true, noiseScale: 1.5 });
    this.slit = addMesh(this.root, createSlitGeometry(1, 11), this.slitMat, 12);
    this.motes = new Motes(this.root, 24, 24);
  }

  update(s, ab) {
    const c = settings[ab.element];
    ab.pointAt(1, _focus);
    const dir = ab.direction;
    const width = Math.max(1.0, (c?.hitRadius ?? 0.9) * 1.5);
    const live = s.e >= 0;
    // Fit the pivot and pendulum as a unit. Its neutral pose must clear
    // the floor even when the camera sits low or zooms all the way in.
    const room = verticalRoom(s.cam, _focus, 1.4, 5.5);
    const Hp = Math.min(c?.pendPivotHeight ?? 3.7, room * .78);
    const Rc = Math.min(Hp * .44, (c?.bladeSpan ?? 4) * .5);
    const Larm = Math.min(c?.pendArm ?? 2.45, Hp - Rc - .13);
    this.seedAndTelegraph(s, ab, width * 1.4, _focus);
    // the swinging bob, from behind the target through to the front and settling
    const th = -1.2 * Math.cos(2.5 * Math.max(0, s.e)) * Math.exp(-0.32 * Math.max(0, s.e));
    _a.set(_focus.x, Hp, _focus.z);
    _b.copy(ab.side).multiplyScalar(Math.sin(th)).addScaledVector(_up, -Math.cos(th));
    const open = s.grow;
    // pivot tear in the sky
    this.tear.visible = live;
    this.tear.position.set(_a.x, Hp - 1.1 * open, _a.z);
    faceCamera(this.tear, s.cam);
    this.tear.scale.set(.95 * open, Math.min(1.8, room * .36) * open, 1);
    this.tear.position.y = Hp - 1.1 * open;
    this.tearMat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.5);
    this.pivot.update(_a, live ? 0.46 * open : 0, open, s.erase, s.cam, s.age);
    // arm
    this.arm.visible = live;
    const armLen = Larm * (0.3 + 0.7 * open);
    _q.setFromUnitVectors(_up, _y.copy(_b).negate());
    // spike base is at y = 0, tip at y = 1: aim the tip back up at the pivot from the bob
    _x.copy(_a).addScaledVector(_b, armLen);
    this.arm.quaternion.copy(_q);
    this.arm.scale.set(1, armLen, 1);
    this.arm.position.copy(_x);
    // crescent
    this.crescent.visible = live;
    _y.copy(_b).negate();
    _z.copy(dir);
    _x.crossVectors(_y, _z).normalize();
    _m4.makeBasis(_x, _y, _z);
    this.crescent.quaternion.setFromRotationMatrix(_m4);
    _a.addScaledVector(_b, armLen);
    this.crescent.position.copy(_a);
    this.crescent.scale.setScalar(Rc * (0.4 + 0.6 * open));
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.65);
    // the floor takes the swing
    const swing = sat(Math.abs(th) / 1.2);
    this.floor.visible = live;
    this.floor.position.set(_focus.x, 0.02, _focus.z);
    this.floor.rotation.y = Math.atan2(-ab.side.z, ab.side.x);
    this.floor.scale.set(Rc * 1.7 * open, 1, Rc * 0.95 * open);
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.5);
    this.slit.visible = live;
    this.slit.position.set(_focus.x - ab.side.x * Rc * 2.1, 0.026, _focus.z - ab.side.z * Rc * 2.1);
    this.slit.rotation.y = Math.atan2(ab.side.x, ab.side.z);
    this.slit.scale.set(0.9 + 0.4 * swing, 1, Rc * 4.2 * open);
    this.slitMat.uniforms.uErode.value = Math.max(s.erase, (1 - open) * 0.5);
    this.motes.update(_focus, Rc * 1.4, Hp * 0.6, live ? open * (1 - s.erase) : 0, s.age, 'in', 1.0);
  }
}

/* ------------------------------------------------------------------ */
/* Unspire — a black monolith carved out of the world, debris rising    */
/* ------------------------------------------------------------------ */
class SpireRig extends VoidRig {
  constructor(ab) {
    super(ab, 61);
    this.mat = this.matter({ seed: 6, noiseScale: 1.3, rimGain: 1.5 });
    this.spire = addMesh(this.root, createSpikeGeometry(1, 0.17, 7, 61), this.mat, 21);
    this.stubs = [];
    this.stubGeo = createSpikeGeometry(1, 0.1, 5, 62);
    for (let i = 0; i < 6; i++) this.stubs.push(addMesh(this.root, this.stubGeo, this.mat, 21));
    this.ringGeo = createAnnulusGeometry(0.96, 1.04, 64).rotateX(-Math.PI / 2);
    this.ringMat = createVoidRingMaterial({ thin: 1, swirl: 0.4, gain: 1.8, seed: 7 });
    this.rings = [];
    for (let i = 0; i < 3; i++) this.rings.push(addMesh(this.root, this.ringGeo, this.ringMat, 22));
    this.floorMat = this.matter({ seed: 8, offset: true, noiseScale: 1.2 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 67, 0.3), this.floorMat, 12);
    this.glowMat = createVoidRingMaterial({ thin: 1, swirl: 0.3, gain: 1.6, seed: 9 });
    this.glow = addMesh(this.root, createAnnulusGeometry(0.9, 1.1, 72).rotateX(-Math.PI / 2), this.glowMat, 13);
    this.tearMat = this.matter({ seed: 4, noiseScale: 1.8 });
    this.tear = addMesh(this.root, createTearGeometry(1, 1, 9), this.tearMat, 19);
    keepActorsVisible(this.mat, this.tearMat);
    this.motes = new Motes(this.root, 36, 28);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 2.6);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const live = s.e >= 0;
    const H = verticalRoom(s.cam, _focus, R, Math.min(5.6, 2.55 + R * .61));
    const rise = easeOut(s.e / 0.45);
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.55);
    this.spire.visible = live;
    this.spire.position.set(_focus.x, -0.1, _focus.z);
    this.spire.rotation.y = s.age * 0.3;
    const shaft = Math.min(R * .9, H * .64) * (.4 + .6 * rise);
    this.spire.scale.set(shaft, H * rise, shaft);
    for (let i = 0; i < this.stubs.length; i++) {
      const m = this.stubs[i];
      m.visible = live;
      const a = (i / this.stubs.length) * Math.PI * 2 + 0.5;
      const rr = R * (0.62 + 0.18 * rnd(i, 3));
      const hh = H * (0.28 + 0.22 * rnd(i, 5)) * rise;
      m.position.set(_focus.x + Math.cos(a) * rr, -0.05, _focus.z + Math.sin(a) * rr);
      m.quaternion.setFromAxisAngle(_z.set(Math.sin(a), 0, -Math.cos(a)), 0.38 + 0.15 * rnd(i, 7));
      m.scale.set(R * 0.4, Math.max(0.01, hh), R * 0.4);
    }
    for (let i = 0; i < this.rings.length; i++) {
      const m = this.rings[i];
      const p = (s.age * 0.4 + i / 3) % 1;
      m.visible = live && rise > 0.5;
      m.position.set(_focus.x, H * (.09 + p * .82), _focus.z);
      m.scale.setScalar(R * (1.15 - 0.55 * p) * (0.85 + 0.15 * Math.sin(p * Math.PI)));
      m.rotation.y = s.age * (0.8 + i * 0.3);
    }
    this.ringMat.uniforms.uAlpha.value = rise * (1 - s.erase);
    this.floor.visible = live;
    this.floor.position.set(_focus.x, 0.02, _focus.z);
    this.floor.scale.set(R * .76 * (0.4 + 0.6 * rise), 1, R * .76 * (0.4 + 0.6 * rise));
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.4);
    this.glow.visible = live;
    this.glow.position.set(_focus.x, 0.03, _focus.z);
    this.glow.scale.setScalar(R * 1.05 * (0.5 + 0.5 * rise));
    this.glowMat.uniforms.uAlpha.value = rise * (1 - s.erase);
    this.tear.visible = live;
    this.tear.position.set(_focus.x, H * rise * .72, _focus.z);
    faceCamera(this.tear, s.cam);
    this.tear.scale.set(.74 * rise, H * .28 * rise, 1);
    this.tearMat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.5);
    this.motes.update(_focus, R * 0.9, H, live ? rise * (1 - s.erase) : 0, s.age, 'up', 1.3);
  }
}

/* ------------------------------------------------------------------ */
/* Void Bloom — petals of absence open round a singular bud             */
/* ------------------------------------------------------------------ */
class BloomRig extends VoidRig {
  constructor(ab) {
    super(ab, 71);
    this.mat = this.matter({ seed: 7, noiseScale: 1.5, rimGain: 0.85, solid: 0.8 });
    // Both rings share this material. A local midrib and branching veins
    // follow each blade as it opens, drawing light inward to the bud.
    this.mat.vertexShader = 'varying vec2 vBlade;\n' + this.mat.vertexShader.replace(
      'vW = w.xyz;', 'vW = w.xyz; vBlade = position.xz;'
    );
    this.mat.fragmentShader = 'varying vec2 vBlade;\n' + this.mat.fragmentShader.replace(
      'gl_FragColor = vec4(col, uOpacity);',
      `float vein = abs(vBlade.y - .06 * sin(3.14159 * vBlade.x));
       float pulse = .5 + .5 * cos(vBlade.x * 11. + uTime * 3. + n);
       float rib = 1. - smoothstep(.002, .016, vein);
       float side = pow(abs(cos(22. * (vBlade.x - .9 * vein))), 12.);
       col += uRim * (.05 + .2 * pulse) * (rib + .45 * side + .15 * n);
       gl_FragColor = vec4(col, uOpacity);`
    );
    this.inGeo = createBladeGeometry(1, 0.17, 0.02, 0.8, 0.05).rotateX(Math.PI / 2);
    this.outGeo = createBladeGeometry(1, 0.34, 0.02, 0.9, 0.0).rotateX(Math.PI / 2);
    this.inner = [];
    this.outer = [];
    for (let i = 0; i < 7; i++) {
      const m = addMesh(this.root, this.inGeo, this.mat, 21);
      m.rotation.order = 'YXZ';
      this.inner.push(m);
    }
    for (let i = 0; i < 9; i++) {
      const m = addMesh(this.root, this.outGeo, this.mat, 20);
      m.rotation.order = 'YXZ';
      this.outer.push(m);
    }
    this.floorMat = this.matter({ seed: 11, offset: true, noiseScale: 1.2 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 73, 0.34), this.floorMat, 12);
    this.bud = new Singularity(this.root, 12, { disc: 2.1 });
    keepActorsVisible(this.mat, this.bud.sphereMat);
    this.motes = new Motes(this.root, 32, 33);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 2.6);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const live = s.e >= 0;
    const open = smooth(s.e / (s.L * 0.5));
    const grow = s.grow;
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - grow) * 0.7);
    const Hp = Math.max(1.7, R * 0.79);
    const bearing = s.cam?.position
      ? Math.atan2(s.cam.position.z - _focus.z, s.cam.position.x - _focus.x)
      : this._yaw ?? 0;
    for (let i = 0; i < this.inner.length; i++) {
      const m = this.inner[i];
      m.visible = live;
      const a = (i / this.inner.length) * Math.PI * 2 + 0.3;
      m.position.set(_focus.x + Math.cos(a) * R * 0.2, 0.0, _focus.z + Math.sin(a) * R * 0.2);
      m.rotation.set(0, -a, Math.PI / 2 - lerp(0.12, 0.62, open) - 0.06 * rnd(i, 2));
      const near = smooth(Math.cos(a - bearing));
      m.scale.set(Hp * (0.35 + 0.65 * grow) * (1 - 0.58 * near), Hp, Hp * 0.78);
    }
    for (let i = 0; i < this.outer.length; i++) {
      const m = this.outer[i];
      m.visible = live;
      const a = (i / this.outer.length) * Math.PI * 2;
      m.position.set(_focus.x + Math.cos(a) * R * 0.3, 0.05, _focus.z + Math.sin(a) * R * 0.3);
      m.rotation.set(0, -a, lerp(1.0, 0.1, open) + 0.04 * rnd(i, 3));
      const near = smooth(Math.cos(a - bearing));
      m.scale.set(R * 0.78 * (0.4 + 0.6 * grow) * (1 - 0.32 * near), R, R * 0.7);
    }
    this.floor.visible = live;
    this.floorMat.uniforms.uOpacity.value = 0.68;
    this.floor.position.set(_focus.x, 0.02, _focus.z);
    this.floor.scale.set(R * 0.82 * (0.4 + 0.6 * grow), 1, R * 0.82 * (0.4 + 0.6 * grow));
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - grow) * 0.4);
    _a.set(_focus.x, 0.8 + 0.45 * open, _focus.z);
    this.bud.update(_a, live ? (0.32 + 0.5 * open) * grow : 0, grow, s.erase, s.cam, s.age);
    this.motes.update(_focus, R, Hp, live ? grow * (1 - s.erase) : 0, s.age, 'up', 1.0);
  }
}


/* ------------------------------------------------------------------ */
/* Hollow Meridian — three mouths open in a row down a black seam       */
/* ------------------------------------------------------------------ */
class MeridianRig extends VoidRig {
  constructor(ab) {
    super(ab, 81);
    this.N = 3;
    this.slitMat = this.matter({ seed: 3, offset: true, noiseScale: 1.4 });
    this.slit = addMesh(this.root, createSlitGeometry(1, 31), this.slitMat, 12);
    this.biteMat = this.matter({ seed: 4, offset: true, noiseScale: 1.3 });
    this.mat = this.matter({ seed: 5, noiseScale: 1.6, rimGain: 0.9, lipGain: 1.2 });
    this.biteGeo = createBiteGeometry(1, 83, 0.3);
    this.lipGeo = createBladeGeometry(1, 0.22, 0.02, 0.9, 0.03).rotateX(Math.PI / 2);
    this.tearGeo = createTearGeometry(1, 1, 85);
    this.bites = [];
    this.lips = [];
    this.tears = [];
    for (let i = 0; i < this.N; i++) {
      this.bites.push(addMesh(this.root, this.biteGeo, this.biteMat, 12));
      for (let k = 0; k < 2; k++) {
        const m = addMesh(this.root, this.lipGeo, this.mat, 20);
        m.rotation.order = 'YXZ';
        this.lips.push(m);
      }
      this.tears.push(addMesh(this.root, this.tearGeo, this.mat, 19));
    }
    this.core = new Singularity(this.root, 13, { noDisc: true });
    this.motes = new Motes(this.root, 28, 38);
  }

  update(s, ab) {
    const c = settings[ab.element];
    const R = Math.max(0.8, c?.zoneRadius ?? 1.4);
    const dir = ab.direction;
    const live = s.phase !== 'idle';
    const scale = Math.max(0.1, settings.global.lifetime);
    const staged = Math.max(0, s.e) / scale;
    const ry = Math.atan2(-dir.z, dir.x);
    const crossed = s.travel ? ab.front : ab.length;
    this.slit.visible = live;
    this.slit.position.set(ab.origin.x, 0.02, ab.origin.z);
    this.slit.rotation.y = Math.atan2(dir.x, dir.z);
    this.slit.scale.set(R * 0.5 * (0.7 + 0.5 * s.grow), 1, Math.max(0.01, crossed));
    this.slitMat.uniforms.uErode.value = Math.max(s.erase, 0.1 * (1 - s.grow));
    this.mat.uniforms.uErode.value = s.erase;
    this.biteMat.uniforms.uErode.value = Math.max(s.erase, 0.05);
    for (let i = 0; i < this.N; i++) {
      const open = easeOut((staged - ((c?.windup ?? 0.3) + i * (c?.strikeGap ?? 0.45))) / 0.35);
      ab.pointAt((i + 1) / (this.N + 1), _a);
      const bite = this.bites[i];
      bite.visible = live && open > 0.01;
      bite.position.set(_a.x, 0.022, _a.z);
      bite.scale.set(R * .8 * open, 1, R * .8 * open);
      for (let k = 0; k < 2; k++) {
        const m = this.lips[i * 2 + k];
        m.visible = bite.visible;
        const sgn = k === 0 ? 1 : -1;
        const L = R * 1.7;
        _b.copy(ab.side).multiplyScalar(0.12 * R * sgn);
        const along = k === 0 ? -L * 0.5 : L * 0.5;
        m.position.set(_a.x + _b.x + dir.x * along, 0.02, _a.z + _b.z + dir.z * along);
        m.rotation.set(-(0.25 + 1.15 * open) * 1.0 * (sgn > 0 ? 1 : 1), k === 0 ? ry : ry + Math.PI, 0);
        m.scale.set(L * open, L * (0.5 + 0.5 * open), L * (0.5 + 0.5 * open));
      }
      const t = this.tears[i];
      t.visible = bite.visible;
      t.position.set(_a.x, 0.02, _a.z);
      faceCamera(t, s.cam);
      t.scale.set(R * 0.8 * open, R * 1.7 * open, 1);
    }
    _a.copy(s.travel ? ab.position : _focus);
    ab.pointAt(1, _focus);
    this.core.update(s.travel ? _head.copy(ab.position).setY(0.9) : _head.copy(_focus).setY(0.0), live && s.travel ? 0.28 : 0, 1, 0, s.cam, s.age);
    this.motes.update(ab.pointAt(0.5, _b), crossed * 0.5, 2.2, live ? sat(staged) * (1 - s.erase) : 0, s.age, 'in', 0.9);
  }
}

/* ------------------------------------------------------------------ */
/* Existence Tax — a raised throat of nothing, writs falling into it    */
/* ------------------------------------------------------------------ */
class PitRig extends VoidRig {
  constructor(ab) {
    super(ab, 91);
    this.mat = this.matter({ seed: 8, noiseScale: 1.4, rimGain: 0.4, lipGain: 1.0 });
    this.throat = addMesh(this.root, createThroatGeometry(0.92, 0.72, 0.85, 91), this.mat, 20);
    this.floorMat = this.matter({ seed: 9, offset: true, noiseScale: 1.2 });
    this.floor = addMesh(this.root, createBiteGeometry(1, 92, 0.18), this.floorMat, 12);
    this.apronMat = this.matter({ seed: 10, offset: true, noiseScale: 1.2 });
    this.apron = addMesh(this.root, createBiteGeometry(1, 93, 0.3), this.apronMat, 11);
    this.glowMat = createVoidRingMaterial({ thin: 1, swirl: 0.35, gain: 2.2, seed: 11 });
    this.glow = addMesh(this.root, createAnnulusGeometry(0.9, 1.06, 80).rotateX(-Math.PI / 2), this.glowMat, 22);
    this.plateGeo = createPlateGeometry(0.62, 0.86, 0.025);
    this.plateMat = this.matter({ seed: 12, noiseScale: 3.0, rimGain: 0.9, lipGain: 1.0 });
    this.plates = [];
    for (let i = 0; i < 7; i++) {
      const m = addMesh(this.root, this.plateGeo, this.plateMat, 21);
      m.rotation.order = 'YXZ';
      this.plates.push(m);
    }
    this.core = new Singularity(this.root, 14, { noDisc: true });
    this.motes = new Motes(this.root, 26, 44);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 3.4);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const live = s.e >= 0;
    const rise = easeOut(s.e / 0.38);
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.6);
    this.throat.visible = live;
    this.throat.position.set(_focus.x, -0.02, _focus.z);
    this.throat.scale.set(R * (0.6 + 0.4 * rise), rise, R * (0.6 + 0.4 * rise));
    this.floor.visible = live;
    this.floor.position.set(_focus.x, 0.03, _focus.z);
    this.floor.scale.set(R * 0.8 * rise, 1, R * 0.8 * rise);
    this.floorMat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.4);
    this.apron.visible = live;
    this.apron.position.set(_focus.x, 0.018, _focus.z);
    this.apron.scale.set(R * 1.12 * rise, 1, R * 1.12 * rise);
    this.apronMat.uniforms.uErode.value = Math.max(s.erase, (1 - rise) * 0.4, 0.2);
    this.glow.visible = live;
    this.glow.position.set(_focus.x, 0.86 * rise, _focus.z);
    this.glow.scale.setScalar(R * 0.97 * (0.6 + 0.4 * rise));
    this.glowMat.uniforms.uAlpha.value = rise * (1 - s.erase);
    this.plateMat.uniforms.uErode.value = s.erase;
    for (let i = 0; i < this.plates.length; i++) {
      const m = this.plates[i];
      const p = (Math.max(0, s.e) * 0.45 + i / this.plates.length) % 1;
      const a = (i / this.plates.length) * Math.PI * 2 + p * 2.4;
      const rr = R * 0.92 * Math.pow(1 - p, 0.9);
      m.visible = live && rise > 0.4;
      m.position.set(_focus.x + Math.cos(a) * rr, 0.2 + (1 - p) * (R * 0.55) * (0.4 + 0.6 * rnd(i, 2)), _focus.z + Math.sin(a) * rr);
      m.rotation.set(0.9 * p + rnd(i, 3), -a + Math.PI / 2, 0.5 * Math.sin(p * 6 + i));
      m.scale.setScalar(Math.max(0.01, (1 - p * 0.9) * (0.9 + 0.5 * rnd(i, 4))));
    }
    _a.set(_focus.x, 0.15 + 0.2 * rise, _focus.z);
    this.core.update(_a, live ? 0.55 * rise * (1 - s.erase) : 0, rise, s.erase, s.cam, s.age);
    this.motes.update(_focus, R * 0.9, 2.0, live ? rise * (1 - s.erase) : 0, s.age, 'in', 1.1);
  }
}

/* ------------------------------------------------------------------ */
/* Spatial Excision — a seam cut across the zone, its flaps peeled back  */
/* ------------------------------------------------------------------ */
class ExcisionRig extends VoidRig {
  constructor(ab) {
    super(ab, 101);
    this.mat = this.matter({ seed: 14, noiseScale: 1.3, rimGain: 0.9, lipGain: 1.25 });
    this.rift = addMesh(this.root, createTearGeometry(1, 1, 101, 20), this.mat, 20);
    this.flapGeo = createTearGeometry(1, 1, 103, 14);
    this.flapL = addMesh(this.root, this.flapGeo, this.mat, 19);
    this.flapR = addMesh(this.root, this.flapGeo, this.mat, 19);
    this.slitMat = this.matter({ seed: 15, offset: true, noiseScale: 1.4 });
    this.slit = addMesh(this.root, createSlitGeometry(1, 105), this.slitMat, 12);
    this.biteMat = this.matter({ seed: 16, offset: true, noiseScale: 1.2 });
    this.biteL = addMesh(this.root, createBiteGeometry(1, 107, 0.34), this.biteMat, 12);
    this.biteR = addMesh(this.root, createBiteGeometry(1, 109, 0.34), this.biteMat, 12);
    this.motes = new Motes(this.root, 34, 46);
  }

  update(s, ab) {
    const R = zoneRadius(ab, 3.8);
    ab.pointAt(1, _focus);
    this.seedAndTelegraph(s, ab, R, _focus);
    const dir = ab.direction;
    const live = s.e >= 0;
    const cut = easeOut(s.e / 0.3);
    const peel = smooth((s.e - 0.15) / (s.L * 0.55));
    this.mat.uniforms.uErode.value = Math.max(s.erase, (1 - cut) * 0.7);
    const yaw = Math.atan2(dir.x, dir.z);
    // the rift: a lens-shaped gash across the zone, facing the caster
    this.rift.visible = live;
    this.rift.position.set(_focus.x, 0.0, _focus.z);
    this.rift.rotation.set(0, yaw, 0);
    // Keep the seam at full width while the tear peels open below the skyline.
    const height = Math.min(R, 3.8) * cut;
    this.rift.scale.set(R * 1.7 * cut, height * (0.78 + 0.16 * peel), 1);
    // two torn flaps peeled away to either side
    for (let k = 0; k < 2; k++) {
      const m = k === 0 ? this.flapL : this.flapR;
      const sgn = k === 0 ? -1 : 1;
      m.visible = live;
      _a.copy(ab.side).multiplyScalar(sgn * R * (0.95 + 0.35 * peel));
      m.position.set(_focus.x + _a.x, 0.0, _focus.z + _a.z);
      m.rotation.set(0, yaw + sgn * (0.25 + 0.9 * peel), sgn * 0.12 * peel);
      m.scale.set(R * 0.7 * cut, height * (0.68 + 0.19 * rnd(k, 2)), 1);
      const b = k === 0 ? this.biteL : this.biteR;
      b.visible = live;
      b.position.set(_focus.x + _a.x * 0.9, 0.022, _focus.z + _a.z * 0.9);
      b.scale.set(R * 0.5 * cut, 1, R * 0.5 * cut);
    }
    this.biteMat.uniforms.uErode.value = Math.max(s.erase, 0.08);
    // the seam on the floor
    this.slit.visible = live;
    this.slit.position.set(_focus.x - ab.side.x * R * 1.1, 0.024, _focus.z - ab.side.z * R * 1.1);
    this.slit.rotation.y = Math.atan2(ab.side.x, ab.side.z);
    this.slit.scale.set(R * 0.34 * (0.7 + 0.5 * cut), 1, R * 2.2 * cut);
    this.slitMat.uniforms.uErode.value = Math.max(s.erase, (1 - cut) * 0.5);
    this.motes.update(_focus, R, R * 1.1, live ? cut * (1 - s.erase) : 0, s.age, 'up', 1.1);
  }
}

/* ------------------------------------------------------------------ */
/* Voidstep Rift — an entry tear and an exit tear on one thread         */
/* ------------------------------------------------------------------ */
class TwinRig extends VoidRig {
  constructor(ab) {
    super(ab, 111);
    this.matA = this.matter({ seed: 17, noiseScale: 1.4, rimGain: 1.0, lipGain: 1.3 });
    this.matB = this.matter({ seed: 18, noiseScale: 1.4, rimGain: 1.0, lipGain: 1.3 });
    this.tearGeo = createTearGeometry(1, 1, 111, 20);
    this.a = addMesh(this.root, this.tearGeo, this.matA, 20);
    this.b = addMesh(this.root, this.tearGeo, this.matB, 20);
    this.biteMat = this.matter({ seed: 19, offset: true, noiseScale: 1.3 });
    this.biteA = addMesh(this.root, createBiteGeometry(1, 113, 0.32), this.biteMat, 12);
    this.biteB = addMesh(this.root, createBiteGeometry(1, 115, 0.32), this.biteMat, 12);
    this.threadMat = this.matter({ seed: 20, offset: true, noiseScale: 1.5 });
    this.thread = addMesh(this.root, createSlitGeometry(1, 117), this.threadMat, 12);
    this.motesA = new Motes(this.root, 24, 48);
    this.motesB = new Motes(this.root, 24, 49);
  }

  update(s, ab) {
    const c = settings[ab.element];
    const dir = ab.direction;
    const R = Math.max(0.9, c?.riftWidth ?? c?.knockRadius ?? 1.6);
    const live = s.phase !== 'idle';
    const yaw = Math.atan2(dir.x, dir.z);
    const u = s.u;
    // entry opens at once and is eaten as the body goes through; the exit opens as it arrives
    const openA = easeOut(s.age / 0.22);
    const eatA = smooth((u - 0.3) / 0.5);
    const openB = easeOut((u - 0.4) / 0.4) * (s.travel ? 1 : 1);
    const eatB = s.e < 0 ? 0 : smooth((s.e - s.L * 0.15) / (s.L * 0.8));
    this.matA.uniforms.uErode.value = Math.max(eatA, 1 - openA);
    this.matB.uniforms.uErode.value = Math.max(eatB, (1 - openB) * 0.8);
    this.a.visible = live && eatA < 0.99;
    _a.copy(ab.origin).addScaledVector(dir, 0.8);
    this.a.position.set(_a.x, 0.0, _a.z);
    this.a.rotation.set(0, yaw, 0);
    this.a.scale.set(R * 1.15 * openA, 3.1 * openA, 1);
    ab.pointAt(1, _focus);
    this.b.visible = live && openB > 0.01 && eatB < 0.99;
    this.b.position.set(_focus.x, 0.0, _focus.z);
    this.b.rotation.set(0, yaw + Math.PI, 0);
    this.b.scale.set(R * 1.15 * openB, 3.1 * openB, 1);
    this.biteA.visible = this.a.visible;
    this.biteA.position.set(_a.x, 0.022, _a.z);
    this.biteA.scale.set(R * 0.85 * openA, 1, R * 0.85 * openA);
    this.biteB.visible = this.b.visible;
    this.biteB.position.set(_focus.x, 0.022, _focus.z);
    this.biteB.scale.set(R * 1.3 * openB, 1, R * 1.3 * openB);
    this.biteMat.uniforms.uErode.value = Math.max(Math.max(eatB, eatA * 0.0), 0.06);
    this.thread.visible = live && u > 0.02;
    this.thread.position.set(ab.origin.x, 0.02, ab.origin.z);
    this.thread.rotation.y = yaw;
    this.thread.scale.set(R * 0.28, 1, Math.max(0.01, ab.length * (s.travel ? u : 1)));
    this.threadMat.uniforms.uErode.value = Math.max(eatB, 0.1);
    this.motesA.update(_a, R, 2.6, live ? (1 - eatA) * openA : 0, s.age, 'in', 0.9);
    this.motesB.update(_focus, R, 2.6, live ? openB * (1 - eatB) : 0, s.age, 'up', 0.9);
  }
}

/**
 * Atelier ground: casts whose bespoke art already reads as black hollow forms
 * get the void's ground and air work — torn floor holes with a lit lip, rips in
 * the air at the contact points and debris spiralling in — without hiding the art.
 */
class GroundRig extends VoidRig {
  constructor(ab, options = {}) {
    super(ab, 121 + (options.seed ?? 0));
    this.o = options;
    this.floorMat = this.matter({ seed: 21, offset: true, noiseScale: 1.3 });
    this.mat = this.matter({ seed: 22, noiseScale: 1.7, rimGain: 0.9, lipGain: 1.2 });
    this.bite = addMesh(this.root, createBiteGeometry(1, 123 + (options.seed ?? 0), 0.3), this.floorMat, 12);
    this.slit = addMesh(this.root, createSlitGeometry(1, 125 + (options.seed ?? 0)), this.floorMat, 12);
    this.tearGeo = createTearGeometry(1, 1, 127 + (options.seed ?? 0), 16);
    this.tears = [];
    for (let i = 0; i < 4; i++) this.tears.push(addMesh(this.root, this.tearGeo, this.mat, 19));
    this.glowMat = createVoidRingMaterial({ thin: 1, swirl: 0.3, gain: 1.6, seed: 23 });
    this.glow = addMesh(this.root, createAnnulusGeometry(0.92, 1.06, 72).rotateX(-Math.PI / 2), this.glowMat, 13);
    this.motes = new Motes(this.root, 30, 50 + (options.seed ?? 0));
    // `hero`: the cast's own (arcane/tech looking) art is replaced by black masses and rifts, not just topped with a floor.
    this.masses = options.hero
      ? Array.from({ length: options.cast === 'line' ? 3 : 1 }, (_, i) => new Singularity(this.root, 40 + i + (options.seed ?? 0), { noDisc: options.cast !== 'line' ? false : true }))
      : [];
  }

  updateMasses(s, ab, o) {
    const R = Math.max(1.2, o.radius ?? 3);
    const live = s.phase !== 'idle';
    const zone = o.cast !== 'line';
    const grow = zone ? Math.max(s.grow, easeOut(s.age / 0.5) * 0.8) : easeOut(s.age / 0.25);
    const alpha = live ? grow * (1 - s.erase) : 0;
    ab.pointAt(1, _focus);
    for (let i = 0; i < this.masses.length; i++) {
      if (zone) {
        _a.set(_focus.x, R * 0.42 + 0.25 * Math.sin(s.age * 1.7), _focus.z);
        this.masses[i].update(_a, R * 0.36 * grow, alpha, s.erase, s.cam, s.age);
      } else {
        const f = s.travel ? ab.u : 1;
        const at = Math.max(0, f - (this.masses.length - 1 - i) * 0.18);
        ab.pointAt(at, _a);
        _a.y = 0.9 + 0.5 * Math.sin(s.age * 2.1 + i * 2);
        this.masses[i].update(_a, R * (0.34 - 0.06 * i) * grow, alpha * (at > 0.02 ? 1 : 0), s.erase, s.cam, s.age);
      }
    }
  }

  update(s, ab) {
    const o = this.o;
    if (this.masses.length) this.updateMasses(s, ab, o);
    const R = Math.max(1.2, o.radius ?? 3);
    const live = s.phase !== 'idle';
    const zone = o.cast !== 'line';
    ab.pointAt(1, _focus);
    const dir = ab.direction;
    const grow = zone ? Math.max(s.grow, easeOut(s.age / 0.5) * 0.8) : easeOut(s.age / 0.25);
    const erode = Math.max(s.erase * 1.0, 0.04);
    this.floorMat.uniforms.uErode.value = erode;
    this.mat.uniforms.uErode.value = s.erase;
    const yaw = Math.atan2(dir.x, dir.z);
    this.bite.visible = live && zone;
    this.glow.visible = live && zone;
    this.slit.visible = live && !zone;
    if (zone) {
      this.bite.position.set(_focus.x, 0.016, _focus.z);
      this.bite.rotation.y = o.yaw ?? 0;
      this.bite.scale.set(R * 1.05 * grow, 1, R * 1.05 * grow * (o.squash ?? 1));
      this.glow.position.set(_focus.x, 0.02, _focus.z);
      this.glow.scale.setScalar(R * 1.02 * grow);
      this.glowMat.uniforms.uAlpha.value = grow * (1 - s.erase);
    } else {
      const len = Math.max(0.01, s.travel ? ab.front : ab.length);
      this.slit.position.set(ab.origin.x, 0.016, ab.origin.z);
      this.slit.rotation.y = yaw;
      this.slit.scale.set(R * 1.3 * grow, 1, len);
    }
    for (let i = 0; i < this.tears.length; i++) {
      const t = this.tears[i];
      const st = zone ? (i / this.tears.length) * Math.PI * 2 + 0.4 : (i + 1) / (this.tears.length + 1);
      const ap = zone ? easeOut((s.e - 0.1 - i * 0.08) / 0.3) : easeOut(((s.travel ? s.u : 1) - st) / 0.1);
      t.visible = live && ap > 0.01;
      if (!t.visible) continue;
      if (zone) _a.set(_focus.x + Math.cos(st) * R * 0.86, 0, _focus.z + Math.sin(st) * R * 0.86);
      else { ab.pointAt(st, _a); _a.addScaledVector(ab.side, (rnd(i, 3) - 0.5) * R * 0.8); }
      t.position.set(_a.x, 0.02, _a.z);
      faceCamera(t, s.cam);
      t.scale.set(R * 0.4 * ap, R * 0.75 * ap * (0.8 + 0.4 * rnd(i, 5)), 1);
    }
    this.motes.update(_focus, R, 2.4, live ? grow * (1 - s.erase) : 0, s.age, 'in', 0.9);
  }
}

export const VOID_RIGS = {
  cage: CageRig,
  lance: LanceRig,
  volley: VolleyRig,
  iris: IrisRig,
  pendulum: PendulumRig,
  spire: SpireRig,
  bloom: BloomRig,
  meridian: MeridianRig,
  pit: PitRig,
  excision: ExcisionRig,
  twin: TwinRig,
  ground: GroundRig
};

/**
 * Give a cast the void presentation. Everything the cast built for itself
 * under `ability.group` is hidden each frame and the rig is drawn instead;
 * phases, hit timing, damage, bodies, particles and settings are the cast's own.
 */
export function installVoidIdentity(ability, rigName, options = {}) {
  const Rig = VOID_RIGS[rigName];
  if (!Rig) throw new Error(`void rig '${rigName}' is unknown`);
  const rig = new Rig(ability, options);
  const s = {};
  const baseSpawn = ability.spawn.bind(ability);
  const baseUpdate = ability.update.bind(ability);
  const baseDestroy = ability.destroy.bind(ability);
  const baseDispose = ability.dispose.bind(ability);
  ability.voidRig = rig;
  ability.spawn = (origin, direction, distance) => {
    baseSpawn(origin, direction, distance);
    rig.reset();
  };
  ability.update = (dt) => {
    baseUpdate(dt);
    // Original meshes are taken off every render layer instead of toggling .visible, so the cast's own phase logic
    // (and its tests) still see the flags they set, while the camera never draws them.
    if (!options.keepOriginal)
      for (const child of ability.group.children) if (child !== rig.root) child.traverse((o) => (o.layers.mask = 0));
    if (!ability.isActive) {
      rig.hide();
      return;
    }
    if (options.timeline === 'age') readAgeTimeline(ability, s);
    else readTimeline(ability, s);
    if (options.inverseParent) {
      ability.group.updateMatrix();
      rig.root.matrixAutoUpdate = false;
      rig.root.matrix.copy(ability.group.matrix).invert();
      rig.root.matrixWorldNeedsUpdate = true;
    }
    rig.update(s, ability, dt);
  };
  ability.destroy = () => {
    rig.hide();
    baseDestroy();
  };
  ability.dispose = (...args) => {
    rig.dispose();
    baseDispose(...args);
  };
  return rig;
}
