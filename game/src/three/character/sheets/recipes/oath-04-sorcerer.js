// 04 SORCERER - WATER - Tidal Covenant. Read from assets/references/reference-086 (woven diving cloth, nacre
// shell plate, worn brass fittings, sealed reservoirs; reservoir belt closure, collar plate join).
import { A } from '../builders-a.js';
import { drapeOf } from '../builders-b.js';
import { MAT, TAU, V, lerp } from '../kernel.js';

const tank = (x, r) => [
  { s: 'ball', r, at: [x, 0, 0], color: 'water', mat: 'glass', seg: 16, rows: 9 }, { s: 'ring', R: r * 1.02, r: .0065, at: [x, 0, 0], color: 'brass', mat: 'brass', seg: 22 },
  { s: 'ring', R: r * 1.02, r: .005, at: [x, 0, 0], rot: [90, 0, 0], color: 'brass', mat: 'brass', seg: 22 },
  { s: 'cyl', r: .016, h: .02, rot: [-90, 0, 0], at: [x, r * .96, 0], color: 'brass', mat: 'brass', sides: 10 }, { s: 'box', size: [.009, .022, .004], at: [x, r + .034, -.012], rot: [20, 0, 0], color: 'leather', mat: 'leather' },
  { s: 'ball', size: [r * .5, r * .16, r * .5], at: [x, r * .52, 0], color: 'foam', mat: 'water', seg: 10, rows: 4 },
];
// Mother-of-pearl shell over each hip: one long scallop from the belt almost to the hem, wrapped round the robe,
// swelling at the middle and drawn to a blunt point, with its growth rings raised and a brass rim.
function shells(c) {
  const { trunk, k } = c.form, drape = drapeOf(c), yTop = trunk.Y.belt - .05 * k, yEnd = trunk.Y.belt - .56 * k, nacre = c.pal('nacre'), brass = c.pal('brass');
  const wide = (v) => 34 * Math.sin(Math.PI * Math.min(1, .16 + .84 * v) ** 1.25) ** .62 + 5 * (1 - v);
  for (const side of [1, -1]) {
    const at = (x, v, lift) => drape.at(lerp(yTop, yEnd, v + .02 * (1 - x * x)), side * (74 + x * wide(v)) * Math.PI / 180, (lift + .012 * (1 - x * x)) * k);
    const inside = (p) => V(0, p.y, c.form.spineZ(trunk.Y.hip));
    c.bag.grid(12, 16, (u, v) => {
      const x = u * 2 - 1, ring = Math.sin(TAU * 5.5 * Math.hypot(v, x * .32)), p = at(x, v, .034 + .0022 * ring);
      return { p, skin: drape.skin(p), c: nacre.clone().multiplyScalar(.93 + .07 * ring) };
    }, { color: nacre, mat: MAT.nacre, inside });
    for (const x of [-1, 1]) c.bag.grid(3, 16, (u, v) => { const a = u * Math.PI, p = at(x * (1.02 - .07 * Math.cos(a) * .5), v, .03 + .012 * Math.sin(a)); return { p, skin: drape.skin(p) }; }, { color: brass, mat: MAT.brass ?? MAT.gold, inside });
  }
}

