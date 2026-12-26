import {
  BoxGeometry,
  IcosahedronGeometry,
  Group,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  SphereGeometry,
} from 'three';
import { platformAt } from './WorldDomains.js';

export const DOMAIN_PALETTES = {
  'the-inverted-expanse': ['#f9ebff', '#d6a0ea', '#825dba', '#382c56'],
  'the-endless-dusk': ['#b89aff', '#7749bc', '#241342', '#0b081c'],
  'the-hollow-frontier': ['#e4d6ff', '#9356de', '#301956', '#0e061f'],
  // Arterial blood: bright oxygenated rim, saturated body, clotted deep tone.
  'the-crimson-biome': ['#ff9ca5', '#ae1839', '#7e1027', '#2b0710'],
  'leyline-dominion': ['#ffeeaf', '#e8ad68', '#a15a88', '#3d3053'],
  'unreliable-reality': ['#e9ffed', '#72decb', '#7b83d2', '#40375f'],
  'epoch-overlap': ['#fff0d1', '#d2ae77', '#578e91', '#343d49'],
  'kinetic-landscape': ['#ffe8ab', '#f2b369', '#a15841', '#3b343b'],
  'nanoforge-territory': ['#e8fff7', '#89ffe4', '#398796', '#253541'],
  'bastion-geometry': ['#deedff', '#95c5f0', '#6477a6', '#283754'],
};
const tau = 2 * Math.PI;
const sample = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / (n - 1)));
const arc = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

