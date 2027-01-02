// The beast forge: bodies for the canon's own animals, mounts and travelling shapes, made without a modelling program.
// A body is a list of rounded limbs melted together (flesh), crisp parts laid on them (horn, plate, strap, wheel) and a
// skeleton. This file meshes, thins, skins, shades, animates and writes one GLB with two levels of detail on one skeleton.
// See bodies.mjs for the bodies and bake.mjs to run it. Colours are stored as square roots, and the alpha of a colour is
// the finish its surface has (FINISH), which game/src/three/beasts/skin.js reads.
import { Quaternion, Vector3, Matrix4 } from '../../../game/node_modules/three/build/three.module.js';
import { pack } from '../../pack-glb.mjs';

export const FINISH = { hide: 0, mane: 1, horn: 2, stone: 3, metal: 4, cloth: 5, lamp: 6, web: 7, eye: 8, bark: 9 };
export const V = (...a) => a;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return mul(a, 1 / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export { clamp, step as smooth };
/** '#rrggbb' to linear light. */
export const tone = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
/** A repeatable small disorder. */
export function dice(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); return ((s ^ s >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------------------------------------- flesh
/** One limb: a cone with round ends from a to b. `s` squashes it across x, y, z about its middle. */
function limbDistance(f, p) {
  let q = p;
  if (f.s) q = [f.m[0] + (p[0] - f.m[0]) / f.s[0], f.m[1] + (p[1] - f.m[1]) / f.s[1], f.m[2] + (p[2] - f.m[2]) / f.s[2]];
  const pa = sub(q, f.a), t = f.l2 ? clamp(dot(pa, f.ab) / f.l2, 0, 1) : 0;
  return (Math.hypot(pa[0] - f.ab[0] * t, pa[1] - f.ab[1] * t, pa[2] - f.ab[2] * t) - (f.ra + (f.rb - f.ra) * t)) * (f.s ? Math.min(...f.s) : 1);
}
export const readied = (flesh) => flesh.map((f) => { const b = f.b ?? f.a, ab = sub(b, f.a), rb = f.rb ?? f.ra; return { ...f, b, ab, l2: dot(ab, ab), rb, m: mix(f.a, b, .5), k: f.k ?? .05 }; });
export function field(flesh) {
  return (p) => {
    let d = 1e3;
    for (const f of flesh) { const e = limbDistance(f, p), h = clamp(.5 + .5 * (d - e) / f.k, 0, 1); d = d + (e - d) * h - f.k * h * (1 - h); }
    return d;
  };
}

/** Surface nets over the box the limbs fill. */
function net(flesh, cell) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const f of flesh) for (const e of [f.a, f.b]) for (let i = 0; i < 3; i++) { const r = Math.max(f.ra, f.rb) * (f.s?.[i] ?? 1) * 1.15 + Math.abs(e[i] - f.m[i]) * Math.max(0, (f.s?.[i] ?? 1) - 1) + cell * 2; lo[i] = Math.min(lo[i], e[i] - r); hi[i] = Math.max(hi[i], e[i] + r); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), at = (x, y, z) => x + n[0] * (y + n[1] * z), D = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) {
    const p = [lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell]; let d = 1e3;
    for (const f of flesh) {
      const e = limbDistance(f, p); if (e > d + f.k) continue;
      const h = clamp(.5 + .5 * (d - e) / f.k, 0, 1); d = d + (e - d) * h - f.k * h * (1 - h);
    }
    D[at(x, y, z)] = d;
  }
  const pos = [], id = new Int32Array(D.length).fill(-1), tri = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let inside = 0; const c = []; for (let i = 0; i < 8; i++) { c[i] = D[at(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2))]; if (c[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    const s = [0, 0, 0]; let m = 0;
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b) && (c[i] < 0) !== (c[i | b] < 0)) { const t = c[i] / (c[i] - c[i | b]); s[0] += (i & 1) + (b === 1 ? t : 0); s[1] += (i >> 1 & 1) + (b === 2 ? t : 0); s[2] += (i >> 2) + (b === 4 ? t : 0); m++; }
    id[at(x, y, z)] = pos.length; pos.push([lo[0] + (x + s[0] / m) * cell, lo[1] + (y + s[1] / m) * cell, lo[2] + (z + s[2] / m) * cell]);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? tri.push([a, c, b], [a, d, c]) : tri.push([a, b, c], [a, c, d]); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const o = D[at(x, y, z)] < 0;
    if (o !== D[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !o);
    if (o !== D[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !o);
    if (o !== D[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !o);
  }
  return { pos, tri };
}

/** Collapse the edges that change the shape least until `want` triangles are left. */
function thin({ pos, tri }, want) {
  const P = pos.map((p) => [...p]), T = tri.map((t) => [...t]), alive = new Uint8Array(T.length).fill(1), of = P.map(() => new Set()), Q = P.map(() => new Float64Array(10)), stamp = new Int32Array(P.length);
  const normal = (a, b, c) => cross(sub(b, a), sub(c, a));
  T.forEach((t, i) => {
    const m = normal(P[t[0]], P[t[1]], P[t[2]]), l = len(m); if (l < 1e-14) { alive[i] = 0; return; }
    const [a, b, c] = mul(m, 1 / l), d = -(a * P[t[0]][0] + b * P[t[0]][1] + c * P[t[0]][2]), q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (const v of t) { of[v].add(i); for (let k = 0; k < 10; k++) Q[v][k] += q[k] * l; }
  });
  const cost = (q, [x, y, z]) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const heap = [], less = (a, b) => a.c < b.c;
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && less(heap[c], heap[m])) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  const offer = (a, b) => {
    const q = Q[a].map((v, i) => v + Q[b][i]); let best = null, c = Infinity;
    for (const p of [mix(P[a], P[b], .5), P[a], P[b]]) { const e = cost(q, p); if (e < c) { c = e; best = p; } }
    push({ a, b, p: [...best], c: c + len(sub(P[a], P[b])) ** 2 * 1e-7, sa: stamp[a], sb: stamp[b] });
  };
  const seen = new Set(); let left = 0;
  T.forEach((t, i) => { if (!alive[i]) return; left++; for (let k = 0; k < 3; k++) { const a = Math.min(t[k], t[(k + 1) % 3]), b = Math.max(t[k], t[(k + 1) % 3]), key = a * 1e6 + b; if (!seen.has(key)) { seen.add(key); offer(a, b); } } });
  const around = (v) => { const s = new Set(); for (const i of of[v]) for (const w of T[i]) if (w !== v) s.add(w); return s; };
  while (left > want && heap.length) {
    const e = pop(); if (e.sa !== stamp[e.a] || e.sb !== stamp[e.b]) continue;
    const { a, b, p } = e, na = around(a), nb = around(b); let shared = 0; for (const v of na) if (nb.has(v)) shared++;
    if (shared !== 2) continue;
    let bad = false;
    for (const v of [a, b]) for (const i of of[v]) { const t = T[i]; if (t.includes(a) && t.includes(b)) continue; const old = normal(...t.map((w) => P[w])), now = normal(...t.map((w) => (w === v ? p : P[w]))); if (dot(old, now) < .2 * len(old) * len(now)) { bad = true; break; } }
    if (bad) continue;
    for (const i of [...of[b]]) { const t = T[i]; if (t.includes(a)) { alive[i] = 0; left--; for (const w of t) of[w].delete(i); } else { t[t.indexOf(b)] = a; of[a].add(i); } }
    of[b].clear(); P[a] = p; for (let k = 0; k < 10; k++) Q[a][k] += Q[b][k]; stamp[a]++; stamp[b] = -1;
    for (const v of around(a)) offer(a, v);
  }
  const map = new Map(), out = { pos: [], tri: [] };
  T.forEach((t, i) => { if (alive[i]) out.tri.push(t.map((v) => { if (!map.has(v)) { map.set(v, out.pos.length); out.pos.push(P[v]); } return map.get(v); })); });
  return out;
}

// ---------------------------------------------------------------------------------------------- crisp parts
// Each returns {pos, nor, tri}; `part(bone, colour, finish, shape)` in bodies.mjs says what it is made of and what carries it.
const frame = (d) => { const u = unit(Math.abs(d[1]) > .9 ? cross(d, [1, 0, 0]) : cross([0, 1, 0], d)); return [u, cross(d, u)]; };
/** A hose along points with a radius at each; `flat` squashes it across its second axis. */
export function tube(points, radii, { seg = 7, flat = 1, up = null, smoothness = 0 } = {}) {
  let pts = points, rs = points.map((_, i) => (Array.isArray(radii) ? radii[Math.min(i, radii.length - 1)] : radii));
  if (smoothness) { // rounder corners: Catmull-Rom through the points
    const P = [], R = [], g = (i) => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < smoothness; k++) { const t = k / smoothness, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; P.push(a.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); R.push(rs[i] + (rs[i + 1] - rs[i]) * t); }
    P.push(pts.at(-1)); R.push(rs.at(-1)); pts = P; rs = R;
  }
  const pos = [], nor = [], tri = []; let u = null;
  pts.forEach((p, i) => {
    const d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); let v;
    if (up) { u = unit(cross(up, d)); v = cross(d, u); } else if (!u) [u, v] = frame(d); else { v = unit(cross(d, u)); u = cross(v, d); }
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = add(mul(u, c), mul(v, s)); pos.push(add(p, add(mul(u, c * rs[i]), mul(v, s * rs[i] * flat)))); nor.push(unit(add(mul(u, c * flat), mul(v, s)))); void n; }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; tri.push([a, b, b + seg], [a, b + seg, a + seg]); }
  for (const [ring, sign] of [[0, -1], [pts.length - 1, 1]]) if (rs[ring] > .002) { const d = mul(unit(sub(pts[Math.min(ring + 1, pts.length - 1)], pts[Math.max(ring - 1, 0)])), sign), c = pos.length; pos.push(add(pts[ring], mul(d, rs[ring] * .25))); nor.push(d); for (let k = 0; k < seg; k++) { pos.push(pos[ring * seg + k]); nor.push(d); } for (let k = 0; k < seg; k++) { const a = c + 1 + k, b = c + 1 + (k + 1) % seg; tri.push(sign > 0 ? [c, a, b] : [c, b, a]); } }
  return { pos, nor, tri };
}
/** A turned shape: [radius, along] pairs about an axis. */
export function turn(at, axis, profile, { seg = 12, arc = Math.PI * 2, crease = true } = {}) {
  const d = unit(axis), [u, v] = frame(d), pos = [], nor = [], tri = [], n = arc < 6.2 ? seg + 1 : seg;
  const ring = (r, h, nr, nh) => { const s = pos.length; for (let k = 0; k < n; k++) { const a = k / seg * arc, c = Math.cos(a), q = Math.sin(a); pos.push(add(at, add(mul(d, h), add(mul(u, c * r), mul(v, q * r))))); nor.push(unit(add(mul(d, nh), add(mul(u, c * nr), mul(v, q * nr))))); } return s; };
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, h0] = profile[i], [r1, h1] = profile[i + 1], l = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / l, nh = -(r1 - r0) / l, a = ring(r0, h0, nr, nh), b = ring(r1, h1, nr, nh); void crease;
    for (let k = 0; k < seg; k++) { const e = (k + 1) % n; if (arc < 6.2 && k + 1 >= n) break; tri.push([a + k, a + e, b + e], [a + k, b + e, b + k]); }
  }
  return { pos, nor, tri };
}
/** A box with its edges taken off. `turned` = [x, y, z] angles. */
export function block(at, size, { bevel = .15, turned = [0, 0, 0] } = {}) {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turned[1]).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), turned[0])).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turned[2]));
  const h = mul(size, .5), b = Math.min(...h) * bevel * 2, pos = [], nor = [], tri = [], put = (ps, n) => { const s = pos.length; for (const p of ps) { const v = new Vector3(...p).applyQuaternion(q); pos.push(add(at, [v.x, v.y, v.z])); const m = new Vector3(...n).applyQuaternion(q); nor.push([m.x, m.y, m.z]); } for (let i = 1; i < ps.length - 1; i++) { const [A, B, C] = [ps[0], ps[i], ps[i + 1]]; tri.push(dot(cross(sub(B, A), sub(C, A)), n) > 0 ? [s, s + i, s + i + 1] : [s, s + i + 1, s + i]); } };
  const X = [1, 0, 0], ax = [X, [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const j = (i + 1) % 3, k = (i + 2) % 3, P = (a, c) => { const v = [0, 0, 0]; v[i] = s * h[i]; v[j] = a * (h[j] - b); v[k] = c * (h[k] - b); return v; }; put([P(1, 1), P(-1, 1), P(-1, -1), P(1, -1)], mul(ax[i], s));
    for (const t of [1, -1]) { const E = (a, c, w) => { const v = [0, 0, 0]; v[i] = s * (h[i] - (w ? b : 0)); v[j] = t * (h[j] - (w ? 0 : b)); v[k] = c * (h[k] - b); return v; }; put([E(0, 1, 0), E(0, -1, 0), E(0, -1, 1), E(0, 1, 1)], unit(add(mul(ax[i], s), mul(ax[j], t)))); }
  }
  for (let m = 0; m < 8; m++) { const s = [m & 1 ? 1 : -1, m & 2 ? 1 : -1, m & 4 ? 1 : -1]; put([0, 1, 2].map((i) => [0, 1, 2].map((a) => s[a] * (h[a] - (a === i ? 0 : b)))), unit(s)); }
  return { pos, nor, tri };
}
/** A leaf: feather, ear, fin, scute or petal. Starts at `at`, runs along `dir`, faces `face`. `bend` curls its tip toward the face; `cup` its sides. */
export function leaf(at, dir, face, length, width, { bend = 0, cup = .3, seg = 5, across = 2, tip = .05, thick = .12, belly = .42 } = {}) {
  const d = unit(dir), f0 = unit(sub(face, mul(d, dot(face, d)))), s = cross(f0, d), pos = [], nor = [], tri = [], row = across * 2 + 1, outline = (t) => Math.max(tip, (t < belly ? Math.sin(Math.PI / 2 * (.3 + .7 * t / belly)) : Math.cos(Math.PI / 2 * ((t - belly) / (1 - belly)) ** 1.35)));
  for (const side of [1, -1]) {
    const base = pos.length;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, a = bend * t, w = width * .5 * outline(t), c = add(at, add(mul(d, length * (bend ? Math.sin(a) / bend : t)), mul(f0, length * (bend ? (1 - Math.cos(a)) / bend : 0)))), face2 = add(mul(f0, Math.cos(a)), mul(d, -Math.sin(a)));
      for (let k = -across; k <= across; k++) { const u = k / across, lift = cup * w * u * u, th = side * thick * width * .5 * (1 - u * u) * (1 - t * .7); pos.push(add(c, add(mul(s, u * w), mul(face2, lift + th)))); nor.push(unit(add(mul(face2, side), mul(s, side * -2 * cup * u * .8 + u * thick * 3)))); }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < row - 1; k++) { const a = base + i * row + k, b = a + 1, c = a + row, e = c + 1; tri.push(...(side > 0 ? [[a, c, b], [b, c, e]] : [[a, b, c], [b, e, c]])); }
  }
  // The winding follows the frame; put it right once if the frame was left-handed.
  const [a, b, c] = tri[0].map((i) => pos[i]); if (dot(cross(sub(b, a), sub(c, a)), nor[tri[0][0]]) < 0) for (const t of tri) t.reverse();
  return { pos, nor, tri };
}
/** A ball, or an egg with `s`. */
export function ball(at, r, { s = [1, 1, 1], seg = 8, rows = 5 } = {}) {
  const pos = [], nor = [], tri = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= seg; k++) { const a = i / rows * Math.PI, b = k / seg * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; pos.push(add(at, [n[0] * r * s[0], n[1] * r * s[1], n[2] * r * s[2]])); nor.push(unit([n[0] / s[0], n[1] / s[1], n[2] / s[2]])); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; if (i) tri.push([a, a + 1, b + 1]); if (i < rows - 1) tri.push([a, b + 1, b]); }
  return { pos, nor, tri };
}
/** A skin stretched over a grid of points (rows of equal length), with two faces. */
export function skin(rows, thick = .006) {
  const pos = [], nor = [], tri = [], n = rows[0].length, R = rows.length;
  const N = (i, k) => unit(cross(sub(rows[Math.min(i + 1, R - 1)][k], rows[Math.max(i - 1, 0)][k]), sub(rows[i][Math.min(k + 1, n - 1)], rows[i][Math.max(k - 1, 0)])));
  for (const side of [1, -1]) { const base = pos.length; for (let i = 0; i < R; i++) for (let k = 0; k < n; k++) { const m = mul(N(i, k), side); pos.push(add(rows[i][k], mul(m, thick))); nor.push(m); } for (let i = 0; i < R - 1; i++) for (let k = 0; k < n - 1; k++) { const a = base + i * n + k, b = a + 1, c = a + n, e = c + 1; tri.push(...(side > 0 ? [[a, c, b], [b, c, e]] : [[a, b, c], [b, e, c]])); } }
  return { pos, nor, tri };
}

