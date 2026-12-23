// Tileable bark, computed as a height field and shaded into albedo and normal maps.
import * as THREE from 'three';
const N = 256, cache = new Map();
const hash = (x, y, s) => { let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); v = Math.imul(v ^ v >>> 13, 1274126177); return ((v ^ v >>> 16) >>> 0) / 4294967296; };
/** Value noise that repeats every `px` by `py` cells. */
export function noise(u, v, px, py, seed) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), at = (i, j) => hash(((xi + i) % px + px) % px, ((yi + j) % py + py) % py, seed);
  return (at(0, 0) * (1 - sx) + at(1, 0) * sx) * (1 - sy) + (at(0, 1) * (1 - sx) + at(1, 1) * sx) * sy;
}
export const fbm = (u, v, px, py, seed, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { s += a * noise(u, v, px << i, py << i, seed + i); t += a; a *= .5; } return s / t; };
/** Distance to the nearest edge between scattered cells, stretched px:py. */
export function cells(u, v, px, py, seed) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = ((xi + i) % px + px) % px, cy = ((yi + j) % py + py) % py, d = Math.hypot(xi + i + hash(cx, cy, seed) - x, yi + j + hash(cx, cy, seed + 9) - y); if (d < a) { b = a; a = d; id = hash(cx, cy, seed + 5); } else if (d < b) b = d; }
  return [b - a, id];
}
const S = THREE.MathUtils.smoothstep;
// u runs around the trunk, v along it. Each returns [height 0..1, tone, warmth].
const KINDS = {
  // Long ridges that split and rejoin: the furrows are where two stretched noises cross their middle.
  furrowed(u, v) { const w = (fbm(u, v, 4, 4, 1) - .5) * .11, cleft = (px, py, seed) => Math.abs(noise(u + w, v + w * .5, px, py, seed) - .5) * 2, a = S(cleft(11, 3, 2), .01, .4), b = S(cleft(15, 5, 6), 0, .3), fine = fbm(u + w, v, 26, 9, 4), h = a * b * .8 + fine * .32; return [h, .53 + h * .36 + (fine - .5) * .22 + (fbm(u, v, 5, 5, 8) - .5) * .3, fine]; },
  // Tall scaly plates: long furrows wander up the trunk, short cracks break the ridges between them, and each plate is a stack of thin flakes.
  plated(u, v) {
    const w = (fbm(u, v, 4, 5, 11) - .5) * .1, [e, id] = cells(u + w, v + w * .7, 9, 3, 12), furrow = S(e, .02, .3), crack = Math.abs(noise(u, v + w, 7, 13, 15) - .5) * 2, split = 1 - (1 - S(crack, .02, .16)) * S(noise(u, v, 11, 5, 16), .45, .6);
    const flake = fbm(u + w, v, 20, 16, 14), lip = (fbm(u + w, v, 9, 9, 17) * 5) % 1, h = furrow * (.72 + id * .28) * (.55 + .45 * split) * (.86 + lip * .14) + flake * .24;
    return [h, .47 + h * .42 + (id - .5) * .1 + (flake - .5) * .3, id * .6 + flake * .4]; },
  smooth(u, v) { const h = fbm(u, v, 5, 4, 21) * .3 + fbm(u, v, 9, 26, 22) * .28, spot = S(fbm(u, v, 7, 7, 25), .56, .7); return [h, .72 + h * .4 + spot * .14, spot]; },
  fibrous(u, v) { const w = (fbm(u, v, 3, 3, 31) - .5) * .1, a = Math.abs(noise(u + w, v, 26, 3, 32) - .5) * 2, b = fbm(u + w, v, 40, 5, 33), h = a * .65 + b * .4; return [h, .5 + h * .55, b]; },
  birch(u, v) { const lent = S(noise(u, v, 5, 46, 41) * noise(u, v, 9, 40, 42), .42, .56), scar = S(fbm(u, v, 3, 4, 43, 3), .66, .75), peel = fbm(u, v, 6, 18, 44); return [.7 - lent * .4 - scar * .6 + peel * .1, (.86 + peel * .16) * (1 - lent * .62) * (1 - scar * .78), peel * .4]; },
  palm(u, v) { const n = (fbm(u, v, 6, 6, 51) - .5) * .06, ring = ((v + n) * 9) % 1, h = S(ring, 0, .16) * (1 - ring * .55) + fbm(u, v, 30, 9, 52) * .25; return [h, .46 + h * .56, ring]; },
};
/** Paints a bark a few rows per step, so a new species never holds up a frame. Returns { map, normalMap }. */
export function* paintingBark(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const height = new Float32Array(N * N), map = new Uint8Array(N * N * 4), normal = new Uint8Array(N * N * 4), depth = { smooth: 2.2, birch: 2.4, palm: 5, furrowed: 5.5 }[kind] ?? 7;
  for (let y = 0; y < N; y++) { if (y % 12 === 11) yield; for (let x = 0; x < N; x++) { const i = y * N + x, [h, tone, warm] = KINDS[kind](x / N, y / N), t = Math.min(1.12, tone); height[i] = h; map.set([225 * t * (.96 + warm * .06), 225 * t, 225 * t * (1.02 - warm * .1), 255].map((c) => Math.min(255, c)), i * 4); } }
  yield;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (a, b) => height[(b + N) % N * N + (a + N) % N], dx = (at(x - 1, y) - at(x + 1, y)) * depth, dy = (at(x, y - 1) - at(x, y + 1)) * depth, k = 1 / Math.hypot(dx, dy, 1); normal.set([127.5 + 127.5 * dx * k, 127.5 + 127.5 * dy * k, 127.5 + 127.5 * k, 255], (y * N + x) * 4); }
  const texture = (data, space) => { const t = new THREE.DataTexture(data, N, N); t.colorSpace = space; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const made = { map: texture(map, THREE.SRGBColorSpace), normalMap: texture(normal, THREE.NoColorSpace) }; cache.set(kind, made); return made;
}
