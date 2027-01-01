// What stands in the open world, shaped from kit.js: six kinds of resource node in three states, the parts of a camp, and
// the foundry tied to its element. Pure geometry; placing, lighting and pooling live in ../openworld.js.
import * as THREE from 'three';
import { OATHS, OATH_BY_ID } from '../../../../shared/oaths.js';
import { bladeClump, boulderGeo, broadleafPlant, fernPlant, lin } from '../biome-flora.generated.js';
import { realmRock } from '../realmFlora.js';
import { Kit } from './kit.js';

const TAU = Math.PI * 2, LAID = -Math.PI / 2;
// [bark, cut face, foliage dark, foliage light, grass foot, grass head, seed head, bloom, ore] per realm, after the names in shared/crafting.js.
const LOOK = {
  'oath-01': ['#4a3d36', '#a06a44', [.12, .1, .05], [.4, .3, .12], [.2, .14, .08], [.66, .4, .2], [.7, .32, .14], '#ff8a3c', '#a86a4c'],
  'oath-02': ['#7d776f', '#d9c7a4', [.1, .18, .16], [.42, .56, .5], [.36, .4, .38], [.76, .8, .76], [.86, .88, .84], '#bfe6ff', '#8fa6b8'],
  'oath-03': ['#6d5a49', '#cfa878', [.1, .19, .12], [.36, .5, .28], [.28, .3, .2], [.66, .66, .48], [.7, .64, .4], '#8f9bff', '#c9793f'],
  'oath-04': ['#a89a86', '#d8c8a8', [.08, .22, .14], [.36, .56, .3], [.2, .3, .16], [.68, .7, .42], [.78, .72, .48], '#ffe07a', '#b99a4a'],
  'oath-05': ['#8a5f42', '#d6a36c', [.18, .2, .1], [.5, .5, .26], [.34, .28, .14], [.72, .62, .34], [.78, .6, .32], '#f08a8a', '#b5653a'],
  'oath-06': ['#9d9259', '#d9cd92', [.12, .22, .1], [.44, .56, .24], [.24, .3, .14], [.68, .68, .4], [.74, .64, .42], '#d7f2e6', '#b88d4e'],
  'oath-07': ['#6f5a42', '#cda673', [.05, .16, .04], [.26, .5, .14], [.12, .2, .06], [.46, .56, .22], [.6, .52, .28], '#c8a4f0', '#8a7364'],
  'oath-08': ['#57513f', '#b7a072', [.08, .16, .06], [.34, .44, .14], [.14, .2, .06], [.5, .52, .2], [.36, .26, .16], '#d9f26a', '#a8904a'],
  'oath-09': ['#84684c', '#dcb885', [.08, .2, .05], [.34, .56, .16], [.18, .26, .08], [.66, .66, .32], [.84, .72, .4], '#fff3b8', '#cbbfa6'],
  'oath-10': ['#75665a', '#cfae84', [.12, .16, .12], [.4, .44, .34], [.26, .2, .22], [.6, .48, .58], [.68, .46, .7], '#e4dcff', '#6f6b86'],
  'oath-11': ['#3f3a40', '#7f6a66', [.08, .1, .08], [.3, .32, .26], [.2, .18, .18], [.5, .46, .44], [.56, .5, .5], '#b79ae0', '#575266'],
  'oath-12': ['#7c4234', '#d08a62', [.16, .12, .06], [.5, .34, .18], [.28, .14, .1], [.68, .4, .3], [.74, .34, .28], '#ff6f78', '#a2413c'],
  'oath-13': ['#7a5448', '#d8a884', [.14, .18, .08], [.54, .46, .2], [.2, .26, .12], [.66, .66, .4], [.86, .76, .62], '#f2b6ff', '#b9c2cf'],
  'oath-14': ['#8a7352', '#d8b67e', [.16, .2, .1], [.5, .52, .26], [.32, .28, .14], [.74, .64, .34], [.8, .58, .28], '#ffd98a', '#c79b4a'],
  'oath-15': ['#6a5c50', '#b08a62', [.1, .16, .1], [.34, .44, .24], [.24, .26, .16], [.56, .56, .36], [.6, .54, .36], '#ffe9a0', '#8d9297'],
};
const COLD = new Set(['glacial', 'highland']), ARID = new Set(['canyon', 'badlands', 'volcanic', 'plateau', 'crimson', 'industrial']);
export const rockKey = (biome) => (COLD.has(biome) ? 'rockSnow' : ARID.has(biome) ? 'rock' : 'rockMoss');
/** Instance tints: stone takes the colour of the realm's own bedrock. */
export function realmTint(oath) { const c = realmRock(OATH_BY_ID[oath]?.biome); return { rock: c, rockMoss: c, rockSnow: c, ashlar: c.clone().lerp(new THREE.Color('#8d867c'), .35) }; }

const shapes = new Map();
const boulder = (seed, detail) => { const k = `${seed}:${detail}`; if (!shapes.has(k)) shapes.set(k, boulderGeo(seed, detail > .7 ? 4 : 2)); return shapes.get(k); };
const chips = (k, n, spread, color) => { for (let i = 0; i < n; i++) { const a = k.rnd() * TAU, d = Math.sqrt(k.rnd()) * spread; k.block('wood', [.09 + k.rnd() * .1, .018, .05], { at: [Math.cos(a) * d, .008, Math.sin(a) * d], rot: [0, k.rnd() * TAU, (k.rnd() - .5) * .3], color }); } };
const rubble = (k, key, n, spread, size) => { for (let i = 0; i < n; i++) { const a = k.rnd() * TAU, d = Math.sqrt(k.rnd()) * spread, s = size * (.5 + k.rnd()); k.add(key, boulder(20 + i % 4, .3), { at: [Math.cos(a) * d, s * .25, Math.sin(a) * d], rot: [k.rnd() * 3, k.rnd() * TAU, 0], scale: s }); } };

function timber(k, L, stage) {
  const [bark, cut, dark, light] = L, wood = { color: new THREE.Color(bark).multiplyScalar(1.7), cut };
  if (stage === 'spent') { k.log({ r: .25, len: .34, ...wood, rot: [0, .3, 0], at: [-.5, -.04, -.2], open: 'foot', knots: 0 }); chips(k, 14, .9, cut); k.log({ r: .07, len: .5, ...wood, rot: [0, .9, LAID], at: [.1, .06, .35], knots: 0 }); return; }
  // The windfall itself, its torn crown still green, and the lengths already bucked and stacked.
  const long = stage === 'full' ? 2.9 : 1.5;
  k.log({ r: .26, r2: long > 2 ? .17 : .22, len: long, ...wood, rot: [0, .12, LAID], at: [-1.45, .21, -.35], knots: 4, warp: .03 });
  k.log({ r: .28, len: .3, ...wood, at: [-1.72, -.03, .28], open: 'foot', knots: 0 });
  const rounds = stage === 'full' ? [[-.5, .13, .5], [-.5, .13, .8], [-.5, .37, .65]] : [[-.4, .13, .6]];
  for (const [x, y, z] of rounds) k.log({ r: .13, len: 1.15, ...wood, rot: [0, .05 + k.rnd() * .1, LAID], at: [x, y, z], knots: 1 });
  k.billet({ at: [.95, .02, .35], rot: [.1, 1.2, 1.4], color: bark, cut }).billet({ at: [1.05, .02, .75], rot: [0, .4, 1.5], color: bark, cut });
  chips(k, stage === 'full' ? 6 : 12, 1, cut);
  if (stage !== 'full') return;
  for (const [x, a, l] of [[.5, .5, .8], [.95, -.7, .95], [1.25, .3, .75], [.75, -.1, .6]]) {
    const at = [x, .3, -.38 - .1 * x], tip = [x + l * .55, .3 + l * .75, -.38 + Math.sin(a) * l]; k.pole(at, tip, .035, { color: bark });
    k.add('leaf', fernPlant(7 + Math.round(x * 9), { fronds: 5, len: .55, leaflets: 7, dark, light }), { at: tip, rot: [a, 0, -.5] });
  }
}

