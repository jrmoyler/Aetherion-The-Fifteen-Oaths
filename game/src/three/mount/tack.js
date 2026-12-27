// Saddle, cloth and harness for the stag, in the Oath's colours. `back` is the height of the animal's back and `girth`
// half the width of its barrel there, both in the animal's own units; every piece is bent round that barrel.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { OATH_BY_ID } from '@shared/oaths.js';

const DEEP = 1.52; // a stag's barrel is half as deep again as it is wide
/** A sheet laid over the barrel: `half(z)` how far it hangs each side (radians), `lift(a, z)` how far off the hide. */
function drape({ back, girth, from, to, arc, lift, nx = 14, nz = 8 }) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const v = j / nz, u = i / nx * 2 - 1, a = u * arc(v), r = girth + lift(u, v), z = from + (to - from) * v;
    // Shoulder and haunch stand wider than the waist between them, and the withers rise.
    const swell = .046 * Math.min(1, Math.max(0, (Math.abs(z) - .08) / .2)), rise = Math.max(0, z - .1) * .5;
    pos.push(Math.sin(a) * (r + swell), back + rise - girth * DEEP + Math.cos(a) * (r - girth + girth * DEEP), z); uv.push(i / nx, v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (points, r, seg = 12, closed = false) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed), seg, r, 5, closed);

export function buildTack(oath, back, length, girth = .24) {
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {}, dye = new Color(pal.secondary ?? '#8a6a4a'), hsl = dye.getHSL({}); dye.setHSL(hsl.h, hsl.s, Math.min(.6, Math.max(.24, hsl.l)));
  const leather = new MeshStandardMaterial({ color: '#5a3a22', roughness: .52, side: DoubleSide }), cloth = new MeshStandardMaterial({ color: dye, roughness: .92, side: DoubleSide });
  const trim = new MeshStandardMaterial({ color: pal.accent ?? '#d8b25a', roughness: .85, side: DoubleSide }), metal = new MeshStandardMaterial({ color: '#d2b06a', roughness: .32, metalness: .8 });
  const root = new Group(), L = length; root.name = 'Tack';
  const add = (geometry, material) => { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const at = (a, r, z) => [Math.sin(a) * (girth + r), back - girth * DEEP + Math.cos(a) * (r + girth * DEEP), z];
  // Saddle cloth: longer behind, cut to a point, with a bound edge showing below it.
  const hang = (v) => 1.42 + .3 * Math.sin(v * Math.PI) ;
  add(drape({ back, girth, from: L * .18, to: -L * .3, arc: (v) => hang(v) + .1, lift: () => .012 }), trim);
  add(drape({ back, girth, from: L * .16, to: -L * .28, arc: hang, lift: () => .024 }), cloth);
  // The saddle itself: a dished seat that rises to pommel and cantle, with flaps down to the knee.
  add(drape({ back, girth, from: L * .15, to: -L * .16, nz: 12, arc: (v) => .72 + .1 * Math.sin(v * Math.PI), lift: (u, v) => .05 + (1 - u * u) * (.035 + .13 * Math.max(0, 1 - v * 5) ** 1.4 + .15 * Math.max(0, v * 4 - 3) ** 1.3) }), leather);
  add(drape({ back, girth, from: L * .1, to: -L * .07, nz: 4, arc: (v) => 1.5 - .1 * v, lift: () => .04 }), leather);
  const horn = add(new SphereGeometry(.036, 10, 8), metal); horn.position.set(0, back + .25, L * .15);
  // Girth strap, breast collar, and the breeching round behind.
  const ring = (z, r, w) => { const pts = []; for (let i = 0; i < 14; i++) pts.push(at(i / 14 * Math.PI * 2, r, z)); return tube(pts, w, 28, true); };
  add(ring(L * .04, .02, .016), leather);
  add(tube([[-.2, back - .07, .2], [-.225, back - .13, .42], [-.15, back - .1, .63], [0, back - .06, .765], [.15, back - .1, .63], [.225, back - .13, .42], [.2, back - .07, .2]], .015, 28), leather);
  const boss = add(new SphereGeometry(.05, 10, 6), metal); boss.position.set(0, back - .06, .78); boss.scale.z = .5;
  for (const s of [-1, 1]) {
    // Stirrup leathers hang straight; the irons take the rider's boots.
    add(tube([at(s * 1.1, .05, L * .02), [s * (girth + .08), back - .38, L * .05], [s * (girth + .1), back - .58, L * .07]], .011, 6), leather);
    const iron = add(new TorusGeometry(.06, .011, 5, 14), metal); iron.position.set(s * (girth + .1), back - .64, L * .07); iron.rotation.y = .35 * s;
  }
  return { root, materials: [leather, cloth, trim, metal] };
}
