// Trees grown, not assembled: branches compete for the light inside a crown envelope (space colonisation), limbs are
// as thick as the twigs they feed (Leonardo's rule) and every thin shoot carries life-size sprays from leaf-atlas.js.
// Every species returns the same three things: wood and leaves for close up, and a lighter pair for the middle distance.
import * as THREE from 'three';
import { rng } from './leaf-atlas.js';

const LEAVES = .68;
const V = THREE.Vector3, UP = new V(0, 1, 0), { lerp, clamp, smoothstep } = THREE.MathUtils;
// form, leaf atlas, spray length (m), bark, trunk radius (m at the reference height), and the crown.
// crown: [base, widest] height fractions, radius as a fraction of the height; lobes: how many separate masses, lobe: how wide each, as a share of the crown.
// cards: how finely the twigs are grown; LEAVES of that many carry a spray, five to seven leaves each.
export const TREE_FORMS = {
  forestOak: { H: 17, leaf: 'oak', spray: 1.03, bark: 'furrowed', wood: 0x776653, r: .46, base: .27, crown: .37, lobes: 6, lobe: .52, cards: 2565, lean: .05 },
  forestBeech: { H: 19, leaf: 'beech', spray: 1.03, bark: 'smooth', wood: 0x8c8a80, r: .38, base: .3, crown: .27, lobes: 6, lobe: .54, tall: 1.25, cards: 2470, leader: .5 },
  forestElder: { H: 21, leaf: 'elder', spray: 1.03, bark: 'furrowed', wood: 0x5f5346, r: .44, base: .34, crown: .26, lobes: 6, lobe: .54, tall: 1.25, cards: 2470, leader: .4 },
  shrub: { H: 3.4, leaf: 'shrub', spray: .59, bark: 'smooth', wood: 0x5d5042, r: .06, base: .06, crown: .5, lobes: 4, lobe: .58, cards: 874, stems: 5, step: .055 },
  vilOak: { H: 14, leaf: 'oak', spray: 1.03, bark: 'furrowed', wood: 0x7d6b55, r: .44, base: .22, crown: .46, lobes: 6, lobe: .5, cards: 2660, lean: .06 },
  vilApple: { H: 6.5, leaf: 'apple', spray: .63, bark: 'plated', wood: 0x75695b, r: .17, base: .25, crown: .44, lobes: 5, lobe: .54, cards: 1558, lean: .14, step: .045 },
  vilPoplar: { H: 18, leaf: 'poplar', spray: .86, bark: 'furrowed', wood: 0x8a8272, r: .27, base: .1, crown: .1, lobes: 7, lobe: .95, tall: 1.6, cards: 1995, leader: .92, rise: .75 },
  vilWillow: { H: 10, leaf: 'willow', form: 'willow', spray: .96, bark: 'furrowed', wood: 0x6f6350, r: .42, base: .36, crown: .42, lobes: 13, lobe: .42, cards: 760, lean: .12 },
  marshCypress: { H: 17, leaf: 'cypress', spray: 1.03, bark: 'fibrous', wood: 0x8b7a68, r: .42, flare: 2.3, base: .38, crown: .23, lobes: 6, lobe: .54, flat: .55, cards: 1995, leader: .85 },
  marshWillow: { H: 10.5, leaf: 'willow', form: 'willow', spray: 1.12, bark: 'furrowed', wood: 0x5d5545, r: .4, base: .32, crown: .47, lobes: 12, lobe: .36, cards: 720, lean: .2 },
  marshAlder: { H: 8.5, leaf: 'birch', spray: .74, bark: 'smooth', wood: 0x5b5248, r: .15, base: .18, crown: .28, lobes: 5, lobe: .56, tall: 1.2, cards: 1558, stems: 3 },
  taigaSpruce: { H: 15, leaf: 'spruce', form: 'conifer', spray: 1.1, bark: 'plated', wood: 0x6a5a4c, r: .24, base: .05, crown: .215, droop: .34, whorls: 33, per: 5 },
  taigaSpruceTall: { H: 19, leaf: 'spruce', form: 'conifer', spray: 1.1, bark: 'plated', wood: 0x65564a, r: .28, base: .14, crown: .15, droop: .5, whorls: 38, per: 5 },
  taigaKrumm: { H: 5.5, leaf: 'spruce', form: 'conifer', spray: 0.73, bark: 'plated', wood: 0x6a5a4c, r: .13, base: .02, crown: .33, droop: .18, whorls: 17, per: 5, lean: .13 },
  taigaBirch: { H: 12, leaf: 'birch', spray: .74, bark: 'birch', wood: 0xffffff, r: .15, base: .26, crown: .21, lobes: 6, lobe: .54, tall: 1.3, cards: 1615, leader: .7, rise: .3, lean: .06 },
  alpineFir: { H: 18, leaf: 'fir', form: 'conifer', spray: 1.1, bark: 'plated', wood: 0x6f6256, r: .28, base: .06, crown: .175, droop: .12, whorls: 38, per: 5 },
  alpineLarch: { H: 17, leaf: 'larch', form: 'conifer', spray: 1.05, bark: 'plated', wood: 0x7d6350, r: .22, base: .12, crown: .2, droop: .36, whorls: 36, per: 5 },
  alpinePine: { H: 12, leaf: 'pine', spray: 0.9, bark: 'plated', wood: 0x9a6a4a, r: .24, base: .42, crown: .3, lobes: 5, lobe: .5, flat: .55, cards: 1444, leader: .5, lean: .12 },
  alpineDwarf: { H: 4, leaf: 'pine', spray: 0.65, bark: 'plated', wood: 0x7d6350, r: .11, base: .12, crown: .55, lobes: 5, lobe: .5, flat: .7, cards: 988, lean: .3, stems: 3, step: .05 },
  coconut: { H: 12, leaf: 'palm', form: 'palm', bark: 'palm', wood: 0x9c8c74, r: .17, frond: 4.4, fronds: 25, lean: .28, nuts: 7 },
  datePalm: { H: 11, leaf: 'palm', form: 'palm', bark: 'palm', wood: 0x86705a, r: .26, frond: 3.5, fronds: 38, lean: .04 },
  island: { H: 11, leaf: 'beech', spray: .86, bark: 'smooth', wood: 0x857b6c, r: .36, base: .24, crown: .48, lobes: 5, lobe: .5, flat: .62, cards: 1995, lean: .12 },
  canyonCotton: { H: 13, leaf: 'poplar', spray: .86, bark: 'furrowed', wood: 0x8b7c69, r: .4, base: .2, crown: .4, lobes: 6, lobe: .5, cards: 2185, lean: .1 },
  canyonJuniper: { H: 5.5, leaf: 'juniper', spray: .59, bark: 'fibrous', wood: 0x8f7a67, r: .22, flare: 1.4, base: .1, crown: .36, lobes: 5, lobe: .52, cards: 1444, lean: .22, step: .05 },
  canyonPinyon: { H: 7.5, leaf: 'pine', spray: 0.73, bark: 'plated', wood: 0x7a614c, r: .2, base: .2, crown: .38, lobes: 5, lobe: .52, flat: .75, cards: 1368, lean: .14, step: .045 },
  savAcacia: { H: 9, leaf: 'acacia', spray: .77, bark: 'furrowed', wood: 0x6d5c4a, r: .22, base: .72, crown: .66, lobes: 7, lobe: .42, flat: .3, cards: 1862, stems: 2, umbrella: true },
  savBush: { H: 3.4, leaf: 'acacia', spray: .56, bark: 'smooth', wood: 0x6d5c4a, r: .055, base: .08, crown: .52, lobes: 4, lobe: .56, cards: 798, stems: 5, step: .055 },
  savBaobab: { H: 14, leaf: 'baobab', spray: .85, bark: 'smooth', wood: 0x9a8574, r: 1.05, taper: .72, base: .56, crown: .44, lobes: 6, lobe: .4, flat: .6, cards: 620, leader: .1 },
  savFever: { H: 13, leaf: 'fever', spray: .82, bark: 'smooth', wood: 0xa7a45e, r: .24, base: .5, crown: .4, lobes: 5, lobe: .5, flat: .55, cards: 1710, lean: .1 },
  blossom: { H: 10, leaf: 'blossom', spray: .74, bark: 'birch', wood: 0x6b4c45, r: .26, base: .33, crown: .5, lobes: 6, lobe: .48, flat: .75, cards: 2185, lean: .16 },
  cypress: { H: 15, leaf: 'column', form: 'column', spray: 0.99, bark: 'fibrous', wood: 0x7b6654, r: .2, base: .05, crown: .085, whorls: 46, per: 6 },
};

