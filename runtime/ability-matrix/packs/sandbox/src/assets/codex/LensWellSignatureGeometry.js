import { CylinderGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Lens Well — the cast's own solids (upgrade pass).
 *
 * Kept apart from the generated `LensWellGeometry.js` (pinned byte for byte by
 * tests/pure-rigs.test.mjs). Faceted and flat-shaded so the sun breaks them
 * into crystal planes:
 *
 *  - **lens** — a low faceted convex lens set in a raised bezel lip: radius 1,
 *    apex at y = 1 (the ability squashes it to a shallow dome), buried skirt
 *    down to y = −0.3. Twelve facets round, five tiers up.
 *  - **shard** — one bezel crystal: an irregular six-sided prism with a
 *    pointed termination and a smaller twin grown off its flank. 1 m tall,
 *    radius ≈ 0.16 m, foot at the origin.
 *  - **column** — an open twelve-sided tube from y = 0 to y = 1, radius 1, with
 *    many rings so its shader can ripple and twist it (the column of glare).
 *
 * Lens and shard vertices carry `aHeat` (0..1): how close a vertex is to a
 * facet seam or tip the stored light runs out of.
 */

function jitterOf(x, y, z, salt) {
  const h = Math.sin(Math.round(x * 997) * 12.9898 + Math.round(y * 991) * 78.233 + Math.round(z * 983) * 37.719 + salt * 17.13) * 43758.5453;
  return h - Math.floor(h);
}

function facet(profile, segments, rough, salt, heatOf) {
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-5) continue;
    const k = 1 + (jitterOf(x, y, z, salt) - 0.5) * 2 * rough;
    pos.setXYZ(i, x * k, y + (jitterOf(z, x, y, salt + 3) - 0.5) * rough * 0.4, z * k);
  }
  const flat = g.toNonIndexed();
  g.dispose();
  const p = flat.getAttribute('position');
  const heat = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) heat[i] = heatOf(p.getY(i), Math.hypot(p.getX(i), p.getZ(i)));
  flat.setAttribute('aHeat', new Float32BufferAttribute(heat, 1));
  flat.deleteAttribute('uv');
  flat.deleteAttribute('normal');
  flat.computeVertexNormals();
  return flat;
}

/** The floor lens: radius 1 at the lip, apex y = 1, skirt buried to y = −0.3. */
export function createLensWellLensGeometry() {
  const lens = facet(
    [[0, 1.0], [0.24, 0.95], [0.46, 0.82], [0.66, 0.62], [0.82, 0.38], [0.92, 0.18], [0.96, 0.12], [1.06, 0.16], [1.12, 0.08], [1.1, -0.3], [0, -0.3]],
    12,
    0.05,
    7,
    (y, r) => (r > 0.93 ? 0.75 : y > 0.97 ? 1 : Math.max(0, 1 - Math.abs(r - 0.46) / 0.05) * 0.5 + Math.max(0, 1 - Math.abs(r - 0.82) / 0.05) * 0.5)
  );
  lens.computeBoundingSphere();
  return lens;
}

/** One bezel crystal: 1 m tall, foot at the origin, with a twin off its flank. */
export function createLensWellShardGeometry() {
  const main = facet(
    [[0, -0.12], [0.13, -0.1], [0.16, 0.08], [0.15, 0.5], [0.14, 0.7], [0.09, 0.84], [0, 1.0]],
    6,
    0.1,
    11,
    (y) => (y > 0.82 ? 1 : y < 0.05 ? 0.45 : 0.08)
  );
  const twin = facet([[0, -0.04], [0.07, 0.0], [0.08, 0.22], [0.05, 0.34], [0, 0.44]], 6, 0.12, 12, (y) => (y > 0.32 ? 0.9 : 0.1));
  twin.applyMatrix4(new Matrix4().makeRotationZ(-0.55).setPosition(0.1, 0.12, 0.03));
  const merged = mergeGeometries([main, twin], false);
  main.dispose();
  twin.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** The column carrier: an open tube, radius 1, y 0..1, dense in height for its ripple. */
export function createLensWellColumnGeometry() {
  const g = new CylinderGeometry(1, 1, 1, 12, 40, true);
  g.translate(0, 0.5, 0);
  g.computeBoundingSphere();
  return g;
}
