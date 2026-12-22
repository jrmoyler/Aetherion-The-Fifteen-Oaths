// Pen-and-ink country drawn over the surveyed ground: peaks, trees, reeds, mesas. One mark per cell of a fixed
// world grid, so marks stay put while the map pans and thin out evenly as it zooms away.
import { heightAt, SEA_LEVEL } from '@shared/terrain.js';
import { OATHS, SANCTUARY } from '@shared/oaths.js';
import { ROUTE_SEGMENTS } from './mapData.js';

const KIND = {
  volcanic: 'cone', glacial: 'shard', alpine: 'pine', coast: 'tuft', canyon: 'mesa', cliffs: 'tuft', forest: 'pine', marsh: 'reed',
  meadow: 'tree', highland: 'pine', badlands: 'mesa', crimson: 'mesa', terraces: 'mesa', plateau: 'tuft', industrial: 'tuft',
};
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 4095) / 4096; };
const nearRoad = (x, z, d) => ROUTE_SEGMENTS.some(({ a, b }) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < d;
});

const cells = new Map();
/** The mark that stands in grid cell (i, j), or null where water, a road or a sanctuary leaves no room. */
export function markAt(i, j, cell) {
  const key = `${cell}:${i}:${j}`;
  if (cells.has(key)) return cells.get(key);
  const x = (i + .18 + hash(i, j) * .64) * cell, z = (j + .18 + hash(i + 71, j - 13) * .64) * cell, y = heightAt(x, z);
  let mark = null;
  if (y > SEA_LEVEL + 3) {
    const home = OATHS.reduce((best, o) => { const d = Math.hypot(o.center[0] - x, o.center[1] - z); return d < best.d ? { d, o } : best; }, { d: Infinity });
    const steep = Math.hypot(heightAt(x + 24, z) - y, heightAt(x, z + 24) - y) / 24;
    if (home.d > SANCTUARY.plazaRadius + 70 && !nearRoad(x, z, 42) && hash(i - 5, j + 31) < .72) mark = { x, z, kind: y > 74 || steep > .55 ? 'peak' : KIND[home.o.biome] ?? 'tuft', size: .8 + hash(i + 3, j + 9) * .5 + (y > 74 ? Math.min(.7, (y - 74) / 90) : 0) };
  }
  if (cells.size > 9000) cells.clear();
  cells.set(key, mark); return mark;
}

const DRAW = {
  peak(g, s) { g.beginPath(); g.moveTo(-s, s * .5); g.lineTo(-s * .12, -s * .9); g.lineTo(s * .95, s * .5); g.fill(); g.stroke(); g.beginPath(); for (let k = 0; k < 4; k++) { const t = k / 4; g.moveTo(-s * .12 + t * s * .95, -s * .8 + t * s * 1.2); g.lineTo(-s * .16 + t * s * .5, -s * .2 + t * s * .7); } g.stroke(); },
  cone(g, s) { g.beginPath(); g.moveTo(-s * .8, s * .45); g.lineTo(-s * .24, -s * .45); g.quadraticCurveTo(0, -s * .25, s * .24, -s * .45); g.lineTo(s * .8, s * .45); g.fill(); g.stroke(); },
  shard(g, s) { for (const [x, k] of [[-.4, .6], [.05, 1], [.48, .5]]) { g.beginPath(); g.moveTo((x - .2) * s, s * .4); g.lineTo(x * s, (.4 - k) * s); g.lineTo((x + .2) * s, s * .4); g.fill(); g.stroke(); } },
  pine(g, s) { for (const [x, y, k] of [[-.55, .1, .7], [.5, .16, .62], [0, .34, .9]]) { g.beginPath(); g.moveTo((x - .3 * k) * s, y * s); g.lineTo(x * s, (y - k) * s); g.lineTo((x + .3 * k) * s, y * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x * s, y * s); g.lineTo(x * s, (y + .16) * s); g.stroke(); } },
  tree(g, s) { for (const [x, y, k] of [[-.42, .02, .3], [.34, .12, .34]]) { g.beginPath(); g.arc(x * s, (y - .3) * s, k * s, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x * s, (y - .3 + k) * s); g.lineTo(x * s, (y + .26) * s); g.stroke(); } },
  reed(g, s) { g.beginPath(); for (const x of [-.4, -.2, 0, .2, .4]) { g.moveTo(x * s, s * .3); g.quadraticCurveTo(x * s, -s * .1, (x + x * .5) * s, -s * (.5 - Math.abs(x) * .5)); } g.moveTo(-s * .6, s * .36); g.lineTo(s * .6, s * .36); g.stroke(); },
  mesa(g, s) { g.beginPath(); g.moveTo(-s * .85, s * .4); g.lineTo(-s * .55, -s * .35); g.lineTo(s * .4, -s * .42); g.lineTo(s * .8, s * .4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-s * .2, -s * .3); g.lineTo(-s * .26, s * .3); g.moveTo(s * .2, -s * .32); g.lineTo(s * .26, s * .28); g.stroke(); },
  tuft(g, s) { g.beginPath(); for (const x of [-.24, 0, .24]) { g.moveTo(x * s * .5, s * .2); g.lineTo(x * s * 1.5, -s * .25); } g.stroke(); },
};

/** Draw every mark in view. toScreen maps world metres to css pixels; s is pixels per metre. */
export function drawMarks(g, toScreen, toWorld, vw, vh, s) {
  let cell = 90; while (cell * s < 30) cell *= 2;
  const [x0, z1] = toWorld(-30, -30), [x1, z0] = toWorld(vw + 30, vh + 30), size = Math.max(7, Math.min(19, cell * s * .24));
  g.save(); g.lineWidth = 1; g.lineJoin = 'round'; g.strokeStyle = 'rgba(52,38,22,.72)'; g.fillStyle = 'rgba(226,209,170,.6)';
  for (let j = Math.floor(z1 / cell); j >= Math.floor(z0 / cell); j--) for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) {
    const m = markAt(i, j, cell); if (!m) continue;
    const [x, y] = toScreen(m.x, m.z); g.save(); g.translate(x, y); DRAW[m.kind](g, size * m.size); g.restore();
  }
  g.restore();
}
