import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Vector3
} from 'three';
import { noiseGLSL } from '../shaders/lib/noise.glsl.js';
import { sharedUniforms } from '../core/FrameUniforms.js';
import { LAYER } from '../core/Layers.js';
import { BurstMode } from './BurstSphere.js';
import { DecalType } from './GroundDecals.js';
import { lookOf, vortexState, VORTEX } from '../combat/ucsm/comboPlan.js';

/**
 * The vortex form: a funnel of swirling matter, the sequence from the
 * reference footage.
 *
 *   1. wind + a ground element → a funnel of that matter (earth: a dust
 *      tornado with orbiting debris, a churned dark disc at its foot);
 *   2. an igniting element arrives → a flash at the foot, the flame climbs the
 *      funnel, a smoke canopy builds above it, embers spray, a ring of fire
 *      burns round the foot over a scorched disc;
 *   3. it runs out → the funnel thins and breaks up, the embers scatter, the
 *      debris falls, the canopy drifts off and the scorch cools.
 *
 * All of it is procedural. The funnel is three nested shells of one shader
 * (anisotropic noise sheared by a twist, so the streaks run diagonally round
 * the cone); the burn is a front that rises through that same shader, so the
 * dust visibly catches fire rather than being swapped for another mesh.
 * Timing is `vortexState` in comboPlan.js (a pure function, tested in node).
 */

const TAU = Math.PI * 2;
const SEG_U = 64;
const SEG_V = 28;

