// Built anatomy for creatures: horns, plates, spines, crowns, crystals, gears, fins, relics.
//
// A kit is every added piece of one creature merged into at most four skinned meshes (hide, metal, glow, veil), each
// vertex bound rigidly to one joint of the creature's own skeleton. So a horn follows the head through every take,
// costs no extra node, socket or matrix, and a boss in full regalia adds three draw calls, not sixty.
//
// Pieces animate in the vertex shader about a pivot (`aPivot`): they spin or sway about `aSpin.xyz`, and grow from
// or collapse into the pivot by group (`uGrow`), which is how armour falls away and a second form unfolds.
//   group 0  always there          group 1  phase-one armour, shed later
//   group 2  revealed in phase two  group 3  revealed in the final phase
// Geometry is cached per recipe and shared; materials and uniforms belong to the instance (fade, charge, phase).
// What a piece is made of, and what it looks like close to, is in surface.js.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, LatheGeometry,
  Matrix3, Matrix4, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, OctahedronGeometry, Quaternion, RGBADepthPacking,
  SkinnedMesh, Sphere, TorusGeometry, Vector2, Vector3, AdditiveBlending, DoubleSide,
} from 'three';
import { KIND, lifeUniforms, patchSurface, patchVeil } from './surface.js';

const UP = new Vector3(0, 1, 0);
const units = new Map();
const unit = (key, make) => { let g = units.get(key); if (!g) units.set(key, g = make()); return g; };
const facet = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const lathe = (profile, sides) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides);

/** A shoulder guard: three overlapping lames cupped over the joint, longest along X, crowned along +Y, its rim tucked in. */
function pauldron() {
  const pos = [], idx = [], N = 6, rows = [[-1, .1, .62], [-.42, .86, .98], [-.42, .7, .86], [.2, 1, 1], [.2, .8, .86], [.72, .74, .72], [1.12, .3, .16]];
  for (const [x, top, wide] of rows) for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1, edge = Math.abs(s) === 1; pos.push(x - .12 * s * s, edge ? -.35 : top * (1 - .72 * s * s), s * wide); }
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return facet(g);
}

