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
 * Options: life (s), step (m per subdivision), maxSub, maxPoints, refSpeed (m/s for full width),
 * minWidth (0..1 of full width at rest), taper (extra narrowing with age).
 * Returns the number of points written (0 or >= 2).
 */
export function buildRibbon(buf, now, out, o = {}) {
  const life = o.life ?? 0.25, maxSub = o.maxSub ?? 8, maxPoints = o.maxPoints ?? (out.age.length);
  const refSpeed = o.refSpeed ?? 9, minWidth = o.minWidth ?? 0.15, taper = o.taper ?? 0.35;
  const n = buf.count;
  if (n < 2) return 0;
  // oldest sample still inside the life window, keeping one sample before it so the tail can end mid-span
  let first = 0;
  while (first < n - 2 && now - buf.t[buf.idx(first + 1)] > life) first++;
  let step = o.step ?? 0.07;
  for (let attempt = 0; attempt < 4; attempt++) {
    const n2 = ribbonPass(buf, now, out, first, n, life, step, maxSub, maxPoints, refSpeed, minWidth, taper);
    if (n2 >= 0) return n2;
    step *= 2; // over budget: coarser subdivision rather than dropping the newest end of the trail
  }
  return Math.max(0, ribbonPass(buf, now, out, Math.max(first, n - Math.floor(maxPoints / 2)), n, life, step, 1, maxPoints, refSpeed, minWidth, taper));
}

function ribbonPass(buf, now, out, first, n, life, step, maxSub, maxPoints, refSpeed, minWidth, taper) {
  let written = 0, overflow = false;
  const emit = (ax, ay, az, bx, by, bz, t, speed) => {
    if (written >= maxPoints) { overflow = true; return; }
    const j = written * 3;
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
  for (let k = 0; k < written; k++) out.u[k] = written > 1 ? k / (written - 1) : 1;
  return written >= 2 ? written : 0;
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
  void main() {
    vAge = aAge; vSide = aSide; vU = aU;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const RIBBON_FRAGMENT = /* glsl */`
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform vec3 uRim;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uMode; // 0 = weapon edge (hot at the tip edge), 1 = projectile (hot along the centre)
  varying float vAge;
  varying float vSide;
  varying float vU;
  void main() {
    float edge = mix(vSide, 1.0 - abs(vSide * 2.0 - 1.0), uMode);
    edge = clamp(edge, 0., 1.);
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
    float alpha = pow(fresh, 1.15) * max(body, ink * .65) * (.5 + .5 * streak) * uOpacity;
    alpha *= smoothstep(0.0, 0.12, vU);
    gl_FragColor = vec4(min(col, vec3(2.0)), clamp(alpha, 0.0, 1.0));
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
    uniforms: { uCore: { value: new Vector3(1, 1, 1) }, uMid: { value: new Vector3(1, 1, 1) }, uRim: { value: new Vector3(1, 1, 1) }, uOpacity: { value: 1 }, uTime: { value: 0 }, uMode: { value: mode } },
    vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT,
    transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending, forceSinglePass: true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = mode ? 'FxProjectileRibbon' : 'FxWeaponTrail';
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  const rows = ribbonRows(maxPoints);
  return {
    mesh, rows, maxPoints,
    setColors(core, mid, rim) { material.uniforms.uCore.value.set(...core); material.uniforms.uMid.value.set(...mid); material.uniforms.uRim.value.set(...rim); },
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
