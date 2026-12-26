import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector3
} from 'three';
import { frame } from '../../core/FrameUniforms.js';
import { LAYER } from '../../core/Layers.js';

/**
 * COSMIC IDENTITY KIT
 *
 * The cosmic element is deep space: real points of starlight with diffraction
 * spikes, dust-dark nebula, spiral arms that turn, comets that trail, orbits
 * that carry bodies round a centre. A violet tint on a generic orb is not
 * cosmic; a field of stars around a dark mass is. This kit is the one
 * cast-local helper the cosmic casts share (shared engine helpers are untouched):
 *
 *   CosmicStars   a `Points` cloud of stars, every position resolved in the
 *                 vertex shader from four dice per star, so a cast only writes
 *                 a handful of uniforms per frame (allocation free). Modes:
 *                   CLOUD   an ellipsoid of drifting stars
 *                   GALAXY  two logarithmic spiral arms, differential rotation
 *                   STREAM  stars sliding along a segment (the doppler line)
 *                   HELIX   a double helix climbing an axis
 *                   SHELL   stars on a sphere / dome
 *                   RING    an orbit: a hoop of stars with a lagging tail
 *   `kind: 'nebula'` makes the same cloud of big soft dust-and-gas blobs
 *                 (normal blending, so it can be dark as well as bright).
 *
 * Colour comes from a four-stop ramp (`hot`, `tint`, `body`, `deep`) plus a
 * `shift` colour the doppler slider drags the whole field toward.
 */

export const CosmicMode = Object.freeze({ CLOUD: 0, GALAXY: 1, STREAM: 2, HELIX: 3, SHELL: 4, RING: 5 });

export const COSMIC_PALETTE = {
  hot: '#fffaf0',
  tint: '#cdd8ff',
  body: '#8a6bff',
  deep: '#1a1250',
  shift: '#ff5a3c'
};

const VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uMode;
  uniform float uTime;
  uniform float uSpin;
  uniform float uOpen;
  uniform float uSize;
  uniform float uBright;
  uniform float uShift;
  uniform float uTwist;
  uniform float uStreamSpeed;
  uniform float uHalf;
  uniform float uNebula;
  uniform vec2 uResolution;
  uniform vec3 uCenter;
  uniform vec3 uAX;
  uniform vec3 uAY;
  uniform vec3 uAZ;
  uniform vec3 uExtent;   // x radius, y height, z thickness
  uniform vec3 uA;        // stream start (world)
  uniform vec3 uB;        // stream end (world)
  uniform vec3 uHot;
  uniform vec3 uTint;
  uniform vec3 uBody;
  uniform vec3 uDeep;
  uniform vec3 uShiftCol;
  varying vec3 vCol;
  varying float vA;
  varying float vSpike;
  varying float vSeed;

  const float TAU = 6.28318530718;

  float h1(float x){ return fract(sin(x * 127.1 + 31.7) * 43758.5453); }

  void main() {
    vec4 s = aSeed;
    float big = h1(s.x * 91.7 + s.y * 13.1);
    float hue = h1(s.y * 57.3 + s.z * 7.7);
    float open = smoothstep(0.0, 1.0, uOpen);
    vec3 world;
    float k = 0.0;

    if (uMode < 0.5) {
      // CLOUD
      float th = s.x * TAU + uSpin * (0.15 + 0.5 * s.w);
      float cp = s.y * 2.0 - 1.0;
      float sp = sqrt(max(0.0, 1.0 - cp * cp));
      float r = pow(s.z, 0.55);
      vec3 p = vec3(cos(th) * sp, cp * (uExtent.y / max(uExtent.x, 0.001)), sin(th) * sp) * r * uExtent.x;
      p *= mix(0.1, 1.0, open);
      world = uCenter + uAX * p.x + uAY * p.y + uAZ * p.z;
    } else if (uMode < 1.5) {
      // GALAXY: two spiral arms
      float r01 = pow(s.x, 0.72);
      float arm = floor(s.w * 2.0);
      float scatter = (s.y - 0.5) * (0.55 + 0.9 * (1.0 - r01));
      float th = arm * 3.14159265 + r01 * uTwist + scatter + uSpin * (1.6 / (0.35 + r01));
      float r = r01 * uExtent.x * mix(0.15, 1.0, open);
      float y = (s.z - 0.5) * uExtent.y * (1.0 - r01 * 0.8);
      world = uCenter + uAX * (cos(th) * r) + uAZ * (sin(th) * r) + uAY * y;
    } else if (uMode < 2.5) {
      // STREAM: slide from B toward A (the line's tail), wrapped in a tube
      k = fract(s.x + uTime * uStreamSpeed * (0.35 + 0.65 * s.w));
      float ph = s.y * TAU + k * 3.0;
      float rad = uExtent.x * sqrt(s.z) * (0.25 + 0.85 * k);
      vec3 line = mix(uB, uA, k);
      world = line + (uAX * cos(ph) + uAY * sin(ph)) * rad;
      // thin the stream out toward the end of its life (open 0 -> hidden)
      k = mix(k, k, open);
    } else if (uMode < 3.5) {
      // HELIX
      float h01 = s.x;
      float strand = step(0.5, s.w);
      float th = h01 * uTwist + strand * 3.14159265 + uSpin;
      float r = uExtent.x * (0.78 + 0.34 * s.y) * (0.55 + 0.45 * sin(h01 * 3.14159265));
      vec3 p = vec3(cos(th) * r, h01 * uExtent.y * open, sin(th) * r);
      p += (vec3(s.z, s.y, s.w) - 0.5) * uExtent.z;
      world = uCenter + uAX * p.x + uAY * p.y + uAZ * p.z;
    } else if (uMode < 4.5) {
      // SHELL
      float th = s.x * TAU + uSpin * (0.1 + 0.2 * s.w);
      float cp = s.y * 2.0 - 1.0;
      if (uHalf > 0.5) cp = abs(cp);
      float sp = sqrt(max(0.0, 1.0 - cp * cp));
      float r = uExtent.x * (0.9 + 0.1 * s.z) * mix(0.2, 1.0, open);
      vec3 p = vec3(cos(th) * sp * r, cp * r * (uExtent.y / max(uExtent.x, 0.001)), sin(th) * sp * r);
      world = uCenter + uAX * p.x + uAY * p.y + uAZ * p.z;
    } else {
      // RING: an orbit with a lagging tail
      float lag = pow(s.z, 1.7);
      float th = s.x * TAU * 0.0 + (1.0 - lag) * 0.0 + uSpin * 1.0 - lag * 2.6 + s.w * 0.05;
      th += floor(s.x * 3.0) * 0.0;
      float r = uExtent.x + (s.y - 0.5) * uExtent.z;
      vec3 p = vec3(cos(th) * r, (s.w - 0.5) * uExtent.y, sin(th) * r);
      p *= mix(0.4, 1.0, open);
      world = uCenter + uAX * p.x + uAY * p.y + uAZ * p.z;
      vSeed = lag;
    }

    vec4 mv = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(-mv.z, 0.5);

    float twinkle = 0.72 + 0.28 * sin(uTime * (2.0 + 6.0 * hue) + s.w * 40.0);
    float sizeM = uSize * (0.32 + 2.4 * pow(big, 5.0));
    float alpha = uBright * twinkle * open;
    if (uNebula > 0.5) {
      sizeM = uSize * (1.6 + 2.6 * big);
      alpha = uBright * open * (0.55 + 0.45 * hue);
      twinkle = 1.0;
    }
    gl_PointSize = clamp(sizeM * uResolution.y * 1.07 / dist, 1.0, 190.0);

    vec3 col = mix(uBody, uTint, hue);
    col = mix(col, uHot, pow(big, 5.0) * 0.8);
    if (uNebula > 0.5) col = mix(uDeep, mix(uBody, uTint, hue * 0.6), 0.35 + 0.65 * s.x);
    float shiftK = uShift;
    if (uMode > 1.5 && uMode < 2.5) shiftK = clamp(uShift + (1.0 - k) * 0.9 - 0.25, 0.0, 1.0);
    col = mix(col, uShiftCol * (0.7 + 0.8 * big), shiftK * 0.85);
    vCol = col;
    vA = alpha;
    vSpike = step(0.82, big) * (uNebula > 0.5 ? 0.0 : 1.0);
    vSeed = (uMode > 4.5) ? vSeed : s.w;
    // a ring's tail dims as it lags
    if (uMode > 4.5) vA *= (1.0 - 0.9 * vSeed);
  }
