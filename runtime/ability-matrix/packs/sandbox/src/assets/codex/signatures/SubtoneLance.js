import { TorusGeometry } from 'three';
import { assembly, sculpture, surface, turned } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

// A split bass horn, with each diaphragm oscillating down the bore.
export function createSignature() {
  const throat = turned(
    [
      [0.1, -0.63],
      [0.17, -0.6],
      [0.19, -0.17],
      [0.26, 0.11],
      [0.51, 0.43],
      [0.61, 0.5],
      [0.6, 0.57],
      [0.49, 0.48],
      [0.21, 0.16],
      [0.12, -0.17]
    ],
    28
  );
  const bells = sculpture(
    [
      surface(throat, '#88725a', 0, 0, 0, -Math.PI / 2),
      surface(new TorusGeometry(0.55, 0.037, 8, 28), '#caab76', 0, 0, -0.5),
      surface(
        turned(
          [
            [0.08, -0.25],
            [0.16, -0.18],
            [0.21, 0],
            [0.12, 0.17]
          ],
          14
        ),
        '#403c39',
        0,
        0,
        0.02,
        -Math.PI / 2
      )
    ],
    3,
    (p, i, n, cast, s, c) => {
      const wave = Math.sin(cast.age * 11 - i * 1.7);
      const fan = i - 1;
      const breathe = 0.5 + 0.5 * wave;
      p.position.set(
        fan * (0.95 + 0.42 * breathe),
        0.85 + 0.28 * (1 - Math.abs(fan)),
        cast.u * cast.length - Math.abs(fan) * 0.58 + wave * 0.3
      );
      p.rotation.set(-0.19 - breathe * 0.09, fan * 0.43, 0);
      p.scale.set(0.86, 0.86, 0.72 + 0.48 * breathe + Math.min(sinceImpact(cast), 0.5) * 0.3);
    }
  );
  // Each pressure front leaves the bell, widens, then thins into the sound field.
  const shells = sculpture(
    [
      surface(
        turned(
          [
            [0.4, 0],
            [0.53, 0.025],
            [0.57, 0.08],
            [0.51, 0.09]
          ],
          28
        ),
        '#c3a565',
        0,
        0,
        0,
        -Math.PI / 2
      )
    ],
    3,
    (p, i, n, cast, s) => {
      const fan = i - 1;
      const cycle = (cast.age * 1.65 + i / 3) % 1;
      const envelope = Math.sin(Math.PI * cycle);
      p.position.set(
        fan * (1.1 + cycle * 0.64),
        0.93 + 0.29 * (1 - Math.abs(fan)),
        cast.u * cast.length - 0.55 * Math.abs(fan) - 0.8 - cycle * 1.65
      );
      p.rotation.set(-0.2, fan * 0.4, 0);
      p.scale.setScalar((0.32 + cycle * 1.18) * envelope + 0.001);
    }
  );
  return assembly(bells, shells);
}