function fibre(k, L, stage) {
  const [, , , , foot, head, ear] = L, at = (n, r) => { const a = n * 2.4 + 1; return [Math.cos(a) * r, -.03, Math.sin(a) * r]; };
  const clump = (seed, h, blades, eared = true) => bladeClump({ seed, blades: Math.round(blades * (k.detail > .7 ? 1 : .6)), seg: k.detail > .7 ? 4 : 3, h, w: .016, spread: .2, bend: .42, colA: lin(...foot), colB: lin(...head), ...(eared ? { ear: .2, earW: .014, earCol: lin(...ear) } : {}) });
  const cutAt = stage === 'full' ? 0 : stage === 'worked' ? 4 : 7;
  for (let i = 0; i < 7; i++) {
    const p = at(i, i ? .3 + .14 * (i % 3) : 0);
    if (i < cutAt) k.add('leaf', clump(31 + i, [.09, .2], 22, false), { at: p });
    else k.add('leaf', clump(41 + i, [1.05, 1.65], 26), { at: p, rot: [0, i, 0] });
  }
  // A sheaf already bound, so the stand reads as something people use.
  if (stage === 'worked') { k.add('leaf', clump(61, [.8, 1], 40), { at: [.55, .1, .5], rot: [0, .5, 1.42], scale: [.45, 1, .45] }); k.lash([.2, .12, .5], .1, { rot: [0, .5, 1.42] }); }
}

function herb(k, L, stage) {
  const [, , dark, light, , , , bloom] = L, plants = [[0, 0, 1.05], [.42, .22, .8], [-.36, .32, .85], [.1, -.46, .75], [-.42, -.24, .7]];
  plants.forEach(([x, z, s], i) => {
    const picked = stage === 'spent' || (stage === 'worked' && i > 1);
    k.add('leaf', broadleafPlant(11 + i, { leaves: picked ? 4 : 9, len: picked ? .26 : .5, dark, light }), { at: [x, -.02, z], scale: s });
    if (!picked) k.add('leaf', fernPlant(3 + i, { fronds: k.detail > .7 ? 5 : 4, len: .42, leaflets: k.detail > .7 ? 6 : 4, dark, light }), { at: [x, 0, z], scale: s });
    const stems = picked ? 2 : 6;
    for (let j = 0; j < stems; j++) {
      const a = k.rnd() * TAU, lean = .08 + k.rnd() * .14, h = (picked ? .1 : .42 + k.rnd() * .24) * s, tip = [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean];
      k.strut('leaf', [x, 0, z], tip, .008, { color: new THREE.Color(...light), seg: 4 });
      if (picked) continue;
      for (let q = 0; q < 6; q++) { const b = q / 6 * TAU, g = new THREE.CircleGeometry(.032 * s, 5); g.scale(1.5, .8, 1); g.translate(.042 * s, 0, 0); g.rotateX(LAID); k.add('leaf', g, { at: tip, rot: [.25, b, .3], color: bloom }); g.dispose(); }
      k.add('leaf', new THREE.IcosahedronGeometry(.018 * s, 0), { at: [tip[0], tip[1] + .012, tip[2]], color: '#e8c25a' });
    }
  });
}

function stone(k, L, stage, biome) {
  const key = rockKey(biome);
  if (stage !== 'spent') {
    k.add(key, boulder(3, k.detail), { at: [0, .28, 0], scale: stage === 'full' ? [.86, .82, .76] : [.6, .6, .55], rot: [0, .6, 0] });
    if (stage === 'full') k.add(key, boulder(8, k.detail), { at: [.78, .12, .38], scale: .46, rot: [0, 2, .2] }).add(key, boulder(5, k.detail), { at: [-.66, .1, .52], scale: .4, rot: [0, 1, 0] });
  }
  // Squared blocks: what a hammer and a wedge leave behind.
  const cut = stage === 'full' ? [[.35, 0, .86, .3], [.72, 0, .92, 1.1]] : stage === 'worked' ? [[.55, 0, .6, .3], [.9, 0, .15, 1.2], [.3, 0, .9, 2]] : [[.4, 0, .4, .7]];
  for (const [x, y, z, r] of cut) k.block(key, [.34, .2, .24], { at: [x, y - .03, z], rot: [.05, r, .04], knock: .05 });
  rubble(k, key, stage === 'full' ? 5 : 12, stage === 'spent' ? .85 : 1.05, .11);
}

function ore(k, L, stage, biome) {
  const key = rockKey(biome), metal = L[8];
  const host = stage === 'full' ? [[0, .34, 0, .92], [-.72, .12, .3, .46]] : stage === 'worked' ? [[0, .22, 0, .72]] : [];
  host.forEach(([x, y, z, s], i) => k.add(key, boulder(13 + i, k.detail), { at: [x, y, z], scale: [s, s * 1.12, s * .9], rot: [0, i * 1.7, 0] }));
  // Metal shows where the rock has opened: a seam of broken faces climbing the front.
  const n = stage === 'full' ? 26 : stage === 'worked' ? 11 : 4;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + Math.sin(t * 7) * .4, reach = stage === 'full' ? .93 - .42 * t * t : .7 - .3 * t, y = stage === 'spent' ? .04 : .08 + t * (stage === 'full' ? .84 : .52), s = .085 + k.rnd() * .085;
    k.add('ore', new THREE.DodecahedronGeometry(s, 0), { at: [Math.cos(a) * reach * (stage === 'spent' ? .9 : 1), y, Math.sin(a) * reach * .92], rot: [k.rnd() * 3, k.rnd() * 3, 0], scale: [1.3, .8, 1], color: metal, shade: () => 1.15 + k.rnd() * .5 });
  }
  rubble(k, key, stage === 'full' ? 5 : 13, stage === 'spent' ? .8 : 1, .11);
  if (stage === 'spent') k.add(key, boulder(14, .3), { at: [-.35, .02, -.2], scale: .3 });
}