`;

const FRAG_STAR = /* glsl */ `
  varying vec3 vCol;
  varying float vA;
  varying float vSpike;
  varying float vSeed;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = length(q);
    if (d > 1.0) discard;
    float core = exp(-d * d * 9.0);
    float halo = exp(-d * 3.2) * 0.35;
    float cross = (exp(-abs(q.x) * 18.0) * exp(-abs(q.y) * 2.4) + exp(-abs(q.y) * 18.0) * exp(-abs(q.x) * 2.4)) * vSpike;
    float a = (core + halo + cross) * vA;
    if (a < 0.004) discard;
    vec3 c = vCol * (0.6 + core * 1.1 + cross * 0.6);
    gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
  }
`;

const FRAG_NEBULA = /* glsl */ `
  #ifdef SOFT_NEBULA
    #include <packing>
    uniform sampler2D uSceneDepth;
    uniform float uCameraNear, uCameraFar, uSoftDepth;
    uniform vec2 uResolution;
  #endif
  varying vec3 vCol;
  varying float vA;
  varying float vSpike;
  varying float vSeed;
  float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hh(i), hh(i + vec2(1,0)), f.x), mix(hh(i + vec2(0,1)), hh(i + vec2(1,1)), f.x), f.y); }
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = length(q);
    if (d > 1.0) discard;
    float n = vn(q * 3.0 + vSeed * 17.0) * 0.6 + vn(q * 7.0 - vSeed * 5.0) * 0.4;
    float body = (1.0 - smoothstep(0.1, 1.0, d)) * (0.35 + 0.9 * n);
    #ifdef SOFT_NEBULA
      // A point sprite has a single depth across its entire projected area.
      // Dissolve it toward the floor before the hardware depth test clips it.
      float depth = unpackRGBAToDepth(texture2D(uSceneDepth, gl_FragCoord.xy / uResolution));
      float sceneZ = -perspectiveDepthToViewZ(depth, uCameraNear, uCameraFar);
      float particleZ = -perspectiveDepthToViewZ(gl_FragCoord.z, uCameraNear, uCameraFar);
      body *= smoothstep(0.0, uSoftDepth * (0.7 + 0.6 * n), sceneZ - particleZ);
    #endif
    float a = body * vA * 0.5;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vCol * (0.5 + n), clamp(a, 0.0, 0.8));
  }
