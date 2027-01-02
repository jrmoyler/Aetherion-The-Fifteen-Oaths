// Ribbon trails for melee swings and projectiles.
//
// Sampling is decoupled from frame rate: the buffer keeps timestamped (base, tip) samples and the
// ribbon is rebuilt every frame as a centripetal Catmull-Rom spline through them, with subdivisions
// chosen from the distance between samples. At 15 fps a swing has four samples 60° apart; the spline
// still draws a round arc instead of a fan of straight blades. Procedural swings can also push
// analytic sub-frame samples (see fx-weapon.js), so the arc is exact at any frame rate.
//
// Width is motion aware: where the tip moved slowly the ribbon narrows toward the tip edge, so a
// wind-up or a held blade leaves a thread and only the fast part of a swing reads as a broad sheet.
import { NormalBlending, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3 } from 'three';

export class TrailBuffer {
  constructor(capacity = 32) {
    this.cap = Math.max(4, capacity | 0);
    this.t = new Float64Array(this.cap);
    this.a = new Float32Array(this.cap * 3); // base (hilt side) — or centre for billboard trails
    this.b = new Float32Array(this.cap * 3); // tip
    this.start = 0; this.count = 0;
  }
  clear() { this.start = 0; this.count = 0; }
  idx(k) { return (this.start + k) % this.cap; }
  last() { return this.count ? this.idx(this.count - 1) : -1; }
  /** Append a sample. A sample closer than `minDist` to the previous one replaces it (no zero-length spans). */
  push(t, ax, ay, az, bx, by, bz, minDist = 0.004) {
    let i = this.last();
    if (i >= 0) {
      const j = i * 3, d = Math.hypot(bx - this.b[j], by - this.b[j + 1], bz - this.b[j + 2]);
      if (t < this.t[i]) return; // out of order
      if (d < minDist && this.count > 1) { this.write(i, t, ax, ay, az, bx, by, bz); return; }
    }
    if (this.count < this.cap) { i = this.idx(this.count); this.count++; }
    else { i = this.start; this.start = (this.start + 1) % this.cap; }
    this.write(i, t, ax, ay, az, bx, by, bz);
  }
  write(i, t, ax, ay, az, bx, by, bz) {
    const j = i * 3; this.t[i] = t;
    this.a[j] = ax; this.a[j + 1] = ay; this.a[j + 2] = az;
    this.b[j] = bx; this.b[j + 1] = by; this.b[j + 2] = bz;
  }
  /** Drop samples older than `life` seconds, always keeping the newest two. */
  prune(now, life) { while (this.count > 2 && now - this.t[this.start] > life) { this.start = (this.start + 1) % this.cap; this.count--; } }
}

// Centripetal Catmull-Rom (alpha 0.5, Barry–Goldman form) for one coordinate set. `pts` are four
// [x,y,z] points; u in [0,1] runs from p1 to p2. Never overshoots into loops on uneven spacing.
function knot(t, p, q) { return t + Math.max(1e-4, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]))); }
export function centripetal(p0, p1, p2, p3, u, out) {
  const t0 = 0, t1 = knot(t0, p0, p1), t2 = knot(t1, p1, p2), t3 = knot(t2, p2, p3);
  const t = t1 + (t2 - t1) * u;
  for (let k = 0; k < 3; k++) {
    const a1 = ((t1 - t) * p0[k] + (t - t0) * p1[k]) / (t1 - t0);
    const a2 = ((t2 - t) * p1[k] + (t - t1) * p2[k]) / (t2 - t1);
    const a3 = ((t3 - t) * p2[k] + (t - t2) * p3[k]) / (t3 - t2);
    const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0);
    const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
    out[k] = ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
  }
  return out;
}

const _p = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], _q = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const _ta = [0, 0, 0], _tb = [0, 0, 0];
function load(arr, i, out) { const j = i * 3; out[0] = arr[j]; out[1] = arr[j + 1]; out[2] = arr[j + 2]; return out; }
function extrapolate(a, b, out) { out[0] = 2 * a[0] - b[0]; out[1] = 2 * a[1] - b[1]; out[2] = 2 * a[2] - b[2]; return out; }

