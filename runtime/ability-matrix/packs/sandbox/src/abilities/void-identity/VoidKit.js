import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  NormalBlending,
  Object3D,
  Shape,
  ShaderMaterial,
  Vector3
} from 'three';
import { frame } from '../../core/FrameUniforms.js';
import { LAYER } from '../../core/Layers.js';

/**
 * VOID IDENTITY KIT
 *
 * The void element is the absence of things, so its visual language is the
 * inverse of every other element: matter that is *unlit and black*, outlined by
 * a thin hot lip where the world ends, and edges that are *eaten away* by noise
 * instead of glowing. Nothing here is tinted a colour and called void — the
 * hero forms are solid black hollows (tears, holes, singularities, blades of
 * absence) that read as subtractions from the scene, with a violet-white rim
 * light so they stay legible against the dark arena at 8 m.
 *
 *   matter   solid opaque near-black, fresnel rim light, noise-eaten edge with a
 *            white-hot lip (`uErode` 1 -> 0 grows it, 0 -> 1 unmakes it)
 *   ring     additive accretion / photon ring with a doppler-bright side
 *   tear     jagged spindle slit, vertical
 *   bite     jagged floor hole
 *   slit     long jagged floor strip (a line cast's wound)
 *   spike    faceted needle
 *   blade    extruded lens / crescent / petal
 *   motes    instanced slivers spiralling into (or lifting out of) the hollow
 *
 * Everything is cast-local to the void element: shared helpers are untouched.
 */

export const VOID_PALETTE = {
  hot: new Color(1.7, 1.55, 2.1),
  lip: new Color(0.85, 0.42, 1.7),
  rim: new Color(0.34, 0.13, 0.95),
  mid: new Color(0.52, 0.22, 1.15),
  deep: new Color(0.1, 0.02, 0.36)
};

const NOISE = /* glsl */ `
  float vh(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(vh(i), vh(i + vec3(1,0,0)), f.x), mix(vh(i + vec3(0,1,0)), vh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(vh(i + vec3(0,0,1)), vh(i + vec3(1,0,1)), f.x), mix(vh(i + vec3(0,1,1)), vh(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float vfbm(vec3 p){ return vn(p) * 0.55 + vn(p * 2.07) * 0.3 + vn(p * 4.3) * 0.15; }
`;

const MATTER_VERT = /* glsl */ `
  attribute float aEdge;
  varying vec3 vW;
  varying vec3 vN;
  varying float vEdge;
  void main(){
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 w = m * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(m) * normal);
    vEdge = aEdge;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const MATTER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uErode;
  uniform float uMinErode;
  uniform float uSeed;
  uniform float uNoiseScale;
  uniform float uRimGain;
  uniform float uLipGain;
  uniform float uOpacity;
  uniform vec3 uRim;
  uniform vec3 uLip;
  uniform vec3 uHot;
  uniform vec3 uLightDir;
  uniform float uSolid;
  varying vec3 vW;
  varying vec3 vN;
  varying float vEdge;
  ${NOISE}
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float n = vfbm(vW * uNoiseScale + vec3(uSeed * 7.1, uTime * 0.1, uSeed * 3.3));
    float er = max(uErode, uMinErode);
    float t = er * 1.14 - 0.07;
    if (n < t) discard;
    float band = 1.0 - smoothstep(t, t + 0.085, n);
    band *= step(0.001, er);
    float rim = pow(1.0 - ndv, 4.0);
    float sun = max(dot(N, uLightDir), 0.0);
    // dark body with faint lit facets so the form reads as solid, not a hole in the screen
    vec3 col = vec3(0.006, 0.0, 0.018) + vec3(0.05, 0.022, 0.11) * sun * 0.6 * uSolid;
    col += uRim * rim * uRimGain;
    float edgeLip = smoothstep(0.84, 1.0, vEdge);
    col += uLip * (band * 2.4 + edgeLip * 1.3) * uLipGain;
    col += uHot * (pow(band, 3.0) * 1.1 + pow(edgeLip, 4.0) * 0.5);
    gl_FragColor = vec4(col, uOpacity);
  }
`;

export function createVoidMatterMaterial(options = {}) {
  const material = new ShaderMaterial({
    uniforms: {
      uTime: frame.uTime,
      uLightDir: frame.uLightDir,
      uErode: { value: 0 },
      uMinErode: { value: options.minErode ?? (options.offset ? 0.03 : 0.1) },
      uSeed: { value: options.seed ?? 0 },
      uNoiseScale: { value: options.noiseScale ?? 2.4 },
      uRimGain: { value: options.rimGain ?? (options.offset ? 0 : 0.16) },
      uLipGain: { value: options.lipGain ?? 1.0 },
      uOpacity: { value: 1 },
      uSolid: { value: options.solid ?? (options.offset ? 0 : 0.3) },
      uRim: { value: VOID_PALETTE.rim.clone() },
      uLip: { value: VOID_PALETTE.lip.clone() },
      uHot: { value: VOID_PALETTE.hot.clone() }
    },
    vertexShader: MATTER_VERT,
    fragmentShader: MATTER_FRAG,
    transparent: true,
    depthWrite: true,
    side: DoubleSide,
    blending: NormalBlending
  });
  if (options.offset) {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
  }
  return material;
}