// Each landmark is baked only once into a single draw. Its base lies on the collider.
export function sculptDomain(style, variant, { add, lathe, hoop, blade, pipe }) {
  const [lit, mid, metal, base] = DOMAIN_PALETTES[style];
  const block = (p, scale, colour = base, roll = [0, 0, 0]) =>
    add(new BoxGeometry(1, 1, 1), colour, p, scale, roll);
  const gem = (p, scale, colour) =>
    add(new IcosahedronGeometry(1, 0), colour, p, scale, [0.1, 0.35 * variant, 0.13]);
  const foot = () =>
    lathe(
      [
        [0.88, 0],
        [0.94, 0.09],
        [0.84, 0.18],
        [0.64, 0.23],
        [0.55, 0.39],
      ],
      base,
    );
  const loop = (radius, y, c, tilt = 0) => hoop(radius, 0.042, c, [0, y, 0], [Math.PI / 2 + tilt, 0, 0]);
  switch (style) {
    case 'the-inverted-expanse':
      foot();
      for (let j = 0; j < 4; j++) {
        const a = (j * tau) / 4;
        pipe([arc(a, 0.86, 0.11), arc(a, 0.66, 0.35), arc(a, 0.81, 0.68)], 0.075, metal);
        gem(arc(a, 0.78, 0.78), [0.12, 0.22, 0.12], mid);
      }
      lathe(
        [
          [0.02, 0.55],
          [0.24, 0.94],
          [0.54, 1.18],
          [0.78, 1.5],
          [0.66, 1.75],
          [0.41, 1.8],
        ],
        metal,
      );
      for (const [r, y] of [
        [0.34, 1.0],
        [0.61, 1.29],
        [0.82, 1.56],
      ])
        loop(r, y, mid);
      gem([0, 2.03, 0], [0.44, 0.48, 0.44], lit);
      loop(0.65, 2.01, mid, 1.08);
      break;
    case 'the-endless-dusk':
      foot();
      for (const side of [-1, 1]) {
        const points = sample(13, (t) => [
          side * (0.16 + 0.74 * Math.sin(t * Math.PI * 0.87)),
          0.23 + 2.2 * t,
          0.22 * Math.sin(t * 4),
        ]);
        blade(points, 0.36, metal, side * 0.5);
        pipe(points, 0.058, mid);
      }
      gem([0, 1.52, 0], [0.46, 0.48, 0.19], base);
      hoop(0.48, 0.07, lit, [0, 1.52, 0], [0, 0.32, 0]);
      // Ink pooling: black tendrils crawl out of the foot and climb, so the dusk reads as spilled darkness.
      for (let k = 0; k < 7; k++) {
        const a = (k * tau) / 7 + 0.3;
        pipe([arc(a, 1.02, 0.04), arc(a, 0.76, 0.34), arc(a + 0.5, 0.52, 0.8 + 0.34 * (k % 3)), arc(a + 0.9, 0.3, 1.25 + 0.3 * (k % 2))], 0.055, base);
      }
      gem([0, 0.34, 0], [0.82, 0.3, 0.82], base);
      break;
    case 'the-hollow-frontier':
      for (let j = 0; j < 5; j++) {
        const y = 0.3 + j * 0.38,
          x = (j % 2 ? -0.13 : 0.14) * (variant ? 1 : -1);
        block([x, y, 0], [1.46, 0.32, 0.75], metal, [0, j * 0.13, 0]);
        block([x, y + 0.17, 0.02], [1.48, 0.035, 0.77], mid, [0, j * 0.13, 0]);
      }
      block([-0.57, 1.24, 0.4], [0.19, 2.05, 0.2], base);
      block([0.58, 1.39, 0.42], [0.08, 2.14, 0.13], lit);
      gem([0.3, 2.34, 0], [0.27, 0.49, 0.2], mid);
      // A tear in the frontier: a tall black slit with a bright lip, as if the stack were cut through.
      gem([0, 1.3, 0.1], [0.11, 1.5, 0.09], base);
      gem([-0.17, 1.3, 0.1], [0.028, 1.35, 0.03], lit);
      gem([0.17, 1.3, 0.1], [0.028, 1.35, 0.03], lit);
      gem([0, 0.18, 0.1], [0.62, 0.05, 0.4], base);
      break;
    case 'the-crimson-biome': {
      // A living arterial growth, not a crystal: a pooled foot, tapering vessels
      // with varicose swellings, cross-linking capillaries and a drip hanging
      // from every tip. The tallest vessel ends in a beating, glossy heart-bulb.
      const bulb = (p, scale, colour) => add(new SphereGeometry(1, 14, 10), colour, p, scale, [0, 0, 0]);
      lathe(
        [
          [1.06, 0],
          [1.02, 0.07],
          [0.86, 0.15],
          [0.62, 0.2],
          [0.42, 0.26],
        ],
        base,
      );
      const tips = [];
      for (let j = 0; j < 8; j++) {
        const a = j * 2.399,
          d = j ? 0.5 : 0,
          h = j ? 0.95 + 0.5 * Math.sin(a * 3) : 2.2;
        const lean = j ? 0.22 : 0.08;
        const trunk = [arc(a, 0.98, 0.06), arc(a, 0.62, 0.3), arc(a, d + 0.3, h * 0.45)];
        const stem = [arc(a, d + 0.3, h * 0.45), arc(a + lean, d + 0.12, h * 0.78), arc(a + 2 * lean, d, h)];
        pipe(trunk, 0.16, j % 3 ? base : metal);
        pipe(stem, 0.1, j % 3 ? metal : mid);
        bulb(arc(a, 0.62, 0.32), [0.23, 0.2, 0.23], metal);
        bulb(arc(a, d + 0.3, h * 0.47), [0.2, 0.17, 0.2], base);
        const tip = arc(a + 2 * lean, d, h);
        tips.push(tip);
        // The drip: a bead gathering on the tip and the strand under it.
        pipe([[tip[0], tip[1] - 0.02, tip[2]], [tip[0], tip[1] - 0.17, tip[2]]], 0.03, lit);
        bulb([tip[0], tip[1] - 0.24, tip[2]], [0.065, 0.1, 0.065], lit);
        if (j === 0) {
          bulb([tip[0], tip[1] + 0.18, tip[2]], [0.34, 0.46, 0.3], metal);
          bulb([tip[0] - 0.08, tip[1] + 0.3, tip[2] + 0.1], [0.12, 0.14, 0.09], lit);
          pipe([arc(0.6, 0.1, h + 0.5), arc(0.9, 0.4, h + 0.85), arc(1.4, 0.55, h + 0.62)], 0.07, metal);
        }
      }
      // Capillary bridges tie the outer vessels together.
      for (let j = 1; j < 8; j++) {
        const A = tips[j],
          B = tips[j === 7 ? 1 : j + 1];
        pipe([[A[0], A[1] * 0.62, A[2]], [(A[0] + B[0]) / 2, A[1] * 0.5 + 0.1, (A[2] + B[2]) / 2], [B[0], B[1] * 0.62, B[2]]], 0.028, mid);
      }
      break;
    }
    case 'leyline-dominion':
      foot();
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3;
        blade(
          [arc(a, 0.73, 0.14), arc(a, 0.53, 0.91), arc(a, 0.74, 1.74), arc(a, 0.31, 2.28)],
          0.3,
          metal,
          a,
        );
        pipe([arc(a, 0.74, 0.16), arc(a, 0.55, 0.91), arc(a, 0.77, 1.74), arc(a, 0.31, 2.28)], 0.035, mid);
      }
      gem([0, 1.48, 0], [0.36, 0.71, 0.36], mid);
      loop(0.49, 1.48, lit, 0.37);
      break;
    case 'unreliable-reality':
      for (let j = 0; j < 3; j++) {
        const z = (j - 1) * 0.23,
          angle = (j - 1) * 0.16;
        const path = [
          [-0.83, 0.12, z],
          [0.04, 2.15 + j * 0.13, z],
          [0.87, 0.12, z],
          [-0.83, 0.12, z],
        ];
        for (let k = 0; k < 3; k++) {
          const [a, b] = [path[k], path[k + 1]],
            dx = b[0] - a[0],
            dy = b[1] - a[1];
          block(
            [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z],
            [0.13, Math.hypot(dx, dy), 0.11],
            j === 1 ? lit : j === 2 ? mid : metal,
            [0, angle, -Math.atan2(dx, dy)],
          );
        }
      }
      // Mirror panes stand inside the frame: the same room, seen twice and wrongly.
      for (const [x, y, ry, rz, w] of [[-0.3, 0.95, 0.5, 0.12, 0.62], [0.32, 1.1, -0.45, -0.1, 0.7], [0, 0.78, 0, 0, 0.52]])
        block([x, y, 0.1], [w, 1.15, 0.035], lit, [0, ry, rz]);
      break;
    case 'epoch-overlap':
      foot();
      lathe(
        [
          [0.64, 0.32],
          [0.66, 0.44],
          [0.5, 0.56],
          [0.1, 1.2],
          [0.51, 1.91],
          [0.68, 2.01],
          [0.65, 2.15],
        ],
        metal,
      );
      lathe(
        [
          [0.45, 0.52],
          [0.05, 1.18],
          [0.03, 1.36],
          [0.33, 1.8],
        ],
        mid,
      );
      for (let k = 0; k < 4; k++) {
        const a = (tau * k) / 4;
        pipe([arc(a, 0.63, 0.36), arc(a + 0.18, 0.68, 1.17), arc(a, 0.63, 2.09)], 0.058, lit);
      }
      loop(0.84, 1.2, mid, 0.78);
      loop(0.76, 1.2, lit, -0.61);
      break;
    case 'kinetic-landscape':
      block([0, 0.2, 0], [1.32, 0.4, 1.4], base);
      for (let k = 0; k < 6; k++) {
        const y = 0.46 + k * 0.25;
        block([0, y, k * 0.055], [1.31, 0.13, 0.65], metal, [0.22, 0, 0]);
        block([0, y + 0.02, 0.4 + k * 0.055], [1.3, 0.07, 0.08], k % 2 ? mid : lit);
      }
      for (const side of [-1, 1])
        pipe(
          [
            [side * 0.64, 0.17, -0.48],
            [side * 0.69, 0.99, 0.02],
            [side * 0.66, 1.91, 0.58],
          ],
          0.095,
          base,
        );
      break;
    case 'nanoforge-territory':
      block([0, 0.24, 0], [1.4, 0.48, 1.36], base);
      for (const side of [-1, 1]) {
        const path = [
          [side * 0.5, 0.35, 0],
          [side * 0.69, 0.99, 0.15],
          [side * 0.4, 1.56, -0.15],
          [side * 0.29, 1.82, 0.03],
        ];
        pipe(path, 0.15, metal);
        for (const point of path.slice(1, -1)) gem(point, [0.25, 0.24, 0.24], mid);
      }
      block([0, 1.72, 0.06], [0.72, 0.47, 0.68], metal);
      for (let k = 0; k < 4; k++) block([-0.21 + k * 0.14, 1.76, 0.41], [0.065, 0.22, 0.1], lit);
      break;
    case 'bastion-geometry': {
      const gunmetal = '#283e52',
        copper = '#ce9a60',
        ceramic = '#94abc0',
        enamel = '#496878';
      const height = variant === 2 ? 1.8 : 2.15;
      const drum = (low, high, y, h, colour) => add(new CylinderGeometry(high, low, h, 8), colour, [0, y, 0]);
      drum(0.91, 0.84, 0.095, 0.19, gunmetal);
      drum(0.86, 0.68, 0.28, 0.17, ceramic);
      drum(0.65, 0.48, height * 0.5, height * 0.69, gunmetal);
      drum(0.62, 0.77, height * 0.8, 0.15, copper);
      drum(0.77, 0.57, height * 0.87, 0.16, ceramic);
      const escutcheon = new Shape();
      escutcheon.moveTo(0, -0.51);
      escutcheon.lineTo(-0.32, -0.16);
      escutcheon.lineTo(-0.31, 0.31);
      escutcheon.lineTo(-0.19, 0.44);
      escutcheon.lineTo(0.19, 0.44);
      escutcheon.lineTo(0.31, 0.31);
      escutcheon.lineTo(0.32, -0.16);
      escutcheon.closePath();
      for (let k = 0; k < 4; k++) {
        const a = (k * tau) / 4 + Math.PI / 8,
          sx = Math.sin(a),
          cz = Math.cos(a);
        const face = (radius, y, scale, colour) => {
          add(
            new ExtrudeGeometry(escutcheon, {
              depth: 0.088,
              bevelEnabled: true,
              bevelSize: 0.026,
              bevelThickness: 0.026,
              bevelSegments: 2,
            }),
            colour,
            [sx * radius, y, cz * radius],
            [scale, scale * height * 0.65, 1],
            [0, a, 0],
          );
        };
        face(0.47, height * 0.52, 1.25, copper);
        face(0.57, height * 0.54, 1.02, enamel);
        face(0.67, height * 0.57, 0.64, gunmetal);
        gem([sx * 0.72, height * 0.58, cz * 0.72], [0.11, 0.2, 0.1], mid);
        const bracket = [
          [sx * 0.89, 0.05, cz * 0.89],
          [sx * 0.73, 0.32, cz * 0.73],
          [sx * 0.69, 0.79, cz * 0.69],
          [sx * 0.52, height * 0.85, cz * 0.52],
          [sx * 0.68, height + 0.11, cz * 0.68],
        ];
        pipe(bracket, 0.074, ceramic);
        pipe(
          bracket.map(([x, y, z]) => [x * 0.96, y, z * 0.96]),
          0.033,
          mid,
        );
        blade(bracket, 0.16, gunmetal, a);
        gem([sx * 0.64, height * 0.91, cz * 0.64], [0.1, 0.185, 0.1], copper);
      }
      gem([0, height * 0.98, 0], [0.24, 0.42, 0.24], mid);
      loop(0.48, height * 0.87, copper);
      break;
    }
  }
}

