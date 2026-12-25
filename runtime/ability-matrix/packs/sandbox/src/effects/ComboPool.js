import { CircleGeometry, Color, Mesh, NormalBlending, ShaderMaterial, Vector3 } from 'three';
import { noiseGLSL } from '../shaders/lib/noise.glsl.js';
import { sharedUniforms } from '../core/FrameUniforms.js';
import { LAYER } from '../core/Layers.js';
import { DecalType } from './GroundDecals.js';
import { lookOf } from '../combat/ucsm/comboPlan.js';

/**
 * A pool on the floor: lava (fire on stone), mud (water on earth), acid
 * (poison on water), black water (shadow on water). One shader draws all of
 * them from two looks; particles add the bubbles and the vapour.
 */

const TAU = Math.PI * 2;
const _c = new Color();
const _p = new Vector3();
const UP = new Vector3(0, 1, 0);

const POOL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POOL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uSeed;
  uniform float uMolten;
  uniform float uPulse;
  uniform float uToxin;
  uniform float uCharge;
  uniform vec3 uDeep;
  uniform vec3 uBody;
  uniform vec3 uGlow;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    float r = length(vUv);
    // A ragged shore, not a circle.
    float shore = r + 0.16 * snoise(vec3(vUv * 2.1, uSeed)) + 0.06 * snoise(vec3(vUv * 5.0, uSeed + 3.0));
    float body = 1.0 - smoothstep(0.8, 1.0, shore);
    if (body < 0.01) discard;
    // Slow flow.
    vec2 q = vUv * 2.2 + vec2(uTime * 0.12, -uTime * 0.08);
    float flow = snoise(vec3(q, uTime * 0.18 + uSeed));
    float fine = snoise(vec3(q * 2.3, uTime * 0.35 + uSeed * 2.0));
    // Cracks in the crust (ridged noise), bright where the crust is thin.
    float ridge = 1.0 - abs(snoise(vec3(q * 1.3 + flow * 0.35, uSeed + 7.0)));
    float crack = smoothstep(0.82, 0.97, ridge);
    vec3 surface = mix(uDeep, uBody, smoothstep(-0.5, 0.7, flow + 0.35 * fine));
    // Molten pools glow through the cracks and at the rim; liquid ones catch a sheen instead.
    float rim = smoothstep(0.45, 0.95, shore);
    vec3 glow = uGlow * (crack * 1.9 + rim * 1.1 + 0.25 * (fine * 0.5 + 0.5));
    vec3 sheen = uGlow * (0.18 * smoothstep(0.55, 0.95, fine) + 0.35 * rim);
    // A strike, a fusion or a reaction pulse lights the whole surface and runs along the cracks.
    vec3 flash = uGlow * uPulse * (0.28 + 0.9 * crack + 0.5 * rim);
    // The ignition front follows the shoreline and opens the fissures from the impact outward.
    float front = smoothstep(shore - 0.12, shore + 0.12, mix(-0.4, 1.3, uMolten));
    vec3 col = surface + mix(sheen, glow, front) + flash;
    // Contaminant follows the flow contours. Conduction branches along the wet ridges.
    float slick = 1.0 - smoothstep(0.02, 0.14, abs(flow + fine * 0.16 - 0.22));
    col += vec3(0.27, 0.64, 0.035) * slick * uToxin * (1.0 - front);
    float filament = smoothstep(0.91, 0.99, ridge) * smoothstep(-0.45, 0.25, fine);
    col += vec3(0.33, 0.58, 1.1) * filament * uCharge * (0.35 + 1.6 * uPulse);
    float a = body * uAlpha * mix(0.92, 1.0, uMolten);
    gl_FragColor = vec4(col, a);
  }
