// The fifteen pieces of matter that answer an element (shared/meetings.js), what shows that one is answering, and the
// proving grounds (shared/rites.js). Joiner's work from kit.js in the timber and stone of the realm each stands in, with one
// part in the colour of its element: bright while it is ready or answering, dull while it rests.
import * as THREE from 'three';
import { OATHS } from '../../../../shared/oaths.js';
import { ELEMENTS } from '../../../../shared/ability-elements.js';
import { Kit, hashId } from './kit.js';
import { crate, jar, lampHead, leafy, look, soilHeap } from './property.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** An element's own colour, as a thing and not as a light. */
export const hue = (i) => new THREE.Color(OATHS[i].accent);
const ring = (k, key, r, t, o, arc = TAU) => { const g = new THREE.TorusGeometry(r, t, 6, k.detail > .7 ? 24 : 14, arc); k.add(key, g, o); g.dispose(); };
const flat = (k, key, r, o) => { const g = new THREE.CircleGeometry(r, k.detail > .7 ? 24 : 14); g.rotateX(-Math.PI / 2); k.add(key, g, o); g.dispose(); };
/** Cut stones set round in a kerb. */
function kerb(k, L, r, n, [w, h, d], y = 0) { for (let i = 0; i < n; i++) { const a = i / n * TAU; k.block('ashlar', [w, h, d], { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0], knock: .025, color: mix(L.stone, '#2c2a28', .1 * (i % 3)) }); } }
const footing = (k, L, r = .5) => kerb(k, L, r, 7, [r * .92, .16, .26]);