/** A funnel grid: uv.x round the cone (seam duplicated), uv.y 0 at the foot → 1 at the top. */
function funnelGeometry() {
  const pos = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= SEG_V; j++) {
    for (let i = 0; i <= SEG_U; i++) {
      pos.push(0, 0, 0);
      uv.push(i / SEG_U, j / SEG_V);
    }
  }
  for (let j = 0; j < SEG_V; j++) {
    for (let i = 0; i < SEG_U; i++) {
      const a = j * (SEG_U + 1) + i;
      const b = a + 1;
      const c = a + SEG_U + 1;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const FUNNEL_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uRadius;   // metres, at the top of the funnel
  uniform float uHeight;   // metres
  uniform float uGrow;     // 0..1 rise
  uniform float uSway;
  uniform float uPhase;
  uniform float uFoot;     // radius at the foot, as a fraction of the top
  uniform float uBelly;    // curvature of the profile
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorld;
  varying float vH;
  ${noiseGLSL}
  void main() {
    vUv = uv;
    float y = uv.y;
    float ang = uv.x * 6.2831853;
    float prof = uFoot + (1.0 - uFoot) * pow(y, uBelly);
    // A ragged, shifting silhouette: the contour is never the same twice.
    float rag = snoise(vec3(cos(ang) * 1.25, sin(ang) * 1.25, y * 2.4 - uTime * 0.55 + uPhase));
    prof *= 1.0 + 0.2 * rag * smoothstep(0.0, 0.35, y);
    // A funnel is never a perfect cone: the radius breathes with height and time.
    prof *= 1.0 + 0.07 * sin(ang * 3.0 + uTime * 1.7 + y * 6.0 + uPhase) + 0.04 * sin(ang * 5.0 - uTime * 2.3 + uPhase * 2.0);
    float r = uRadius * prof * (0.3 + 0.7 * uGrow);
    vec3 p = vec3(cos(ang) * r, y * uHeight * uGrow, sin(ang) * r);
    float bend = y * y * uSway * uRadius;
    p.x += sin(uTime * 0.9 + uPhase + y * 2.3) * bend + sin(uTime * 0.37 + uPhase * 2.0) * bend * 0.5;
    p.z += cos(uTime * 0.8 + uPhase * 1.3 + y * 2.0) * bend;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorld = wp.xyz;
    vH = y;
    vN = normalize(mat3(modelMatrix) * vec3(cos(ang), 0.3, sin(ang)));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FUNNEL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSpin;
  uniform float uTwist;
  uniform float uSeed;
  uniform float uAlpha;
  uniform float uFront;     // flame front, 0 foot .. 1 top, <0 unlit
  uniform float uBurnOn;
  uniform float uEmissive;
  uniform float uDensity;
  uniform vec3 uBase0;
  uniform vec3 uBase1;
  uniform vec3 uBase2;
  uniform vec3 uHot0;
  uniform vec3 uHot1;
  uniform vec3 uHot2;
  uniform vec3 uLightDir;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorld;
  varying float vH;
  ${noiseGLSL}

  // Long streaks: low frequency round the cone, high up it, warped so they curl.
  float streaks(float a, float y, float rise, float scale, float yfreq, float seed) {
    float warp = snoise(vec3(y * 2.6, uTime * 0.35, seed)) * 0.7;
    a += warp;
    vec3 q = vec3(cos(a) * scale, sin(a) * scale, y * yfreq - uTime * rise + seed);
    return fbm4(q) * 0.5 + 0.5;
  }

  void main() {
    float y = vH;
    float ang = vUv.x * 6.2831853;
    // Spin is faster near the foot; the twist shears the streaks into diagonals.
    float a = ang + uTime * uSpin * (1.45 - 0.75 * y) + y * uTwist;
    float n = streaks(a, y, 1.15, 0.5, 8.5, uSeed * 10.0);
    float lit = 0.62 + 0.55 * clamp(dot(normalize(vN), uLightDir), 0.0, 1.0);

    // ---- the carried matter (dust, mist, snow …) ----
    float nc = clamp((n - 0.5) * 1.7 + 0.5, 0.0, 1.0);
    vec3 base = mix(uBase0, uBase1, smoothstep(0.18, 0.55, nc));
    base = mix(base, uBase2, smoothstep(0.55, 0.92, nc));
    base *= lit;
    float baseA = smoothstep(0.12, 0.6, nc + 0.15 * (1.0 - y)) * uDensity;

    // ---- the overlay (flame, charge, frost …) climbing from the foot ----
    float a2 = ang + uTime * uSpin * (1.9 - 0.9 * y) + y * uTwist * 1.15;
    float f0 = streaks(a2, y, 3.0, 0.55, 7.5, uSeed * 7.0 + 3.0);
    float f = clamp((f0 - 0.5) * 1.9 + 0.5, 0.0, 1.0);
    float edge = (f0 - 0.5) * 0.34;
    float burn = smoothstep(0.0, 0.16, uFront - y + edge) * uBurnOn;
    float tongue = smoothstep(0.30, 0.58, f);
    // Between the flame sheets the funnel is still smoke: the dust, charred.
    vec3 gap = base * 0.28 + uHot0 * 0.55;
    vec3 fire = mix(uHot1, uHot2, smoothstep(0.52, 0.95, f) * (0.35 + 0.65 * (1.0 - y)));
    fire *= 1.0 + tongue * (0.5 + 0.5 * (1.0 - y * 0.7)) * uEmissive;
    fire = mix(gap, fire, tongue);
    float fireA = mix(0.62, 1.0, tongue);

    vec3 col = mix(base, fire, burn);
    float alpha = mix(baseA, fireA, burn);

    // The funnel is dense at the core of its silhouette and soft at the limb.
    vec3 V = normalize(cameraPosition - vWorld);
    float vd = abs(dot(V, normalize(vN)));
    float limb = mix(0.04, 1.0, smoothstep(0.0, 0.75, vd) * smoothstep(0.0, 0.75, vd));
    float foot = smoothstep(0.0, 0.1, y);
    float top = 1.0 - smoothstep(0.7, 1.0, y);
    // The far wall of the funnel is seen through the near one: dimmer, so the two do not weave into a lattice.
    alpha *= limb * foot * top * uAlpha * (gl_FrontFacing ? 1.0 : 0.4);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * uGlobalGlow, clamp(alpha, 0.0, 1.0));
  }
`;

const DISK_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISK_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uBurn;
  uniform float uFlash;
  uniform float uCool;
  uniform float uSeed;
  uniform vec3 uDirtA;
  uniform vec3 uDirtB;
  uniform vec3 uEmber;
  uniform float uGlobalGlow;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float d = length(c);
    float a = atan(c.y, c.x);
    float n = fbm3(vec3(c * 2.3 + uSeed * 9.0, uTime * 0.12));
    float edge = smoothstep(1.0, 0.62, d + n * 0.32);
    float ang = a + uTime * 0.8 + d * 3.2;
    float sw = fbm3(vec3(cos(ang) * d * 2.2, sin(ang) * d * 2.2, uSeed * 5.0)) * 0.5 + 0.5;
    vec3 dirt = mix(uDirtA, uDirtB, sw);
    vec3 char = mix(vec3(0.045, 0.032, 0.028), vec3(0.12, 0.085, 0.06), sw);
    vec3 col = mix(dirt, char, uBurn);
    float crack = smoothstep(0.90, 1.0, 1.0 - abs(snoise(vec3(c * 3.1 + uSeed * 7.0, 0.0))));
    float ember = crack * uCool * uBurn * (0.6 + 0.4 * sin(uTime * 9.0 + a * 3.0 + sw * 8.0));
    float flash = uFlash * smoothstep(1.0, 0.15, d);
    col += uEmber * (ember * 2.4 + flash * 3.2);
    float alpha = edge * uAlpha;
    alpha = max(alpha, flash * edge);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * uGlobalGlow, alpha);
  }
`;

const _c = new Color();
const _o3 = new Color();
const _v = new Vector3();
const _o = new Object3D();
const _m = new Matrix4();
const _q = new Quaternion();
const UP = new Vector3(0, 1, 0);

let shared = null;
function sharedAssets() {
  if (shared) return shared;
  shared = { funnel: funnelGeometry(), stick: new BoxGeometry(0.045, 0.045, 1), disk: new CircleGeometry(1, 64).rotateX(-Math.PI / 2) };
  return shared;
}

function funnelMaterial(shell) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: sharedUniforms({
      uRadius: { value: 2 }, uHeight: { value: 6 }, uGrow: { value: 0 }, uSway: { value: 0.1 },
      uPhase: { value: shell.phase }, uFoot: { value: 0.4 }, uBelly: { value: 0.85 },
      uSpin: { value: shell.spin }, uTwist: { value: 3.6 }, uSeed: { value: shell.seed }, uAlpha: { value: 0 },
      uFront: { value: -1 }, uBurnOn: { value: 0 }, uEmissive: { value: 2.4 }, uDensity: { value: 1 },
      uBase0: { value: new Color() }, uBase1: { value: new Color() }, uBase2: { value: new Color() },
      uHot0: { value: new Color() }, uHot1: { value: new Color() }, uHot2: { value: new Color() }
    }),
    vertexShader: FUNNEL_VERTEX,
    fragmentShader: FUNNEL_FRAGMENT
  });
}