export function domainLines(style, ribbon) {
  if (!Object.hasOwn(DOMAIN_PALETTES, style)) return false;
  const polar = (n, fn, w = 0.018) =>
    ribbon(
      sample(n, (t) => {
        const [r, a] = fn(t);
        return [r * Math.cos(a), r * Math.sin(a)];
      }),
      w,
    );
  const line = (a, b, w = 0.016) =>
    ribbon(
      sample(12, (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]),
      w,
    );
  if (style === 'the-inverted-expanse') {
    for (let k = 0; k < 5; k++) polar(32, (t) => [0.09 + 0.73 * t, (k * tau) / 5 - 2.7 * t]);
  } else if (style === 'the-endless-dusk') {
    for (const side of [-1, 1])
      for (let k = 0; k < 3; k++)
        ribbon(
          sample(32, (t) => [
            side * 0.414 + (0.14 + k * 0.06) * Math.cos(t * tau),
            (0.14 + k * 0.06) * Math.sin(t * tau),
          ]),
          0.013,
        );
  } else if (style === 'the-hollow-frontier') {
    for (let k = 0; k < 7; k++) {
      const y = (k - 3) * 0.2;
      line([-0.77 + Math.abs(y) * 0.3, y], [-0.18, y + 0.04]);
      line([0.18, y - 0.04], [0.76 - Math.abs(y) * 0.3, y]);
    }
  } else if (style === 'the-crimson-biome') {
    for (let k = 0; k < 6; k++) {
      polar(23, (t) => [0.1 + t * 0.68, (tau * k) / 6 + 0.22 * Math.sin(t * 6)], .026);
      for (const sign of [-1, 1])
        polar(8, (t) => [0.4 + 0.19 * t, (tau * k) / 6 + 0.075 + sign * 0.36 * t], 0.018);
    }
  } else if (style === 'leyline-dominion') {
    // Arcane ground: collar rings, a counter-set heptagram, scribed rune ticks and a leyline cross.
    for (const r of [0.82, 0.56, 0.3]) polar(33, (t) => [r, t * tau], r > 0.8 ? 0.024 : 0.016);
    for (let k = 0; k < 7; k++) {
      const a0 = (k * tau) / 7 + 0.2,
        a1 = ((k + 3) * tau) / 7 + 0.2;
      line([0.74 * Math.cos(a0), 0.74 * Math.sin(a0)], [0.74 * Math.cos(a1), 0.74 * Math.sin(a1)], 0.014);
    }
    for (let k = 0; k < 24; k++) {
      const a = (k * tau) / 24,
        up = k % 3 === 0;
      polar(3, (t) => [0.6 + (up ? 0.14 : 0.07) * t, a + (k % 2 ? 0.045 * t : 0)], 0.012);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4;
      line([0.3 * Math.cos(a), 0.3 * Math.sin(a)], [0.56 * Math.cos(a + 0.4), 0.56 * Math.sin(a + 0.4)], 0.014);
    }
  } else if (style === 'unreliable-reality') {
    for (let i = 0; i < 4; i++) {
      const r = 0.22 + i * 0.16;
      for (let k = 0; k < 3; k++)
        line(
          [r * Math.cos((k * tau) / 3), r * Math.sin((k * tau) / 3)],
          [r * Math.cos(((k + 1) * tau) / 3), r * Math.sin(((k + 1) * tau) / 3)],
        );
    }
  } else if (style === 'epoch-overlap') {
    for (let k = 0; k < 16; k++) {
      const a = (k * tau) / 16;
      polar(6, (t) => [0.79 - (k % 4 ? 0.1 : 0.22) * t, a]);
    }
    ribbon(
      sample(61, (t) => [0.34 * Math.sin(t * tau), 0.51 * Math.sin(t * tau * 2)]),
      0.021,
    );
  } else if (style === 'kinetic-landscape') {
    for (let k = 0; k < 5; k++) {
      const y = (k - 2) * 0.25;
      line([-0.49, y - 0.13], [0, y + 0.1]);
      line([0, y + 0.1], [0.49, y - 0.13]);
    }
  } else if (style === 'nanoforge-territory') {
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const x = side * (0.2 + j * 0.13);
        ribbon(
          [
            [x, -0.52],
            [x, 0.08],
            [x + side * 0.11, 0.19],
            [x + side * 0.11, 0.43],
          ],
          0.018,
        );
      }
  } else {
    for (let j = 0; j < 6; j++) {
      const y = (j - 2.5) * 0.21;
      line([-0.28, y], [0.28, y]);
    }
    for (const x of [-0.3, 0.3]) line([x, -0.78], [x, 0.78]);
  }
  return true;
}

