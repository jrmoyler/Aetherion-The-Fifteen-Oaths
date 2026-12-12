import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three';

/**
 * Ley Whip's own solids, authored in code (cast-local; the generated
 * `LeyWhipGeometry.js` is pinned by the rig tests and is not touched).
 *
 *   - the **cord**: a tapered tube of `WHIP_RINGS` rings × `WHIP_SIDES`
 *     sides. Its positions and normals are rewritten every frame by the
 *     ability from the whip's curve (no allocation: the buffers are made once
 *     here). `uv.x` runs 0 at the handle to 1 at the tip, `uv.y` round the
 *     cord, so the shader can braid seams and run pulses down it.
 *   - the **slab**: a heaved plate of floor stone, an irregular seven-sided
 *     outline extruded to unit thickness, with a chipped top. `aKind` per
 *     vertex: 0 the weathered top, 1 a freshly broken edge (lit by the ley
 *     light coming up out of the crack), 2 the underside.
 */

export const WHIP_RINGS = 72;
export const WHIP_SIDES = 10;

/** The cord: buffers sized once; the ability writes the curve into them. */
export function createLeyWhipCordGeometry() {
  const count = WHIP_RINGS * WHIP_SIDES;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new BufferAttribute(new Float32Array(count * 3), 3);
  const uv = new Float32Array(count * 2);
  for (let r = 0; r < WHIP_RINGS; r++) {
    for (let k = 0; k < WHIP_SIDES; k++) {
      const i = r * WHIP_SIDES + k;
      uv[i * 2] = r / (WHIP_RINGS - 1);
      uv[i * 2 + 1] = k / WHIP_SIDES;
    }
  }
  const index = [];
  for (let r = 0; r < WHIP_RINGS - 1; r++) {
    for (let k = 0; k < WHIP_SIDES; k++) {
      const a = r * WHIP_SIDES + k;
      const b = r * WHIP_SIDES + ((k + 1) % WHIP_SIDES);
      const c = a + WHIP_SIDES;
      const d = b + WHIP_SIDES;
      index.push(a, c, b, b, c, d);
    }
  }
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * A slab of heaved floor: outline in XZ about the origin (length 1 along X,
 * about 0.7 across Z), top at y = 0, underside at y = -1. The ability scales
 * it by size and thickness.
 */
export function createLeyWhipSlabGeometry() {
  const outline = [
    [-0.5, -0.24], [-0.18, -0.36], [0.22, -0.31], [0.5, -0.12],
    [0.46, 0.2], [0.08, 0.36], [-0.38, 0.27]
  ];
  const pos = [];
  const kind = [];
  const tri = (a, b, c, k) => {
    pos.push(...a, ...b, ...c);
    kind.push(k, k, k);
  };
  const n = outline.length;
  // The top: a fan round a slightly raised, off-centre crown, chipped at the rim.
  const crown = [0.04, 0.08, -0.02];
  for (let i = 0; i < n; i++) {
    const [x0, z0] = outline[i];
    const [x1, z1] = outline[(i + 1) % n];
    const chip0 = i % 3 === 0 ? -0.06 : 0;
    const chip1 = (i + 1) % 3 === 0 ? -0.06 : 0;
    tri(crown, [x1, chip1, z1], [x0, chip0, z0], 0);
  }
  // The broken sides.
  for (let i = 0; i < n; i++) {
    const [x0, z0] = outline[i];
    const [x1, z1] = outline[(i + 1) % n];
    const chip0 = i % 3 === 0 ? -0.06 : 0;
    const chip1 = (i + 1) % 3 === 0 ? -0.06 : 0;
    const top0 = [x0, chip0, z0];
    const top1 = [x1, chip1, z1];
    const bot0 = [x0 * 0.92, -1, z0 * 0.92];
    const bot1 = [x1 * 0.92, -1, z1 * 0.92];
    tri(top0, top1, bot1, 1);
    tri(top0, bot1, bot0, 1);
  }
  // The underside.
  for (let i = 0; i < n; i++) {
    const [x0, z0] = outline[i];
    const [x1, z1] = outline[(i + 1) % n];
    tri([0, -1, 0], [x0 * 0.92, -1, z0 * 0.92], [x1 * 0.92, -1, z1 * 0.92], 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
