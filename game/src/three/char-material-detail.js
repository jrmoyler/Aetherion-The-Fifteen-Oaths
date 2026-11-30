// Shared procedural detail tile for character materials.
//
// One 256x256 RGBA tile, generated once per page in plain JS (no canvas, also runs in Node and in a worker),
// uploaded once as a mipmapped repeating DataTexture and shared by every character material:
//   R  twill weave height        G  leather / wood grain (pebbled cells, crease lines)
//   B  brushed-metal streaks     A  hammered dents (peened facets)
// 128 is zero height. Shaders sample it in the mesh's rest space (triplanar on medium+, the dominant axis only
// on low) and feed the height to the existing derivative bump and to roughness, so detail stays glued to the
// cloth while the rig animates and has a real metric scale (MATERIAL_CLASSES.detailScale).
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

export const DETAIL_SIZE = 256;

// Small deterministic hash, so the tile is identical on every client and in tests.
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const fade = (t) => t * t * (3 - 2 * t);
/** Value noise that tiles with `period` lattice cells across the tile. */
function tileNoise(u, v, period, seed, periodV = period) {
  const x = u * period, y = v * periodV, xi = Math.floor(x), yi = Math.floor(y), fx = fade(x - xi), fy = fade(y - yi);
  const w = (a) => ((a % period) + period) % period, wv = (a) => ((a % periodV) + periodV) % periodV;
  const a = hash2(w(xi), wv(yi), seed), b = hash2(w(xi + 1), wv(yi), seed), c = hash2(w(xi), wv(yi + 1), seed), d = hash2(w(xi + 1), wv(yi + 1), seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
/** Tileable Worley: [F1, F2] distances in cell units, with one jittered feature point per cell. */
function tileWorley(u, v, cells, seed) {
  const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % cells) + cells) % cells, wy = ((cy % cells) + cells) % cells;
    const px = cx + hash2(wx, wy, seed), py = cy + hash2(wx, wy, seed + 17);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}

/** Height samples in -1..1 for one texel of each channel (exported for tests). */
export function detailSample(u, v) {
  // Twill: 48 threads per tile each way, 2-over-2 under stepping one thread per row.
  const N = 48, tx = u * N, ty = v * N, ix = Math.floor(tx), iy = Math.floor(ty);
  const over = ((ix + iy) & 3) < 2;
  const across = over ? tx - ix : ty - iy;                     // position across the visible yarn
  const along = over ? ty - iy : tx - ix;
  const yarn = Math.sin(Math.PI * across) * (.75 + .25 * Math.sin(Math.PI * along));
  const slub = tileNoise(u, v, 12, 3) - .5;
  const weave = (over ? .55 : .15) * yarn * 1.6 - .35 + slub * .35;
  // Leather: pebbled cells with sunken creases between them, plus fine pores.
  const [f1, f2] = tileWorley(u, v, 22, 5);
  const pebble = Math.min(1, (f2 - f1) * 2.2);
  const pore = tileNoise(u, v, 96, 9) > .78 ? -.35 : 0;
  const grain = pebble * 1.3 - .65 + pore + (tileNoise(u, v, 32, 11) - .5) * .3;
  // Brushed: long streaks along u at many frequencies across v.
  const streak = (tileNoise(u, v, 2, 21, 128) - .5) * 1.1 + (tileNoise(u, v, 3, 23, 64) - .5) * .7 + (tileNoise(u, v, 8, 25) - .5) * .25;
  // Hammered: shallow overlapping peen dents with crisp ridges where they meet.
  const [h1, h2] = tileWorley(u, v, 9, 31);
  const dent = Math.min(1, h1 * 1.25) ** 1.6;
  const hammered = dent * 1.5 - .85 + Math.min(1, (h2 - h1) * 4) * .15 + (tileNoise(u, v, 64, 33) - .5) * .15;
  const c = (x) => Math.max(-1, Math.min(1, x));
  return [c(weave), c(grain), c(streak), c(hammered)];
}

/** Builds the RGBA8 tile. Pure; ~3 ms for 256^2 on a desktop core. */
export function buildDetailField(size = DETAIL_SIZE) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const s = detailSample((x + .5) / size, (y + .5) / size), o = (y * size + x) * 4;
    for (let k = 0; k < 4; k++) data[o + k] = Math.round(127.5 + s[k] * 127.5);
  }
  return data;
}

let shared = null, users = 0;
/** The shared tile texture (created on first use). Pair every call with releaseDetailTexture(). */
export function detailTexture() {
  if (!shared) {
    shared = new DataTexture(buildDetailField(), DETAIL_SIZE, DETAIL_SIZE, RGBAFormat, UnsignedByteType);
    shared.name = 'character-detail';
    shared.wrapS = shared.wrapT = RepeatWrapping;
    shared.magFilter = LinearFilter; shared.minFilter = LinearMipmapLinearFilter;
    shared.generateMipmaps = true; shared.anisotropy = 4; shared.needsUpdate = true;
  }
  users++;
  return shared;
}
/** Drops one reference; the GPU texture goes when the last character material using it is disposed. */
export function releaseDetailTexture() {
  users = Math.max(0, users - 1);
  if (!users && shared) { shared.dispose(); shared = null; }
}
export const detailUsers = () => users;
/** The shared texture for one material, released exactly once when that material is disposed. */
export function bindDetail(material) {
  const texture = detailTexture();
  const release = () => { material.removeEventListener('dispose', release); releaseDetailTexture(); };
  material.addEventListener('dispose', release);
  return texture;
}

/**
 * GLSL: `vec4 cmDetail(vec3 restPos, vec3 restNormal, float metresPerTile)` returns the four channels in -1..1.
 * CM_DETAIL_TAPS 3 blends three planar projections; 1 uses the dominant axis only (low tier).
 * Detail fades out (returns 0) once a tile covers too few pixels to resolve, so distant actors never shimmer.
 */
export const DETAIL_GLSL = /* glsl */`
uniform sampler2D cmDetailTex;
vec4 cmDetail(vec3 p, vec3 n, float scale){
  vec3 q = p / scale;
  vec3 an = abs(n);
  float px = length(fwidth(q)) * 256.;            // texels per pixel
  float lodFade = 1. - smoothstep(3., 12., px);
  if (lodFade <= 0.) return vec4(0.);
#if CM_DETAIL_TAPS > 1
  vec3 w = pow(an, vec3(4.)); w /= (w.x + w.y + w.z + 1e-5);
  vec4 d = texture2D(cmDetailTex, q.zy) * w.x + texture2D(cmDetailTex, q.xz) * w.y + texture2D(cmDetailTex, q.xy) * w.z;
#else
  vec2 uv = an.x > an.y && an.x > an.z ? q.zy : an.y > an.z ? q.xz : q.xy;
  vec4 d = texture2D(cmDetailTex, uv);
#endif
  return (d * 2. - 1.) * lodFade;
}
float cmPick(vec4 d, float ch){ return ch < -.5 ? 0. : ch < .5 ? d.r : ch < 1.5 ? d.g : ch < 2.5 ? d.b : d.a; }
// Screen-derivative bump (three's perturbNormalArb construction) for a height in metres.
vec3 cmBump(vec3 pos, vec3 n, float h){
  vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - grad); }
// Convexity from screen derivatives of the geometric normal: ~0 on flat panels, ->1 on folded edges and rims.
float cmEdge(vec3 n, vec3 p){ return clamp(length(fwidth(n)) / max(length(fwidth(p)) * 90., 1e-4), 0., 1.); }
`;
