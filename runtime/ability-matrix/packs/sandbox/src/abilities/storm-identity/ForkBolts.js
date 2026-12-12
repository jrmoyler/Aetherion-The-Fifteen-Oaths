import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3
} from 'three';
import { LAYER } from '../../core/Layers.js';

/**
 * ForkBolts — a pooled, allocation-free layer of real lightning.
 *
 * Storm identity is *forked, branching, flickering* bolts, not tethers, rods or
 * glowing balls. This layer draws exactly that and nothing else: every call to
 * `bolt` lays down a jagged main channel with side branches (and the odd
 * sub-branch), every segment as a camera-facing additive ribbon with its own
 * hot white core inside a wider tinted sheath. The caller re-seeds the bolt a
 * few times a second (`seed`), which is what makes lightning *flicker* instead
 * of wobble. `blob` adds the ionised flash at a strike or attachment point.
 *
 * One InstancedBufferGeometry, one draw call, on LAYER.VFX. Per frame the CPU
 * writes `begin() → bolt()/blob()… → end()`; nothing lingers between frames, so
 * a cast that stops calling it simply stops being lit.
 *
 * Widths are in the *local* units of the group the layer sits in (the Atelier
 * art is authored in metres and scaled as a whole), and are turned into view
 * space in the vertex stage so the group's scale and rotation both apply.
 */

