// The additive shell of a weapon as one geometry: sheath ribbons along the edge, motes, arcs and orbiting glyphs.
// All motion happens in forgeFx's vertex shader; this only lays out quads. Attributes: position, normal (lean /
// orbit axis), aFx (corner.xy, kind, seed), aFx2 (size, along, speed, radius).
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { seeded } from './geometry.js';

const TIER_MOTES = [0, .28, .6, 1, 1.3];
/**
 * @param fx    the kind builder's description { paths, arcs, glyphs, motes, budget }
 * @param o.tier 0..4 rarity; o.lod 1|2; o.key cache/seed text
 * @returns BufferGeometry or null when there is nothing to draw
 */
export function shellGeometry(fx, { tier = 0, lod = 1, key = 'fx' } = {}) {
  if (tier <= 0) return null;
  const rnd = seeded(key), P = [], N = [], A = [], B = [], I = [];
  let count = 0;
  const vert = (p, n, cx, cy, kind, seed, size, along, speed = 0, radius = 0) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); A.push(cx, cy, kind, seed); B.push(size, along, speed, radius); return count++; };
  const quad = (p, n, kind, seed, size, along, speed, radius) => {
    const a = vert(p, n, -1, -1, kind, seed, size, along, speed, radius), b = vert(p, n, 1, -1, kind, seed, size, along, speed, radius), c = vert(p, n, 1, 1, kind, seed, size, along, speed, radius), d = vert(p, n, -1, 1, kind, seed, size, along, speed, radius);
    I.push(a, b, c, a, c, d);
  };
  const budget = fx.budget ?? {}, far = lod !== 1;
  // sheath: full edge ribbon from tier 2 (Rare) upward; tier 1 (Uncommon) stays clean with sparse motes only
  if (tier >= 2 && budget.sheath > 0) for (const path of fx.paths) {
    const pts = path.points, n = pts.length, half = path.half + budget.sheath * .5, seed = rnd();
    for (const across of far ? [0] : [0, 1]) {
      const start = count;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
        const lean = across ? [0, 0, 1] : [-ty, tx, 0], w = across ? half * .45 : half;
        for (const side of [-1, 1]) vert([pts[i][0] + lean[0] * w * side, pts[i][1] + lean[1] * w * side, pts[i][2] + lean[2] * w * side], [lean[0] * side, lean[1] * side, lean[2] * side], side, 0, 0, seed + across * .37, half, i / (n - 1));
      }
      for (let i = 0; i < n - 1; i++) { const a = start + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const rawMotes = Math.round((budget.motes ?? 0) * TIER_MOTES[tier] * (far ? .5 : 1));
  const motes = tier === 1 && !far && (budget.motes ?? 0) > 0 ? Math.max(2, rawMotes) : rawMotes;
  for (const zone of fx.motes) for (let i = 0; i < motes; i++) {
    const t = rnd(), a = rnd() * Math.PI * 2, r = zone.r * Math.sqrt(rnd());
    quad([zone.from[0] + (zone.to[0] - zone.from[0]) * t + Math.cos(a) * r, zone.from[1] + (zone.to[1] - zone.from[1]) * t, zone.from[2] + (zone.to[2] - zone.from[2]) * t + Math.sin(a) * r], [0, 1, 0], 1, rnd(), .007 + rnd() * .008, t, .6 + rnd() * 1.2, zone.r * (1 + rnd()));
  }
  if (!far && tier >= 2) for (const [from, to] of fx.arcs.slice(0, budget.arcs ?? 0)) {
    const seg = 7, seed = rnd(), start = count;
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]; vert(p, [0, 1, 0], -1, 0, 2, seed, .0045, t); vert(p, [0, 1, 0], 1, 0, 2, seed, .0045, t); }
    for (let i = 0; i < seg; i++) { const a = start + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  // glyphs: the element's own at rare and up, and a rune ring for every legendary
  const glyphs = fx.glyphs && !far ? (tier >= 4 ? Math.max(8, budget.glyphs ?? 0) : tier >= 2 ? budget.glyphs ?? 0 : 0) : 0;
  if (glyphs) {
    const g = fx.glyphs, length = Math.hypot(...g.normal);
    const axis = length > 1e-6 ? g.normal.map(v => v / length) : [0, 1, 0];
    for (let i = 0; i < glyphs; i++) quad(g.centre, axis, 3, i / glyphs, .014, 0, tier >= 4 ? .9 : .5, g.radius);
  }
  if (!count) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(P, 3)); geometry.setAttribute('normal', new Float32BufferAttribute(N, 3));
  geometry.setAttribute('aFx', new Float32BufferAttribute(A, 4)); geometry.setAttribute('aFx2', new Float32BufferAttribute(B, 4));
  geometry.setIndex(I); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += .35; // the shader moves motes and glyphs outward
  return geometry;
}
