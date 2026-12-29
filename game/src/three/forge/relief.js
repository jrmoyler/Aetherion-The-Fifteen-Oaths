// Cast fittings in the same indexed surface as the weapon. The blade profile, grip
// and striking points stay authoritative. Only close weapons carry applied relief.
import { Color } from 'three';
import { xf, plate, shard, ringOf, cyl, tube, lathe, box, animCode } from './geometry.js';

const FAMILIES = {
  // Cold silver / slate
  cold: { enamel: { color: new Color('#1f2c3d'), metal: .32, rough: .26 }, accent: { color: new Color('#c8d6e4'), metal: .88, rough: .24 } },
  // Blackened bronze / obsidian
  dark: { enamel: { color: new Color('#141018'), metal: .25, rough: .22 }, accent: { color: new Color('#8c5d3c'), metal: .82, rough: .36 } },
  // Burnished brass / gold
  gold: { enamel: { color: new Color('#2a2118'), metal: .30, rough: .30 }, accent: { color: new Color('#d9ab67'), metal: .84, rough: .30 } },
  // Gunmetal / titanium
  gun:  { enamel: { color: new Color('#18202c'), metal: .42, rough: .26 }, accent: { color: new Color('#9aa8b8'), metal: .92, rough: .22 } },
  // Antique verdigris / gilt
  gilt: { enamel: { color: new Color('#1a2b28'), metal: .28, rough: .30 }, accent: { color: new Color('#b59d5c'), metal: .78, rough: .34 } },
};
const ELEMENT_FAMILY = {
  frost: 'cold', wind: 'cold', water: 'cold',
  fire: 'dark', blood: 'dark', shadow: 'dark',
  light: 'gold', time: 'gold', earth: 'gold',
  tech: 'gun', storm: 'gun',
  nature: 'gilt', arcane: 'gilt', cosmic: 'gilt', poison: 'gilt',
};
export const reliefPalette = (element) => FAMILIES[ELEMENT_FAMILY[element] ?? 'gilt'];

const sides = [-1, 1];
const diamond = [[0, -1], [.75, -.16], [.58, .37], [0, 1.38], [-.58, .37], [-.75, -.16]];

// Hollow swept quillons with a raised collar, a dark bezel and a faceted stone.
// Curve direction and the distal split follow the original school silhouette.
export function crossguard(c, y, width, depth) {
  const { enamel, accent } = reliefPalette(c.element);
  const { guard } = c.style;
  const down = ['fangs', 'hooks', 'drops'].includes(guard);
  const angular = ['block', 'gear', 'fins', 'fork'].includes(guard);
  const lift = down ? -.28 : angular ? .09 : guard === 'horns' ? .42 : .27;
  const radius = width * .185;
  const wing = [[.05, -.035], [.26, -.03], [.47, lift * .4 - .06],
    [.62, lift], [.47, lift * .64], [.34, lift * .56], [.12, .055]];
  for (const k of sides) {
    c.add(plate(wing, .054, .008, 1), xf(0, y, 0, 0, 0, 0, k * width, width, depth * 8), c.trim);
    if (!c.fine) continue;
    // A second swept point leaves a notch open to the light between the tips.
    c.add(plate([[.04, 0], [.24, lift * .5], [.39, lift + .05], [.21, lift * .44 + .07], [.04, .12]], .038, .005, 1),
      xf(0, y, 0, 0, 0, 0, width * k, width, depth * 8), accent);
    for (const face of sides) {
      c.add(tube([[.09, .01], [.26, .013], [.44, lift * .45 - .016], [.53, lift * .7]].map(([x, h]) => [x * k * width, y + h * width, face * depth * .216]), .0018, 6, 4), null, c.inlay);
    }
  }
  c.add(plate(diamond, .88, .065, 1), xf(0, y, 0, 0, 0, 0, radius, radius * 1.25, depth * 1.45), accent);
  if (!c.fine) return;
  for (const face of sides) {
    c.add(plate(diamond, .2, .022, 1), xf(0, y, face * depth * .79, 0, 0, 0, radius * .84, radius, depth), enamel);
    c.add(shard(1), xf(0, y + radius * .065, face * depth * .91, 0, 0, 0, radius * .39, radius * .72, depth * .44), c.core);
  }
}

