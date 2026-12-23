// Pure terrain rasterizer for the minimap and the world map. Runs in a Web Worker
// (terrainWorker.js) or, as a fallback, in idle slices on the main thread.
// Heights come from @shared/terrain.js — the same function the server and world use.
import { heightAt, SEA_LEVEL, noise2 } from '@shared/terrain.js';
import { OATHS } from '@shared/oaths.js';
import { ROUTE_SEGMENTS } from './mapData.js';

export const BIOME_TINT = {
  volcanic: [62, 54, 50], glacial: [196, 205, 212], alpine: [118, 130, 120], coast: [176, 168, 132], canyon: [166, 124, 84],
  cliffs: [160, 152, 120], forest: [72, 96, 52], marsh: [84, 96, 64], meadow: [124, 146, 82], highland: [108, 114, 98],
  badlands: [142, 106, 80], crimson: [112, 58, 52], terraces: [156, 140, 114], plateau: [162, 144, 104], industrial: [92, 92, 88],
};
const CENTERS = OATHS.map((o) => ({ x: o.center[0], z: o.center[1], c: BIOME_TINT[o.biome] || [120, 120, 100] }));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function biomeColor(x, z, out) {
  // domain-warped inverse-distance blend of the three nearest regions -> organic, soft borders
  const wx = x + noise2(x / 520, z / 520) * 260 + noise2(x / 140, z / 140) * 60;
  const wz = z + noise2(x / 520 + 17.3, z / 520 - 9.1) * 260 + noise2(x / 140 + 5, z / 140 + 3) * 60;
  let i1 = 0, i2 = 0, i3 = 0, d1 = Infinity, d2 = Infinity, d3 = Infinity;
  for (let i = 0; i < CENTERS.length; i++) {
    const c = CENTERS[i]; const d = (c.x - wx) ** 2 + (c.z - wz) ** 2;
    if (d < d1) { d3 = d2; i3 = i2; d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d3 = d2; i3 = i2; d2 = d; i2 = i; } else if (d < d3) { d3 = d; i3 = i; }
  }
  const w1 = 1 / (d1 * d1 + 1), w2 = 1 / (d2 * d2 + 1), w3 = 1 / (d3 * d3 + 1); const ws = w1 + w2 + w3;
  const a = CENTERS[i1].c, b = CENTERS[i2].c, c = CENTERS[i3].c;
  for (let k = 0; k < 3; k++) out[k] = (a[k] * w1 + b[k] * w2 + c[k] * w3) / ws;
}

const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) & 1023) / 1023; };

// Metres to the nearest covenant road, looking only at the segments that can touch the sheet.
const roadsNear = (x0, z0, x1, z1, pad) => ROUTE_SEGMENTS.filter(({ a, b }) => Math.max(a[0], b[0]) > x0 - pad && Math.min(a[0], b[0]) < x1 + pad && Math.max(a[1], b[1]) > z0 - pad && Math.min(a[1], b[1]) < z1 + pad)
  .map(({ a, b }) => { const dx = b[0] - a[0], dz = b[1] - a[1]; return { x: a[0], z: a[1], dx, dz, il: 1 / (dx * dx + dz * dz) }; });
function roadDistance(roads, x, z) {
  let best = Infinity;
  for (const r of roads) {
    const t = Math.min(1, Math.max(0, ((x - r.x) * r.dx + (z - r.z) * r.dz) * r.il));
    best = Math.min(best, (x - r.x - r.dx * t) ** 2 + (z - r.z - r.dz * t) ** 2);
  }
  return Math.sqrt(best);
}

const VERGE = 95; // metres of embankment either side of a road
const WATER_LINES = [1.6, 4.2, 8];

/**
 * Rasterize a world rectangle. rect = { minX, maxZ, mpp, w, h, relief?, ink? }
 * Pixel (i, j) centre -> x = minX + (i + .5) * mpp, z = maxZ - (j + .5) * mpp  (north up).
 * Lines and shores are placed by their distance in pixels (height over slope), so they stay smooth when the sheet is enlarged.
 * Returns { rgba: Uint8ClampedArray, heights: Float32Array }.
 */
