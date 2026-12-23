// The drapery chart: how cloth falls, drawn once and worn by every garment.
//
// Cloth pulled tight between two points stands in long tapered ridges that fork, lean on one another and meet in
// narrow valleys. Two tiles hold that: LONG, folds running down a limb or a skirt from where it hangs, and RUCK,
// the short buckles stacked across a sleeve or behind a knee where a joint shortens it. A tile is periodic both
// ways: u is the turn around the limb, v the distance along it (PERIOD metres).
//
// The tiles are sampled on the CPU to displace the garment, so its outline breaks, and on the GPU as a mip-mapped
// gradient, so the same folds are lit per pixel and settle to nothing at a distance instead of shimmering.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from 'three';

export const PERIOD = .64;           // metres of v in one tile
const TURN = .6;                     // metres of u in one tile, for drawing: about one thigh
const W = 192, H = 208;

function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Rounded ridge along a quadratic curve, tapering at both ends; tiles blend by maximum so ridges meet in a V. */
function ridge(tile, { a, b, bow, width, height, side }) {
  const steps = 26, pts = [];
  const nx = -(b[1] - a[1]), ny = b[0] - a[0];
  for (let i = 0; i <= steps; i++) { const t = i / steps, k = 4 * t * (1 - t) * bow; pts.push([a[0] + (b[0] - a[0]) * t + nx * k, a[1] + (b[1] - a[1]) * t + ny * k, t]); }
  const pad = width * 2.4, x0 = Math.min(...pts.map((p) => p[0])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad, y0 = Math.min(...pts.map((p) => p[1])) - pad, y1 = Math.max(...pts.map((p) => p[1])) + pad;
  for (let j = Math.floor(y0 / PERIOD * H); j <= Math.ceil(y1 / PERIOD * H); j++) for (let i = Math.floor(x0 / TURN * W); i <= Math.ceil(x1 / TURN * W); i++) {
    const x = (i + .5) / W * TURN, y = (j + .5) / H * PERIOD; let best = Infinity, t = 0, sign = 1;
    for (let s = 0; s < steps; s++) {
      const p = pts[s], q = pts[s + 1], dx = q[0] - p[0], dy = q[1] - p[1], h = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)));
      const ex = x - p[0] - dx * h, ey = y - p[1] - dy * h, d = ex * ex + ey * ey;
      if (d < best) { best = d; t = p[2] + h / steps; sign = Math.sign(ex * dy - ey * dx) || 1; }
    }
    const taper = Math.sin(Math.PI * Math.min(1, Math.max(0, t * .92 + .04))) ** .55, w = width * (.45 + .55 * taper);
    // One flank falls away steeper than the other: cloth leans over its own fold.
    const d = Math.sqrt(best) / (w * (sign * side > 0 ? .72 : 1.35)); if (d > 1.7) continue;
    const z = height * taper * Math.exp(-d * d * 1.5), at = ((j % H) + H) % H * W + ((i % W) + W) % W;
    tile[at] = Math.max(tile[at], z) + Math.min(tile[at], z) * .12;
  }
}

