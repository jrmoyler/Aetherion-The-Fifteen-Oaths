import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';
import { createHolyRadiance } from '../../holy/HolyRadiance.js';

const [deep, body, trim, light] = ['#352f32', '#716253', '#c9a769', '#f4dba2'];

export function createSignature() {
  // Four pointed gothic portals meet over the bound circle.
  const arch = chased(
    [
      ...[-1, 1].map((k) =>
        wire(
          [
            [k * 0.57, 0, 0],
            [k * 0.57, 0.96, 0],
            [k * 0.5, 1.42, 0],
            [k * 0.26, 1.69, 0],
            [0, 1.96, 0]
          ],
          0.1,
          body
        )
      ),
      ...[-1, 1].map((k) =>
        wire(
          [
            [k * 0.37, 0.14, 0.02],
            [k * 0.37, 1.08, 0.02],
            [k * 0.24, 1.44, 0.02],
            [0, 1.68, 0.02]
          ],
          0.048,
          trim
        )
      ),
      plate(
        [
          [-0.15, 1.72],
          [0, 1.59],
          [0.15, 1.72],
          [0, 2.1]
        ],
        0.18,
        light
      ),
      plate(
        [
          [-0.66, 0],
          [0.66, 0],
          [0.63, 0.14],
          [-0.64, 0.14]
        ],
        0.25,
        deep
      )
    ],
    4,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * (i + 0.5)) / n;
      polar(p, a, s.radius * (0.57 + 0.25 * clamp((t - 0.85) * 2)), 0.08, cast);
      p.rotation.x = 0.38 * (1 - cast.u) - 0.49 * cast.u + 0.89 * clamp((t - 0.85) * 2);
    }
  );
  const seal = chased(
    [
      lathe(
        [
          [0, -0.31],
          [0.22, -0.03],
          [0.24, 0.09],
          [0, 0.39]
        ],
        trim,
        4
      ),
      plate(
        [
          [-0.05, -0.13],
          [0.05, -0.13],
          [0.05, 0.18],
          [-0.05, 0.18]
        ],
        0.06,
        light,
        0,
        0,
        0.17
      )
    ],
    4,
    (p, i, n, cast, s) => {
      const a = (tau * (i + 0.5)) / n,
        t = sinceImpact(cast);
      polar(p, a, s.radius * 0.44, 0.75 + 0.63 * cast.u - 0.62 * clamp((t - 0.85) * 2), cast);
      p.rotation.y += 0.4;
    }
  );
  const ties = chased(
    [
      wire(
        [
          [-0.67, 0.0, 0],
          [-0.39, -0.19, 0.05],
          [0, -0.31, 0.09],
          [0.38, -0.19, 0.05],
          [0.67, 0, 0]
        ],
        0.043,
        trim
      )
    ],
    4,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        fray = clamp((t - 0.85) * 2),
        a = (tau * i) / n;
      polar(p, a, s.radius * 0.4, 0.62 + 0.39 * cast.u - 0.45 * fray, cast);
      p.scale.set(1.32 * (1 - 0.9 * fray), 0.72 + 0.61 * fray, 1);
      p.rotation.z = (i % 2 ? 1 : -1) * fray * 0.71;
    }
  );
  return assembly(assembly(assembly(arch, seal), ties), createHolyRadiance({
    pillars: 4, halos: false, pattern: 'vows', glyph: 0.44, motes: 20, moteScale: 0.56, strength: 0.5
  }));
}
