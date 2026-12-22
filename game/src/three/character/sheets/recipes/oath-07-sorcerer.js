// 07 SORCERER - NATURE - Graft Sanctuary. Read from assets/references/reference-078 (front, back, side,
// three-quarter, face, materials: living bark, moss fibre, straw weave and sap plug; back strap hinge and side
// weave detail).
import { B } from '../builders-b.js';

export default {
  id: 'oath-07-sorcerer', sheet: 'reference-078', title: 'Graft Sorcerer',
  palette: {
    cloth: '#4e3a28', brown: '#553f2b', brownDark: '#35281d', cream: '#b5a684', burlap: '#a08458', moss: '#434423', mossLight: '#56612c', green: '#5a5a2d',
    straw: '#98805a', wicker: '#83673f', bark: '#6a4b31', barkDark: '#48331f', leaf: '#3a5a26', leafLight: '#7d9546', ember: '#a04e06', leather: '#4a3626', leatherDark: '#2f241b', iron: '#4a4541',
    boot: '#46321f', sole: '#2a2018', hair: '#75726e', hairGrey: '#96938e', tie: '#6a4b31',
  },
  build: { width: 1.34, depth: 1.4, belly: .04, bust: .02, hips: 1.16, waist: 1.2, arm: 1.3, leg: 1.2, neck: 1.1, shoulder: 1.1 },
  keep: ['weapon'],
  builders: B,
  groom: { hair: false, gear: false, beard: false },
  parts: [
    { use: 'b.neck' },
    { use: 'trousers', color: 'brownDark', gather: 1.8, bag: .045, pleats: 9, pockets: [], from: 1.0 },
    { use: 'boots', top: 1.74, color: 'boot', sole: 'sole', straps: 0, bulk: 1.12 },
    { use: 'b.cords', limb: 'leg', from: 1.72, to: 1.99, turns: 1.5, color: 'bark', radius: .022, r: .005, mat: 'leather' },
    // Layers from the inside out: dark under-skirt, burlap skirt, the brown coat open at the front.
    { use: 'b.coat', color: 'brownDark', top: 'belt', hem: .27, flare: 1.42, off: .012, folds: 8 },
    { use: 'b.coat', color: 'burlap', mat: 'straw', top: 'belt', hem: .33, flare: 1.46, off: .02, folds: 6, trim: 'straw', trimWidth: .014 },
    { use: 'b.sleeve', from: 1.2, to: 1.82, off: .012, color: 'cream', shape: [[1.2, .02], [1.82, .028]], lining: 'cream' },
    { use: 'b.torso', from: ['belt', -.03], to: 'base', color: 'brown', off: .017, slack: .004 },
    { use: 'b.coat', color: 'brown', top: 'belt', hem: .4, flare: 1.5, off: .03, open: 70, folds: 7, lining: 'brownDark' },
    { use: 'b.sleeve', from: -.14, to: 1.56, off: .014, color: 'brown', shape: [[0, .014], [.8, .04], [1.56, .1]], droop: .7, lining: 'brownDark', folds: .003 },
    { use: 'b.collar', color: 'cream', height: .034, gap: 60, flare: .006, off: .012 },
    // Moss aprons front and back, the green breast wrap.
    { use: 'b.sash', bands: [{ y: ['waist', .05], h: .05, tilt: .02, off: .024, color: 'moss' }, { y: ['waist', .015], h: .05, tilt: -.018, phase: 50, off: .026, color: 'green' }] },
    { use: 'b.hang', at: 0, top: ['belt', .03], bottom: .33, width: [.036, .03], color: 'moss', mat: 'moss', off: .01, thick: .007, sway: .004 },
    { use: 'b.hang', at: 180, top: ['belt', .0], bottom: .46, width: [.095, .075], color: 'moss', mat: 'moss', off: .008, thick: .007 },
    { use: 'b.strip', color: 'green', mat: 'cloth', width: .05, thick: .006, n: 50, path: [
      { th: 70, y: ['shoulder', .0], off: .024 }, { th: 30, y: ['chest', .02], off: .03 }, { th: -20, y: ['ribs', .02], off: .03 }, { th: -70, y: ['waist', .04], off: .026 } ] },
    // Root-and-bark harness over both shoulders, rope sashes at the waist, straw fringes with sap beads.
    { use: 'b.strip', color: 'bark', mat: 'bark', width: .02, thick: .014, closed: true, n: 80, path: [
      { th: 30, y: ['waist', .02], off: .03 }, { th: 38, y: ['chest', .02], off: .034 }, { th: 62, y: ['shoulder', .01], off: .03 }, { th: 120, y: ['shoulder', .0], off: .03 }, { th: 150, y: ['chest', .0], off: .03 }, { th: 160, y: ['waist', .0], off: .03 }, { th: 90, y: ['belt', .04], off: .034 } ] },
    { use: 'b.strip', color: 'barkDark', mat: 'bark', width: .02, thick: .014, closed: true, n: 80, path: [
      { th: -30, y: ['waist', .02], off: .03 }, { th: -38, y: ['chest', .02], off: .034 }, { th: -62, y: ['shoulder', .01], off: .03 }, { th: -120, y: ['shoulder', .0], off: .03 }, { th: -150, y: ['chest', .0], off: .03 }, { th: -160, y: ['waist', .0], off: .03 }, { th: -90, y: ['belt', .04], off: .034 } ] },
    { use: 'b.sash', mat: 'straw', bands: [
      { y: ['belt', .03], h: .02, tilt: .012, off: .034, thick: .008, color: 'straw', round: 1 }, { y: ['belt', .0], h: .02, tilt: -.014, phase: 40, off: .036, thick: .008, color: 'bark', round: 1, mat: 'bark' }, { y: ['belt', -.03], h: .018, tilt: .01, phase: 90, off: .036, thick: .008, color: 'straw', round: 1 },
      { y: ['waist', .0], h: .014, tilt: -.03, phase: 0, off: .03, thick: .007, color: 'straw', round: 1 } ] },
    { use: 'b.fringe', from: 20, to: 84, top: ['belt', -.03], bottom: .36, count: 8, width: .007, bead: 'ember', off: .012 },
    { use: 'b.studs', on: 'trunk', at: [[['belt', .02], 180], [['chest', .0], 44], [['chest', .0], -44]], r: .016, off: .04, color: 'ember', rim: 'bark', rimMat: 'bark', oval: 1.3 },
    { use: 'band', limb: 'arm', at: 1.9, width: .016, off: .004, thick: .005, color: 'straw', mat: 'cloth' },
    { use: 'b.basket', at: ['chest', .07], height: .52, top: .235, bottom: .12, out: .17, grow: .24 },
    { use: 'hair', style: 'updo', streak: 'hairGrey', grey: .5, volume: .05, drape: 1, fringe: .33, edge: 34, count: 46, knot: { at: [0, .02, -.52], radius: .17, kind: 'coil', tie: 'tie' }, tendrils: [[66, .2, .55], [-66, .2, .5]] },
    { use: 'hands' },
  ],
};