function horn() {
  // Annulated keratin ridges, buried collar, 5-sided cross-section, helical sweep (70 tris <= 72 cap).
  const g = facet(lathe([[.74, -.07], [1.06, .04], [.82, .16], [.95, .28], [.66, .44], [.75, .56], [.38, .77], [0, 1]], 5));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.max(0, y);
    const tw = t * .72, c = Math.cos(tw), s = Math.sin(tw);
    p.setXYZ(i, x * c - z * s + 2.35 * t * t, y, x * s + z * c - .48 * t * t * (1 - .25 * t));
  }
  g.computeVertexNormals();
  return g;
}
/** Asymmetric 5-sided crystal prism with buried root and beveled crown (40 tris). */
function shard() {
  const ang = [0, 1.18, 2.52, 3.88, 5.14], rad = [1.04, .84, 1.1, .78, .95], N = 5;
  const rows = [[-.05, .42, 0, 0], [.16, .88, -.02, .01], [.68, 1.0, .05, -.03], [.84, .62, .1, -.06]];
  const pos = [], idx = [];
  const ring = ([y, k, ox, oz]) => { const b = pos.length / 3; for (let i = 0; i < N; i++) pos.push(Math.cos(ang[i]) * rad[i] * k + ox, y, Math.sin(ang[i]) * rad[i] * k + oz); return b; };
  const base = pos.length / 3; pos.push(0, -.08, 0);
  const r = rows.map(ring);
  const tip = pos.length / 3; pos.push(.14, 1, -.09);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(base, r[0] + i, r[0] + j); }
  for (let k = 0; k + 1 < r.length; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(r[k] + i, r[k + 1] + i, r[k + 1] + j, r[k] + i, r[k + 1] + j, r[k] + j); }
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(r[3] + i, tip, r[3] + j); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return facet(g);
}
/** Chamfered laminar armor plate with raised central keel and beveled edge lip (50 tris). */
function plate() {
  const rows = [[-.04, .82, .22, .86, -.36], [.16, 1.0, .18, 1.06, -.44], [.72, .94, .2, 1.0, -.42], [1.0, .54, .12, .62, -.28]];
  const xs = [-1, -.74, 0, .74, 1], pos = [], idx = [];
  for (const [y, w, lip, keel, bk] of rows) {
    for (const s of xs) {
      const a = Math.abs(s), z = a > .9 ? lip : a > .5 ? lip + (keel - lip) * .68 : keel;
      pos.push(s * w, y, z);
    }
    pos.push(-w, y, bk, w, y, bk);
  }
  const S = 7; // 5 front + 2 back per row
  for (let r = 0; r + 1 < rows.length; r++) {
    const a = r * S, b = a + S;
    for (let i = 0; i < 4; i++) idx.push(a + i, a + i + 1, b + i + 1, a + i, b + i + 1, b + i);
    idx.push(a + 5, b + 5, b + 6, a + 5, b + 6, a + 6); // back
    idx.push(a + 0, b + 0, b + 5, a + 0, b + 5, a + 5); // left rim
    idx.push(a + 4, a + 6, b + 6, a + 4, b + 6, b + 4); // right rim
  }
  // bottom & top caps
  const top = (rows.length - 1) * S;
  idx.push(0, 5, 1, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 4);
  idx.push(top + 0, top + 1, top + 5, top + 1, top + 2, top + 5, top + 2, top + 6, top + 5, top + 2, top + 3, top + 6, top + 3, top + 4, top + 6);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return facet(g);
}
/** Curved spine-ribbed silhouette with notched margin: rows = [y, wL, wR, xSpine, zCurve, ribHalf]. */
function vane(rows) {
  const pos = [], idx = [], n = rows.length;
  pos.push(rows[0][3], rows[0][0], rows[0][4]);
  for (let r = 1; r < n - 1; r++) {
    const [y, wL, wR, sx, z, rib] = rows[r];
    pos.push(sx - wL, y, z, sx, y, z + rib, sx + wR, y, z, sx, y, z - rib);
  }
  const tip = pos.length / 3;
  pos.push(rows[n - 1][3], rows[n - 1][0], rows[n - 1][4]);
  const ring = (r) => 1 + (r - 1) * 4;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(0, ring(1) + j, ring(1) + i); }
  for (let r = 1; r + 2 < n; r++) {
    const a = ring(r), b = ring(r + 1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(a + i, a + j, b + j, a + i, b + j, b + i); }
  }
  const last = ring(n - 2);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(last + i, last + j, tip); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return facet(g);
}

