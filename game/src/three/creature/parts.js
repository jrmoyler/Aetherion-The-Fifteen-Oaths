// Finer shapes for boss anatomy. Loaded with bosses.js, so the common creatures' dress keeps its thrifty shapes.
//
// Same contract as PARTS in kit.js: base at the origin, one unit along +Y, one unit of radius, merged later. A part may
// carry three extra attributes: `loc` (where the surface shader thinks a vertex is on its piece, when that is not its
// position), `kind` (a KIND of surface.js that overrides the piece's own, -1 for none) and `dye` (rgb and how much of it).
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { KIND } from './surface.js';

const TAU = Math.PI * 2, units = new Map();
// Detail of the shape being made: 1, or less for the thrifty tier. Every generator below asks `seg` how many steps to take.
let detail = 1;
const seg = (n, least = 3) => Math.max(least, Math.round(n * detail));
const made = (key, make, k) => { let g = units.get(key); if (!g) { detail = k; try { units.set(key, g = make()); } finally { detail = 1; } } return g; };
const unit = (key, make) => { const f = () => made(key, make, 1); f.low = () => made('low|' + key, make, .5); return f; };
const ball = (r, w, h) => new SphereGeometry(r, seg(w, 6), seg(h, 4)), torus = (r, t, a, b, arc) => new TorusGeometry(r, t, seg(a), seg(b, 8), arc);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const lathe = (profile, sides) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), seg(sides, 6));
const move = (g, x, y, z) => g.translate(x, y, z);

/** Weld pieces into one part. Each entry is a geometry or { g, kind, dye: [hex, amount], own: true (its own loc) }. */
function weld(list) {
  const pos = [], nor = [], loc = [], kind = [], dye = [], idx = [], c = new Color(); let base = 0;
  for (const e of list) {
    const { g, kind: k = -1, dye: d, own } = e.isBufferGeometry ? { g: e } : e, p = g.attributes.position, n = g.attributes.normal, l = g.attributes.loc;
    g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(1e-4, (b.max.x - b.min.x) / 2), h = Math.max(1e-4, b.max.y - b.min.y), z = Math.max(1e-4, (b.max.z - b.min.z) / 2);
    if (d) c.set(d[0]);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (l) loc.push(l.getX(i), l.getY(i), l.getZ(i)); else if (own) loc.push((p.getX(i) - b.min.x) / w - 1, (p.getY(i) - b.min.y) / h, (p.getZ(i) - b.min.z) / z - 1); else loc.push(p.getX(i), p.getY(i), p.getZ(i));
      kind.push(k); dye.push(d ? c.r : 0, d ? c.g : 0, d ? c.b : 0, d ? d[1] ?? 1 : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
    base += p.count;
  }
  const out = new BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['loc', loc, 3], ['kind', kind, 1], ['dye', dye, 4]]) out.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  return out.setIndex(idx);
}

/**
 * A plate of any outline: front and back faces over a grid, closed round the edge. half(t) is the half width at height t,
 * z(s, t) the front surface, y(s, t) an optional warp of the height, x an optional shift of the centre line, thick the depth.
 */