const MAKE = {
  hearth(k, L, c, lit) {
    kerb(k, L, .68, 9, [.46, .34, .3]);
    for (let i = 0; i < (k.detail > .7 ? 26 : 15); i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 26), g = new THREE.IcosahedronGeometry(.13, 0), hot = lit && i % 3 === 0; k.add(hot ? 'glow' : 'soil', g, { at: [Math.cos(a) * q * .52, .2 + .2 * (1 - q * q), Math.sin(a) * q * .52], rot: [i, a, 0], color: hot ? mix('#e8622a', c, .2) : mix('#1b1716', '#3a2a24', k.rnd()) }); g.dispose(); }
    for (const q of [-1, 1]) { k.strut('metal', [q * .78, 0, 0], [q * .66, 1.05, 0], .03, { color: L.iron }); }
    k.strut('metal', [-.72, 1.02, 0], [.72, 1.02, 0], .024, { color: L.iron }); ring(k, 'metal', .1, .014, { at: [0, .92, 0], color: L.iron });
    k.strut('metal', [.2, .3, .7], [.62, .95, .86], .016, { color: L.iron });
  },
  ice(k, L, c, lit) {
    for (const z of [-.34, .34]) k.plank({ len: 1.7, w: .12, h: .12, at: [0, 0, z], color: L.dark }); for (let i = -2; i < 3; i++) k.plank({ len: .9, w: .2, h: .05, at: [i * .34, .12, 0], rot: [0, Math.PI / 2, 0], color: i % 2 ? L.pale : L.wood });
    const pale = lit ? mix('#cfe6f2', c, .35) : '#8fa3ad';
    k.block('crystal', [1.16, .78, .72], { at: [0, .18, 0], knock: .09, color: pale }); k.block('crystal', [.62, .44, .5], { at: [-.14, .94, .02], rot: [0, .5, 0], knock: .08, color: mix(pale, '#ffffff', .3) });
    for (const x of [-.36, .36]) { k.cord([x, .17, -.42], [x, .98, 0], -.05, { r: .016 }); k.cord([x, .98, 0], [x, .17, .42], -.05, { r: .016 }); }
  },
  relay(k, L, c, lit) {
    footing(k, L, .42); k.log({ r: .12, r2: .09, len: 2.3, color: L.dark }); k.strut('wood', [-.62, 1.86, 0], [.62, 1.86, 0], .05, { color: L.wood });
    for (const x of [-.52, 0, .52]) { k.turned('glaze', [[.001, 0], [.06, 0], [.09, .05], [.05, .08], [.08, .13], [.045, .17], [.06, .21], [.001, .24]], { at: [x, x ? 1.91 : 2.28, 0], color: '#e9e2d0' }); k.shard(lit ? 'crystal' : 'glaze', .05, .26, { at: [x, x ? 2.13 : 2.5, 0], color: lit ? c : '#6d6b70' }); }
    for (let i = 0; i < 7; i++) ring(k, 'metal', .15, .016, { at: [0, .75 + i * .075, 0], rot: [Math.PI / 2, 0, 0], color: '#b0703e' });
    k.cord([-.52, 1.98, .03], [0, 1.28, .14], .12, { r: .012, color: '#3a3330' }); k.cord([.52, 1.98, .03], [0, .8, .14], .12, { r: .012, color: '#3a3330' });
  },
  cistern(k, L, c, lit) {
    kerb(k, L, .86, 12, [.47, .36, .24]); kerb(k, L, .84, 12, [.46, .3, .24], .35); flat(k, 'glaze', .78, { at: [0, .54, 0], color: lit ? mix('#2f6d86', c, .35) : '#3c4a4c' });
    for (const q of [-1, 1]) k.strut('wood', [q * .92, .3, 0], [q * .82, 1.9, 0], .06, { color: L.dark }); k.strut('wood', [-.95, 1.84, 0], [.95, 1.84, 0], .06, { color: L.wood });
    k.cord([0, 1.84, 0], [0, 1.1, 0], 0, { r: .016 }); k.turned('wood', [[.001, 0], [.13, 0], [.17, .27], [.15, .27], [.12, .05]], { at: [0, .84, 0], color: L.pale }); ring(k, 'metal', .155, .012, { at: [0, 1, 0], rot: [Math.PI / 2, 0, 0], color: L.iron });
  },
  keystone(k, L, c, lit) {
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) k.block('ashlar', [.44 - i * .02, .46, .5 - i * .02], { at: [q * .68, i * .45, 0], rot: [0, q * i * .05, 0], knock: .03, color: mix(L.stone, '#2c2a28', .08 * i) });
    for (let i = 0; i < 5; i++) { if (i === 2) continue; const a = (i - 2) * .42; k.block('ashlar', [.36, .44, .46], { at: [Math.sin(a) * .86, 1 + Math.cos(a) * .62, 0], rot: [0, 0, -a], knock: .02, color: L.stone }); }
    k.block('ashlar', [.34, .54, .5], { at: [0, 1.58, 0], knock: .015, color: mix(L.stone, c, .25) }); for (const q of [-1, 1]) k.shard(lit ? 'crystal' : 'glaze', .1, .36, { at: [0, 1.68, q * .24], rot: [q * .25, 0, 0], color: lit ? c : '#75706a' });
  },
  harp(k, L, c, lit) {
    footing(k, L, .5); const A = (t) => [-.62 + 1.3 * Math.sin(t * 1.5), .15 + 2 * Math.pow(t, .8), 0];
    for (let i = 0; i < 7; i++) k.strut('wood', A(i / 7), A((i + 1) / 7), .06 - i * .003, { color: L.dark }); k.strut('wood', [-.62, .12, 0], [.7, .2, 0], .09, { color: L.wood }); k.strut('wood', [.7, .16, 0], A(1), .045, { color: L.wood });
    for (let i = 1; i < 10; i++) { const t = i / 10, top = A(t), x = -.55 + t * 1.2; k.strut('metal', [x, .2, 0], [Math.max(x - .05, top[0]), top[1], 0], .008, { color: i % 3 ? '#c8b98a' : lit ? c : '#77736a', seg: 4 }); }
    k.sheet((u, v) => [.68 + v * .55, 2 - u * .22 - v * .12 + .05 * Math.sin(v * 7), .06 * Math.sin(v * 6)], .22, .55, { color: lit ? c : L.cream });
  },
  graft(k, L, c, lit) {
    for (const z of [-.62, .62]) for (let i = 0; i < 2; i++) k.plank({ len: 1.7, w: .2, h: .06, at: [0, .11 + i * .2, z], rot: [Math.PI / 2, 0, 0], color: i ? L.pale : L.wood }); for (const x of [-.84, .84]) for (let i = 0; i < 2; i++) k.plank({ len: 1.24, w: .2, h: .06, at: [x, .11 + i * .2, 0], rot: [Math.PI / 2, Math.PI / 2, 0], color: i ? L.wood : L.pale });
    for (const x of [-.84, .84]) for (const z of [-.62, .62]) k.strut('wood', [x, 0, z], [x, .5, z], .05, { color: L.dark });
    soilHeap(k, [0, .3, 0], .8, .14); k.log({ r: .06, r2: .04, len: 1.15, at: [0, .32, 0], rot: [.06, 0, .08], color: L.dark }); k.lash([-.05, .92, .03], .062);
    for (const [q, s] of [[-.55, .9], [.5, 1]]) leafy(k, L, [q, .38, .2 * q], s, q > 0 ? 1 : 2, lit); for (let i = 0; i < 3; i++) leafy(k, L, [-.1 + i * .05, 1.05 + i * .13, .04], .8 + .15 * i, 3 + i, lit);
    if (!lit) k.sheet((u, v) => [-.8 + u * 1.6, .52 + .1 * Math.sin(u * 3), -.55 + v * 1.1], 1.6, 1.1, { color: L.cream });
  },
  still(k, L, c, lit) {
    footing(k, L, .46); k.turned('metal', [[.001, .12], [.3, .14], [.38, .36], [.34, .62], [.16, .78], [.1, .98], [.14, 1.12], [.06, 1.24], [.001, 1.26]], { color: '#b0703e' });
    k.strut('metal', [.02, 1.18, 0], [.58, .98, 0], .04, { color: '#b0703e' }); for (let i = 0; i < 6; i++) ring(k, 'metal', .13, .018, { at: [.64, .94 - i * .08, 0], rot: [Math.PI / 2, 0, 0], color: '#9a6238' });
    k.turned('glaze', [[.001, 0], [.13, 0], [.17, .14], [.12, .27], [.06, .33], [.08, .36]], { at: [.64, .1, 0], color: lit ? c : '#5c6158' }); k.block('ashlar', [.44, .1, .44], { at: [.64, 0, 0], knock: .02, color: L.stone });
    for (const [x, t] of [[-.56, .8], [-.44, .2]]) jar(k, L, [x, 0, x + .2], .6, { tone: t, lid: true });
  },
  lamp(k, L, c, lit) {
    footing(k, L, .46); k.block('ashlar', [.5, .5, .5], { at: [0, .05, 0], knock: .02, color: L.stone }); k.turned('ashlar', [[.24, .5], [.13, .62], [.1, 1.2], [.13, 1.34], [.22, 1.42], [.22, 1.5], [.001, 1.5]], { color: mix(L.stone, '#e8dcc0', .3) });
    lampHead(k, L, [0, 1.5, 0], 1.7, lit); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; k.strut('metal', [Math.cos(a) * .2, 1.5, Math.sin(a) * .2], [Math.cos(a) * .36, 2.02, Math.sin(a) * .36], .018, { color: '#b99a52', seg: 5 }); }
  },
  weight(k, L, c, lit) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .3; k.strut('wood', [Math.cos(a) * 1, 0, Math.sin(a) * 1], [Math.cos(a) * -.05, 2.5, Math.sin(a) * -.05], .065, { color: i ? L.wood : L.dark }); } k.lash([0, 2.34, 0], .14);
    for (let i = 0; i < 7; i++) ring(k, 'metal', .045, .014, { at: [0, 2.24 - i * .075, 0], rot: [0, i % 2 ? Math.PI / 2 : 0, 0], color: L.iron });
    k.turned('metal', [[.001, 0], [.12, .02], [.34, .2], [.4, .45], [.3, .7], [.13, .82], [.07, .92], [.001, .94]], { at: [0, .78, 0], color: mix(L.iron, '#1d2130', .3) }); ring(k, lit ? 'crystal' : 'metal', .405, .035, { at: [0, 1.22, 0], rot: [Math.PI / 2, 0, 0], color: lit ? c : L.iron });
  },
  veil(k, L, c, lit) {
    for (const q of [-1, 1]) { k.strut('wood', [q * .78, 0, 0], [q * .74, 2.2, 0], .06, { color: L.dark }); k.strut('wood', [q * .78, .02, -.42], [q * .78, .02, .42], .055, { color: L.dark }); k.strut('wood', [q * .77, .6, 0], [q * .78, .05, .4], .035, { color: L.wood }); }
    k.strut('wood', [-.88, 2.18, 0], [.88, 2.18, 0], .055, { color: L.wood }); const dark = lit ? mix(c, '#0e0b16', .62) : '#4b474c';
    for (const z of [-.05, .06]) k.sheet((u, v) => [-.7 + u * 1.4, 2.13 - v * 1.95, z + .07 * Math.sin(u * 17 + z * 40) * (.3 + v) + .04 * Math.sin(v * 5)], 1.4, 1.95, { color: dark, nu: 20, nv: 10 }); for (const x of [-.5, 0, .5]) ring(k, 'metal', .07, .013, { at: [x, 2.18, 0], rot: [0, Math.PI / 2, 0], color: '#b9b4c8' });
  },
  bowl(k, L, c, lit) {
    footing(k, L, .48); k.turned('ashlar', [[.34, 0], [.36, .14], [.2, .26], [.16, .66], [.26, .8], [.001, .82]], { color: L.stone });
    k.turned('glaze', [[.001, .8], [.16, .81], [.42, .98], [.54, 1.16], [.5, 1.17], [.38, 1.02], [.001, .92]], { color: mix('#5a2220', c, .25) }); flat(k, 'glaze', .47, { at: [0, 1.1, 0], color: lit ? mix('#8c1c1c', c, .3) : '#3d2a28' }); ring(k, 'metal', .53, .022, { at: [0, 1.17, 0], rot: [Math.PI / 2, 0, 0], color: '#b99a52' });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.strut('cloth', [Math.cos(a) * .5, 1.15, Math.sin(a) * .5], [Math.cos(a) * .56, .55, Math.sin(a) * .56], .02, { color: lit ? c : L.cream, seg: 4 }); }
  },
  screen(k, L, c, lit) {
    const P = [[-1.02, .3], [-.36, -.12], [.36, .12], [1.02, -.3]]; for (let i = 0; i < 3; i++) {
      const [x0, z0] = P[i], [x1, z1] = P[i + 1]; for (const y of [.14, 1.86]) k.strut('wood', [x0, y, z0], [x1, y, z1], .035, { color: L.dark });
      k.sheet((u, v) => [x0 + (x1 - x0) * u, 1.84 - v * 1.68, z0 + (z1 - z0) * u], .7, 1.68, { color: lit ? mix(L.cream, c, .15) : '#8d877c' });
      for (const q of [-1, 1]) for (let n = 0; n < 3; n++) { const m = .3 + n * .2, x = x0 + (x1 - x0) * m, z = z0 + (z1 - z0) * m, h = .5 + .28 * ((n + i) % 3); k.block('glaze', [.13, h, .012], { at: [x, .22, z + q * .022], rot: [0, -Math.atan2(z1 - z0, x1 - x0), 0], color: lit ? mix(c, L.goods[(i + n) % 4], .45) : '#6d675f' }); }
    } for (const [x, z] of P) k.strut('wood', [x, 0, z], [x, 2, z], .045, { color: L.wood });
  },
  clock(k, L, c, lit) {
    k.block('ashlar', [.86, .18, .6], { knock: .02, color: L.stone }); for (const x of [-.32, .32]) for (const z of [-.18, .18]) k.block('wood', [.09, 1.35, .09], { at: [x, .18, z], color: L.dark }); k.block('wood', [.72, .08, .44], { at: [0, .18, 0], color: L.wood }); k.block('wood', [.86, .74, .5], { at: [0, 1.5, 0], color: L.wood }); k.block('wood', [.98, .1, .6], { at: [0, 2.22, 0], color: L.dark });
    k.add('glaze', new THREE.CylinderGeometry(.3, .3, .04, 24), { at: [0, 1.87, .26], rot: [Math.PI / 2, 0, 0], color: '#eee4cc' }); ring(k, 'metal', .31, .028, { at: [0, 1.87, .28], color: '#b99a52' }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.block('metal', [.018, .05, .012], { at: [Math.sin(a) * .25, 1.845 + Math.cos(a) * .25, .285], rot: [0, 0, 0], color: '#3a3026' }); }
    k.strut('metal', [0, 1.87, .3], [.1, 2.02, .3], .014, { color: '#2a2420', seg: 4 }); k.strut('metal', [0, 1.87, .305], [-.02, 2.1, .305], .01, { color: '#2a2420', seg: 4 });
    k.strut('metal', [0, 1.5, 0], [.1, .72, 0], .014, { color: '#b99a52', seg: 5 }); k.add(lit ? 'crystal' : 'metal', new THREE.CylinderGeometry(.14, .14, .05, 18), { at: [.11, .66, 0], rot: [Math.PI / 2, 0, 0], color: lit ? c : L.iron });
  },
  press(k, L, c, lit) {
    k.block('ashlar', [1.4, .2, .8], { knock: .02, color: L.stone }); for (const q of [-1, 1]) k.block('metal', [.16, 1.75, .24], { at: [q * .56, .2, 0], color: L.iron }); k.block('metal', [1.36, .22, .32], { at: [0, 1.86, 0], color: mix(L.iron, '#8a7a60', .25) }); k.block('metal', [.86, .16, .5], { at: [0, .2, 0], color: L.iron });
    k.strut('metal', [0, 1, 0], [0, 2.4, 0], .075, { color: '#a79b86' }); for (let i = 0; i < 9; i++) ring(k, 'metal', .08, .014, { at: [0, 1.12 + i * .08, 0], rot: [Math.PI / 2 + .1, 0, 0], color: '#8d8272' }); k.block('metal', [.72, .14, .42], { at: [0, .9, 0], color: L.iron });
    ring(k, 'metal', .42, .03, { at: [0, 2.4, 0], rot: [Math.PI / 2, 0, 0], color: '#b99a52' }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.strut('metal', [0, 2.4, 0], [Math.cos(a) * .42, 2.4, Math.sin(a) * .42], .02, { color: '#b99a52', seg: 5 }); }
    for (const q of [-1, 1]) k.block(lit ? 'crystal' : 'glaze', [.1, .3, .02], { at: [q * .56, 1.15, .135], color: lit ? c : '#55534f' });
  },
};
/** A piece of answering matter. lit: awake or ready; otherwise it is resting. */
export function matterModel(sub, oath, lit, detail = 1) {
  const i = Object.keys(MAKE).indexOf(sub), k = new Kit(hashId(`${sub}:${oath}`), detail); if (i < 0) return [];
  MAKE[sub](k, look(oath), hue(i), lit); return k.build();
}
export const MATTER_SHAPES = Object.keys(MAKE);