// Sculpted ricasso collar (habaki / rain-guard), tapered langets gripping the blade base,
// recessed enamel fuller band, and twin peened rivets on both faces. LOD 1 only.
export function ricassoCollar(c, y, width, thick) {
  if (!c.fine) return;
  const { enamel, accent } = reliefPalette(c.element);
  const collarH = Math.max(.016, width * .36);
  const collarW = width * 1.06;
  const collarT = Math.max(.014, thick * 1.42);
  // Beveled fuller collar seated cleanly against the guard
  c.add(plate([
    [-collarW * .5, 0], [collarW * .5, 0],
    [collarW * .44, collarH], [-collarW * .44, collarH],
  ], collarT, collarT * .22, 1), xf(0, y, 0), c.trim);
  // Recessed dark enamel band across the collar waist
  c.add(box(collarW * .94, collarH * .28, collarT * 1.04), xf(0, y + collarH * .48, 0), enamel);
  // Tapered langets gripping the blade base + twin peened rivets on each face
  const langetH = Math.max(.042, width * 1.15);
  const langet = [
    [-width * .32, 0], [width * .32, 0],
    [width * .26, langetH * .46], [0, langetH], [-width * .26, langetH * .46],
  ];
  const rR = Math.max(.0024, width * .052);
  for (const face of sides) {
    c.add(plate(langet, thick * .34, thick * .09, 1), xf(0, y + collarH * .5, face * (thick * .56)), accent);
    for (const k of sides) {
      c.add(shard(rR), xf(k * width * .16, y + collarH * .85 + langetH * .18, face * (thick * .74), 0, 0, 0, 1, 1, .65), accent);
    }
  }
}

// Sculpted raised cheek plates, forged socket straps, recessed enamel lozenge & core stone
// on both faces of the bearded axe head. LOD 1 only.
export function axeCheek(c) {
  if (!c.fine) return;
  const { enamel, accent } = reliefPalette(c.element);
  const cheek = [
    [.018, .585], [.082, .56], [.148, .592], [.162, .64],
    [.146, .688], [.082, .72], [.018, .695],
  ];
  for (const face of sides) {
    // Raised beveled cheek reinforcement plate
    c.add(plate(cheek, .009, .0024, 1), xf(0, 0, face * .012), accent);
    // Recessed dark enamel lozenge & faceted Oath core stone
    c.add(plate(diamond, .008, .0016, 1), xf(.094, .64, face * .018, 0, 0, 0, .036, .038, 1), enamel);
    c.add(shard(1), xf(.094, .642, face * .022, 0, 0, 0, .013, .022, .006), c.core);
    // Socket langet straps gripping the haft eye above & below the cheek
    for (const dir of sides) {
      const sy = .64 + dir * .082;
      c.add(plate([
        [-.022, -.016], [.046, -.012], [.058, 0], [.046, .012], [-.022, .016],
      ], .006, .0015, 1), xf(.01, sy, face * .022, 0, 0, dir * -.14), c.trim);
      c.add(shard(.0042), xf(.038, sy, face * .026, 0, 0, 0, 1, 1, .6), accent);
    }
  }
}