/**
 * Rebuild a ribbon from the buffer. Writes per-point rows into `out`:
 *   out.a / out.b  Float32Array(maxPoints*3)  edge positions (base edge, tip edge)
 *   out.age        Float32Array(maxPoints)    0 newest .. 1 at `life`
 *   out.speed      Float32Array(maxPoints)    tip speed (m/s) at the point
 *   out.u          Float32Array(maxPoints)    0 oldest .. 1 newest along the ribbon
 * Options: over (how far past the true tip the sheet reaches, 1 = not at all), life (s), step (m per subdivision), maxSub, maxPoints, refSpeed (m/s for full width),
 * minWidth (0..1 of full width at rest), taper (extra narrowing with age).
 * Returns the number of points written (0 or >= 2).
 */
const CRESCENT_PEAK = Math.pow(0.65, 1.3) * Math.pow(0.35, 0.7);

export function buildRibbon(buf, now, out, o = {}) {
  const life = o.life ?? 0.25, maxSub = o.maxSub ?? 8, maxPoints = o.maxPoints ?? (out.age.length);
  const refSpeed = o.refSpeed ?? 9, minWidth = o.minWidth ?? 0.15, taper = o.taper ?? 0.35;
  const crescent = o.crescent ?? (taper > 0 ? 1 : 0), over = o.over ?? 1;
  const n = buf.count;
  if (n < 2) return 0;
  // oldest sample still inside the life window, keeping one sample before it so the tail can end mid-span
  let first = 0;
  while (first < n - 2 && now - buf.t[buf.idx(first + 1)] > life) first++;
  let step = o.step ?? 0.07;
  for (let attempt = 0; attempt < 4; attempt++) {
    const n2 = ribbonPass(buf, now, out, first, n, life, step, maxSub, maxPoints, refSpeed, minWidth, taper, crescent, over);
    if (n2 >= 0) return n2;
    step *= 2; // over budget: coarser subdivision rather than dropping the newest end of the trail
  }
  return Math.max(0, ribbonPass(buf, now, out, Math.max(first, n - Math.floor(maxPoints / 2)), n, life, step, 1, maxPoints, refSpeed, minWidth, taper, crescent, over));
}

