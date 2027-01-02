// Street property of the towns (shared/property.js) as joiner's work from kit.js: eleven kinds, each whole, cracked and broken,
// in the timber, cloth, clay and stone of its realm. Broken pieces are drawn lying where they fell, not as smaller whole ones.
// Also what flies when one is struck: shaped debris and a breath of dust. Placing and prompts live in ../openworld.js.
import * as THREE from 'three';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { PROPERTY } from '../../../../shared/property.js';
import { broadleafPlant, fernPlant } from '../biome-flora.generated.js';
import { Kit, hashId, seeded } from './kit.js';

const TAU = Math.PI * 2, LAID = Math.PI / 2;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** The street's timber, by realm: pale birch, black oak, bamboo. Everything else comes from the realm's own palette. */
const TIMBER = ['#6b4a36', '#a08a72', '#94704a', '#b39770', '#9a7248', '#c4a764', '#7d6040', '#6f5a3c', '#b08a5a', '#6a5a66', '#5a5054', '#6e4034', '#8a5a50', '#97703e', '#77685a'];
const looks = new Map();
export function look(oath) {
  if (looks.has(oath)) return looks.get(oath);
  const o = OATH_BY_ID[oath], p = o.palette, wood = new THREE.Color(TIMBER[o.index - 1]), own = mix(o.accent, p.accent, .5);
  const L = { o, wood, pale: mix(wood, '#e0c69a', .45), dark: mix(wood, '#241a14', .4), cloth: mix(p.accent, own, .4), cream: mix('#e6dcc4', p.secondary, .22), clay: mix('#b4673f', p.trim, .38), slip: mix(p.accent, '#f0e2c4', .2), stone: mix(p.stone, '#a9a296', .45), iron: mix(p.trim, '#4a4a4c', .55), glow: mix(p.glow, '#fff0c8', .35), wicker: mix('#c39a58', wood, .25),
    goods: [mix(p.accent, '#c8432e', .35), mix('#d9a437', p.accent, .2), mix('#7f9a4a', p.trim, .25), mix('#e8dcc0', p.accent, .15)] };
  const near = Math.hypot(L.cloth.r - L.cream.r, L.cloth.g - L.cream.g, L.cloth.b - L.cream.b); if (near < .3) L.cream = mix(p.trim, '#3a2c26', .45); // pale cloth is trimmed dark, or its stripes and emblem vanish
  looks.set(oath, L); return L;
}

