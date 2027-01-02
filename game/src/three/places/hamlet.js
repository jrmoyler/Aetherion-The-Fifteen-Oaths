// A town, village or watch house between the capitals, built of its realm's own walls (dungeons/dress.js) in its own shape of roof.
// It stands in its own frame: the middle at (0, 0), facing +z, the way the road home lies, with every piece set down on the ground it
// finds there. Painted light and a lamp or two; no lights of its own.
import * as THREE from 'three';
import { Stage, hallMaterials } from '../dungeons/stage.js';
import { DRESS, LAMP } from '../dungeons/dress.js';
import { plate } from '../dungeons/hall.js';
import { LOOK } from '../dungeons/look.js';
import { PLACES, historyOf } from '@shared/places.js';

const T = Math.PI * 2, many = (n, f) => { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) : .5); };
// roof shape, roof colour, wall colour, cloth, how high the walls stand
const STYLE = [
  ['gable', '#8d4f3a', '#b39a86', '#c0603a', 3], ['steep', '#6d8294', '#c3cdd3', '#4f7690', 3.1], ['shed', '#6a7078', '#98989c', '#c99a3a', 2.8], ['gable', '#5c7a78', '#b6bcae', '#3f8a8a', 2.9], ['flat', '#a98a62', '#c2a57e', '#a8642f', 3],
  ['steep', '#8a8f9a', '#d2cfc6', '#8b9fc0', 2.8], ['round', '#8d8148', '#a98d66', '#6f8a3f', 2.5], ['barrel', '#74866c', '#b9bfae', '#8ea84a', 2.8], ['hip', '#b08a4a', '#e0d4b8', '#d8a83e', 3.1], ['barrel', '#5f6690', '#b0b2c4', '#6f62a8', 2.9],
  ['flat', '#8b8594', '#b3aeb6', '#7a6f8c', 2.9], ['hip', '#7a3f38', '#a89088', '#8f2f34', 3.1], ['gable', '#8a6a80', '#cbb7a6', '#b8507f', 3], ['shed', '#7f7350', '#b8aa8c', '#4f8a86', 2.8], ['barrel', '#7c868c', '#a9adac', '#d0813a', 3],
];
/** A house: walls down into the ground, a door and lit windows, and the roof of its realm. */
function house(k, S, x, z, ry, w, d, y, lamp, story = 1) {
  const [roof, rc, wc] = S, h = S[4] * (story > 1 ? 1.7 : 1), dark = '#3b3027'; k.at(x, y, z, ry);
  const window = (px, py, pz, r) => { const c = Math.cos(r), s = Math.sin(r), q = (u, v, o) => [px + u * c + o * s, py + v, pz - u * s + o * c]; k.block('timber', [1.02, 1.22, .1], { at: q(0, 0, .02), rot: [0, r, 0], color: '#6f5a42' }); k.block('glow', [.78, .98, .02], { at: q(0, .12, .07), rot: [0, r, 0], color: lamp }); k.block('timber', [.05, 1, .05], { at: q(0, .1, .09), rot: [0, r, 0], color: '#4e3f2e' }); k.block('timber', [.8, .05, .05], { at: q(0, .58, .09), rot: [0, r, 0], color: '#4e3f2e' }); for (const e of [-1, 1]) k.block('wood', [.42, 1.12, .05], { at: q(e * .76, .05, .07), rot: [0, r, 0], color: '#7f6a4c' }); };
  if (roof === 'round') {
    const R = w * .56; k.turned('wall', [[R + .18, -2.4], [R + .18, .35], [R, .4], [R * .97, h]], { color: wc, seg: 22 }); k.turned('cloth', [[R + .75, h - .45], [R * .9, h + .55], [R * .5, h + 1.9], [.12, h + 3.1], [0, h + 3.2]], { color: rc, seg: 22 }); k.hoop('bark', R * .52, .07, { at: [0, h + 1.85, 0], rot: [Math.PI / 2, 0, 0], color: '#6b5536' });
    k.block('wood', [1.1, 2.05, .16], { at: [0, .05, R], color: dark }); k.block('timber', [1.36, .16, .3], { at: [0, 2.08, R - .02], color: '#6f5a42' }); for (const a of [.95, -.95, 2.3]) window(Math.sin(a) * R * .98, 1, Math.cos(a) * R * .98, a);
  } else {
    k.block('trim', [w + .36, 2.9, d + .36], { at: [0, -2.5, 0], color: wc }); k.block('wall', [w, h, d], { at: [0, .35, 0], color: wc });
    k.block('wood', [1.1, 2.1, .1], { at: [-w * .2, .38, d / 2 + .02], color: dark }); for (const s of [-1, 1]) k.block('timber', [.14, 2.24, .16], { at: [-w * .2 + s * .62, .38, d / 2 + .04], color: '#6f5a42' }); k.block('timber', [1.5, .18, .2], { at: [-w * .2, 2.52, d / 2 + .05], color: '#6f5a42' }); k.block('trim', [1.5, .36, .7], { at: [-w * .2, 0, d / 2 + .4], color: wc });
    window(w * .24, 1.05, d / 2, 0); window(w / 2, 1.05, 0, Math.PI / 2); window(-w / 2, 1.05, -d * .12, -Math.PI / 2); if (story > 1) { window(-w * .2, h - 1.35, d / 2, 0); window(w * .24, h - 1.35, d / 2, 0); }
    const H = h + .35, e = .55, rise = { gable: w * .42, steep: w * .72, shed: 1, hip: w * .4, barrel: w * .34, flat: 0 }[roof], W = w / 2 + e, L = d + e * 2;
    if (roof === 'flat') { for (const s of [-1, 1]) { k.block('trim', [.36, .7, d + .36], { at: [s * w / 2, H, 0], color: wc }); k.block('trim', [w + .36, .7, .36], { at: [0, H, s * d / 2], color: wc }); } k.block('ceil', [w, .1, d], { at: [0, H, 0], color: rc }); many(5, (i, f) => k.pipe('bark', [[(f - .5) * w * .8, H - .25, -d / 2 - .4], [(f - .5) * w * .8, H - .25, d / 2 + .4]], .09, { color: '#7a5f40' })); }
    else if (roof === 'hip') for (let s = 0; s < 4; s++) { const turn = s * Math.PI / 2, a = s % 2 ? d / 2 + e : w / 2 + e, b = s % 2 ? w / 2 + e : d / 2 + e; k.at(x, y, z, ry + turn); k.face('ceil', (u, v) => [(u - .5) * 2 * a * (1 - v), H - .12 + rise * v, b * (1 - v)], a * 2, Math.hypot(b, rise), { cell: 1.1, color: rc }); k.at(x, y, z, ry); }
    else if (roof === 'barrel') { k.face('ceil', (u, v) => [Math.cos(v * Math.PI) * W, H - .1 + Math.sin(v * Math.PI) * rise, (.5 - u) * L], L, W * 3, { cell: 1, color: rc }); for (const s of [-1, 1]) k.cut('wall', Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI) * w / 2, Math.sin(i / 12 * Math.PI) * rise * .94]), .2, { at: [0, H, s * (d / 2 - .1) - .1], color: wc }); many(3, (i, f) => k.hoop('metal', W * 1.005, .06, { at: [0, H - .1, (f - .5) * (L - .2)], scale: [1, rise / W, 1], arc: Math.PI, color: '#5b5850' })); }
    else if (roof === 'shed') { k.face('ceil', (u, v) => [(.5 - u) * (w + e * 2), H + .1 + rise * v, (.5 - v) * -L * -1], w + e * 2, L, { cell: 1, color: rc }); for (const s of [-1, 1]) k.cut('wall', [[-d / 2, 0], [d / 2, 0], [-d / 2, rise * .94]].map(([a, b]) => [a * -1 * s, b]), .2, { at: [s * (w / 2 - .1) - (s > 0 ? .1 : -.1), H, 0], rot: [0, s * Math.PI / 2, 0], color: wc }); k.block('wall', [w, rise, .2], { at: [0, H, -d / 2 + .1], color: wc }); k.block('timber', [w + e * 2, .2, .14], { at: [0, H - .08, d / 2 + e], color: '#6f5a42' }); }
    else { for (const s of [-1, 1]) { k.face('ceil', (u, v) => [s * W * (s > 0 ? 1 - v : v) * 1, H - e * .6 + (rise + e * .6) * (s > 0 ? v : 1 - v), (.5 - u) * L], L, Math.hypot(W, rise), { cell: 1, color: rc }); k.cut('wall', [[-w / 2, 0], [w / 2, 0], [0, rise * .95]], .2, { at: [0, H, s * (d / 2 - .1) - .1], color: wc }); for (const t of [-1, 1]) k.strut('timber', [t * W, H - e * .6 - .08, s * L / 2], [0, H + rise + .02, s * L / 2], .09, { color: '#6f5a42' }); } k.pipe('bark', [[0, H + rise + .02, -L / 2], [0, H + rise + .02, L / 2]], .1, { color: '#6b5536' }); }
    if (roof !== 'flat') { k.block('trim', [.66, h * .5 + rise * .8 + .8, .66], { at: [w * .26, H, -d * .26], color: wc }); k.block('trim', [.84, .16, .84], { at: [w * .26, H + h * .5 + rise * .8 + .7, -d * .26], color: wc }); }
  }
  k.at();
}
const canopy = (k, c, w = 2.8, d = 2) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.pole([x * w / 2, -1, z * d / 2], [x * w / 2, z < 0 ? 2.5 : 2.1, z * d / 2], .05); many(2, (i) => k.sheet((u, v) => [(u - .5) * (w + .5), 2.52 - v * .48 - Math.sin(Math.PI * v) * .12 + (v > .97 ? -.2 : 0), (v - .5) * (d + .6)].map((q, j) => (i && j === 1 ? q - .02 : q)).map((q, j) => (i && j === 0 ? -q : q)), w, d, { color: c, nu: 9, nv: 6 })); k.block('wood', [w - .3, .08, .8], { at: [0, .86, .2], color: '#8a6d4a' }); for (const x of [-1, 1]) k.block('timber', [.1, 1.8, .7], { at: [x * (w / 2 - .35), -.9, .2], color: '#6b5138' }); many(7, (i, f) => k.turned('glaze', [[0, 0], [.13, .02], [.15, .1], [.1, .16], [0, .14]], { at: [(f - .5) * (w - .7), .94, .1 + (i % 2) * .22], color: i % 3 ? c : '#d8c39a', seg: 9 })); };
const hearth = (k, lamp) => { k.turned('trim', [[.95, -.8], [.95, .3], [.8, .42], [.62, .42], [.6, .18], [0, .16]], { color: '#8a8078', seg: 14 }); many(5, (i) => k.pipe('bark', [[Math.cos(i * 1.26) * .45, .2, Math.sin(i * 1.26) * .45], [Math.cos(i * 1.26 + 3) * .08, .62, Math.sin(i * 1.26 + 3) * .08]], .07, { color: '#3b2a1e' })); k.turned('glow', [[.26, .24], [.2, .44], [.11, .72], [0, 1]], { color: lamp, seg: 7 }); };
const bench = (k) => { k.block('wood', [1.9, .09, .42], { at: [0, .42, 0], color: '#8a6d4a' }); for (const x of [-.7, .7]) k.block('trim', [.24, 1.2, .36], { at: [x, -.78, 0], color: '#8a8078' }); };
const post = (k, D) => { k.block('timber', [.16, 4, .16], { at: [0, -1, 0], color: '#5f4a35' }); LAMP[D.lampKind](k, D.lamp); };
const plot = (k, rows, c) => { many(rows, (i, f) => { const x = (f - .5) * rows * 1.05; k.sheet((u, v) => [x + (u - .5) * .8, .02 + Math.sin(Math.PI * u) * .2, (.5 - v) * 7], .8, 7, { key: 'soil', color: '#5d4936', nu: 5, nv: 14 }); many(Math.round(13 * k.detail), (j, g) => { const z = (g - .5) * 6.4, s = .26 + k.rnd() * .18; for (let q = 0; q < 3; q++) { const a = k.rnd() * T; k.sheet((u, v) => [x + Math.cos(a) * s * v + (u - .5) * .15 * Math.sin(v * 3), .18 + Math.sin(v * 2.2) * s, z + Math.sin(a) * s * v + (u - .5) * .15], .2, s, { key: 'leaf', color: c, nu: 3, nv: 4 }); } }); }); };
function tower(k, S, D) {
  const c = S[2]; k.turned('wall', [[2.3, -2.6], [2.2, .6], [1.85, 1], [1.65, 5.4], [2, 5.7], [2.35, 6], [2.35, 6.25], [0, 6.25]], { color: c, seg: 18 }); k.block('wood', [1, 2, .2], { at: [0, .1, 2], color: '#3b3027' }); k.block('timber', [1.3, .18, .36], { at: [0, 2.12, 2], color: '#6f5a42' });
  for (const a of [1.2, -1.2, 3.1]) k.block('glow', [.3, .9, .04], { at: [Math.sin(a) * 1.77, 3.3, Math.cos(a) * 1.77], rot: [0, a, 0], color: D.lamp });
  many(8, (i) => { const a = i / 8 * T, b = (i + 1) / 8 * T; k.strut('timber', [Math.sin(a) * 2.15, 6.2, Math.cos(a) * 2.15], [Math.sin(a) * 2.15, i % 2 ? 7.15 : 8.6, Math.cos(a) * 2.15], .07, { color: '#6f5a42' }); k.strut('timber', [Math.sin(a) * 2.15, 7.1, Math.cos(a) * 2.15], [Math.sin(b) * 2.15, 7.1, Math.cos(b) * 2.15], .05, { color: '#6f5a42' }); });
  k.turned('ceil', [[2.75, 8.4], [1.5, 9.3], [.2, 10.6], [0, 10.7]], { color: S[1], seg: 16 }); k.turned('glow', [[.12, 6.9], [.3, 7.1], [.3, 7.5], [.1, 7.7]], { color: D.lamp, seg: 10 }); k.turned('metal', [[.5, 6.25], [.16, 6.4], [.14, 6.9], [.34, 6.92]], { color: '#5b5046', seg: 10 });
  k.strut('bark', [0, 10.5, 0], [0, 13.6, 0], .05, { color: '#7a6244' }); k.sheet((u, v) => [.05 + u * 1.9, 13.4 - v * 1 - u * .18, Math.sin(u * 5) * .16 * u], 1.9, 1, { color: S[3], nu: 9, nv: 4 }); k.sheet((u, v) => [.05 + (1 - u) * 1.9, 13.4 - v * 1 - (1 - u) * .18, Math.sin((1 - u) * 5) * .16 * (1 - u)], 1.9, 1, { color: S[3], nu: 9, nv: 4 });
}
/** The place `key`; ground(x, z) gives the ground's height there above the middle, in its own frame. */
export function buildPlace(key, { low = false, ground = () => 0, materials = null, way = null } = {}) {
  const t = PLACES.find((p) => p.key === key), D = { ...DRESS[t.n - 1], ...LOOK[t.n - 1] }, S = STYLE[t.n - 1], own = !materials, M = materials ?? hallMaterials(D, low), k = new Stage(t.n * 97 + key.length * 13, low ? .5 : 1, null), solids = [], drums = [], g = ground, signs = [];
  const lamp = new THREE.Color(D.lamp).lerp(new THREE.Color('#ffc98a'), .45), low3 = (x, z, w, d) => Math.min(g(x, z), g(x + w / 2, z + d / 2), g(x - w / 2, z + d / 2), g(x + w / 2, z - d / 2), g(x - w / 2, z - d / 2)) * .5 + g(x, z) * .5;
  const home = (x, z, w, d, story) => { const ry = Math.atan2(-x, 4 - z), y = low3(x, z, w, d) + .1; house(k, S, x, z, ry, w, d, y, lamp, story); if (S[0] === 'round') drums.push([x, z, w * .58, y - 2, y + 7]); else solids.push([x, z, w / 2 + .1, d / 2 + .1, y - 2, y + S[4] * (story > 1 ? 1.7 : 1) + 1.5, ry]); };
  const thing = (x, z, ry, f, r, h = 2) => { const y = g(x, z); k.at(x, y, z, ry); f(k); k.at(); if (r) drums.push([x, z, r, y - 1, y + h]); };
  const prop = (x, z, ry, i) => thing(x, z, ry, (q) => D.run[i % D.run.length](q), 1.15, 2);
  if (t.kind === 'town') {
    home(-9.6, -6.4, 5.6, 4.6, 1); home(.2, -11, 7, 5, 2); home(9.8, -5.8, 5.4, 4.8, 1); home(-11.8, 3.6, 4.6, 4.2, 1);
    thing(8.2, 3.4, -1.9, (q) => canopy(q, S[3]), 1.6); thing(10.2, 7.4, -2.2, (q) => canopy(q, '#d9cba8', 2.4), 1.4); thing(0, -2.2, 0, (q) => hearth(q, lamp), .95, 1); for (const a of [-1, 1]) thing(a * 2.3, -2.6, -a * 1.3, bench, .7, .6);
    prop(4.6, -7.4, .3, 2); prop(-4.8, -8.2, .5, 3); thing(-3.4, 8.6, 0, (q) => post(q, D), .2, 3);
    const h = historyOf(t.n); if (h) { const x = -6.2, z = 6.2, ry = Math.atan2(6.2, 4), y = g(x, z); k.at(x, y, z, ry); k.block('trim', [4, .9, 1], { at: [0, -.5, 0], color: S[2] }); k.block('wall', [3.6, 2.5, .5], { at: [0, .4, 0], color: S[2] }); k.block('trim', [4, .3, .8], { at: [0, 2.9, 0], color: S[2] }); k.at(); const p = plate(3, 1.7, low, true); p.write(h.id === 'history-ending' ? [' '] : [h.name, h.stone]); p.position.set(x + Math.sin(ry) * .27, y + 1.68, z + Math.cos(ry) * .27); p.rotation.y = ry; signs.push(p); solids.push([x, z, 2, .5, y - 1, y + 3.2, ry]); }
  } else if (t.kind === 'village') {
    home(-7.6, -6.6, 5.4, 4.4, 1); home(3.2, -9.6, 5.8, 4.6, 1); thing(8.8, 1, 0, (q) => { const y0 = g(8.8, 1); void y0; plot(q, 4, t.n === 1 || t.n === 12 ? '#8a7a3e' : t.n === 2 ? '#7d9a86' : t.n === 6 || t.n === 13 ? '#8aa3b4' : '#6f8d45'); }, 0);
    thing(0, -2, 0, (q) => hearth(q, lamp), .95, 1); thing(2.4, -2.5, -1.3, bench, .7, .6); prop(-2.6, -8.8, .2, 2); prop(-10.6, .6, 1.2, 1); thing(-6, 4.6, 2.2, (q) => canopy(q, S[3], 2.3, 1.7), 1.2); thing(3.6, 8, 0, (q) => post(q, D), .2, 3);
  } else {
    const y = g(-5.2, -4.6); k.at(-5.2, y, -4.6, .5); tower(k, S, D); k.at(); drums.push([-5.2, -4.6, 2.1, y - 2, y + 6.25]); home(4.8, -6, 5, 4.2, 1); thing(0, -1.8, 0, (q) => hearth(q, lamp), .95, 1); thing(2.5, -1.6, -1.4, bench, .7, .6); prop(-.6, -7.4, 0, 2); thing(6.8, 3.6, 0, (q) => post(q, D), .2, 3);
  }
  // The name over the way in, in letters that can be read from the road, on both sides of the board.
  const sz = 12.4, sy = Math.max(g(-2.7, sz), g(2.7, sz), g(0, sz)); for (const s of [-1, 1]) { const y = g(s * 2.7, sz); k.at(s * 2.7, y, sz); k.block('timber', [.24, sy - y + 4.9, .24], { at: [0, -1, 0], color: '#5f4a35' }); k.block('trim', [.5, 1.3, .5], { at: [0, -1, 0], color: S[2] }); k.at(); drums.push([s * 2.7, sz, .34, y - 1, y + 4]); }
  k.at(0, sy, sz); k.block('timber', [6, .2, .28], { at: [0, 3.82, 0], color: '#5f4a35' }); k.block('wood', [4.9, 1.02, .1], { at: [0, 2.74, 0], color: '#77603f' }); for (const s of [-1, 1]) k.strut('metal', [s * 2.1, 3.7, 0], [s * 2.1, 3.9, 0], .03, { color: '#4a4844' }); k.at();
  for (const s of [1, -1]) { const q = plate(4.7, .86, low, true, true); q.write([t.name]); q.position.set(0, sy + 3.25, sz + s * .07); if (s < 0) q.rotation.y = Math.PI; signs.push(q); }
  if (way) { // stepping stones to the road, and a finger there that says what lies this way
    const [wx, wz] = way, l = Math.hypot(wx, wz - sz), ux = wx / l, uz = (wz - sz) / l, n = Math.floor((l - 3) / 1.5); for (let i = 0; i < n; i++) { const d = 1 + i * 1.5, w = Math.sin(i * .7) * .5, x = ux * d + uz * w, z = sz + uz * d - ux * w, r = .42 + k.rnd() * .2; k.at(x, g(x, z), z, k.rnd() * 3); k.turned('trim', [[0, .09], [r * .9, .08], [r, .03], [r, -.3]].reverse(), { color: i % 3 ? '#a39b8d' : '#8f887c', seg: 7, scale: [1, 1, .8] }); }
    const d = Math.max(3, l - 5), x = ux * d + uz * 1.7, z = sz + uz * d - ux * 1.7, y = g(x, z), ry = Math.atan2(ux, uz); k.at(x, y, z, ry); k.block('timber', [.18, 3.9, .18], { at: [0, -1, 0], color: '#5f4a35' }); k.cut('wood', [[-1.5, 0], [1.25, 0], [1.6, .32], [1.25, .64], [-1.5, .64]], .09, { at: [0, 2.05, .14], color: '#77603f' }); k.at(); drums.push([x, z, .3, y - 1, y + 2.6]);
    const q = plate(2.6, .54, low, true, true); q.write([t.name]); q.position.set(x + Math.sin(ry) * .2, y + 2.37, z + Math.cos(ry) * .2); q.rotation.y = ry; q.translateX(-.14); signs.push(q);
    const b = plate(2.6, .54, low, true, true); b.write([t.name]); b.position.set(x + Math.sin(ry) * .08, y + 2.37, z + Math.cos(ry) * .08); b.rotation.y = ry + Math.PI; b.translateX(.14); signs.push(b); // and from the other way along the road
  }
  const group = k.meshes(M, { name: t.name, shadows: !low }); for (const o of group.children) if (/:(wall|ceil)$/.test(o.name)) o.castShadow = true; group.add(...signs);
  return { key, group, solids, drums, dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isMesh && !signs.includes(o)) o.geometry.dispose(); }); for (const s of signs) s.drop(); if (own) M.dispose(); } };
}