// ---------- the realm's own stock: each of the fifteen veins keeps the look of its name
const gear = (k, r, teeth, at, rot, color) => {
  k.add('metal', new THREE.TorusGeometry(r, r * .17, 6, 24), { at, rot, color }); const e = new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ');
  for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU, p = new THREE.Vector3(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, 0).applyEuler(e); k.add('metal', new THREE.BoxGeometry(r * .22, r * .22, r * .24), { at: [at[0] + p.x, at[1] + p.y, at[2] + p.z], rot: [rot[0], rot[1], rot[2]], color }); }
  for (let i = 0; i < 3; i++) k.add('metal', new THREE.BoxGeometry(r * 1.9, r * .12, r * .1), { at, rot: [rot[0], rot[1], rot[2] + i * Math.PI / 3], color });
};
const crystals = (key, color, tall, o = {}) => (k, L, stage, biome) => {
  const rk = rockKey(biome), n = stage === 'full' ? o.n ?? 11 : stage === 'worked' ? 5 : 0;
  k.add(rk, boulder(17, k.detail), { at: [0, .02, 0], scale: [.74, stage === 'spent' ? .2 : .34, .62] });
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = .1 + .05 * i, lean = d * .7, h = tall * (1 - i * .055) * (.75 + k.rnd() * .4); k.shard(key, (o.r ?? .075) * (.7 + k.rnd() * .6), h, { at: [Math.cos(a) * d, .1, Math.sin(a) * d], rot: [Math.sin(a) * lean, k.rnd() * TAU, -Math.cos(a) * lean], color }); }
  for (let i = 0; i < (stage === 'spent' ? 7 : 4); i++) { const a = k.rnd() * TAU, d = .55 + k.rnd() * .35; k.shard(key, .03, .13, { at: [Math.cos(a) * d, .03, Math.sin(a) * d], rot: [1.4, a, 0], color }); }
  rubble(k, rk, 5, .9, .09);
};
const VEIN = {
  'oath-01': (k, L, s, b) => { crystals('ore', '#6b5a52', .3, { n: 9, r: .13 })(k, L, s, b); const n = s === 'full' ? 16 : s === 'worked' ? 7 : 2; for (let i = 0; i < n; i++) { const a = i * 2.4, d = .2 + .035 * i; k.add('glow', new THREE.DodecahedronGeometry(.035 + k.rnd() * .035, 0), { at: [Math.cos(a) * d, .2 - .006 * i, Math.sin(a) * d], color: '#ff6a1e' }); } },
  'oath-02': crystals('crystal', '#e6f1f4', .34, { n: 15, r: .1 }),
  'oath-03': crystals('ore', '#d08a4c', .62, { n: 9, r: .06 }),
  'oath-04': (k, L, s) => { const n = s === 'full' ? 16 : s === 'worked' ? 8 : 3; for (let i = 0; i < n; i++) { const a = i * 2.4, d = .1 + .05 * i, w = .13 + k.rnd() * .06, len = .9 + k.rnd() * .5; k.sheet((u, v) => { const q = v * len; return [Math.cos(a) * (d + q * .55) + Math.sin(a) * (u - .5) * w, .05 + Math.sin(v * 5 + i) * .06 + (s === 'full' ? .34 : s === 'worked' ? .16 : .03) * Math.exp(-d * 2) * (1 - v), Math.sin(a) * (d + q * .55) - Math.cos(a) * (u - .5) * w]; }, w, len, { key: 'leaf', nu: 2, nv: 9, color: i % 3 ? '#3f4a22' : '#6d4a24', shade: () => .8 + (i % 4) * .12 }); } rubble(k, 'rockMoss', 4, .8, .1); },
  'oath-05': crystals('crystal', '#f0a56a', .95, { n: 8, r: .085 }),
  'oath-06': (k, L, s) => { fibre(k, [...L.slice(0, 4), [.24, .3, .16], [.82, .82, .58], [.9, .84, .66]], s); if (s !== 'spent') for (let i = 0; i < 9; i++) { const a = i * .7, d = .2 + .05 * i; k.strut('leaf', [Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * d * 1.2, 2.1 + k.rnd() * .5, Math.sin(a) * d * 1.2], .022, { color: '#c9c684' }); } },
  'oath-07': (k, L, s) => { const n = s === 'full' ? 7 : s === 'worked' ? 3 : 0; k.add('soil', new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI / 2), { scale: [.95, .12, .8], color: '#3a2a1c' }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, p = i ? [Math.cos(a) * .56, .07, Math.sin(a) * .46] : [0, .11, 0]; k.add('leaf', broadleafPlant(71 + i, { leaves: 5, len: i < n ? .55 : .2, dark: L[2], light: L[3] }), { at: p }); if (i < n) { k.strut('leaf', p, [p[0], .5, p[2]], .014, { color: '#6d8a3c' }); k.add('leaf', new THREE.SphereGeometry(.09, 10, 8), { at: [p[0], .54, p[2]], scale: [1, 1.35, 1], color: '#c99a4a' }); } } },
  'oath-08': (k, L, s) => { const n = s === 'full' ? 9 : s === 'worked' ? 4 : 0; k.add('rockMoss', boulder(17, k.detail), { scale: [.7, .22, .6] }); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .12 + .07 * i, h = i < n ? .24 + k.rnd() * .34 : .06, x = Math.cos(a) * d, z = Math.sin(a) * d; k.turned('leaf', [[.035, 0], [.026, h]], { at: [x, .06, z], color: '#d8d5a8', seg: 8 }); if (i < n) { const r = .1 + k.rnd() * .1; k.turned('leaf', [[r * .2, -.03], [r, -.02], [r * .92, .035], [r * .5, .085], [.001, .1]], { at: [x, h + .05, z], color: '#a8c23a', seg: 12 }); for (let q = 0; q < 4; q++) k.add('glow', new THREE.IcosahedronGeometry(.014, 0), { at: [x + Math.cos(q * 1.7) * r * .6, h + .105, z + Math.sin(q * 1.7) * r * .6], color: '#e6ff8a' }); } } },
  'oath-09': crystals('crystal', '#ffdc8a', .5, { n: 12, r: .09 }),
  'oath-10': (k, L, s, b) => { const n = s === 'full' ? 12 : s === 'worked' ? 5 : 1; k.add('soil', new THREE.TorusGeometry(.7, .16, 6, 22), { rot: [Math.PI / 2, 0, 0], scale: [1, 1, s === 'spent' ? .4 : .7], color: '#4a4038' }); for (let i = 0; i < n; i++) { const a = i * 2.4, d = .06 * i; const lift = s === 'full' && i < 4 ? .2 : s === 'spent' ? 0 : .08; k.add('ore', new THREE.DodecahedronGeometry(.17 - i * .008, i ? 0 : 1), { at: [Math.cos(a) * d, lift, Math.sin(a) * d], rot: [i, i * 2, 0], color: '#6a6680' }); if (i % 3 === 0) k.add('glow', new THREE.IcosahedronGeometry(.03, 0), { at: [Math.cos(a) * d, lift + .15, Math.sin(a) * d], color: '#cbb8ff' }); } rubble(k, rockKey(b), 6, 1, .08); },
  'oath-11': (k, L, s) => { timber(k, ['#ddd6c8', '#e8d6b4', L[2], L[3]], s); },
  // A bank of clay in its layers, cut back in steps: rust, ochre and umber under a stone lip.
  'oath-12': (k, L, s) => { const n = s === 'full' ? 4 : s === 'worked' ? 2 : 1, tone = ['#a8523c', '#e08a48', '#c25a40', '#f0ac68'];
    for (let i = 0; i < n; i++) k.add('soil', boulder(31 + i * 5, k.detail), { at: [-.12 + i * .06, .07 + i * .13, -.05 - i * .1], scale: [.92 - i * .13, .15, .66 - i * .1], rot: [0, i * .8, 0], color: tone[i], shade: () => .82 + k.rnd() * .3 });
    if (s === 'full') k.add('rock', boulder(17, k.detail), { at: [.02, .6, -.36], scale: [.5, .16, .36] });
    for (let i = 0; i < (s === 'spent' ? 5 : 9); i++) { const a = .3 + i * .33, d = .82 + k.rnd() * .3, r = .05 + k.rnd() * .06; k.add('soil', new THREE.DodecahedronGeometry(r, 0), { at: [Math.cos(a) * d, r * .5, Math.sin(a) * d * .8], rot: [k.rnd() * 3, k.rnd() * 3, 0], scale: [1.3, .8, 1], color: tone[i % 4] }); } },
  'oath-13': crystals('crystal', '#d7ecf2', .24, { n: 18, r: .11 }),
  'oath-14': (k, L, s) => { const n = s === 'full' ? 6 : s === 'worked' ? 3 : 1; k.add('soil', new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI / 2), { scale: [.85, .1, .75], color: '#5a4630' }); const spots = [[0, .3, 0, .34, 14, [.5, .3, .2]], [.5, .16, .26, .2, 10, [1.2, 0, 0]], [-.46, .2, .2, .23, 11, [.8, 1, .4]], [.14, .1, -.52, .16, 9, [1.4, .4, 0]], [-.3, .08, -.4, .13, 8, [1.5, 0, 0]], [.62, .08, -.3, .12, 8, [1.5, 1, 0]]]; for (const [x, y, z, r, t, rot] of spots.slice(spots.length - n)) gear(k, r, t, [x, y, z], rot, '#c49a4e'); },
  'oath-15': (k, L, s) => { const n = s === 'full' ? 8 : s === 'worked' ? 4 : 1; for (let i = 0; i < n; i++) { const a = i * 2.4, d = .09 * i, r = .24 - i * .014, at = [Math.cos(a) * d, .07 + (i < 3 && s !== 'spent' ? (s === 'full' ? .12 : .08) * (2 - i) : 0), Math.sin(a) * d], rot = [Math.PI / 2 + (k.rnd() - .5) * (s === 'spent' ? .2 : .6), a, 0]; k.add('metal', new THREE.TorusGeometry(r, r * .2, 8, 22), { at, rot, color: '#9aa0a6' }); k.add('metal', new THREE.TorusGeometry(r * .55, r * .12, 6, 18), { at, rot, color: '#6d7278' }); for (let q = 0; q < 7; q++) { const e = new THREE.Euler(rot[0], rot[1], 0, 'YXZ'), p = new THREE.Vector3(Math.cos(q * .9) * r * .77, Math.sin(q * .9) * r * .77, 0).applyEuler(e); k.add('metal', new THREE.IcosahedronGeometry(r * .13, 1), { at: [at[0] + p.x, at[1] + p.y, at[2] + p.z], color: '#c8ced4' }); } } rubble(k, 'rock', 4, .8, .08); },
};