// Stepped peen nut, twisted collar ring, and bezel-set core gem for hilted weapons. LOD 1 only.
export function pommelFiligree(c, y, r = .026) {
  if (!c.fine) return;
  const { enamel, accent } = reliefPalette(c.element);
  // Twisted collar ring + thin inlay band where the grip meets the pommel
  c.add(ringOf(r * .74, r * .14, 5, 14), xf(0, y - r * .05, 0, Math.PI / 2), accent);
  c.add(ringOf(r * .84, r * .06, 4, 14), xf(0, y - r * .14, 0, Math.PI / 2), c.inlay);
  // Stepped turned peen nut capping the tang below the pommel
  const peenY = y - r * 1.48;
  c.add(lathe([
    [0, -r * .56], [r * .22, -r * .44], [r * .36, -r * .28],
    [r * .36, -r * .14], [r * .52, -r * .08], [r * .52, 0], [r * .3, 0],
  ], 10), xf(0, peenY, 0), accent);
  // Bezel-set core gem on both faces (skipped on spinning gear pommels to keep the wheel unobstructed)
  if (c.style.guard === 'gear') return;
  for (const face of sides) {
    c.add(plate(diamond, r * .16, r * .03, 1), xf(0, y - r * .86, face * r * .72, 0, 0, 0, r * .46, r * .48, 1), enamel);
    c.add(shard(1), xf(0, y - r * .84, face * r * .84, 0, 0, 0, r * .24, r * .38, r * .18), c.core);
  }
}

export function bowLimbs(c, k) {
  const { accent } = reliefPalette(c.element);
  // Recurved horn back, a pierced bridge to the riser, and nock bindings.
  const points = [[-.01, .07], [.05, .105], [.082, .19], [.069, .28],
    [.037, .37], [.007, .497], [-.015, .54], [.021, .33], [.028, .18]];
  c.add(plate(points, .022, .003), xf(0, 0, 0, 0, 0, 0, 1, k, 1), c.trim);
  if (!c.fine) return;
  for (const face of sides) {
    const line = [[.019, .11], [.055, .18], [.047, .28], [.019, .399]];
    c.add(tube(line.map(([x, y]) => [x, y * k, face * .011]), .003, 10, 5), null, c.inlay);
    c.add(shard(1), xf(.055, .18 * k, face * .011, 0, 0, .06 * k, .011, .028, .007), c.core);
  }
  for (const y of [.46, .488, .515]) c.add(cyl(.015, .015, .01, 10), xf(.004 + (.5 - y) * .18, y * k, 0, 0, 0, k * .22), accent);
}

export function shieldFace(c, pts, z) {
  const { enamel, accent } = reliefPalette(c.element);
  // A raised, folded rim follows the shield outline. Long and short ribs
  // alternate around a recessed compass rose with a long south point.
  const path = pts.map(([x, y]) => [x * .96, y * .96, z + .01]);
  c.add(tube([...path, path[0]], .011, c.seg(48, 16), c.fine ? 6 : 4), null, c.trim);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, length = i === 4 ? .386 : i % 2 ? .19 : .25;
    const tr = xf(0, 0, z + .018, 0, 0, a);
    c.add(plate([[-.031, .06], [0, length], [.031, .06]], .012, .002), tr, enamel);
    if (!c.fine) continue;
    c.add(plate([[-.019, .064], [0, length - .035], [.019, .064], [0, .088]], .008, .0015), xf(0, 0, z + .026, 0, 0, a), accent);
    c.add(shard(1), xf(-Math.sin(a) * .117, Math.cos(a) * .117, z + .031, 0, 0, a, .009, .021, .006), c.core);
  }
  if (c.fine) for (const [x, y] of path) c.add(shard(.008), xf(x, y, z + .021, 0, 0, Math.atan2(y, x)), accent);
}

export function reliquary(c, y, radius) {
  const { accent } = reliefPalette(c.element);
  // Keyed armillary with cardinal lancets and a smaller, counter-turning dial.
  const tilt = c.kind === 'staff' ? .24 : -.34;
  c.add(ringOf(radius, .006, 5, c.seg(32, 12)), xf(0, y, 0, 0, tilt), accent);
  if (!c.fine) return;
  c.add(ringOf(radius * .84, .003, 5, 32), xf(0, y, 0, 0, -.42), c.inlay, [0, y, 0, animCode(1, -.45)]);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 6, r = (i % 3 ? 1 : 1.14) * radius;
    c.add(shard(1), xf(0, y, 0, 0, tilt, a).multiply(xf(0, r, 0, 0, 0, 0, .009, i % 3 ? .012 : .038, .008)), i % 3 ? c.trim : c.core);
  }
}

