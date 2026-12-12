import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#16293c', '#35516c', '#b49a62', '#f9d799'];

export function createSignature() {
  // Twelve enamel star houses form a divided ecliptic with a toothed rim.
  const house = chased(
    [
      plate(
        [
          [-0.44, -0.12],
          [-0.46, 0.12],
          [-0.27, 0.34],
          [0, 0.53],
          [0.27, 0.34],
          [0.46, 0.12],
          [0.44, -0.12]
        ],
        0.13,
        body
      ),
      plate(
        [
          [-0.4, -0.09],
          [-0.37, -0.01],
          [0.37, -0.01],
          [0.4, -0.09]
        ],
        0.18,
        trim
      ),
      wire(
        [
          [-0.29, 0.1, 0.1],
          [-0.11, 0.27, 0.12],
          [0.07, 0.16, 0.12],
          [0.26, 0.29, 0.1]
        ],
        0.024,
        light
      ),
      lathe(
        [
          [0, 0],
          [0.08, 0.1],
          [0, 0.2]
        ],
        light,
        5,
        0,
        0.41
      )
    ],
    12,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * i) / n + cast.u * 0.65 + 0.14 * Math.sin(t * 3) * Math.exp(-t);
      polar(p, a, s.radius * 0.77, 0.15 + 2.55 * (1 - clamp(t * 4)) + 0.34 * Math.sin(a), cast);
      p.rotation.z = 0.12 * Math.sin(a);
    }
  );
  const needle = chased(
    [
      plate(
        [
          [-1.6, 0],
          [0, 0.27],
          [1.6, 0],
          [0, -0.16]
        ],
        0.09,
        trim
      ),
      plate(
        [
          [-1.38, 0.01],
          [0, 0.2],
          [0.07, 0.02]
        ],
        0.13,
        light
      ),
      lathe(
        [
          [0.12, -0.13],
          [0.24, 0],
          [0.15, 0.19],
          [0, 0.3]
        ],
        body,
        10
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.set(0, 0.4 + 1.65 * (1 - clamp(sinceImpact(cast) * 3)), cast.u * cast.length);
      p.rotation.y = cast.u * 3.2 + Math.floor(sinceImpact(cast) * 4) * 0.18;
    }
  );
  const equator = chased(
    [
      lathe(
        [
          [0.96, -0.045],
          [1, -0.035],
          [1, 0.028],
          [0.97, 0.052]
        ],
        trim,
        72
      ),
      lathe(
        [
          [0.9, -0.07],
          [0.93, -0.05],
          [0.93, -0.015]
        ],
        deep,
        72
      )
    ],
    1,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast);
      p.position.set(0, 0.14 + 2.55 * (1 - clamp(t * 4)), cast.u * cast.length);
      const radius = (s.radius * 0.77) / 1.52;
      p.scale.set(radius, 1, radius);
      p.rotation.z = 0.08;
    }
  );
  // A five-star figure inside the moving ecliptic gives the observer a sky reference.
  const stars = [
    [-0.98, 0.08, -0.18],
    [-0.49, 0.23, 0.26],
    [-0.04, 0.14, -0.09],
    [0.27, 0.38, -0.55],
    [0.87, 0.49, -0.69]
  ];
  const figure = chased(
    [
      wire(stars, 0.024, trim),
      ...stars.map(([x, y, z], i) =>
        lathe(
          [
            [0, -0.12],
            [0.09, 0],
            [0, i === 3 ? 0.23 : 0.14]
          ],
          light,
          5,
          x,
          y,
          z
        )
      )
    ],
    1,
    (p, i, n, cast) => {
      const t = sinceImpact(cast);
      p.position.set(0, 0.58 + 2.19 * (1 - clamp(t * 4)), cast.u * cast.length);
      p.rotation.y = -0.67 + cast.u * 0.14;
      p.scale.setScalar(1.18);
    }
  );
  return assembly(assembly(assembly(house, needle), equator), figure);
}