function plate({ half, z, y = (s, t) => t, x = () => 0, thick = .1, nx = 8, ny = 10 }) {
  if (nx > 3) nx = seg(nx, 3); if (ny > 4) ny = seg(ny, 4);
  const pos = [], loc = [], idx = [], row = nx + 1;
  for (const back of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = i / nx * 2 - 1, t = j / ny; pos.push(s * half(t) + x(t), y(s, t), z(s, t) - back * thick); loc.push(s, t, back ? -1 : 1); }
  const o = row * (ny + 1), quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * row + i; quad(a, a + 1, a + row + 1, a + row); quad(o + a, o + a + row, o + a + row + 1, o + a + 1); }
  for (let j = 0; j < ny; j++) { const l = j * row, r = l + nx; quad(l, l + row, o + l + row, o + l); quad(r, o + r, o + r + row, r + row); }
  for (let i = 0; i < nx; i++) { const b = i, t = ny * row + i; quad(b, o + b, o + b + 1, b + 1); quad(t, t + 1, o + t + 1, o + t); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('loc', new BufferAttribute(new Float32Array(loc), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A box with its edges taken off; normals weighted so that the faces stay flat and the bevels catch the light. */
function block(w, h, d, bevel = .08) {
  const b = Math.min(bevel, w / 2.2, h / 2.2, d / 2.2), pts = [], idx = [];
  const X = w / 2, Y = h / 2, Z = d / 2, sgn = [-1, 1];
  // Three vertices per corner, one on each face.
  for (const x of sgn) for (const y of sgn) for (const z of sgn) { pts.push([x * X, y * (Y - b), z * (Z - b), x, 0, 0], [x * (X - b), y * Y, z * (Z - b), 0, y, 0], [x * (X - b), y * (Y - b), z * Z, 0, 0, z]); }
  const id = (x, y, z, f) => ((x > 0) * 4 + (y > 0) * 2 + (z > 0) * 1) * 3 + f;
  const tri = (a, b2, c) => { const A = pts[a], B = pts[b2], C = pts[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], m = [A[3] + B[3] + C[3], A[4] + B[4] + C[4], A[5] + B[5] + C[5]]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) idx.push(a, c, b2); else idx.push(a, b2, c); };
  const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
  for (const s of sgn) { quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0)); quad(id(-1, s, -1, 1), id(1, s, -1, 1), id(1, s, 1, 1), id(-1, s, 1, 1)); quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2)); }
  for (const a of sgn) for (const c of sgn) { quad(id(a, c, -1, 0), id(a, c, 1, 0), id(a, c, 1, 1), id(a, c, -1, 1)); quad(id(a, -1, c, 0), id(a, 1, c, 0), id(a, 1, c, 2), id(a, -1, c, 2)); quad(id(-1, a, c, 1), id(1, a, c, 1), id(1, a, c, 2), id(-1, a, c, 2)); }
  for (const x of sgn) for (const y of sgn) for (const z of sgn) tri(id(x, y, z, 0), id(x, y, z, 1), id(x, y, z, 2));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flatMap((p) => p.slice(0, 3))), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pts.flatMap((p) => p.slice(3))), 3)); return g.setIndex(idx);
}
/** A tapering limb of rings along a curve: r(t) the radius, bump(t, a) relief on it. */
function limb(points, r, { rings = 12, sides = 10, bump = () => 0, flat = 1 } = {}) {
  rings = seg(rings, 4); sides = seg(sides, 4);
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))), pos = [], loc = [], idx = [], c = new Vector3(), tan = new Vector3(), nx = new Vector3(), nz = new Vector3();
  for (let j = 0; j <= rings; j++) { const t = j / rings; curve.getPoint(t, c); curve.getTangent(t, tan); nx.set(1, 0, 0).addScaledVector(tan, -tan.x).normalize(); nz.crossVectors(nx, tan);
    for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, k = r(t) * (1 + bump(t, a)), cx = Math.cos(a) * k, cz = Math.sin(a) * k * flat; pos.push(c.x + nx.x * cx + nz.x * cz, c.y + nx.y * cx + nz.y * cz, c.z + nx.z * cx + nz.z * cz); loc.push(Math.cos(a), t, Math.sin(a)); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('loc', new BufferAttribute(new Float32Array(loc), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const along = (g, dir, x, y, z) => g.applyMatrix4(new Matrix4().lookAt(new Vector3(), new Vector3(...dir), new Vector3(0, 1, .01)).multiply(new Matrix4().makeRotationX(-Math.PI / 2))).translate(x, y, z);

/** Rock broken along planes, not a ball: a sphere cut back by random flats. */
function boulder(seed, detail = 2, cuts = 9) {
  const g = new IcosahedronGeometry(1, detail), p = g.attributes.position, v = new Vector3(), planes = Array.from({ length: cuts }, (_, i) => { const a = rand(seed + i) * TAU, y = rand(seed + i + 40) * 2 - 1, r = Math.sqrt(1 - y * y); return { n: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r), d: .5 + .3 * rand(seed + i + 80) }; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const c of planes) { const over = v.dot(c.n) - c.d; if (over > 0) v.addScaledVector(c.n, -over); } p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g.translate(0, 1, 0).scale(1, .5, .9);   // chipped faces stay flat
}
/** A quartz point: six uneven sides, a shoulder, a tip off centre. */
function crystal(seed = 1, sides = 6) {
  const ring = (y, k, ox = 0, oz = 0) => Array.from({ length: sides }, (_, i) => { const a = (i + .3 * rand(seed + i)) / sides * TAU, r = k * (.8 + .25 * rand(seed * 3 + i)); return [Math.cos(a) * r + ox, y, Math.sin(a) * r + oz]; });
  const rows = [ring(0, .55), ring(.12, .9), ring(.7, 1), ring(.72, .94)], tip = [.18, 1, -.1], pos = [], loc = [], tri = (...v) => { for (const p of v) { pos.push(...p); loc.push(p[0], p[1], p[2]); } };
  for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides, a = rows[j][i], b = rows[j][k], c = rows[j + 1][k], d = rows[j + 1][i]; tri(a, d, c); tri(a, c, b); }
  for (let i = 0; i < sides; i++) tri(rows[3][i], tip, rows[3][(i + 1) % sides]);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('loc', new BufferAttribute(new Float32Array(loc), 3)); g.computeVertexNormals(); return g;
}
/** Toothed wheel lying in the XZ plane like PARTS.gear, with spokes that curve. */
function wheel(teeth, spokes) {
  const parts = [], rim = (r0, r1, h) => lathe([[r0, -h], [r1, -h], [r1 + .015, -h * .6], [r1 + .015, h * .6], [r1, h], [r0, h], [r0, -h]], teeth * 2);
  parts.push(rim(.8, 1, .07), rim(.66, .7, .04), rim(.12, .24, .12));
  for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU; parts.push(move(block(.8 / teeth * 2.6, .13, .17, .02), 0, 0, 1.075).rotateY(a)); }
  for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; parts.push(limb([[0, .16, 0], [.09, .42, 0], [0, .84, 0]], (t) => .045 + .03 * Math.abs(t - .5), { rings: 5, sides: 5, flat: .7 }).rotateX(Math.PI / 2).rotateY(a)); }
  return weld(parts.map((g) => { const p = g.attributes.position, l = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); l[i * 3] = Math.atan2(p.getZ(i), p.getX(i)) / Math.PI; l[i * 3 + 1] = clamp(r); l[i * 3 + 2] = p.getY(i); } g.setAttribute('loc', new BufferAttribute(l, 3)); return g; }));
}
const rivets = (list) => list.map(([x, y, z]) => move(ball(.05, 6, 4), x, y, z));

