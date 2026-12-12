import { sculpture, surface, turned } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  // A split flight greave with a tapered toe, swept ankle fin and three
  // sole cleats. The heel lifts before each lateral step and the toe lands first.
  const boot = cutPlate(
    [
      [-0.25, 0.04],
      [0.35, 0.04],
      [0.57, 0.13],
      [0.54, 0.25],
      [0.16, 0.33],
      [-0.02, 0.66],
      [-0.25, 0.61],
      [-0.29, 0.21]
    ],
    0.3
  );
  const fin = cutPlate(
    [
      [-0.21, 0.27],
      [-0.65, 0.94],
      [-0.21, 0.72],
      [-0.13, 0.46],
      [0.11, 0.7],
      [-0.04, 0.28]
    ],
    0.05
  );
  const parts = [
    surface(boot, '#526672', 0, 0, 0, 0, -Math.PI / 2),
    surface(fin, '#b99d71', -0.19, 0, 0, 0, -Math.PI / 2),
    surface(
      turned(
        [
          [0.14, 0.49],
          [0.23, 0.55],
          [0.21, 0.65],
          [0.15, 0.66]
        ],
        10
      ),
      '#998a76',
      0,
      0,
      -0.14
    )
  ];
  for (const z of [-0.24, 0.08, 0.37])
    parts.push(
      surface(
        cutPlate(
          [
            [-0.19, 0],
            [0.19, 0],
            [0.13, 0.1],
            [-0.18, 0.11]
          ],
          0.12
        ),
        '#333f43',
        0,
        0.015,
        z
      )
    );
  return sculpture(parts, 7, (p, i, n, cast, s, c) => {
    const t = (i + 0.75) / n;
    const landed = Math.min(1, Math.max(0, (cast.u - t) * n + 1));
    const shift = Math.min(1, Math.max(0, sinceImpact(cast) * 2.5 - i * 0.14));
    const side = i % 2 ? 1 : -1;
    const arch = Math.sin(shift * Math.PI);
    p.position.set(
      side * (0.54 + 1.0 * shift) * c.heroSwing,
      0.06 + 0.47 * Math.sin(landed * Math.PI) + 0.95 * arch,
      (0.16 + 0.8 * t) * cast.length + 0.36 * shift
    );
    p.scale.setScalar(Math.max(0.001, landed) * 0.95);
    p.rotation.set(0.48 * (1 - landed) - 0.45 * arch, side * (0.28 + 0.51 * shift), side * 0.28 * arch);
  });
}
