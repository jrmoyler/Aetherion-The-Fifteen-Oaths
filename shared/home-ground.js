// The ground homes stand on, apart from everything else about them: the land asks this of every blade of grass.
import { HOME_PLOTS } from './home-plots.generated.js';
import { cultivated } from './estates.js';
import { STANDING } from './standing.generated.js';
export { HOME_PLOTS };
export const FOOT = Object.freeze({ hw: 8, hd: 7, ramp: 4.5, rampW: 2.6 }); // the footing and the step-free ramp before it
/** Inside the footing of a home. */
export const onPlot = (x, z, m = 0) => Math.abs(x) <= FOOT.hw + m && z >= -FOOT.hd - m && z <= FOOT.hd + m;
/** The world point of (lx, lz) in the home standing on plot [x, z, turn, floor], and back. */
export const outOf = ([x, z, ry], lx, lz) => { const s = Math.sin(ry), c = Math.cos(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; };
export const into = ([x, z, ry], wx, wz) => { const s = Math.sin(ry), c = Math.cos(ry), dx = wx - x, dz = wz - z; return [dx * c - dz * s, dx * s + dz * c]; };
const SITES = Object.values(HOME_PLOTS);
/** Is a home's ground, or the yard's, under this point? No camp is pitched and nothing grows there. */
export function homeGround(x, z, m = 0) {
  for (const { yard, plots } of SITES) {
    if (Math.abs(x - yard[0]) > 110 || Math.abs(z - yard[1]) > 110) continue;
    { const [u, v] = into(yard, x, z); if (Math.abs(u) < 5 + m && Math.abs(v) < 5 + m) return true; }
    for (const p of plots) { const [u, v] = into(p, x, z); if (onPlot(u, v, m) || (v > 0 && v < FOOT.hd + p[4] + 1 + m && Math.abs(u) < FOOT.hw)) return true; }
  }
  return false;
}
/** Nothing wild grows here: gardens, wards, approaches, and the ground of homes. */
const cell = (x, z) => Math.floor(x / 40) * 4096 + Math.floor(z / 40), STOOD = new Map(); // what stands in each forty metres
for (const t of STANDING) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = cell(t[0] + i * 40, t[1] + j * 40); if (!STOOD.has(k)) STOOD.set(k, []); STOOD.get(k).push(t); }
/** Under a town, a yard, a dungeon door or a post of the live world. */
export const stoodOn = (x, z) => { const l = STOOD.get(cell(x, z)); if (l) for (const t of l) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < t[2] * t[2]) return true; return false; };
export const cleared = (x, z) => cultivated(x, z) || stoodOn(x, z) || homeGround(x, z, .8);