class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.h = []; this.f = []; }
  vertex(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  /** What a leaf's vertex knows of its card: the middle it turns about (cm), how far from the twig it is (0..100), and which way it faces. */
  card(mid, tip, face) { this.h.push(Math.round(mid.x * 100), Math.round(mid.y * 100), Math.round(mid.z * 100), Math.round(tip * 100)); this.f.push(Math.round(face.x * 127), Math.round(face.y * 127), Math.round(face.z * 127), 0); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.h.length) { g.setAttribute('hub', new THREE.BufferAttribute(new Int16Array(this.h), 4)); g.setAttribute('face', new THREE.BufferAttribute(new Int8Array(this.f), 4, true)); }
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const side = new V(), up = new V(), tangent = new V(), out = new V(), at = new V();
/** A tapered limb through `points` ({ p, r }), textured at a constant real-world bark scale. */
function limb(m, points, segments, { flare = 0, shade = 1, phase = 0 } = {}) {
  const wraps = Math.max(1, Math.round(points[0].r * 6.2832 / .9)), metre = wraps / (points[0].r * 6.2832); let v = phase, last = null;
  side.set(1, 0, 0);
  points.forEach((q, k) => {
    tangent.copy(points[Math.min(points.length - 1, k + 1)].p).sub(points[Math.max(0, k - 1)].p).normalize();
    side.addScaledVector(tangent, -side.dot(tangent)); if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(tangent, -tangent.z); side.normalize(); up.crossVectors(tangent, side);
    if (k) v += q.p.distanceTo(points[k - 1].p) * metre;
    const ring = [];
    for (let s = 0; s <= segments; s++) {
      const a = s / segments * Math.PI * 2, root = flare ? flare * Math.exp(-Math.max(0, q.p.y) / (.28 + flare * .3)) * (.42 + .58 * Math.pow(.5 + .5 * Math.cos(a * 5 + phase * 9 + Math.sin(a * 2)), 1.5)) : 0;
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); at.copy(q.p).addScaledVector(out, q.r * (1 + root));
      ring.push(m.vertex(at, out, s / segments * wraps, v, (q.c ?? 1) * shade));
    }
    if (last) for (let s = 0; s < segments; s++) m.i.push(last[s], last[s + 1], ring[s], ring[s], last[s + 1], ring[s + 1]);
    last = ring;
  });
}
/**
 * One spray card rooted at `p`, growing along `dir`, folded down its midrib. `lit` is the crown's own outward normal:
 * blending it in makes a mass of flat cards take the light like a rounded crown.
 */
