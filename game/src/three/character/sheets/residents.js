// Sanctuary garments are measured and weighted with the same form as the
// playable cast. Only the rigid headpieces live in the Blender library.
import { B } from './builders-b.js';
import { sheetProfile, profileFor } from '../profiles.js';

// Five layers per role, each a clearly different value or hue so the outfit reads in tiers at gameplay
// distance: the dyed over-garment, its lining and sash, a contrasting edge band, the plainer under-layer
// (shirt and trousers) and the worked metal. Leather is tanned to suit the dye instead of one shared brown.
const dyes = {
  //              coat       sash       metal      under      edge       leather
  warden:        ['#7a2a24', '#c0662f', '#d6a062', '#36302f', '#1f1a1b', '#5a3524'],
  trainer:       ['#4a2b5c', '#ad5532', '#e0b47c', '#463b38', '#25162f', '#6a3b27'],
  quartermaster: ['#1d4a41', '#b3913f', '#cfb070', '#2e2a23', '#10302a', '#4f3a26'],
  artisan:       ['#213f6c', '#2b8a84', '#d4a058', '#a8936c', '#152742', '#6b3024'],
  chronicler:    ['#283f6e', '#d2bb88', '#cf9a4a', '#3a3147', '#7e2626', '#5e3b26'],
  oathkeeper:    ['#432762', '#5a2747', '#c8ccd8', '#1f1a28', '#6c5f86', '#3b2532'],
};

function pennant(at, bottom, color, width, skew = 0, border = 'gold') {
  const line = (...bar) => ({ bar, width: .002, color: 'gold', mat: 'gold' });
  return {
    use: 'b.hang', at, bottom, width: [width * .78, width], point: .065, skew,
    color, off: .055, border, borderWidth: border === 'gold' ? .005 : .011, sway: .007, lean: .036, flare: 1.42,
    ornaments: [
      line(0, .54, -.56, .69), line(-.56, .69, 0, .84),
      line(0, .84, .56, .69), line(.56, .69, 0, .54),
      { at: [0, .69], ring: width * .22, width: .0025, color: 'gold', mat: 'gold' },
      line(0, .05, 0, .54),
    ],
  };
}

function discipline(role) {
  switch (role) {
    case 'warden': return [
      { use: 'halfMask', color: 'iron', slat: 'gold', vents: 7 },
      { use: 'capelet', color: 'sash', long: .42, short: .075, toward: -112, trim: 'edge', trimWidth: .012 },
      { use: 'cowl', color: 'edge', rolls: 3, radius: .022 },
      pennant(32, .55, 'sash', .052, .35),
    ];
    case 'trainer': return [
      { use: 'b.guard', side: 'L', from: -.14, to: .15, step: .16, layers: 4, arc: 86, off: .023, ridge: .01, bulge: .008, grooves: 6, rivets: 1,
        point: .042, flareEnd: .012, trim: 'gold', trimMat: 'gold', color: 'sash', mat: 'lacquer' },
      { use: 'b.collar', color: 'edge', lining: 'sash', trim: 'gold', trimMat: 'gold', height: .049 },
      pennant(-22, .64, 'sash', .07, -.4),
    ];
    case 'quartermaster': return [
      { use: 'b.backpack', tubes: 4, size: [.108, .14, .052] },
      { use: 'b.pouch', y: ['belt', -.08], th: -46, off: .043 },
      { use: 'b.vials', at: [18, 31, 44], length: .115, off: .065 },
      { use: 'cowl', color: 'sash', rolls: 2 },
      { use: 'halfMask', color: 'leatherDark', slat: 'iron', vents: 4 },
      pennant(-30, .5, 'edge', .06, -.3),
    ];
    case 'artisan': return [
      { use: 'b.pouch', y: ['belt', -.131], th: -8, size: [.064,.05,.014], off: .078, color: 'leatherDark' },
      { use: 'b.vials', at: [-42, -30, -18], off: .081, length: .1 },
      { use: 'b.pipeCarrier', at: 52, count: 4, color: 'gold', length: .18 },
      { use: 'b.hang', color: 'leather', mat: 'leather', top: 'chest', bottom: .44,
        width: [.07, .115], off: .027, flare: 1.19, lean: .013, border: 'brass', borderWidth: .009 },
      { use: 'b.collar', color: 'edge', height: .038, trim: 'gold', lining: 'sash' },
    ];
    case 'chronicler': return [
      { use: 'b.wing', color: 'sash', trim: 'gold', span: .083, lift: .021, trimMat: 'gold' },
      { use: 'b.reedPipes', count: 3, color: 'sash', cord: 'cloth', wrapColor: 'leather', length: .64 },
      { use: 'b.collar', color: 'edge', height: .066, gap: 34, lining: 'sash', trim: 'gold', trimMat: 'gold' },
      { use: 'b.lotus', color: 'sash', size: .086, off: .068 },
      pennant(0, .24, 'sash', .083, 0, 'edge'),
    ];
    case 'oathkeeper': return [
      { use: 'cowl', color: 'cloth', rolls: 2, radius: .024 },
      { use: 'b.moon', at: -38, color: 'gold', r: .083, width: .037, off: .062, inlay: { color: 'glass', from: .22, to: .76 } },
      { use: 'b.bells', side: 'R', color: 'gold', count: 3 },
      { use: 'capelet', color: 'sash', long: .36, short: .12, toward: 165, trim: 'edge', trimWidth: .012 },
      pennant(26, .34, 'cloth', .068, .34, 'edge'), pennant(-26, .26, 'sash', .068, -.4),
    ];
  }
}