// ---------------------------------------------------------------------------------------------- one level of detail
function build(spec, { tris, cell, fine }) {
  const names = Object.keys(spec.bones), index = Object.fromEntries(names.map((n, i) => [n, i])), flesh = readied(spec.flesh ?? []), dist = field(flesh);
  const out = { pos: [], nor: [], col: [], joi: [], wei: [], tri: [] }, tau = spec.soft ?? .02 * spec.size;
  const weigh = (p) => {
    const w = new Map(); let lo = 1e9; const ds = flesh.map((f) => { const d = limbDistance(f, p); lo = Math.min(lo, d); return d; });
    flesh.forEach((f, i) => { const k = Math.exp(-(ds[i] - lo) / tau); if (k > .02) w.set(index[f.bone], Math.max(w.get(index[f.bone]) ?? 0, k)); });
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0); return top.map(([j, k]) => [j, k / sum]);
  };
  const shade = (p, n) => { let o = 0; for (const s of [.03, .07, .14]) { const r = s * spec.size; o += clamp((r - dist(add(p, mul(n, r)))) / r, 0, 1) * (s < .05 ? .3 : .28); } const g = n[1] < 0 ? .1 * -n[1] : 0; return 1 - .62 * clamp(o, 0, 1) - g; };
  const put = (p, n, c, fin, w, ao) => { out.pos.push(p); out.nor.push(n); out.col.push([...c.map((v) => Math.round(Math.sqrt(clamp(v * ao, 0, 1)) * 255)), fin]); const j = [0, 0, 0, 0], k = [0, 0, 0, 0]; w.forEach(([a, b], i) => { j[i] = a; k[i] = Math.round(b * 255); }); k[0] += 255 - k.reduce((a, b) => a + b, 0); out.joi.push(j); out.wei.push(k); };
  if (flesh.length) {
    const m = thin(net(flesh, cell), tris), e = spec.size * .004;
    for (const p of m.pos) {
      // Onto the true surface again, then its slope gives the normal.
      const grad = () => unit([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return dist(a) - dist(b); })); let n = grad(); const d = clamp(dist(p), -cell, cell); for (let i = 0; i < 3; i++) p[i] -= n[i] * d; n = grad();
      let c = [0, 0, 0], sum = 0, best = null, bk = 0; for (const f of flesh) { const k = Math.exp(-Math.max(0, limbDistance(f, p)) / (.014 * spec.size)); c = add(c, mul(f.col, k)); sum += k; if (k > bk) { bk = k; best = f; } } c = mul(c, 1 / sum);
      let fin = best.fin ?? 0; const painted = spec.paint?.(p, n, c, best); if (painted) { c = painted.c ?? c; fin = painted.fin ?? fin; }
      put(p, n, c, fin, weigh(p), shade(p, n));
    }
    out.tri.push(...m.tri);
  }
  for (const h of spec.parts ?? []) {
    if (h.fine && !fine) continue;
    const g = typeof h.shape === 'function' ? h.shape(fine ? 1 : .5) : h.shape, base = out.pos.length;
    g.pos.forEach((p, i) => { const c = h.paint ? h.paint(p, g.nor[i], h.col) : h.col; put(p, g.nor[i], c, h.fin ?? 0, h.bone === 'auto' ? weigh(p) : [[index[h.bone], 1]], flesh.length && h.bone !== 'rigid' ? .45 + .55 * shade(p, g.nor[i]) : 1); });
    out.tri.push(...g.tri.map((t) => t.map((i) => i + base)));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- movement
const quat = (x = 0, y = 0, z = 0) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), y).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), x)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), z));
const vec = (a) => new Vector3(...a);
/** Turn what a clip asks for (turned joints, moved bones, feet in places) into the local rotations of every bone at one moment. */
function solve(spec, ask) {
  const order = Object.entries(spec.bones), W = {}, L = {};
  const turn = {}, move = {}, feet = {}, sizes = {};
  ask({ rot: (b, x = 0, y = 0, z = 0) => { if (spec.bones[b]) turn[b] = (turn[b] ?? new Quaternion()).multiply(quat(x, y, z)); }, move: (b, x = 0, y = 0, z = 0) => { if (spec.bones[b]) { const m = move[b] ??= [0, 0, 0]; m[0] += x; m[1] += y; m[2] += z; } }, foot: (leg, x, y, z, pitch = 0) => { feet[leg] = { x, y, z, pitch }; } });
  void sizes;
  const place = (name, q) => { const [parent, x, y, z] = spec.bones[name], P = parent ? W[parent] : { q: new Quaternion(), p: new Vector3() }, rest = parent ? spec.bones[parent].slice(1) : [0, 0, 0], m = move[name] ?? [0, 0, 0], t = vec([x - rest[0] + m[0], y - rest[1] + m[1], z - rest[2] + m[2]]); W[name] = { p: t.clone().applyQuaternion(P.q).add(P.p), q: P.q.clone().multiply(q) }; L[name] = { q, t }; };
  const legOf = {}; for (const [k, l] of Object.entries(spec.legs ?? {})) l.bones.forEach((b, i) => { legOf[b] = [k, i]; });
  for (const [name] of order) {
    const at = legOf[name];
    if (!at || !feet[at[0]]) { place(name, turn[name] ?? new Quaternion()); continue; }
    if (at[1]) continue; // solved with the first bone of its leg
    const leg = spec.legs[at[0]], f = feet[at[0]], [A, B, C] = leg.bones, a = vec(spec.bones[A].slice(1)), b = vec(spec.bones[B].slice(1)), c = vec(spec.bones[C].slice(1)), e = vec(leg.foot);
    place(A, new Quaternion()); const hip = W[A].p.clone(), up = W[spec.bones[A][0]].q;
    const lift = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), f.pitch), toe = vec(leg.foot).add(vec([f.x, f.y, f.z])), ankle = toe.clone().add(c.clone().sub(e).applyQuaternion(lift));
    const l1 = b.distanceTo(a), l2 = c.distanceTo(b), to = ankle.clone().sub(hip); let d = to.length(); const most = (l1 + l2) * .998; if (d > most) { to.multiplyScalar(most / d); d = most; } d = Math.max(d, Math.abs(l1 - l2) + 1e-4);
    const dir = to.clone().normalize(), line = c.clone().sub(a).normalize(), bow = b.clone().sub(a); bow.addScaledVector(line, -bow.dot(line)).applyQuaternion(up); bow.addScaledVector(dir, -bow.dot(dir)); if (bow.lengthSq() < 1e-8) bow.set(0, 0, 1); bow.normalize();
    const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), knee = hip.clone().addScaledVector(dir, l1 * cos).addScaledVector(bow, l1 * Math.sqrt(1 - cos * cos)), end = hip.clone().add(to);
    const qa = new Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), knee.clone().sub(hip).normalize()), qb = new Quaternion().setFromUnitVectors(c.clone().sub(b).normalize(), end.clone().sub(knee).normalize());
    const local = (q, parent) => parent.clone().invert().multiply(q);
    place(A, local(qa, up)); place(B, local(qb, W[A].q)); place(C, local(lift, W[B].q));
  }
  return L;
}
function clip(spec, name, seconds, keys, ask, end = false) {
  const times = Array.from({ length: keys + 1 }, (_, i) => i / keys * seconds), frames = times.map((_, i) => solve(spec, (p) => ask(p, i === keys && !end ? 0 : i / keys))), tracks = [];
  for (const b of Object.keys(spec.bones)) {
    const q = frames.map((f) => f[b].q); for (let i = 1; i < q.length; i++) if (q[i].dot(q[i - 1]) < 0) q[i].set(-q[i].x, -q[i].y, -q[i].z, -q[i].w);
    tracks.push({ bone: b, path: 'rotation', v: q.map((k) => [k.x, k.y, k.z, k.w]) });
    const t = frames.map((f) => f[b].t.toArray()); if (t.some((k) => len(sub(k, t[0])) > 1e-5) || spec.moving?.includes(b)) tracks.push({ bone: b, path: 'translation', v: t });
  }
  return { name, times, tracks };
}

