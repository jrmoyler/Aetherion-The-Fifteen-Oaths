import { lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#27263f', '#57547a', '#b7886c', '#f2c890'];

export function createSignature() {
  const strands = [];
  for (let k = 0; k < 3; k++) {
    const path = Array.from({ length: 19 }, (_, i) => {
      const y = i / 18,
        a = tau * (y * 1.16 + k / 3),
        r = 0.19 + 0.48 * Math.sin(y * Math.PI);
      return [Math.cos(a) * r, y * 1.95, Math.sin(a) * r];
    });
    strands.push(wire(path, k === 2 ? 0.08 : 0.105, [body, deep, trim][k]));
    const track = path.map(([x, y, z]) => [x * 1.04 + 0.035, y + 0.025, z * 1.04 + 0.035]);
    strands.push(wire(track, 0.02, light));
    strands.push(
      lathe(
        [
          [0, -0.17],
          [0.16, -0.04],
          [0.12, 0.12],
          [0, 0.21]
        ],
        light,
        6,
        ...path[10]
      )
    );
  }
  const braid = chased(
    strands,
    1,
    (p, i, n, cast) => {
      p.position.z = cast.u * cast.length;
      const t = sinceImpact(cast);
      p.rotation.y = cast.age * 2.6;
      p.scale.set(1.24, 0.56 + 0.47 * cast.u + 0.26 * Math.sin(t * 5) * Math.exp(-t), 1.24);
    },
    31
  );
  const satellite = chased(
    [
      lathe(
        [
          [0, -0.28],
          [0.22, -0.07],
          [0.2, 0.13],
          [0, 0.31]
        ],
        trim,
        5
      ),
      lathe(
        [
          [0.2, -0.09],
          [0.24, -0.05],
          [0.24, 0.01]
        ],
        light,
        5
      )
    ],
    6,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * i) / n + cast.age * (i % 2 ? 2.1 : -1.7);
      polar(p, a, s.radius * (0.25 + 0.38 * clamp(t * 2)), 0.32 + (i % 3) * 0.42 + 0.21 * Math.cos(a), cast);
      p.rotation.z = a;
    }
  );
  return assembly(braid, satellite);
}