const SHELLS = [
  { radius: 1.0, alpha: 0.9, spin: 2.3, seed: 0.0, phase: 0.0 },
  { radius: 0.74, alpha: 0.75, spin: 3.0, seed: 3.1, phase: 1.9 },
  { radius: 1.13, alpha: 0.5, spin: 1.8, seed: 7.7, phase: 4.1 }
];

const STICKS = 26;

/** Blend two looks (hex ramps) by t. */
function mixLook(a, b, t) {
  const m = (k) => '#' + new Color(a[k]).lerp(new Color(b[k]), t).getHexString();
  return { dark: m('dark'), mid: m('mid'), hot: m('hot'), smoke: m('smoke'), emissive: a.emissive + (b.emissive - a.emissive) * t };
}

/** The two looks a plan is drawn in: the body (all the "matter" elements blended) and what burns / charges / freezes it. */
function looksOf(plan) {
  let base = lookOf(plan.base ?? 'earth');
  for (const e of plan.mix ?? []) base = mixLook(base, lookOf(e), 0.32);
  if (plan.carrier && plan.carrier !== plan.base) base = mixLook(base, lookOf(plan.carrier), 0.12);
  let over = lookOf(plan.overlay ?? 'fire');
  // Fire on water is steam: pale and bright, not orange.
  if (plan.overlay === 'fire' && plan.base === 'water') over = mixLook(over, lookOf('water'), 0.55);
  // The body shows through the flame (shadow in fire is veined with dark violet, void under light stays deep),
  // and the glow is capped so a bright overlay never washes the body out.
  over = mixLook(over, base, plan.overlay === 'fire' && plan.base === 'water' ? 0 : 0.3);
  if (plan.overlay !== 'fire') {
    // Only flame may blow out to white; light, charge and frost keep their colour.
    over.hot = '#' + new Color(over.hot).lerp(new Color(over.mid), 0.45).getHexString();
    over.emissive = Math.min(over.emissive, 1.1);
  } else over.emissive = Math.min(over.emissive, 2.2);
  return { base, over };
}