// ---------------------------------------------------------------------------------------------- pieces shared by several kinds
const JAR = [[.001, 0], [.13, 0], [.2, .1], [.235, .24], [.215, .37], [.13, .47], [.105, .5], [.105, .545], [.135, .575], [.125, .585], [.085, .56], [.085, .5], [.001, .46]];
/** A jar with a painted shoulder; `lid` ties a cloth over the mouth. */
export function jar(k, L, at, s, { rot = [0, 0, 0], tone = 0, lid = false, tall = 1 } = {}) {
  const clay = tone ? mix(L.clay, L.slip, tone) : L.clay, band = mix(clay, L.slip, .75), foot = mix(clay, '#2a1a12', .3);
  const g = new THREE.LatheGeometry(JAR.map(([r, y]) => new THREE.Vector2(r, y * tall)), k.detail > .7 ? 20 : 11), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / tall, q = y < .07 ? foot : y > .3 && y < .4 || y > .55 ? band : clay; c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); k.add('glaze', g, { at, rot, scale: s, shade: (x, y) => .8 + .3 * Math.min(1, y / .5) }); g.dispose();
  if (lid && !rot[0] && !rot[2]) k.sheet((u, v) => { const a = u * TAU, r = v * .19 * s; return [at[0] + Math.cos(a) * r, at[1] + (.6 * tall - Math.max(0, v - .66) * .26 + .012 * Math.sin(a * 7) * v) * s, at[2] - Math.sin(a) * r]; }, .5, .2, { color: L.cloth, nu: 18, nv: 5 });
}
/** Curved sherds of a broken pot, lying as they fell round `at`. */
function sherds(k, L, at, spread, n, tone = 0) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + k.rnd(), d = spread * Math.sqrt((i + .4) / n), s = .55 + k.rnd() * .8, g = new THREE.SphereGeometry(.17, 5, 3, k.rnd() * 3, 1 + k.rnd() * .7, .9, .75 + k.rnd() * .4); g.center();
    k.add('glaze', g, { at: [at[0] + Math.cos(a) * d, at[1] + .035, at[2] + Math.sin(a) * d], rot: [(k.rnd() - .5) * .5 + (i % 3 ? 0 : Math.PI), a, (k.rnd() - .5) * .5], scale: s, color: i % 3 ? mix(L.clay, L.slip, tone) : L.slip }); g.dispose();
  }
}
/** Fruit, spools, loaves: small round wares heaped in a disc. */
function wares(k, L, at, spread, n, { heap = .1, size = .055, tone = null } = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, q = Math.sqrt((i + .5) / n), s = size * (.8 + k.rnd() * .45), g = new THREE.IcosahedronGeometry(1, k.detail > .7 ? 1 : 0); g.computeVertexNormals();
    k.add('glaze', smooth(g), { at: [at[0] + Math.cos(a) * q * spread, at[1] + s * .85 + heap * (1 - q * q), at[2] + Math.sin(a) * q * spread], rot: [i, a, 0], scale: [s, s * .86, s], color: tone ?? L.goods[(i + (i >> 2)) % 4], shade: (x, y) => .82 + .24 * y });
  }
}
const smooth = (g) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); } return g; };
/** Loose boards thrown down in a heap. */
function boards(k, L, r, n, { len = .8, w = .13, y = .02 } = {}) {
  for (let i = 0; i < n; i++) { const a = i * 2.4 + k.rnd() * .7, d = r * Math.sqrt((i + .3) / n); k.plank({ len: len * (.55 + k.rnd() * .6), w, h: .03, at: [Math.cos(a) * d, y + (i % 4) * .035, Math.sin(a) * d], rot: [(k.rnd() - .5) * .25, k.rnd() * 6, (k.rnd() - .5) * .34], color: [L.wood, L.pale, L.dark][i % 3] }); }
}
/** Splintered end of a timber: a crown of slivers. */
function splinter(k, L, at, r, up = 1) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.strut('wood', [at[0] + Math.cos(a) * r * .5, at[1] - .03 * up, at[2] + Math.sin(a) * r * .5], [at[0] + Math.cos(a) * r * .7, at[1] + (.07 + .1 * k.rnd()) * up, at[2] + Math.sin(a) * r * .7], r * .34, { r2: .002, seg: 4, color: L.pale }); } }
const post = (k, L, a, b, r = .04, color = L.wood) => k.strut('wood', a, b, r, { color });
/** A boarded crate with corner posts and a rope handle. */
export function crate(k, L, at, [w, h, d], ry, { lid = true, gap = false } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), to = (x, y, z) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], rows = 3, bh = h / rows;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.block('wood', [.055, h, .055], { at: to(x * (w / 2 - .035), 0, z * (d / 2 - .035)), rot: [0, ry, 0], color: L.dark });
  for (let i = 0; i < rows; i++) for (const q of [-1, 1]) {
    if (gap && i === 1 && q > 0) continue;
    const y = i * bh + bh / 2 - .008, tone = (i + (q > 0)) % 2 ? L.wood : L.pale;
    k.plank({ len: w, w: bh * .92, h: .026, at: to(0, y, q * (d / 2 - .002)), rot: [LAID, ry, 0], color: tone, warp: .003 });
    k.plank({ len: d - .02, w: bh * .92, h: .026, at: to(q * (w / 2 - .002), y, 0), rot: [LAID, ry + LAID, 0], color: tone, warp: .003 });
  }
  if (lid) for (let i = 0; i < 3; i++) k.plank({ len: w + .03, w: d / 3 * .95, h: .026, at: to(0, h - .01, (i - 1) * d / 3), rot: [0, ry, 0], color: i % 2 ? L.pale : L.wood, warp: .003 });
  k.block('wood', [w * .94, .02, d * .94], { at: to(0, .03, 0), rot: [0, ry, 0], color: L.dark });
  // The maker's painted mark, and a handle.
  k.block('wood', [w * .3, h * .3, .012], { at: to(0, h * .36, d / 2 + .024), rot: [0, ry, 0], color: L.cloth });
  for (const q of [-1, 1]) { const a = to(q * (w / 2 + .02), h * .66, -.09), b = to(q * (w / 2 + .02), h * .66, .09); k.cord(a, b, .07, { r: .012 }); }
}
function basket(k, L, at, s, { rot = [0, 0, 0], full = true, crushed = false, tone = null } = {}) {
  const wall = [[.001, .012], [.17, .012], [.2, .07], [.235, .2], [.245, .3], [.225, .3], [.21, .2], [.001, .15]];
  const g = new THREE.LatheGeometry(wall.map(([r, y]) => new THREE.Vector2(r, y)), k.detail > .7 ? 22 : 12), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, p.getY(i));
  const size = crushed ? [s * 1.2, s * .45, s] : s;
  // Woven in bands: the light catches every other round.
  k.add('cloth', g, { at, rot, scale: size, color: L.wicker, shade: (x, y) => .72 + .3 * (Math.floor(y / .034) % 2) + .25 * y }); g.dispose();
  for (const [r, y] of [[.24, .3], [.205, .07]]) { const t = new THREE.TorusGeometry(r, .016, 5, k.detail > .7 ? 22 : 12); t.rotateX(LAID); t.translate(0, y, 0); k.add('cloth', t, { at, rot, scale: size, color: L.dark }); t.dispose(); }
  if (full && !crushed) wares(k, L, [at[0], at[1] + .2 * s, at[2]], .17 * s, k.detail > .7 ? 15 : 9, { heap: .11 * s, size: .06 * s, tone });
}
/** Cloth in the town's two colours, striped along u. */
function striped(k, L, at, w, h, n, o = {}) { for (let i = 0; i < n; i++) k.sheet((u, v) => at((i + u) / n, v), w / n, h, { nu: 3, nv: 8, ...o, color: i % 2 ? L.cream : L.cloth }); }
function wheel(k, L, at, r, rot) {
  const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(1, 1, 1)), P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(place).toArray();
  const rim = new THREE.TorusGeometry(r, .036, 6, k.detail > .7 ? 26 : 14); k.add('wood', rim, { at, rot, color: L.dark }); rim.dispose(); const tyre = new THREE.TorusGeometry(r + .032, .014, 4, k.detail > .7 ? 26 : 14); k.add('metal', tyre, { at, rot, color: L.iron }); tyre.dispose();
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.strut('wood', P(Math.cos(a) * .05, Math.sin(a) * .05, 0), P(Math.cos(a) * r, Math.sin(a) * r, 0), .02, { color: L.wood, seg: 5 }); }
  k.strut('wood', P(0, 0, -.08), P(0, 0, .08), .062, { color: L.dark });
}
function sack(k, L, at, s, ry = 0) { const g = new THREE.SphereGeometry(.24, k.detail > .7 ? 14 : 9, 9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .24, t = Math.max(0, y - .45); p.setXYZ(i, p.getX(i) * (1 - t * .55), p.getY(i) * .8 + (y > .8 ? .05 : 0), p.getZ(i) * (.8 - t * .3)); } g.computeVertexNormals(); k.add('cloth', g, { at: [at[0], at[1] + .17 * s, at[2]], rot: [0, ry, 0], scale: s, color: L.cream }); g.dispose(); k.lash([at[0], at[1] + .345 * s, at[2]], .075 * s, { color: L.dark }); }
export function lampHead(k, L, at, s, lit, rot = [0, 0, 0]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(s, s, s)), P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray(), n = 6;
  k.turned('metal', [[.001, 0], [.13, 0], [.15, .03], [.12, .05], [.001, .05]], { at, rot, scale: s, seg: n, color: L.iron }).turned('metal', [[.001, .52], [.03, .5], [.02, .46], [.09, .42], [.2, .33], [.19, .31], [.001, .32]], { at, rot, scale: s, seg: n, color: L.iron });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + LAID; k.strut('metal', P(Math.cos(a) * .125, .04, Math.sin(a) * .125), P(Math.cos(a) * .15, .33, Math.sin(a) * .15), .011 * s, { color: L.iron, seg: 4 }); }
  k.turned(lit ? 'glow' : 'glaze', [[.108, .05], [.13, .32]], { at, rot, scale: s, seg: n, color: lit ? L.glow : mix(L.glow, '#4a4a48', .72) });
}
const course = (k, L, y, w, h, d, o = {}) => k.block('ashlar', [w, h, d], { at: [0, y, 0], knock: .012, color: L.stone, ...o });
export function leafy(k, L, at, s, i, bloom = true) {
  const dark = [.09, .2, .07], light = [.4, .56, .22]; k.add('leaf', i % 2 ? fernPlant(5 + i, { fronds: k.detail > .7 ? 6 : 4, len: .4, leaflets: k.detail > .7 ? 6 : 4, dark, light }) : broadleafPlant(11 + i, { leaves: k.detail > .7 ? 9 : 5, len: .36, dark, light }), { at, scale: s, rot: [0, i * 1.7, 0] });
  if (bloom) for (let q = 0; q < 3; q++) { const a = q * 2.1 + i, tip = [at[0] + Math.cos(a) * .12 * s, at[1] + (.3 + .07 * q) * s, at[2] + Math.sin(a) * .12 * s]; k.strut('leaf', at, tip, .007, { color: '#6d8a3e', seg: 4 }); for (let n = 0; n < 5; n++) { const b = n / 5 * TAU, g = new THREE.CircleGeometry(.036 * s, 5); g.scale(1.5, .8, 1); g.translate(.045 * s, 0, 0); g.rotateX(-LAID); k.add('leaf', g, { at: tip, rot: [.3, b, .3], color: L.goods[(q + i) % 2 ? 0 : 3] }); g.dispose(); } }
}
export function soilHeap(k, at, r, h) { const g = new THREE.SphereGeometry(1, 14, 5, 0, TAU, 0, LAID), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + .3 * Math.sin(p.getX(i) * 7 + p.getZ(i) * 5))); g.computeVertexNormals(); k.add('glaze', g, { at, scale: [r, h, r * .8], color: '#4a3524' }); g.dispose(); }