/** Unit pieces: base at the origin, one unit long along +Y, one unit of radius. Scaled when placed. */
export const PARTS = {
  // A carinated spine with a buried collar, fluted shoulder and swept point.
  spike: () => unit('spike', () => {
    const g = facet(lathe([[.68, -.08], [1, .13], [.68, .38], [.33, .76], [0, 1]], 5));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i);
      p.setZ(i, p.getZ(i) * .78 - 1.12 * t * t);
    }
    g.computeVertexNormals();
    return g;
  }),
  horn: () => unit('horn', horn),
  shard: () => unit('shard', shard),
  plate: () => unit('plate', plate),
  pauldron: () => unit('pauldron', pauldron),
  box: () => unit('box', () => new BoxGeometry(2, 1, 2).translate(0, .5, 0)),
  // Curved spine-ribbed silhouettes with notched margins (fin 32t, petal 32t, feather 24t).
  fin: () => unit('fin', () => vane([[0, 0, 0, 0, 0, 0], [.14, .88, .96, .02, -.02, .22], [.42, .94, .68, .08, -.1, .18], [.62, .56, .84, .14, -.2, .14], [.84, .44, .28, .2, -.34, .09], [1, 0, 0, .26, -.48, 0]])),
  petal: () => unit('petal', () => vane([[0, 0, 0, 0, 0, 0], [.18, .58, .58, 0, .02, .18], [.48, 1.0, 1.0, 0, .1, .16], [.68, .72, .84, 0, .2, .12], [.86, .52, .46, 0, .34, .07], [1, 0, 0, 0, .48, 0]])),
  feather: () => unit('feather', () => vane([[0, 0, 0, 0, 0, 0], [.24, .68, .96, .04, .04, .16], [.54, .82, .62, .12, .14, .12], [.8, .48, .56, .22, .28, .07], [1, 0, 0, .3, .42, 0]])),
  orb: () => unit('orb', () => new OctahedronGeometry(1, 1).translate(0, 1, 0).scale(1, .5, 1)),
  rock: () => unit('rock', () => facet(new IcosahedronGeometry(1, 0).translate(0, 1, 0).scale(1, .5, .86))),
  ring: () => unit('ring', () => new TorusGeometry(1, .07, 5, 28).rotateX(Math.PI / 2)),
  band: () => unit('band', () => new TorusGeometry(1, .16, 4, 20).rotateX(Math.PI / 2)),
  gear: () => unit('gear', () => { const parts = [new TorusGeometry(1, .1, 4, 12).rotateX(Math.PI / 2)]; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push(new BoxGeometry(.2, .16, .26).translate(0, 0, 1.16).rotateY(a)); } for (let i = 0; i < 2; i++) parts.push(new BoxGeometry(.1, .1, 2).rotateY(i / 2 * Math.PI)); return weld(parts); }),
  vial: () => unit('vial', () => lathe([[0, 0], [.7, .04], [1, .3], [.92, .56], [.34, .74], [.3, .92], [.44, 1]], 8)),
  rod: () => unit('rod', () => new CylinderGeometry(.7, 1, 1, 6, 1).translate(0, .5, 0)),
  mask: () => unit('mask', () => { const g = new IcosahedronGeometry(1, 1).scale(.78, 1.12, .42).translate(0, 1.12, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * .2); g.computeVertexNormals(); return g.scale(1, .45, 1); }),
  frame: () => unit('frame', () => weld([new BoxGeometry(.16, 1, .16).translate(-1, .5, 0), new BoxGeometry(.16, 1, .16).translate(1, .5, 0), new BoxGeometry(2.3, .14, .2).translate(0, 1, 0), new BoxGeometry(2.16, .08, .14).translate(0, .02, 0)])),
};
function weld(list) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } const ix = g.index; if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i); base += p.count; g.dispose(); }
  const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); out.setIndex(idx); return out;
}

const _m = new Matrix4(), _n = new Matrix3(), _q = new Quaternion(), _r = new Quaternion(), _s = new Vector3(), _v = new Vector3(), _d = new Vector3(), _c = new Color(), _c2 = new Color();

/**
 * Where the joints are in the bind pose, and how far the body reaches from each (`hull`), so that a piece can be set
 * on the surface without knowing the species: rig.on('chest', 'up') is the top of the ribcage.
 */