// Each armour tile follows the same two ramps and level bridge as the movement
// surface. The inset faces share a baked mesh with their bevels, clips and ribs.
function bastionSpan() {
  const vertices = [],
    colours = [],
    tint = new Color();
  const height = (z) => Math.max(0, Math.min(0.75, ((3.65 - Math.abs(z)) * 0.75) / 1.45));
  const face = (a, b, c, colour) => {
    vertices.push(...a, ...b, ...c);
    tint.set(colour);
    for (let k = 0; k < 3; k++) colours.push(tint.r, tint.g, tint.b);
  };
  function panel(points, offset, colour, edge, thickness = 0.045) {
    const top = points.map(([x, z]) => [x, height(z) + offset, z]);
    const center = top.reduce((c, v) => c.map((val, k) => val + v[k] / top.length), [0, 0, 0]);
    for (let k = 0; k < top.length; k++) {
      const a = top[k],
        b = top[(k + 1) % top.length];
      face(center, b, a, colour);
      const l = [a[0], Math.max(0, a[1] - thickness), a[2]],
        r = [b[0], Math.max(0, b[1] - thickness), b[2]];
      face(a, b, l, edge);
      face(l, b, r, edge);
    }
  }
  function chamfer(x, z, width, length, cut, offset, top, edge, h = 0.05) {
    const w = width / 2,
      l = length / 2,
      c = Math.min(cut, w * 0.48, l * 0.48);
    panel(
      [
        [-w + c, -l],
        [w - c, -l],
        [w, -l + c],
        [w, l - c],
        [w - c, l],
        [-w + c, l],
        [-w, l - c],
        [-w, -l + c],
      ].map(([sx, sz]) => [sx + x, sz + z]),
      offset,
      top,
      edge,
      h,
    );
  }
  const edges = [-3.65, -3.16, -2.68, -2.2, -1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65, 2.2, 2.68, 3.16, 3.65];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i],
      hi = edges[i + 1],
      z = (lo + hi) / 2,
      length = hi - lo;
    chamfer(0, z, 2.12, length + 0.004, 0.022, -0.02, '#202c3c', '#162635', 0.3);
    for (const side of [-1, 1]) {
      chamfer(side * 0.47, z, 0.88, length - 0.032, 0.075, 0.001, i % 2 ? '#536776' : '#697c89', '#28313d');
      chamfer(side * 0.46, z, 0.67, length - 0.118, 0.068, 0.011, i % 2 ? '#3e5464' : '#465e70', '#202f3f');
      // A raised centre keel and transverse tread ribs give the incline depth.
      panel(
        [
          [side * 0.15, z + 0.07],
          [side * 0.73, z - 0.09],
          [side * 0.76, z - 0.038],
          [side * 0.17, z + 0.125],
        ],
        0.022,
        '#a6a7a0',
        '#3c4141',
        0.021,
      );
      chamfer(side * 0.965, z, 0.15, length - 0.012, 0.025, 0.053, '#545961', '#2b3540', 0.11);
      chamfer(
        side * 0.965,
        z,
        0.062,
        length * 0.55,
        0.016,
        0.062,
        i % 3 ? '#d2a575' : '#a4d8e3',
        '#373e46',
        0.025,
      );
      if (i % 2 === 0) chamfer(side * 0.79, z - 0.14, 0.065, 0.073, 0.02, 0.027, '#ba9468', '#414751');
    }
    chamfer(0, z, 0.12, length - 0.035, 0.024, 0.018, '#998461', '#293443');
    chamfer(0, z, 0.031, length * 0.54, 0.007, 0.023, '#d6d7be', '#4e5559');
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function addDomainDeck(v, g, data, p, accent) {
  const deck = new Group();
  deck.rotation.y = Math.atan2(data.direction[0], data.direction[2]);
  deck.name = 'domain-deck:' + p.element;
  g.add(deck);
  const slab = (parent, x, y, z, w, h, d, mat) => v.mesh('box', mat, parent, x, y, z, w, h, d);
  const plate = (z, length, width, height, mat = accent) => {
    const group = new Group();
    deck.add(group);
    group.position.z = z;
    slab(group, 0, height / 2, 0, width * 2, height, length * 2, 'iron');
    for (const side of [-1, 1])
      slab(group, side * (width - 0.05), height + 0.008, 0, 0.055, 0.018, length * 2, mat);
    for (let k = 0; k < 7; k++)
      slab(group, 0, height + 0.006, ((k - 3) * length) / 3.5, width * 1.85, 0.011, 0.021, 'bronze');
    return group;
  };
  switch (p.element) {
    case 'force': {
      const key = 'bastion-armoured-span';
      if (!v.geo[key]) {
        v.geo[key] = bastionSpan();
        v.resources.push(v.geo[key]);
      }
      const bridge = v.mesh(key, 'expedition-sculpture', deck);
      bridge.name = key;
      break;
    }
    case 'motion':
      plate(0, 0.72, 1.04, 0.4).userData.domainMotion = 'shuttle';
      break;
    case 'time': {
      const bridge = plate(0, 2.2, 1.15, 0.52);
      bridge.userData.phaseRegion = data;
      break;
    }
    case 'tech':
      plate(0, 1.02, 1.35, 0.27);
      break;
    case 'shadow':
      for (const side of [-1, 1])
        for (const r of [0.36, 0.63]) {
          const ring = v.ring(deck, accent, r, 0.06);
          ring.position.x = side * 1.8;
        }
      break;
    default:
      break;
  }
}