const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uSwirl;
  uniform float uSeed;
  uniform float uThin;
  uniform float uGain;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uDeep;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    float a = vUv.x;
    float v = vUv.y;
    float wide = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.5, 1.0, v));
    float thin = exp(-pow((v - 0.35) * 5.5, 2.0));
    float prof = mix(wide, thin, uThin);
    float streak = vfbm(vec3(a * 20.0 + v * 6.0 - uTime * uSwirl, v * 8.0, uSeed));
    float dop = 0.5 + 0.5 * cos(a * 6.2832 - 0.9);
    vec3 col = mix(uHot, uMid, smoothstep(0.0, 0.45, v));
    col = mix(col, uDeep, smoothstep(0.4, 1.0, v));
    float inten = prof * (0.25 + 1.25 * streak) * (0.3 + 0.9 * dop);
    gl_FragColor = vec4(col * uGain, clamp(inten, 0.0, 1.0) * uAlpha);
  }
`;

export function createVoidRingMaterial(options = {}) {
  return new ShaderMaterial({
    uniforms: {
      uTime: frame.uTime,
      uAlpha: { value: 1 },
      uSwirl: { value: options.swirl ?? 0.9 },
      uSeed: { value: options.seed ?? 0 },
      uThin: { value: options.thin ?? 0 },
      uGain: { value: options.gain ?? 1.5 },
      uHot: { value: VOID_PALETTE.hot.clone() },
      uMid: { value: VOID_PALETTE.mid.clone() },
      uDeep: { value: VOID_PALETTE.deep.clone() }
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending
  });
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

function rnd(seed, i) {
  const x = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function build(pos, edge, index, normal) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const nrm = [];
  for (let i = 0; i < pos.length / 3; i++) nrm.push(normal[0], normal[1], normal[2]);
  g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  g.setAttribute('aEdge', new Float32BufferAttribute(edge, 1));
  g.setIndex(index);
  return g;
}

/** Jagged floor hole, unit-ish: centre black, outline torn. Lies in XZ, normal +Y. */
export function createBiteGeometry(radius = 1, seed = 1, jag = 0.3, segs = 48) {
  const pos = [0, 0, 0];
  const edge = [0];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const r = radius * (0.84 - jag * 0.2 * rnd(seed, i + 90));
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    edge.push(0);
  }
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const spike = i % 3 === 0 ? 1 + jag * (0.6 + rnd(seed, i)) : 1 - jag * 0.45 * rnd(seed, i + 40);
    const r = radius * spike;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    edge.push(1);
  }
  const index = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    index.push(0, 1 + j, 1 + i);
    index.push(1 + i, 1 + j, 1 + segs + i);
    index.push(1 + j, 1 + segs + j, 1 + segs + i);
  }
  return build(pos, edge, index, [0, 1, 0]);
}

/** Vertical jagged slit in XY, pivot at the base, normal +Z. */
export function createTearGeometry(width = 1, height = 3, seed = 1, rows = 16) {
  const pos = [];
  const edge = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = t * height;
    const half = width * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.62) * (0.7 + 0.6 * rnd(seed, i)) * (i % 2 ? 1.0 : 0.72);
    const drift = (rnd(seed, i + 77) - 0.5) * width * 0.35 * Math.sin(Math.PI * t);
    pos.push(-half + drift, y, 0, drift, y, 0, half + drift, y, 0);
    edge.push(1, 0, 1);
  }
  const index = [];
  for (let i = 0; i < rows; i++) {
    const a = i * 3;
    const b = a + 3;
    index.push(a, a + 1, b, a + 1, b + 1, b);
    index.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }
  return build(pos, edge, index, [0, 0, 1]);
}

/** Long jagged strip on the floor along +Z, 0..1 long, `width` wide. */
export function createSlitGeometry(width = 1, seed = 1, rows = 44) {
  const pos = [];
  const edge = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const half = width * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.06)), 0.4) * (0.55 + 0.9 * rnd(seed, i)) * (i % 2 ? 1 : 0.7);
    pos.push(-half, 0, t, 0, 0, t, half, 0, t);
    edge.push(1, 0, 1);
  }
  const index = [];
  for (let i = 0; i < rows; i++) {
    const a = i * 3;
    const b = a + 3;
    index.push(a, b, a + 1, a + 1, b, b + 1);
    index.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  return build(pos, edge, index, [0, 1, 0]);
}

/** Faceted needle, base at y = 0, tip at y = h. Flat-shaded. */
export function createSpikeGeometry(height = 1, radius = 0.1, sides = 5, seed = 1) {
  const stations = [
    [0, radius * 0.9],
    [height * 0.18, radius * 1.25],
    [height * 0.5, radius * 0.7],
    [height * 0.82, radius * 0.3],
    [height, 0.0]
  ];
  const ring = (k) => {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + k * 0.35;
      const j = 0.82 + 0.36 * rnd(seed, i + k * 9);
      pts.push([Math.cos(a) * stations[k][1] * j, stations[k][0], Math.sin(a) * stations[k][1] * j]);
    }
    return pts;
  };
  const pos = [];
  const edge = [];
  const push = (p, e) => { pos.push(p[0], p[1], p[2]); edge.push(e); };
  for (let k = 0; k < stations.length - 1; k++) {
    const A = ring(k);
    const B = ring(k + 1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const eb = k + 1 === stations.length - 1 ? 1 : 0;
      push(A[i], 0); push(B[j], eb); push(A[j], 0);
      push(A[i], 0); push(B[i], eb); push(B[j], eb);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new Float32BufferAttribute(edge, 1));
  g.computeVertexNormals();
  return g;
}

/** Extruded outlines: the thin side walls carry the lit lip, the broad faces stay black. */
function withEdge(g) {
  const n = g.attributes.position.count;
  const edge = new Float32Array(n);
  const nrm = g.attributes.normal;
  for (let i = 0; i < n; i++) edge[i] = Math.abs(nrm.getZ(i)) < 0.5 ? 1 : 0;
  g.setAttribute('aEdge', new Float32BufferAttribute(edge, 1));
  return g;
}

/** Lens / petal blade in the XY plane, base at the origin, length +X, extruded in Z. */
export function createBladeGeometry(length = 1, width = 0.3, thick = 0.03, belly = 0.5, tipHook = 0) {
  const s = new Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(length * 0.45, width * (1 + belly), length, tipHook);
  s.quadraticCurveTo(length * 0.5, -width * (0.2 + belly * 0.2), 0, 0);
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -thick / 2);
  return withEdge(g);
}

/** Crescent bowl opening upward in the XY plane, centred on the origin. */
export function createCrescentGeometry(radius = 1, arc = 1.15, inner = 0.74, thick = 0.3) {
  const n = 22;
  const d = (inner * radius - radius) * Math.cos(arc);
  const s = new Shape();
  for (let k = 0; k <= n; k++) {
    const a = -arc + (2 * arc * k) / n;
    const x = Math.sin(a) * radius;
    const y = -Math.cos(a) * radius;
    if (k === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  for (let k = n; k >= 0; k--) {
    const a = -arc + (2 * arc * k) / n;
    s.lineTo(Math.sin(a) * radius * inner, -Math.cos(a) * radius * inner - d);
  }
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -thick / 2);
  return withEdge(g);
}


/** Flat plate (a writ), XY, extruded thin in Z. */
export function createPlateGeometry(w = 1, h = 1.4, thick = 0.03) {
  const s = new Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2 * 0.92, h / 2);
  s.lineTo(-w / 2 * 0.95, h / 2 * 0.96);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  return withEdge(g);
}

/** Open raised throat: toothed lit rim at `top`, floor foot at `bottom`; unit radius, `height` tall. */
export function createThroatGeometry(top = 0.92, bottom = 0.7, height = 0.8, seed = 1, segs = 54) {
  const pos = [];
  const edge = [];
  const index = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const tooth = i % 2 ? 1 : 1 - 0.14 * rnd(seed, i);
    const hh = height * (i % 3 === 0 ? 1.0 + 0.3 * rnd(seed, i + 5) : 0.85 + 0.1 * rnd(seed, i + 9));
    pos.push(Math.cos(a) * bottom, 0, Math.sin(a) * bottom, Math.cos(a) * top * tooth, hh, Math.sin(a) * top * tooth);
    edge.push(0, 1);
  }
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const a = i * 2;
    const b = j * 2;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new Float32BufferAttribute(edge, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Flat annulus in XY facing +Z. uv.x = angle, uv.y = radial 0..1. */
export function createAnnulusGeometry(inner = 1, outer = 2, segs = 72) {
  const pos = [];
  const uv = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(c * inner, s * inner, 0, c * outer, s * outer, 0);
    uv.push(i / segs, 0, i / segs, 1);
  }
  const index = [];
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

const _dummy = new Object3D();

/** Add a mesh, VFX layer, hidden, never culled. */
export function addMesh(parent, geometry, material, order = 20) {
  const mesh = new Mesh(geometry, material);
  mesh.layers.set(LAYER.VFX);
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

/**
 * A singularity: a black sphere, a lensed photon ring that always faces the
 * camera, a tilted accretion disc and a thin horizontal lens streak. Unit
 * radius; scale the group.
 */
export class Singularity {
  constructor(parent, seed = 0, options = {}) {
    this.group = new Group();
    this.group.visible = false;
    parent.add(this.group);
    this.sphereMat = createVoidMatterMaterial({ seed, rimGain: 1.6, noiseScale: 1.6 });
    this.sphere = addMesh(this.group, new IcosahedronGeometry(1, 3), this.sphereMat, 24);
    this.sphere.visible = true;
    this.photonMat = createVoidRingMaterial({ thin: 1, swirl: 1.6, gain: 2.2, seed });
    this.photon = addMesh(this.group, createAnnulusGeometry(1.0, 1.55, 64), this.photonMat, 25);
    this.photon.visible = true;
    this.discMat = createVoidRingMaterial({ thin: 0, swirl: 0.8, gain: 1.4, seed: seed + 3 });
    this.disc = addMesh(this.group, createAnnulusGeometry(1.3, options.disc ?? 3.4, 72), this.discMat, 23);
    this.disc.visible = !options.noDisc;
    this.disc.rotation.x = -Math.PI / 2 + 0.28;
    this.streakMat = createVoidRingMaterial({ thin: 1, swirl: 0.2, gain: 1.2, seed });
    this.streak = addMesh(this.group, createAnnulusGeometry(0.4, 2.4, 4), this.streakMat, 22);
    this.streak.visible = false;
  }

  /** Place at `at`, radius `r`, visibility 0..1 (alpha), erode 0..1 (eaten), camera for the photon ring. */
  update(at, r, alpha, erode, camera, age) {
    const g = this.group;
    g.visible = r > 0.02 && alpha > 0.01;
    if (!g.visible) return;
    g.position.copy(at);
    g.scale.setScalar(r);
    this.sphereMat.uniforms.uErode.value = erode;
    this.sphereMat.uniforms.uOpacity.value = 1;
    this.photonMat.uniforms.uAlpha.value = alpha * (1 - erode * 0.7);
    this.discMat.uniforms.uAlpha.value = alpha * (1 - erode);
    this.disc.rotation.z = age * 0.6;
    if (camera) this.photon.quaternion.copy(camera.quaternion);
  }

  hide() {
    this.group.visible = false;
  }
}

/** Instanced slivers that spiral into (mode 'in') or lift out of (mode 'up') a point. */
export class Motes {
  constructor(parent, count = 36, seed = 0) {
    this.count = count;
    this.seed = seed;
    const geometry = createSpikeGeometry(0.5, 0.05, 4, seed + 1);
    this.material = createVoidMatterMaterial({ seed: seed + 2, rimGain: 1.8, lipGain: 1.4, noiseScale: 5 });
    this.material.uniforms.uErode.value = 0.12;
    this.mesh = new InstancedMesh(geometry, this.material, count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.renderOrder = 21;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  update(at, radius, height, amount, age, mode = 'in', size = 1) {
    const mesh = this.mesh;
    mesh.visible = amount > 0.02;
    if (!mesh.visible) return;
    const live = Math.max(1, Math.round(this.count * Math.min(1, amount)));
    mesh.count = live;
    for (let i = 0; i < live; i++) {
      const r1 = rnd(this.seed, i);
      const r2 = rnd(this.seed, i + 31);
      const r3 = rnd(this.seed, i + 67);
      const p = (age * (0.28 + r2 * 0.34) + r1) % 1;
      const a0 = r1 * Math.PI * 2;
      let x;
      let y;
      let z;
      let s;
      if (mode === 'in') {
        const rr = radius * (0.25 + 0.85 * r3) * Math.pow(1 - p, 1.15);
        const a = a0 + p * 3.4;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        y = height * (0.1 + 0.7 * r2) * (0.4 + 0.6 * p) * 0.5 + 0.1;
        s = (1 - p) * (0.55 + r3) * size;
      } else {
        const rr = radius * (0.2 + 0.8 * r3);
        const a = a0 + p * 1.2;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        y = p * height;
        s = Math.sin(Math.PI * p) * (0.5 + r3) * size;
      }
      _dummy.position.set(at.x + x, at.y + y, at.z + z);
      _dummy.rotation.set(r1 * 6 + age * 1.3, r2 * 6, r3 * 6 + age);
      _dummy.scale.setScalar(Math.max(0.001, s));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  hide() {
    this.mesh.visible = false;
  }
}

export function disposeTree(root) {
  root.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) {
      if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
      else node.material.dispose();
    }
  });
}

export { Vector3 };