function ribbonPass(buf, now, out, first, n, life, step, maxSub, maxPoints, refSpeed, minWidth, taper, crescent, over) {
  let written = 0, overflow = false;
  const emit = (ax, ay, az, bx, by, bz, t, speed) => {
    if (written >= maxPoints) { overflow = true; return; }
    const j = written * 3; bx = ax + (bx - ax) * over; by = ay + (by - ay) * over; bz = az + (bz - az) * over;
    // motion-aware width: pull the base edge toward the tip where the blade moved slowly
    const age = Math.min(1, Math.max(0, (now - t) / life));
    const w = Math.max(minWidth, Math.min(1, speed / refSpeed)) * (1 - taper * age);
    out.a[j] = bx + (ax - bx) * w; out.a[j + 1] = by + (ay - by) * w; out.a[j + 2] = bz + (az - bz) * w;
    out.b[j] = bx; out.b[j + 1] = by; out.b[j + 2] = bz;
    out.age[written] = age; out.speed[written] = speed;
    written++;
  };
  for (let s = first; s < n - 1; s++) {
    const i1 = buf.idx(s), i2 = buf.idx(s + 1);
    load(buf.b, i1, _p[1]); load(buf.b, i2, _p[2]); load(buf.a, i1, _q[1]); load(buf.a, i2, _q[2]);
    if (s > 0) { load(buf.b, buf.idx(s - 1), _p[0]); load(buf.a, buf.idx(s - 1), _q[0]); } else { extrapolate(_p[1], _p[2], _p[0]); extrapolate(_q[1], _q[2], _q[0]); }
    if (s + 2 < n) { load(buf.b, buf.idx(s + 2), _p[3]); load(buf.a, buf.idx(s + 2), _q[3]); } else { extrapolate(_p[2], _p[1], _p[3]); extrapolate(_q[2], _q[1], _q[3]); }
    const t1 = buf.t[i1], t2 = buf.t[i2];
    const dist = Math.hypot(_p[2][0] - _p[1][0], _p[2][1] - _p[1][1], _p[2][2] - _p[1][2]);
    const speed = dist / Math.max(1e-4, t2 - t1);
    const sub = Math.max(1, Math.min(maxSub, Math.ceil(dist / step)));
    for (let k = 0; k < sub; k++) {
      const u = k / sub;
      if (k === 0) emit(_q[1][0], _q[1][1], _q[1][2], _p[1][0], _p[1][1], _p[1][2], t1, speed);
      else {
        centripetal(_p[0], _p[1], _p[2], _p[3], u, _tb); centripetal(_q[0], _q[1], _q[2], _q[3], u, _ta);
        emit(_ta[0], _ta[1], _ta[2], _tb[0], _tb[1], _tb[2], t1 + (t2 - t1) * u, speed);
      }
    }
  }
  const il = buf.idx(n - 1);
  emit(buf.a[il * 3], buf.a[il * 3 + 1], buf.a[il * 3 + 2], buf.b[il * 3], buf.b[il * 3 + 1], buf.b[il * 3 + 2], buf.t[il], written ? out.speed[written - 1] : 0);
  if (overflow) return -1;
  // Texture coordinates follow distance along the cutting edge. Uniform
  // index spacing squeezed motifs into the last few centimetres at low speed
  // and made them jump whenever the subdivision count changed.
  let length = 0;
  out.u[0] = 0;
  for (let k = 1; k < written; k++) {
    const j = k * 3, b = out.b;
    length += Math.hypot(b[j] - b[j-3], b[j+1] - b[j-2], b[j+2] - b[j-1]);
    out.u[k] = length;
  }
  for (let k = 1; k < written - 1; k++) out.u[k] = length > 1e-6 ? out.u[k] / length : k / (written - 1);
  out.u[written - 1] = 1;
  // Anime crescent pinch profile: needle tail (u=0), full sweeping belly at u~0.65, pinched razor tip (u=1).
  if (crescent > 0 && written >= 2) {
    for (let k = 0; k < written; k++) {
      const uk = out.u[k];
      const bell = uk > 0 && uk < 1 ? (Math.pow(uk, 1.3) * Math.pow(1 - uk, 0.7)) / CRESCENT_PEAK : 0;
      const pinch = (0.08 + 0.03 * uk) + (0.92 - 0.03 * uk) * bell;
      const scale = 1 + (pinch - 1) * crescent;
      const j = k * 3, bx = out.b[j], by = out.b[j + 1], bz = out.b[j + 2];
      out.a[j] = bx + (out.a[j] - bx) * scale;
      out.a[j + 1] = by + (out.a[j + 1] - by) * scale;
      out.a[j + 2] = bz + (out.a[j + 2] - bz) * scale;
    }
  }
  return written >= 2 ? written : 0;
}

/**
 * The rows of one fitted cut (fx-weapon.js `fitCut`) about `at`. A slash is an arc of a circle, its edge `run` (0..1) of the
 * way from where the blade landed to the far end; a thrust is a tongue along the line of the blade. Both run to a point at
 * either end. Returns the points written.
 */
export function buildCut(fit, at, out, { run = 1, age = 0, points = 40 } = {}) {
  const { centre: c, x, y, reach, width } = fit, ease = 1 - (1 - run) ** 2, n = Math.max(2, Math.min(points, out.age.length)), start = Math.max(0, fit.from);
  const head = start + (fit.to - start) * ease, ox = at.x + c.x, oy = at.y + c.y, oz = at.z + c.z;
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1), j = k * 3, bell = u > 0 && u < 1 ? u ** 1.3 * (1 - u) ** .7 / CRESCENT_PEAK : 0;
    let cs, sn, inner, outer, side = 0;
    if (fit.thrust) { cs = 1; sn = 0; inner = outer = reach * (.25 + .75 * u) * (.7 + .3 * ease); side = .004 + .12 * bell; }
    else { const a = fit.from + (head - fit.from) * u; cs = Math.cos(a); sn = Math.sin(a); outer = reach; inner = reach - Math.min(width, reach * .5) * (.01 + .99 * bell); }
    const dx = x.x * cs + y.x * sn, dy = x.y * cs + y.y * sn, dz = x.z * cs + y.z * sn;
    out.a[j] = ox + dx * inner - y.x * side; out.a[j + 1] = oy + dy * inner - y.y * side; out.a[j + 2] = oz + dz * inner - y.z * side;
    out.b[j] = ox + dx * outer + y.x * side; out.b[j + 1] = oy + dy * outer + y.y * side; out.b[j + 2] = oz + dz * outer + y.z * side;
    out.age[k] = Math.min(1, age + (1 - u) * .35); out.speed[k] = 12; out.u[k] = u;
  }
  return n;
}

