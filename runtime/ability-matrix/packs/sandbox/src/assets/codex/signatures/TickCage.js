import { BoxGeometry } from 'three';
import { assembly, sculpture, surface } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  const tooth = cutPlate(
    [
      [-0.13, 0],
      [0.14, 0],
      [0.14, 0.99],
      [0.3, 1.13],
      [-0.12, 1.47],
      [-0.19, 1.26]
    ],
    0.16
  );
  const teeth = sculpture(
    [surface(tooth, '#d9b468'), surface(new BoxGeometry(0.32, 0.085, 0.24), '#fff0cc', 0, 0.86)],
    12,
    (p, i, n, cast, s, c) => {
      const time = sinceImpact(cast);
      const lock = Math.max(0, Math.min(1, time * 6 - i * 0.28));
      const a = (i * Math.PI) / 6;
      const radius = s.radius * (0.79 - 0.17 * lock);
      p.position.set(Math.sin(a) * radius, 0.02, cast.u * cast.length + Math.cos(a) * radius);
      p.rotation.set(-0.54 + 0.89 * lock, a, 0, 'YXZ');
      p.scale.set(1, i % 3 === 0 ? 1.1 : 0.66, 0.9);
    }
  );
  const hand = sculpture(
    [
      surface(
        cutPlate(
          [
            [-0.11, -0.34],
            [0.11, -0.34],
            [0.075, 0.82],
            [0, 1.14],
            [-0.075, 0.82]
          ],
          0.07
        ),
        '#ffe2a0'
      )
    ],
    2,
    (p, i, n, cast, s, c) => {
      const raw = (cast.u * 0.6 + Math.min(sinceImpact(cast), 1.1)) * 8;
      const tick = Math.floor(raw) + Math.min(1, (raw % 1) * 4);
      const angle = ((i ? 1 : -1) * tick * Math.PI) / 6;
      p.position.set(0, 0.21 + i * 0.15, cast.u * cast.length);
      p.rotation.set(Math.PI / 2, angle, 0, 'YXZ');
      p.scale.set(1, (s.radius * (i ? 0.47 : 0.6)) / c.heroSize, 1);
    }
  );
  return assembly(teeth, hand);
}
