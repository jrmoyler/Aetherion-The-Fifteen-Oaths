// The small things beside the giants (landmarkScalePlan.js says where), shaped with the open world's joinery kit. All of one
// realm's are one mesh per stuff, so a whole realm of them costs half a dozen draws; its birds are one more. Fetched with the
// first landmark that is built.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { Kit, hashId } from './openworld/kit.js';
import { stuffOf } from './districtFinish.js';

const TAU = Math.PI * 2, { sin, cos, max, min, PI, abs } = Math;
const TIMBER = '#8a6a47', OLD = '#6f5a44', ROPE = '#a8935f', CANVAS = '#b9a98a', DARK = '#1d1813', LAMP = '#ffb25a';

// --- pieces, each at home round its own origin, feet on y = 0, looking along +z ---------------------------------------
const PIECES = {
  ladder(k, { h = 5 }) {
    const lean = h * .2, at = (y) => lean * (1 - y / h); for (const x of [-.22, .22]) k.pole([x, -.25, at(0) + .05], [x * .86, h + .45, -.06], .036, { color: TIMBER });
    for (let y = .3; y < h + .2; y += .31) { const w = .24 - .03 * y / h; k.strut('bark', [-w, y, at(y) + .02], [w, y + .012, at(y) + .02], .02, { color: '#a5875f', seg: 5 }); }
    for (const x of [-.22, .22]) k.lash([x * .88, h * .93, at(h * .93)], .05);
  },
  scaffold(k, { w = 6, h = 6.3 }) {
    const bays = max(1, Math.round(w / 2)), deep = 1.3, lifts = Math.round(h / 2.1);
    for (let i = 0; i <= bays; i++) for (const z of [0, deep]) { const x = (i / bays - .5) * w; k.pole([x, -.5, z], [x + (k.rnd() - .5) * .1, h + .5 + k.rnd() * .5, z], .05, { color: OLD }); for (let l = 1; l <= lifts; l++) k.lash([x, l * 2.1 - .1, z], .07); }
    for (let l = 1; l <= lifts; l++) {
      const y = l * 2.1 - .1; for (const z of [0, deep]) { k.pole([-w / 2 - .3, y, z + .05], [w / 2 + .3, y + .03, z + .05], .04, { color: TIMBER }); if (l < lifts + 1) k.pole([-w / 2 - .2, y + 1, deep + .05], [w / 2 + .2, y + .98, deep + .05], .028, { color: TIMBER }); }
      for (let i = 0; i <= bays; i++) k.pole([(i / bays - .5) * w, y + .02, -.25], [(i / bays - .5) * w, y + .03, deep + .25], .036, { color: TIMBER });
      for (let j = 0; j < 5; j++) { const short = k.rnd() * .7; k.plank({ len: w * .94 - short, w: .24, h: .04, color: j % 2 ? '#9c7a50' : '#84664a', at: [(k.rnd() - .5) * short, y + .05, .1 + j * .27], rot: [0, 0, (k.rnd() - .5) * .006] }); }
      const s = l % 2 ? 1 : -1; k.pole([-w / 2 * s, y - 2, deep + .08], [-w / 2 * s + min(3.4, w * .6) * s, y, deep + .08], .034, { color: OLD });
      const lx = s * (w / 2 - .7); for (const x of [-.2, .2]) k.pole([lx + x, y - 2.05, deep - .12], [lx + x, y + .8, deep - .34], .03, { color: TIMBER }); for (let r = .3; r < 2.3; r += .3) k.strut('bark', [lx - .2, y - 2.05 + r, deep - .14 - r * .07], [lx + .2, y - 2.05 + r, deep - .14 - r * .07], .018, { color: '#a5875f', seg: 5 });
    }
    // A dust sheet over the top lift, a bucket on its rope.
    k.sheet((u, v) => [(u - .5) * w * .62 + w * .12, h + .35 - v * 1.5, deep + .1 + sin(u * 9) * .05 * v + .05 * sin(v * 7 + u * 4)], w * .62, 1.5, { color: CANVAS, nu: 14, nv: 6 });
    k.cord([w / 2 + .1, h + .3, deep + .3], [w / 2 + .1, 1.15, deep + .3], 0, { r: .014 }); bucket(k, [w / 2 + .1, .78, deep + .3]);
  },
  hut(k) {
    const w = 2.9, d = 2.5, h = 2.05, tone = (i) => ['#7c6145', '#8c6e4d', '#6c5640'][i % 3];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.block('stone', [.55 + k.rnd() * .2, .5, .5], { knock: .12, color: '#8d8578', at: [sin(a) * w * .5, -.34, cos(a) * d * .5], rot: [0, a, 0] }); }
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) k.pole([x, -.5, z], [x, h + .1, z], .085, { color: OLD });
    for (let i = 0; i < 9; i++) {
      const y = .12 + i * .222, o = { w: .05, h: .23, color: tone(i) }; k.plank({ ...o, len: w, at: [0, y, -d / 2] }); for (const x of [-w / 2, w / 2]) k.plank({ ...o, len: d, at: [x, y, 0], rot: [0, PI / 2, 0] });
      // The front leaves room for a door and a window.
      const lit = i > 3 && i < 7; if (i > 7) k.plank({ ...o, len: w, at: [0, y, d / 2] }); else { k.plank({ ...o, len: .3, at: [-w / 2 + .15, y, d / 2] }); if (lit) { k.plank({ ...o, len: .5, at: [.05, y, d / 2] }); k.plank({ ...o, len: .42, at: [w / 2 - .21, y, d / 2] }); } else k.plank({ ...o, len: w / 2 + .18, at: [w / 4 - .09, y, d / 2] }); }
    }
    k.block('wood', [.82, 1.82, .04], { color: '#54402d', at: [-.73, .1, d / 2 - .1] }); for (const y of [.5, 1.4]) k.block('metal', [.6, .05, .03], { color: '#4a4540', at: [-.82, y, d / 2 - .07] });
    window_(k, [.66, 1.05, d / 2 - .02], .7, .62);
    for (const s of [-1, 1]) for (let j = 0; j < 6; j++) k.plank({ len: w + .7, w: .36, h: .035, color: tone(j + 1), at: [(k.rnd() - .5) * .12, h + .88 - j * .175, s * (.14 + j * .29)], rot: [s * .54, 0, 0] });
    for (const x of [-w / 2, w / 2]) k.add('wood', gable(d, .9), { color: '#6c5640', at: [x, h, 0], rot: [0, PI / 2, 0] });
    k.pole([-w / 2 - .4, h + .95, 0], [w / 2 + .4, h + .97, 0], .06, { color: OLD }); lantern(k, [-1.28, 1.72, d / 2 + .22]); k.pole([-1.28, 1.95, d / 2 - .05], [-1.28, 1.99, d / 2 + .3], .022);
    barrel(k, [w / 2 + .42, 0, d / 2 - .35]); k.pole([w / 2 + .3, 0, -.5], [w / 2 + .12, 1.5, -.5], .02, { color: '#a5875f' });
  },
  camp(k, { torn }) {
    for (const x of [-1.15, 1.15]) for (const s of [-1, 1]) k.pole([x + s * .08, -.2, s * .42 - .35], [x - s * .05, 1.62, -.35 - s * .07], .034, { color: OLD });
    k.pole([-1.4, 1.5, -.35], [1.4, 1.53, -.35], .036, { color: TIMBER }); const rip = torn ? .3 : 0;
    k.sheet((u, v) => [(u - .5) * (2.5 - v * .2), 1.55 - v * 1.45 + .05 * sin(u * PI * 3) * v, -.35 - v * 1.5 - .12 * sin(v * PI) * (1 - rip) + (rip && u > .6 ? sin(u * 30) * .09 * v : 0)], 2.5, 2.1, { color: CANVAS, nu: 14, nv: 9 });
    for (const x of [-1.05, 1.05]) k.cord([x, 1.5, -.3], [x * 1.25, 0, 1.25], .04, { color: ROPE });
    k.turned('cloth', [[0, 0], [.13, .01], [.16, .2], [.16, .62], [.13, .82], [0, .83]], { color: '#6f5344', rot: [0, 0, PI / 2], at: [.5, .16, -.95] }); k.sheet((u, v) => [(u - .5) * 1.7, .05 + .05 * sin(u * 8) * sin(v * 5), -1.1 + v * .7], 1.7, .7, { color: '#54464c' });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.block('stone', [.2, .17, .17], { knock: .05, color: '#7e776d', at: [cos(a) * .42, -.03, 1.35 + sin(a) * .42], rot: [0, -a, 0] }); } for (let i = 0; i < 4; i++) k.strut('bark', [cos(i * 1.7) * .3, .04, 1.35 + sin(i * 1.7) * .3], [-cos(i * 1.7) * .05, .22, 1.35 - sin(i * 1.7) * .05], .04, { color: '#2a221c' });
    if (!torn) k.strut('glow', [-.1, .05, 1.3], [.08, .1, 1.42], .05, { color: '#c6521c' });
    for (const s of [-1, 1]) k.pole([s * .62, -.1, 1.35], [s * .6, .92, 1.35], .024); k.pole([-.7, .88, 1.35], [.7, .9, 1.35], .02); bucket(k, [0, .42, 1.35], true); k.cord([0, .88, 1.35], [0, .66, 1.35], 0, { r: .009 });
    pack(k, [-.95, 0, -.3]); lantern(k, [1.12, 1.2, -.18]); k.cord([1.12, 1.5, -.3], [1.12, 1.4, -.18], 0, { r: .008 });
  },
  pilgrim(k, { sits }) {
    const hem = sits ? .34 : 0, H = sits ? 1.18 : 1.62, dye = ['#5c4a3a', '#4c5148', '#6a4438', '#565062'][Math.floor(k.rnd() * 4)];
    // A travelling cloak in folds, a hood, a pack; the face stays in the hood's shade.
    k.sheet((u, v) => { const a = u * TAU + PI, y = v, r = (sits ? .46 - .2 * y : .3 - .09 * y) * (1 - .55 * max(0, y - .86) / .14), f = 1 + .11 * (1 - y) * sin(a * 8 + 1) + .05 * sin(a * 3); return [sin(a) * r * f * (1 + .18 * max(0, y - .55) * (y < .9 ? 1 : .4)), .05 + y * (H - .28), cos(a) * r * f * (sits && y < .4 ? 1.35 : .82) + (sits ? .16 * (1 - y) : -.02)]; }, 1.5, 1.3, { color: dye, nu: 32, nv: 9 });
    k.sheet((u, v) => { const a = (u - .5) * 4.5 + PI, t = v * PI * .52, r = .145 * cos(t) + .015; return [sin(a) * r, H - .3 + .36 * sin(t) + .02, cos(a) * r * 1.15 + .035 * (1 - v)]; }, .6, .4, { color: dye, nu: 16, nv: 8 });
    k.turned('cloth', [[0, 0], [.07, .02], [.095, .1], [.085, .19], [.04, .25], [0, .26]], { color: '#3d2c23', at: [0, H - .27, .03] });
    for (const s of [-1, 1]) { k.strut('cloth', [s * .2, H - .38, 0], [s * .24, H - .68, .12], .062, { color: dye }); k.strut('cloth', [s * .24, H - .68, .12], [s * (s > 0 ? .27 : .12), H - .6, .33], .05, { color: dye, r2: .04 }); k.block('bark', [.1, .09, .26], { knock: .02, color: '#33281f', at: [s * .1, 0, sits ? .52 : .06] }); }
    k.pole([.28, 0, .4], [.27, H + .28, .28], .017, { color: '#a5875f' }); if (!sits) pack(k, [0, .82, -.34], .8); else { k.block('stone', [.8, .36, .5], { knock: .1, color: '#847c70', at: [0, 0, -.05] }); } void hem;
  },
  boat(k, { crew, ashore }) {
    const L = 4.4, beam = (t) => .78 * Math.pow(max(0, 1 - Math.pow(abs(t * 2 - 1), 2.6)), .8), sheer = (t) => .52 + .34 * Math.pow(abs(t * 2 - 1), 2.4), lift = ashore ? .22 : -.2;
    // Clinker strakes, outside and in, pulled together at stem and stern.
    for (const [inner, color] of [[0, '#6b5138'], [.035, '#93734d']]) k.sheet((u, v) => { const a = (v - .5) * 2, b = beam(u) - inner, e = abs(a), lap = (e * 5 % 1) * .022; return [a * b * (.55 + .45 * Math.sqrt(e)) + Math.sign(a) * lap * (beam(u) > .1 ? 1 : 0), lift + inner + sheer(u) * Math.pow(e, 1.9) + .1 * Math.pow(abs(u * 2 - 1), 3), (u - .5) * L]; }, L, 1.9, { key: 'wood', color, nu: 20, nv: 20 });
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12; k.strut('wood', [s * beam(a), lift + sheer(a), (a - .5) * L], [s * beam(b), lift + sheer(b), (b - .5) * L], .032, { color: '#5b442f', seg: 5 }); }
    for (const z of [-1.1, .15, 1.3]) k.plank({ len: 1.36 - abs(z) * .16, w: .26, h: .04, at: [0, lift + .36, z], color: '#84664a' });
    for (const s of [-1, 1]) { const out = ashore ? .25 : 1.05; k.strut('wood', [s * .3, lift + .52, .1], [s * (.72 + out), lift + .24, .7], .024, { color: '#a98456', seg: 6 }); k.add('wood', new THREE.SphereGeometry(1, 8, 6), { color: '#a98456', scale: [.03, .09, .34], at: [s * (.86 + out), lift + .2, .86], rot: [0, s * .6, 0] }); }
    k.cord([0, lift + .9, L / 2 - .05], [.5, lift + .1, L / 2 + 1.7], .2, { r: .016 }); k.pole([0, lift + .5, -L / 2 + .3], [0, lift + 1.7, -L / 2 + .25], .022); lantern(k, [0, lift + 1.52, -L / 2 + .4]); pack(k, [.2, lift + .1, -1.45], .8);
    if (crew) { const at = new Kit(k.rnd() * 1e6, k.detail); PIECES.pilgrim(at, { sits: true }); for (const [key, list] of at.parts) for (const g of list) { g.translate(0, lift + .1, .05); if (!k.parts.has(key)) k.parts.set(key, []); k.parts.get(key).push(g); } }
  },
  beacon(k, { h = 3, torn, dye }) {
    k.pole([0, -.6, 0], [torn ? .5 : .03, h, 0], .055, { color: OLD }); const x = torn ? .46 : .02; k.pole([x - .1, h - .25, 0], [x + .62, h - .2, 0], .03, { color: TIMBER }); k.lash([x, h - .24, 0], .07);
    k.cord([x + .52, h - .22, 0], [x + .52, h - .5, 0], 0, { r: .01 }); lantern(k, [x + .52, h - .78, 0], torn ? 0 : 1);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.block('stone', [.32, .28, .3], { knock: .08, color: '#857d72', at: [cos(a) * .24, -.06, sin(a) * .24], rot: [0, a, 0] }); }
    k.sheet((u, v) => [x - .06 - u * .42, h - .3 - v * 1.15 * (torn ? .6 + .4 * abs(sin(u * 14)) : 1 - .1 * abs(u - .5)), .05 * sin(v * 6 + u * 2)], .42, 1.15, { color: dye, nu: 8, nv: 8 });
  },
  sledge(k) {
    for (const s of [-.38, .38]) { k.plank({ len: 1.7, w: .06, h: .09, at: [s, .02, 0], rot: [0, PI / 2, 0], color: OLD }); k.strut('wood', [s, .07, .83], [s, .42, 1.12], .03, { color: OLD }); for (const z of [-.6, .1, .7]) k.pole([s, .08, z], [s, .3, z], .024); }
    for (let i = 0; i < 5; i++) k.plank({ len: .95, w: .22, h: .03, at: [0, .3, -.66 + i * .33], color: i % 2 ? '#9c7a50' : '#84664a' });
    pack(k, [-.15, .33, -.35], 1.1); k.turned('cloth', [[0, 0], [.2, .02], [.24, .2], [.2, .44], [.09, .52], [.07, .6]], { color: '#8b7a5c', at: [.18, .33, .2] }); barrel(k, [-.2, .33, .45], .62);
    for (const z of [-.5, .25]) k.cord([-.45, .32, z], [.45, .32, z + .1], -.85, { r: .013 }); k.cord([-.3, .4, 1.1], [0, .03, 2.1], .05, { r: .014 }); k.cord([.3, .4, 1.1], [0, .03, 2.1], .05, { r: .014 });
  },
  flags(k, { dye }) {
    const half = 2.1; for (const s of [-1, 1]) { k.pole([0, -.6, s * half], [.05 * s, 3.1, s * half], .055, { color: OLD }); k.lash([0, 2.8, s * half], .07); }
    const sag = (t) => 2.85 - .5 * sin(t * PI); k.cord([0, 2.85, -half], [0, 2.85, half], .5, { r: .012 });
    for (let i = 0; i < 9; i++) { const t = (i + .7) / 10, z = (t - .5) * 2 * half; k.sheet((u, v) => [.05 * sin(v * 5 + i) * v + .02, sag(t) * 1 + .25 * sin(t * PI) * .02 - v * .36, z + (u - .5) * .26], .26, .36, { color: [dye, '#b9a98a', '#8c4a34', '#4f6a72'][i % 4], nu: 4, nv: 5 }); }
  },
  well(k) {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const a = (i + (r % 2) / 2) / 12 * TAU; k.block('stone', [.44, .25, .26], { knock: .04, color: ['#8f877a', '#7e776c', '#9a9183'][(i + r) % 3], at: [sin(a) * .8, -.12 + r * .245, cos(a) * .8], rot: [0, a, 0] }); }
    k.add('wood', new THREE.CircleGeometry(.68, 20).rotateX(-PI / 2), { color: '#0c0f10', at: [0, .5, 0] });
    for (const s of [-1, 1]) k.pole([s * .92, -.3, 0], [s * .92, 2.15, 0], .065, { color: OLD }); k.strut('bark', [-1.05, 1.55, 0], [1.2, 1.57, 0], .07, { color: TIMBER }); k.cord([.1, 1.5, 0], [.1, .95, 0], 0, { r: .014 }); bucket(k, [.1, .6, 0]);
    k.strut('metal', [1.2, 1.57, 0], [1.24, 1.3, .22], .018, { color: '#4a4540' }); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.plank({ len: 2.3, w: .32, h: .03, color: j % 2 ? '#7c6145' : '#6c5640', at: [0, 2.42 - j * .16, s * (.13 + j * .25)], rot: [s * .56, 0, 0] });
  },
  washing(k, { dye }) {
    const half = 2; for (const s of [-1, 1]) k.pole([s * half, -.4, 0], [s * half * 1.03, 2, 0], .045, { color: OLD }); k.cord([-half, 1.92, 0], [half, 1.92, 0], .16, { r: .01 });
    ['#cfc3a8', dye, '#9fa79c', '#c9b48c'].forEach((color, i) => { const x = -1.4 + i * .92, w = .5 + (i % 2) * .22, l = .7 + (i % 3) * .18; k.sheet((u, v) => [x + (u - .5) * w, 1.9 - .08 * cos(x) - v * l, .03 * sin(u * 9 + i) * (.3 + v) + .1 * v * v], w, l, { color, nu: 8, nv: 6 }); });
  },
  spears(k, { dye }) {
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .5 + (k.rnd() - .5) * .3, z = (k.rnd() - .5) * .8, t = (k.rnd() - .5) * .8, l = 1.5 + k.rnd() * .7, tip = [x + sin(t) * l, cos(t) * l, z + .25 * (k.rnd() - .5)]; k.pole([x, -.25, z], tip, .02, { color: '#8a6a47' }); k.strut('metal', tip, [tip[0] + sin(t) * .3, tip[1] + cos(t) * .3, tip[2]], .035, { r2: .003, color: '#8d9096', seg: 4 }); }
    k.turned('wood', [[0, .07], [.14, .06], [.34, .03], [.42, -.01], [.4, -.02], [0, .04]], { color: dye, rot: [1.15, .3, 0], at: [.5, .3, .35] }); k.turned('metal', [[0, .1], [.07, .08], [.09, .04]], { color: '#8a8478', rot: [1.15, .3, 0], at: [.5, .3, .35] });
  },
  derrick(k) {
    for (const [x, z] of [[-1.2, .9], [1.2, .9], [0, -1.3]]) k.pole([x, -.5, z], [0, 5.6, 0], .085, { color: OLD }); k.lash([0, 5.45, 0], .16); k.strut('bark', [-.9, 1.1, .78], [.9, 1.1, .78], .1, { color: TIMBER });
    k.cord([0, 5.3, 0], [0, 2.6, .05], 0, { r: .022 }); k.cord([0, 5.35, .1], [.1, 1.2, .8], 0, { r: .018 }); k.block('stone', [1.25, .8, .85], { knock: .05, color: '#b9a079', at: [0, 1.55, .05] });
    for (const x of [-.45, .45]) k.cord([0, 2.62, .05], [x, 2.34, .05], 0, { r: .018 }); for (const s of [-1, 1]) k.pole([.8, 1.1, .78], [.8 + s * .03, 1.1 + s * .42, .78 + .2 * s], .024); for (let i = 0; i < 3; i++) k.log({ r: .11, len: 1.7, at: [-.9 + i * .9, .1, -2], rot: [PI / 2, 0, 0], knots: 0 });
  },
};
const gable = (d, h) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-d / 2, 0, 0, d / 2, 0, 0, 0, h, 0, d / 2, 0, -.01, -d / 2, 0, -.01, 0, h, -.01], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d, 0, d / 2, h, d, 0, 0, 0, d / 2, h], 2)); g.computeVertexNormals(); return g; };
function bucket(k, [x, y, z], iron) { k.turned(iron ? 'metal' : 'wood', [[0, .02], [.1, 0], [.14, .24], [.125, .24], [.1, .05], [0, .05]], { color: iron ? '#3c3935' : '#8a6a47', at: [x, y, z], seg: 12 }); k.cord([x - .13, y + .23, z], [x + .13, y + .23, z], -.26, { r: .009, color: '#4a4540' }); }
function barrel(k, [x, y, z], s = 1) { k.turned('wood', [[0, 0], [.22, 0], [.27, .2], [.285, .38], [.27, .56], [.22, .76], [.19, .76], [.19, .72], [0, .72]], { color: '#7c6145', at: [x, y, z], scale: s }); for (const t of [.14, .6]) k.turned('metal', [[.262, 0], [.272, .03], [.268, .06]], { color: '#55504a', at: [x, y + t * s, z], scale: s }); }
function pack(k, [x, y, z], s = 1) { k.turned('cloth', [[0, 0], [.17, .01], [.21, .14], [.2, .34], [.12, .45], [0, .47]], { color: '#6f5a3f', at: [x, y, z], scale: [s * 1.1, s, s * .8] }); k.strut('cloth', [x - .22 * s, y + .5 * s, z], [x + .22 * s, y + .5 * s, z], .075 * s, { color: '#7a6a72' }); for (const d of [-.1, .1]) k.cord([x + d * s, y + .02, z + .17 * s], [x + d * s, y + .55 * s, z + .04 * s], -.07, { r: .012, color: '#3c2f24' }); }
function lantern(k, [x, y, z], lit = 1) {
  const iron = '#3d3933'; k.turned('metal', [[0, 0], [.085, 0], [.085, .02], [.06, .035]], { color: iron, at: [x, y, z], seg: 8 }); k.turned('metal', [[.095, .2], [.06, .25], [.02, .29], [.018, .31], [0, .31]], { color: iron, at: [x, y, z], seg: 8 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.strut('metal', [x + cos(a) * .07, y + .02, z + sin(a) * .07], [x + cos(a) * .078, y + .21, z + sin(a) * .078], .007, { color: iron, seg: 4 }); }
  k.turned(lit ? 'glow' : 'metal', [[0, .035], [.045, .04], [.055, .1], [.035, .17], [0, .19]], { color: lit ? LAMP : '#25221f', at: [x, y, z], seg: 8 });
}
function window_(k, [x, y, z], w, h) {
  k.add('glow', new THREE.PlaneGeometry(w, h), { color: '#ffa24a', at: [x, y + h / 2, z], shade: (px, py) => .55 + .45 * (1 - min(1, Math.hypot(px / w, py / h) * 1.5)) });
  for (const t of [-.5, 0, .5]) k.strut('wood', [x + t * w, y - .03, z + .03], [x + t * w, y + h + .03, z + .03], t ? .035 : .016, { color: '#4c3b2b', seg: 4 }); for (const t of [0, .5, 1]) k.strut('wood', [x - w / 2 - .05, y + t * h, z + .03], [x + w / 2 + .05, y + t * h, z + .03], t === .5 ? .016 : .035, { color: '#4c3b2b', seg: 4 });
}

/** The winding tower of a dead mine: what the industrial realm has instead of a mountain. Feet on y = 0, 24 m to the sheaves. */
export function pitheadGeometry(low = false) {
  const k = new Kit(77, low ? .5 : 1), H = 23, leg = (x, z, y) => [x * (1 - .62 * y / H), y, z * (1 - .5 * y / H)];
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { k.strut('wood', leg(x, z, -1), leg(x, z, H), .27, { r2: .2, color: '#4f4438', seg: 8 }); k.block('stone', [1.5, 1.1, 1.5], { knock: .12, color: '#6f6b66', at: [x, -.45, z] }); for (let y = 2.5; y < H; y += 5) { const [a, , c] = leg(x, z, y); k.turned('metal', [[.3, 0], [.33, .05], [.33, .25], [.3, .3]], { color: '#55504b', at: [a, y, c] }); } }
  for (let y = 2.6, i = 0; y < H; y += 4.1, i++) for (const [a, b] of [[[-4, -4], [4, -4]], [[-4, 4], [4, 4]], [[-4, -4], [-4, 4]], [[4, -4], [4, 4]]]) { k.strut('wood', leg(...a, y), leg(...b, y), .15, { color: '#5d5042', seg: 6 }); if (y + 4.1 < H) { k.strut('wood', leg(...a, y), leg(...b, y + 4.1), .095, { color: '#64574a', seg: 6 }); k.strut('wood', leg(...b, y), leg(...a, y + 4.1), .095, { color: '#64574a', seg: 6 }); } }
  for (let j = 0; j < 8; j++) k.plank({ len: 4.6, w: .5, h: .08, color: j % 2 ? '#6c5a45' : '#5a4c3c', at: [0, H - .1, -2 + j * .56] }); for (const s of [-1, 1]) { k.pole([-2.2, H + 1, s * 2.2], [2.2, H + 1, s * 2.2], .04); for (const x of [-2.2, 0, 2.2]) k.pole([x, H - .1, s * 2.2], [x, H + 1.05, s * 2.2], .045); }
  // Two sheaves, their ropes down to the winding house, and the cage hanging in the shaft.
  for (const x of [-.8, .8]) { const at = [x, H + 2, 0]; k.add('metal', new THREE.TorusGeometry(1.7, .1, 8, low ? 24 : 40), { at, rot: [0, PI / 2, 0], color: '#54504c' }); k.add('metal', new THREE.TorusGeometry(1.52, .05, 6, low ? 20 : 32), { at, rot: [0, PI / 2, 0], color: '#6b655e' }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.strut('metal', [x, H + 2, 0], [x, H + 2 + cos(a) * 1.6, sin(a) * 1.6], .035, { color: '#4a4642', seg: 5 }); } k.strut('metal', [x - .45, H + 2, 0], [x + .45, H + 2, 0], .14, { color: '#3f3c39' }); for (const s of [-1, 1]) k.strut('wood', [x + s * .42, H, -1.1], [x + s * .4, H + 2.05, 0], .1, { color: '#5a4c3c' }); k.cord([x, H + 2, 1.65], [x * .6, 3.1, -14.2], .5, { r: .035, color: '#3b3733' }); k.cord([x, H + 2, -1.6], [x, x > 0 ? 6.4 : 1, -.6], 0, { r: .03, color: '#3b3733' }); }
  k.add('wood', new THREE.BoxGeometry(1.3, .12, 1.3), { at: [.8, 4.2, -.6], color: '#5a4c3c' }); k.add('metal', new THREE.BoxGeometry(1.4, .1, 1.4), { at: [.8, 6.4, -.6], color: '#55504b' }); for (const a of [-.62, .62]) for (const b of [-.62, .62]) k.strut('metal', [.8 + a, 4.2, -.6 + b], [.8 + a, 6.4, -.6 + b], .04, { color: '#4a4642' });
  // The winding house, brick footed and boarded, with its lamps still lit.
  const w = 7, d = 5, z0 = -16; k.block('stone', [w + .3, 1.5, d + .3], { knock: .05, color: '#6d5a50', at: [0, -.6, z0] });
  for (let i = 0; i < 10; i++) { const o = { w: .09, h: .31, color: ['#5d5042', '#6b5b49', '#524638'][i % 3] }, y = .9 + i * .3; for (const s of [-1, 1]) { k.plank({ ...o, len: w, at: [0, y, z0 + s * d / 2] }); k.plank({ ...o, len: d, at: [s * w / 2, y, z0], rot: [0, PI / 2, 0] }); } }
  for (const s of [-1, 1]) { k.add('wood', gable(d, 1.6), { color: '#524638', at: [s * w / 2, 3.9, z0], rot: [0, PI / 2, 0] }); for (let j = 0; j < 7; j++) k.plank({ len: w + .9, w: .55, h: .05, color: j % 2 ? '#4f4a45' : '#5b544c', at: [0, 5.5 - j * .27, z0 + s * (.22 + j * .43)], rot: [s * .56, 0, 0] }); }
  for (const x of [-2.1, 0, 2.1]) window_(k, [x, 2, z0 + d / 2 + .07], 1, 1.05); k.block('wood', [1, 2, .07], { color: '#3c3128', at: [-3, .9, z0 + d / 2 + .05] }); for (let i = 0; i < 3; i++) k.block('stone', [1.3, .3, .4], { color: '#6f6b66', at: [-3, .6 - i * .3, z0 + d / 2 + .3 + i * .35], knock: .03 });
  k.turned('stone', [[.62, 0], [.5, 6.5], [.58, 6.6], [.58, 6.9], [.42, 6.9], [.4, 6]], { color: '#6b4f44', at: [2.6, .6, z0 - 1.5] });
  return k.build();
}
/** Wings in two joints, primaries parted: the same bird the migrations use, small enough to be far away. */
function birdGeometry() {
  const P = [], C = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(k, k, k * .96); };
  for (const s of [-1, 1]) { const shoulder = [s * .07, 0, .14], hip = [s * .06, 0, -.22], wrist = [s * .5, .03, .16], elbow = [s * .44, .02, -.14], head = [0, .05, .36], tail = [0, .02, -.5], keel = [0, -.07, .02]; tri(shoulder, hip, head, .8); tri(hip, tail, keel, .5); tri(shoulder, keel, head, .6); tri(hip, tail, [s * .13, 0, -.56], .3); tri(shoulder, wrist, hip, .72); tri(hip, wrist, elbow, .6); for (let i = 0; i < 4; i++) tri([s * (.5 - i * .015), .03, .16 - i * .075], [s * (1.06 - i * .09), .02, .02 - i * .11], [s * (.485 - i * .015), .03, .085 - i * .075], i ? .5 : .24); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

/** Shared by all realms: the stuffs, lamps that come up at dusk, the birds' wings. */
export function createScale(ctx) {
  const low = ctx?.quality?.name === 'low', time = { value: 0 }, lamp = { value: 1 }, shadows = !low, mats = {}, alias = { bark: 'wood', metal: 'iron' };
  const stuff = (key) => mats[key] ??= key === 'glow' ? glowing() : stuffOf(alias[key] ?? key);
  function glowing() {
    const m = new THREE.MeshStandardMaterial({ name: 'lamplight', vertexColors: true, emissive: '#ffffff', roughness: .6 });
    m.onBeforeCompile = (s) => { s.uniforms.uLamp = lamp; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vColor.rgb * uLamp;'); }; m.customProgramCacheKey = () => 'lamplight'; return m;
  }
  let wings = null;
  const flying = () => { if (wings) return wings; wings = new THREE.MeshStandardMaterial({ name: 'distant birds', vertexColors: true, side: THREE.DoubleSide, roughness: .9 });
    // Each bird keeps its own ring, height and beat; matrix carries centre and reach, colour the bird's own numbers.
    wings.onBeforeCompile = (s) => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute vec4 aFlight;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float t = uTime * aFlight.y + aFlight.x * 6.2832, span = abs(position.x), beat = uTime * 7. + aFlight.x * 40., glide = smoothstep(-.2, .5, sin(uTime * .5 + aFlight.x * 19.));
        transformed.y += (sin(beat) * .5 * glide + .16) * max(0., span - .07) + sin(beat - .9) * .4 * glide * max(0., span - .45); transformed *= .62;
        float bank = -.34; transformed.xy = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * transformed.xy; float c = cos(t), d = sin(t); transformed = vec3(transformed.x * c + transformed.z * d, transformed.y, -transformed.x * d + transformed.z * c);
        transformed += vec3(-c, 0., d) * aFlight.z + vec3(0., aFlight.w + sin(t * 2.3) * .9, 0.); }`); }; wings.customProgramCacheKey = () => 'distant-birds'; return wings; };
  const shape = (site, dye) => { const k = new Kit(hashId(`${site.prop}${site.x.toFixed(1)}`), low ? .55 : 1); PIECES[site.prop](k, { ...site, dye }); return k.build(); };
  return {
    time,
    /** Shapes `sites` into `group`, a few at a time: returns the steps. `tops(x, z, reach)` finds the highest stone there. */
    steps(sites, id, group, own, tops = null) {
      const dye = `#${new THREE.Color(OATH_BY_ID[id]?.accent ?? '#8c4a34').lerp(new THREE.Color('#6d5c49'), .45).getHexString()}`, sets = new Map(), still = sites.filter((s) => s.prop !== 'birds'), flocks = sites.filter((s) => s.prop === 'birds'), steps = [];
      const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < still.length; i += 3) steps.push(() => { for (const site of still.slice(i, i + 3)) {
        let { x, y, z } = site; if (site.top) { const found = tops?.(x, z, site.top); if (!found) continue; ({ x, y, z } = found); y -= .1; }
        m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, site.ry), one); for (const { key, geometry } of shape(site, dye)) { const to = alias[key] ?? key; if (!sets.has(to)) sets.set(to, []); sets.get(to).push(geometry.applyMatrix4(m)); }
      } });
      steps.push(() => { for (const [key, list] of sets) { const geometry = mergeGeometries(list, false); for (const g of list) g.dispose(); if (!geometry) continue; geometry.computeBoundingSphere(); own.push(geometry); const mesh = new THREE.Mesh(geometry, stuff(key === 'iron' ? 'metal' : key)); mesh.name = `beside the giants (${key})`; mesh.castShadow = shadows && key !== 'glow'; mesh.receiveShadow = key !== 'glow'; group.add(mesh); ctx?.render?.warm?.(mesh); } sets.clear(); });
      if (flocks.length) steps.push(() => {
        const each = low ? .5 : 1, list = flocks.flatMap((f) => Array.from({ length: Math.ceil(f.n * each) }, (_, i) => ({ f, i }))), g = birdGeometry(), data = new Float32Array(list.length * 4), mesh = new THREE.InstancedMesh(g, flying(), list.length);
        list.forEach(({ f, i }, n) => { const r = (k) => { const v = sin(f.x * 12.9 + i * 78.2 + k * 37.7) * 43758.5; return v - Math.floor(v); }; mesh.setMatrixAt(n, m.makeTranslation(f.x, f.y, f.z)); const reach = f.reach * (.55 + .6 * r(1)); data.set([r(2), (5 + 2.5 * r(3)) / reach, reach, (r(4) - .35) * 9], n * 4); });
        g.setAttribute('aFlight', new THREE.InstancedBufferAttribute(data, 4)); mesh.name = 'birds round the giants'; mesh.userData.moves = true; mesh.frustumCulled = true; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 45; own.push(g, { dispose: () => mesh.dispose() }); group.add(mesh); ctx?.render?.warm?.(mesh);
      });
      return steps;
    },
    pithead(it) { const g = new THREE.Group(); for (const { key, geometry } of pitheadGeometry(low)) { const mesh = new THREE.Mesh(geometry, stuff(key)); mesh.castShadow = shadows && key !== 'glow'; mesh.receiveShadow = key !== 'glow'; g.add(mesh); } g.position.set(it.x, it.y, it.z); g.rotation.y = it.ry; return g; },
    /** `sun`: how high it stands, -1..1. */
    update(dt, sun, calm) { if (!calm) time.value += min(dt, .1); const dark = 1 - max(0, min(1, sun * 5 + .2)); lamp.value = .42 + 1.25 * dark; },
    dispose() { for (const m of Object.values(mats)) m.dispose(); wings?.dispose(); },
  };
}
