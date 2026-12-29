// The solid things an ultimate raises: broken stone, ice, crystal, blades, engines, trees, glass, people. Each is shaped
// as the thing itself rather than as a cone or a box, and says what it is made of (`stuff`) so surface.js can finish it.
// Everything is built once per kit, base at y = 0 and about a metre tall, so recipes scale it in metres.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bladeGeometry } from '../forge/geometry.js';
import FIGURES from './figures.generated.js';

export const STUFF = Object.freeze({ stone: 0, ice: 1, metal: 2, bark: 3, leaf: 4, glass: 5, flesh: 6 });
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lattice = (x, y, z) => { let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(lattice(X, Y, Z), lattice(X + 1, Y, Z), u), l(lattice(X, Y + 1, Z), lattice(X + 1, Y + 1, Z), u), v), l(l(lattice(X, Y, Z + 1), lattice(X + 1, Y, Z + 1), u), l(lattice(X, Y + 1, Z + 1), lattice(X + 1, Y + 1, Z + 1), u), v), w); }
const V = (...a) => new THREE.Vector3(...a);
/** Only place and normal survive a join; every part comes out unindexed. */
function join(...parts) {
  const flat = parts.map((q) => { const n = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); if (n !== q) q.dispose(); return n; });
  const g = mergeGeometries(flat); flat.forEach((q) => q.dispose()); return g;
}
const push = (g, fn) => { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
const weld = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const w = mergeVertices(g, 1e-4); g.dispose(); return w; };
const lathe = (profile, seg) => weldSeam(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg));
function weldSeam(g) { const n = g.attributes.normal, p = g.attributes.position, last = p.count - g.parameters.points.length; for (let i = 0; i < g.parameters.points.length; i++) { n.setXYZ(last + i, n.getX(i), n.getY(i), n.getZ(i)); } return g; }
const tube = (points, r, seg, sides) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => V(...q))), seg, r, sides);

/** A limb with a radius at each point: roots, branches, thorns. */
function limb(points, radii, seg, sides) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q))), g = new THREE.TubeGeometry(curve, seg, 1, sides), p = g.attributes.position, c = V(), v = V();
  for (let i = 0; i <= seg; i++) { const t = i / seg, f = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f)), r = radii[k] + (radii[k + 1] - radii[k]) * (f - k); curve.getPointAt(t, c); for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(r).add(c); p.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