export function measureRig(meshes) {
  const skinned = meshes.filter((m) => m.isSkinnedMesh && m.geometry.attributes.skinIndex && !m.userData.kit);
  const first = skinned[0]; if (!first) return null;
  const skeleton = first.skeleton, toLocal = new Matrix4().copy(first.bindMatrix).invert();
  const bones = new Map();
  skeleton.bones.forEach((bone, index) => {
    const pos = new Vector3().setFromMatrixPosition(_m.copy(skeleton.boneInverses[index]).invert().premultiply(toLocal));
    bones.set(bone.name, { index, pos, min: new Vector3(0, 0, 0), max: new Vector3(0, 0, 0), n: 0 });
  });
  const list = [...bones.values()];
  for (const mesh of skinned) {
    if (mesh.skeleton !== skeleton) continue;
    const p = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, step = Math.max(1, Math.floor(p.count / 9000));
    for (let i = 0; i < p.count; i += step) {
      let best = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; best = si.getComponent(i, k); } }
      const b = list[best]; if (!b || w < .45) continue;
      _v.fromBufferAttribute(p, i).sub(b.pos); b.min.min(_v); b.max.max(_v); b.n++;
    }
  }
  const rig = {
    skeleton, source: first, bones,
    has: (name) => bones.has(name),
    at: (name) => bones.get(name)?.pos ?? null,
    /** A point on the body's surface by the joint: side is up|down|left|right|front|back, `along` slides it forward. */
    on(name, side = 'up', inset = 0, along = 0) {
      const b = bones.get(name); if (!b) return null;
      const out = b.pos.clone();
      if (side === 'up') out.y += Math.max(.02, b.max.y) - inset; else if (side === 'down') out.y += Math.min(-.02, b.min.y) + inset;
      else if (side === 'left') out.x += Math.max(.02, b.max.x) - inset; else if (side === 'right') out.x += Math.min(-.02, b.min.x) + inset;
      else if (side === 'front') out.z += Math.max(.02, b.max.z) - inset; else if (side === 'back') out.z += Math.min(-.02, b.min.z) + inset;
      out.z += along; return out;
    },
    girth: (name) => { const b = bones.get(name); return b ? Math.max(.06, (b.max.x - b.min.x) / 2) : .2; },
    reach: (name) => { const b = bones.get(name); return b ? Math.max(.06, b.max.y) : .2; },
  };
  // Overall size of the animal in bind space: recipes scale their pieces by it, so a hound and a treant share one.
  const box = { min: new Vector3(Infinity, Infinity, Infinity), max: new Vector3(-Infinity, -Infinity, -Infinity) };
  // Wings and tail are left out of the measure: a drake is dressed as the animal it is, not as its wingspan.
  for (const [name, b] of bones) if (b.n && !/^(wing|fing|tail|cloth|tend|shard)/i.test(name)) { box.min.min(_v.copy(b.pos).add(b.min)); box.max.max(_v.copy(b.pos).add(b.max)); }
  rig.box = box; rig.height = Math.max(.3, box.max.y - Math.max(0, box.min.y)); rig.length = Math.max(.3, box.max.z - box.min.z); rig.width = Math.max(.2, box.max.x - box.min.x);
  rig.unit = Math.cbrt(rig.height * rig.length * rig.width) || 1;
  return rig;
}