export function ribbonRows(maxPoints) {
  return { a: new Float32Array(maxPoints * 3), b: new Float32Array(maxPoints * 3), c: new Float32Array(maxPoints * 3), age: new Float32Array(maxPoints), speed: new Float32Array(maxPoints), u: new Float32Array(maxPoints) };
}

/**
 * For billboard trails (projectiles) the buffer holds the centre in `b`. Expands each row into a
 * camera-facing strip of half-width `width * (1 - age)^0.6`, writing edges into rows.a / rows.b.
 */
const _c = new Vector3(), _n = new Vector3(), _t = new Vector3(), _v = new Vector3();
export function billboardRows(rows, count, eye, width) {
  const C = rows.c;
  C.set(rows.b.subarray(0, count * 3));
  for (let k = 0; k < count; k++) {
    const j = k * 3;
    _c.set(C[j], C[j + 1], C[j + 2]);
    const k0 = Math.max(0, k - 1) * 3, k1 = Math.min(count - 1, k + 1) * 3;
    _t.set(C[k1] - C[k0], C[k1 + 1] - C[k0 + 1], C[k1 + 2] - C[k0 + 2]);
    _v.copy(eye).sub(_c);
    _n.crossVectors(_t, _v);
    const len = _n.length();
    if (len < 1e-6) _n.set(0, 1, 0); else _n.multiplyScalar(1 / len);
    const w = width * Math.pow(1 - rows.age[k], 0.6) * (0.35 + 0.65 * rows.u[k]);
    rows.a[j] = _c.x - _n.x * w; rows.a[j + 1] = _c.y - _n.y * w; rows.a[j + 2] = _c.z - _n.z * w;
    rows.b[j] = _c.x + _n.x * w; rows.b[j + 1] = _c.y + _n.y * w; rows.b[j + 2] = _c.z + _n.z * w;
  }
}

const RIBBON_VERTEX = /* glsl */`
  attribute float aAge;
  attribute float aSide;
  attribute float aU;
  varying float vAge;
  varying float vSide;
  varying float vU;
  varying vec3 vViewPos;
  uniform float uMode;
  void main() {
    vAge = aAge; vSide = aSide; vU = aU;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
    // The head of a swing runs on behind the very body it lands on. A weapon's cut is judged .7 m nearer the eye than it is, so it crosses that body in sight; what is well behind the hero stays behind.
    if (uMode < .5 && mv.z < -1.4) { vec4 near = projectionMatrix * vec4(mv.xy, mv.z + .7, 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }
  }`;