const axis = new V(), across = new V(), face = new V(), nn = new V(), q = new V(), hub = new V(), NONE = new V();
function spray(m, p, dir, facing, size, cell, lit, blend, shade, { fold = .22, rows = 1, droop = 0, width = 1, whole = false } = {}) {
  axis.copy(dir).normalize(); across.crossVectors(axis, facing); if (across.lengthSq() < 1e-5) across.set(axis.z, 0, -axis.x + .01); across.normalize(); face.crossVectors(across, axis).normalize();
  const u0 = cell % 2 * .5 + .004, v0 = (cell >> 1 ? 0 : .5) + .004, w = .492, flip = face.dot(lit) < 0 ? -1 : 1, rowsOf = [];
  for (let k = 0; k <= rows; k++) {
    const t = k / rows, row = [];
    for (let s = fold ? -1 : -1; s <= 1; s += fold ? 1 : 2) {
      q.copy(p).addScaledVector(axis, size * t).addScaledVector(across, size * width * .5 * s).addScaledVector(face, -flip * Math.abs(s) * fold * size * .5);
      q.y -= droop * size * t * t;
      nn.copy(face).multiplyScalar(flip).addScaledVector(across, s * fold * 1.2).multiplyScalar(1 - blend).addScaledVector(lit, blend).normalize();
      row.push(m.vertex(q, nn, u0 + w * (s * .5 + .5), v0 + w * t, shade * lerp(.86, 1.06, t))); m.card(hub.copy(p).addScaledVector(axis, size * .5), t, face);
    }
    rowsOf.push(row);
  }
  for (let k = 0; k < rows; k++) for (let s = 0; s + 1 < rowsOf[0].length; s++) { const a = rowsOf[k][s], b = rowsOf[k][s + 1], c = rowsOf[k + 1][s], d = rowsOf[k + 1][s + 1]; m.i.push(a, b, c, c, b, d); }
}

/** The four to six separate masses a crown is made of, as ellipsoids { c, r, ry }: a ring of them round the limbs, one on
 * top. Tall narrow crowns stack theirs, an umbrella spreads them. */
