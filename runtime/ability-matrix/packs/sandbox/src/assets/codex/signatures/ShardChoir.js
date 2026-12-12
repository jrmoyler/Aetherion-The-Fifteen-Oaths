import { lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#283548', '#527287', '#bd86a9', '#c8efd9'];

export function createSignature() {
  const tine = chased(
    [
      lathe(
        [
          [0.07, -0.14],
          [0.25, 0.17],
          [0.19, 0.89],
          [0.06, 1.32],
          [0, 1.41]
        ],
        body,
        5
      ),
      lathe(
        [
          [0, 0],
          [0.13, 0.19],
          [0.11, 0.64],
          [0, 0.9]
        ],
        trim,
        4,
        0.24,
        0.08,
        0,
        0,
        0,
        -0.2
      ),
      lathe(
        [
          [0, 0],
          [0.12, 0.15],
          [0.09, 0.51],
          [0, 0.65]
        ],
        light,
        5,
        -0.2,
        0.05,
        0,
        0,
        0,
        0.23
      ),
      lathe(
        [
          [0.19, 0.03],
          [0.29, 0.09],
          [0.28, 0.15],
          [0.19, 0.19]
        ],
        deep,
        7
      )
    ],
    7,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * i) / n;
      polar(p, a, s.radius * (0.66 - 0.42 * clamp((t - (i % 3) * 0.048) * 2.4)), 0.12, cast);
      p.rotation.x = 0.28 - 0.66 * clamp(t * 2) + 0.09 * Math.sin(11 * cast.age + i);
      p.scale.y = 0.75 + (i % 4) * 0.18;
    }
  );
  const overtone = chased(
    [
      wire(
        [
          [-0.39, 0.04, 0],
          [-0.22, 0.01, 0],
          [0, 0.28, 0],
          [0.14, 0.08, 0],
          [0.37, 0.04, 0]
        ],
        0.034,
        light
      )
    ],
    7,
    (p, i, n, cast, s) => {
      const a = (tau * (i + 0.5)) / n;
      polar(p, a, s.radius * 0.44, 0.12 + 0.44 * Math.max(0, Math.sin(cast.age * 6 - i)), cast);
      p.scale.x = 1.14;
    }
  );
  return assembly(tine, overtone);
}