/** The meshes a kit can have. `veil` is light you see through; only bosses use it. */
export const MATS = Object.freeze(['hide', 'metal', 'glow', 'veil']);
const PART_KIND = { shard: 'ice', plate: 'iron', pauldron: 'iron', box: 'iron', fin: 'membrane', petal: 'leaf', feather: 'horn', rock: 'stone', rock2: 'stone', rock3: 'stone', geode: 'stone', stele: 'stone', shard2: 'ice', cluster: 'ice', foliage: 'leaf', bough: 'bark', page: 'paper', fold: 'paper', openbook: 'leather', tusk: 'bone', rib: 'bone', ring: 'brass', band: 'brass', gear: 'brass', vial: 'liquid', rod: 'brass', mask: 'porcelain', frame: 'iron' };
const defaultKind = (part, mat) => mat === 'glow' ? 'energy' : mat === 'metal' ? (PART_KIND[part] === 'brass' ? 'brass' : 'iron') : PART_KIND[part] ?? 'horn';
/** Collects pieces, then builds the merged skinned geometry. */
export class Kit {
  /** `parts`: the shapes to build from; bosses bring finer ones (parts.js). */
  constructor(rig, parts = PARTS) { this.rig = rig; this.parts = parts; this.bins = { hide: [], metal: [], glow: [], veil: [] }; this.tris = 0; this.pieces = 0; }
  /**
   * part   a PARTS key
   * bone   joint the piece rides on
   * at     Vector3 in bind space (rig.on / rig.at), or null to skip quietly
   * dir    the way the piece points (its +Y); need not be unit length
   * size   [radius, length, depth?]
   * opts   { color, tip, mat: hide|metal|glow|veil, kind: a KIND of surface.js, group, roll, spin: [x, y, z, rate], sway, pivot: Vector3, flip: mirrored in x }
   */
  add(part, bone, at, dir, size, opts = {}) {
    const b = this.rig.bones.get(bone); if (!b || !at) return this;
    const geometry = (this.parts[part] ?? PARTS[part])(); let [r, len, depth = r] = size; if (part === 'ring') len = Math.min(len, r * 1.4);
    _d.set(dir[0], dir[1], dir[2]); if (_d.lengthSq() < 1e-8) _d.copy(UP); _d.normalize();
    _q.setFromUnitVectors(UP, _d); if (opts.roll) _q.multiply(_r.setFromAxisAngle(UP, opts.roll));
    _m.compose(at, _q, _s.set(opts.flip ? -r : r, len, depth)); _n.getNormalMatrix(_m);
    const p = geometry.attributes.position, n = geometry.attributes.normal, ix = geometry.index;
    const bin = this.bins[MATS.includes(opts.mat) ? opts.mat : 'hide'];
    _c.set(opts.color ?? '#8a8f98'); _c2.set(opts.tip ?? opts.color ?? '#8a8f98');
    const pivot = opts.pivot ?? at, spin = opts.spin ?? [0, 1, 0, 0];
    const axis = _s.set(spin[0], spin[1], spin[2]).normalize();
    const piece = { pos: new Float32Array(p.count * 3), nor: new Float32Array(p.count * 3), col: new Float32Array(p.count * 3), index: null, bone: b.index, pivot: [pivot.x, pivot.y, pivot.z], spin: [axis.x, axis.y, axis.z, spin[3] ?? 0], fx: [opts.group ?? 0, opts.sway ?? 0], loc: new Float32Array(p.count * 4) };
    const mat = opts.mat ?? 'hide', kind = typeof opts.kind === 'number' ? opts.kind : KIND[opts.kind ?? defaultKind(part, mat)], own = geometry.attributes.kind, dye = geometry.attributes.dye, local = geometry.attributes.loc ?? p;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = Math.min(1, Math.max(0, y)), shade = .6 + .4 * t;
      _v.fromBufferAttribute(p, i).applyMatrix4(_m).toArray(piece.pos, i * 3);
      _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize().toArray(piece.nor, i * 3);
      piece.col[i * 3] = (_c.r + (_c2.r - _c.r) * t) * shade; piece.col[i * 3 + 1] = (_c.g + (_c2.g - _c.g) * t) * shade; piece.col[i * 3 + 2] = (_c.b + (_c2.b - _c.b) * t) * shade;
      if (dye && dye.getW(i) > 0) for (let k = 0; k < 3; k++) piece.col[i * 3 + k] += (dye.getComponent(i, k) - piece.col[i * 3 + k]) * dye.getW(i);
      piece.loc[i * 4] = local.getX(i); piece.loc[i * 4 + 1] = local.getY(i); piece.loc[i * 4 + 2] = local.getZ(i); piece.loc[i * 4 + 3] = own && own.getX(i) >= 0 ? own.getX(i) : kind;
    }
    if (ix) { piece.index = new Uint32Array(ix.count); for (let i = 0; i < ix.count; i++) piece.index[i] = ix.getX(i); }
    if (opts.flip) { piece.index ??= Uint32Array.from({ length: p.count }, (_, i) => i); for (let i = 0; i < piece.index.length; i += 3) { const t = piece.index[i + 1]; piece.index[i + 1] = piece.index[i + 2]; piece.index[i + 2] = t; } }
    this.tris += (ix ? ix.count : p.count) / 3; this.pieces++;
    bin.push(piece); return this;
  }
  /** → { hide, metal, glow, veil } BufferGeometry or null each, plus { tris, pieces, shed: [x, y, z, bone, ...] of the armour that falls }. */
  build() {
    const out = { tris: Math.round(this.tris), pieces: this.pieces, shed: [] };
    for (const name of MATS) for (const p of this.bins[name]) if (p.fx[0] === 1) { const n = p.pos.length / 3, c = [0, 0, 0]; for (let i = 0; i < p.pos.length; i++) c[i % 3] += p.pos[i] / n; out.shed.push(...c, p.bone); }
    for (const name of MATS) {
      const list = this.bins[name]; if (!list.length) { out[name] = null; continue; }
      let count = 0, icount = 0; for (const p of list) { count += p.pos.length / 3; icount += p.index ? p.index.length : p.pos.length / 3; }
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), piv = new Float32Array(count * 3), spin = new Float32Array(count * 4), fx = new Float32Array(count * 2), loc = new Float32Array(count * 4), index = new Uint32Array(icount);
      let v = 0, k = 0;
      for (const p of list) {
        const n = p.pos.length / 3; pos.set(p.pos, v * 3); nor.set(p.nor, v * 3); col.set(p.col, v * 3); loc.set(p.loc, v * 4);
        for (let i = 0; i < n; i++) { si[(v + i) * 4] = p.bone; sw[(v + i) * 4] = 1; piv.set(p.pivot, (v + i) * 3); spin.set(p.spin, (v + i) * 4); fx.set(p.fx, (v + i) * 2); }
        if (p.index) for (let i = 0; i < p.index.length; i++) index[k++] = v + p.index[i]; else for (let i = 0; i < n; i++) index[k++] = v + i;
        v += n;
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 3));
      g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
      g.setAttribute('aPivot', new BufferAttribute(piv, 3)); g.setAttribute('aSpin', new BufferAttribute(spin, 4)); g.setAttribute('aFx', new BufferAttribute(fx, 2)); g.setAttribute('aLoc', new BufferAttribute(loc, 4));
      g.setIndex(new BufferAttribute(count > 65535 ? index : new Uint16Array(index), 1));
      g.computeBoundingBox(); g.boundingSphere = new Sphere(g.boundingBox.getCenter(new Vector3()), g.boundingBox.getSize(new Vector3()).length());
      out[name] = g;
    }
    this.bins = { hide: [], metal: [], glow: [], veil: [] };
    return out;
  }
}

