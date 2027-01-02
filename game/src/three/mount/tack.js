// Saddle, cloth and harness for the stag, in the Oath's colours. `hide` is the animal's own surface (hideOf) and `back` the
// height of its back, both in the animal's own units.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { weathered } from '../weathering.js';
import { OATH_BY_ID } from '@shared/oaths.js';

const NA = 24, NZ = 40, SPAN = 2.2;
/**
 * The hide itself, read off the animal: how far it lies from the barrel's axis at each angle (0 up, + to the right) and
 * each place along the back. Every strap and cloth is laid on this, so none sinks into a flank or stands off it.
 */
export function hideOf(geometry, back) {
  const p = geometry.attributes.position, axis = back - .3, from = -.62, to = .62, sum = new Float32Array((NA + 1) * (NZ + 1)).fill(0);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - axis, z = p.getZ(i), a = Math.atan2(x, y), r = Math.hypot(x, y);
    if (Math.abs(a) > SPAN || z < from || z > to || y > .36) continue;
    const ia = Math.round((a / SPAN + 1) / 2 * NA), iz = Math.round((z - from) / (to - from) * NZ), k = iz * (NA + 1) + ia;
    if (r > sum[k]) sum[k] = r;
  }
  // Close the gaps, then take out the lumps: leather and cloth bridge them.
  let grid = sum;
  const near = (g, i, j) => g[Math.max(0, Math.min(NZ, j)) * (NA + 1) + Math.max(0, Math.min(NA, i))];
  for (let pass = 0; pass < 12; pass++) {
    const next = grid.slice();
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NA; i++) {
      let t = 0, n = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = near(grid, i + di, j + dj); if (v > 0) { t += v; n++; } }
      const k = j * (NA + 1) + i; if (!n) continue;
      next[k] = !grid[k] ? t / n : pass < 6 ? grid[k] : Math.max(grid[k] * .5 + t / n * .5, sum[k] * .985);
    }
    grid = next;
  }
  const radius = (a, z) => {
    const u = Math.max(0, Math.min(NA, (a / SPAN + 1) / 2 * NA)), v = Math.max(0, Math.min(NZ, (z - from) / (to - from) * NZ)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    return (near(grid, i, j) * (1 - fu) + near(grid, i + 1, j) * fu) * (1 - fv) + (near(grid, i, j + 1) * (1 - fu) + near(grid, i + 1, j + 1) * fu) * fv;
  };
  return { axis, at: (a, off, z) => { const r = radius(a, z) + off; return [Math.sin(a) * r, axis + Math.cos(a) * r, z]; } };
}

/** A sheet laid on the hide: `arc(v)` how far it hangs each side (radians), `lift(u, v)` how far off it lies. */
function drape({ hide, from, to, arc, lift, nx = 28, nz = 22 }) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const v = j / nz, u = i / nx * 2 - 1;
    pos.push(...hide.at(u * arc(v), lift(u, v), from + (to - from) * v)); uv.push(i / nx, v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (points, r, seg = 12, closed = false) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed), seg, r, 10, closed);

export function buildTack(oath, hide, back) {
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {}, dye = new Color(pal.secondary ?? '#8a6a4a'), hsl = dye.getHSL({}); dye.setHSL(hsl.h, hsl.s, Math.min(.6, Math.max(.24, hsl.l)));
  const leather = new MeshStandardMaterial({ color: '#5a3a22', roughness: .52, side: DoubleSide }), cloth = new MeshStandardMaterial({ color: dye, roughness: .92, side: DoubleSide });
  const trim = new MeshStandardMaterial({ color: pal.accent ?? '#d8b25a', roughness: .85, side: DoubleSide }), metal = new MeshStandardMaterial({ color: '#d2b06a', roughness: .32, metalness: .8 });
  for (const m of [leather, cloth, trim, metal]) weathered(m, { held: true, amount: .8 });
  const root = new Group(), L = 1.57; root.name = 'Tack';
  const add = (geometry, material) => { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const { at } = hide;
  // Saddle cloth: longer behind, cut to a point, with a bound edge showing below it.
  // The corners are rounded, as cloth is cut.
  const hang = (v) => (1.3 + .16 * v) * (1 - .3 * Math.abs(v * 2 - 1) ** 7);
  add(drape({ hide, from: L * .172, to: -L * .292, arc: (v) => hang(v) + .045, lift: () => .009 }), trim);
  add(drape({ hide, from: L * .16, to: -L * .28, arc: hang, lift: () => .016 }), cloth);
  // The saddle itself: a dished seat that rises to pommel and cantle, with flaps down to the knee.
  add(drape({ hide, from: L * .15, to: -L * .16, arc: (v) => .72 + .1 * Math.sin(v * Math.PI), lift: (u, v) => .05 + (1 - u * u) * (.035 + .13 * Math.max(0, 1 - v * 5) ** 1.4 + .15 * Math.max(0, v * 4 - 3) ** 1.3) }), leather);
  add(drape({ hide, from: L * .1, to: -L * .07, nz: 12, arc: (v) => 1.42 - .1 * v - .5 * Math.abs(v * 2 - 1) ** 5, lift: () => .03 }), leather);
  const horn = add(new SphereGeometry(.036, 20, 14), metal); horn.position.set(0, back + .25, L * .15);
  // Girth strap round the barrel, breast collar from the pommel, breeching round behind.
  const ring = (z, r, w) => { const pts = []; for (let i = 0; i <= 16; i++) pts.push(at((i / 8 - 1) * SPAN, r, z)); return tube([...pts, [0, pts[0][1] - .05, z]], w, 40, true); };
  add(ring(L * .04, .012, .015), leather);
  const collar = []; for (const [a, z] of [[-1.0, .24], [-1.35, .38], [-1.7, .5], [-2.0, .58]]) collar.push(at(a, .014, z));
  const breast = [0, collar[3][1] - .02, collar[3][2] + .07];
  add(tube([...collar, breast, ...collar.map(([x, y, z]) => [-x, y, z]).reverse()], .014, 40), leather);
  const boss = add(new SphereGeometry(.045, 24, 16), metal); boss.position.set(breast[0], breast[1], breast[2] + .012); boss.scale.z = .5;
  for (const s of [-1, 1]) {
    // Stirrup leathers hang straight; the irons take the rider's boots.
    const side = at(s * 1.25, .05, L * .03), out = Math.abs(side[0]) + .035;
    add(tube([at(s * .9, .04, L * .02), side, [s * out, back - .42, L * .05], [s * (out + .01), back - .58, L * .07]], .011, 10), leather);
    const iron = add(new TorusGeometry(.06, .011, 10, 32), metal); iron.position.set(s * (out + .01), back - .64, L * .07); iron.rotation.y = .35 * s;
  }
  return { root, materials: [leather, cloth, trim, metal] };
}