// ---------------------------------------------------------------------------------------------- the eleven kinds; s: 0 whole, 1 cracked, 2 broken
const MAKE = {
  jars(k, L, s) {
    const pallet = () => { for (const z of [-.36, 0, .36]) k.plank({ len: 1.3, w: .24, h: .035, at: [0, .06, z], color: z ? L.wood : L.pale }); for (const x of [-.5, .5]) k.plank({ len: .95, w: .09, h: .06, at: [x, 0, 0], rot: [0, LAID, 0], color: L.dark }); };
    pallet();
    if (s < 2) { jar(k, L, [-.34, .095, -.2], 1.45, { lid: true }); jar(k, L, [.3, .095, -.24], 1.25, { tone: .5, tall: 1.12, lid: s < 1 }); }
    if (s < 1) { jar(k, L, [.02, .095, .24], 1, { tone: .25 }); jar(k, L, [.42, .095, .2], .72, { tone: .8, lid: true }); jar(k, L, [-.42, .095, .3], .68, { tone: .6 }); }
    if (s === 1) { jar(k, L, [.22, .25, .3], 1, { rot: [LAID, .7, 0], tone: .25 }); sherds(k, L, [-.35, .09, .36], .34, 9, .6); wares(k, L, [.5, .02, .62], .22, 9, { heap: .02, size: .035 }); }
    if (s === 2) {
      sherds(k, L, [0, .09, 0], .72, k.detail > .7 ? 26 : 16, .3);
      for (const [x, z, q] of [[-.34, -.2, 1.45], [.32, -.16, 1.2]]) k.turned('glaze', [[.001, 0], [.13, 0], [.2, .1], [.225, .19], [.21, .19], [.185, .1], [.001, .03]], { at: [x, .095, z], scale: q, color: L.clay });
      jar(k, L, [.5, .2, .34], .72, { rot: [LAID, 2.1, 0], tone: .8 }); wares(k, L, [-.1, .09, .1], .5, k.detail > .7 ? 26 : 14, { heap: .05, size: .036 });
    }
  },
  baskets(k, L, s) {
    if (s < 1) { basket(k, L, [-.32, 0, -.16], 1.3); basket(k, L, [.34, 0, -.2], 1.15, { tone: L.goods[1] }); basket(k, L, [.06, 0, .36], 1, { tone: L.goods[0] }); return; }
    if (s === 1) { basket(k, L, [-.32, 0, -.16], 1.3); basket(k, L, [.3, .25, -.1], 1.15, { rot: [LAID * .92, .6, 0], full: false }); basket(k, L, [.02, 0, .42], 1, { tone: L.goods[0] }); wares(k, L, [.46, 0, .34], .34, k.detail > .7 ? 18 : 10, { heap: .02 }); return; }
    basket(k, L, [-.34, 0, -.12], 1.3, { crushed: true }); basket(k, L, [.36, .2, -.22], 1.1, { rot: [LAID, 2.2, 0], full: false }); basket(k, L, [.1, .02, .4], 1, { crushed: true, rot: [.1, 1, .16] });
    wares(k, L, [0, 0, .06], .82, k.detail > .7 ? 34 : 18, { heap: 0 }); boards(k, L, .5, 4, { len: .4, w: .03 });
  },
  crates(k, L, s) {
    if (s < 2) { crate(k, L, [-.36, 0, -.12], [.68, .52, .56], .06, { gap: s > 0 }); crate(k, L, [.38, 0, -.06], [.6, .46, .54], -.12); }
    if (s < 1) { crate(k, L, [-.06, .53, -.1], [.62, .44, .5], .2, { lid: false }); wares(k, L, [-.06, .83, -.1], .22, 14, { heap: .1, size: .075 }); }
    if (s === 1) { crate(k, L, [.12, 0, .58], [.56, .4, .46], .7, { lid: false, gap: true }); wares(k, L, [.5, 0, .62], .32, 12, { heap: .02, size: .07 }); boards(k, L, .7, 5, { len: .5 }); }
    if (s === 2) { boards(k, L, .8, k.detail > .7 ? 24 : 16, { len: .66, w: .15 }); crate(k, L, [-.4, .02, -.26], [.64, .26, .54], .3, { lid: false, gap: true }); wares(k, L, [.15, .06, .2], .6, k.detail > .7 ? 24 : 14, { heap: .06, size: .07 }); for (const [x, z, a] of [[.5, -.3, .5], [.1, .6, 2]]) k.block('wood', [.055, .5, .055], { at: [x, .06, z], rot: [LAID - .15, a, 0], color: L.dark }); }
  },
  stall(k, L, s) {
    const w = 1.32, back = -.62, front = .62, hb = 2.42, hf = 2.02;
    if (s < 2) {
      const drop = s ? .62 : 0;
      for (const x of [-w, w]) { const d = x > 0 ? drop : 0; post(k, L, [x, 0, back], [x, hb, back], .045); post(k, L, [x, 0, front], [x + d * .5, hf - d, front + d * .35], .045); post(k, L, [x, hb - .16, back], [x + d * .5, hf - d - .12, front + d * .35], .03, L.dark); k.lash([x, hb - .06, back], .062); }
      post(k, L, [-w - .1, hb, back], [w + .1, hb, back], .034, L.dark); post(k, L, [-w - .1, hf, front], [w + .1 + drop * .5, hf - drop, front + drop * .35], .034, L.dark);
      const at = (u, v) => { const x = (u - .5) * (2 * w + .3), d = Math.max(0, u - .35) / .65 * drop; return [x + d * .4 * v, hb + .035 - v * (hb - hf + d) - .09 * Math.sin(v * Math.PI) * (.75 + .25 * Math.cos(u * TAU * 8)) + .012 * Math.sin(u * 31), back - .1 + v * (front - back + .28) + d * .3 * v]; };
      striped(k, L, at, 2 * w, 1.5, 8);
      // The valance, cut in tongues.
      striped(k, L, (u, v) => { const p = at(u, 1), t = (u * 8) % 1; return [p[0], p[1] - v * (.15 + .11 * Math.sin(Math.min(1, t) * Math.PI)), p[2] + .012 + .02 * Math.sin(u * 26) * v]; }, 2 * w, .26, 8, { nu: 6, nv: 3 });
      if (s) k.sheet((u, v) => [w * .1 + u * .5, 1.86 - v * (.5 + .3 * u) + .03 * Math.sin(u * 9), front + .24 + .08 * Math.sin(v * 5 + u * 3)], .5, .8, { color: L.cloth, nu: 6, nv: 8 });
      // Counter: boards on trestles, a cloth over the front.
      for (const x of [-.95, .95]) for (const q of [-1, 1]) post(k, L, [x, 0, q * .34 + .05], [x, .84, q * .12 + .05], .032, L.dark);
      for (const z of [-.25, .02, .29]) k.plank({ len: 2.42, w: .26, h: .045, at: [0, .84, z], color: z ? L.wood : L.pale });
      k.sheet((u, v) => [(u - .5) * 1.5, .892 - Math.max(0, v - .5) * 1.05 - .02 * Math.max(0, v - .5) * Math.sin(u * 30), .1 + Math.min(.5, v) * .66 + .014 * Math.sin(u * 21) * Math.max(0, v - .5) * 2], 1.5, .85, { color: L.cream, nu: 18, nv: 10 });
      basket(k, L, [-.86, .885, .08], .92, { tone: L.goods[0] }); basket(k, L, [-.36, .885, -.06], .78, { tone: L.goods[1] });
      if (!s) { jar(k, L, [.2, .885, -.14], .7, { tone: .5, lid: true }); jar(k, L, [.52, .885, -.1], .6, { tone: .8 }); jar(k, L, [.9, .885, -.16], .78); wares(k, L, [.62, .885, .2], .2, 12, { heap: .07 }); }
      else { jar(k, L, [.24, 1.02, .02], .7, { rot: [LAID, 1, 0], tone: .5 }); sherds(k, L, [.7, .01, .95], .4, 10); wares(k, L, [.4, 0, .9], .5, 14, { heap: 0 }); }
      for (const x of [-.6, .1, .7]) { const y = hb - .1; k.cord([x, y, back], [x, y - .22, back], 0, { r: .006 }); wares(k, L, [x, y - .42, back], .05, 5, { heap: .12, size: .05, tone: L.goods[(x > 0) + 1] }); }
      if (!s) crate(k, L, [.6, 0, .02], [.56, .4, .4], .1, { lid: false });
      return;
    }
    // Down: the counter broken in the middle, the awning over the wreck, posts across it.
    for (const q of [-1, 1]) for (const z of [-.25, .02, .29]) k.plank({ len: 1.2, w: .25, h: .045, at: [q * .66, .2, z], rot: [0, .04 * q, q * .3], color: z ? L.wood : L.pale });
    splinter(k, L, [0, .06, .1], .07); post(k, L, [-w, 0, back], [-w - .1, 1.15, back - .06], .045); splinter(k, L, [-w - .1, 1.15, back - .06], .05);
    post(k, L, [-1.4, .1, .66], [.9, .36, -.5], .045); post(k, L, [1.45, .04, .5], [-.3, .5, .1], .045); post(k, L, [.4, .04, 1.1], [1.5, .04, -.7], .034, L.dark);
    striped(k, L, (u, v) => { const x = (u - .5) * 2.5, z = -.75 + v * 1.35 + .1 * Math.sin(u * 5); return [x, .1 + .42 * Math.exp(-((x + .35) ** 2) * 1.6 - (z ** 2) * 2.2) + .07 * Math.abs(Math.sin(u * 11 + v * 6)) + .045 * Math.sin(v * 13 + u * 3) ** 2, z]; }, 2.5, 1.4, 8, { nu: 5, nv: 14 });
    basket(k, L, [1.05, .16, .75], .9, { rot: [LAID, .5, 0], full: false }); jar(k, L, [-1, .12, .95], .7, { rot: [LAID, 2, 0], tone: .5 }); sherds(k, L, [.35, .01, 1.02], .5, 12, .4); wares(k, L, [.2, 0, .95], .85, k.detail > .7 ? 34 : 18, { heap: 0 });
  },
  cart(k, L, s) {
    const r = .46, tip = s === 1 ? .2 : 0, y = s === 2 ? .1 : r + .06, H = (x, h, z) => [x, y + h - (tip ? (z + .62) * tip : 0), z]; // lengthways along x, wheels to either side
    for (let i = 0; i < 5; i++) { if (s === 2 && i === 2) continue; const z = -.4 + i * .2; k.plank({ len: s === 2 && i > 2 ? 1 : 1.7, w: .19, h: .04, at: s === 2 ? [i > 2 ? -.4 : .05, y + .03 * i, z + (i > 2 ? .22 : 0)] : H(0, 0, z), rot: [s === 2 ? .12 * i : tip, s === 2 ? (i - 1.4) * .09 : 0, 0], color: i % 2 ? L.pale : L.wood }); }
    for (const q of [-1, 1]) {
      if (s === 2 && q > 0) { boards(k, L, .9, 9, { len: .9 }); continue; }
      const up = (x, h) => (s === 2 ? [x, y + h * .7, -.52 - h * .7] : H(x, h, q * .5));
      for (const x of [-.8, 0, .8]) post(k, L, up(x, 0), up(x, .42), .026, L.dark);
      for (const h of [.14, .33]) k.plank({ len: 1.74, w: .15, h: .028, at: up(0, h), rot: [s === 2 ? LAID + .8 : LAID + tip, 0, 0], color: h > .2 ? L.cloth : L.wood });
    }
    if (s === 2) { wheel(k, L, [.75, .06, .85], r, [LAID - .06, .4, 0]); wheel(k, L, [-.95, .4, -.5], r, [-.35, .5, 0]); post(k, L, [.5, .08, -.75], [1.45, .05, .25], .04); post(k, L, [-.3, .1, .95], [.5, .06, 1.2], .036, L.dark); sack(k, L, [-.2, .16, .1], .95, .4); sack(k, L, [.35, .02, .5], .85, 2); wares(k, L, [.1, .02, .8], .7, k.detail > .7 ? 24 : 12, { heap: .03, size: .05 }); return; }
    wheel(k, L, [-.1, r, -.62], r, [0, 0, .2]); if (s) wheel(k, L, [.2, .05, 1.05], r, [LAID - .05, 0, 0]); else wheel(k, L, [-.1, r, .62], r, [0, 0, .5]);
    post(k, L, H(-.1, -.07, -.62), H(-.1, -.07, .62), .034, L.dark);
    for (const q of [-.36, .36]) post(k, L, H(.6, -.03, q), [1.5, s ? .1 : .52, q * .8], .032); post(k, L, [1.42, s ? .13 : .52, -.32], [1.42, s ? .1 : .52, .32], .024, L.dark);
    if (!s) for (const z of [-.3, .3]) post(k, L, [.72, 0, z], [.72, y, z], .026, L.dark); // the prop it rests on
    sack(k, L, H(-.5, .03, -.18), 1.15, .3); sack(k, L, H(-.05, .03, .2), 1.05, 1.2); sack(k, L, H(.42, .03, -.12), 1, 2.2); if (!s) { sack(k, L, H(-.25, .3, 0), .95, .8); basket(k, L, H(.55, .03, .26), .7); } else { sack(k, L, [-.3, 0, 1.2], .95, 1); wares(k, L, [-.6, 0, 1], .35, 12, { heap: 0, size: .045 }); }
  },
  lantern(k, L, s) {
    course(k, L, 0, .5, .16, .5); course(k, L, .16, .36, .14, .36);
    if (s < 2) {
      const lean = s ? .16 : 0, P = (x, y, z = 0) => [x + Math.sin(lean) * y, y * Math.cos(lean) + .02, z], h = 2.42;
      post(k, L, P(0, .28), P(0, h), .058); for (const y of [.42, 1.5]) k.turned('metal', [[.066, 0], [.076, .02], [.066, .04]], { at: P(0, y), color: L.iron, seg: 10 });
      post(k, L, P(-.14, h - .1), P(.62, h - .06), .034, L.dark); k.strut('metal', P(0, h - .52), P(.4, h - .1), .016, { color: L.iron });
      const x = P(.52, h - .1), y = x[1] - .72; k.strut('metal', x, [x[0], y + .5, 0], .009, { color: L.iron, seg: 4 }); lampHead(k, L, [x[0], y - .02, 0], 1.02, true, s ? [.1, .4, .12] : [0, 0, 0]);
      // A ribbon in the town's colours.
      const top = P(0, 1.96); k.sheet((u, v) => [top[0] - .02 + (u - .5) * .15 + .015 * Math.sin(v * 6), top[1] - v * (s ? .34 : .66) + (u - .5) * (v > .95 ? .08 : 0), .07 + .02 * Math.sin(v * 8)], .15, .66, { color: L.cloth, nu: 3, nv: 8 });
      return;
    }
    post(k, L, [0, .28, 0], [.05, .82, .02], .058); splinter(k, L, [.05, .82, .02], .062);
    post(k, L, [.24, .08, -.16], [1.18, .07, .9], .056); splinter(k, L, [.24, .1, -.16], .05); k.strut('metal', [.9, .08, .84], [1.2, .3, .5], .016, { color: L.iron });
    lampHead(k, L, [.72, .13, .1], 1.02, false, [1.35, .5, 0]); sherds(k, L, [.62, 0, .25], .42, 12, 1);
  },
  fence(k, L, s) {
    const n = 11, half = 1.22, out = (i) => (s === 1 ? i > 6 && i < 9 : s === 2 ? i > 2 && i < 9 : false);
    for (const x of s === 2 ? [-half, half] : [-half, 0, half]) { const gone = s === 2 && x > 0, up = s === 2 ? .98 : 1.34, tx = s === 2 ? x + .14 * Math.sign(x) : x, tz = s === 2 ? -.2 : 0; post(k, L, [x, 0, 0], [tx, up, tz], .052, L.dark); if (gone) splinter(k, L, [tx, up, tz], .05); else k.turned('wood', [[.001, .08], [.05, .04], [.075, -.01], [.001, -.03]], { at: [tx, up, tz], color: L.pale, seg: 10 }); }
    for (const y of [.3, 1.08]) { if (s < 2) post(k, L, [-half, y, .02], [half, y - (s ? .12 : 0), .02], .03); else { post(k, L, [-half, y, .02], [-.62, (y > 1 ? .8 : y) - .1, .06], .03); splinter(k, L, [-.62, (y > 1 ? .8 : y) - .1, .06], .03); post(k, L, [half, y * .85, .02], [.72, y * .7, .05], .03); } }
    for (let i = 0; i < n; i++) { if (out(i)) continue; const x = -half + .12 + i * (2 * half - .24) / (n - 1), up = s === 2 ? .7 + .2 * Math.sin(i * 7) : 1.2 + .1 * Math.sin(i / (n - 1) * Math.PI); post(k, L, [x, .06, .045], [x + .02 * Math.sin(i * 5), up, .045], .021, i % 2 ? L.pale : L.wood); }
    if (s) for (let i = 0; i < (s === 2 ? 7 : 3); i++) { const a = i * 1.1 + .5, x = s === 2 ? -.6 + i * .2 : .4 + i * .12; post(k, L, [x, .03 + .03 * (i % 2), .3 + .1 * (i % 3)], [x + Math.cos(a) * .55, .05, .4 + Math.abs(Math.sin(a)) * .7], .021, i % 2 ? L.pale : L.wood); }
    if (s === 2) post(k, L, [0, .06, .2], [.15, .06, 1.25], .052, L.dark);
    // Something is always hung or grown on it.
    for (let i = 0; i < 4; i++) { const x = -1 + i * .62; if (s === 2 && Math.abs(x) < .6) continue; if (s === 1 && i === 2) continue; leafy(k, L, [x, .02, .12], .9, i); leafy(k, L, [x + .2, .62 + .15 * (i % 2), .07], .62, i + 3, i % 2 > 0); }
    if (s < 2) k.sheet((u, v) => [-.55 + (u - .5) * .52, 1.13 - v * .62 + .02 * Math.sin(u * 9), .08 + .03 * Math.sin(v * 4 + u * 5)], .52, .62, { color: L.cloth, nu: 8, nv: 8 });
    else for (let i = 0; i < 3; i++) leafy(k, L, [-.3 + i * .35, 0, .55], .6, i + 6, false);
  },
  rack(k, L, s) {
    const w = 1, h = 1.62;
    if (s < 2) {
      const sag = s ? .5 : 0; for (const q of [-1, 1]) { const d = q > 0 ? sag : 0; for (const z of [-.42, .42]) post(k, L, [q * w, 0, z], [q * w * (1 + d * .1), h - d, 0], .036); k.lash([q * w * (1 + d * .1), h - d - .06, 0], .06); post(k, L, [q * w, .42, -.31], [q * w, .42, .31], .022, L.dark); }
      post(k, L, [-w - .18, h - .04, 0], [w + .2, h - .06 - sag, 0], .034, L.dark); post(k, L, [-w, .42, -.31], [w, .42, -.31], .022, L.dark);
      const y = (x) => h - .05 - sag * (x + w) / (2 * w);
      // Breadths of cloth over the rail, each folded its own way.
      const lengths = s ? [[-.62, .5, .9, L.cloth], [-.08, .42, .6, L.cream]] : [[-.66, .5, .98, L.cloth], [-.1, .46, .8, L.cream], [.46, .5, 1.06, mix(L.cloth, L.cream, .45)]];
      lengths.forEach(([x, b, len, color], i) => { for (const q of [-1, 1]) k.sheet((u, v) => { const px = x + (u - .5) * b; return [px, y(px) + .036 - v * len * (q > 0 ? 1 : .7) - .02 * Math.sin(u * 8 + i), q * (.03 + .1 * v + .035 * Math.sin(u * 13 + i) * v)]; }, b, len, { color, nu: 10, nv: 9 }); k.sheet((u, v) => { const px = x + (u - .5) * b; return [px, y(px) + .04 - len * (v * .06 + .84), .125 + .035 * Math.sin(u * 13 + i)]; }, b, .06, { color: L.dark, nu: 10, nv: 3 }); });
      for (let i = 0; i < 3; i++) { const x = .84 + i * .06; k.cord([x - .02, y(x), 0], [x, y(x) - .25, .03], 0, { r: .006 }); }
      if (s) k.sheet((u, v) => [.2 + u * .85, .02 + .06 * Math.abs(Math.sin(u * 8 + v * 5)), .2 + v * .7], .85, .7, { color: L.cloth, nu: 12, nv: 10 }); else basket(k, L, [.1, 0, .02], .85, { full: false });
      return;
    }
    post(k, L, [-w, 0, -.42], [-w + .05, .72, -.2], .036); splinter(k, L, [-w + .05, .72, -.2], .036); post(k, L, [-w - .1, .04, .5], [.5, .1, -.2], .036); post(k, L, [w, .04, -.5], [-.1, .16, .4], .036); post(k, L, [-.9, .1, -.35], [1.1, .05, .45], .034, L.dark); post(k, L, [.7, .04, .7], [1.1, .28, -.3], .036);
    [[-.4, -.1, L.cloth, .4], [.25, .3, L.cream, 1.3], [.5, -.25, mix(L.cloth, L.cream, .45), 2.4]].forEach(([x, z, color, a], i) => k.sheet((u, v) => { const lx = (u - .5) * .95, lz = (v - .5) * .62, r = Math.hypot(lx, lz); return [x + lx * Math.cos(a) + lz * Math.sin(a), .05 + .03 * i + .2 * Math.exp(-r * r * 9) + .05 * Math.abs(Math.sin(u * 9 + v * 7 + i)), z - lx * Math.sin(a) + lz * Math.cos(a)]; }, .95, .62, { color, nu: 14, nv: 12 }));
  },
  banner(k, L, s) {
    course(k, L, 0, .46, .18, .46); course(k, L, .18, .3, .1, .3); const h = 3.1;
    // The emblem: a ring and a lozenge, so it reads from both sides of the street.
    const flag = (at, len, torn) => {
      const cut = (u, v) => (torn ? Math.min(v, .62 + .3 * u + .06 * Math.sin(u * 23)) : v * (1 - .12 * Math.abs(u - .5) * 2 * (v > .8 ? 1 : 0)));
      k.sheet((u, v) => at(u, cut(u, v), 0), .74, len, { color: L.cloth, nu: 12, nv: 20 });
      for (const q of [-1, 1]) {
        for (const x of [.05, .86]) k.sheet((u, v) => at(x + (q > 0 ? u : 1 - u) * .09, cut(x + .045, v), q * .008), .07, len, { color: L.cream, nu: 2, nv: 16 });
        k.sheet((u, v) => { const a = -q * u * TAU, r = .24 + .07 * v; return at(.5 + Math.cos(a) * r, .33 + Math.sin(a) * r * .5, q * .01); }, 1, .06, { color: L.cream, nu: 24, nv: 2 });
        k.sheet((u, v) => { const x = q * (u - .5) * (1 - Math.abs(v * 2 - 1)); return at(.5 + x * .28, .33 + (v - .5) * .2, q * .011); }, .2, .3, { color: L.cream, nu: 3, nv: 6 });
      }
    };
    if (s < 2) {
      post(k, L, [0, .2, 0], [s ? .16 : 0, h, 0], .046); k.turned('metal', [[.001, 0], [.05, .02], [.065, .07], [.03, .13], [.045, .17], [.001, .3]], { at: [s ? .16 : 0, h - .03, 0], color: L.iron, seg: 10 });
      const x0 = s ? .14 : 0, y = h - .2, dip = s ? .3 : 0; post(k, L, [x0 - .5, y + dip * .5, .06], [x0 + .5, y - dip, .06], .024, L.dark); k.lash([x0, y, .04], .055);
      flag((u, v, d) => [x0 + (u - .5) * .82 + (s ? .1 * v : 0), y - .03 + dip * (.5 - 1.5 * u) - v * 1.72, .08 + d + .05 * Math.sin(v * 5 + u * 3) + .03 * Math.sin(u * 9) * v], 1.72, s > 0);
      for (const q of [-.5, .5]) wares(k, L, [x0 + q, y - .1 + (q > 0 ? -dip : dip * .5), .06], .01, 2, { heap: 0, size: .035, tone: L.goods[1] });
      if (s) k.sheet((u, v) => [.25 + u * .5, .02 + .05 * Math.abs(Math.sin(u * 7 + v * 4)), .25 + v * .4 + .05 * Math.sin(u * 9)], .5, .4, { color: L.cloth, nu: 8, nv: 6 });
      return;
    }
    post(k, L, [0, .2, 0], [-.05, .9, .02], .046); splinter(k, L, [-.05, .9, .02], .05); post(k, L, [-.35, .06, .4], [1.55, .05, .75], .045); splinter(k, L, [-.35, .08, .4], .04); post(k, L, [1, .1, .25], [1.25, .06, 1.2], .024, L.dark);
    flag((u, v, d) => { const x = 1.1 - v * 1.35, z = .3 + u * .8; return [x, .1 + d + .075 * Math.abs(Math.sin(v * 9 + u * 3)) + .04 * Math.sin(u * 8 + v * 3) ** 2, z + .06 * Math.sin(v * 6)]; }, 1.4, true);
  },
  planter(k, L, s) {
    const w = 1.35, d = .62, h = .46, wall = (x, z, a, b, rot = [0, 0, 0], y = .08) => k.block('ashlar', [a, h, b], { at: [x, y, z], rot, knock: .014, color: L.stone });
    course(k, L, 0, w + .14, .1, d + .14);
    if (s < 2) wall(0, -d / 2 + .05, w, .11); wall(-w / 2 + .05, 0, .11, d); if (s < 1) { wall(0, d / 2 - .05, w, .11); wall(w / 2 - .05, 0, .11, d); for (const [x, z, a, b] of [[0, d / 2 - .03, w + .08, .16], [0, -d / 2 + .03, w + .08, .16], [w / 2 - .03, 0, .16, d], [-w / 2 + .03, 0, .16, d]]) k.block('ashlar', [a, .07, b], { at: [x, .08 + h, z], knock: .01, color: mix(L.stone, '#ffffff', .16) }); k.block('glaze', [w - .2, .04, d - .18], { at: [0, h, 0], color: '#4a3524' }); }
    if (s === 1) { wall(-.34, d / 2 - .05, .66, .11); wall(.42, d / 2 + .22, .5, .11, [LAID - .2, .3, 0], .12); wall(w / 2 - .02, .02, .11, d * .9, [0, .16, -.1]); k.block('glaze', [w - .2, h - .06, d - .2], { at: [0, .08, -.02], color: '#4a3524', knock: .04 }); soilHeap(k, [.42, .04, .42], .42, .24); }
    if (s === 2) { soilHeap(k, [0, .06, .04], .74, .34); wall(.1, .62, .7, .11, [LAID, .4, 0], .04); wall(.72, -.1, .11, .5, [0, .5, -1.4], .1); wall(-.1, -.5, .6, .11, [-LAID + .2, -.2, 0], .1); for (let i = 0; i < 8; i++) { const a = i * 2.4; k.block('ashlar', [.14 + .08 * (i % 3), .1, .12], { at: [Math.cos(a) * (.5 + i * .05), .01, Math.sin(a) * (.42 + i * .04)], rot: [i, a, .3], knock: .03, color: L.stone }); } }
    const n = s === 2 ? 3 : 5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .25; leafy(k, L, s === 2 ? [x * 1.8, .16, .1 + .25 * (i % 2)] : [x, h + .02, .04 * (i % 2 ? 1 : -1)], s === 2 ? .7 : 1.05, i, s < 2); }
  },
  shrine(k, L, s) {
    course(k, L, 0, 1.12, .15, .92); course(k, L, .15, .84, .13, .68);
    if (s < 2) {
      const off = s ? .09 : 0, cap = mix(L.stone, L.cloth, .3);
      for (const x of [-.27, .27]) k.block('ashlar', [.15, .86, .5], { at: [x, .28, 0], knock: .01, color: L.stone }); k.block('ashlar', [.4, .86, .1], { at: [0, .28, -.2], color: mix(L.stone, '#2a2622', .35) }); course(k, L, 1.14, .8, .13, .62, { rot: [0, off, 0] });
      // Roof: two pitched slabs and a ridge.
      for (const q of [-1, 1]) if (!(s && q > 0)) k.block('ashlar', [.62, .075, .84], { at: [q * .23, 1.33, 0], rot: [0, 0, -q * .62], knock: .008, color: cap }); k.block('ashlar', [.13, .1, .9], { at: [0, 1.5, 0], color: L.stone, rot: [0, off, 0] });
      if (s) { k.block('ashlar', [.62, .075, .84], { at: [.72, .2, .2], rot: [0, .3, -1.05], knock: .012, color: cap }); for (let i = 0; i < 5; i++) k.block('ashlar', [.12, .08, .1], { at: [.5 + .1 * i, 0, .5 - .07 * i], rot: [0, i, .2], knock: .03, color: L.stone }); }
      k.block('ashlar', [.42, .05, .36], { at: [0, .44, .04], color: L.stone }); lampHead(k, L, [0, .5, .06], .82, !s); const ring = new THREE.TorusGeometry(.12, .022, 6, 20); k.add('metal', ring, { at: [0, 1.21, .32], color: L.goods[1] }); ring.dispose();
      jar(k, L, [-.3, .28, .36], .34, { tone: .7 }); wares(k, L, [.26, .28, .36], .09, 6, { heap: .05, size: .04 });
      k.sheet((u, v) => [(u - .5) * .74, 1.13 - v * (.13 + .07 * Math.sin((u * 5 % 1) * Math.PI)), .335 + .012 * Math.sin(u * 20)], .74, .2, { color: L.cloth, nu: 20, nv: 3 });
      return;
    }
    k.block('ashlar', [.15, .52, .5], { at: [-.27, .28, 0], knock: .03, color: L.stone }); k.block('ashlar', [.15, .24, .46], { at: [.27, .28, 0], knock: .04, color: L.stone }); k.block('ashlar', [.15, .56, .48], { at: [.62, .16, .42], rot: [LAID, .5, .1], knock: .03, color: L.stone });
    k.block('ashlar', [.62, .075, .84], { at: [-.62, .22, .3], rot: [0, .3, .9], knock: .014, color: L.stone }); k.block('ashlar', [.6, .08, .5], { at: [.1, .36, .05], rot: [.35, .6, .2], knock: .02, color: L.stone }); k.block('ashlar', [.13, .1, .84], { at: [.35, .06, .75], rot: [0, 1.1, 0], color: L.stone });
    for (let i = 0; i < 12; i++) { const a = i * 2.4; k.block('ashlar', [.1 + .06 * (i % 3), .09, .11], { at: [Math.cos(a) * (.4 + i * .045), .01, .1 + Math.sin(a) * (.4 + i * .04)], rot: [i, a, .3], knock: .035, color: L.stone }); }
    lampHead(k, L, [-.05, .12, .72], .82, false, [1.4, 2, 0]); sherds(k, L, [.1, .01, .7], .4, 8, .7);
  },
};
/** All its wood is one grain, laid along each piece: the cities' plank sheet draws board joints across anything this slender. */
class Joiner extends Kit { add(key, g, o) { return super.add(key === 'wood' ? 'timber' : key, g, o); } }
/** [{key, geometry}] for one kind of one realm at one stage. */
export function propModel(sub, oath, stage, detail = 1) {
  const k = new Joiner(hashId(`${sub}:${oath}`), detail); MAKE[sub](k, look(oath), stage === 'broken' ? 2 : stage === 'cracked' ? 1 : 0); return k.build();
}