/** One of the pegs that stand up round a piece while it answers: where they stand is how far it reaches. */
export function pegModel(i, detail = 1) { const k = new Kit(91 + i, detail), c = hue(i); k.shard('crystal', .07, .42, { color: c }); k.shard('crystal', .045, .24, { at: [.09, 0, .03], rot: [0, 0, -.25], color: mix(c, '#ffffff', .25) }); return k.build(); }
/** One upright of a raised screen, in the stuff of the element that raised it: near enough together to stop an arrow, far enough apart to see past. */
export function slatModel(i, detail = 1) { const k = new Kit(131 + i, detail), c = hue(i); k.shard('crystal', .17, 2.1, { color: c }); k.shard('crystal', .11, 1.45, { at: [.22, 0, .04], rot: [0, .6, -.06], color: mix(c, '#1c2430', .25) }); k.shard('crystal', .1, 1.1, { at: [-.2, 0, -.02], rot: [0, 1.1, .07], color: mix(c, '#ffffff', .2) }); return k.build(); }

// ---------- proving grounds
/** The bell every yard has, beside the realm's own matter. */
export function bellModel(oath, detail = 1) {
  const L = look(oath), k = new Kit(hashId(`bell:${oath}`), detail); for (const q of [-1, 1]) k.strut('wood', [q * .46, 0, 0], [q * .4, 1.95, 0], .06, { color: L.dark }); k.strut('wood', [-.58, 1.9, 0], [.58, 1.9, 0], .065, { color: L.wood });
  k.turned('metal', [[.24, 0], [.25, .04], [.17, .16], [.14, .34], [.07, .42], [.001, .43]], { at: [0, 1.4, 0], color: '#b08c4a' }); k.strut('cloth', [0, 1.42, 0], [.04, .95, .05], .014, { color: L.cream, seg: 4 }); k.strut('wood', [-.5, .1, -.3], [-.44, .9, 0], .04, { color: L.wood }); k.strut('wood', [.5, .1, -.3], [.44, .9, 0], .04, { color: L.wood });
  return k.build();
}
/** A place that is fed: a stone trough with a post of rings. `have` rings are filled, and a band of brass marks how many it wants. */
export function gaugeModel(oath, have, want, detail = 1) {
  const L = look(oath), k = new Kit(hashId(`gauge:${oath}`), detail), c = hue(Number(oath.slice(5)) - 1); kerb(k, L, .55, 8, [.44, .42, .2]); flat(k, 'glaze', .5, { at: [0, have ? .34 : .14, 0], color: have ? mix(c, '#20303a', .35) : '#2e2b28' });
  k.strut('wood', [0, .1, -.72], [0, 2.35, -.72], .06, { color: L.dark }); for (let i = 0; i < Math.max(have, want); i++) k.turned(i < have ? 'crystal' : 'wood', [[.001, 0], [.13, 0], [.15, .05], [.15, .12], [.13, .17], [.001, .17]], { at: [0, .5 + i * .2, -.72], color: i < have ? c : L.pale });
  if (want) { ring(k, 'metal', .2, .03, { at: [0, .48 + want * .2, -.72], rot: [Math.PI / 2, 0, 0], color: '#d2a94e' }); k.strut('metal', [0, .48 + want * .2, -.72], [.42, .48 + want * .2, -.72], .02, { color: '#d2a94e', seg: 5 }); }
  return k.build();
}
/** A work post: a bench with its tools out, or put away and a pennant run up. */
export function benchModel(oath, done, detail = 1) {
  const L = look(oath), k = new Kit(hashId(`bench:${oath}`), detail), c = hue(Number(oath.slice(5)) - 1); for (const x of [-.55, .55]) for (const z of [-.24, .24]) k.strut('wood', [x, 0, z], [x * .92, .74, z * .9], .045, { color: L.dark }); for (const z of [-.2, 0, .2]) k.plank({ len: 1.4, w: .2, h: .05, at: [0, .74, z], color: z ? L.wood : L.pale });
  k.strut('wood', [.66, 0, -.3], [.66, 2.2, -.3], .045, { color: L.dark });
  if (done) k.sheet((u, v) => [.66 - v * .62, 2.14 - u * .34 - v * .05 + .03 * Math.sin(v * 9), -.3 + .05 * Math.sin(v * 7)], .34, .62, { color: c }); else { k.strut('wood', [-.4, .82, .05], [.05, .84, .12], .028, { color: L.pale }); k.block('metal', [.16, .1, .1], { at: [-.44, .79, .05], color: L.iron }); jar(k, L, [.3, .79, -.05], .5, { tone: .4 }); k.cord([-.1, .8, -.2], [.15, .8, -.12], 0, { r: .02 }); }
  return k.build();
}
/** A cradle for a load: empty with its arms open, or with the thing set in it. */
export function cradleModel(oath, full, detail = 1) {
  const L = look(oath), k = new Kit(hashId(`cradle:${oath}`), detail); k.block('ashlar', [1.1, .3, .9], { knock: .03, color: L.stone }); k.block('ashlar', [.86, .2, .7], { at: [0, .29, 0], knock: .02, color: mix(L.stone, '#2c2a28', .1) });
  for (const x of [-.36, .36]) for (const z of [-.28, .28]) k.strut('metal', [x, .48, z], [x * 1.3, .92, z * 1.25], .03, { color: L.iron }); if (full) crate(k, L, [0, .5, 0], [.62, .46, .46], .1);
  else k.strut('cloth', [-.4, .5, 0], [.4, .5, 0], .03, { color: L.cream, seg: 5 }); return k.build();
}
/** What the keeper of a yard leans on: dark stone bound in iron about a heart of its element. */
export function anchorModel(oath, cracked, detail = 1) {
  const L = look(oath), k = new Kit(hashId(`anchor:${oath}`), detail), c = hue(Number(oath.slice(5)) - 1); footing(k, L, .6); k.shard('crystal', .36, 2.3, { rot: [cracked ? .16 : 0, 0, cracked ? -.1 : 0], color: c }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; k.shard('ore', .15, 1.3 - i * .15, { at: [Math.cos(a) * .42, 0, Math.sin(a) * .42], rot: [Math.sin(a) * -.18, 0, Math.cos(a) * .18], color: mix(c, '#14161c', .72) }); }
  if (!cracked) for (const y of [.7, 1.25]) ring(k, 'metal', .38 - y * .05, .04, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], color: L.iron }); return k.build();
}
if (ELEMENTS.length !== MATTER_SHAPES.length) throw new Error('matter.js: one shape for each element');
