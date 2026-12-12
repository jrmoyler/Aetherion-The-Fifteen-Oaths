import { CylinderGeometry } from 'three';
import { sculpture, surface } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

// Matching bevel knives cross at the pin, shear, then part sideways.
export function createSignature() {
  const edge = [
    [-0.14, -0.38],
    [0.19, -0.29],
    [0.24, 0.29],
    [0.12, 1.08],
    [-0.1, 1.46],
    [-0.12, 0.36]
  ];
  return sculpture(
    [
      surface(
        cutPlate(
          [
            [-0.2, -0.83],
            [0.23, -0.74],
            [0.19, -0.1],
            [0.05, 0.53],
            [-0.17, 0.43]
          ],
          0.24
        ),
        '#484751'
      ),
      surface(cutPlate(edge, 0.13), '#83746c'),
      surface(
        cutPlate(
          [
            [-0.09, 0.32],
            [0.03, 0.5],
            [-0.08, 1.38],
            [-0.16, 0.54]
          ],
          0.045
        ),
        '#e2ac70',
        0,
        0,
        0.09
      ),
      surface(new CylinderGeometry(0.24, 0.24, 0.22, 12), '#333d41', 0, 0, -0.09, Math.PI / 2),
      surface(new CylinderGeometry(0.14, 0.14, 0.06, 6), '#d2b38a', 0, 0, -0.22, Math.PI / 2)
    ],
    2,
    (p, i, n, cast, s, c) => {
      const side = i ? 1 : -1;
      const age = sinceImpact(cast);
      const close = s.phrase ? Math.exp(-age * 3.8) : Math.sin(Math.PI * cast.u) * 0.72;
      const split = s.phrase ? 1 - Math.exp(-age * 3.1) : 0;
      p.position.set(side * (0.48 + split * 1.46 * c.heroSwing), 1.12, cast.u * cast.length + side * 0.16);
      p.rotation.set(-0.37, side * 0.38, side * (0.98 - close * 1.46 + split * 0.32));
    }
  );
}