/** An arched doorway with a stepped jamb, plinths and a keystone. x ±1, y 0..1. */
function doorway() {
  const list = [], arch = (r, w, d, z) => { for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI; list.push(move(block(w, r * Math.PI / 9 * 1.04 * .5, d, .03).scale(1, 1, 1).translate(r, 0, 0).rotateZ(a), 0, 0, z).scale(1, .22, 1).translate(0, .74, 0)); } };
  for (const s of [-1, 1]) { list.push(move(block(.24, .76, .34, .03), s, .38, 0), move(block(.12, .74, .22, .02), s * .82, .37, .04), move(block(.36, .09, .46, .03), s, .045, 0), move(block(.32, .06, .42, .03), s, .75, 0)); for (let i = 0; i < 4; i++) list.push(move(block(.14, .035, .38, .01), s * 1.06, .2 + i * .14, 0)); }
  arch(1, .3, .34, 0); arch(.84, .14, .22, .04);
  list.push(move(block(.3, .1, .46, .03), 0, .97, 0), move(block(1.9, .05, .42, .02), 0, .02, 0));
  return weld(list);
}
/** A closed book standing on its foot: boards, a round back with raised bands, page block, clasps. x ±1, y 0..1, z ±1 (thickness). */
function book() {
  const cream = ['#e6dcc2', 1], brass = { kind: KIND.brass, dye: ['#b8924a', 1] };
  const back = lathe([[.98, 0], [1, .02], [1, .98], [.98, 1]], 14).scale(.34, 1, .98).translate(-.94, 0, 0), list = [
    { g: move(block(1.9, 1, .22, .05), .02, .5, .86), own: true }, { g: move(block(1.9, 1, .22, .05), .02, .5, -.86), own: true }, { g: back, own: true },
    { g: move(block(1.74, .93, 1.52, .03), -.02, .5, 0), kind: KIND.bone, dye: cream }];
  for (let i = 0; i < 4; i++) list.push({ g: torus(1, .09, 4, 12, Math.PI * 1.1).rotateX(Math.PI / 2).scale(.36, .35, 1).rotateY(Math.PI * .95).translate(-.95, .16 + i * .225, 0), ...brass });
  for (const y of [.25, .75]) list.push({ g: move(block(.12, .07, 2.1, .02), 1, y, 0), ...brass });
  for (const s of [-1, 1]) for (const [x, y] of [[.82, .06], [.82, .94], [-.7, .06], [-.7, .94]]) list.push({ g: move(block(.34, .11, .06, .02), x, y, s * .99), ...brass });
  return weld(list);
}
/** An open book seen from the front: two curved leaves over boards. Opens toward +Z, x ±1, y 0..1. */
function openBook() {
  const list = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const rise = .34 - .1 * k; list.push({ g: plate({ half: () => .49, x: () => s * .5, z: (u) => { const d = clamp((u * s + 1) / 2); return rise * Math.sin(Math.min(1, d * 1.25) * Math.PI) * .9 + .16 * d - k * .05; }, y: (u, t) => .03 + .94 * t, thick: .02, nx: 9, ny: 6 }), kind: KIND.paper, dye: ['#efe6cf', 1] }); }
    list.push({ g: move(block(1.02, 1.04, .1, .03), s * .52, .52, -.12), own: true });
  }
  list.push({ g: move(block(.16, 1.04, .14, .03), 0, .52, -.14), own: true });
  return weld(list);
}
/** A face to wear: brow, nose, cheeks, an open mouth, eye sockets cut through to the dark. */
function mask() {
  const g = plate({ nx: 14, ny: 18, thick: .12, half: (t) => .8 * Math.sqrt(Math.max(.02, 1 - ((t - .56) / (t > .56 ? .45 : .58)) ** 2)) * (t < .4 ? .72 + .28 * t / .4 : 1), z: (s, t) => {
    const dome = .5 * (1 - s * s) * (.6 + .4 * Math.sin(t * Math.PI)), brow = .12 * Math.exp(-(((t - .7) / .05) ** 2)) * (1 - s * s), nose = .3 * Math.exp(-((s / .12) ** 2)) * smooth(.38, .46, t) * (1 - smooth(.5, .72, t));
    const eye = -.34 * Math.exp(-(((Math.abs(s) - .42) / .2) ** 2) - (((t - .6 - .05 * (Math.abs(s) - .4)) / .045) ** 2)), mouth = -.32 * Math.exp(-((s / .26) ** 4) - (((t - .24) / .07) ** 2)), cheek = .08 * Math.exp(-(((Math.abs(s) - .55) / .2) ** 2) - (((t - .42) / .1) ** 2)); return dome + brow + nose + eye + mouth + cheek; } });
  const p = g.attributes.position, l = g.attributes.loc, dye = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const s = l.getX(i), t = l.getY(i), eye = Math.exp(-(((Math.abs(s) - .42) / .19) ** 2) - (((t - .6) / .042) ** 2)), mouth = Math.exp(-((s / .25) ** 4) - (((t - .24) / .06) ** 2)); const hole = clamp(Math.max(eye, mouth) * 1.8 - .35), tear = Math.exp(-(((Math.abs(s) - .42) / .06) ** 2)) * smooth(.2, .34, t) * (1 - smooth(.55, .57, t)) + Math.exp(-((s / .05) ** 2)) * smooth(.74, .8, t); if (l.getZ(i) < 0 || hole > .3) dye.set([.012, .01, .014, l.getZ(i) > 0 ? hole : .85], i * 4); else dye.set([.32, .015, .02, clamp(tear) * .85], i * 4); }
  g.setAttribute('dye', new BufferAttribute(dye, 4)); return g;
}
/** Folded paper bird wing or panel: hard creases, no thickness to speak of. */
function fold(n = 5) {
  const pos = [], loc = [], tri = (...v) => { for (const [x, y, z] of v) { pos.push(x, y, z); loc.push(clamp(x, -1, 1), y, 2); } };   // 2: small print, see `paper`
  const root = [0, 0, 0]; for (let i = 0; i < n; i++) { const a = (i / n - .5) * 1.15, b = ((i + 1) / n - .5) * 1.15, m = (a + b) / 2, r = (k) => .72 + .28 * Math.cos((k / n - .5) * 3), A = [Math.sin(a) * r(i), Math.cos(a) * r(i), .0], B = [Math.sin(b) * r(i + 1), Math.cos(b) * r(i + 1), 0], M = [Math.sin(m) * r(i + .5) * .97, Math.cos(m) * r(i + .5) * .97, .16]; tri(root, B, M); tri(root, M, A); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('loc', new BufferAttribute(new Float32Array(loc), 3)); g.computeVertexNormals(); return g;
}
/** A disc for a veil: loc.x, loc.z carry the angle, loc.y runs from inner rim to outer. Lies in XZ. */
function annulus(inner, steps = 48, rings = 3) {
  const seg = steps;
  const pos = [], nor = [], loc = [], idx = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, t = j / rings, r = inner + (1 - inner) * t; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); nor.push(0, 1, 0); loc.push(Math.cos(a), t, Math.sin(a)); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('loc', new BufferAttribute(new Float32Array(loc), 3)); return g.setIndex(idx);
}
/** A curved pane for a veil: x ±1, y 0..1, bowed toward +Z, corners cut. */
const pane = () => { const g = plate({ half: (t) => t < .16 ? .7 + t * 1.9 : t > .84 ? .7 + (1 - t) * 1.9 : 1, z: (s) => .34 * (1 - s * s), thick: 0, nx: 10, ny: 10 }); const n = g.attributes.position.count / 2, ix = g.index.array, keep = []; for (let i = 0; i < ix.length; i += 3) if (ix[i] < n && ix[i + 1] < n && ix[i + 2] < n) keep.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(keep); return g; };   // one skin of it is enough
const chain = () => { const list = []; for (let i = 0; i < 8; i++) list.push(torus(.62, .2, 5, 10).scale(1, 1.45, 1).rotateY(i % 2 * Math.PI / 2).scale(1, .078, 1).translate(0, .062 + i * .125, 0)); return weld(list); };
const strut = (a, b, r) => { const d = new Vector3(...b).sub(new Vector3(...a)), g = new CylinderGeometry(r, r, d.length(), 6, 1); return along(g, d.toArray(), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };

/** Lightning caught between two points: a zigzag with branches. */
const bolt = () => { const z = [[0, 0, 0], [.55, .14, .2], [-.35, .3, -.1], [.6, .47, .1], [-.5, .63, -.2], [.4, .8, .15], [0, 1, 0]], l = []; for (let i = 0; i < z.length - 1; i++) l.push(strut(z[i], z[i + 1], .11 - .012 * i)); l.push(strut(z[2], [-1.3, .42, .3], .06), strut([-1.3, .42, .3], [-1.1, .56, .5], .035), strut(z[4], [-1.5, .8, -.4], .05), strut(z[3], [1.5, .6, -.3], .055)); return weld(l); };
/** Half a broken geode, open toward +Z: chipped stone outside, a lining of crystal points inside. */
function geode() {
  const list = [], out = [], idx = [], seg = 22, rings = detail < 1 ? 4 : 7, edge = (a) => 1 + .1 * Math.sin(a * 3 + .7) + .07 * Math.sin(a * 7), at = (a, t, r) => { const th = t * Math.PI * .5, k = r * edge(a) * (1 + .07 * Math.sin(a * 5 + t * 9)); return [Math.cos(a) * Math.sin(th) * k, Math.sin(a) * Math.sin(th) * k, -Math.cos(th) * r * .9]; };
  for (const [r, flip] of [[1, 0], [.8, 1]]) { const base = out.length / 3; for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) out.push(...at(i / seg * TAU, j / rings, r)); for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); } if (!flip) for (let i = 0; i < seg; i++) { const a = rings * (seg + 1) + i, b = a + (rings + 1) * (seg + 1); idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); g.setIndex(idx); g.computeVertexNormals(); list.push({ g, own: true });
  const core = ball(.3, 10, 7).translate(0, 0, -.55); list.push({ g: core, kind: KIND.ice, dye: ['#efe0ff', .8] });
  for (let i = 0, n = detail < 1 ? 14 : 26; i < n; i++) { const a = i * 2.4, t = .16 + .8 * (i / n), [x, y, z] = at(a, t, .82), h = .3 + .28 * rand(i + 5), c = crystal(i, 5).scale(.09 + .05 * rand(i), h, .09 + .05 * rand(i + 9)); list.push({ g: along(c, [-x * .9, -y * .9, -z * .7 + .35], x, y, z), kind: KIND.ice, dye: ['#b884ff', .85] }); }
  return weld(list);
}
/** An eye that looks along +Z: lids of the piece's own stuff, a lit iris, a slit. */
const eye = () => weld([{ g: ball(1, 16, 10).scale(.62, .62, .5), kind: KIND.porcelain, dye: ['#fbf4e2', 1] }, { g: ball(.4, 14, 8).scale(1, 1, .5).translate(0, 0, .36), kind: KIND.energy }, { g: ball(.2, 8, 8).scale(.5, 1.5, .5).translate(0, 0, .52), kind: KIND.iron, dye: ['#060408', 1] }, ...[1, -1].map((s) => ({ g: limb([[-1.15, 0, 0], [-.5, s * .56, .34], [.5, s * .56, .34], [1.15, 0, 0]], (t) => .13 * Math.sin(Math.PI * (.12 + .76 * t)) + .02, { rings: 12, sides: 6 }), kind: KIND.gilt }))]);
/** A leaf of a great door, hinge at x = -1: stiles, rails, two sunk panels, studs, a pull. */
const door = () => weld([{ g: plate({ half: () => 1, z: () => 0, thick: .12, nx: 2, ny: 4 }) }, ...[-.88, .88].map((x) => move(block(.24, 1, .2, .03), x, .5, .02)), ...[.05, .5, .95].map((y) => move(block(2, .1, .22, .03), 0, y, .02)), ...[[-.88, .25], [-.88, .75], [.88, .25], [.88, .75], [0, .5]].map(([x, y]) => ({ g: ball(.09, 8, 6).scale(1, .5, 1).translate(x, y, .14), kind: KIND.brass })), { g: torus(.14, .035, 6, 14).scale(1, .5, 1).translate(.6, .46, .18), kind: KIND.brass }]);
const stele = () => weld([{ g: plate({ half: (t) => t > .7 ? Math.sqrt(Math.max(.02, 1 - ((t - .7) / .3) ** 2)) : 1, z: () => 0, y: (s, t) => t * (1 - .05 * smooth(.2, 1, s)), thick: .5, nx: 6, ny: 12 }) }, move(block(2.5, .1, 1.1, .05), 0, .05, -.25)]);
/** One volume on a shelf, seen from its spine (-X): cheap enough for a library. */
const tome = () => weld([{ g: move(block(2, 1, 2, .14), 0, .5, 0), own: true }, { g: move(block(1.9, .04, 1.5, .01), .1, 1, 0), kind: KIND.bone, dye: ['#e6dcc2', 1] }, ...[.2, .8].map((y) => ({ g: move(block(.2, .05, 2.1, .02), -.95, y, 0), kind: KIND.brass, dye: ['#b8924a', 1] }))]);
/** A winding key: shaft and a pierced butterfly bow. */
const key = () => weld([lathe([[.16, 0], [.16, .62], [.24, .64], [.24, .7], [0, .7]], 10), ...[-1, 1].map((s) => torus(.4, .13, 8, 18).scale(1, .5, 1).translate(s * .5, .82, 0))]);
const bowl = () => weld([lathe([[0, 0], [.6, .06], [1, .34], [1.06, .36], [.98, .3], [.56, .12], [0, .08]], 20)]);

