// Baked per-vertex occlusion for code-built costumes (sheet costumes, fitted field garments).
//
// Costumes are layered shells: belts over tunics, plates over padding, collars over necks. A layer that sits
// a few centimetres in front of a surface shades it. For every vertex we count the costume vertices that lie
// in its upper hemisphere within `radius`, weighted by cosine and distance: a cheap bent-cone occlusion that
// survives gameplay distance (it is low frequency) where screen-derivative cavity would not. Baked once per
// cached geometry, in rest space, on first draw (material.onBeforeRender), so no build code changes.
import { BufferAttribute } from 'three';

/**
 * @param {ArrayLike<number>} P positions xyz, {ArrayLike<number>} N normals xyz (rest space, metres)
 * @returns {Float32Array} occlusion 0 (open) .. 1 (fully covered) per vertex
 */
export function bakeOcclusion(P, N, { radius = .05, minDist = .004, strength = 1 } = {}) {
  const n = P.length / 3, cell = radius, inv = 1 / cell, grid = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let i = 0; i < n; i++) {
    const k = key(Math.floor(P[i * 3] * inv), Math.floor(P[i * 3 + 1] * inv), Math.floor(P[i * 3 + 2] * inv));
    let list = grid.get(k); if (!list) grid.set(k, list = []); list.push(i);
  }
  const out = new Float32Array(n), r2 = radius * radius;
  for (let i = 0; i < n; i++) {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    const cx = Math.floor(px * inv), cy = Math.floor(py * inv), cz = Math.floor(pz * inv);
    let occ = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = grid.get(key(cx + a, cy + b, cz + c)); if (!list) continue;
      for (const j of list) {
        const dx = P[j * 3] - px, dy = P[j * 3 + 1] - py, dz = P[j * 3 + 2] - pz, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r2 || d2 < minDist * minDist) continue;
        const d = Math.sqrt(d2), cos = (dx * nx + dy * ny + dz * nz) / d;
        if (cos < .25) continue;
        // an occluder facing back at us (another layer's underside) counts fully, a coplanar neighbour does not
        const facing = Math.max(0, -(N[j * 3] * nx + N[j * 3 + 1] * ny + N[j * 3 + 2] * nz)) * .5 + .5;
        occ += cos * (1 - d / radius) * facing;
      }
    }
    out[i] = Math.min(1, (occ / 32) * strength);
  }
  // one smoothing pass over the same neighbourhood is unnecessary: the kernel is already wide; soften the curve
  for (let i = 0; i < n; i++) out[i] = 1 - Math.exp(-out[i] * 2.2);
  return out;
}

const baked = new WeakMap();
/** Adds a `cmAo` vertex attribute to a geometry once (idempotent, cached per geometry). */
export function ensureOcclusion(geometry) {
  if (!geometry || baked.has(geometry) || geometry.attributes.cmAo) return;
  baked.set(geometry, true);
  const { position, normal } = geometry.attributes;
  if (!position || !normal) return;
  const ao = bakeOcclusion(position.array, normal.array);
  geometry.setAttribute('cmAo', new BufferAttribute(ao, 1));
}