const VERT = /* glsl */ `
  attribute vec3 aA;
  attribute vec3 aB;
  attribute vec4 aStyle;   // x width, y intensity, z kind 0 sheath / 1 core / 2 blob, w taper along 0..1
  attribute vec3 aColor;
  varying vec2 vUv;
  varying vec3 vCol;
  varying vec2 vK;
  varying float vAlong;
  void main() {
    float sc = length(modelViewMatrix[0].xyz);
    vec3 a = (modelViewMatrix * vec4(aA, 1.0)).xyz;
    vec3 b = (modelViewMatrix * vec4(aB, 1.0)).xyz;
    float w = aStyle.x * sc;
    float x = position.x;   // 0..1 along
    float y = position.y;   // -1..1 across
    vec3 d = b - a;
    float len = length(d);
    vec3 p;
    if (aStyle.z > 1.5 || len < 1e-4) {
      // A billboard disc centred on A.
      p = a + vec3(( x * 2.0 - 1.0) * w, y * w, 0.0);
      vAlong = 0.5;
    } else {
      vec3 dir = d / len;
      vec3 mid = mix(a, b, x);
      vec3 side = cross(dir, -mid);
      float sl = length(side);
      side = sl > 1e-5 ? side / sl : vec3(0.0, 1.0, 0.0);
      float ext = w * 0.55;
      float taperW = mix(1.0, aStyle.w, x);
      p = a + dir * (x * (len + 2.0 * ext) - ext) + side * y * w * taperW;
      vAlong = x;
    }
    vUv = vec2(x, y);
    vCol = aColor;
    vK = aStyle.yz;
    gl_Position = projectionMatrix * vec4(p, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uCore;
  uniform float uGain;
  varying vec2 vUv;
  varying vec3 vCol;
  varying vec2 vK;
  varying float vAlong;
  void main() {
    float kind = vK.y;
    float I = vK.x * uGain;
    vec3 col;
    float a;
    if (kind > 1.5) {
      vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
      float d = length(q);
      float f = max(1.0 - d, 0.0);
      a = f * f * f;
      col = mix(vCol, uCore, f * f) * a * I;
    } else if (kind > 0.5) {
      float r = abs(vUv.y);
      a = pow(max(1.0 - r * r, 0.0), 2.0);
      col = mix(vCol, uCore, 0.82) * a * I * 1.5;
    } else {
      float r = abs(vUv.y);
      a = pow(max(1.0 - r, 0.0), 2.2);
      col = vCol * a * I;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const TAU = Math.PI * 2;
// A cheap deterministic hash in [0, 1). Same input, same bolt — a re-seed is
// the only thing that changes the shape.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class ForkBolts {
  /**
   * @param {import('three').Object3D} group  parent to add the single mesh to
   * @param {{ capacity?: number, coreColor?: number|string, gain?: number, renderOrder?: number }} [o]
   *   `capacity` counts ribbon instances (a segment costs two: sheath + core).
   */
  constructor(group, { capacity = 1400, coreColor = 0xeaf6ff, gain = 1, renderOrder = 19, name = 'ForkBolts' } = {}) {
    this.capacity = capacity;
    this.count = 0;

    const base = new InstancedBufferGeometry();
    base.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    base.setIndex([0, 1, 2, 0, 2, 3]);
    this.aA = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(35048);
    this.aB = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(35048);
    this.aStyle = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(35048);
    this.aColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(35048);
    base.setAttribute('aA', this.aA);
    base.setAttribute('aB', this.aB);
    base.setAttribute('aStyle', this.aStyle);
    base.setAttribute('aColor', this.aColor);
    base.boundingSphere = new Sphere(new Vector3(), 1e4);
    base.instanceCount = 0;
    this.geometry = base;

    this.material = new ShaderMaterial({
      uniforms: { uCore: { value: new Color(coreColor) }, uGain: { value: gain } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending,
      side: DoubleSide,
      toneMapped: false
    });
    this.mesh = new Mesh(base, this.material);
    this.mesh.name = name;
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    group.add(this.mesh);

    // Scratch, reused by every bolt.
    this._px = new Float32Array(64);
    this._py = new Float32Array(64);
    this._pz = new Float32Array(64);
  }

  begin() {
    this.count = 0;
  }

  end() {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    this.aA.needsUpdate = true;
    this.aB.needsUpdate = true;
    this.aStyle.needsUpdate = true;
    this.aColor.needsUpdate = true;
  }

  /** One ribbon instance. */
  _put(ax, ay, az, bx, by, bz, width, intensity, kind, taper, r, g, b) {
    const i = this.count;
    if (i >= this.capacity) return false;
    const a3 = i * 3;
    const a4 = i * 4;
    this.aA.array[a3] = ax; this.aA.array[a3 + 1] = ay; this.aA.array[a3 + 2] = az;
    this.aB.array[a3] = bx; this.aB.array[a3 + 1] = by; this.aB.array[a3 + 2] = bz;
    this.aStyle.array[a4] = width; this.aStyle.array[a4 + 1] = intensity;
    this.aStyle.array[a4 + 2] = kind; this.aStyle.array[a4 + 3] = taper;
    this.aColor.array[a3] = r; this.aColor.array[a3 + 1] = g; this.aColor.array[a3 + 2] = b;
    this.count = i + 1;
    return true;
  }

  /** One lit segment: a wide tinted sheath and a thin white-hot core. */
  segment(ax, ay, az, bx, by, bz, width, intensity, r, g, b, taper = 1) {
    this._put(ax, ay, az, bx, by, bz, width * 3.4, intensity * 0.55, 0, taper, r, g, b);
    this._put(ax, ay, az, bx, by, bz, width, intensity, 1, taper, r, g, b);
  }

  /** An ionised flash: a soft additive disc of radius `radius` (local units). */
  blob(x, y, z, radius, intensity, r, g, b) {
    this._put(x, y, z, x, y, z, radius, intensity, 2, 1, r, g, b);
  }

  /**
   * A jagged forked bolt from A to B.
   * @param {object} o
   *  seed       integer that changes the shape — re-roll it ~14 times a second
   *  width      core half-width in local units (sheath is 3.4x)
   *  jag        sideways kink, fraction of the bolt length (default 0.16)
   *  segs       main-channel segments (default 9, max 15)
   *  forks      side branches off the main channel (default 3, max 5)
   *  forkLen    branch length, fraction of the bolt length (default 0.34)
   *  intensity  brightness (default 1.6)
   *  color      [r,g,b] of the sheath (default storm violet-blue)
   *  taper      width multiplier at the far end (default 0.55)
   *  flash      0..1 extra: brightens the hot end (strike)
   */
  bolt(ax, ay, az, bx, by, bz, o = {}) {
    const seed = (o.seed ?? 0) * 12.9898;
    const width = o.width ?? 0.05;
    const jag = o.jag ?? 0.16;
    const segs = Math.max(3, Math.min(15, o.segs ?? 9));
    const nForks = Math.max(0, Math.min(5, o.forks ?? 3));
    const forkLen = o.forkLen ?? 0.34;
    const I = (o.intensity ?? 1.6) * (0.78 + 0.45 * hash(seed + 91.7));
    const col = o.color ?? STORM_VIOLET;
    const taper = o.taper ?? 0.55;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-3) return;
    const ix = dx / len, iy = dy / len, iz = dz / len;
    // Two unit vectors perpendicular to the bolt.
    let ux, uy, uz;
    if (Math.abs(iy) < 0.9) { ux = iz; uy = 0; uz = -ix; } else { ux = 0; uy = -iz; uz = iy; }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = iy * uz - iz * uy, vy = iz * ux - ix * uz, vz = ix * uy - iy * ux;

    const px = this._px, py = this._py, pz = this._pz;
    // Main channel: a random walk that is pinned at both ends and kinks hardest
    // in the middle, with the occasional big dog-leg.
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const env = Math.sin(Math.PI * u);
      const bend = (hash(seed + i * 3.7) < 0.2 ? 2.1 : 1) * jag * len * env;
      const s1 = (hash(seed + i * 1.31 + 5.0) * 2 - 1) * bend;
      const s2 = (hash(seed + i * 2.17 + 9.0) * 2 - 1) * bend;
      px[i] = ax + dx * u + ux * s1 + vx * s2;
      py[i] = ay + dy * u + uy * s1 + vy * s2;
      pz[i] = az + dz * u + uz * s1 + vz * s2;
    }
    this._decorate(segs, seed, width, nForks, forkLen, len, I, col, taper, o.flash ?? 0, ix, iy, iz, ux, uy, uz, vx, vy, vz);
  }

  /**
   * The same lightning, but laid along a path the caller already has (an arm, a
   * tether, a curved rail): `pts` is a flat [x,y,z,…] array of `n` points. The
   * path is kinked a little and then branched like any other bolt, so a curved
   * conductor reads as lightning running along it.
   */
  path(pts, n, o = {}) {
    n = Math.max(3, Math.min(15, n | 0));
    const seed = (o.seed ?? 0) * 12.9898;
    const width = o.width ?? 0.05;
    const jag = o.jag ?? 0.08;
    const I = (o.intensity ?? 1.6) * (0.78 + 0.45 * hash(seed + 91.7));
    const col = o.color ?? STORM_VIOLET;
    const px = this._px, py = this._py, pz = this._pz;
    const ax = pts[0], ay = pts[1], az = pts[2];
    const dx = pts[(n - 1) * 3] - ax, dy = pts[(n - 1) * 3 + 1] - ay, dz = pts[(n - 1) * 3 + 2] - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-3) return;
    const ix = dx / len, iy = dy / len, iz = dz / len;
    let ux, uy, uz;
    if (Math.abs(iy) < 0.9) { ux = iz; uy = 0; uz = -ix; } else { ux = 0; uy = -iz; uz = iy; }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = iy * uz - iz * uy, vy = iz * ux - ix * uz, vz = ix * uy - iy * ux;
    for (let i = 0; i < n; i++) {
      const env = i === 0 || i === n - 1 ? 0 : 1;
      const bend = jag * len * env * (hash(seed + i * 3.7) < 0.18 ? 2 : 1);
      const s1 = (hash(seed + i * 1.31 + 5.0) * 2 - 1) * bend;
      const s2 = (hash(seed + i * 2.17 + 9.0) * 2 - 1) * bend;
      px[i] = pts[i * 3] + ux * s1 + vx * s2;
      py[i] = pts[i * 3 + 1] + uy * s1 + vy * s2;
      pz[i] = pts[i * 3 + 2] + uz * s1 + vz * s2;
    }
    this._decorate(n - 1, seed, width, Math.max(0, Math.min(5, o.forks ?? 3)), o.forkLen ?? 0.3, len, I, col, o.taper ?? 0.7, o.flash ?? 0, ix, iy, iz, ux, uy, uz, vx, vy, vz);
  }

  /** Draw the channel held in the scratch arrays, then hang the branches off it. */
  _decorate(segs, seed, width, nForks, forkLen, len, I, col, taper, flash, ix, iy, iz, ux, uy, uz, vx, vy, vz) {
    const px = this._px, py = this._py, pz = this._pz;
    for (let i = 0; i < segs; i++) {
      const u = (i + 0.5) / segs;
      const w = width * (1 - (1 - taper) * u);
      this.segment(px[i], py[i], pz[i], px[i + 1], py[i + 1], pz[i + 1], w, I * (1 + flash * u * u), col[0], col[1], col[2], 1);
    }
    // Branches leave the channel mid-way, lean away from it and forward, kink
    // once or twice and die thin. The longest may split once more.
    for (let f = 0; f < nForks; f++) {
      const at = 1 + Math.floor(hash(seed + f * 7.77 + 3.0) * (segs - 2));
      const side = hash(seed + f * 4.41 + 8.0) * TAU;
      const sx = Math.cos(side), sy = Math.sin(side);
      const reach = forkLen * len * (0.45 + 0.55 * hash(seed + f * 2.9 + 1.0));
      // Direction: mostly forward, pushed out sideways.
      const lean = 0.85;
      let fx = ix * 0.55 + (ux * sx + vx * sy) * lean;
      let fy = iy * 0.55 + (uy * sx + vy * sy) * lean - 0.12;
      let fz = iz * 0.55 + (uz * sx + vz * sy) * lean;
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;
      let cx = px[at], cy = py[at], cz = pz[at];
      const steps = 4;
      let prevW = width * 0.62;
      for (let k = 1; k <= steps; k++) {
        const kk = k / steps;
        const kink = (1 - kk * 0.4) * reach * 0.28;
        const nx = cx + (fx + (hash(seed + f * 5.5 + k * 1.7) * 2 - 1) * 0.7) * reach / steps + ux * (hash(seed + f + k * 9.1) * 2 - 1) * kink * 0.3;
        const ny = cy + (fy + (hash(seed + f * 6.1 + k * 2.3) * 2 - 1) * 0.7) * reach / steps;
        const nz = cz + (fz + (hash(seed + f * 7.7 + k * 3.1) * 2 - 1) * 0.7) * reach / steps + vz * (hash(seed + f + k * 4.9) * 2 - 1) * kink * 0.3;
        const w = prevW * (1 - 0.18 * kk);
        this.segment(cx, cy, cz, nx, ny, nz, w, I * (0.85 - 0.4 * kk), col[0], col[1], col[2], 0.7);
        // One sub-branch off the first branch.
        if (f === 0 && k === 2) {
          const sbx = nx + (-fx * 0.2 + ux * 0.9) * reach * 0.35;
          const sby = ny + (-fy * 0.2 + uy * 0.9) * reach * 0.35 - 0.05 * reach;
          const sbz = nz + (-fz * 0.2 + uz * 0.9) * reach * 0.35;
          this.segment(nx, ny, nz, sbx, sby, sbz, w * 0.55, I * 0.45, col[0], col[1], col[2], 0.6);
        }
        cx = nx; cy = ny; cz = nz; prevW = w;
      }
    }
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Sheath colours. Core is always near-white (`coreColor`). */
export const STORM_VIOLET = [0.42, 0.34, 1.0];
export const STORM_CYAN = [0.2, 0.62, 1.0];
export const STORM_GOLD = [1.0, 0.62, 0.22];
export const STORM_WHITE = [0.7, 0.8, 1.0];

/** Seed that re-rolls `rate` times a second and differs per bolt `id`. */
export function reseed(time, id = 0, rate = 14) {
  return Math.floor(time * rate) * 17 + id * 131;
}
