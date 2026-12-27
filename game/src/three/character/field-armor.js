// The common robe is an open field tabard. The common cuirass is a leather
// harness with overlapping plates. Both are cut over the hero's oath costume.
import { Color } from 'three';
import { buildCostume } from './sheets/costume.js';
import { B } from './sheets/builders-b.js';
import { dome, MAT, TAU } from './sheets/kernel.js';

const shoulderPath = [
  { th: -68, y: 'shoulder', off: .021 },
  { th: -32, y: 'chest', off: .031 },
  { th: 18, y: 'ribs', off: .034 },
  { th: 68, y: 'belt', off: .031 },
  { th: 118, y: 'belt', off: .031 },
  { th: 168, y: 'ribs', off: .034 },
  { th: 219, y: 'chest', off: .031 },
  { th: 256, y: 'shoulder', off: .021 },
];

// Three individually crowned leaves follow the baldric from ribs to shoulder.
// Their rolled rims and rivet heads are separate geometry in the same draw.
function brigandine(c, { mage }) {
  const { trunk, k } = c.form;
  const field = c.pal('plate'), trim = c.pal('edging');
  const patina = [.53, .30, 8], edge = [.46, .38, 8];
  for (let row = 0; row < 3; row++) {
    const y = trunk.Y.chest + (row - 1.6) * .036 * k;
    const angle = (-20 - 12 * row) * Math.PI / 180;
    const width = (.055 + .009 * row) * k * (mage ? .88 : 1);
    const height = (.025 + .003 * row) * k;
    const radius = trunk.rho(y, angle);
    const at = (x, h, lift) => trunk.at(y + h - .24 * x,
      angle + (x - .18 * h) / radius, (.040 + .002 * row) * k + lift);
    const rings = [[0, .008], [.38, .007], [.74, .005], [.90, .003],
      [.95, .004], [1, .002], [1, -.002]];
    const inside = c.rig.J.spine2;
    for (const [first, last, color, mat] of [[0, 3, field, patina], [3, 6, trim, edge]]) {
      c.bag.grid(26, last - first, (u, v) => {
        const [r, lift] = rings[first + Math.round((last - first) * v)];
        const a = u * TAU, sn = Math.sin(a), cs = Math.cos(a);
        const x = cs * width * r * (.93 + .07 * sn);
        // The outer corners turn up and the lower edge falls to a shallow point.
        const h = height * r * (sn + .30 * cs * cs - .13 * Math.max(0, -sn) ** 5);
        const p = at(x, h, lift * k);
        return { p, skin: trunk.skin(p) };
      }, { closeU: true, color, mat, inside });
    }
    for (const side of [-1, 1]) {
      const mount = (p) => at(side * width * .70 + p.x, .001 * k + p.y, .0055 * k + p.z);
      c.bag.solid(dome(.0038 * k, .0022 * k, 8), mount, (p) => trunk.skin(p), trim, MAT.brass);
    }
  }
}

// The cloth and metal of each make, from plain to legendary. The first make takes the hero's own colours.
const MAKES = [null, null, { field: '#3d5266', edging: '#a9b4bd' }, { field: '#3f5a3a', edging: '#b98d4f' }, { field: '#4a2f5e', edging: '#c9b27a' }, { field: '#6a2430', edging: '#dcb75e' }];

/** family: robe (a tabard in panels), chest (leather and plates) or sash (one band and a belt, for "keep Oath look"). */
export function buildFieldArmor(hero, family, rig, make = 1) {
  const mage = hero.id.endsWith('-sorcerer');
  const tones = hero.palette;
  const palette = {
    field: tones.cloth ?? tones.leather ?? '#56524e',
    binding: tones.leatherDark ?? tones.leather ?? '#4c4039',
    edging: tones.gold ?? tones.copper ?? tones.brass ?? tones.piping ?? '#978267',
    plate: tones.ivoryShade ?? tones.steel ?? tones.ceramic ?? '#8a8275',
  };
  // Dyed for the hero who wears it: the make's colour over the Oath's own cloth, so a find belongs to the costume.
  const own = palette.field; Object.assign(palette, MAKES[make]);
  if (MAKES[make]) palette.field = `#${new Color(own).lerp(new Color(palette.field), .5).getHexString()}`;
  const fine = family === 'robe' && make > 2, cloth = family !== 'chest';
  const parts = [
    { use: 'b.strip', path: shoulderPath, closed: true, width: family === 'sash' ? .044 : mage ? .073 : .053,
      color: cloth ? 'field' : 'binding', mat: cloth ? 'cloth' : 'leather',
      thick: .005, border: 'edging', studs: cloth ? 0 : 5, stud: 'edging' },
  ];
  if (family === 'robe') {
    // Leave the sword side open. The longer caster's back panel swings from
    // the pelvis and has the same leg-clearance response as the base clothing.
    const panel = (at, width, skew, bottom) => parts.push({ use: 'b.hang', at, top: ['belt', .020], bottom, width, point: .045, skew,
      flare: mage ? 1.28 : 1.10, lean: mage ? .028 : .012, off: .038, thick: .004,
      color: 'field', border: 'edging', borderWidth: fine ? .006 : .004, stripe: { color: 'binding', n: 2, width: .08 } });
    const low = mage ? .51 : .78, wide = mage ? .077 : .051;
    if (fine) {   // a surcoat: a matched pair in front, one broad fall behind
      for (const side of [-1, 1]) panel(side * 30, [.05, wide], side * -.12, low);
      panel(180, [.085, mage ? .125 : .1], 0, mage ? .46 : .68);
    } else for (const at of [50, 148]) panel(at, [.045, wide], at === 50 ? -.38 : .30, low);
  } else if (family === 'chest') {
    parts.push({ use: 'brigandine', mage });
  }
  parts.push({ use: 'belt', y: 'belt', rise: .013, tilt: -.015, height: .033,
    buckleSize: [.021, .016], at: 58, off: .039, color: 'binding', buckle: 'edging', keepers: [28, 85, 150] });
  return buildCostume({ ...hero, palette, parts, builders: { ...B, brigandine } }, rig, 'medium');
}
