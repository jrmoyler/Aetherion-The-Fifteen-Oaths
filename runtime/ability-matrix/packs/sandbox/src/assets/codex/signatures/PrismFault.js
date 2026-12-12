import { plate, lathe, wire, chased, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#241a63', '#5f84ff', '#c28cff', '#eaffff'];

export function createSignature() {
  const auger = chased(
    [
      ...[0, 1, 2].map((k) =>
        lathe(
          [
            [0, -1.16],
            [0.28, -0.55],
            [0.31, 0.36],
            [0.13, 0.82],
            [0, 1.21]
          ],
          k === 1 ? trim : body,
          6,
          0.23 * Math.sin((tau * k) / 3),
          k * 0.08,
          0.23 * Math.cos((tau * k) / 3)
        )
      ),
      wire(
        [
          [0, -0.94, 0.17],
          [0.36, -0.5, 0.15],
          [0.39, 0.21, 0.14],
          [0.2, 0.66, 0.12],
          [0, 1.13, 0.08]
        ],
        0.036,
        light
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.set(0, 1.06, cast.u * cast.length);
      p.rotation.order = 'YXZ';
      p.rotation.set(0.88 + 0.36 * clamp(sinceImpact(cast) * 4), 0.64 + 0.17 * Math.sin(cast.age * 2), 0);
      p.rotateY(cast.age * 5.3);
      p.scale.setScalar(1.3);
    }
  );
  const splinter = chased(
    [
      lathe(
        [
          [0, -0.16],
          [0.22, 0.03],
          [0.18, 0.46],
          [0, 0.89]
        ],
        body,
        6
      ),
      plate(
        [
          [-0.09, 0.06],
          [0.09, 0.06],
          [0.03, 0.52]
        ],
        0.06,
        light,
        0,
        0,
        0.14
      )
    ],
    15,
    (p, i, n, cast) => {
      const lane = (i % 3) - 1,
        f = (1 + Math.floor(i / 3)) / 5,
        t = sinceImpact(cast);
      p.position.set(lane * (0.32 + f * 0.98), 0.08, cast.u * cast.length * f);
      p.rotation.set(-0.48, lane * 0.44, lane * -0.4);
      p.scale.set((0.52 + f * 0.29) * 1.3, (0.1 + f * 0.53) * 1.35 * (1 + 0.42 * clamp(t * 3)), (0.6 + f * 0.28) * 1.3);
    }
  );
  return assembly(auger, splinter);
}