export const FINE = {
  bolt: unit('bolt', bolt), geode: unit('geode', geode), eye: unit('eye', eye), eyelet: () => made('low|eye', eye, .5), door: unit('door', door), stele: unit('stele', stele), tome: unit('tome', tome), key: unit('key', key), bowl: unit('bowl', bowl),
  spike: unit('spike', () => limb([[0, 0, 0], [0, .5, 0], [0, 1, 0]], (t) => (1 - t) ** .85 + .004, { rings: 7, sides: 8, bump: (t, a) => .1 * Math.cos(a * 4) * (1 - t) })),
  horn: unit('horn', () => limb([[0, 0, 0], [.02, .3, 0], [.14, .58, 0], [.34, .82, 0], [.62, 1, 0]], (t) => .115 * (1 - t) ** .8 + .003, { rings: 18, sides: 9, bump: (t) => .11 * Math.sin(t * 64) * (1 - t) * (t < .7 ? 1 : 0) })),   // true to scale: see TRUE
  tusk: unit('tusk', () => limb([[0, 0, 0], [.16, .3, 0], [.2, .65, 0], [.05, 1, 0]], (t) => .1 * (1 - t) ** .7 + .003, { rings: 9, sides: 7 })),
  shard: unit('shard', () => crystal(1)), shard2: unit('shard2', () => crystal(5, 5)),
  cluster: unit('cluster', () => weld([[0, 0, 1, 0], [.5, .1, .72, .5], [-.55, -.1, .64, -.55], [.1, .5, .55, .2], [-.1, -.5, .6, -.1], [.42, -.4, .42, .7], [-.4, .42, .44, -.8]].map(([x, z, h, lean], i) => { const c = crystal(i + 2, 5 + i % 2).scale(.42, h, .42).rotateZ(-lean * .7).rotateX(z * .8).translate(x * .5, 0, z * .5); const y = c.attributes.position, l = c.attributes.loc; for (let k = 0; k < y.count; k++) l.setY(k, clamp(l.getY(k))); return c; }))),
  plate: unit('plate', () => weld([{ g: plate({ half: (t) => .72 + .32 * Math.sin(Math.min(1, t * 1.3) * Math.PI * .5) - .5 * smooth(.62, 1, t), z: (s, t) => .5 * (1 - s * s) * (.7 + .3 * Math.sin(t * Math.PI)) + .12 * smooth(.76, .84, Math.max(Math.abs(s), Math.abs(t * 2 - 1))) , thick: .22, nx: 12, ny: 12 }) }, ...rivets([[-.62, .12, .42], [.62, .12, .42], [-.82, .55, .34], [.82, .55, .34], [0, .94, .62]]).map((g) => ({ g }))])),
  shield: unit('shield', () => weld([{ g: plate({ half: (t) => t < .5 ? Math.sin(t * Math.PI) ** .7 * .98 + .02 : .98 + .06 * Math.sin((t - .5) * TAU), z: (s, t) => .55 * (1 - s * s) + .16 * smooth(.8, .88, Math.abs(s)) + .1 * smooth(.05, 0, Math.abs(s)), y: (s, t) => t - .06 * t * (1 - Math.abs(s)) * smooth(.8, 1, t) + .04 * smooth(.7, 1, Math.abs(s)) * smooth(.8, 1, t), thick: .16, nx: 14, ny: 14 }) }, { g: ball(.2, 12, 8).scale(1, .42, .8).translate(0, .56, .6), kind: KIND.energy }])),
  page: unit('page', () => plate({ half: () => 1, z: (s, t) => .5 * Math.sin(t * 4.2 - .6) + .55 * s * s * (t - .3), y: (s, t) => t - .03 * s * s, thick: .03, nx: 7, ny: 10 })),
  fold: unit('fold', () => fold()), book: unit('book', book), openbook: unit('openbook', openBook),
  box: unit('box', () => { const g = block(2, 1, 2, .1).translate(0, .5, 0); return weld([{ g, own: true }]); }),
  bracket: unit('bracket', () => weld([move(block(2, .24, 2, .06), 0, .12, 0), move(block(1.6, .62, 1.6, .1), 0, .5, 0), move(block(1.9, .18, 1.9, .05), 0, .86, 0), ...rivets([[-.7, .5, .82], [.7, .5, .82], [-.7, .5, -.82], [.7, .5, -.82]])])),
  tower: unit('tower', () => { const l = [move(block(1.7, .74, 1.7, .06), 0, .37, 0), move(block(2, .1, 2, .04), 0, .77, 0)]; for (const x of [-.8, 0, .8]) for (const z of [-.8, 0, .8]) if (x || z) l.push(move(block(.44, .2, .44, .04), x, .9, z)); for (const s of [-1, 1]) l.push({ g: move(block(.16, .34, .06, .01), 0, .42, s * .86), kind: KIND.energy }, { g: move(block(.06, .34, .16, .01), s * .86, .42, 0), kind: KIND.energy }); return weld(l); }),
  fin: unit('fin', () => plate({ half: (t) => (.35 + .9 * t) * (1 - .45 * smooth(.7, 1, t)), z: (s, t) => .55 * Math.cos(s * Math.PI * 3.5) * (1 - .5 * t), y: (s, t) => t * (1 - .12 * Math.abs(Math.sin(s * Math.PI * 1.75)) * smooth(.5, 1, t) - .16 * s * s), thick: .5, nx: 14, ny: 7 })),
  blade: unit('blade', () => plate({ half: (t) => (.55 + .5 * Math.sin(Math.min(1, t * 1.6) * Math.PI * .6)) * (1 - smooth(.55, 1, t) * .98), x: (t) => .4 * t * t, z: (s) => 1 - Math.abs(s), thick: 1.2, nx: 6, ny: 12 })),
  petal: unit('petal', () => plate({ half: (t) => Math.sin(Math.PI * t ** .8) * .95 + .03, z: (s, t) => 2.2 * t * t - .9 * Math.abs(s) * Math.sin(t * Math.PI), thick: .3, nx: 6, ny: 9 })),
  feather: unit('feather', () => plate({ half: (t) => (.35 + .65 * Math.sin(Math.min(1, t * 1.5) * Math.PI * .5)) * (1 - smooth(.78, 1, t) * .9) * (1 - .1 * ((t * 13) % 1) * smooth(.3, .6, t)), x: (t) => .3 * t * t, z: (s, t) => 1.4 * t * t - .7 * Math.abs(s), thick: .3, nx: 2, ny: 12 })),
  banner: unit('banner', () => plate({ half: (t) => 1 - .06 * Math.sin(t * 9), z: (s, t) => .35 * Math.sin(s * 5 + t * 2.5) * (.25 + t), y: (s, t) => t * (.93 + .07 * Math.abs(Math.sin(s * 8 + 1)) * 1), thick: .03, nx: 12, ny: 12 })),
  orb: unit('orb', () => ball(1, 16, 11).translate(0, 1, 0).scale(1, .5, 1)),
  rock: unit('rock', () => boulder(3)), rock2: unit('rock2', () => boulder(17)), rock3: unit('rock3', () => boulder(31, 2, 12)),
  ring: unit('ring', () => { const g = torus(1, .035, 6, 56).rotateX(Math.PI / 2), h = torus(1.1, .014, 5, 56).rotateX(Math.PI / 2), l = [g, h]; for (let i = 0; i < 12; i++) l.push(move(block(.05, .05, .15, .012), 0, 0, 1.06).rotateY(i / 12 * TAU)); return weld(l); }),
  hoop: unit('hoop', () => torus(1, .022, 6, 64).rotateX(Math.PI / 2)),
  band: unit('band', () => { const l = [lathe([[.98, -.16], [1.08, -.16], [1.12, -.1], [1.06, -.05], [1.06, .05], [1.12, .1], [1.08, .16], [.98, .16]], 28)]; for (let i = 0; i < 8; i++) l.push(move(ball(.05, 5, 4), 0, 0, 1.08).rotateY(i / 8 * TAU)); return weld(l); }),
  gear: unit('gear', () => wheel(18, 5)), cog: unit('cog', () => wheel(10, 4)),
  coil: unit('coil', () => { const pts = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU * 6, r = 1 - .45 * i / 72; pts.push(new Vector3(Math.cos(a) * r, .04 + .78 * i / 72, Math.sin(a) * r)); } return weld([new TubeGeometry(new CatmullRomCurve3(pts), 90, .085, 5, false), { g: lathe([[.42, 0], [.4, .1], [.3, .8], [.44, .86], [.2, .9]], 12), kind: KIND.iron, dye: ['#2a2622', .8] }, lathe([[1.2, 0], [1.24, .03], [1.1, .06], [0, .06]], 20), { g: ball(.42, 14, 10).scale(1, .3, 1).translate(0, .95, 0), kind: KIND.energy }]); }),
  flask: unit('flask', () => lathe([[0, 0], [.55, .01], [.82, .05], [.95, .12], [1, .2], [1.03, .27], [1.02, .34], [.97, .42], [.9, .5], [.72, .58], [.5, .66], [.38, .72], [.34, .78], [.32, .9], [.36, .95]], 32)),
  vial: unit('vial', () => weld([{ g: lathe([[0, 0], [.55, .01], [.82, .05], [1, .2], [1.02, .34], [.9, .5], [.5, .66], [.34, .74], [.32, .9]], 18) }, { g: lathe([[.32, .88], [.44, .89], [.46, .93], [.42, .96], [.3, .96]], 14), kind: KIND.brass, dye: ['#b8924a', 1] }, { g: lathe([[.28, .94], [.3, 1], [.22, 1.05], [0, 1.05]], 10), kind: KIND.bark, dye: ['#8a6238', 1] }])),
  rod: unit('rod', () => lathe([[1, 0], [1.25, .015], [1.25, .05], [.95, .07], [.86, .5], [.74, .93], [.98, .94], [1, .985], [.6, 1], [0, 1]], 10)),
  pipe: unit('pipe', () => weld([{ g: lathe([[.4, 0], [.9, .1], [1, .16], [1, .99], [1.06, 1], [.86, 1], [.84, .7]], 16) }, { g: move(block(.9, .035, .16, .01), 0, .22, .96), kind: KIND.iron, dye: ['#0c0a0c', 1] }, lathe([[1, .3], [1.1, .31], [1.1, .335], [1, .345]], 16), lathe([[1, .9], [1.14, .91], [1.14, .94], [1, .95]], 16)])),
  chimney: unit('chimney', () => weld([lathe([[1.25, 0], [1.3, .08], [1.02, .12], [.86, .74], [1.12, .8], [1.16, .97], [1, 1], [.72, 1], [.7, .8]], 14), { g: new CylinderGeometry(.7, .7, .02, 14).translate(0, .9, 0), kind: KIND.energy }, ...[.32, .52].map((y) => lathe([[.94, y], [1.08, y + .01], [1.06, y + .05], [.92, y + .06]], 14))])),
  mask: unit('mask', mask), frame: unit('frame', doorway), chain: unit('chain', chain),
  hammer: unit('hammer', () => weld([{ g: lathe([[.2, 0], [.26, .02], [.2, .06], [.16, .4], [.18, .72], [0, .72]], 10) }, { g: lathe([[0, -.95], [.62, -.95], [.7, -.86], [.62, -.74], [.56, -.5], [.6, .5], [.62, .74], [.7, .86], [.62, .95], [0, .95]], 16).rotateZ(Math.PI / 2).scale(1, .3, 1).translate(0, .84, 0), own: true }])),
  drone: unit('drone', () => weld([{ g: new IcosahedronGeometry(.62, 1).scale(1, .6, 1.2).translate(0, .5, 0), kind: KIND.iron }, { g: ball(.26, 10, 8).scale(1, .6, .6).translate(0, .5, .7), kind: KIND.energy }, ...[-1, 1].flatMap((s) => [{ g: move(block(.1, .7, 1.3, .03).rotateZ(s * .35), s * .85, .5, -.1), kind: KIND.iron }, { g: move(block(.05, .5, .08, .01).rotateZ(s * .35), s * .93, .5, .58), kind: KIND.energy }])])),
  barrel: unit('barrel', () => weld([lathe([[.5, 0], [1, .02], [1.05, .16], [.8, .2], [.74, .82], [1, .86], [1.05, .97], [.9, 1], [.6, 1], [.56, .8]], 16), { g: new CylinderGeometry(.56, .56, .02, 16).translate(0, .88, 0), kind: KIND.energy }, ...[0, 1, 2, 3].map((i) => move(block(.16, .56, .3, .04), 0, .5, .84).rotateY(i / 4 * TAU))])),
  lantern: unit('lantern', () => weld([{ g: new IcosahedronGeometry(.5, 1).scale(1, .55, 1).translate(0, .46, 0), kind: KIND.energy }, lathe([[.2, 0], [.8, .03], [.84, .12], [.7, .16]], 8), lathe([[.72, .74], [.9, .77], [.5, .9], [.12, 1], [0, 1]], 8), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i / 8 * TAU; return strut([Math.cos(a) * .74, .13, Math.sin(a) * .74], [Math.cos(a) * .74, .76, Math.sin(a) * .74], .05); })])),
  rib: unit('rib', () => limb([[0, 0, 0], [.34, .1, .02], [.5, .42, .1], [.4, .78, .24], [.08, 1, .4]], (t) => .05 * (1 - t * .5), { rings: 14, sides: 6, flat: .6 })),
  bough: unit('bough', () => weld([limb([[0, 0, 0], [.05, .22, .02], [.0, .48, -.03], [.16, .74, .02], [.1, 1, 0]], (t) => .062 * (1 - t * .86), { rings: 14, sides: 7, bump: (t, a) => .12 * Math.sin(a * 3 + t * 14) }), ...[[[.03, .3, 0], [.26, .4, .1], [.36, .62, .08], .034], [[.0, .46, -.02], [-.24, .56, -.1], [-.3, .82, -.06], .032], [[.12, .66, .01], [.36, .74, -.08], [.5, .94, -.04], .026], [[.15, .78, .01], [.02, .86, .16], [-.06, 1.02, .2], .02], [[.28, .42, .1], [.46, .44, .2], [.56, .58, .24], .018], [[-.25, .62, -.1], [-.42, .64, -.2], [-.5, .78, -.22], .017]].map(([a, b, c, r]) => limb([a, b, c], (t) => r * (1 - t * .85), { rings: 6, sides: 5 }))])),
  whip: unit('whip', () => limb([[0, 0, 0], [.05, .5, 0], [.35, .9, 0], [.8, 1, 0], [1.05, .84, 0]], (t) => .035 * (1 - t * .7), { rings: 14, sides: 6 })),
  flame: unit('flame', () => weld([0, 1, 2].map((i) => { const g = plate({ half: () => 1, z: (s, t) => .3 * Math.sin(t * 5 + i * 2) * t, thick: 0, nx: 4, ny: 7 }), n = g.attributes.position.count / 2, ix = g.index.array, keep = []; for (let k = 0; k < ix.length; k += 3) if (ix[k] < n && ix[k + 1] < n && ix[k + 2] < n) keep.push(ix[k], ix[k + 1], ix[k + 2]); g.setIndex(keep); return g.rotateY(i * Math.PI / 3); }))),
  foliage: unit('foliage', () => { const l = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, e = .2 + (i % 3) * .35; l.push(plate({ half: (t) => Math.sin(Math.PI * t ** .8) * .3 + .01, z: (s, t) => .3 * t * t - .1 * Math.abs(s), thick: .01, nx: 2, ny: 4 }).rotateX(Math.PI / 2 - e).rotateY(a)); } return weld(l); }),
  dial: unit('dial', () => { const l = [{ g: lathe([[0, .1], [.86, .1], [.88, .16], [.96, .18], [1, .1], [1, -.1], [0, -.1]], 40).rotateX(Math.PI / 2), kind: KIND.brass }, { g: new CylinderGeometry(.85, .85, .02, 40).rotateX(Math.PI / 2).translate(0, 0, .11), kind: KIND.porcelain, dye: ['#efe6d0', 1] }]; for (let i = 0; i < 12; i++) l.push({ g: move(block(i % 3 ? .035 : .06, i % 3 ? .1 : .18, .04, .01), 0, .7, .13).rotateZ(-i / 12 * TAU), kind: KIND.iron, dye: ['#17141a', 1] }); return weld(l).translate(0, 0, 0); }),
  hand: unit('hand', () => weld([plate({ half: (t) => .35 + .75 * Math.exp(-(((t - .72) / .12) ** 2)) * (t < .9 ? 1 : .6) - .3 * smooth(.85, 1, t), z: (s) => .3 * (1 - Math.abs(s)), thick: .3, nx: 4, ny: 14 }), { g: plate({ half: (t) => .3 * Math.sin(Math.PI * t), z: (s) => .3 * (1 - Math.abs(s)), y: (s, t) => .5 - t * .22, thick: .3, nx: 4, ny: 4 }) }])),
  pane: unit('pane', pane), disc: unit('disc', () => annulus(.3)), gap: unit('gap', () => plate({ half: (t) => t > .72 ? Math.sqrt(Math.max(.01, 1 - ((t - .72) / .28) ** 2)) : 1, z: () => 0, thick: 0, nx: 6, ny: 10 })),
};
/** Curved limbs keep their own proportions: for these only the length of `size` counts. */
export const TRUE = new Set(['horn', 'tusk', 'rib', 'bough', 'whip', 'fold']);
/** The same shapes at half the steps. */
export const THRIFTY = Object.fromEntries(Object.entries(FINE).map(([k, f]) => [k, f.low ?? f]));