const HEAD = /* glsl */`
attribute vec3 aPivot; attribute vec4 aSpin; attribute vec2 aFx;
uniform float uKitTime, uStagger, uBristle; uniform vec4 uGrow;
vec3 kitTurn(vec3 v, vec3 axis, float a) { float c = cos(a), s = sin(a); return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1. - c); }
// Negative sway marks a hinged spine. Its base stays planted as the tip lifts during a strike.
float kitAngle() {
  if (aFx.y < 0.) return -aFx.y * uBristle;
  return aFx.y > 0. ? aFx.y * sin(uKitTime * aSpin.w + dot(vec3(abs(aPivot.x), aPivot.yz), vec3(3.1, 1.7, 2.3))) : uKitTime * aSpin.w; }
// A boss's pieces unfold one after another, each a little past its size and back; at 0 and 1 this is the plain growth.
float kitGrow() {
  float g = aFx.x < .5 ? uGrow.x : aFx.x < 1.5 ? uGrow.y : aFx.x < 2.5 ? uGrow.z : uGrow.w;
  float d = uStagger * fract(dot(aPivot, vec3(1.37, .81, 2.13))) * .5, k = clamp((g - d) / max(1. - d, .01), 0., 1.2); return k * (1. + uStagger * .55 * sin(min(k, 1.) * 3.14159) * k); }`;
