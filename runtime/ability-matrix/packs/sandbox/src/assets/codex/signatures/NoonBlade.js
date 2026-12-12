import { plate, lathe, wire, chased, clamp } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#382e29', '#9a6438', '#d8a64f', '#ffe3a1'];

export function createSignature() {
  const blade = chased(
    [
      // Counterweight and bound grip remain visible outside the swept cutting edge.
      lathe(
        [
          [0, -0.18],
          [0.16, -0.06],
          [0.2, 0.05],
          [0.11, 0.18],
          [0, 0.23]
        ],
        trim,
        10,
        -2.16,
        -0.13,
        0,
        0,
        0,
        Math.PI / 2
      ),
      wire(
        [
          [-2.12, -0.13, 0],
          [-1.74, -0.11, 0],
          [-1.27, -0.1, 0]
        ],
        0.105,
        deep
      ),
      ...[-2.02, -1.88, -1.74, -1.6, -1.46].map((x) =>
        lathe(
          [
            [0.106, -0.026],
            [0.12, -0.02],
            [0.12, 0.022],
            [0.106, 0.029]
          ],
          trim,
          12,
          x,
          -0.11,
          0,
          0,
          0,
          Math.PI / 2
        )
      ),
      plate(
        [
          [-1.86, -0.23],
          [-1.42, -0.3],
          [-0.68, -0.32],
          [0.34, -0.23],
          [1.14, 0.08],
          [1.68, 0.66],
          [1.29, 0.48],
          [0.75, 0.31],
          [-0.2, 0.14],
          [-1.28, 0.09]
        ],
        0.14,
        body
      ),
      plate(
        [
          [-1.75, -0.22],
          [-0.68, -0.32],
          [0.34, -0.23],
          [1.14, 0.08],
          [1.65, 0.63],
          [1.02, 0.15],
          [0.19, -0.13],
          [-0.67, -0.2]
        ],
        0.16,
        light
      ),
      plate(
        [
          [-1.37, -0.5],
          [-1.21, -0.47],
          [-1.1, 0.33],
          [-1.23, 0.38]
        ],
        0.3,
        trim
      ),
      wire(
        [
          [-1.94, -0.12, 0],
          [-1.59, -0.09, 0],
          [-1.25, -0.1, 0]
        ],
        0.11,
        deep
      )
    ],
    1,
    (p, i, n, cast) => {
      const t = sinceImpact(cast),
        swing = -0.85 + cast.u * 1.45 - clamp(t * 2.9) * 1.22 + 0.13 * Math.sin(4 * t) * Math.exp(-t);
      p.position.set(Math.sin(swing) * 0.66, 0.97 - 0.31 * clamp(t * 3), cast.u * cast.length);
      p.rotation.set(-0.27, swing, 0.16 + 0.14 * Math.cos(swing));
      p.scale.y = 1.42;
    }
  );
  const rays = chased(
    [
      plate(
        [
          [-0.065, -0.65],
          [0.07, -0.48],
          [0.04, 0.43],
          [0, 0.83],
          [-0.05, 0.4]
        ],
        0.045,
        trim
      )
    ],
    9,
    (p, i, n, cast) => {
      const a = (i / (n - 1) - 0.5) * 2.3,
        t = sinceImpact(cast);
      p.position.set(Math.sin(a) * 2.2, 0.12, cast.u * cast.length + Math.cos(a) * 1.45);
      p.rotation.set(-Math.PI / 2, 0, a);
      p.scale.y = 0.16 + 0.58 * clamp(t * 4);
    }
  );
  return assembly(blade, rays);
}