`;

export class PoolLayer {
  constructor(ctx, S) {
    this.form = 'pool';
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = 6.0;
    this.done = false;
    this.light = null;
    this.acc = 0;
    this.acc2 = 0;

    this.target = { deep: new Color(), body: new Color(), glow: new Color() };
    this.remaining = 0;
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: NormalBlending,
      uniforms: sharedUniforms({
        uAlpha: { value: 0 }, uSeed: { value: Math.random() * 20 }, uMolten: { value: 0 }, uPulse: { value: 0 },
        uToxin: { value: 0 }, uCharge: { value: 0 }, uDeep: { value: new Color() },
        uBody: { value: new Color() }, uGlow: { value: new Color() }
      }),
      vertexShader: POOL_VERTEX, fragmentShader: POOL_FRAGMENT
    });
    this.retarget(S);
    this.advanceSurface(this.remaining);
    this.geo = new CircleGeometry(1, 72).rotateX(-Math.PI / 2);
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.position.set(S.x, 0.04, S.z);
    this.mesh.renderOrder = 8;
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(LAYER.VFX);
    S.group.add(this.mesh);

    const { app } = ctx;
    const tint = lookOf(this.molten ? 'fire' : this.kind);
    const a = new Color(tint.mid);
    if (!S.framed) app.decals.spawn(DecalType.SHOCKWAVE, _p.set(S.x, 0, S.z), { radius: S.radius * 1.5, life: 0.7, width: 0.1, intensity: 1.0, colorA: a, colorB: new Color(tint.hot), height: 0.05 });
    ctx.shake(0.12 * S.power, 3, 10);
  }

  retarget(S) {
    const has = (e) => S.elements.has(e);
    this.molten = has('fire') && has('earth');
    const liquid = ['poison', 'blood', 'shadow', 'earth', 'water'].find(has) ?? 'water';
    const other = [...S.elements].sort().find((e) => e !== liquid && e !== 'fire') ?? liquid;
    const deep = lookOf(this.molten && has('earth') ? 'earth' : liquid);
    const accent = lookOf(this.molten ? 'fire' : other);
    this.kind = this.molten ? 'lava' : liquid;
    this.target.deep.set(deep.dark).multiplyScalar(this.molten ? 0.55 : 0.8);
    this.target.body.set(deep.mid).multiplyScalar(this.molten ? 0.45 : 0.7);
    this.target.glow.set(this.molten ? accent.mid : accent.hot).multiplyScalar(this.molten ? 1.6 : 0.8);
    this.charged = has('storm') || has('tech');
    if (this.charged) {
      this.target.glow.lerp(_c.set(lookOf(has('storm') ? 'storm' : 'tech').mid), 0.4);
    }
    this.remaining = this.ctx.reduced ? 0.12 : 0.45;
  }

  advanceSurface(dt) {
    if (this.remaining <= 0) return;
    const t = Math.min(1, dt / this.remaining);
    const u = this.mat.uniforms;
    u.uDeep.value.lerp(this.target.deep, t);
    u.uBody.value.lerp(this.target.body, t);
    u.uGlow.value.lerp(this.target.glow, t);
    u.uMolten.value += (Number(this.molten) - u.uMolten.value) * t;
    u.uToxin.value += (Number(this.kind === 'poison') - u.uToxin.value) * t;
    u.uCharge.value += (Number(this.charged) - u.uCharge.value) * t;
    this.remaining = Math.max(0, this.remaining - dt);
  }

  update(dt, S) {
    const age = S.age - this.t0;
    this.done = age > this.total + 1.0;
    const grow = Math.min(1, age / 0.9);
    const fade = 1 - Math.min(1, Math.max(0, (age - (this.total - 1.6)) / 1.6));
    const R = S.radius * (0.55 + 0.45 * (1 - (1 - grow) * (1 - grow)));
    this.mesh.scale.set(R * 1.15, 1, R * 1.15);
    this.mat.uniforms.uAlpha.value = grow * fade * 0.96;
    this.mat.uniforms.uPulse.value = S.pulse * fade;
    this.advanceSurface(dt);
    this.mesh.visible = !this.done;
    if (this.done || dt <= 0) return;
    const { emit, reduced } = this.ctx;
    const k = (reduced ? 0.5 : 1) * S.power * fade;
    const look = lookOf(this.molten ? 'fire' : this.kind);
    this.acc += (this.molten ? 20 : 11) * k * dt;
    let n = Math.floor(this.acc); this.acc -= n;
    for (let i = 0; i < n; i++) {
      // Bubbles that break the surface.
      const th = Math.random() * TAU;
      const rr = Math.sqrt(Math.random()) * R * 0.85;
      _c.set(look.hot);
      emit('glow', 1, { position: _p.set(S.x + Math.cos(th) * rr, 0.12, S.z + Math.sin(th) * rr), direction: UP, speed: 1.1 + Math.random(), spread: 0.35, size: 0.1 + Math.random() * 0.14, life: 0.6 + Math.random() * 0.5, tint: _c });
    }
    // Vapour or fumes drifting off the surface.
    this.acc2 += (this.molten ? 9 : 4) * k * dt;
    n = Math.floor(this.acc2); this.acc2 -= n;
    for (let i = 0; i < n; i++) {
      const th = Math.random() * TAU;
      const rr = Math.sqrt(Math.random()) * R * 0.8;
      _c.set(this.molten ? '#6a5f58' : lookOf(this.kind).smoke);
      emit('mist', 1, { position: _p.set(S.x + Math.cos(th) * rr, 0.2, S.z + Math.sin(th) * rr), direction: UP, speed: 1.0, spread: 0.3, size: R * 0.4, sizeVariance: 0.4, life: 2.4, tint: _c });
    }
    if (this.molten && fade > 0.01) {
      if (!this.light) this.light = this.ctx.app.lights.acquire();
      _c.set(lookOf('fire').mid);
      if (this.light) this.ctx.app.lights.set(this.light, _p.set(S.x, 1.0, S.z), _c, 5 * this.mat.uniforms.uMolten.value * grow * fade * S.power, 8, dt);
    } else if (this.light) {
      this.ctx.app.lights.release(this.light);
      this.light = null;
    }
  }

  dispose(S) {
    if (this.light) { this.ctx.app.lights.release(this.light); this.light = null; }
    S.group.remove(this.mesh);
    this.mat.dispose();
    this.geo.dispose();
  }
}