function crownLobes(f, r) {
  if (!f.umbrella && !(f.tall > 1.4)) return puffs(f, r);
  const lobes = [], R = f.H * f.crown, y0 = f.H * f.base, h = f.H - y0, flat = f.flat ?? .8;
  for (let i = 0; i < f.lobes; i++) {
    const t = f.umbrella ? .5 + r() * .3 : (i + .5) / f.lobes, a = i * 2.39996 + r() * .7;
    // Widest a third of the way up; a rounded shoulder above it.
    const profile = Math.pow(Math.sin(Math.PI * clamp(.2 + t * .74, 0, 1)), f.tall ? .8 : .72), ring = f.umbrella ? Math.sqrt((i + .4) / f.lobes) : profile * (i % 4 === 0 ? .35 : 1);
    const size = R * f.lobe * (f.umbrella ? 1.05 - ring * .25 : lerp(1.12, .8, t)) * (.85 + r() * .3), ry = size * flat * (f.tall ?? 1);
    lobes.push({ c: new V(Math.cos(a) * (R - size * .8) * ring, clamp(y0 + h * t, y0 + ry * .75, f.H - ry), Math.sin(a) * (R - size * .8) * ring), r: size, ry });
  }
  lobes[lobes.length - 1].c.set((r() - .5) * R * .15, f.H - lobes.at(-1).ry, (r() - .5) * R * .15);
  return lobes;
}
function puffs(f, r) {
  const lobes = [], R = f.H * f.crown, y0 = f.H * f.base, h = f.H - y0, tall = h / (2 * R), ring = f.lobes - 1, turn = r() * 6.28;
  for (let i = 0; i < ring; i++) {
    // Neighbours stand at different heights, so the outline goes in and out between them from every side.
    const a = turn + i / ring * 6.283 + (r() - .5) * .35, t = (i % 2 ? .5 : .2) + (r() - .5) * .1, size = R * f.lobe * (i % 2 ? .92 : 1.08) * (.92 + r() * .16), ry = Math.min(size * (f.flat ?? .8) * Math.max(1, tall * .85), h * .42);
    lobes.push({ c: new V(Math.cos(a) * (R - size), clamp(y0 + h * t, y0 + ry * .8, f.H - ry), Math.sin(a) * (R - size)), r: size, ry });
  }
  const size = R * f.lobe * 1.1, ry = Math.min(size * (f.flat ?? .8) * Math.max(1, tall), h * .45);
  lobes.push({ c: new V((r() - .5) * R * .25, f.H - ry, (r() - .5) * R * .25), r: size, ry });
  return lobes;
}
const inLobe = (l, p) => Math.hypot((p.x - l.c.x) / l.r, (p.y - l.c.y) / l.ry, (p.z - l.c.z) / l.r);

/** Branch skeleton by space colonisation: [{ p, parent, kids, r }]. */
function grow(f, lobes, r) {
  const step = f.H * (f.step ?? .036), stems = f.stems ?? 1, nodes = [], pulls = [];
  const add = (p, parent) => { const n = { p, parent, kids: [], r: 0, pull: new V(), count: 0 }; if (parent) parent.kids.push(n); nodes.push(n); return n; };
  const root = add(new V(), null), crownBase = f.H * f.base, top = lerp(crownBase, f.H * .93, f.leader ?? .12);
  for (let s = 0; s < stems; s++) {
    let n = root; const a = s / stems * 6.283 + r() * 1.5, spread = stems > 1 ? .22 + r() * .3 : 0, bend = (f.lean ?? .03) * f.H * .5, w1 = r() * 6, w2 = r() * 6;
    const height = f.umbrella ? f.H * .3 : stems > 1 ? lerp(crownBase, f.H * .75, .55) : top, count = Math.max(2, Math.ceil(height / step));
    for (let k = 1; k <= count; k++) {
      const t = k / count, y = t * height;
      n = add(new V(Math.cos(a) * spread * y + Math.sin(t * 3.4 + w1) * bend * t * .5 - Math.sin(w1) * bend * t * .1, y, Math.sin(a) * spread * y + Math.cos(t * 2.9 + w2) * bend * t * .5), n);
    }
  }
  const total = Math.round((f.cards ?? 900) * .36);
  let volume = 0; for (const l of lobes) volume += l.r * l.r * l.ry;
  for (const l of lobes) for (let i = 0, count = Math.ceil(total * l.r * l.r * l.ry / volume); i < count; i++) {
    const a = r() * 6.283, z = r() * 2 - 1, d = Math.cbrt(.25 + .75 * r()), k = Math.sqrt(1 - z * z);
    const p = new V(l.c.x + Math.cos(a) * k * d * l.r, l.c.y + z * d * l.ry, l.c.z + Math.sin(a) * k * d * l.r);
    pulls.push({ p, node: null, d: Infinity, live: true });
  }
  const kill = (step * 1.15) ** 2; let fresh = nodes.slice();
  for (let round = 0; round < 90 && fresh.length; round++) {
    for (const u of pulls) if (u.live) for (const n of fresh) { const d = u.p.distanceToSquared(n.p); if (d < u.d) { u.d = d; u.node = n; if (d < kill) { u.live = false; break; } } }
    const active = new Set();
    for (const u of pulls) if (u.live && u.node) { u.node.pull.add(tangent.copy(u.p).sub(u.node.p).normalize()); u.node.count++; active.add(u.node); }
    fresh = [];
    for (const n of active) {
      n.pull.normalize(); if (n.parent) n.pull.addScaledVector(tangent.copy(n.p).sub(n.parent.p).normalize(), .55);
      n.pull.y += f.rise ?? .12; n.pull.x += (r() - .5) * .35; n.pull.z += (r() - .5) * .35; n.pull.normalize();
      const p = n.p.clone().addScaledVector(n.pull, step); n.pull.set(0, 0, 0); n.count = 0;
      if (n.kids.length < 4 && !n.kids.some((k) => k.p.distanceToSquared(p) < step * step * .12)) fresh.push(add(p, n));
    }
  }
  // Leonardo's rule, then relax the zigzag of the growth steps into curves.
  const e = 2.25; for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; let sum = 0; for (const k of n.kids) sum += k.r ** e; n.r = n.kids.length ? sum ** (1 / e) : 1; }
  const thick = f.r / Math.max(...root.kids.map((k) => k.r)); for (const n of nodes) n.r = Math.max(.007, n.r * thick); root.r = Math.max(...root.kids.map((k) => k.r)) * 1.04;
  if (f.taper) for (const n of nodes) if (n.p.y < crownBase && n.r > f.r * .35) n.r = f.r * lerp(1, f.taper, smoothstep(n.p.y, 0, crownBase));
  for (let pass = 0; pass < 2; pass++) for (const n of nodes) if (n.parent && n.kids.length) { const k = n.kids.reduce((a, b) => b.r > a.r ? b : a); n.p.lerp(at.copy(n.parent.p).add(k.p).multiplyScalar(.5), .45); }
  return { nodes, root, step };
}
function chains(root) {
  const list = [], stack = [[root, null]];
  while (stack.length) {
    const [start, from] = stack.pop(), chain = from ? [from, start] : [start]; let n = start;
    while (n.kids.length) { const main = n.kids.reduce((a, b) => b.r > a.r ? b : a); for (const k of n.kids) if (k !== main) stack.push([k, n]); chain.push(main); n = main; }
    list.push(chain);
  }
  return list;
}