`;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _col = new Color();

/** A cloud of stars (or nebula dust) placed entirely in the vertex shader. */
export class CosmicStars {
  /**
   * @param {{capacity?: number, mode?: number, kind?: 'stars'|'nebula', seed?: number, order?: number}} [opts]
   */
  constructor(opts = {}) {
    const capacity = opts.capacity ?? 500;
    this.capacity = capacity;
    this.kind = opts.kind ?? 'stars';
    const rnd = mulberry(opts.seed ?? 1337);
    const seeds = new Float32Array(capacity * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(capacity * 3), 3));
    geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4));
    geometry.setDrawRange(0, capacity);
    this.geometry = geometry;
    const nebula = this.kind === 'nebula';
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      blending: nebula ? NormalBlending : AdditiveBlending,
      vertexShader: VERT,
      fragmentShader: nebula ? FRAG_NEBULA : FRAG_STAR,
      uniforms: {
        uTime: frame.uTime,
        uResolution: frame.uResolution,
        uMode: { value: opts.mode ?? CosmicMode.CLOUD },
        uSpin: { value: 0 },
        uOpen: { value: 1 },
        uSize: { value: 0.1 },
        uBright: { value: 1 },
        uShift: { value: 0 },
        uTwist: { value: 5.5 },
        uStreamSpeed: { value: 0.6 },
        uHalf: { value: 0 },
        uNebula: { value: nebula ? 1 : 0 },
        uCenter: { value: new Vector3() },
        uAX: { value: new Vector3(1, 0, 0) },
        uAY: { value: new Vector3(0, 1, 0) },
        uAZ: { value: new Vector3(0, 0, 1) },
        uExtent: { value: new Vector3(1, 1, 0.2) },
        uA: { value: new Vector3() },
        uB: { value: new Vector3(0, 0, 1) },
        uHot: { value: new Color(COSMIC_PALETTE.hot) },
        uTint: { value: new Color(COSMIC_PALETTE.tint) },
        uBody: { value: new Color(COSMIC_PALETTE.body) },
        uDeep: { value: new Color(COSMIC_PALETTE.deep) },
        uShiftCol: { value: new Color(COSMIC_PALETTE.shift) }
      }
    });
    this.mesh = new Points(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.renderOrder = opts.order ?? (nebula ? 9 : 14);
  }

  /** Request a depth feather for large nebula sprites before first draw. */
  softenGround(distance) {
    if (this.kind !== 'nebula' || !(distance > 0)) return;
    const { uSceneDepth, uCameraNear, uCameraFar } = frame;
    Object.assign(this.material.uniforms, { uSceneDepth, uCameraNear, uCameraFar, uSoftDepth: { value: distance } });
    this.material.defines.SOFT_NEBULA = 1;
    this.material.needsUpdate = true;
  }

  /**
   * One call per frame. Every field is optional; unspecified ones keep their
   * last value. `basis` is `{x, y, z}` unit vectors (default world axes).
   */
  update(s) {
    const u = this.material.uniforms;
    const on = (s.opacity ?? 1) > 0.002 && (s.count ?? this.capacity) > 0;
    this.mesh.visible = on;
    if (!on) return;
    if (s.mode !== undefined) u.uMode.value = s.mode;
    if (s.center) u.uCenter.value.copy(s.center);
    if (s.basis) {
      u.uAX.value.copy(s.basis.x);
      u.uAY.value.copy(s.basis.y);
      u.uAZ.value.copy(s.basis.z);
    }
    if (s.extent) u.uExtent.value.set(s.extent[0], s.extent[1], s.extent[2] ?? 0.2);
    if (s.a) u.uA.value.copy(s.a);
    if (s.b) u.uB.value.copy(s.b);
    if (s.spin !== undefined) u.uSpin.value = s.spin;
    if (s.open !== undefined) u.uOpen.value = s.open;
    if (s.size !== undefined) u.uSize.value = s.size;
    if (s.twist !== undefined) u.uTwist.value = s.twist;
    if (s.speed !== undefined) u.uStreamSpeed.value = s.speed;
    if (s.half !== undefined) u.uHalf.value = s.half ? 1 : 0;
    u.uBright.value = s.opacity ?? 1;
    u.uShift.value = s.shift ?? 0;
    if (s.count !== undefined) this.geometry.setDrawRange(0, Math.min(this.capacity, Math.max(0, Math.round(s.count))));
    if (s.colors) {
      const c = s.colors;
      if (c.hot) u.uHot.value.set(c.hot);
      if (c.tint) u.uTint.value.set(c.tint);
      if (c.body) u.uBody.value.set(c.body);
      if (c.deep) u.uDeep.value.set(c.deep);
      if (c.shift) u.uShiftCol.value.set(c.shift);
    }
  }

  hide() {
    this.mesh.visible = false;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Fill a `{x, y, z}` basis from an up axis and a forward hint (Gram-Schmidt, allocation free). */
export function basisFromUp(out, up, forward) {
  out.y.copy(up).normalize();
  out.z.copy(forward).addScaledVector(out.y, -forward.dot(out.y));
  if (out.z.lengthSq() < 1e-6) out.z.set(0, 0, 1).addScaledVector(out.y, -out.y.z);
  out.z.normalize();
  out.x.crossVectors(out.y, out.z).normalize();
  return out;
}

export function makeBasis() {
  return { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
}

/** The shared cosmic settings block cosmic casts append to their config (plain keys, all live sliders). */
export const COSMIC_SETTINGS = {
  cosmicStars: 420, // stars in the field
  cosmicSize: 0.11, // star size (m)
  cosmicSpread: 1, // field radius multiplier
  cosmicSpin: 0.6, // field rotation (rad/s)
  cosmicBright: 1, // star brightness
  cosmicDust: 0.7, // nebula dust opacity (0 hides)
  cosmicShift: 0, // pull every star toward the shift colour (0 blue-white, 1 red)
  cosmicColorHot: '#fffaf0', // star core
  cosmicColorTint: '#cdd8ff', // star tint
  cosmicColorBody: '#8a6bff', // star body
  cosmicColorDeep: '#1a1250', // dust deep tone
  cosmicColorShift: '#ff5a3c', // shifted colour
  cosmicTilt: 0.35, // tilt of the star disc toward the camera (rad)
  cosmicLift: 0.12, // height of the disc above the floor (m)
  cosmicStarRadius: 0.4, // radius of the plasma star, when the cast has one (m)
  cosmicStarGlow: 1 // plasma star and flare brightness
};

/** Expose every COSMIC_SETTINGS key in a folder, so each stays a live slider. */
export function addCosmicEditor(parent, c, Editor, title = 'Cosmic · Stars & dust', omit = []) {
  const f = typeof parent.addFolder === 'function' ? parent.addFolder(title) : parent;
  const range = Editor?.range ?? ((folder, obj, key, lo, hi, step, label) => folder.add(obj, key, lo, hi, step).name?.(label ?? key));
  const R = (folder, obj, key, lo, hi, step, label) => {
    if (!omit.includes(key) && key in obj) range(folder, obj, key, lo, hi, step, label);
  };
  R(f, c, 'cosmicStars', 0, 900, 1, 'stars');
  R(f, c, 'cosmicSize', 0.01, 0.5, 0.005, 'star size (m)');
  R(f, c, 'cosmicSpread', 0.2, 3, 0.01, 'spread');
  R(f, c, 'cosmicSpin', -8, 8, 0.05, 'spin (rad/s)');
  R(f, c, 'cosmicBright', 0, 3, 0.01, 'brightness');
  R(f, c, 'cosmicDust', 0, 2, 0.01, 'dust');
  R(f, c, 'cosmicShift', 0, 1, 0.01, 'doppler shift');
  R(f, c, 'cosmicTilt', -1.5, 1.5, 0.01, 'disc tilt (rad)');
  R(f, c, 'cosmicLift', 0, 3, 0.01, 'disc height (m)');
  R(f, c, 'cosmicStarRadius', 0.05, 3, 0.01, 'plasma star radius (m)');
  R(f, c, 'cosmicStarGlow', 0, 3, 0.01, 'plasma star glow');
  for (const k of ['cosmicColorHot', 'cosmicColorTint', 'cosmicColorBody', 'cosmicColorDeep', 'cosmicColorShift']) {
    if (omit.includes(k) || !(k in c)) continue;
    f.addColor(c, k).name?.(k.replace('cosmicColor', 'colour '));
  }
  return f;
}

/** Palette of a COSMIC_SETTINGS-bearing config as plain hex strings for `CosmicStars.update({colors})`. */
export function cosmicColors(c, out = {}) {
  out.hot = c.cosmicColorHot;
  out.tint = c.cosmicColorTint;
  out.body = c.cosmicColorBody;
  out.deep = c.cosmicColorDeep;
  out.shift = c.cosmicColorShift;
  return out;
}

export { _col as __scratchColor };