export function residentRecipe(base, role) {
  if (!base || !Object.hasOwn(dyes, role)) return base;
  const [cloth, sash, gold, under, edge, leather] = dyes[role];
  const mage = base.id.endsWith('sorcerer');
  const profile = sheetProfile(profileFor(base.id));
  const long = mage && role !== 'artisan';
  const coatLength = { warden: .71, trainer: .83, quartermaster: .65, artisan: .43, chronicler: .19, oathkeeper: .15 }[role];
  return {
    ...base, density: .8, role, builders: B, keep: ['weapon'], groom: { hair: false, gear: false, beard: false },
    build: { width: role === 'trainer' ? 1.11 : .98, waist: long ? .87 : .94, arm: role === 'trainer' ? 1.12 : .98 },
    palette: { cloth, gold, sash, under, edge, brass: gold, glass: '#8bbfc0', leather, leatherDark: '#2a1c1b',
      boot: '#33231e', glove: '#241b1c', iron: '#5c5a66', sole: '#1b1514', hair: profile.hair?.color ?? '#281b1c' },
    parts: [
      { use: 'b.neck' },
      { use: 'b.torso', from: ['belt', -.04], color: 'under', off: .009, slack: .002,
        stripes: { color: mage ? 'edge' : 'sash', at: 0, half: mage ? 9 : 5 } },
      { use: 'b.sleeve', to: 2.02, off: .004, folds: .001, color: 'under' },
      { use: 'b.sleeve', to: long ? 1.65 : .79, off: .011, folds: .003, trim: 'gold', lining: 'sash',
        shape: long ? [[0,.012],[.9,.028],[1.65,.069]] : [[0,.01],[.6,.016],[.79,.006]], droop: long ? .7 : .1 },
      { use: 'bracer', from: long ? 1.68 : 1.12, to: 1.95, off: .009, straps: long ? [1.84] : [1.25,1.79], buckle: 'gold' },
      { use: 'gloveCuff' }, { use: 'hands', glove: 'glove', fingerless: mage },
      { use: 'b.legs', to: 1.76, folds: .004, seam: 'edge', color: 'under',
        shape: mage ? null : [[0,.005],[.42,.021],[.87,.03],[1.07,.021],[1.17,.001],[1.45,0]] },
      ...(!mage ? [{ use: 'band', at: 1.17, width: .049, off: .012, trim: 'sash' },
        { use: 'wrap', from: 1.2, to: 1.45, color: 'under', off: .009 }] : []),
      { use: 'boots', top: 1.37, straps: 2, buckle: 'gold', shinPlate: mage ? null : 'iron', plateMat: 'iron' },
      { use: 'b.coat', hem: coatLength, open: mage ? 32 : 86, flare: long ? 1.38 : 1.12, pleats: 10,
        folds: 8, dip: .05, lining: 'sash', trim: 'gold', trimWidth: .007, edge: 'edge', edgeWidth: .03 },
      ...(!mage ? [{ use: 'chestPlates', color: 'iron', mat: 'iron', count: 4, rivet: 'gold', thick: .009 }] : []),
      ...[-1, 1].map(s => ({ use: 'b.strip', color: mage ? 'edge' : 'leather', width: mage ? .057 : .026,
        mat: mage ? 'cloth' : 'leather', border: 'gold', studs: mage ? 0 : 5, stud: 'gold',
        path: [{ th: 134*s, y: 'ribs', off: .04 }, { th: 86*s, y: 'shoulder', off: .018 },
          { th: 32*s, y: 'chest', off: mage ? .017 : .04 }, { th: -12*s, y: 'belt', off: .029 }] })),
      { use: 'b.sash', color: 'sash', bands: [{ y: ['belt', .028], h: .075, tilt: .012, off: .032 },
        { y: ['belt', -.016], h: .05, tilt: -.016, off: .036 }] },
      { use: 'belt', off: role === 'artisan' ? .065 : .047, buckle: role === 'chronicler' ? null : 'gold', height: .036, studs: 8 },
      { use: 'hair', style: long ? 'long' : 'tousled', count: 85, length: .98, top: .18, bang: .2, fringe: .27,
        ...(role === 'oathkeeper' ? { beads: 'gold', tendrils: [[55,.18,1.2,.04,.12],[-55,.18,1.2,.04,.12],[65,.22,.82],[-65,.22,.88]] } : {}),
        beard: profile.beard && role !== 'oathkeeper' ? { style: 'full', length: .18 } : undefined },
      ...discipline(role),
    ],
  };
}