const centre = new V(), light = new V(), aim = new V(), dirOut = new V();
function broadleaf(f, r, seed) {
  const lobes = crownLobes(f, r), { nodes, root, step } = grow(f, lobes, r), wood = new Mesher(), leaf = new Mesher(), wood1 = new Mesher(), leaf1 = new Mesher();
  centre.set(0, lerp(f.H * f.base, f.H, .38), 0);
  const depthOf = (p) => { let d = 9; for (const l of lobes) d = Math.min(d, inLobe(l, p)); return d; };
  const nearest = (p) => { let best = lobes[0], d = 1e9; for (const l of lobes) { const k = inLobe(l, p); if (k < d) { d = k; best = l; } } return best; };
  for (const chain of chains(root)) {
    const trunk = chain[0] === root, first = chain[1] ?? chain[0], points = chain.map((n, i) => ({ p: n.p, r: i === 0 && !trunk ? Math.min(n.r, first.r * 1.25) : n.r, c: n.p.y > f.H * f.base ? lerp(1, .55, clamp(1.15 - depthOf(n.p), 0, 1)) : 1 }));
    const R = first.r, seg = trunk ? 20 : R > .16 ? 12 : R > .06 ? 7 : R > .022 ? 5 : 3;
    if (points.length > 1) {
      const thin = R < .03 ? points.filter((_, i) => i % 2 === 0 || i === points.length - 1) : points, flare = trunk ? f.flare ?? 1.15 : 0;
      if (trunk) { const p1 = points[1]; thin.splice(1, 0, ...[.03, .1, .22, .45].map((k) => ({ p: points[0].p.clone().lerp(p1.p, k), r: lerp(points[0].r, p1.r, k), c: lerp(.62, 1, k) }))); thin[0] = { ...thin[0], c: .5 }; }
      if (trunk) thin.unshift({ p: new V(0, -.5, 0), r: points[0].r * 1.1, c: .45 });
      limb(wood, thin, seg, { flare, phase: r() }); if (R > .045) limb(wood1, points.filter((_, i) => i % 2 === 0 || i === points.length - 1), R > .16 ? 6 : 3, { flare: trunk ? (f.flare ?? .75) * .5 : 0 });
    }
  }
  // Sprays sit on the thin outer shoots; the innermost are thinned out because no light reaches them.
  const shoots = nodes.filter((n) => n.parent && n.r < Math.max(.03, f.r * .16)), sites = [];
  for (const n of shoots) { const tip = !n.kids.length, depth = depthOf(n.p); sites.push({ n, depth, weight: (tip ? 3 : 1) * (depth < .45 ? .3 : 1) }); }
  let sum = 0; for (const s of sites) sum += s.weight;
  let made = 0;
  for (const s of sites) {
    const want = (f.cards ?? 900) * LEAVES * s.weight / sum, count = Math.floor(want + r());
    for (let k = 0; k < count; k++) {
      const n = s.n, lobe = nearest(n.p); dirOut.copy(n.p).sub(lobe.c); dirOut.y *= lobe.r / lobe.ry; dirOut.normalize(); aim.copy(n.p).sub(n.parent.p).normalize();
      aim.multiplyScalar(.7).addScaledVector(dirOut, .75); aim.x += (r() - .5) * 1.5; aim.y += (r() - .5) * 1.1 - (f.weep ?? .05); aim.z += (r() - .5) * 1.5; aim.normalize();
      const p = n.p.clone().lerp(n.parent.p, r() * .8), size = f.spray * (.72 + r() * .5);
      at.copy(p).addScaledVector(aim, size * .55);
      const depth = depthOf(at), l2 = nearest(at); light.copy(at).sub(l2.c); light.y *= l2.r / l2.ry; light.normalize().multiplyScalar(.75).add(dirOut.copy(at).sub(centre).normalize().multiplyScalar(.55)).normalize();
      dirOut.set(r() - .5, r() * .5 + .25, r() - .5).normalize().lerp(light, .5);
      const shade = lerp(.46, 1, smoothstep(depth, .15, 1.02)) * lerp(.8, 1, smoothstep(light.y, -.9, .3));
      spray(leaf, p, aim, dirOut, size, r() * 4 | 0, light, .66, shade, { width: .95, fold: 0 });
      if (made++ % 2 === 0) spray(leaf1, p.addScaledVector(aim, -size * .15), aim, dirOut, size * 1.32, r() * 4 | 0, light, .72, shade, { fold: 0, width: .95 });
    }
  }
  return { wood, leaf, wood1, leaf1, seed };
}

