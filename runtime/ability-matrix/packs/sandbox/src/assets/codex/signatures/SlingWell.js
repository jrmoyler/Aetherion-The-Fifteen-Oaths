import { IcosahedronGeometry } from 'three';
import { assembly, sculpture, surface, turned } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  const vessel = [
    surface(
      turned(
        [
          [0.18, 0.12],
          [0.32, 0.24],
          [0.51, 0.68],
          [0.67, 0.86],
          [0.67, 0.72],
          [0.43, 0.23],
          [0.25, 0.08]
        ],
        32
      ),
      '#564946'
    ),
    surface(
      turned(
        [
          [0.58, 0.78],
          [0.67, 0.87],
          [0.68, 0.81]
        ],
        32
      ),
      '#ad8861'
    ),
    surface(
      turned(
        [
          [0.24, 0.04],
          [0.34, 0.07],
          [0.33, 0.17],
          [0.24, 0.21]
        ],
        24
      ),
      '#61554b'
    )
  ];
  for (let k = 0; k < 8; k++) {
    const rib = cutPlate(
      [
        [0.23, 0.12],
        [0.34, 0.16],
        [0.6, 0.56],
        [0.73, 0.89],
        [0.65, 0.94],
        [0.53, 0.66]
      ],
      0.06
    ).rotateY((k * Math.PI) / 4);
    vessel.push(surface(rib, k % 2 ? '#97734d' : '#745a45'));
  }
  const bowl = sculpture(vessel, 1, (p, i, n, cast, s) => {
    p.position.set(0, -0.02, cast.u * cast.length);
    p.scale.set(s.radius * 0.43, 1.35, s.radius * 0.43);
  });
  const stones = sculpture(
    [
      surface(new IcosahedronGeometry(0.38, 1), '#706761'),
      surface(
        turned(
          [
            [0.29, -0.12],
            [0.38, -0.06],
            [0.38, 0.01],
            [0.35, 0.04]
          ],
          10
        ),
        '#ab865a',
        0,
        0,
        0,
        0.29
      )
    ],
    6,
    (p, i, n, cast, s, c) => {
      const t = sinceImpact(cast);
      const draw = Math.max(0, 1 - Math.min(1, t * 3));
      const release = Math.min(1, Math.max(0, (t - 0.31 - i * 0.036) / 0.54));
      const r = (0.19 + 0.66 * draw + 1.02 * release) * s.radius;
      const a = (i * Math.PI) / 3 + cast.u * 3.3 + Math.min(t, 0.4) * 4.8 + release * 0.55;
      p.position.set(
        Math.cos(a) * r,
        0.37 + 1.24 * draw + 0.55 * Math.sin(release * Math.PI),
        cast.u * cast.length + Math.sin(a) * r
      );
      p.rotation.set(a, release * 2, i);
      p.scale.set(0.9, 0.8 + 0.17 * Math.sin(i), 1);
    }
  );
  return assembly(bowl, stones);
}
