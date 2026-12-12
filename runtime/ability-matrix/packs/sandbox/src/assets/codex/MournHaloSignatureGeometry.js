import { BoxGeometry, BufferAttribute, CylinderGeometry, LatheGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * MournHalo — the cast's own signature geometry, kept out of the generated
 * `MournHaloGeometry.js` (which is pinned byte for byte by tests/pure-rigs.test.mjs).
 *
 *   segment — one link of the mourning crown, in metres at scale 1: a wrought
 *             band block one unit long along X (the ability stretches it along
 *             the ring's tangent), a top and bottom rail, a square candle spike
 *             with a wick cup on top, and two thorns hanging under it. Local +Z
 *             faces the ring's centre. `aGlow` marks what carries the ember
 *             (the spike's upper half, the cup, the top rail); everything else
 *             is dark lit iron.
 *   flame   — a candle flame, a teardrop one unit tall and one unit wide at its
 *             belly, base at the origin.
 */

/** Strip a part down to position + normal and tag how much of it may glow. */
function tag(geometry, glow) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.getAttribute('position').count;
  g.setAttribute('aGlow', new BufferAttribute(new Float32Array(n).fill(glow), 1));
  return g;
}

/** Glow per vertex from a function of its position. */
function tagBy(geometry, fn) {
  const g = tag(geometry, 0);
  const pos = g.getAttribute('position');
  const glow = g.getAttribute('aGlow');
  for (let i = 0; i < pos.count; i++) glow.setX(i, fn(pos.getX(i), pos.getY(i), pos.getZ(i)));
  return g;
}

/** Height of the wick cup's rim above the band's centre line, metres at scale 1. */
export const MOURN_WICK_HEIGHT = 0.6;

export function createMournHaloSegmentGeometry() {
  const parts = [];
  // The band: a deep wrought block with a proud rail above and below.
  parts.push(tag(new BoxGeometry(1.02, 0.24, 0.12), 0));
  parts.push(tag(new BoxGeometry(1.02, 0.045, 0.19).translate(0, 0.135, 0), 0.55));
  parts.push(tag(new BoxGeometry(1.02, 0.045, 0.17).translate(0, -0.135, 0), 0));
  // A raised boss on the outer face, so the band is not a plain strip.
  parts.push(tag(new BoxGeometry(0.22, 0.14, 0.05).translate(0, 0, -0.08), 0));
  // The candle spike: square, tapering, standing on the top rail.
  const spike = new CylinderGeometry(0.014, 0.055, 0.4, 4, 1).rotateY(Math.PI / 4).translate(0, 0.157 + 0.2, 0);
  parts.push(tagBy(spike, (_x, y) => Math.max(0, Math.min(1, (y - 0.3) / 0.25))));
  // The wick cup.
  parts.push(tag(new CylinderGeometry(0.07, 0.035, 0.06, 6, 1).translate(0, MOURN_WICK_HEIGHT - 0.03, 0), 1));
  // Two thorns hanging under the band.
  for (const x of [-0.3, 0.3]) {
    const thorn = new CylinderGeometry(0.035, 0.002, 0.24, 4, 1).rotateY(Math.PI / 4).rotateZ(Math.PI).translate(x, -0.157 - 0.12, 0);
    parts.push(tag(thorn, 0));
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

export function createMournHaloFlameGeometry() {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // Round belly low down, drawn to a point at the top.
    const r = 0.5 * (t < 0.3 ? Math.sin((t / 0.3) * Math.PI * 0.5) : Math.pow(Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5), 1.3));
    pts.push(new Vector2(Math.max(0.0001, r), t));
  }
  const g = new LatheGeometry(pts, 12);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