// ---------------------------------------------------------------------------------------------- what flies when it is struck
/** Shape of the pieces by material: [length, thickness, breadth], how high they are thrown, how fast they fall. */
const FLING = { clay: [[.13, .03, .11], 3, 9.8], wood: [[.3, .03, .045], 3.4, 9.8], stone: [[.12, .09, .1], 2.4, 11], metal: [[.13, .02, .06], 3.2, 9.8], cloth: [[.2, .006, .16], 2.6, 3.4] };
const DUST = { clay: '#b98a68', wood: '#a08a6c', stone: '#a39c90', metal: '#8d8a86', cloth: '#b3a68c' };
/** The colours that come off one kind in one realm. */
function chipsOf(sub, oath) { const L = look(oath), m = PROPERTY[sub].mat; return { clay: [L.clay, L.slip, L.goods[0]], wood: [L.wood, L.pale, L.dark, sub === 'stall' ? L.cloth : L.wood], stone: [L.stone, L.stone, sub === 'planter' ? '#4a3524' : L.cloth], metal: [L.iron, L.wood, L.glow], cloth: [L.cloth, L.cream, L.wood] }[m]; }
export function createWreckage(scene, { low = false, reduced = () => false } = {}) {
  const N = low ? 72 : 120, PUFFS = low ? 14 : 22, rnd = seeded(411);
  // One irregular sliver, stretched by material into sherd, splinter, scrap or stone.
  const geo = new THREE.CylinderGeometry(.34, .5, 1, 5, 1); geo.rotateZ(LAID); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x + .16 * Math.sin(p.getZ(i) * 9 + p.getY(i) * 5), p.getY(i) * (1 - .4 * x), p.getZ(i) * (1 - .5 * x)); } } const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(flat, new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), N); mesh.name = 'OpenWorld:wreckage'; mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = !low; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh);
  const bits = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: 0, s: new THREE.Vector3(), g: 9.8, floor: 0 }));
  const pos = new Float32Array(PUFFS * 3), info = new Float32Array(PUFFS * 3), tone = new Float32Array(PUFFS * 3), puffs = Array.from({ length: PUFFS }, () => ({ t: 1, life: 1, v: new THREE.Vector3(), size: 1 })), pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('info', new THREE.BufferAttribute(info, 3)); pg.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uScale: { value: 700 }, uSun: { value: 1 } },
    vertexShader: 'attribute vec3 info, tone; uniform float uScale; varying vec3 vT; varying float vA, vS; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uScale * info.x / max(.4, -m.z), 0., 220.); vT = tone; vA = info.y; vS = info.z; }',
    fragmentShader: 'uniform float uSun; varying vec3 vT; varying float vA, vS; void main() { vec2 q = gl_PointCoord - .5; float a = atan(q.y, q.x) + vS, d = length(q) * (1. + .13 * sin(a * 3.) + .09 * sin(a * 7. + vS)); float k = vA * (1. - smoothstep(.12, .48, d)); if (k < .01) discard; gl_FragColor = vec4(vT * (.62 + .5 * (.5 - q.y)) * uSun, k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const dust = new THREE.Points(pg, pm); dust.name = 'OpenWorld:dust'; dust.frustumCulled = false; dust.visible = false; dust.renderOrder = 3; scene.add(dust);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(); let next = 0, puff = 0;
  return {
    /** power 0..1: a scuff to a full break; from: where the blow came from, so pieces fly away from it. */
    burst(at, sub, oath, power = 1, from = null) {
      const { mat, r } = PROPERTY[sub], [shape, up, fall] = FLING[mat], colors = chipsOf(sub, oath), calm = reduced(), n = Math.round((low ? 12 : 18) + (low ? 26 : 46) * power * Math.min(1, r)) * (calm ? .5 : 1), tall = { stall: 1.5, banner: 1.8, lantern: 1.5, rack: 1.1, fence: .9, shrine: .8 }[sub] ?? .5;
      const ax = from ? at.x - from.x : 0, az = from ? at.z - from.z : 0, l = Math.hypot(ax, az) || 1;
      for (let i = 0; i < n; i++) {
        const k = next++ % N, b = bits[k], a = rnd() * TAU, u = (.6 + rnd() * 2) * (.6 + power * .7), big = .55 + rnd() * (.5 + power * .7);
        b.life = 1.4 + rnd() * 1.3; b.p.set(at.x + (rnd() - .5) * r, at.y + .15 + rnd() * tall, at.z + (rnd() - .5) * r); b.v.set(Math.cos(a) * u + ax / l * 1.7 * power, (.5 + rnd()) * up * (.45 + .55 * power), Math.sin(a) * u + az / l * 1.7 * power);
        b.r.set(rnd() * 6, rnd() * 6, 0); b.w = (rnd() - .5) * 20; b.s.set(shape[0] * big, shape[1] * big, shape[2] * big); b.g = fall; b.floor = at.y; mesh.setColorAt(k, c.set(colors[i % colors.length]).multiplyScalar(.8 + rnd() * .35));
      }
      mesh.instanceColor.needsUpdate = true; mesh.visible = true;
      c.set(DUST[mat]); for (let i = 0; i < (power > .7 ? (low ? 7 : 10) : 3); i++) { const k = puff++ % PUFFS, d = puffs[k], a = rnd() * TAU, o = rnd() * r * .8; d.t = 0; d.life = .9 + rnd() * .7 * (.5 + power); d.size = (.35 + rnd() * .35) * (.7 + power * .7) * Math.min(1.3, .6 + r * .5); d.v.set(Math.cos(a) * .7 * power, .35 + rnd() * .5, Math.sin(a) * .7 * power); pos.set([at.x + Math.cos(a) * o, at.y + .2 + rnd() * .5, at.z + Math.sin(a) * o], k * 3); tone.set([c.r, c.g, c.b], k * 3); info[k * 3 + 2] = rnd() * 6; }
      pg.attributes.tone.needsUpdate = true; dust.visible = true;
    },
    update(dt, tall, sun = 1) {
      if (mesh.visible) {
        let any = false;
        for (let i = 0; i < N; i++) { const b = bits[i]; if (b.life > 0) { any = true; b.life -= dt; b.v.y -= b.g * dt; if (b.g < 5) b.v.multiplyScalar(1 - 1.6 * dt); b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; if (b.p.y < b.floor + .025) { b.p.y = b.floor + .025; b.v.set(b.v.x * .5, b.v.y < -2 ? -b.v.y * .28 : 0, b.v.z * .5); b.w *= .4; } } mesh.setMatrixAt(i, m.compose(b.p, q.setFromEuler(b.r), s.copy(b.s).multiplyScalar(b.life > 0 ? Math.min(1, b.life * 3) : 0))); }
        mesh.instanceMatrix.needsUpdate = true; mesh.visible = any;
      }
      if (dust.visible) {
        pm.uniforms.uScale.value = tall; pm.uniforms.uSun.value = sun; let any = false;
        for (let i = 0; i < PUFFS; i++) { const d = puffs[i]; if (d.t < 1) { any = true; d.t = Math.min(1, d.t + dt / d.life); pos[i * 3] += d.v.x * dt; pos[i * 3 + 1] += d.v.y * dt; pos[i * 3 + 2] += d.v.z * dt; d.v.multiplyScalar(1 - 1.5 * dt); } info[i * 3] = d.size * (.5 + 1.5 * Math.sqrt(d.t)); info[i * 3 + 1] = d.t < 1 ? .62 * Math.min(1, d.t * 9) * (1 - d.t) : 0; }
        pg.attributes.position.needsUpdate = true; pg.attributes.info.needsUpdate = true; dust.visible = any;
      }
    },
    dispose() { for (const o of [mesh, dust]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } mesh.dispose(); },
  };
}
export { boards, crate, jar, look }; // the same joinery for the yards of the regional events (regional.js)
