import { BufferGeometry, Float32BufferAttribute, Sphere, Vector3 } from 'three';

/**
 * Katabatic Sheet's own surfaces, authored in code (cast-local; the generated
 * `KatabaticSheetGeometry.js` is pinned by the rig tests and is not touched).
 *
 *  - `createKatabaticSlabGeometry` — the fall wind itself: a dense slab of cold
 *    air hugging the floor, built as a parametric grid the slab material bends
 *    in its vertex stage into a gravity current — a thin tail at the hand, a
 *    tall rolled head with an overhanging nose, billows rolling back over its
 *    back, a cleft that splits the head into two lobes as it shears sideways.
 *    `aGrid.x` runs 0..1 tail → nose tip, `aGrid.y` −1..1 across the slab's
 *    arched cross-section (edges on the floor, crown on top). Every metre is
 *    a live slider read in the shader, so the grid itself carries no size.
 *  - `createKatabaticRimeGeometry` — the floor sheet the rime field is drawn
 *    on: a flat grid, `aGrid.x` −0.1..1.15 along the line (past the target so
 *    the pool can spread beyond it), `aGrid.y` −1..1 across. The rime
 *    material places it in world space.
 */

function grid(cols, rows, u0, u1, v0, v1) {
  const pos = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= rows; j++) {
    const v = v0 + (v1 - v0) * (j / rows);
    for (let i = 0; i <= cols; i++) {
      const u = u0 + (u1 - u0) * (i / cols);
      pos.push(v, 0, u);
      uv.push(u, v);
    }
  }
  const stride = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aGrid', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  // The shaders place it in world space; a generous bound keeps it from being culled.
  geometry.boundingSphere = new Sphere(new Vector3(), 1e4);
  return geometry;
}

/** The slab: dense along its length (the billows and the nose need it), arched across. */
export function createKatabaticSlabGeometry({ cols = 140, rows = 30 } = {}) {
  return grid(cols, rows, 0, 1, -1, 1);
}

/** The rime sheet on the floor. */
export function createKatabaticRimeGeometry({ cols = 48, rows = 12 } = {}) {
  return grid(cols, rows, -0.1, 1.15, -1, 1);
}

/** Disconnected camera-facing billows. The first two rows track the head,
 * the last row drifts through its wake. Each quad carries its own noise seed. */
export function createKatabaticBillowGeometry() {
  const position = [], plume = [], indices = [];
  for (let i = 0; i < 33; i++) {
    const lane = (i % 11 - 5) / 5;
    const row = Math.floor(i / 11);
    for (const [x, y] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      position.push(x, y, 0);
      plume.push(lane, row, i * 2.39996);
    }
    const j = i * 4;
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('aPlume', new Float32BufferAttribute(plume, 3));
  geometry.setIndex(indices);
  return geometry;
}
