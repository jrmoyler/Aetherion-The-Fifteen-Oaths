import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three';

/**
 * Late Bolt — the cast's own bolts and dials (upgrade pass).
 *
 * Kept apart from the generated `LateBoltGeometry.js` (pinned byte for byte by
 * tests/pure-rigs.test.mjs). Two shapes:
 *
 *  - **bolt** — a heavy crossbow quarrel, 1 m long along +Y with its centre on
 *    the origin, point at +Y: a square bodkin head (four flat faces), a socket
 *    collar, a shaft ringed by four raised graduation bands (the ticks of a
 *    clock), and three flat fletching vanes cut like clock hands at the tail.
 *    Every vertex carries `aHeat` (0..1): the bodkin's edges and point, the
 *    graduation bands and the vane tips, where the trapped light gathers. The
 *    material turns it into the glowing seams; the rest is dark lit bronze.
 *  - **dial** — a unit disc in the XZ plane (radius 1), the carrier for the
 *    clock-face shader (filled face, ticks, an elapsed-time wedge and a hand).
 */

/** Append one lathe (made flat-shaded) into the running arrays, heat from its local y. */
function addLathe(out, profile, segments, phase, heatOf) {
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments, phase);
  const flat = g.toNonIndexed();
  g.dispose();
  const p = flat.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    out.pos.push(x, y, z);
    out.heat.push(heatOf(y, Math.hypot(x, z)));
  }
  flat.dispose();
}

/** Append a flat vane (a thin quad slab) in the plane of angle `a` round +Y. */
function addVane(out, a, y0, y1, r0, r1, sweepBack, thick) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  // In the vane's own frame: u radial, v up (y), w thickness across.
  const corners = [
    [r0, y0], // root, tail
    [r1, y0 + sweepBack], // tip, tail (cut back like a clock hand's tail)
    [r1 * 0.55, y1], // tip, leading — tapered toward the shaft
    [r0, y1] // root, leading
  ];
  const P = (u, v, w) => [u * c - w * s, v, u * s + w * c];
  const faces = [];
  const front = corners.map(([u, v]) => P(u, v, thick));
  const back = corners.map(([u, v]) => P(u, v, -thick));
  faces.push([front[0], front[1], front[2]], [front[0], front[2], front[3]]);
  faces.push([back[0], back[2], back[1]], [back[0], back[3], back[2]]);
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    faces.push([front[k], back[k], back[n]], [front[k], back[n], front[n]]);
  }
  for (const tri of faces) {
    for (const v of tri) {
      out.pos.push(v[0], v[1], v[2]);
      const radial = Math.hypot(v[0], v[2]);
      out.heat.push(radial > r1 * 0.85 ? 0.55 : 0);
    }
  }
}

/** The quarrel: 1 m long along +Y, centred, point at +Y. */
export function createLateBoltBoltGeometry() {
  const out = { pos: [], heat: [] };
  // Shaft with four raised graduation bands — the clock's ticks — and a collar.
  const R = 0.045;
  const bands = [-0.18, -0.06, 0.06, 0.18];
  const shaft = [[0, -0.5], [R * 0.9, -0.5], [R, -0.46]];
  for (const b of bands) shaft.push([R, b - 0.016], [R * 1.3, b - 0.009], [R * 1.3, b + 0.009], [R, b + 0.016]);
  shaft.push([R, 0.27], [R * 1.7, 0.28], [R * 1.7, 0.31], [R * 1.1, 0.32], [0, 0.32]);
  addLathe(out, shaft, 10, 0, (y, r) => (r > R * 1.2 && y < 0.25 ? 0.6 : r > R * 1.6 ? 0.35 : 0));
  // The bodkin: a square, four-faced point, widest just past the socket.
  addLathe(
    out,
    [[0, 0.3], [0.085, 0.33], [0.105, 0.37], [0.07, 0.43], [0.035, 0.47], [0, 0.5]],
    4,
    Math.PI / 4,
    (y, r) => (y > 0.455 ? 1 : r > 0.095 ? 0.6 : 0.04)
  );
  // Three fletching vanes cut like clock hands.
  for (let k = 0; k < 3; k++) addVane(out, (k / 3) * Math.PI * 2, -0.5, -0.27, R * 0.8, 0.115, 0.04, 0.008);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(out.pos, 3));
  geometry.setAttribute('aHeat', new Float32BufferAttribute(out.heat, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A unit disc in the XZ plane for the clock-face shader (uv = position.xz). */
export function createLateBoltDialGeometry() {
  const SEG = 64;
  const pos = [];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2;
    const a1 = ((i + 1) / SEG) * Math.PI * 2;
    pos.push(0, 0, 0, Math.cos(a1), 0, Math.sin(a1), Math.cos(a0), 0, Math.sin(a0));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