const NODE = { timber, fibre, herb, stone, ore, vein: (k, L, stage, biome, oath) => VEIN[oath](k, L, stage, biome) };
export const NODE_STAGES = ['full', 'worked', 'spent'];
/** Geometry of a resource node: [{key, geometry}], about 1 m in radius, foot at y = 0. */
export function nodeModel(kind, oath, stage, detail = 1) {
  const o = OATH_BY_ID[oath] ?? OATHS[6], k = new Kit(97 + o.index * 13 + kind.length, detail), s = NODE_STAGES.includes(stage) ? stage : 'full';
  (NODE[kind] ?? NODE.stone)(k, LOOK[o.id], s, o.biome, o.id); return k.build();
}

// ---------------------------------------------------------------------------------------------- camp
/** Where each part stands round the bedroll: [x, z, turn] in the camp's own frame, open toward +z where the sleeper wakes. */
export const CAMP_LAYOUT = { bed: [-1.5, -1.5, .25], line: [0, -2.9, 0], pack: [1.35, -2.2, -.5], fire: [0, 0, 0], shelter: [-1.2, -2.3, 0], rack: [2.9, -.4, -1.15], bench: [-3.6, .7, 1.2], banner: [2.5, -3, .35], lanterns: [0, 2.9, 0], garden: [-3.5, -3.3, .5], trophy: [3.4, 2, -.9] };
/** Which camp parts stand for a list of built ones. */
export const campShapes = (parts) => ['bed', 'pack', parts.includes('shelter') ? 'shelter' : 'line', ...['fire', 'rack', 'bench', 'banner', 'lanterns', 'garden', 'trophy'].filter((k) => parts.includes(k))];
const WOOD = ['#8a6b49', '#cda873'];
const CAMP = {
  bed(k) {
    k.sheet((u, v) => [(u - .5) * .92 + Math.sin(v * 9) * .012, .045 + .035 * Math.sin(u * Math.PI) + .012 * Math.sin(v * 14 + u * 4), (v - .5) * 1.95], .92, 1.95, { color: '#9a8462' });
    k.sheet((u, v) => [(u - .5) * .98, .1 + .05 * Math.sin(u * Math.PI) + .015 * Math.sin(v * 9 + u * 7), -.32 + v * 1.25], .98, 1.25, { color: '#6d3b33', nu: 12, nv: 12 });
    k.sheet((u, v) => [(u - .5) * 1, .118 + .05 * Math.sin(u * Math.PI), -.36 + v * .2], 1, .2, { color: '#d8c9a4', nv: 4 });
    const roll = new THREE.CapsuleGeometry(.1, .46, 5, 12); k.add('cloth', roll, { at: [0, .15, -.78], rot: [0, 0, Math.PI / 2], color: '#c5b287' }); roll.dispose();
  },
  line(k, accent) { // the first night: one breadth of canvas on a cord between two poles
    k.pole([-1.5, -.45, 0], [-1.45, 1.55, 0], .04).pole([1.5, -.45, 0], [1.44, 1.5, .02], .04).cord([-1.45, 1.5, 0], [1.44, 1.45, .02], .05);
    k.cord([-1.45, 1.5, 0], [-2.2, .02, -.3], .02).cord([1.44, 1.45, 0], [2.2, .02, -.25], .02);
    for (const x of [-2.2, 2.2]) k.pole([x, -.05, -.28], [x * 1.02, .16, -.2], .02);
    k.sheet((u, v) => [(u - .5) * 2.5, 1.46 - .05 * Math.sin(u * Math.PI) - v * 1.38 + .02 * Math.sin(u * 13), -.02 - v * .95 - .1 * Math.sin(v * Math.PI) + .02 * Math.sin(u * 9 + v * 5)], 2.5, 1.7, { color: '#c4b48c', nu: 14 });
    k.sheet((u, v) => [(u - .5) * 2.52, 1.475 - .05 * Math.sin(u * Math.PI) - v * .2, .012 + v * .05], 2.5, .2, { color: accent, nv: 3 });
  },
  pack(k) {
    const body = new THREE.CapsuleGeometry(.2, .24, 6, 14); k.add('cloth', body, { at: [0, .28, 0], scale: [1.1, 1, .8], color: '#75603f' }); body.dispose();
    k.sheet((u, v) => [(u - .5) * .44, .52 - .3 * v * v + .03 * Math.sin(u * Math.PI), .04 + v * .17], .44, .4, { color: '#5b4830' });
    k.strut('cloth', [-.24, .58, 0], [.24, .58, 0], .07, { color: '#a8443a', r2: .07 }).cord([-.13, .5, .17], [-.13, .12, .17], .01, { r: .014 }).cord([.13, .5, .17], [.13, .12, .17], .01, { r: .014 });
    // Water gourd and a coil of cord.
    k.turned('leaf', [[.001, 0], [.1, .03], [.115, .11], [.06, .2], [.03, .26], [.035, .29]], { at: [.42, 0, .1], color: '#a8783e' }); for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(.13 - i * .008, .014, 5, 18); k.add('cloth', g, { at: [-.4, .02 + i * .024, .15], rot: [Math.PI / 2, 0, 0], color: '#a8935f' }); g.dispose(); }
  },
  fire(k, accent, rk) {
    const n = 11; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = .135 + k.rnd() * .045; k.add(rk, boulder(20 + i % 4, k.detail), { at: [Math.cos(a) * .52, s * .45, Math.sin(a) * .52], rot: [k.rnd(), a * 3, 0], scale: [s * 1.2, s, s * 1.1] }); }
    k.add('soil', new THREE.SphereGeometry(1, 16, 5, 0, TAU, 0, Math.PI / 2), { scale: [.45, .06, .45], color: '#1c1816' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; k.strut('bark', [Math.cos(a) * .34, .05, Math.sin(a) * .34], [Math.cos(a + 2.7) * .04, .36, Math.sin(a + 2.7) * .04], .045, { color: '#39291f' }); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .03 * i; k.add('glow', new THREE.DodecahedronGeometry(.035, 0), { at: [Math.cos(a) * d, .07, Math.sin(a) * d], color: i % 2 ? '#ff5a14' : '#ffa03c' }); }
    // A pot on an iron tripod.
    const top = [0, 1.18, 0]; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; k.strut('metal', [Math.cos(a) * .72, 0, Math.sin(a) * .72], top, .014, { color: '#5d5850', r2: .012 }); }
    k.cord(top, [0, .82, 0], 0, { r: .008, color: '#4a4640' }); k.turned('metal', [[.001, 0], [.12, .01], [.17, .08], [.165, .17], [.14, .21], [.15, .225], [.135, .222], [.12, .18], [.001, .17]], { at: [0, .57, 0], color: '#4b4742' });
    // Split wood kept dry within reach.
    for (let i = 0; i < 7; i++) k.billet({ r: .085, len: .5, at: [1.12 + (i % 4) * .11 - (i > 3 ? -.05 : 0), .06 + (i > 3 ? .1 : 0), -.55], rot: [Math.PI / 2, 0, .4 * i], color: WOOD[0], cut: WOOD[1] });
  },
  shelter(k, accent) { // a lean-to of poles under stitched canvas, thatched at the foot, open toward the fire
    const w = 1.75, back = -1.1, front = .75, h = 1.95;
    for (const s of [-1, 1]) { k.pole([s * w, -.5, front], [s * w, h + .12, front], .055).pole([s * w * 1.01, -.45, back - .12], [s * w, h + .05, front + .05], .045).lash([s * w, h, front], .08); k.pole([s * w, .35, front], [s * w, .3, back + .55], .03); }
    k.pole([-w - .25, h, front], [w + .25, h, front], .05); for (const t of [.33, .66]) k.pole([-w - .1, h * (1 - t), front + (back - front) * t], [w + .1, h * (1 - t), front + (back - front) * t], .032); for (const x of [-.85, 0, .85]) k.pole([x, 0, back], [x, h, front], .032);
    k.sheet((u, v) => { const t = v, sag = .06 * Math.sin(t * Math.PI * 3) * Math.sin(u * Math.PI * 4); return [(u - .5) * (2 * w + .3), h + .07 - (h - .02) * t - .07 * Math.sin(t * Math.PI) + sag * .3, front + .12 + (back - front - .2) * t]; }, 2 * w + .3, 2.75, { color: '#b9a77f', nu: 22, nv: 14 });
    k.sheet((u, v) => [(u - .5) * (2 * w + .32), h + .085 - v * .26, front + .13 + v * .05 + .02 * Math.sin(u * 22)], 2 * w + .3, .26, { color: accent, nu: 24, nv: 3 });
    // Thatch where the rain runs off.
    for (let r = 0; r < 2; r++) for (let i = 0; i < 15; i++) k.add('leaf', bladeClump({ seed: 90 + i % 5, blades: k.detail > .7 ? 14 : 9, seg: 2, h: [.45, .62], w: .02, spread: .1, bend: .1, colA: lin(.42, .33, .16), colB: lin(.68, .56, .3) }), { at: [(i / 14 - .5) * 2 * w, .1 + r * .34 + .42, back - .08 + r * .3 + .38], rot: [-2.35, 0, (i % 3 - 1) * .08] });
    k.sheet((u, v) => [-w - .02, .02 + (1 - v) * (h - .1) * (.12 + .88 * u) , back + .1 + (front - back - .1) * u + .03 * Math.sin(v * 8)], 1.8, 1.6, { color: '#a8946c' });
    k.sheet((u, v) => [(u - .5) * 2.9, .025 + .012 * Math.sin(u * 23 + v * 9), back + .35 + v * 1.25], 2.9, 1.25, { color: '#8f7b4d', nu: 14 });
    // A lamp on the ridge.
    k.cord([1.2, h, front], [1.2, h - .22, front], 0).turned('metal', [[.001, 0], [.06, 0], [.06, .015], [.045, .02], [.045, .13], [.065, .14], [.02, .19], [.001, .19]], { at: [1.2, h - .41, front], color: '#7c6a45' }).add('glow', new THREE.SphereGeometry(.04, 8, 6), { at: [1.2, h - .33, front], color: '#ffb45a' });
  },
  rack(k) {
    const w = .95, h = 1.5; for (const s of [-1, 1]) k.pole([s * w, -.4, -.52], [s * w, h, .04], .04).pole([s * w, -.4, .52], [s * w, h, -.04], .04).lash([s * w, h - .1, 0], .07);
    k.pole([-w - .22, h - .04, 0], [w + .22, h - .04, 0], .035).pole([-w - .1, .78, -.2], [w + .1, .78, -.2], .026).pole([-w - .1, .78, .2], [w + .1, .78, .2], .026);
    // A hide stretched to cure, and strips of meat over the rail.
    const ragged = (u) => .06 * Math.sin(u * 19) + .05 * Math.sin(u * 7 + 1); k.sheet((u, v) => { const pinch = .72 + .28 * Math.abs(v * 2 - 1); return [-.42 + (u - .5) * .82 * pinch, h - .06 - v * (.98 + ragged(u)), .05 + .05 * Math.sin(v * Math.PI)]; }, .8, 1, { color: '#9a6a42', nu: 12, nv: 12 });
    for (let i = 0; i < 7; i++) { const x = .14 + i * .12; k.sheet((u, v) => [x + (u - .5) * .075, h - .02 - v * (.3 + .05 * (i % 3)), .035 + .012 * Math.sin(v * 7 + i)], .08, .32, { key: 'leaf', nu: 2, nv: 6, color: i % 2 ? '#7a2c22' : '#8f3d2a' }); }
    for (let i = 0; i < 5; i++) k.add('leaf', fernPlant(3 + i, { fronds: 4, len: .3, leaflets: 6, dark: [.12, .18, .06], light: [.42, .48, .2] }), { at: [-.7 + i * .34, .76, -.2], rot: [Math.PI, i, 0] });
  },
  bench(k) {
    const top = .82; for (const z of [-.22, 0, .22]) k.plank({ len: 1.75, w: .215, h: .055, at: [0, top, z], color: ['#a8875a', '#b08e60', '#9c7a50'][Math.round(z * 4.5) + 1] });
    for (const x of [-.72, .72]) { k.block('wood', [.1, top + .35, .1], { at: [x, -.35, -.24], color: '#8f6f48' }).block('wood', [.1, top + .35, .1], { at: [x, -.35, .24], color: '#8f6f48' }).block('wood', [.07, .07, .5], { at: [x, .16, 0], color: '#8f6f48' }); }
    k.plank({ len: 1.5, w: .34, h: .03, at: [0, .2, 0], color: '#8f7048' }); k.block('wood', [1.6, .3, .03], { at: [0, top + .055, -.33], color: '#93734b' });
    // Mallet, knife, awl, a half-cut hide and a vice.
    k.strut('wood', [.3, top + .085, .1], [.62, top + .085, .2], .016, { color: '#c9a46c' }).add('wood', new THREE.CylinderGeometry(.055, .055, .15, 12), { at: [.3, top + .11, .1], rot: [Math.PI / 2, .3, 0], color: '#7a5636' });
    k.sheet((u, v) => [-.62 + u * .62 + .02 * Math.sin(v * 9), top + .066 + .004 * Math.sin(u * 9), -.18 + v * .42], .62, .42, { color: '#9a6338', nu: 8 }); k.strut('metal', [-.12, top + .075, .02], [.08, top + .075, .1], .012, { r2: .003, color: '#c8c8c4' }).strut('wood', [-.2, top + .075, -.01], [-.12, top + .075, .02], .014, { color: '#5b4028' });
    k.block('metal', [.16, .13, .12], { at: [.74, top + .055, 0], color: '#5a5a58' }); for (const [x, c] of [[-.5, '#b8b4aa'], [-.3, '#8a6b49'], [-.1, '#b8b4aa']]) k.strut('metal', [x, top + .33, -.305], [x, top + .13, -.305], .009, { color: c });
    k.log({ r: .2, len: .46, color: WOOD[0], cut: WOOD[1], at: [.15, 0, .95], knots: 0, warp: .01 });
  },
  banner(k, accent, rk) { // a tall staff with a cross yard; the cloth hangs in folds and its foot is cut to two points
    k.pole([0, -.5, 0], [.02, 3.25, 0], .045).pole([-.62, 2.95, .03], [.62, 2.98, .03], .026).lash([.01, 2.96, .01], .07);
    k.turned('metal', [[.001, 0], [.05, .01], [.03, .06], [.055, .12], [.02, .22], [.001, .3]], { at: [.02, 3.22, 0], color: '#a88a4c' });
    for (const [z, c, w0, w1, top, len] of [[.06, accent, 1.02, .94, 2.93, 1.75], [.085, '#e2d5b2', .3, .27, 2.9, 1.32]]) k.sheet((u, v) => {
      const x = (u - .5) * (w0 + (w1 - w0) * v), fold = .05 * Math.sin(u * Math.PI * 5 + .6) * (.25 + v), fork = v > .8 ? (v - .8) / .2 * .26 * (1 - Math.abs(u * 2 - 1)) : 0;
      return [x, top - v * len + fork, z + fold + .05 * v * v];
    }, w0, len, { color: c, nu: 18, nv: 14 });
    for (const x of [-.45, -.15, .15, .45]) k.cord([x, 2.97, .03], [x, 2.9, .07], 0, { r: .009 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .2; k.add(rk, boulder(20 + i % 4, k.detail), { at: [Math.cos(a) * .2, .05, Math.sin(a) * .2], rot: [0, a * 2, 0], scale: [.13, .1, .12] }); }
  },
  lanterns(k, accent, rk) { // three posts in an arc before the camp, each with a hooded lamp on an iron arm
    for (const [x, z, h, turn] of [[-2.3, -.5, 1.62, .5], [0, .25, 1.78, 0], [2.3, -.5, 1.68, -.5]]) {
      const sx = Math.sin(turn), cz = Math.cos(turn), lx = x + sx * .3, lz = z + cz * .3;
      k.pole([x, -.45, z], [x + .02, h, z], .045); k.strut('metal', [x, h - .1, z], [lx, h - .02, lz], .012, { color: '#4b4742' }).cord([lx, h - .02, lz], [lx, h - .14, lz], 0, { r: .006, color: '#4a4640' });
      k.turned('metal', [[.001, 0], [.075, 0], [.075, .018], [.06, .024], [.06, .03]], { at: [lx, h - .36, lz], color: '#6d5a40' }).turned('metal', [[.06, .17], [.095, .18], [.05, .235], [.012, .26], [.001, .265]], { at: [lx, h - .36, lz], color: '#6d5a40' });
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.strut('metal', [lx + Math.cos(a) * .06, h - .34, lz + Math.sin(a) * .06], [lx + Math.cos(a) * .06, h - .18, lz + Math.sin(a) * .06], .006, { color: '#6d5a40' }); }
      k.turned('glow', [[.001, 0], [.03, .02], [.034, .05], [.012, .1], [.001, .13]], { at: [lx, h - .335, lz], color: '#ffb45a' });
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + x; k.add(rk, boulder(21 + i % 3, k.detail), { at: [x + Math.cos(a) * .12, .03, z + Math.sin(a) * .12], rot: [0, a, 0], scale: [.1, .08, .1] }); }
    }
  },
  garden(k, accent, rk) { // a raised bed kerbed with field stones: two rows of leaf, one of seed heads, and a cord on pegs
    const w = 1, d = .62;
    k.add('soil', new THREE.SphereGeometry(1, 20, 6, 0, TAU, 0, Math.PI / 2), { scale: [w, .16, d], color: '#3a2a1e' });
    const n = 20; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = .115 + k.rnd() * .04; k.add(rk, boulder(20 + i % 4, k.detail), { at: [Math.cos(a) * w * 1.02, s * .4, Math.sin(a) * d * 1.05], rot: [k.rnd(), a * 3, 0], scale: [s * 1.15, s * .9, s] }); }
    for (let i = 0; i < 9; i++) k.add('leaf', fernPlant(3 + i % 5, { fronds: 6, len: .26 + k.rnd() * .1, leaflets: 7, dark: [.06, .16, .05], light: [.24, .46, .14] }), { at: [-.72 + (i % 5) * .36, .12, i < 5 ? -.24 : .04], rot: [0, i * 1.7, 0] });
    for (let i = 0; i < 6; i++) { const x = -.66 + i * .26, h = .34 + k.rnd() * .1; k.strut('leaf', [x, .1, .3], [x + .03, .1 + h, .33], .007, { color: '#5f7a3a' }); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; k.strut('leaf', [x + .03, .1 + h, .33], [x + .03 + Math.cos(a) * .05, .14 + h, .33 + Math.sin(a) * .05], .009, { color: i % 2 ? '#d9c8e8' : '#e8d48a', r2: .012 }); } }
    for (const x of [-.95, .95]) k.pole([x, -.1, .58], [x, .42, .58], .018); k.cord([-.95, .4, .58], [.95, .4, .58], .05, { r: .008 });
    k.sheet((u, v) => [.5 + u * .16, .36 - v * .17, .585 + .012 * Math.sin(u * 8)], .16, .17, { color: accent, nu: 4, nv: 3 });
  },
  trophy(k, accent, rk, marks = 0) { // a squared post with a horned crown; each mark is a tooth and a ribbon on the next peg down
    k.block('wood', [.22, 2.5, .22], { at: [0, -.4, 0], color: '#7d5f40' }).block('wood', [.34, .07, .34], { at: [0, 2.1, 0], color: '#93734b' });
    for (const s of [-1, 1]) { let at = [s * .1, 2.2, 0]; for (let i = 1; i <= 7; i++) { const t = i / 7, to = [s * (.1 + .55 * Math.sin(t * 1.9)), 2.2 + .62 * t * t, .1 * Math.sin(t * 3)]; k.strut('wood', at, to, .05 * (1 - (i - 1) / 7.4), { color: '#d8cba8', r2: .05 * (1 - i / 7.4) }); at = to; } }
    for (let i = 0; i < 4; i++) { const y = 1.86 - i * .4; for (const s of [-1, 1]) k.strut('wood', [s * .1, y, .04], [s * .34, y + .05, .06], .018, { color: '#a8875a' }); }
    for (let i = 0; i < Math.min(8, marks); i++) {
      const s = i % 2 ? 1 : -1, y = 1.86 - Math.floor(i / 2) * .4, x = s * .3;
      k.cord([x, y + .04, .06], [x, y - .07, .07], 0, { r: .007 }).strut('wood', [x, y - .06, .07], [x + s * .03, y - .25, .1], .034, { color: '#efe4c8', r2: .004 });
      k.sheet((u, v) => [x - s * .07 + (u - .5) * .07, y + .03 - v * .27 + .01 * Math.sin(u * 9), .085 + .02 * Math.sin(v * 8 + i)], .07, .27, { color: i % 3 ? accent : '#a8443a', nu: 3, nv: 6 });
    }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.add(rk, boulder(20 + i % 4, k.detail), { at: [Math.cos(a) * .26, .06, Math.sin(a) * .26], rot: [0, a * 2, 0], scale: [.16, .13, .15] }); }
  },
};
/** marks: how much hangs on a trophy post. */
export function campModel(part, oath, detail = 1, marks = 0) { const o = OATH_BY_ID[oath] ?? OATHS[6], k = new Kit(301 + part.length * 7, detail); CAMP[part](k, o.accent, rockKey(o.biome), marks); return k.build(); }
export const CAMP_PARTS = Object.keys(CAMP);

