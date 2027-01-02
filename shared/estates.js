import { terrace, inWard } from './ward-plan.js';
import { onApproach } from './road-approaches.js';
// Surveyed outside the authored sanctuary collision bounds. Metres, Y up.
export const ESTATES = [
  { id: 'maple', oath: 'oath-13', label: 'The Empty Approach', x: 1410, y: 31.05, z: 45 },
  { id: 'sun', oath: 'oath-09', label: 'Heliotrope Gardens', x: 100, y: 24.66, z: 340 },
];

export function estateGround(x, z, elevation) {
  for (const site of ESTATES) {
    const dx = Math.abs(x - site.x);
    if (dx > 48) continue;
    const edge = Math.max(dx - 24, Math.abs(z - site.z) - 43);
    if (edge >= 24) continue;
    const t = Math.max(0, edge / 24);
    return site.y + (elevation - site.y) * (t*t*(3-2*t));
  }
  return terrace(x,z,elevation);
}

/** The war grounds (shared/wars.js): no tree or boulder there, so that the routes are what their plan says. */
export const WAR_FIELDS = Object.freeze([[840, -1165, 82], [1150, 855, 78], [-1925, -240, 80]]);
export const openField = (x, z) => WAR_FIELDS.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r);
const keepYard = (x, z) => (x - 840) ** 2 + (z + 1183) ** 2 < 27 * 27; // Hourglass Keep is paved

export function cultivated(x, z) {
  return keepYard(x,z) || inWard(x,z) || onApproach(x,z) || ESTATES.some(p => Math.abs(x-p.x) < 17 && Math.abs(z-p.z) < 39);
}