/** One grown crystal: six uneven faces, slightly waisted, cut off at a slant. */
function crystal(r, h, seed, lean = 0) {
  const sides = 6, rim = [], cut = 0.2 + hash(seed) * 0.12, tip = [(hash(seed + 1) - 0.5) * r * 0.7, h, (hash(seed + 2) - 0.5) * r * 0.7], pos = [];
  const at = (k, y, f) => { const a = (k + (hash(seed + k % sides * 3.7) - 0.5) * 0.55) / sides * Math.PI * 2, q = r * f * (0.78 + 0.44 * hash(seed + k % sides * 9.1)); return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  for (let k = 0; k <= sides; k++) rim.push([at(k, 0, 0.82), at(k, h * 0.34, 1), at(k, h * (1 - cut * (0.65 + 0.7 * hash(seed + k % sides * 5.3))), 0.66)]);
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < sides; k++) { const A = rim[k], B = rim[k + 1]; quad(A[0], B[0], B[1], A[1]); quad(A[1], B[1], B[2], A[2]); pos.push(...A[2], ...B[2], ...tip); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return lean ? g.rotateX(lean) : g;
}
/** A block broken out of something: its edges knocked off, its faces uneven, its top torn. */
function broken(w, h, d, [a, b, c], chip, rough, torn, seed) {
  const g = weld(new THREE.BoxGeometry(w, h, d, a, b, c).translate(0, h / 2, 0));
  push(g, (v) => { const ex = Math.abs(v.x) / (w / 2), ey = Math.abs(v.y - h / 2) / (h / 2), ez = Math.abs(v.z) / (d / 2), edge = Math.max(Math.min(ex, ey), Math.min(ey, ez), Math.min(ex, ez)), n = noise(v.x * 5 + seed, v.y * 5, v.z * 5), m = noise(v.x * 13, v.y * 13 + seed, v.z * 13);
    if (edge > 0.98) { const k = 1 - chip * (0.35 + n); v.x *= k; v.z *= k; } if (v.y > h * 0.99) v.y -= torn * n * 1.4 + torn * 0.6 * m; v.x += (n - 0.5) * rough * w; v.z += (n - 0.5) * rough * d * 1.6; if (v.y > 0.01) v.y += (m - 0.5) * rough * 0.5; });
  return g;
}
/** Facets where the angle is sharp, smooth where it is not: how broken rock and cast iron really shade. */
function creased(g, angle = 0.65) {
  const f = g.index ? g.toNonIndexed() : g; if (f !== g) g.dispose(); f.computeVertexNormals(); const p = f.attributes.position, n = f.attributes.normal, at = new Map(), cos = Math.cos(angle), face = Float32Array.from(n.array), key = (i) => `${Math.round(p.getX(i) * 4096)},${Math.round(p.getY(i) * 4096)},${Math.round(p.getZ(i) * 4096)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
  for (const same of at.values()) for (const i of same) { let x = 0, y = 0, z = 0; for (const j of same) if (face[i * 3] * face[j * 3] + face[i * 3 + 1] * face[j * 3 + 1] + face[i * 3 + 2] * face[j * 3 + 2] >= cos) { x += face[j * 3]; y += face[j * 3 + 1]; z += face[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
  return f;
}
const bytes = (s, T) => { const raw = atob(s), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return new T(b.buffer); };
/** A person, baked from one of the game's heroes in mid-movement. */
function person(name) { const f = FIGURES[name], p = Float32Array.from(bytes(f.p, Int16Array), (v) => v / 8000), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(bytes(f.i, Uint16Array), 1)); g.computeVertexNormals(); return g; }
/** A greatsword, pommel at 0 and point at 1: hollow-ground blade, drooping guard, bound grip, faceted pommel. */
function sword() {
  const blade = bladeGeometry({ length: 0.74, width: 0.13, thick: 0.034, segments: 18, taper: (t) => (t < 0.86 ? 1 - 0.3 * t : 0.742 * Math.sqrt(Math.max(0, (1 - t) / 0.14))), fuller: 'flat' }).geometry.translate(0, 0.26, 0);
  const guard = limb([[-0.2, 0.225, 0], [-0.13, 0.252, 0], [0, 0.25, 0], [0.13, 0.252, 0], [0.2, 0.225, 0]], [0.026, 0.015, 0.024, 0.015, 0.026], 16, 6), grip = []; for (let i = 0; i <= 9; i++) grip.push([0.019 + (i % 2) * 0.0035 + 0.004 * Math.sin(i / 9 * Math.PI), 0.07 + i * 0.0185]);
  return join(blade, guard, lathe(grip, 8), lathe([[0, 0], [0.022, 0.004], [0.036, 0.024], [0.036, 0.044], [0.018, 0.068], [0.014, 0.074]], 8));
}

const say = (stuff, g) => { g.userData.stuff = STUFF[stuff]; return g; };
const MAKE = {
  spike: () => say('ice', join(crystal(0.3, 1, 3), crystal(0.17, 0.56, 11, 0.32).translate(0.02, 0, 0.17), crystal(0.14, 0.44, 23, -0.4).translate(-0.1, 0, -0.16), crystal(0.11, 0.32, 31, 0.1).rotateZ(-0.5).translate(0.2, 0, -0.04))),
  wedge: () => say('stone', creased(push(weld(new THREE.CylinderGeometry(0.05, 0.46, 1, 7, 7).translate(0, 0.5, 0)), (v) => { const n = noise(v.x * 4 + 3, v.y * 5, v.z * 4), m = noise(v.x * 11, v.y * 12 + 5, v.z * 11), k = 0.66 + 0.6 * n + 0.2 * m; v.x = v.x * k + 0.1 * v.y * v.y; v.z = v.z * k - 0.05 * v.y; v.y += (m - 0.5) * 0.09 * Math.min(1, v.y * 3); }), 0.5)),
  slab: () => say('stone', creased(broken(1, 1, 1, [4, 6, 3], 0.1, 0.09, 0.13, 2.3), 0.6)),
  pane: () => say('ice', creased(broken(1, 1, 1, [4, 6, 2], 0.12, 0.05, 0.16, 8.1), 0.35)),
  seed: () => say('leaf', creased(push(weld(new THREE.IcosahedronGeometry(1, 1)), (v) => v.multiplyScalar(0.8 + 0.3 * noise(v.x * 3, v.y * 3 + 2, v.z * 3))), 1.2)),
  rock: () => say('stone', creased(push(weld(new THREE.IcosahedronGeometry(1, 3)), (v) => { const n = noise(v.x * 1.4 + 9, v.y * 1.4, v.z * 1.4), m = noise(v.x * 3.6, v.y * 3.6 + 4, v.z * 3.6), planes = Math.min(1, 0.86 / Math.max(Math.abs(v.x * 0.8 + v.y * 0.6), Math.abs(v.z * 0.86 - v.y * 0.5), Math.abs(v.y * 0.9 + v.x * 0.43))); v.multiplyScalar((0.66 + 0.4 * n + 0.13 * m) * (0.45 + 0.55 * planes) * 1.12); }), 0.5)),
  blade: () => say('glass', creased(broken(0.28, 1, 0.05, [4, 8, 1], 0.24, 0.1, 0.3, 5.7), 0.3)),
  sword: () => say('metal', sword()),
  figure: () => say('ice', creased(person('figure').scale(1.04, 1.04, 1.04), 0.4)),
  duelist: () => { const body = person('duelist'), hold = new THREE.Matrix4().fromArray(FIGURES.duelist.hand); body.computeVertexNormals(); const made = say('flesh', join(body, sword().translate(0, -0.15, 0).scale(1.12, 1.12, 1.12).applyMatrix4(hold))); return made; },
  thorn: () => { const at = (t) => [0.05 * Math.sin(t * 9), 0.94 * t + 0.03 - 0.16 * t * t, 0.5 * Math.sin(t * 2.5)], parts = [limb([0, 0.17, 0.34, 0.5, 0.67, 0.84, 1].map(at), [0.095, 0.07, 0.06, 0.046, 0.034, 0.02, 0.003], 11, 6)];
    for (let i = 1; i < 7; i++) { const t = 0.06 + i * 0.13, [x, y, z] = at(t), a = i * 2.4, l = 0.17 * (1.1 - t * 0.6), r = 0.03 * (1.2 - t * 0.7); parts.push(limb([[x, y, z], [x + Math.sin(a) * l * 0.55, y + 0.02, z + Math.cos(a) * l * 0.55], [x + Math.sin(a) * l, y + 0.075, z + Math.cos(a) * l]], [r, r * 0.45, 0.001], 2, 4)); }
    const made = say('bark', join(...parts)); return made; },
  petal: () => { const s = new THREE.PlaneGeometry(1, 1, 4, 7).translate(0, 0.5, 0); push(s, (v) => { const w = 0.42 * Math.sin(Math.PI * Math.min(1, 0.06 + v.y * 0.94) ** 0.8) + 0.015, x = v.x * 2; v.x = x * w; v.z = 0.26 * Math.sin(v.y * Math.PI) - 0.16 * v.y * v.y + 0.16 * x * x * w + 0.02 * Math.sin(v.y * 17 + x * 4) * Math.abs(x); }); const made = say('leaf', s.toNonIndexed()); s.dispose(); return made; },
  trunk: () => { const parts = [limb([[0, -0.06, 0], [0.012, 0.25, 0.02], [-0.02, 0.55, 0], [0.015, 0.8, -0.01], [0, 1, 0]], [0.115, 0.078, 0.066, 0.055, 0.03], 8, 8)]; // a tree without its leaves: flared roots, a leaning bole, a few great limbs
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3, sx = Math.sin(a), cz = Math.cos(a); parts.push(limb([[sx * 0.03, 0.13, cz * 0.03], [sx * 0.11, 0.035, cz * 0.11], [sx * 0.24, -0.025, cz * 0.24]], [0.06, 0.042, 0.012], 3, 5)); }
    for (let i = 0; i < 6; i++) { const a = i * 2.4, y = 0.6 + i * 0.055, l = 0.3 - i * 0.026, sx = Math.sin(a), cz = Math.cos(a); parts.push(limb([[0, y, 0], [sx * l * 0.5, y + 0.09, cz * l * 0.5], [sx * l, y + 0.22, cz * l]], [0.036, 0.024, 0.006], 3, 4)); }
    const made = say('bark', join(...parts)); return made; },
  crown: () => { const pos = [], nor = [], q = new THREE.Quaternion(), e = new THREE.Euler(), n = V(), v = V(); // a crown: sprays of leaves over several rounded masses, lit as the masses they make
    for (let i = 0; i < 260; i++) { const m = i % 7, a = m * 2.4, c = m ? V(Math.sin(a) * 0.58, 0.22 * Math.sin(m * 2.1), Math.cos(a) * 0.58) : V(0, 0.42, 0), y = 1 - 2 * hash(i * 1.7), t = hash(i * 3.1) * 6.2832, r = Math.sqrt(1 - y * y), k = 0.42 * (0.62 + 0.46 * hash(i * 5.3)); n.set(Math.cos(t) * r, y, Math.sin(t) * r); const at = V(n.x * k, n.y * k * 0.8, n.z * k).add(c), out = at.clone().setY(at.y + 0.25).normalize(), s = 0.17 + 0.12 * hash(i * 7.7);
      q.setFromEuler(e.set(hash(i * 2.3) * 6.28, hash(i * 4.9) * 6.28, hash(i * 8.3) * 6.28)); for (const [x, yy, z] of [[0, 0, 0], [0.32, 0.5, 0.08], [0, 1, -0.1], [0, 0, 0], [0, 1, -0.1], [-0.32, 0.5, 0.08]]) { v.set(x * s, yy * s, z * s).applyQuaternion(q).add(at); pos.push(v.x, v.y, v.z); nor.push(out.x, out.y, out.z); } }
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const made = say('leaf', c); return made; },
  gate: () => say('metal', join(lathe([[0.93, -0.05], [1.02, -0.07], [1.07, -0.035], [1.07, 0.035], [1.02, 0.07], [0.93, 0.05], [0.905, 0], [0.93, -0.05]], 40).rotateX(Math.PI / 2), ...[0, 1, 2].map((i) => creased(broken(0.3, 0.2, 0.2, [2, 1, 1], 0.16, 0, 0, i)).translate(0, 0.96, 0).rotateZ(i * 2.0944)), ...[0, 1, 2, 3, 4, 5].map((i) => new THREE.CylinderGeometry(0.018, 0.018, 0.17, 6).rotateX(Math.PI / 2).translate(0, 1.02, 0).rotateZ(i * 1.0472 + 0.5)))),
  fork: () => say('metal', join(limb([[0, 0, 0], [0, 0.16, 0], [0, 0.34, 0]], [0.09, 0.06, 0.1], 8, 10), limb([[-0.3, 1, 0], [-0.3, 0.72, 0], [-0.27, 0.45, 0], [0, 0.3, 0], [0.27, 0.45, 0], [0.3, 0.72, 0], [0.3, 1, 0]], [0.098, 0.09, 0.094, 0.12, 0.094, 0.09, 0.098], 28, 8), lathe([[0, -0.02], [0.13, -0.02], [0.16, 0.02], [0.12, 0.06], [0, 0.07]], 12))),
  glass: () => { const bulb = [[0.28, 0.07], [0.345, 0.11], [0.375, 0.19], [0.36, 0.28], [0.29, 0.37], [0.17, 0.44], [0.06, 0.485], [0.042, 0.5], [0.06, 0.515], [0.17, 0.56], [0.29, 0.63], [0.36, 0.72], [0.375, 0.81], [0.345, 0.89], [0.28, 0.93]], plate = [[0, 0], [0.47, 0], [0.52, 0.018], [0.5, 0.038], [0.46, 0.046], [0.44, 0.066], [0, 0.07]], post = [[0.03, 0.06], [0.05, 0.1], [0.03, 0.15], [0.024, 0.3], [0.038, 0.47], [0.046, 0.5], [0.038, 0.53], [0.024, 0.7], [0.03, 0.85], [0.05, 0.9], [0.03, 0.94]];
    const made = say('glass', join(lathe(bulb, 20), lathe(plate, 20), lathe(plate, 20).rotateX(Math.PI).translate(0, 1, 0), ...[0, 1, 2].map((i) => lathe(post, 7).translate(Math.sin(i * 2.094) * 0.43, 0, Math.cos(i * 2.094) * 0.43)))); made.userData.fittings = 0.4; return made; },
  flask: () => say('glass', lathe([[0, 0], [0.2, 0.004], [0.36, 0.05], [0.46, 0.15], [0.5, 0.28], [0.47, 0.42], [0.37, 0.55], [0.22, 0.65], [0.145, 0.74], [0.13, 0.9], [0.15, 0.95], [0.2, 0.975], [0.205, 1], [0.13, 1]], 28)),
  plumb: () => say('metal', lathe([[0, 0], [0.03, 0.05], [0.16, 0.22], [0.29, 0.38], [0.36, 0.5], [0.385, 0.58], [0.36, 0.61], [0.36, 0.65], [0.385, 0.68], [0.33, 0.76], [0.2, 0.83], [0.12, 0.87], [0.15, 0.89], [0.15, 0.93], [0.07, 0.96], [0.05, 1], [0, 1]], 16)),
  maul: () => say('metal', join(creased(broken(1, 0.6, 1, [3, 3, 3], 0.05, 0.012, 0, 3)), creased(broken(1.16, 0.12, 1.16, [2, 1, 2], 0.05, 0, 0, 6)).translate(0, 0.6, 0), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => lathe([[0, 0.05], [0.05, 0.045], [0.065, 0.02], [0.065, 0]], 6).translate(x * 0.43, 0.71, z * 0.43)), lathe([[0.44, 0.71], [0.42, 0.78], [0.32, 0.9], [0.3, 1.04], [0.24, 1.08], [0.17, 1.1], [0.15, 1.14], [0.15, 8]], 14), ...[0, 1, 2, 3].map((i) => lathe([[0.15, 0], [0.19, 0.015], [0.19, 0.075], [0.15, 0.09]], 12).translate(0, 1.9 + i * 1.5, 0)))),
  cannon: () => { const rail = () => creased(broken(0.2, 6, 0.24, [1, 12, 1], 0.1, 0.006, 0, 4)).rotateX(Math.PI / 2), hoop = (z) => lathe([[0.9, -0.1], [1.03, -0.13], [1.09, -0.07], [1.09, 0.07], [1.03, 0.13], [0.9, 0.1], [0.88, 0], [0.9, -0.1]], 28).rotateX(Math.PI / 2).translate(0, 0, z);
    const made = say('metal', join(rail().translate(0.72, 0, 0), rail().translate(-0.72, 0, 0), ...[1.1, 3, 4.9].map(hoop), ...[0.5, 1.7, 2.3, 3.7, 4.3, 5.5].flatMap((z) => [-1, 1].map((s) => creased(broken(0.13, 0.3, 0.32, [1, 1, 1], 0.12, 0, 0, z)).translate(s * 0.72, -0.15, z))), ...[-1, 1].map((s) => tube([[s * 0.86, 0.12, 0.1], [s * 0.94, 0.2, 1.6], [s * 0.86, 0.12, 3], [s * 0.94, 0.2, 4.4], [s * 0.84, 0.1, 5.8]], 0.035, 26, 5)))); return made; },
};
/** The solids, each built the first time a recipe asks for it: a player pays only for the ultimate in hand. */
export function solids() {
  const made = new Map(), g = { release() { for (const k of made.values()) k.dispose(); made.clear(); } };
  for (const k of Object.keys(MAKE)) Object.defineProperty(g, k, { enumerable: false, get() { if (!made.has(k)) made.set(k, MAKE[k]()); return made.get(k); } });
  return g;
}
