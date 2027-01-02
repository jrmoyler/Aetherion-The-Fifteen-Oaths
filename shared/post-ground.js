// Where a town's posts of work stand (shared/institutions.js). Apart from the words, so that a page can tell the hours
// without fetching what the town owns.
import { propertyOf } from './property.js';
import { GIFTS, piecesOf } from './gifts.js';

/** Where a post may stand, as angle and distance from the arrival stone, first that fits. The way to the shrine stays clear. */
const ANGLES = [-.62, .62, -.3, .3, -.95, .95, -1.35, 1.35, -1.8, 1.8, 2.3, -2.3], RINGS = [19, 23, 27, 15, 31];
export function choosePosts(city, free) {
  const { spawn } = city, out = [], theirs = [...propertyOf(city.oathId), ...GIFTS.flatMap((g) => piecesOf(city.oathId, g.id))]; // what the town owns, or may be given
  const ok = (x, z) => free(x, z) && out.every((p) => Math.hypot(p.x - x, p.z - z) > 11) && Math.hypot(city.shrine.x - x, city.shrine.z - z) > 8 && city.npcs.every((n) => Math.hypot(n.x - x, n.z - z) > 6) && theirs.every((e) => Math.hypot(e.x - x, e.z - z) > 3.6);
  for (const r of RINGS) for (const a of ANGLES) {
    if (out.length === 3) return out;
    const yaw = spawn.ry + Math.PI + a, x = spawn.x + Math.sin(yaw) * r, z = spawn.z + Math.cos(yaw) * r;
    if (ok(x, z)) out.push({ x, z, ry: Math.atan2(spawn.x - x, spawn.z - z) });
  }
  return out;
}
/** Where a watchman is on the round of these points at time t (seconds): a walk, and a halt at each. */
export function round(points, t, out = {}) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q.x - p.x, q.z - p.z) / 1.15 + 9; }), all = legs.reduce((a, b) => a + b, 0); let k = ((t % all) + all) % all, i = 0;
  while (k >= legs[i]) k -= legs[i++];
  const p = points[i], q = points[(i + 1) % points.length], f = Math.max(0, (k - 9) / (legs[i] - 9)); out.x = p.x + (q.x - p.x) * f; out.z = p.z + (q.z - p.z) * f; out.halt = f === 0; return out;
}
