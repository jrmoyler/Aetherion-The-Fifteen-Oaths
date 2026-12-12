import { plate, lathe, wire, chased, clamp } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#8aa0bb', '#d3e6f6', '#ffe9a0', '#ffffff'];

export function createSignature() {
  const lens = chased(
    [
      lathe(
        [
          [0, -1.55],
          [0.2, -0.6],
          [0.38, -0.18],
          [0.31, 0.22],
          [0.12, 0.87],
          [0, 1.62]
        ],
        body,
        7
      ),
      lathe(
        [
          [0.3, -0.25],
          [0.39, -0.18],
          [0.39, -0.1],
          [0.33, -0.07]
        ],
        trim,
        14
      ),
      plate(
        [
          [-0.05, -1.13],
          [0.1, -0.34],
          [0.13, 0.22],
          [0, 1.42],
          [-0.05, 0.35]
        ],
        0.1,
        light,
        0,
        0,
        0.24
      )
    ],
    1,
    (p, i, n, cast) => {
      const t = sinceImpact(cast);
      p.position.set(0, 1.05 + 0.25 * Math.sin(cast.u * Math.PI), cast.u * cast.length);
      p.rotation.set(0.91 + 0.31 * clamp(t * 4), 0.48 + cast.u * 0.35, cast.u * 1.87);
      p.scale.set(1.38, 1.18, 1.38);
    }
  );
  const focus = chased(
    [
      wire(
        [
          [-0.31, 0.01, -0.53],
          [-0.2, 0.07, -0.2],
          [0.21, 0.09, 0.2],
          [0.26, 0.03, 0.59]
        ],
        0.048,
        trim
      ),
      wire(
        [
          [0.34, 0.03, -0.44],
          [0.13, 0.05, -0.16],
          [-0.27, 0.09, 0.24],
          [-0.31, 0.04, 0.54]
        ],
        0.029,
        light
      )
    ],
    5,
    (p, i, n, cast) => {
      const f = (i + 1) / n,
        t = sinceImpact(cast);
      p.position.set(
        0.32 * Math.sin(i + cast.age * 6),
        0.1 + (1 - clamp(t * 2)) * f * 0.68,
        cast.u * cast.length * f
      );
      p.scale.set(0.46 + 0.21 * Math.sin(f * Math.PI), 0.72, Math.max(0.2, 0.74 * cast.u * cast.length / n));
      p.rotation.y = 0.23 * Math.sin(i);
    }
  );
  return assembly(lens, focus);
}