const RIBBON_FRAGMENT = /* glsl */`
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform vec3 uRim;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uStyle; // RIBBON_STYLE: how this element's cut is torn, faceted, forked or banded
  uniform float uMode; // 0 = weapon edge (hot at the tip edge), 1 = projectile (hot along the centre)
  varying float vAge;
  varying float vSide;
  varying float vU;
  varying vec3 vViewPos;
  float rh(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float rl(float x) { float i = floor(x); return mix(rh(i), rh(i + 1.0), fract(x)); }
  float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float k = i.x + i.y * 57.0;
    return mix(mix(rh(k), rh(k + 1.0), f.x), mix(rh(k + 57.0), rh(k + 58.0), f.x), f.y); }
  // x: how much of the sheet is there. y: push toward the core colour. z: push toward dark.
  vec3 torn(float edge) {
    int s = int(uStyle + 0.5); float u = vU, old = vAge;
    if (s == 1) { float n = rn(vec2(u * 8.0, edge * 2.6 - uTime * 6.0)); return vec3(smoothstep(-0.05, 0.1, n + edge * 0.55 - old * 1.25 - 0.18), edge * 0.35 * n, 0.0); }
    if (s == 2) { float f = fract(u * 7.0), cut = 0.25 + 0.6 * abs(f * 2.0 - 1.0); return vec3(step(cut, edge + 0.12) * 1.35, step(0.5, f) * 0.4, step(f, 0.5) * 0.22); }
    if (s == 3) { float z = 0.62 + 0.5 * (rl(u * 13.0 + floor(uTime * 20.0) * 3.0) - 0.5), d = abs(edge - z); return vec3(0.22 + 2.2 * (1.0 - smoothstep(0.05, 0.13, d)), 1.0 - smoothstep(0.02, 0.09, d), 0.0); }
    if (s == 4) { float w = 0.12 * sin(u * 17.0 - uTime * 7.0), foam = smoothstep(0.74, 0.8, edge + w); return vec3(0.75 + foam * 0.7, foam * 0.75 + 0.35 * (1. - smoothstep(0.0, 0.05, abs(edge - 0.5 - w))), 0.0); }
    if (s == 5) { float g = rn(vec2(u * 15.0, edge * 5.0)); return vec3(step(0.38 + old * 0.4, g) * 1.3, 0.0, step(g, 0.6) * 0.45); }
    if (s == 6) { float l = max(max(1.0 - abs(edge - 0.94) * 14.0, 1.0 - abs(edge - 0.68) * 17.0), 1.0 - abs(edge - 0.42) * 20.0); return vec3(max(0.12, l * 1.7), l * 0.4, 0.0); }
    if (s == 7) { float lobe = abs(sin(u * 19.0)); return vec3(step(0.42 + 0.42 * (1.0 - lobe), edge + 0.1) * 1.3, 0.0, (1.0 - lobe) * 0.45); }
    if (s == 8) { vec2 c = vec2(u * 12.0, edge * 3.4); vec2 i = floor(c), f = fract(c) - 0.5; float h = rh(i.x + i.y * 31.0), d = length(f) - 0.2 - 0.2 * h; return vec3(d < 0.0 ? 0.25 : 1.1, 1.0 - smoothstep(0.0, 0.1, abs(d)), 0.0); }
    if (s == 9) return vec3(1.1 * step(0.55, edge) + 1.6 * step(abs(edge - 0.36), 0.035), step(0.72, edge) * 0.8, 0.0);
    if (s == 10) { float star = step(0.972, rh(floor(u * 46.0) + floor(edge * 11.0) * 53.0)); return vec3(1.2, star + smoothstep(0.86, 0.96, edge) * 0.6, 0.82 * (1.0 - star) * (1.0 - smoothstep(0.74, 0.95, edge))); }
    if (s == 11) { float n = rn(vec2(u * 7.0, edge * 3.0 + uTime)); return vec3(smoothstep(0.0, 0.1, n + edge * 0.5 - old - 0.2) * 1.5, 0.0, 0.88 * smoothstep(0.03, 0.2, n + edge * 0.5 - old - 0.2) * (1.0 - smoothstep(0.86, 0.97, edge))); }
    if (s == 12) { float l = 0.0; for (int i = 0; i < 4; i++) { float fi = float(i); l = max(l, 1.0 - abs(edge - 0.94 + fi * 0.2 + 0.07 * sin(u * (9.0 + fi * 3.0) + fi * 2.0)) * (13.0 + fi * 5.0)); } return vec3(max(0.0, l) * 2.2, 0.0, 0.25); }
    if (s == 13) { float f = fract(u * 8.0), h = rh(floor(u * 8.0)); return vec3(step(0.12, f) * step(f, 0.9) * step(0.25 + 0.3 * h, edge) * 1.4, step(0.5, h) * 0.5, step(h, 0.3) * 0.4); }
    if (s == 14) { float f = fract(u * 6.0); return vec3(step(f, 0.42) * 1.5, smoothstep(0.3, 0.42, f) * 0.7, 0.0); }
    if (s == 15) { float cell = step(0.16, fract(u * 11.0)), scan = step(0.4, fract(edge * 7.0)); return vec3(cell * max(scan * 0.8, step(0.86, edge) * 1.6), step(0.86, edge) * 0.7, 0.0); }
    return vec3(1.0, 0.0, 0.0);
  }
  // A weapon's cut, a slim crescent. Across it: the element for most of its width, a thin near-white line where the steel truly
  // passed (.8: the sheet runs past the tip on purpose), and beyond that a few flakes of the contrasting colour. Noise drawn
  // out along the travel eats it from the tail with a hard bite; sheared, so every tear is a tongue that trails the blade.
  vec4 slash(float edge) {
    vec3 cut = torn(edge); float u = vU, t = 1.0 - uOpacity, z = uStyle * 7.0, f = u - edge * .22, g = u + edge * .13;
    float n = rn(vec2(f * 9.0 - t * 1.6 + z, edge * 3.2 + uStyle)) * .6 + rn(vec2(f * 24.0 - t * 3.0 + 3.0, edge * 7.0 + uStyle)) * .4;
    float o = rn(vec2(g * 13.0 - t * 1.6 + z + 9.0, edge * 3.0 + uStyle)) * .65 + rn(vec2(g * 31.0 - t * 3.0, edge * 6.0)) * .35;
    float beyond = smoothstep(.8, .83, edge), gone = .12 + 1.05 * pow(t, 1.35);
    float m = n * 1.05 + edge * .7 - .34 * (1.0 - smoothstep(.05, .8, u)) - .2 + .1 * (min(cut.x, 1.3) - 1.0);
    m = mix(m, min(m, o * 1.15 - (edge - .8) * 1.9 - .16 - .1 * smoothstep(.7, 1.0, u)), beyond); // a flake runs to a point as it leaves the steel
    float bite = max(.07, fwidth(m)), a = smoothstep(gone, gone + bite, m);
    vec3 col = mix(uMid * .5 + uRim * .22, uMid, .3 + .7 * smoothstep(.08, .42, edge + (n - .5) * .7));
    col = mix(mix(col, uMid * .4, cut.z * .45), uCore, clamp(cut.y, 0.0, 1.0) * .25); col = mix(col, uRim, beyond);
    float w = .02 + .08 * smoothstep(.02, .45, u), hot = smoothstep(.75 - w, .8 - w * .5, edge + (n - .5) * .06) * (1.0 - beyond) * smoothstep(gone, gone + .12, m);
    return vec4(mix(col, uCore * 1.1, hot), a);
  }
  void main() {
    float edge = mix(vSide, 1.0 - abs(vSide * 2.0 - 1.0), uMode);
    edge = clamp(edge, 0., 1.);
    if (uMode < .5) { vec4 c = slash(edge); if (c.a < .01) discard; gl_FragColor = vec4(min(c.rgb, vec3(2.0)), c.a); }
    else {
    float fresh = clamp(1.0 - vAge, 0., 1.);
    // fibrous streaks along the length, slowly drifting so the sheet never looks like flat plastic
    float streak = 0.74 + 0.26 * sin(vU * 21.0 + edge * 17.0 + sin(edge * 7.0 + uTime * 2.0) * 2.0);
    float heat = pow(edge, mix(3.2, 2.2, uMode)) * fresh;
    vec3 col = mix(uRim, uMid * 1.3, smoothstep(0.0, 0.4, edge * (0.5 + 0.5 * fresh)));
    col = mix(col, uCore, clamp(heat * 1.6, 0.0, 1.0));
    // weapon sheets are mostly air: opacity gathers toward the cutting edge
    float body = mix(pow(edge, 2.2), smoothstep(0.0, 0.35, edge + 0.08), uMode);
    // A shaded border preserves the silhouette against sun, ice and bloom.
    float ink = mix(smoothstep(.89, .99, edge), 1. - smoothstep(.04, .22, edge), uMode);
    col = mix(col, uRim * .18, ink);
    vec3 cut = torn(edge); col = mix(mix(col, uCore, clamp(cut.y, 0.0, 1.0)), uRim * .1, cut.z);
    if (uStyle > .5) body = max(body, smoothstep(.18, .62, edge) * .72);
    float alpha = cut.x * pow(fresh, 1.15) * max(body, ink * .65) * (.5 + .5 * streak) * uOpacity;
    // One continuous cutting edge and its coloured shoulder. The art
    // behind it can tear away completely without hiding the trajectory.
    float width = clamp(fwidth(edge), .012, .175);
    float path = mix(.845, 1., uMode) - edge;
    float stroke = 1. - smoothstep(.012, .049 + width, abs(path));
    float shoulder = 1. - smoothstep(.035, .175 + width, abs(path));
    float trace = max(stroke, .54 * shoulder) * smoothstep(.02,.55,fresh);
    col = mix(col, mix(uMid, uCore, stroke), trace);
    alpha = max(alpha, trace * uOpacity * .95);
    // View-space Fresnel edge sheen + anime hot leading-edge filament along the razor sweep.
    vec3 dN = cross(dFdx(vViewPos), dFdy(vViewPos));
    float dLen = length(dN);
    float ndotv = dLen > 1e-6 ? abs(dot(dN / dLen, normalize(vViewPos))) : 1.0;
    float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.2);
    float leadArc = smoothstep(0.28, 0.88, vU) * (1.0 - smoothstep(0.95, 1.0, vU) * 0.42);
    float filament = (1.0 - smoothstep(0.004, 0.025 + width * 0.65, abs(edge - mix(0.905, 1.0, uMode)))) * leadArc * smoothstep(0.05, 0.45, fresh);
    float sheen = fresnel * smoothstep(0.25, 0.92, edge) * fresh * (1.0 - 0.35 * uMode);
    col += uCore * (filament * 0.95 + sheen * 0.42) + uMid * (sheen * 0.32);
    alpha = max(alpha, max(filament * 0.98, sheen * 0.5) * uOpacity);
    alpha *= smoothstep(0.0, 0.12, vU);
    gl_FragColor = vec4(min(col, vec3(2.0)), clamp(alpha, 0.0, 1.0));
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** One dynamic ribbon mesh: fixed-size buffers, rewritten in place each frame. */
export function createRibbonMesh(maxPoints = 64, mode = 0) {
  const pos = new BufferAttribute(new Float32Array(maxPoints * 2 * 3), 3).setUsage(DynamicDrawUsage);
  const age = new BufferAttribute(new Float32Array(maxPoints * 2), 1).setUsage(DynamicDrawUsage);
  const side = new BufferAttribute(new Float32Array(maxPoints * 2), 1);
  const u = new BufferAttribute(new Float32Array(maxPoints * 2), 1).setUsage(DynamicDrawUsage);
  for (let k = 0; k < maxPoints; k++) { side.array[k * 2] = 0; side.array[k * 2 + 1] = 1; }
  const index = [];
  for (let k = 0; k < maxPoints - 1; k++) { const a = k * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', pos); geometry.setAttribute('aAge', age); geometry.setAttribute('aSide', side); geometry.setAttribute('aU', u);
  geometry.setIndex(index); geometry.setDrawRange(0, 0);
  const material = new ShaderMaterial({
    uniforms: { uCore: { value: new Vector3(1, 1, 1) }, uMid: { value: new Vector3(1, 1, 1) }, uRim: { value: new Vector3(1, 1, 1) }, uOpacity: { value: 1 }, uTime: { value: 0 }, uMode: { value: mode }, uStyle: { value: 0 } },
    vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT,
    transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending, forceSinglePass: true,
  });
  material.userData.fightBrief = !mode; // fight-clarity.js: a cut stays a cut where it meets a body
  const mesh = new Mesh(geometry, material);
  mesh.name = mode ? 'FxProjectileRibbon' : 'FxWeaponTrail';
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  const rows = ribbonRows(maxPoints);
  return {
    mesh, rows, maxPoints,
    setColors(core, mid, rim, style = 0) { material.uniforms.uStyle.value = style; material.uniforms.uCore.value.set(...core); material.uniforms.uMid.value.set(...mid); material.uniforms.uRim.value.set(...rim); },
    /** Upload `count` rows (from buildRibbon / billboardRows). */
    upload(count, opacity = 1, time = 0) {
      const p = pos.array;
      for (let k = 0; k < count; k++) {
        const j = k * 3, v = k * 6;
        p[v] = rows.a[j]; p[v + 1] = rows.a[j + 1]; p[v + 2] = rows.a[j + 2];
        p[v + 3] = rows.b[j]; p[v + 4] = rows.b[j + 1]; p[v + 5] = rows.b[j + 2];
        age.array[k * 2] = age.array[k * 2 + 1] = rows.age[k];
        u.array[k * 2] = u.array[k * 2 + 1] = rows.u[k];
      }
      pos.needsUpdate = true; age.needsUpdate = true; u.needsUpdate = true;
      geometry.setDrawRange(0, Math.max(0, count - 1) * 6);
      material.uniforms.uOpacity.value = opacity; material.uniforms.uTime.value = time;
      mesh.visible = count >= 2 && opacity > 0.001;
    },
    hide() { mesh.visible = false; geometry.setDrawRange(0, 0); },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