/** A smith's head: two eight-sided faces with worn chamfers, drawn in to a waist around the eye. Lies along x. */
export function forgedHead() {
  const g = lathe([[0, -.132], [.05, -.132], [.059, -.124], [.064, -.098], [.061, -.082], [.044, -.058], [.04, -.03], [.046, 0], [.04, .03], [.044, .058], [.061, .082], [.064, .098], [.059, .124], [.05, .132], [0, .132]], 8);
  const flat = g.toNonIndexed(); g.dispose(); flat.rotateY(Math.PI / 8); flat.rotateZ(Math.PI / 2); flat.scale(1, 1.06, .96); flat.computeVertexNormals(); return flat;
}
export function hammerHead(c) {
  const { enamel, accent } = reliefPalette(c.element);
  // A cheek plate with one inlaid rune on each side, held by a collar that runs down the haft.
  for (const face of sides) {
    c.add(plate([[-.03, -.05], [.03, -.05], [.038, 0], [.026, .046], [-.026, .046], [-.038, 0]], .012, .003), xf(0, .82, face * .046), accent);
    c.add(shard(1), xf(0, .82, face * .052, 0, 0, 0, .012, .027, .007), c.core);
    if (!c.fine) continue;
    c.add(ringOf(.0595, .0042, 5, 8), xf(face * .094, .82, 0, Math.PI / 8, Math.PI / 2), accent);
    c.add(tube([[-.02, -.03, 0], [-.024, 0, 0], [-.016, .03, 0]], .0015, 8, 4), xf(0, .82, face * .053), enamel);
    c.add(tube([[.02, -.03, 0], [.024, 0, 0], [.016, .03, 0]], .0015, 8, 4), xf(0, .82, face * .053), enamel);
    for (const k of sides) c.add(shard(.004), xf(0, .82 + k * .04, face * .053), accent);
  }
  c.add(cyl(.027, .031, .03, 8), xf(0, .768, 0), accent);
  if (c.fine) c.add(lathe([[0, .022], [.012, .02], [.021, .01], [.024, 0]], 8), xf(0, .866, 0), accent);
}

// Long shafts read as continuous poles from the play camera. Break the
// silhouette just below the head with a flared ferrule and braided tension wire.
export function ferrule(c, y, radius) {
  const { enamel, accent } = reliefPalette(c.element);
  const profile = [[.95, -.12], [1.32, -.109], [1.1, -.103], [1.16, -.05], [1.85, -.026], [1.87, -.015], [1.3, 0], [.84, 0]];
  c.add(lathe(profile.map(([r, h]) => [r * radius, h]), c.seg(12, 6)), xf(0, y, 0), accent);
  if (!c.fine) return;
  for (const k of sides) {
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, a = k * Math.PI * t * 4;
      points.push([Math.cos(a) * radius * 1.17, y - .105 + .055 * t, Math.sin(a) * radius * 1.17]);
    }
    c.add(tube(points, .00175, 24, 4), null, k > 0 ? c.inlay : enamel);
  }
  c.add(cyl(radius * 1.93, radius * 1.93, .005, 12), xf(0, y - .02, 0), enamel);
}

export function lashLinks(c, path) {
  const { accent } = reliefPalette(c.element);
  for (let i = 1; i < path.length - 1; i++) {
    const [x, y, z] = path[i], a = path[i - 1], b = path[i + 1];
    const angle = Math.atan2(a[0] - b[0], b[1] - a[1]);
    const tr = xf(x, y, z, 0, 0, angle);
    c.add(cyl(.013, .009, .052, 6), tr, accent);
    if (c.fine) for (const k of sides) {
      c.add(shard(1), tr.clone().multiply(xf(k * .012, 0, 0, 0, 0, k * .59, .006, .026, .007)), c.core);
    }
  }
}
