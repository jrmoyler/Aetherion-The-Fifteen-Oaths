// 06 SORCERER - WIND & SOUND - Reed Resonance. Read from assets/references/reference-080 (front, back, side,
// three-quarter, face, materials: woven linen, dry bamboo, carved wood; resonator collar and back brace, reed
// pipe carrier on the left flank).
import { B } from '../builders-b.js';
import { X } from '../builders-x.js';

export default {
  id: 'oath-06-sorcerer', sheet: 'reference-080', title: 'Reed Sorcerer',
  palette: {
    hairGrey: '#8f8c87',
    hair: '#4a4745',
    linen: '#8f8168', linenShade: '#776a55', red: '#6b2019', cord: '#5c1c15', trouser: '#4a403a', wood: '#5c3a22', woodDark: '#3c2616',
    bamboo: '#b98f4c', leather: '#4a392c', leatherDark: '#2e2621', brass: '#9a7a3c', iron: '#4a4541', boot: '#2c2724', sole: '#b08a5c', cloth: '#8f8168',
  },
  build: { width: .9, depth: .88, hips: .98, waist: .96, arm: .84, leg: .84, neck: .86, shoulder: .98 },
  keep: ['weapon'],
  builders: { ...B, ...X },
  // His grey top-knot and goatee are the groom's; the costume adds no hair of its own.
  groom: { hair: false, gear: false, beard: false },
  parts: [
    { use: 'b.neck' },
    { use: 'b.legs', color: 'trouser', to: 1.93, off: .009, folds: .002 },
    { use: 'band', limb: 'leg', at: 1.9, width: .034, off: .01, thick: .004, color: 'red', mat: 'cloth' },
    { use: 'boots', top: 1.95, color: 'boot', sole: 'sole', toeCap: 'boot', plateMat: 'leather', straps: 0 },
    // Red under-robe showing at the hem, the front opening and inside the sleeves.
    { use: 'b.coat', color: 'red', top: 'belt', hem: .455, flare: 1.14, off: .004, folds: 9 },
    { use: 'b.torso', from: ['belt', -.03], to: 'base', color: 'linen', off: .011, ribs: 26, ribDepth: .005, stripes: { color: 'red', at: 88, half: 17 } },
    // The pleated surcoat front: a placket with cord clasps, edges piped where the red shows at the flanks.
    { use: 'b.strip', color: 'linenShade', mat: 'cloth', width: .026, thick: .005, n: 10, path: [{ th: 0, y: ['base', -.03], off: .014 }, { th: 0, y: 'chest', off: .016 }, { th: 0, y: 'belt', off: .016 }] },
    ...[50, -50, 130, -130].map((th) => ({ use: 'b.strip', color: 'linenShade', mat: 'cloth', width: .012, thick: .006, n: 9, path: [{ th, y: ['shoulder', -.02], off: .016 }, { th: th * 1.02, y: 'chest', off: .017 }, { th: th * 1.05, y: 'belt', off: .017 }] })),
    ...[.03, -.015].map((dy) => ({ use: 'b.strip', color: 'cord', mat: 'cloth', width: .009, thick: .006, n: 8, path: [{ th: -13, y: ['chest', dy], off: .02 }, { th: 0, y: ['chest', dy + .008], off: .024 }, { th: 13, y: ['chest', dy], off: .02 }] })),
    { use: 'b.wing', span: .03, depth: .1, tipDepth: .055, inset: .42, lift: .03, color: 'linen', trim: 'linenShade', trimWidth: .008, thick: .006 },
    { use: 'b.coat', color: 'linen', top: 'belt', hem: .49, flare: 1.34, off: .022, pleats: 24, pleatDepth: .016, open: 16, lining: 'red', trim: 'linenShade', trimWidth: .012 },
    { use: 'b.sleeve', from: -.14, to: 1.84, off: .008, color: 'linen', shape: [[0, .004], [.85, .006], [1.15, .03], [1.84, .1]], droop: .55, lining: 'red', trim: 'linenShade', folds: .002 },
    { use: 'b.bells', at: 1.84, out: .1, count: 4 },
    { use: 'b.collar', color: 'linen', lining: 'red', height: .1, gap: 40, flare: .02, off: .012, trim: 'red' },
    { use: 'x.lapel', from: [22, 'base'], to: [-2, ['chest', .055]], width: .026, widthEnd: .012, off: .02, thick: .004, color: 'red', n: 10 },
    { use: 'x.lapel', from: [-22, 'base'], to: [2, ['chest', .055]], width: .026, widthEnd: .012, off: .022, thick: .004, color: 'red', n: 10 },
    // Wide laced belt and the pipe carrier on the left flank.
    { use: 'belt', color: 'leatherDark', height: .074, off: .027, buckle: null, keepers: [] },
    { use: 'b.sash', color: 'leather', mat: 'leather', bands: [
      { y: ['belt', .03], h: .012, off: .036, thick: .004, wobble: 0 }, { y: ['belt', -.03], h: .012, off: .036, thick: .004, wobble: 0 },
      { y: 'belt', h: .006, tilt: .03, phase: 0, off: .037, color: 'cord', round: 1 }, { y: 'belt', h: .006, tilt: -.03, phase: 0, off: .037, color: 'cord', round: 1 } ] },
    { use: 'b.pipeCarrier', at: 64, length: .25 },
    { use: 'b.resonator', height: .17 },
    { use: 'hands' },
    { use: 'hair', style: 'updo', color: 'hair', streak: 'hairGrey', grey: .3, volume: .045, fringe: .36, temple: .05, count: 50, knot: { at: [0, .55, -.2], radius: .13, kind: 'coil' }, tendrils: [[64, .22, .5], [-64, .22, .55], [82, .1, .4], [-82, .1, .36], [150, -.14, .24], [-150, -.14, .24]], beard: { style: 'goatee', length: .13, moustache: .06, width: .07 } },
  ],
};