function drawLong() {
  const tile = new Float32Array(W * H), r = rng(90210);
  // Families of folds fan out from shared anchor points, as they do from a belt, a crotch seam or a shoulder.
  for (let f = 0; f < 9; f++) {
    const x = (f + r() * .8) / 9 * TURN, y = r() * PERIOD, down = r() < .5 ? 1 : -1, lean = (r() - .5) * .7, n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * (.2 + r() * .16) + lean, length = .15 + r() * .24, x0 = x + (i - (n - 1) / 2) * .012;
      ridge(tile, { a: [x0, y], b: [x0 + Math.sin(spread) * length, y + down * Math.cos(spread) * length], bow: (r() - .5) * .22, width: .011 + r() * .012, height: .6 + r() * .4, side: r() < .5 ? -1 : 1 });
    }
  }
  for (let i = 0; i < 16; i++) { const x = r() * TURN, y = r() * PERIOD, a = (r() - .5) * 1.5, l = .05 + r() * .09; ridge(tile, { a: [x, y], b: [x + Math.sin(a) * l, y + Math.cos(a) * l], bow: (r() - .5) * .3, width: .006 + r() * .006, height: .28 + r() * .25, side: r() < .5 ? -1 : 1 }); }
  return tile;
}
function drawRuck() {
  const tile = new Float32Array(W * H), r = rng(4711), rows = 15;
  for (let row = 0; row < rows; row++) {
    const y = (row + (r() - .5) * .35) / rows * PERIOD; let x = r() * TURN; const end = x + TURN * .94;
    while (x < end) {
      const l = .11 + r() * .15, zig = (row % 2 ? 1 : -1) * (.12 + r() * .22);
      ridge(tile, { a: [x, y - zig * l * .5], b: [x + l, y + zig * l * .5], bow: (r() - .35) * .2, width: .0105 + r() * .006, height: .55 + r() * .45, side: r() < .7 ? 1 : -1 });
      x += l * (.72 + r() * .3);
    }
  }
  return tile;
}
/** One soft pass keeps the crests rounded at this resolution, then the tile is centred on its own mean. */
function settle(tile) {
  const out = new Float32Array(tile.length); let sum = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let v = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) v += tile[((j + y + H) % H) * W + (i + x + W) % W] * (x && y ? 1 : x || y ? 2 : 4) / 16;
    out[j * W + i] = v; sum += v;
  }
  sum /= out.length; for (let i = 0; i < out.length; i++) out[i] -= sum;
  return out;
}

let tiles = null;
export function foldTiles() { return tiles ??= { long: settle(drawLong()), ruck: settle(drawRuck()) }; }

/** Fold height (-.3 .. .7) at (turns around, metres along). */
export function sampleFold(tile, u, along) {
  const x = u * W - .5, y = along / PERIOD * H - .5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, w = (k, n) => ((k % n) + n) % n;
  const at = (a, b) => tile[w(b, H) * W + w(a, W)];
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
}

let texture = null;
/** Gradient chart for the GPU: rg = LONG d/du, d/dv, ba = RUCK d/du, d/dv, biased bytes in units of GRADIENT. */
export const GRADIENT = 14;          // heights per turn (u) or per period (v) at full scale
export function foldTexture() {
  if (texture) return texture;
  const { long, ruck } = foldTiles(), data = new Uint8Array(W * H * 4), w = (k, n) => (k + n) % n;
  const put = (at, v) => { data[at] = Math.max(0, Math.min(255, Math.round(127.5 + v / GRADIENT * 127.5))); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) [long, ruck].forEach((tile, k) => {
    put((j * W + i) * 4 + k * 2, (tile[j * W + w(i + 1, W)] - tile[j * W + w(i - 1, W)]) * W / 2);
    put((j * W + i) * 4 + k * 2 + 1, (tile[w(j + 1, H) * W + i] - tile[w(j - 1, H) * W + i]) * H / 2);
  });
  texture = new DataTexture(data, W, H, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true;
  return texture;
}
let heights = null;
/** Height chart: r = LONG, g = RUCK, .3 = mean. */
export function foldHeights() {
  if (heights) return heights;
  const { long, ruck } = foldTiles(), data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = Math.max(0, Math.min(255, Math.round((long[i] + .3) * 255))); data[i * 4 + 1] = Math.max(0, Math.min(255, Math.round((ruck[i] + .3) * 255))); data[i * 4 + 3] = 255; }
  heights = new DataTexture(data, W, H, RGBAFormat);
  heights.wrapS = heights.wrapT = RepeatWrapping; heights.magFilter = LinearFilter; heights.minFilter = LinearMipmapLinearFilter; heights.generateMipmaps = true; heights.needsUpdate = true;
  return heights;
}