function animate(shader, uniforms, normals) {
  shader.uniforms.uBristle = uniforms.bristle; shader.uniforms.uKitTime = uniforms.time; shader.uniforms.uGrow = uniforms.grow; shader.uniforms.uStagger = uniforms.stagger;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aPivot + kitTurn(transformed - aPivot, aSpin.xyz, kitAngle()) * kitGrow();');
  if (normals) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = kitTurn(objectNormal, aSpin.xyz, kitAngle());');
}

/**
 * Meshes for a built kit, bound to the creature's skeleton. `glow` is the element colour; `life` the uniforms a boss
 * shares with its skin (surface.js); `span` is one rig unit in metres. Returns { meshes, uniforms: { time, grow,
 * stagger, life }, glow: material|null, dispose() }. Geometry is not disposed here (shared).
 */
export function kitMeshes(built, rig, { glow = '#ffffff', shadows = true, wetness = 0, low = false, life = null, stagger = 0, span = 2 } = {}) {
  const uniforms = { time: { value: 0 }, bristle: { value: 0 }, grow: { value: [1, 1, 0, 0] }, stagger: { value: stagger }, life: life ?? lifeUniforms(glow) };
  const surface = { ...uniforms.life, uKitGlow: { value: new Color(glow) }, uGrain: { value: 1 / (rig.unit || 1) }, uKitSpan: { value: span } };
  if (!life) surface.uClock = uniforms.time;
  const meshes = [], materials = [];
  let glowMaterial = null, depth = null;
  for (const name of MATS) {
    const geometry = built[name]; if (!geometry) continue;
    const veil = name === 'veil', lit = name === 'glow';
    const material = veil ? new MeshBasicMaterial({ color: glow, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending })
      : new MeshStandardMaterial({ vertexColors: true, roughness: name === 'metal' ? .34 : lit ? .4 : .78 - .2 * wetness, metalness: name === 'metal' ? .88 : 0, side: life && name === 'hide' ? DoubleSide : 0 });
    material.name = 'kit-' + name;
    if (lit) { material.emissive.set(glow); material.emissiveIntensity = .95; material.color.multiplyScalar(.5); glowMaterial = material; }
    material.onBeforeCompile = (shader) => { animate(shader, uniforms, true); if (veil) patchVeil(shader, surface); else patchSurface(shader, surface, { glow: lit, low }); };
    material.customProgramCacheKey = () => `creature-kit2|${veil ? 'veil' : lit ? 'glow' : 'solid'}|${low ? 'low' : 'full'}`;
    const mesh = new SkinnedMesh(geometry, material);
    mesh.name = 'kit__' + name; mesh.userData.kit = true; mesh.userData.noShadow = veil || lit; mesh.frustumCulled = false; mesh.castShadow = shadows && !veil && !lit; mesh.receiveShadow = !veil && !lit;
    if (veil) mesh.renderOrder = 3;
    // Always there: the world hands out shadows by distance later, and folded-away pieces must not cast one.
    if (!mesh.userData.noShadow) {
      depth ??= (() => { const d = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); d.onBeforeCompile = (shader) => animate(shader, uniforms, false); d.customProgramCacheKey = () => 'creature-kit-depth'; return d; })();
      mesh.customDepthMaterial = depth;
    }
    const src = rig.source; mesh.position.copy(src.position); mesh.quaternion.copy(src.quaternion); mesh.scale.copy(src.scale);
    src.parent.add(mesh); mesh.bind(rig.skeleton, src.bindMatrix);
    meshes.push(mesh); materials.push(material);
  }
  return { meshes, uniforms, glow: glowMaterial, tris: built.tris, dispose() { for (const m of meshes) m.removeFromParent(); for (const m of materials) m.dispose(); depth?.dispose(); } };
}

/** Linear mix of two hex colours → '#rrggbb'. Recipes tint horn, stone and metal toward the creature's own palette. */
export function mix(a, b, t) { _c.set(a).lerp(_c2.set(b), t); return '#' + _c.getHexString(); }
