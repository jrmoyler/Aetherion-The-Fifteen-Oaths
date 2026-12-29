import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, LatheGeometry, TubeGeometry, Vector2, Vector3 } from 'three';

/** A drop of light drawn out to two points: a unit half-width and half-length along `axis`, round at the waist. */
export function sliver(axis = 'y', sides = 14, rows = 10) {
  const line = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return new Vector2(Math.max(1e-4, Math.sin(Math.PI * t) ** 1.35), t * 2 - 1); });
  const g = new LatheGeometry(line, sides); if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2); return g;
}

/** A broken splinter of stone or ice: uneven six-sided, its ends snapped at different heights. `seed` picks the break. */
export function splinter(seed = 1) {
  const R = (i) => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); }, at = (k, h, q) => { const a = k * Math.PI / 3 + R(k) * .5, r = q * (.75 + .4 * R(k + 9)); return [Math.cos(a) * r, h + (R(k + 21) - .5) * .28, Math.sin(a) * r]; };
  const rings = [[-.55, .7], [.1, 1], [.55, .72]].map(([h, q], n) => Array.from({ length: 6 }, (_, k) => at(k + n * .001, h, q))), foot = [.1, -1, 0], tip = [-.12, 1, .08], P = [];
  for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; P.push(...foot, ...rings[0][k], ...rings[0][n], ...rings[2][k], ...tip, ...rings[2][n]); for (let j = 0; j < 2; j++) P.push(...rings[j][k], ...rings[j + 1][k], ...rings[j][n], ...rings[j][n], ...rings[j + 1][k], ...rings[j + 1][n]); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

/** A stroke of lightning from the ground up: it wanders, thins and never repeats. */
export function stroke(height, spread, seed = 1, radius = .022) {
  const R = (i) => { const v = Math.sin(i * 78.233 + seed * 37.719) * 43758.5453; return v - Math.floor(v) - .5; }, points = []; let x = 0, z = 0;
  for (let i = 0; i <= 16; i++) { points.push(new Vector3(x, i / 16 * height, z)); x += R(i) * spread - x * .12; z += R(i + 40) * spread - z * .12; }
  const curve = new CatmullRomCurve3(points, false, 'catmullrom', .08), g = new TubeGeometry(curve, 64, radius, 5), p = g.attributes.position, c = new Vector3();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 6) / 64; curve.getPointAt(Math.min(1, t), c); const k = 1 - .75 * t; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); }
  return g;
}

/** The trail of a cut: a curved blade of light, broad behind the edge and drawn out to nothing at both ends. */
export function crescent(radius, width, arc, seg = 72) {
  const P = [], I = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, a = t * arc, w = width * Math.sin(Math.PI * t ** 1.6) ** .8; for (const [r, z] of [[radius, 0], [radius - w * .5, w * .1], [radius - w, 0]]) P.push(Math.cos(a) * r, Math.sin(a) * r, z); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const q = i * 3 + j; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
