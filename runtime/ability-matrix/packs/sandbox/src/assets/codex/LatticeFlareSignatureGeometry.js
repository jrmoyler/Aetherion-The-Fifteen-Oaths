import { Float32BufferAttribute, LatheGeometry, Matrix4, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Lattice Flare — the cast's own solids (upgrade pass).
 *
 * Kept apart from the generated `LatticeFlareGeometry.js` (pinned byte for
 * byte by tests/pure-rigs.test.mjs). Three shapes, faceted and flat-shaded so
 * the sun breaks them into gilt planes:
 *
 *  - **column** — a six-sided gilt post with three raised collars (where the
 *    lattice struts lock on), a flared foot and a pointed finial. 1 m tall,
 *    shaft radius ≈ 0.1 m; the ability scales it.
 *  - **blade** — one flare petal: a long faceted kite-section blade with a
 *    raised spine, hinged at its foot (origin) and running up +Y for 1 m.
 *    Six of them crown each column and open outward on the bloom.
 *  - **strut** — a four-sided lattice bar from y = 0 to y = 1 with swollen
 *    knuckles at both ends; the ability stretches it between two columns.
 *
 * Every vertex carries `aHeat` (0..1): how close it is to a joint the light
 * runs hottest at (collars, finial, blade tips and spine, strut knuckles).
 */

function jitterOf(x, y, z, salt) {
  const h = Math.sin(Math.round(x * 997) * 12.9898 + Math.round(y * 991) * 78.233 + Math.round(z * 983) * 37.719 + salt * 17.13) * 43758.5453;
  return h - Math.floor(h);
}

/** A faceted lathe [[radius, y], …], lightly jittered, de-indexed, flat-shaded, `aHeat` filled. */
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
    pos.setXYZ(i, x * k, y, z * k);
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

const near = (y, at, w) => Math.max(0, 1 - Math.abs(y - at) / w);

/** A gilt lattice post, 1 m tall, foot buried to y = −0.08, three collars, pointed finial. */
export function createLatticeFlareColumnGeometry() {
  const prof = [
    [0, -0.08], [0.17, -0.08], [0.16, 0.0], [0.12, 0.05], [0.1, 0.1],
    [0.1, 0.28], [0.135, 0.3], [0.135, 0.34], [0.095, 0.36],
    [0.09, 0.56], [0.125, 0.58], [0.125, 0.62], [0.088, 0.64],
    [0.082, 0.84], [0.12, 0.86], [0.12, 0.9], [0.07, 0.92],
    [0.05, 0.96], [0.0, 1.0]
  ];
  const col = facet(prof, 6, 0.06, 1, (y) => Math.max(near(y, 0.32, 0.05), near(y, 0.6, 0.05), near(y, 0.88, 0.05), y > 0.92 ? 1 : 0, y < 0.02 ? 0.5 : 0));
  col.computeBoundingSphere();
  return col;
}

/** One flare petal: a faceted blade, hinge at the origin, 1 m long up +Y, 0.2 m wide, with a spine. */
export function createLatticeFlareBladeGeometry() {
  // A lathe with four segments is a rhombic section; squash it flat and taper it to a point.
  const body = facet(
    [[0, 0], [0.05, 0.02], [0.09, 0.18], [0.1, 0.42], [0.075, 0.7], [0.035, 0.9], [0, 1.0]],
    4,
    0.04,
    3,
    (y) => (y > 0.82 ? 1 : y > 0.55 ? 0.55 : y < 0.06 ? 0.6 : 0.15)
  );
  body.applyMatrix4(new Matrix4().makeScale(1, 1, 0.28));
  // A raised spine running up the outer face, a little hotter than the blade.
  const spine = facet([[0, 0.04], [0.022, 0.06], [0.02, 0.6], [0, 0.86]], 4, 0.05, 4, () => 0.7);
  spine.applyMatrix4(new Matrix4().makeTranslation(0, 0, 0.022));
  const merged = mergeGeometries([body, spine], false);
  body.dispose();
  spine.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** A lattice bar from y = 0 to y = 1, section radius 0.5 (the ability scales it), knuckled ends. */
export function createLatticeFlareStrutGeometry() {
  const bar = facet(
    [[0, -0.02], [0.75, 0.0], [0.85, 0.05], [0.55, 0.1], [0.5, 0.5], [0.55, 0.9], [0.85, 0.95], [0.75, 1.0], [0, 1.02]],
    4,
    0.05,
    5,
    (y) => Math.max(near(y, 0.03, 0.1), near(y, 0.97, 0.1), near(y, 0.5, 0.12) * 0.5)
  );
  bar.computeBoundingSphere();
  return bar;
}
