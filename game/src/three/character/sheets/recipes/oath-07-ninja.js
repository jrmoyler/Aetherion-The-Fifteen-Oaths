// 07 NINJA - NATURE - Graft Sanctuary. Read from assets/references/reference-079 (front, back, side,
// three-quarter, face, materials: living bark, moss fibre, straw weave, sap plug; shoulder plate graft and
// forearm guard join).
import { B } from '../builders-b.js';
import { X } from '../builders-x.js';

export default {
  id: 'oath-07-ninja', density: .9, sheet: 'reference-079', title: 'Graft Ninja',
  palette: {
    under: '#2c2621', cloth: '#352c24', trouser: '#2f271f', bark: '#5a4230', barkDark: '#3c2d21', barkLight: '#7d6145', green: '#3f4022', greenDark: '#2f311b',
    moss: '#262710', mossLight: '#3f3f1a', straw: '#6b5838', leather: '#3e2f24', leatherDark: '#2a211b', iron: '#4a4541', ember: '#a04e06', glove: '#2a231e', boot: '#3f3022', sole: '#231c16', hair: '#1c1512',
  },
  build: { width: .99, depth: .96, hips: .98, waist: .82, arm: 1.12, upperArm: 1.04, leg: 1.08, neck: 1.04, shoulder: 1.02 },
  keep: ['weapon'],
  builders: { ...B, ...X },
  groom: { hair: false, gear: false, beard: false },
  parts: [
    { use: 'x.physique', part: 'arm', from: -.2, to: 1.2, power: 2 },
    { use: 'b.torso', from: ['belt', -.02], to: 'base', color: 'under', off: .006, slack: .002 },
    { use: 'b.neck', color: 'under', mat: 'cloth', off: .005, ribs: 3 },
    { use: 'band', limb: 'arm', at: .8, width: .03, off: .004, thick: .005, color: 'leather', buckle: { phi: 60 } },
    // Bark breastplate with crossing bark straps and the green sash from the left shoulder.
    { use: 'b.torso', from: ['waist', .02], to: ['shoulder', -.01], arc: [-80, 80], color: 'barkDark', mat: 'bark', off: .012 },
    { use: 'x.shards', at: 0, arc: 78, from: ['shoulder', .0], to: ['waist', .085], rows: 4, cols: 2, off: .014, thick: .009, lift: .016, jitter: .5, point: .66, overlap: .7, ridge: .01, color: 'bark', dark: 'barkDark', mat: 'bark', rim: 'barkLight', seed: 3 },
    { use: 'x.shards', at: 180, arc: 76, from: ['shoulder', -.02], to: ['waist', .06], rows: 4, cols: 3, off: .012, thick: .008, lift: .014, jitter: .5, point: .6, overlap: .7, ridge: .01, color: 'bark', dark: 'barkDark', mat: 'bark', rim: 'barkLight', seed: 11 },
    // Bark planks and the green cloth beside them run the same way: from the right shoulder down to the left hip.
    { use: 'b.strip', color: 'bark', mat: 'bark', width: .075, thick: .01, closed: true, n: 64, border: 'barkLight', path: [
      { th: -78, y: ['shoulder', .0], off: .024 }, { th: -34, y: ['chest', .0], off: .044 }, { th: 48, y: ['waist', .03], off: .042 }, { th: 140, y: ['ribs', .0], off: .024 }, { th: 215, y: ['chest', .03], off: .024 }, { th: 262, y: ['armpit', .05], off: .024 } ] },
    { use: 'b.strip', color: 'green', mat: 'cloth', width: .05, thick: .006, closed: true, n: 56, path: [
      { th: -58, y: ['shoulder', .014], off: .03 }, { th: -12, y: ['chest', .03], off: .046 }, { th: 62, y: ['waist', .085], off: .044 }, { th: 145, y: ['ribs', .06], off: .03 }, { th: 212, y: ['chest', .08], off: .03 }, { th: 270, y: ['shoulder', .0], off: .03 } ] },
    { use: 'trousers', color: 'trouser', gather: 1.2, bag: .04, pockets: [], pleats: 11 },
    { use: 'band', limb: 'leg', at: 1.19, width: .04, color: 'leather', trim: 'green' },
    { use: 'wrap', limb: 'leg', from: 1.22, to: 1.8, color: 'barkDark', off: .005, pitch: .05, depth: .005, mat: 'leather' },
    { use: 'b.cords', limb: 'leg', from: 1.2, to: 1.95, turns: 2.5, color: 'leather', mat: 'leather', r: .006, off: .012 },
    { use: 'boots', top: 1.76, color: 'boot', sole: 'sole', straps: 0, bulk: 1.12 },
    { use: 'b.rootFeet' },
    { use: 'b.shag', on: 'leg', side: 'both', from: 1.24, to: 1.5, phi: 75, arc: 40, count: 14, length: .034, width: .011, off: .014 },
    // Waist: wound green and bark-brown sashes, straw tassets bordered in green, bark centre panels.
    { use: 'b.sash', bands: [
      { y: ['belt', .055], h: .075, tilt: .02, phase: 0, off: .022, color: 'greenDark' }, { y: ['belt', -.015], h: .045, tilt: -.03, phase: 60, off: .036, thick: .006, color: 'barkDark', mat: 'leather' }, { y: ['belt', .03], h: .05, tilt: .034, phase: 100, off: .03, thick: .006, color: 'green' }, { y: ['belt', .005], h: .036, tilt: -.036, phase: 80, off: .038, thick: .006, color: 'green' } ] },
    { use: 'b.hang', at: 180, top: ['belt', 0], bottom: .72, width: [.05, .05], color: 'barkDark', mat: 'leather', off: .012, lean: .035, point: .02 },
    { use: 'b.hang', at: 54, top: ['belt', 0], bottom: .66, width: [.045, .07], color: 'straw', mat: 'straw', border: 'green', borderWidth: .022, off: .034, lean: .075, point: .07, skew: -.8 },
    { use: 'b.hang', at: -48, top: ['belt', 0], bottom: .62, width: [.05, .085], color: 'straw', mat: 'straw', border: 'green', borderWidth: .024, off: .034, lean: .075, point: .08, skew: .8 },
    { use: 'b.hang', at: 118, top: ['belt', 0], bottom: .68, width: [.05, .075], color: 'straw', mat: 'straw', border: 'green', borderWidth: .02, off: .024, lean: .045, point: .05, skew: .7 },
    { use: 'b.hang', at: -124, top: ['belt', 0], bottom: .66, width: [.05, .075], color: 'straw', mat: 'straw', border: 'green', borderWidth: .02, off: .024, lean: .045, point: .06, skew: -.7 },
    { use: 'b.hang', at: 14, top: ['belt', .01], bottom: .84, width: [.085, .035], point: .06, skew: .5, color: 'bark', mat: 'bark', border: 'barkLight', borderWidth: .007, off: .034, lean: .02, thick: .01 },
    // Right shoulder: layered bark shards. Left shoulder and chest: a mantle of moss.
    { use: 'x.shards', limb: 'arm', side: 'R', from: -.3, to: .5, phi: 90, arc: 95, rows: 4, cols: 2, off: .016, thick: .012, lift: .03, jitter: .4, point: .6, overlap: .9, ridge: .016, color: 'bark', dark: 'barkDark', mat: 'bark', rim: 'barkLight', seed: 2, skin: [['shoulder.L', .5], ['upperarm.L', .5]] },
    { use: 'b.studs', on: 'arm', side: 'R', at: [[.02, 60]], r: .016, off: .034, color: 'ember', rim: 'barkDark', rimMat: 'bark', oval: 1.4 },
    { use: 'b.guard', limb: 'arm', side: 'L', from: -.3, to: .5, phi: 90, arc: 105, off: .012, thick: .01, bulge: .016, color: 'moss', mat: 'moss', skin: [['shoulder.L', .5], ['upperarm.L', .5]] },
    { use: 'b.shag', on: 'arm', side: 'L', from: -.42, to: .58, phi: 90, arc: 115, count: 170, length: .072, width: .02, off: .018, fern: 4 },
    { use: 'b.shag', on: 'trunk', y: [['chest', .02], ['shoulder', .0]], th: [18, 165], count: 80, length: .066, width: .018, off: .02, fern: 4 },
    // Forearms: bark guards bristling with branch stubs, set with sap plugs.
    { use: 'b.guard', limb: 'arm', from: 1.12, to: 1.92, arc: 180, off: .012, thick: .01, flare: .012, color: 'barkDark', mat: 'bark', grooves: 5 },
    { use: 'x.shards', limb: 'arm', from: 1.08, to: 1.86, phi: 90, arc: 120, rows: 3, cols: 2, off: .02, thick: .01, lift: .02, jitter: .45, point: .6, overlap: .7, ridge: .012, color: 'bark', dark: 'barkDark', mat: 'bark', rim: 'barkLight', seed: 8 },
    { use: 'b.spikes', limb: 'arm', from: 1.14, to: 1.8, phi: 90, arc: 95, count: 13, length: .15, radius: .017, off: .018, lean: .72, color: 'bark', tip: 'barkLight' },
    { use: 'b.studs', on: 'arm', at: [[1.42, 30], [1.68, 20]], r: .014, off: .024, color: 'ember', rim: 'barkDark', rimMat: 'bark', oval: 1.5 },
    { use: 'band', limb: 'arm', at: 1.16, width: .022, off: .024, thick: .005, color: 'leatherDark', buckle: { phi: -40 } },
    { use: 'gloveCuff', color: 'glove', from: 1.9, to: 2.05, off: .007 },
    { use: 'hair', style: 'coils', res: [56, 19], top: .03, curl: .024, fade: { to: .05, from: .25, min: .35 }, fringe: .34, count: 300 },
    { use: 'b.seedMask', height: .66, width: .4 },
    { use: 'hands', glove: 'glove', fingerless: true },
  ],
};