export class VortexLayer {
  /** @param {object} ctx  the spectacle context (app, emit, clock) @param {object} S  the scene */
  constructor(ctx, S) {
    this.form = 'vortex';
    this.done = false;
    this.ctx = ctx;
    const { funnel, stick, disk } = sharedAssets();
    this.t0 = S.age;
    this.igniteAt = null;
    this.plan = null;
    this.flashed = false;
    this.collapsed = false;
    this.cool = 0;
    this.emitAcc = { dust: 0, flame: 0, canopy: 0, ember: 0, debris: 0, scrap: 0 };
    this.light = null;
    this.seed = Math.random() * 10;

    this.shells = SHELLS.map((s) => {
      const mesh = new Mesh(funnel, funnelMaterial(s));
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      mesh.layers.set(LAYER.VFX);
      S.group.add(mesh);
      return { mesh, ...s };
    });

    this.disk = new Mesh(disk, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: sharedUniforms({
        uAlpha: { value: 0 }, uBurn: { value: 0 }, uFlash: { value: 0 }, uCool: { value: 0 }, uSeed: { value: this.seed },
        uDirtA: { value: new Color('#3b2e22') }, uDirtB: { value: new Color('#6e5a43') }, uEmber: { value: new Color('#ff7a1c') }
      }),
      vertexShader: DISK_VERTEX,
      fragmentShader: DISK_FRAGMENT
    }));
    this.disk.position.y = 0.035;
    this.disk.renderOrder = 8;
    this.disk.frustumCulled = false;
    this.disk.layers.set(LAYER.VFX);
    S.group.add(this.disk);

    // Orbiting debris: thin dark sticks riding the funnel, then falling.
    this.sticks = new InstancedMesh(stick, new MeshStandardMaterial({ color: '#2c2018', roughness: 1, metalness: 0, transparent: true }), STICKS);
    this.sticks.frustumCulled = false;
    this.sticks.castShadow = false;
    this.sticks.layers.set(LAYER.VFX);
    S.group.add(this.sticks);
    this.stick = Array.from({ length: STICKS }, () => ({
      theta: Math.random() * TAU, h: 0.06 + Math.random() * 0.8, w: 0.6 + Math.random() * 1.1,
      len: 0.55 + Math.random() * 1.1, roll: Math.random() * TAU, tumble: (Math.random() - 0.5) * 4,
      pos: new Vector3(), vel: new Vector3(), mode: 0, rest: new Quaternion()
    }));
    this.sticks.visible = !ctx.reduced;
  }

  /** Called every frame by the scene while this layer is alive. */
  update(dt, S) {
    const age = S.age - this.t0;
    const plan = S.plan;
    this._recolor(plan);
    if (plan.overlay && this.igniteAt == null) this.igniteAt = age < 0.35 ? 0.55 : age + 0.02;
    const st = vortexState(age, this.igniteAt);
    this.state = st;
    this.done = !st.alive;

    const burning = st.front >= 0 && this.plan.overlay === 'fire';
    const power = S.power;
    const R = S.radius;
    const H = S.height;

    // ---- the funnel ----
    const fade = st.fade;
    // As it collapses the funnel thins from the top and sheds its height.
    const shrink = this.collapsedShrink = 0.25 + 0.75 * fade;
    for (const sh of this.shells) {
      const u = sh.mesh.material.uniforms;
      u.uRadius.value = R * sh.radius * (0.92 + 0.08 * power) * (0.55 + 0.45 * shrink);
      u.uHeight.value = H * (0.78 + 0.22 * shrink);
      u.uGrow.value = st.grow;
      u.uSway.value = 0.11 + 0.1 * (1 - fade);
      u.uAlpha.value = sh.alpha * (0.45 + 0.55 * S.spectacle.detail) * st.grow * fade * (st.funnel ? 1 : 0);
      u.uFront.value = st.front;
      u.uBurnOn.value = this.plan.overlay ? 1 : 0;
      u.uDensity.value = 0.95 + 0.25 * power;
      sh.mesh.position.set(S.x, 0, S.z);
      sh.mesh.visible = st.funnel;
    }

    // ---- the foot: churned dirt, an ignition flash, then scorch ----
    const du = this.disk.material.uniforms;
    const burnAmt = burning ? Math.min(1, Math.max(0, (this.igniteAt != null ? age - this.igniteAt : 0) / 0.9)) : 0;
    if (burning) this.cool = 1;
    else if (this.igniteAt != null && !st.funnel) this.cool = Math.max(0, 1 - (age - st.dieAt) / VORTEX.scorch);
    const grown = Math.min(1, age / 0.5);
    const out = st.funnel ? 1 : Math.max(0, 1 - (age - st.dieAt) / VORTEX.scorch);
    du.uAlpha.value = (this.igniteAt != null ? 0.95 : 0.8) * grown * (this.igniteAt != null ? out : fade);
    du.uBurn.value = Math.max(du.uBurn.value, burnAmt);
    du.uFlash.value = st.flash;
    du.uCool.value = this.cool * (burning ? 1 : out);
    this.disk.position.set(S.x, 0.035, S.z);
    this.disk.scale.setScalar(R * 1.22 * (0.4 + 0.6 * grown));

    this._flash(S, st);
    this._emit(dt, S, st, burning, R, H, power);
    this._sticks(dt, S, st, R, H);
    this._light(dt, S, st, burning);
  }

  _recolor(plan) {
    if (this.plan === plan) return;
    this.plan = plan;
    this.looks = looksOf(plan);
    const { base, over } = this.looks;
    const wind = lookOf('wind');
    for (const sh of this.shells) {
      const u = sh.mesh.material.uniforms;
      // Mostly the lifted matter, tinted a little by the wind's own pale haze.
      u.uBase0.value.set(base.dark).lerp(_c.set(wind.dark), 0.1);
      u.uBase1.value.set(base.mid).lerp(_c.set(wind.mid), 0.12);
      u.uBase2.value.set(base.hot).lerp(_c.set(wind.hot), 0.12);
      u.uHot0.value.set(over.dark);
      u.uHot1.value.set(over.mid);
      u.uHot2.value.set(over.hot);
      u.uEmissive.value = over.emissive;
    }
    const du = this.disk.material.uniforms;
    du.uDirtA.value.set(base.dark).multiplyScalar(0.9);
    du.uDirtB.value.set(base.mid).multiplyScalar(0.75);
    du.uEmber.value.set(over.mid);
  }

  /** The moment the overlay lights the foot: a flash, a ring, a fireball, a kick. */
  _flash(S, st) {
    if (this.flashed || this.igniteAt == null || S.age - this.t0 < this.igniteAt) return;
    this.flashed = true;
    const { app } = this.ctx;
    const over = this.looks.over;
    const a = new Color(over.mid);
    const b = new Color(over.hot);
    _v.set(S.x, 0, S.z);
    app.decals.spawn(DecalType.SHOCKWAVE, _v, { radius: S.radius * 1.6, life: 0.9, width: 0.14, intensity: 1.6, colorA: a, colorB: b, height: 0.05 });
    if (this.plan.overlay === 'fire') {
      this.releaseScorch = app.decals.spawnOwned(DecalType.SCORCH, _v, { radius: S.radius * 1.15, life: VORTEX.burn + VORTEX.scorch, intensity: 1, colorA: a, colorB: b, height: 0.03 });
    }
    app.bursts.spawn(this.plan.overlay === 'storm' ? BurstMode.STORM : this.plan.overlay === 'frost' ? BurstMode.FROST : this.plan.overlay === 'fire' ? BurstMode.FIRE : BurstMode.AIR, _v.setY(0.5), {
      radius: S.radius * 0.35, endRadius: S.radius * 1.5, life: 0.55, intensity: 1.2, opacity: 0.65 * S.spectacle.detail, squash: 0.45, colorA: b, colorB: a, colorC: new Color(over.dark)
    });
    this.ctx.shake(0.28 * S.power, 4, 12);
    this.ctx.emit('glow', 70, { position: _v.set(S.x, 0.3, S.z), radius: S.radius * 0.9, direction: UP, speed: 4.2, spread: 0.9, size: 0.34, life: 0.9, tint: b });
  }

  _emit(dt, S, st, burning, R, H, power) {
    if (dt <= 0) return;
    const { emit, rate, reduced } = this.ctx;
    const acc = this.emitAcc;
    const { base, over } = this.looks;
    const funnel = st.funnel;
    const k = (reduced ? 0.5 : 1) * power;

    // Dust (or mist, snow …) thrown out along the ground, circling the foot.
    if (st.grow > 0.05) {
      const live = (funnel ? st.fade : Math.max(0, 1 - (S.age - this.t0 - st.dieAt) * 0.8)) * st.grow;
      acc.dust += 70 * k * live * dt;
      const n = Math.floor(acc.dust); acc.dust -= n;
      if (n > 0) {
        for (let i = 0; i < n; i++) {
          const th = Math.random() * TAU;
          const rr = R * (0.55 + Math.random() * 0.65);
          this._p.set(S.x + Math.cos(th) * rr, 0.15, S.z + Math.sin(th) * rr);
          this._o.set(S.x, 0.15, S.z);
          emit('dust', 1, { position: this._p, anchor: this._o, direction: UP, speed: 0.9, spread: 0.45, size: R * 0.55, sizeVariance: 0.5, life: 1.9, tint: _c.set(burning ? over.smoke : base.smoke).lerp(_c.set(base.mid), burning ? 0.1 : 0.35) });
        }
      }
    }

    if (burning) {
      const fl = st.front > 0.02 ? Math.min(1, st.front * 2) : 0.3;
      const amp = (funnel ? st.fade : 0) * fl;
      // Ring of fire round the foot.
      acc.flame += 230 * k * amp * dt;
      let n = Math.floor(acc.flame); acc.flame -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const rr = R * (0.7 + Math.random() * 0.5);
        this._p.set(S.x + Math.cos(th) * rr, 0.08, S.z + Math.sin(th) * rr);
        emit('flame', 1, { position: this._p, direction: UP, speed: 1.4 + Math.random() * 1.6, spread: 0.25, size: 0.75 + Math.random() * 0.7, sizeVariance: 0.4, life: 0.75, tint: _c.set(1, 1, 1) });
      }
      // Soft body: big dim flame puffs riding the funnel's spin, so the sheets read as volume.
      acc.whirl = (acc.whirl ?? 0) + 120 * k * amp * dt;
      n = Math.floor(acc.whirl); acc.whirl -= n;
      for (let i = 0; i < n; i++) {
        const y = Math.random() * Math.min(1, st.front + 0.05) * 0.95;
        const rr = R * (0.4 + 0.6 * Math.pow(y, 0.85)) * (0.55 + Math.random() * 0.5);
        const th = Math.random() * TAU;
        this._p.set(S.x + Math.cos(th) * rr, y * H, S.z + Math.sin(th) * rr);
        this._o.set(S.x, y * H, S.z);
        emit('whirl', 1, { position: this._p, anchor: this._o, direction: UP, speed: 0.9, spread: 0.1, size: R * (0.55 + 0.5 * y), sizeVariance: 0.35, life: 0.85, tint: _c.set(over.mid) });
      }
      // Smoke canopy over the funnel's head.
      acc.canopy += 46 * k * (st.front > 0.3 ? 1 : 0) * dt;
      n = Math.floor(acc.canopy); acc.canopy -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const rr = Math.random() * R * 0.8;
        this._p.set(S.x + Math.cos(th) * rr, H * (0.82 + Math.random() * 0.2), S.z + Math.sin(th) * rr);
        _v.set(Math.cos(th) * 0.9, 0.5, Math.sin(th) * 0.9);
        emit('smoke', 1, { position: this._p, direction: _v, speed: 1.0, spread: 0.3, size: R * 1.7, sizeVariance: 0.35, life: 4.0, tint: _c.set(over.smoke).lerp(_o3.set(over.mid), 0.16 + 0.22 * Math.random()) });
      }
      // Embers thrown off the body of the funnel.
      acc.ember += 85 * k * amp * dt;
      n = Math.floor(acc.ember); acc.ember -= n;
      for (let i = 0; i < n; i++) {
        const y = Math.random() * 0.9;
        const rr = R * (0.3 + 0.7 * Math.pow(y, 1.35)) * (0.7 + Math.random() * 0.5);
        const th = Math.random() * TAU;
        this._p.set(S.x + Math.cos(th) * rr, y * H, S.z + Math.sin(th) * rr);
        _v.set(-Math.sin(th), 0.35 + Math.random() * 0.4, Math.cos(th)).addScaledVector(this._p.clone().sub(this._o.set(S.x, y * H, S.z)).normalize(), 0.6);
        emit('ember', 1, { position: this._p, direction: _v, speed: 3 + Math.random() * 4, spread: 0.15, size: 0.07 + Math.random() * 0.05, life: 1.3, tint: _c.set(over.hot) });
      }
    }

    // The break-up: one spray of embers and a push of smoke as the funnel gives way.
    if (!this.collapsed && st.collapsing && funnel) {
      this.collapsed = true;
      if (this.plan.overlay) {
        for (let i = 0; i < 160; i++) {
          const y = Math.random();
          const th = Math.random() * TAU;
          this._p.set(S.x + Math.cos(th) * R * 0.5, y * H * 0.8, S.z + Math.sin(th) * R * 0.5);
          _v.set(Math.cos(th), 0.2 + Math.random() * 0.8, Math.sin(th));
          emit('ember', 1, { position: this._p, direction: _v, speed: 2.5 + Math.random() * 5, spread: 0.2, size: 0.06 + Math.random() * 0.05, life: 1.8, tint: _c.set(over.hot) });
        }
      }
      for (const s of this.stick) { s.mode = 1; }
    }

    // After the funnel: a few stubborn flames and embers on the scorch, cooling.
    if (!funnel && this.igniteAt != null && this.plan.overlay === 'fire') {
      const cool = Math.max(0, 1 - (S.age - this.t0 - st.dieAt) / VORTEX.scorch);
      acc.scrap += 26 * cool * cool * k * dt;
      const n = Math.floor(acc.scrap); acc.scrap -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const rr = R * Math.random() * 1.05;
        this._p.set(S.x + Math.cos(th) * rr, 0.06, S.z + Math.sin(th) * rr);
        emit('flame', 1, { position: this._p, direction: UP, speed: 0.8, spread: 0.3, size: 0.35 + Math.random() * 0.35, life: 0.6, tint: _c.set(1, 1, 1) });
      }
    }
  }

  /** Debris sticks ride the funnel; at the break-up they detach and fall. */
  _sticks(dt, S, st, R, H) {
    if (!this.sticks.visible) return;
    const life = Math.max(0, st.funnel ? st.fade : 1 - (S.age - this.t0 - st.dieAt) / VORTEX.scorch);
    this.sticks.visible = life > 0 && st.grow > 0.1;
    const tNow = S.age - this.t0;
    for (let i = 0; i < STICKS; i++) {
      const s = this.stick[i];
      if (s.mode === 0) {
        const h = Math.min(0.95, s.h + tNow * 0.045 * s.w);
        const hh = h % 1;
        const r = R * (0.3 + 0.7 * Math.pow(hh, 1.35)) * (0.78 + 0.5 * ((i * 0.37) % 1)) * (0.55 + 0.45 * (0.25 + 0.75 * (st.fade)));
        const th = s.theta + tNow * (2.2 - 0.9 * hh) * s.w * 0.9;
        s.pos.set(S.x + Math.cos(th) * r, hh * H * st.grow, S.z + Math.sin(th) * r);
        // Tangent-ish, tumbling.
        _q.setFromAxisAngle(UP, -th + Math.PI / 2 + s.roll * 0.2);
        _o.quaternion.copy(_q).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), tNow * s.tumble + s.roll));
        s.vel.set(-Math.sin(th), 0.35, Math.cos(th)).multiplyScalar(r * (2.2 - 0.9 * hh) * s.w * 0.9);
        _o.position.copy(s.pos);
        s.rest.copy(_o.quaternion);
        _o.scale.set(1, 1, s.len);
        _o.updateMatrix();
        this.sticks.setMatrixAt(i, _o.matrix);
      } else {
        // Ballistic, then settled on the ground.
        if (dt > 0) {
          s.vel.y -= 9.8 * dt;
          s.pos.addScaledVector(s.vel, dt);
          s.vel.x *= 1 - Math.min(1, dt * 0.8);
          s.vel.z *= 1 - Math.min(1, dt * 0.8);
          if (s.pos.y <= 0.03) { s.pos.y = 0.03; s.vel.set(0, 0, 0); s.rest.setFromAxisAngle(UP, s.theta).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), Math.PI / 2 * 0.98)); }
          else s.rest.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), dt * s.tumble * 2));
        }
        _o.position.copy(s.pos);
        _o.quaternion.copy(s.rest);
        _o.scale.set(1, 1, s.len);
        _o.updateMatrix();
        this.sticks.setMatrixAt(i, _o.matrix);
      }
    }
    this.sticks.material.opacity = Math.min(1, life * 1.4);
    this.sticks.instanceMatrix.needsUpdate = true;
  }

  _light(dt, S, st, burning) {
    const { lights } = this.ctx.app;
    if (burning && !this.light) this.light = lights.acquire();
    if (this.light) {
      const cool = st.funnel ? st.fade : Math.max(0, 1 - (S.age - this.t0 - st.dieAt) / (VORTEX.scorch * 0.5));
      const over = this.looks.over;
      lights.set(this.light, _v.set(S.x, 1.6, S.z), _c.set(over.mid), burning || cool > 0 ? 7 * cool * S.power : 0, 11, dt);
      if (cool <= 0.001) { lights.release(this.light); this.light = null; }
    }
  }

  dispose(S) {
    this.releaseScorch?.();
    if (this.light) { this.ctx.app.lights.release(this.light); this.light = null; }
    for (const sh of this.shells) { S.group.remove(sh.mesh); sh.mesh.material.dispose(); }
    S.group.remove(this.disk); this.disk.material.dispose();
    S.group.remove(this.sticks); this.sticks.material.dispose(); this.sticks.dispose();
  }

  /** scratch vectors */
  get _p() { return (this.__p ??= new Vector3()); }
  get _o() { return (this.__o ??= new Vector3()); }
}