// ---------------------------------------------------------------------------------------------- the file
function write(spec, levels, clips, extras) {
  const chunks = [], views = [], accessors = []; let size = 0;
  const give = (array, type, comp, count, target, more = {}) => { const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - bytes.length % 4) % 4; views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target && { target }) }); chunks.push(bytes, Buffer.alloc(pad)); size += bytes.length + pad; accessors.push({ bufferView: views.length - 1, componentType: comp, count, type, ...more }); return accessors.length - 1; };
  const names = Object.keys(spec.bones), nodes = [], meshes = [];
  names.forEach((n, i) => { const [parent, x, y, z] = spec.bones[n], r = parent ? spec.bones[parent].slice(1) : [0, 0, 0]; nodes.push({ name: n, translation: [x - r[0], y - r[1], z - r[2]] }); if (parent) (nodes[names.indexOf(parent)].children ??= []).push(i); });
  const inv = new Float32Array(names.length * 16); names.forEach((n, i) => new Matrix4().makeTranslation(...mul(spec.bones[n].slice(1), -1)).toArray(inv, i * 16));
  const skins = [{ inverseBindMatrices: give(inv, 'MAT4', 5126, names.length), joints: names.map((_, i) => i), skeleton: 0 }], roots = [names.findIndex((n) => !spec.bones[n][0])];
  for (const [name, m] of Object.entries(levels)) {
    const n = m.pos.length, flat = (a, T) => new T(a.flat()), lo = [0, 1, 2].map((i) => Math.min(...m.pos.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...m.pos.map((p) => p[i])));
    const attributes = { POSITION: give(flat(m.pos, Float32Array), 'VEC3', 5126, n, 34962, { min: lo.map(Math.fround), max: hi.map(Math.fround) }), NORMAL: give(flat(m.nor, Float32Array), 'VEC3', 5126, n, 34962), COLOR_0: give(flat(m.col, Uint8Array), 'VEC4', 5121, n, 34962, { normalized: true }), JOINTS_0: give(flat(m.joi, Uint8Array), 'VEC4', 5121, n, 34962), WEIGHTS_0: give(flat(m.wei, Uint8Array), 'VEC4', 5121, n, 34962, { normalized: true }) };
    meshes.push({ name, primitives: [{ attributes, indices: give(flat(m.tri, Uint16Array), 'SCALAR', 5123, m.tri.length * 3, 34963), material: 0 }] }); nodes.push({ name, mesh: meshes.length - 1, skin: 0 }); roots.push(nodes.length - 1);
  }
  const animations = clips.map((c) => { const input = give(Float32Array.from(c.times), 'SCALAR', 5126, c.times.length, null, { min: [0], max: [Math.fround(c.times.at(-1))] }), once = give(new Float32Array([0]), 'SCALAR', 5126, 1, null, { min: [0], max: [0] }), samplers = [], channels = []; for (const t of c.tracks) { const still = t.v.every((k) => k.every((v, i) => Math.abs(v - t.v[0][i]) < 1e-5)); if (still) t.v.length = 1; samplers.push({ input: still ? once : input, output: give(Float32Array.from(t.v.flat()), t.path === 'rotation' ? 'VEC4' : 'VEC3', 5126, t.v.length), interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node: names.indexOf(t.bone), path: t.path } }); } return { name: c.name, samplers, channels }; });
  const json = { asset: { version: '2.0', generator: 'aetherion beast forge' }, scene: 0, scenes: [{ nodes: roots, extras: { beast: extras } }], nodes, meshes, skins, animations, materials: [{ name: 'beast', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .8 } }], accessors, bufferViews: views, buffers: [{ byteLength: size }] };
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20), bin = Buffer.alloc(8); head.writeUInt32LE(0x46546C67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4E4F534A, 16); bin.writeUInt32LE(size, 0); bin.writeUInt32LE(0x004E4942, 4);
  return Buffer.concat([head, text, bin, ...chunks]);
}

/** Make one body. Resolves to {glb, near, far, clips, extras}. */
export async function forge(spec, { near = 6200, far = 900 } = {}) {
  const levels = { near: build(spec, { tris: spec.tris ?? near, cell: spec.cell ?? spec.size / 62, fine: true }), ...(far && { far: build(spec, { tris: far, cell: spec.size / 40, fine: false }) }) }; // no far body when something else thins it
  const clips = Object.entries(spec.clips).map(([n, c]) => clip(spec, n, c.seconds, c.keys ?? 12, c.pose, c.end));
  const extras = { id: spec.id, size: spec.size, walk: spec.clips.walk?.speed ?? 1, run: spec.clips.run?.speed ?? 4, ...spec.extras };
  const raw = write(spec, levels, clips, extras), packed = await pack(raw);
  return { glb: packed?.glb ?? packed ?? raw, raw, near: levels.near.tri.length, far: levels.far?.tri.length ?? 0, clips: clips.map((c) => c.name), extras };
}
