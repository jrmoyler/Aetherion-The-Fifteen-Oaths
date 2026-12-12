import { BufferGeometry, Float32BufferAttribute, PlaneGeometry } from 'three';

/**
 * Needle Glass — the cast's own glass (upgrade pass).
 *
 * Kept apart from the generated `NeedleGlassGeometry.js` (pinned byte for
 * byte by tests/pure-rigs.test.mjs). Two shapes:
 *
 *  - **prism** — a six-sided glass prism one unit tall along +Y (root at 0,
 *    top at 1) and radius 1. The material narrows its top by a per-instance
 *    `aTaper` in the vertex stage, so the same prism is a section of the long
 *    needle (tapering on into the next), the needle's point (taper 0), or a
 *    standing shard. Flat-shaded. Every vertex carries `aBary`: barycentric
 *    distances to the real facet edges (the quad diagonals and the cap spokes
 *    are masked out), so the shader can light the arrises like cut glass.
 *  - **sheet** — a unit quad in the XZ plane, the carrier for the glass sheet
 *    the needle sweeps across the floor (the shader cuts the swept sector).
 */

const SIDES = 6;

/** The unit glass prism. */
export function createNeedleGlassPrismGeometry() {
  const pos = [];
  const bary = [];
  const ring = (y, radius, turn = 0) => {
    const out = [];
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2 + Math.PI / SIDES + turn;
      out.push([radius * Math.cos(a), y, radius * Math.sin(a)]);
    }
    return out;
  };
  // A scissor cut reflects light in two directions. The narrow bevels
  // at the ends still meet the next section when the needle is extended.
  const rings = [ring(0, 1), ring(.12, 1.28, .14), ring(.62, 1.40, -.24), ring(.88, 1.14, .10), ring(1, 1)];
  const tri = (a, b, c, ba, bb, bc) => {
    pos.push(...a, ...b, ...c);
    bary.push(...ba, ...bb, ...bc);
  };
  const lo = rings[0], hi = rings[rings.length - 1];
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    for (let band = 1; band < rings.length; band++) {
      const a = rings[band - 1], b = rings[band];
      // Mask the tessellation diagonal. Only the bevel and lengthwise
      // arrises should catch a white edge.
      tri(a[i], b[j], a[j], [1, 1, 0], [0, 1, 0], [0, 1, 1]);
      tri(a[i], b[i], b[j], [1, 1, 0], [0, 1, 0], [0, 1, 1]);
    }
    tri([0, 1, 0], hi[j], hi[i], [1, 1, 1], [0, 1, 1], [0, 1, 1]);
    tri([0, 0, 0], lo[i], lo[j], [1, 1, 1], [0, 1, 1], [0, 1, 1]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  // The tiny facets need a broader bevel highlight at the gameplay
  // camera. Keep the masked diagonal well above the shader's edge range.
  geometry.setAttribute('aBary', new Float32BufferAttribute(bary.map((edge) => edge * 0.54), 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A unit quad in the XZ plane (−0.5..0.5) for the swept glass sheet. */
export function createNeedleGlassSheetGeometry() {
  const g = new PlaneGeometry(1, 1, 1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}