function willow(f, r) {
  const lobes = crownLobes(f, r), { nodes, root } = grow({ ...f, cards: f.cards * .8, rise: .22 }, lobes, r), wood = new Mesher(), leaf = new Mesher(), wood1 = new Mesher(), leaf1 = new Mesher();
  for (const chain of chains(root)) {
    const trunk = chain[0] === root, R = (chain[1] ?? chain[0]).r, points = chain.map((n, i) => ({ p: n.p, r: i === 0 && !trunk ? Math.min(n.r, R * 1.25) : n.r, c: n.p.y > f.H * f.base ? .7 : 1 })); if (points.length < 2) continue;
    if (trunk) points.unshift({ p: new V(0, -.5, 0), r: points[0].r * 1.1, c: .45 });
    limb(wood, points, R > .16 ? 12 : R > .05 ? 6 : 4, { flare: trunk ? .8 : 0 }); if (R > .05) limb(wood1, points, R > .16 ? 6 : 3, { flare: trunk ? .4 : 0 });
  }
  centre.set(0, f.H * .62, 0); let made = 0;
  const shoots = nodes.filter((n) => n.parent && n.r < f.r * .22 && n.p.y > f.H * .4);
  for (let i = 0, count = Math.round(f.cards * .74); i < count; i++) {
    const n = shoots[i % shoots.length], p = n.p.clone().lerp(n.parent.p, r()); light.copy(p).sub(centre).normalize(); aim.set(light.x + (r() - .5) * .9, 0, light.z + (r() - .5) * .9).normalize();
    const radial = Math.hypot(p.x, p.z) / (f.H * f.crown), long = r(), reach = clamp((p.y - f.H * .03) * (long < .3 ? .72 + r() * .24 : .2 + r() * .5), .8, f.H * .7), size = f.spray * .8, segs = Math.max(1, Math.round(reach / (size * .72))), shade = lerp(.5, 1, smoothstep(radial, .2, .95));
    // A strand springs up from the limb, arches over and hangs: a chain of sprays, each heavier than the last.
    const pos = p.clone(), dir = aim.clone().multiplyScalar(.6).setY(.7).normalize(); dirOut.set(aim.x, .15, aim.z).normalize();
    for (let s = 0; s < segs; s++) {
      dir.lerp(at.set(aim.x * .06, -1, aim.z * .06), [.12, .42, .7][s] ?? .9).normalize(); nn.copy(light).setY(s < 2 ? .8 : light.y * .5 + .2).normalize(); const lit = nn.clone();
      spray(leaf, pos, dir, dirOut, size, r() * 4 | 0, lit, .55, shade * lerp(1.04, .84, s / segs), { width: .78, fold: 0 });
      if (made % 2 === 0) spray(leaf1, pos, dir, dirOut, size * 1.3, r() * 4 | 0, lit, .7, shade, { width: 1, fold: 0 });
      pos.addScaledVector(dir, size * .72);
    }
    made++;
  }
  return { wood, leaf, wood1, leaf1 };
}