export function animateDomainNode(node, age) {
  if (node.userData.domainMotion === 'shuttle') node.position.z = platformAt(age);
  if (node.userData.phaseRegion) node.visible = !node.userData.phaseRegion.restored;
}

// At payoff, trace the actual origins and contacts. This keeps the direction of
// a shove, the terminals of a traversal and the recipient of a transfer visible.
export function addDomainContact(v, g, c, p, paint) {
  const targets = (c.domainFocus ?? []).map((q) => [
    q[0] - c.position[0],
    q[1] - c.position[1],
    q[2] - c.position[2],
  ]);
  const [dx, , dz] = c.direction;
  const local = (side, y, fore) => [side * dz + fore * dx, y, fore * dz - side * dx];
  const bar = (a, b, w, mat = paint) => {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      length = Math.hypot(x, y, z);
    if (length < 0.001) return;
    const beam = v.mesh('box', mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, w, length);
    beam.rotation.order = 'YXZ';
    beam.rotation.y = Math.atan2(x, z);
    beam.rotation.x = -Math.asin(y / length);
    beam.castShadow = false;
  };
  const track = (a, b, arch, curve, w) => {
    let from = a;
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12,
        wave = Math.sin(t * Math.PI),
        t2 = wave * curve;
      const to = [
        a[0] + t * (b[0] - a[0]) + (t2 * (b[2] - a[2])) / len,
        a[1] + (b[1] - a[1]) * t + arch * wave,
        a[2] + t * (b[2] - a[2]) - (t2 * (b[0] - a[0])) / len,
      ];
      bar(from, to, w * (0.65 + 0.35 * wave));
      from = to;
    }
  };
  const hoop = (point, radius, tilt) => {
    const ring = v.ring(g, paint, radius, point[1]);
    ring.position.set(...point);
    ring.rotation.x = tilt;
    ring.castShadow = false;
  };
  const raised = (q, y) => [q[0], q[1] + y, q[2]];
  const first = targets[0] ?? [0, 0, 0];
  if (p.element === 'shadow' && c.domainBeat === 'traverse' && targets.length === 2) {
    for (const curl of [-0.35, 0.35]) track(raised(first, 0.12), raised(targets[1], 0.32), 1.45, curl, 0.064);
    for (const t of targets) hoop(raised(t, 0.85), 0.7, 0.31);
  } else if (p.element === 'blood' && c.domainBeat === 'transfusion' && targets.length >= 2) {
    const toward = targets.at(-1);
    track(raised(first, 0.92), raised(toward, 1.22), 1.1, 0.32, 0.088);
    for (const side of [-1, 1]) track(raised(first, 0.78), raised(toward, 0.86), 0.74, side * 0.25, 0.038);
    hoop(raised(toward, 0.88), 0.56, 0.8);
  } else if (p.element === 'void') {
    for (const side of [-1, 1]) {
      let a = local(side * 0.17, 0.11, -3.7);
      for (let j = 1; j < 12; j++) {
        const b = local(side * (0.1 + 0.19 * ((j + 1) % 3)), 0.12 + 0.18 * (j % 2), -3.7 + j * 0.65);
        bar(a, b, 0.085);
        a = b;
      }
    }
  } else if (p.element === 'arcane' && c.domainBeat === 'conduct') {
    for (const side of [-1, 1])
      track(local(2.3 * side, 0.75, 0), raised(first, 1.0), 0.44, -side * 0.13, 0.07);
    hoop(raised(first, 1.05), 0.52, 0.4);
  } else if (p.element === 'tech' && targets.length) {
    for (const ridge of c.ridges)
      track([ridge.x - c.position[0], 1.73, ridge.z - c.position[2]], raised(first, 1.08), 0.2, 0.04, 0.052);
    hoop(raised(first, 1.12), 0.5, 0);
  } else if (p.element === 'force') {
    const front = targets.find((target) => target[0] * dx + target[2] * dz >= 0);
    const rear = targets.find((target) => target[0] * dx + target[2] * dz < 0);
    if (front)
      for (const ridge of c.ridges.slice(0, 2)) {
        const socket = [ridge.x - c.position[0], 1.45, ridge.z - c.position[2]];
        track(socket, raised(front, 1.02), 0.35, 0.1, 0.044);
      }
    if (rear) {
      const plate = v.mesh(
        'shield',
        'terrainGlass',
        g,
        rear[0] + dx * 0.34,
        1.12,
        rear[2] + dz * 0.34,
        1.16,
        1.31,
        0.72,
      );
      plate.rotation.y = Math.atan2(dx, dz);
      for (const side of [-1, 1])
        track(
          raised(rear, 0.35),
          [rear[0] + side * dz * 0.49, 1.68, rear[2] - side * dx * 0.49],
          0.22,
          0.07,
          0.046,
        );
    }
  } else if (p.element === 'time' || p.element === 'illusion') {
    for (const target of targets) {
      hoop(raised(target, 0.11), 0.91, Math.PI / 2);
      if (p.element === 'time') {
        for (let j = 0; j < 12; j++) {
          const a = (j * tau) / 12;
          bar(
            [target[0] + 0.68 * Math.cos(a), 0.15, target[2] + 0.68 * Math.sin(a)],
            [target[0] + 0.92 * Math.cos(a), 0.15, target[2] + 0.92 * Math.sin(a)],
            0.042,
          );
        }
        hoop(raised(target, 0.95), 0.65, 0.34);
      } else {
        for (const side of [-1, 1])
          bar([target[0] + 0.7 * side, 0.15, target[2]], [target[0], 1.94, target[2]], 0.07);
      }
    }
  } else if (p.element === 'gravity' || p.element === 'motion') {
    for (const q of targets) {
      const radial = Math.hypot(q[0], q[2]),
        x = p.element === 'gravity' && radial ? q[0] / radial : dx,
        z = p.element === 'gravity' && radial ? q[2] / radial : dz;
      const length = p.element === 'gravity' ? 1.25 : 1.35;
      for (const side of [-1, 1]) {
        const a = [q[0] - x * 0.29 + z * 0.16 * side, 0.16, q[2] - z * 0.29 - x * 0.16 * side];
        const b = [q[0] + x * length + z * 0.15 * side, 0.65, q[2] + z * length - x * 0.15 * side];
        track(a, b, p.element === 'gravity' ? 0.48 : 0.06, side * 0.14, 0.064);
      }
      hoop([q[0] + x * length, 0.78, q[2] + z * length], 0.5, p.element === 'gravity' ? 0.7 : 0.12);
    }
  }
}
