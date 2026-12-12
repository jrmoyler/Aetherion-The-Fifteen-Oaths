import { plate, lathe, chased, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#26393e', '#547579', '#a69d78', '#d2d9bc'];

export function createSignature() {
  const vanes = [];
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5;
    vanes.push(
      plate(
        [
          [0.12, 0],
          [0.45, -0.08],
          [0.96, -0.03],
          [1.3, 0.19],
          [1.31, 0.37],
          [0.92, 0.31],
          [0.54, 0.26],
          [0.18, 0.18]
        ],
        0.09,
        body,
        0,
        0,
        0,
        -0.47,
        a
      )
    );
    vanes.push(
      plate(
        [
          [0.47, 0.22],
          [0.92, 0.27],
          [1.28, 0.32],
          [1.28, 0.38],
          [0.91, 0.33]
        ],
        0.12,
        trim,
        0,
        0,
        0,
        -0.47,
        a
      )
    );
  }
  const fan = chased(vanes, 3, (p, i, n, cast) => {
    const t = sinceImpact(cast);
    p.position.set(0, 0.35 + i * 0.64 + 0.22 * Math.sin(t * 4 + i), cast.u * cast.length);
    p.rotation.y = (i % 2 ? -1 : 1) * (cast.age * 3.4 + clamp(t * 2) * 1.3);
    p.scale.setScalar(1 - i * 0.15);
    p.rotation.z = 0.12 * Math.sin(cast.age * 3.4 + i);
  });
  const axle = chased(
    [
      lathe(
        [
          [0.44, 0],
          [0.39, 0.14],
          [0.23, 0.21],
          [0.17, 1.26],
          [0.24, 1.37],
          [0.1, 1.65],
          [0, 1.7]
        ],
        deep,
        12
      ),
      lathe(
        [
          [0.25, 0.1],
          [0.42, 0.13],
          [0.38, 0.2],
          [0.26, 0.24]
        ],
        trim
      ),
      lathe(
        [
          [0.17, 1.37],
          [0.24, 1.41],
          [0.18, 1.47]
        ],
        light
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.z = cast.u * cast.length;
      p.scale.y = 0.65 + 0.35 * cast.u;
    }
  );
  return assembly(fan, axle);
}