function conifer(f, r) {
  const wood = new Mesher(), leaf = new Mesher(), wood1 = new Mesher(), leaf1 = new Mesher(), column = f.form === 'column', lean = (f.lean ?? .015) * f.H, w = r() * 6;
  const stem = (t) => new V(Math.sin(w) * lean * t * t, f.H * t, Math.cos(w) * lean * t * t), radius = (t) => f.r * Math.pow(1 - t * .985, .85), points = [{ p: new V(0, -.5, 0), r: f.r * 1.15, c: .45 }];
  for (const t of [0, .012, .03, .06, .12, .2, .3, .4, .5, .6, .7, .8, .9, 1]) points.push({ p: stem(t), r: radius(t), c: t > f.base ? .55 : .85 });
  limb(wood, points, 10, { flare: .6 }); limb(wood1, points.filter((_, i) => i % 3 === 0 || i === points.length - 1), 5, { flare: .3 });
  let made = 0;
  for (let k = 0; k < f.whorls; k++) {
    const t = f.base + (.985 - f.base) * Math.pow((k + .5) / f.whorls, column ? 1 : .86), turn = k * 1.31 + r();
    const envelope = column ? Math.pow(Math.sin(Math.PI * clamp(.1 + t * .88, 0, 1)), .55) : Math.pow(1 - t, .82) * (1 - .28 * Math.exp(-(t - f.base) * 14));
    for (let b = 0; b < f.per; b++) {
      const a = turn + b / f.per * 6.283 + (r() - .5) * .7, L = Math.max(column ? .35 : .3, f.H * f.crown * envelope * (.76 + r() * .42)), root = stem(clamp(t + (r() - .5) * .02, 0, 1)), ox = Math.cos(a), oz = Math.sin(a);
      if (column) { aim.set(ox * .34, 1, oz * .34).normalize(); light.set(ox, .25, oz).normalize(); const p = root.clone(); p.x += ox * L * .5; p.z += oz * L * .5; const size = f.spray * (.8 + r() * .4) * lerp(1, .6, t); dirOut.set(ox + (r() - .5) * .8, .1, oz + (r() - .5) * .8).normalize(); const shade = .72 + r() * .36;
        spray(leaf, p, aim, dirOut, size, r() * 4 | 0, light, .6, shade, { width: .9 }); spray(leaf, root.clone().addScaledVector(dirOut.set(ox, 0, oz), L * .16), aim, light.clone().applyAxisAngle(UP, 1.2), size, r() * 4 | 0, light, .7, shade * .6, { width: .9 });
        if (made++ % 2 === 0) spray(leaf1, p, aim, light.clone(), size * 1.5, r() * 4 | 0, light, .7, shade, { fold: 0, width: 1 }); continue; }
      // Boughs leave the stem near level, sag under their weight and lift again at the tip.
      const rise = lerp(.05, .75, t * t) - f.droop * .35, bough = (s) => new V(root.x + ox * L * s, root.y + L * (rise * s - f.droop * (s * s - .72 * s * s * s)), root.z + oz * L * s);
      const br = Math.max(.01, radius(t) * .17); if (L > .9) limb(wood, [0, .25, .5, .72].map((s) => ({ p: bough(s), r: br * (1 - s * .8), c: lerp(.45, .6, s) })), 4);
      const cards = Math.max(2, Math.round(L / f.spray * 3));
      for (let j = 0; j <= cards; j++) {
        const s = j === cards ? .82 : lerp(.12, .8, (j + r() * .6) / cards), hand = j === cards ? 0 : j % 2 ? 1 : -1, ang = a + hand * (.62 + r() * .35), p = bough(s), size = f.spray * (j === cards ? .95 : lerp(1.05, .72, s)) * (.85 + r() * .3) * clamp(L / f.spray * .8 + .25, .45, 1);
        aim.set(Math.cos(ang), rise * .45 - f.droop * lerp(.4, .15, s) - (hand ? .1 : 0), Math.sin(ang)).normalize(); light.set(ox * .75, .72, oz * .75).normalize(); dirOut.set((r() - .5) * 1.6, 1, (r() - .5) * 1.6).normalize();
        const reach = clamp(Math.hypot(p.x - root.x + aim.x * size * .6, p.z - root.z + aim.z * size * .6) / (f.H * f.crown * envelope + .3), 0, 1), shade = lerp(.42, 1.04, smoothstep(reach, .1, .95)) * (.88 + r() * .2);
        spray(leaf, p, aim, dirOut, size, r() * 4 | 0, light, .5, shade, { fold: 0, width: .95 });
        if (r() < .3 + f.droop * 1.6) spray(leaf, p, aim.setY(aim.y - 1.1).normalize(), light.clone(), size * .85, r() * 4 | 0, light, .6, shade * .72, { fold: 0, width: .8 });
      }
      // The middle distance keeps the bough as one long card and one hanging one.
      if (k % 1 === 0) { aim.copy(bough(1)).sub(bough(0)).normalize(); light.set(ox * .75, .72, oz * .75).normalize(); spray(leaf1, bough(.06), aim, dirOut.set(0, 1, 0), L * 1.12 + .25, r() * 4 | 0, light, .6, .86, { fold: .4, width: 1.15 });
        // Seen edge-on a flat bough vanishes and leaves the bare pole: hang a second one from it.
        light.set(ox, .35, oz).normalize(); aim.set(-oz * (b % 2 ? 1 : -1), -.75 - f.droop, ox * (b % 2 ? 1 : -1)).normalize(); spray(leaf1, bough(.45), aim, light.clone(), Math.min(L * .9, f.spray * 1.7), r() * 4 | 0, light, .6, .66, { fold: 0, width: 1.2 }); }
    }
  }
  if (!column) for (let i = 0; i < 3; i++) for (const [m, k] of [[leaf, 1], [leaf1, 1.1]]) { light.set(Math.cos(i * 2.1), .6, Math.sin(i * 2.1)).normalize(); spray(m, stem(.93), aim.set(0, 1, 0), dirOut.set(Math.cos(i * 2.1), 0, Math.sin(i * 2.1)), f.H * .085 * k, i, light.clone(), .6, 1, { fold: 0, width: .7 }); }
  return { wood, leaf, wood1, leaf1 };
}

