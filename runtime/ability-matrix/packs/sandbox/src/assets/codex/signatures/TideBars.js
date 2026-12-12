import { plate, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#292f3d', '#475060', '#a68666', '#dbbea0'];

export function createSignature() {
  const weight = chased(
    [
      plate(
        [
          [-0.88, -0.22],
          [-0.74, -0.34],
          [0.62, -0.34],
          [0.88, -0.17],
          [0.88, 0.14],
          [0.63, 0.27],
          [-0.66, 0.27],
          [-0.88, 0.14]
        ],
        0.4,
        body
      ),
      ...[-0.61, 0.61].map((x) =>
        plate(
          [
            [-0.09, -0.29],
            [0.09, -0.29],
            [0.1, 0.24],
            [-0.1, 0.24]
          ],
          0.46,
          trim,
          x
        )
      ),
      plate(
        [
          [-0.22, 0.03],
          [0, -0.14],
          [0.22, 0.03],
          [0, -0.03]
        ],
        0.43,
        light
      )
    ],
    4,
    (p, i, n, cast, s) => {
      const a = (tau * (i + 0.5)) / n,
        t = sinceImpact(cast),
        pin = clamp(t * 4);
      polar(p, a, s.radius * (0.67 - 0.24 * pin), 0.58 + 1.05 * (1 - pin), cast);
      p.rotation.z = (i % 2 ? 1 : -1) * (0.9 * (1 - pin) + 0.1 * Math.exp(-t * 2) * Math.sin(t * 9));
    }
  );
  const bed = chased(
    [
      plate(
        [
          [-0.72, -0.12],
          [-0.51, -0.26],
          [0.51, -0.26],
          [0.72, -0.12],
          [0.56, 0.13],
          [-0.55, 0.13]
        ],
        0.13,
        deep
      ),
      plate(
        [
          [-0.4, -0.04],
          [0.4, -0.04],
          [0.32, 0.03],
          [-0.31, 0.03]
        ],
        0.15,
        trim
      )
    ],
    8,
    (p, i, n, cast, s) => {
      const a = (tau * (Math.floor(i / 2) + 0.5)) / 4;
      polar(p, a, s.radius * (0.46 + 0.12 * (i % 2)), 0.085, cast);
      p.rotateX(-Math.PI / 2);
      p.scale.x = 0.54 + 0.64 * clamp(sinceImpact(cast) * 3);
    }
  );
  const lamina = chased(
    [
      plate(
        [
          [-0.86, 0.01],
          [-0.61, 0.14],
          [-0.26, 0.26],
          [0.27, 0.26],
          [0.6, 0.15],
          [0.85, 0.01],
          [0.54, 0.04],
          [0.21, 0.12],
          [-0.22, 0.12],
          [-0.57, 0.04]
        ],
        0.15,
        body
      ),
      plate(
        [
          [-0.26, 0.21],
          [0.27, 0.21],
          [0.22, 0.26],
          [-0.22, 0.26]
        ],
        0.17,
        trim
      )
    ],
    12,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        pin = clamp(t * 4),
        k = i % 3,
        a = (tau * (Math.floor(i / 3) + 0.5)) / 4;
      polar(
        p,
        a,
        s.radius * (0.67 - 0.24 * pin),
        0.72 + 1.05 * (1 - pin) + (0.13 + k * 0.12) * (1 - 0.7 * pin),
        cast
      );
      p.rotation.z = (Math.floor(i / 3) % 2 ? 1 : -1) * 0.9 * (1 - pin);
      p.scale.set(1 - k * 0.12, 1.4 - 0.85 * pin, 1);
    }
  );
  return assembly(assembly(weight, bed), lamina);
}