// ---------------------------------------------------------------------------------------------- foundry
// The crest over the stack says whose fire this is. Each is wrought work in the element's own shape.
const HOT = { fire: '#ff7a24', frost: '#8fdcff', storm: '#98a4ff', water: '#3fc4d4', earth: '#e0a860', wind: '#bfe8d8', nature: '#96d86a', poison: '#b6dc4a', light: '#ffdc8c', cosmic: '#a786f6', shadow: '#8f72b8', blood: '#e0445a', arcane: '#cf8aee', time: '#e4c274', tech: '#5ae2e6' };
const ring = (k, r, t, y, rot, color, key = 'metal') => { const g = new THREE.TorusGeometry(r, t, 7, 30); k.add(key, g, { at: [0, y, 0], rot, color }); g.dispose(); };
const CREST = {
  fire(k, y, c) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.shard('crystal', .05, .44 - .05 * (i % 2), { at: [Math.cos(a) * .1, y, Math.sin(a) * .1], rot: [Math.sin(a) * .22, a, -Math.cos(a) * .22], color: c }); } },
  frost(k, y, c) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.shard('crystal', .04, .36, { at: [0, y + .16, 0], rot: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], color: c }); } k.shard('crystal', .055, .52, { at: [0, y, 0], color: c }); },
  storm(k, y, c) { for (const [x, l] of [[0, .85], [-.13, .55], [.13, .55]]) { k.strut('metal', [x, y, 0], [x * 1.6, y + l, 0], .014, { color: '#c08a4a' }); k.add('glow', new THREE.IcosahedronGeometry(.032, 1), { at: [x * 1.6, y + l, 0], color: c }); } },
  water(k, y, c) { for (let i = 0; i < 3; i++) ring(k, .1 + i * .075, .014, y + .08 + i * .1, [Math.PI / 2, 0, 0], i % 2 ? '#7f9a96' : c, i % 2 ? 'metal' : 'crystal'); },
  earth(k, y, c) { for (let i = 0; i < 4; i++) k.block('ashlar', [.3 - i * .06, .11, .3 - i * .06], { at: [0, y + i * .12, 0], rot: [0, i * .4, 0], color: i === 3 ? c : '#b59a76', knock: .02 }); },
  wind(k, y) { k.strut('metal', [0, y, 0], [0, y + .6, 0], .014, { color: '#b9a067' }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.sheet((u, v) => [Math.cos(a + u * .7) * (.06 + u * .3), y + .3 + v * .2, Math.sin(a + u * .7) * (.06 + u * .3)], .32, .2, { key: 'metal', color: '#c2b283', nu: 6, nv: 2 }).sheet((u, v) => [Math.cos(a + u * .7) * (.06 + u * .3), y + .5 - v * .2, Math.sin(a + u * .7) * (.06 + u * .3)], .32, .2, { key: 'metal', color: '#c2b283', nu: 6, nv: 2 }); } },
  nature(k, y) { k.add('leaf', broadleafPlant(5, { leaves: 9, len: .55, dark: [.05, .2, .05], light: [.3, .55, .16] }), { at: [0, y - .02, 0] }).add('leaf', fernPlant(5, { fronds: 7, len: .6, leaflets: 9 }), { at: [0, y - .02, 0] }); },
  poison(k, y, c) { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.turned('crystal', [[.001, 0], [.07, .02], [.08, .09], [.03, .17], [.028, .25], [.04, .27]], { at: [Math.cos(a) * .11, y, Math.sin(a) * .11], color: c, seg: 10 }); } },
  light(k, y, c) { ring(k, .24, .02, y + .34, [0, 0, 0], '#d8bc74'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 2 ? .1 : .17; k.strut('metal', [Math.cos(a) * .25, y + .34 + Math.sin(a) * .25, 0], [Math.cos(a) * (.27 + l), y + .34 + Math.sin(a) * (.27 + l), 0], .013, { r2: .003, color: '#d8bc74' }); } k.add('glow', new THREE.SphereGeometry(.07, 12, 8), { at: [0, y + .34, 0], color: c }); },
  cosmic(k, y, c) { ring(k, .26, .012, y + .32, [1.1, .3, 0], '#a7a2b8'); ring(k, .2, .012, y + .32, [.4, 1.2, 0], '#a7a2b8'); k.add('crystal', new THREE.IcosahedronGeometry(.09, 1), { at: [0, y + .32, 0], color: c }); k.add('glow', new THREE.IcosahedronGeometry(.025, 0), { at: [.23, y + .4, .06], color: '#e6dcff' }); },
  shadow(k, y, c) { ring(k, .22, .03, y + .28, [0, 0, 0], '#4a4454'); k.add('crystal', new THREE.SphereGeometry(.12, 14, 10), { at: [0, y + .28, 0], color: c, shade: () => .35 }); },
  blood(k, y, c) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.strut('metal', [Math.cos(a) * .13, y, Math.sin(a) * .13], [Math.cos(a) * .2, y + .34, Math.sin(a) * .2], .016, { r2: .004, color: '#7a5a52' }); } k.shard('crystal', .07, .34, { at: [0, y, 0], color: c }); },
  arcane(k, y, c) { ring(k, .24, .012, y + .3, [0, .4, 0], '#b99acb'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, b = a + TAU / 3; k.strut('metal', [Math.cos(a) * .23, y + .3 + Math.sin(a) * .23, 0], [Math.cos(b) * .23, y + .3 + Math.sin(b) * .23, 0], .01, { color: '#b99acb' }); } k.add('glow', new THREE.OctahedronGeometry(.05), { at: [0, y + .3, 0], color: c }); },
  time(k, y) { gear(k, .2, 14, [0, y + .28, 0], [0, .3, 0], '#c9a04e'); gear(k, .1, 9, [.25, y + .12, .03], [0, .3, 0], '#a8834a'); },
  tech(k, y, c) { for (let i = 0; i < 3; i++) { k.block('metal', [.26 - i * .05, .02, .26 - i * .05], { at: [0, y + .06 + i * .1, 0], color: '#9aa0a6' }); } k.strut('metal', [0, y, 0], [0, y + .55, 0], .016, { color: '#7d8388' }).add('glow', new THREE.BoxGeometry(.07, .07, .07), { at: [0, y + .56, 0], rot: [.6, .6, 0], color: c }); },
};
export const FOUNDRY_MOUTH = [0, .78, .62], FOUNDRY_FLUE = [0, 3, -.2];
/** Faces +z. The tint of the masonry comes from the realm; the heat in the mouth and the crest from the element. */
export function foundryModel(element, oath, detail = 1) {
  const o = OATH_BY_ID[oath] ?? OATHS[0], hot = HOT[element] ?? HOT.fire, k = new Kit(811 + o.index, detail), stoneColor = '#d9d2c8', dark = '#8d867e';
  k.block('ashlar', [2.2, 1.1, 1.9], { at: [0, -1, 0], color: dark, knock: .03 }).block('ashlar', [1.75, .4, 1.4], { at: [0, .1, -.1], color: stoneColor, knock: .02 });
  // The hearth: two cheeks, a back and an arch of cut stones round the mouth.
  for (const s of [-1, 1]) k.block('ashlar', [.42, .85, 1.15], { at: [s * .58, .5, -.12], color: stoneColor, knock: .02 });
  k.block('ashlar', [.8, .85, .3], { at: [0, .5, -.55], color: dark });
  for (let i = 0; i < 7; i++) { const a = Math.PI * (i + .5) / 7; k.block('ashlar', [.2, .2, .34], { at: [Math.cos(a) * .47, .92 + Math.sin(a) * .42 - .1, .32], rot: [0, 0, 0], color: i === 3 ? o.accent : stoneColor, knock: .025 }); }
  k.block('ashlar', [1.5, .26, 1.2], { at: [0, 1.34, -.1], color: stoneColor, knock: .02 });
  k.turned('ashlar', [[.62, 0], [.56, .3], [.36, .72], [.29, 1.05], [.27, 1.32], [.34, 1.36], [.34, 1.44], [.25, 1.45], [.25, 1.3]], { at: [0, 1.58, -.2], color: stoneColor, seg: 16 });
  for (const [r, y] of [[.51, 1.98], [.31, 2.55]]) ring2(k, r, y);
  // Coals, and the heat that lights the inside of the arch.
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = .068 * Math.sqrt(i); k.add(i % 3 ? 'glow' : 'ore', new THREE.DodecahedronGeometry(.055 + k.rnd() * .03, 0), { at: [Math.cos(a) * d, .54 + k.rnd() * .06, .06 + Math.sin(a) * d], color: i % 3 ? new THREE.Color(hot).multiplyScalar(.5 + k.rnd() * .55) : '#2a2422', shade: (x, y) => .85 + y * 4 }); }
  const back = new THREE.PlaneGeometry(.72, .7); k.add('glow', back, { at: [0, .84, -.385], color: new THREE.Color(hot).multiplyScalar(.5), shade: (x, y) => Math.max(.12, .9 - (y + .35) * 1.1) }); back.dispose();
  CREST[element]?.(k, 3.05, hot);
  // Bellows on its frame, feeding the left cheek.
  k.pole([-1.25, 0, -.35], [-1.25, .9, -.35], .035).pole([-1.25, 0, .15], [-1.25, .9, .15], .035).pole([-1.25, .9, -.42], [-1.25, .9, .22], .03);
  for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(.24, .24, .035, 14); k.add(i % 4 ? 'cloth' : 'wood', g, { at: [-1.25 , .52 + i * .06, -.1], scale: [i % 2 ? .92 : 1, i % 4 ? 1.8 : 1, 1.25], color: i % 4 ? '#6d4228' : '#a07a4c' }); g.dispose(); } k.strut('metal', [-1.05, .62, -.1], [-.78, .68, -.1], .035, { r2: .025, color: '#7a6a58' }).strut('wood', [-1.25, .8, .1], [-1.3, 1.12, .55], .02, { color: '#8f6f48' });
  // Anvil on a stump, quench tub, tongs.
  k.log({ r: .21, len: .48, at: [.62, 0, 1.12], color: WOOD[0], cut: WOOD[1], knots: 0, warp: .008 }).block('metal', [.2, .07, .16], { at: [.62, .48, 1.12], color: '#5e6064' }).block('metal', [.13, .08, .11], { at: [.62, .55, 1.12], color: '#5e6064' }).block('metal', [.42, .1, .17], { at: [.62, .63, 1.12], color: '#8a8d92' });
  const horn = new THREE.ConeGeometry(.08, .24, 10); k.add('metal', horn, { at: [.95, .69, 1.12], rot: [0, 0, LAID], color: '#8a8d92' }); horn.dispose();
  k.turned('wood', [[.23, 0], [.27, .42], [.24, .42], [.21, .06], [.001, .05]], { at: [1.3, 0, .35], color: '#8f6f48', seg: 14 }); for (const y of [.09, .33]) { const g = new THREE.TorusGeometry(.245 + y * .07, .012, 5, 22); k.add('metal', g, { at: [1.3, y, .35], rot: [Math.PI / 2, 0, 0], color: '#6a655c' }); g.dispose(); } k.add('crystal', new THREE.CircleGeometry(.23, 16), { at: [1.3, .37, .35], rot: [LAID, 0, 0], color: '#25414a' });
  k.strut('metal', [.42, .75, 1.2], [.98, .76, 1.02], .01, { color: '#4c4a48' });
  // The covenant's colours, hung where a visitor sees them.
  for (const x of [-.66, .66]) k.sheet((u, v) => [x - .11 + u * .22, 1.42 - v * (.62 - .16 * Math.abs(u - .5)), .515 + .015 * Math.sin(v * 7 + u * 4 + x)], .22, .62, { color: o.accent, nu: 6, nv: 8 });
  return k.build();
}
function ring2(k, r, y) { const g = new THREE.TorusGeometry(r, .022, 6, 28); k.add('metal', g, { at: [0, y, -.2], rot: [Math.PI / 2, 0, 0], color: '#6d5a40' }); g.dispose(); }
export const elementHeat = (element) => HOT[element] ?? HOT.fire;