export default {
  id: 'oath-04-sorcerer', sheet: 'reference-086', title: 'Tidal Sorcerer',
  palette: {
    robe: '#152238', cloth: '#152238', robeDark: '#151f3a', brass: '#a98346', iron: '#a98346', nacre: '#e9e0d1', green: '#3f615d', water: '#2b6f96', foam: '#12384a', leather: '#3a2b20', leatherDark: '#231a14',
    boot: '#20232a', sole: '#101114', glove: '#2a211b', hair: '#dedbd4', hairGrey: '#bdb9b1',
  },
  build: { width: 1.3, depth: 1.38, belly: .045, hips: 1.2, waist: 1.28, arm: 1.35, leg: 1.4, neck: 1.12, shoulder: 1.1 },
  keep: ['weapon'],
  builders: { ...A, shells },
  groom: { hair: false, gear: false, beard: false },
  parts: [
    { use: 'neck' },
    { use: 'wrap', limb: 'arm', from: 1.25, to: 1.94, color: 'green', off: .006, pitch: .02 },
    { use: 'a/plates', on: 'arm', list: [{ at: [95, 1.6], size: [.085, .12] }], color: 'nacre', mat: 'nacre', border: 'brass', borderMat: 'brass', borderWidth: .007, thick: .012, off: .011, r: .02, name: 'cuffs' },
    { use: 'band', limb: 'arm', at: 1.86, width: .02, off: .009, thick: .005, color: 'brass', mat: 'iron' },
    { use: 'shirt', color: 'robe', sleeve: 1.58, flare: .05, off: .015, slack: .006, cap: .022, trim: 'brass', trimWidth: .016 },
    { use: 'trousers', color: 'green', gather: 1.56, bag: .04, pleats: 9, pockets: [], pipingPaths: [], from: 1.0 },
    { use: 'band', limb: 'leg', at: 1.58, width: .03, color: 'brass', mat: 'iron', off: .008 },
    { use: 'skirt', color: 'robe', hem: .31, flare: 1.2, off: .024, folds: 6, trim: 'brass', trimWidth: .014 },
    // Tabard panels front and back, edged in brass, and the big shell tassets at the hips.
    { use: 'panel', color: 'robe', mat: 'cloth', at: 0, from: .93, to: .35, width: [.105, .14], off: .016, thick: .005, border: 'brass', borderWidth: .009, round: .07 },
    { use: 'panel', color: 'robe', mat: 'cloth', at: 180, from: .93, to: .35, width: [.1, .135], off: .016, thick: .005, border: 'brass', borderWidth: .009, round: .07 },
    { use: 'a/lines', on: 'coat', paths: [[[180, 'belt-.03'], [180, .4]]], color: 'brass', mat: 'brass', width: .005, thick: .003, off: .032, n: 30, name: 'piping' },
    { use: 'a/lines', on: 'trunk', paths: [[[0, 'belt'], [0, 'chest+.02']], [[180, 'belt'], [180, 'shoulder-.02']]], color: 'brass', mat: 'brass', width: .004, thick: .002, off: .017, name: 'piping' },
    { use: 'shells' },
    { use: 'belt', color: 'leather', buckle: 'brass', height: .05, off: .03, buckleSize: [.022, .026], keepers: [62, -62, 150, -150] },
    { use: 'a/kit', name: 'reservoirs', on: 'trunk', y: 'belt-.095', th: 0, off: .085, bone: 'hips', items: [...tank(0, .072), ...tank(-.138, .062), ...tank(.138, .062)] },
    // Shell collar: nacre discs linked in brass over a cloth yoke, the hood lying down behind.
    { use: 'a/hoodDown', color: 'robe', lining: 'robeDark', width: .17, drop: .26, depth: .05 },
    { use: 'cowl', color: 'robe', rolls: 2, radius: .026, rise: .03 },
    { use: 'a/yoke', color: 'robe', mat: 'cloth', inner: .1, outer: .225, off: .02, thick: .008, discs: { count: 14, r: .055, at: .8, lift: .03, color: 'nacre', rim: 'brass', phase: 0 } },
    { use: 'boots', color: 'boot', sole: 'sole', top: 1.6, toeCap: 'brass', heelPlate: 'brass', cuff: 'brass', plateMat: 'iron', straps: 3, strapColor: 'leather', buckle: 'brass', bulk: 1.2 },
    { use: 'hair', style: 'coils', color: 'hair', top: .07, curl: .037, fringe: .34, count: 560, temple: .03, beard: { style: 'full', count: 260, length: .1, moustache: .08, cheek: -.28 } },
    { use: 'hands', scale: 1.08 },
  ],
};