function palm(f, r) {
  const wood = new Mesher(), leaf = new Mesher(), wood1 = new Mesher(), leaf1 = new Mesher(), a = r() * 6.28, bend = f.lean * f.H * .5, points = [{ p: new V(0, -.5, 0), r: f.r * 1.5, c: .5 }];
  const top = f.H - f.frond * .32, stem = (t) => new V(Math.cos(a) * bend * Math.pow(t, 1.6), top * t, Math.sin(a) * bend * Math.pow(t, 1.6));
  for (let i = 0; i <= 14; i++) { const t = i / 14; points.push({ p: stem(t), r: f.r * (t < .1 ? lerp(1.5, 1.02, t / .1) : lerp(1.02, .78, t)) * (i === 14 ? .9 : 1), c: lerp(.75, 1, Math.min(1, t * 4)) }); }
  limb(wood, points, 12); limb(wood1, points.filter((_, i) => i % 3 === 0 || i === points.length - 1), 6);
  const crown = stem(1);
  for (let i = 0; i < f.fronds; i++) {
    const t = (i + .5) / f.fronds, ang = i * 2.39996 + (r() - .5) * .3, lift = lerp(1.25, -.42, Math.pow(t, .9)) + (r() - .5) * .14, L = f.frond * lerp(.72, 1.05, Math.sin(Math.PI * Math.min(1, t + .25))) * (.9 + r() * .2);
    for (const [m, rows] of [[leaf, 6], [leaf1, 3]]) {
      const cell = i % 4, u0 = cell % 2 * .5 + .004, v0 = (cell >> 1 ? 0 : .5) + .004, across2 = new V(-Math.sin(ang), 0, Math.cos(ang)), strip = []; const p = crown.clone(); let pitch = lift;
      for (let k = 0; k <= rows; k++) {
        const s = k / rows, dir = new V(Math.cos(ang) * Math.cos(pitch), Math.sin(pitch), Math.sin(ang) * Math.cos(pitch)), norm = new V().crossVectors(across2, dir).normalize(); if (norm.y < 0) norm.negate(); const row = [];
        for (const e of [-1, 0, 1]) { q.copy(p).addScaledVector(across2, e * L * .27).addScaledVector(norm, -Math.abs(e) * L * .27 * lerp(.25, .62, s)); nn.copy(norm).addScaledVector(across2, e * .45).normalize(); nn.y += .25; nn.normalize(); row.push(m.vertex(q, nn, u0 + .492 * (e * .5 + .5), v0 + .492 * s, lerp(.55, 1, s) * lerp(1.02, .72, t))); m.card(q, s * s * .6 + Math.abs(e) * .4 * s, NONE); }
        strip.push(row); p.addScaledVector(dir, L / rows); pitch -= (1.35 + t * .3) / rows;
      }
      for (let k = 0; k < rows; k++) for (let s = 0; s < 2; s++) { const [A, B, C, D] = [strip[k][s], strip[k][s + 1], strip[k + 1][s], strip[k + 1][s + 1]]; m.i.push(A, B, C, C, B, D); }
    }
  }
  for (let i = 0; i < (f.nuts ?? 0); i++) { const g = i * 2.4, c = crown.clone().add(new V(Math.cos(g) * .24, -.28 - r() * .15, Math.sin(g) * .24)), R = .12; limb(wood, [-1, -.6, 0, .6, 1].map((k) => ({ p: new V(c.x, c.y + k * R * 1.25, c.z), r: R * Math.sqrt(Math.max(.02, 1 - k * k)), c: .55 })), 7); }
  return { wood, leaf, wood1, leaf1 };
}

/** Grow a species at its reference height. Returns null for an unknown key. */
export function growTree(key, seedOffset = 0) {
  const f = TREE_FORMS[key]; if (!f) return null;
  let seed = 977 + seedOffset * 613; for (const c of key) seed = seed * 31 + c.charCodeAt(0) | 0;
  const r = rng(seed), built = (f.form === 'palm' ? palm : f.form === 'willow' ? willow : f.form ? conifer : broadleaf)(f, r);
  const near = { wood: built.wood.geometry(), leaf: built.leaf.geometry() }, mid = { wood: built.wood1.geometry(), leaf: built.leaf1.geometry() }, box = near.leaf.boundingBox;
  let spread = 1; for (const g of [near.leaf, near.wood]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) spread = Math.max(spread, Math.hypot(p.getX(i), p.getZ(i)) * 2); }
  return { form: f, near, mid, H: Math.max(f.H, box.max.y), S: spread, trunk: f.r * (f.stems > 1 ? .8 : 1) };
}
