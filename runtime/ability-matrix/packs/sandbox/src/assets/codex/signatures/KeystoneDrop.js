import { plate, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#352f30', '#746b61', '#b38e62', '#d5b38a'];

export function createSignature() {
  // Tapered voussoirs meet around a dropped, brass-cramped central key.
  const wedge = chased(
    [
      // Pale inclusions cross the hewn faces and continue over the exposed lip.
      wire(
        [
          [-0.36, 0.57, 0.3],
          [-0.24, 0.41, 0.31],
          [-0.22, 0.31, 0.31],
          [-0.05, 0.25, 0.31],
          [0.08, 0.01, 0.31],
          [0.22, -0.13, 0.3]
        ],
        0.025,
        '#a59a89'
      ),
      wire(
        [
          [-0.22, 0.31, 0.31],
          [-0.06, 0.37, 0.31],
          [0.08, 0.34, 0.31]
        ],
        0.016,
        '#b3a599'
      ),
      plate(
        [
          [-0.51, 0.83],
          [-0.35, -0.27],
          [0.31, -0.32],
          [0.52, 0.77],
          [0.35, 0.9],
          [-0.3, 0.94]
        ],
        0.58,
        body
      ),
      plate(
        [
          [-0.43, 0.69],
          [0.41, 0.61],
          [0.44, 0.73],
          [-0.4, 0.8]
        ],
        0.62,
        trim
      ),
      plate(
        [
          [-0.14, 0.47],
          [-0.07, 0.03],
          [0.05, -0.02],
          [0.15, 0.44],
          [0.02, 0.33]
        ],
        0.61,
        deep
      )
    ],
    7,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        drop = clamp((t - i * 0.026) * 4.4),
        a = (tau * i) / n;
      polar(p, a, s.radius * (0.65 - 0.27 * drop), 0.48 + (1 - drop * drop) * 1.32, cast);
      p.rotation.x = -0.17 - 0.34 * drop;
      p.rotation.z = 0.26 * Math.cos(i) * (1 - drop);
      const settle = Math.max(0, t - 0.31 - i * 0.026);
      p.position.y += 0.12 * Math.sin(settle * 21) * Math.exp(-8 * settle);
    }
  );
  const key = chased(
    [
      plate(
        [
          [-0.44, 0.69],
          [-0.24, -0.54],
          [0.23, -0.54],
          [0.48, 0.62],
          [0.29, 0.82],
          [-0.26, 0.84]
        ],
        0.67,
        deep
      ),
      plate(
        [
          [-0.28, 0.59],
          [-0.12, 0.55],
          [-0.09, 0.28],
          [0.1, 0.26],
          [0.13, 0.53],
          [0.28, 0.49],
          [0.23, 0.11],
          [-0.22, 0.12]
        ],
        0.71,
        light
      ),
      plate(
        [
          [-0.37, 0.69],
          [0.37, 0.63],
          [0.34, 0.74],
          [-0.32, 0.8]
        ],
        0.72,
        trim
      )
    ],
    1,
    (p, i, n, cast) => {
      const t = sinceImpact(cast),
        drop = clamp((t - 0.22) * 3.5);
      p.position.set(0, 0.75 + 1.76 * (1 - drop * drop), cast.u * cast.length);
      p.rotation.y = 0.34 + cast.u * 0.32;
      p.scale.set(1.18, 1.34, 1.18);
    }
  );
  const spalls = chased(
    [
      plate(
        [
          [-0.39, 0.02],
          [-0.27, -0.08],
          [0.15, -0.07],
          [0.39, 0.01],
          [0.12, 0.2],
          [-0.12, 0.15]
        ],
        0.22,
        body
      ),
      plate(
        [
          [-0.19, 0.05],
          [0.1, 0.09],
          [0.16, 0.13],
          [-0.14, 0.1]
        ],
        0.24,
        '#ad9d8b'
      )
    ],
    14,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        f = clamp((t - 0.24 - (i % 4) * 0.024) * 2.5),
        a = (tau * i) / n;
      polar(p, a, s.radius * (0.27 + f * (0.31 + 0.09 * (i % 3))), 0.05 + 0.47 * Math.sin(Math.PI * f), cast);
      p.scale.setScalar(0.015 + 0.74 * f);
      p.rotation.z = (i % 2 ? 1 : -1) * f * 0.55;
    }
  );
  return assembly(assembly(wedge, key), spalls);
}