export function rasterize(rect) {
  const { minX, maxZ, mpp, w, h } = rect;
  const relief = rect.relief ?? (mpp > 6 ? 2.6 : 1.6);
  const W = w + 2, H = h + 2;
  const hs = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const z = maxZ - (j - 0.5) * mpp;
    for (let i = 0; i < W; i++) hs[j * W + i] = heightAt(minX + (i - 0.5) * mpp, z);
  }
  const rgba = new Uint8ClampedArray(w * h * 4);
  const heights = new Float32Array(w * h);
  const roads = rect.ink ? roadsNear(minX, maxZ - h * mpp, minX + w * mpp, maxZ, VERGE) : [];
  const step = mpp > 3 ? 20 : mpp > 1 ? 10 : 5;
  const col = [0, 0, 0];
  // light from the north-west, 40 degrees up
  const lx = -0.6, ly = 0.64, lz = 0.48;
  for (let j = 0; j < h; j++) {
    const z = maxZ - (j + 0.5) * mpp;
    for (let i = 0; i < w; i++) {
      const x = minX + (i + 0.5) * mpp;
      const k = (j + 1) * W + (i + 1);
      const ht = hs[k];
      heights[j * w + i] = ht;
      const n = hash(Math.floor(x / mpp), Math.floor(z / mpp));
      const gx = (hs[k + 1] - hs[k - 1]) / 2, gz = (hs[k - W] - hs[k + W]) / 2; // rise per pixel, east and north
      const rise = Math.max(1e-3, Math.hypot(gx, gz));
      const shore = (ht - SEA_LEVEL) / rise; // pixels inland of the waterline
      const land = Math.min(1, Math.max(0, shore + 0.5));
      let R = 0, G = 0, B = 0;
      if (land < 1) {
        const d = Math.max(0, SEA_LEVEL - ht);
        const t = smooth(0, 26, d);
        let r = 62 + (14 - 62) * t, g = 118 + (32 - 118) * t, b = 128 + (52 - 128) * t;
        if (d < 1.4) { const f = (1 - d / 1.4) * 0.6; r += (150 - r) * f; g += (178 - g) * f; b += (170 - b) * f; }
        if (rect.ink && rise > 0.01) { // water lines that follow the shore, fading out to sea
          for (const band of WATER_LINES) { const f = (0.34 - band * 0.03) * (1 - smooth(0.4, 1.2, Math.abs(d - band) / rise)); r += (190 - r) * f; g += (212 - g) * f; b += (208 - b) * f; }
        }
        const ripple = (n - 0.5) * 6;
        R = r + ripple; G = g + ripple; B = b + ripple;
      }
      if (land > 0) {
        biomeColor(x, z, col);
        let r = col[0], g = col[1], b = col[2];
        // elevation: high ground desaturates toward rock, very high toward snow
        const rock = smooth(70, 135, ht) * 0.45;
        r += (128 - r) * rock; g += (124 - g) * rock; b += (118 - b) * rock;
        const snow = smooth(118, 150, ht);
        r += (232 - r) * snow; g += (236 - g) * snow; b += (238 - b) * snow;
        // beaches
        const beach = (1 - smooth(0.6, 3.2, ht)) * 0.8;
        r += (198 - r) * beach; g += (184 - g) * beach; b += (140 - b) * beach;
        // hillshade from grid gradient
        let lift = relief / mpp, ink = 0;
        if (rect.ink) {
          r += (212 - r) * .3; g += (194 - g) * .3; b += (152 - b) * .3;
          // Steep ground eases off instead of going black, and embankments leave the drawing to the road on top of them.
          lift /= 1 + rise * lift * .7;
          if (roads.length) lift *= .22 + .78 * smooth(14, VERGE, roadDistance(roads, x, z));
          // Contours, dropped where the ground is level or they would crowd into a solid band.
          const level = Math.round(ht / step);
          if (level && rise > step * .004) ink = (level % 5 ? .16 : .32) * (1 - smooth(.4, 1.2, Math.abs(ht - level * step) / rise)) * (1 - smooth(.2, .42, rise / step));
        }
        const dx = gx * lift, dz = gz * lift;
        const nl = Math.hypot(dx, 1, dz);
        const sh = Math.max(0, (-dx * lx + ly - dz * lz) / nl);
        const lit = (0.5 + sh * 0.72 - (1 - 1 / nl) * 0.12 + (n - 0.5) * 0.05) * (1 - ink);
        R += (r * lit + 46 * ink - R) * land; G += (g * lit + 32 * ink - G) * land; B += (b * lit + 18 * ink - B) * land;
      }
      if (rect.ink) { const coast = .78 * (1 - smooth(.5, 1.5, Math.abs(shore))); R += (46 - R) * coast; G += (32 - G) * coast; B += (18 - B) * coast; }
      const o = (j * w + i) * 4;
      rgba[o] = R; rgba[o + 1] = G; rgba[o + 2] = B; rgba[o + 3] = 255;
    }
  }
  return { rgba, heights };
}
