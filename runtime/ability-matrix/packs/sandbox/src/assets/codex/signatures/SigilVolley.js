import { CylinderGeometry, TorusGeometry } from 'three';
import { sculpture, surface } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  const sigil = [
    [-0.37, -0.15],
    [-0.08, 0.48],
    [0.37, 0.16],
    [0.08, -0.48],
    [-0.02, -0.13],
    [0.14, 0.12],
    [-0.06, 0.21]
  ];
  return sculpture(
    [
      surface(new CylinderGeometry(0.55, 0.48, 0.16, 8), '#594d64', 0, 0, 0, Math.PI / 2),
      surface(new TorusGeometry(0.44, 0.032, 6, 8), '#cbaf85', 0, 0, 0.096),
      surface(cutPlate(sigil, 0.07, 0.018), '#e3c7a1', 0, 0, 0.13),
      surface(new TorusGeometry(0.44, 0.032, 6, 8), '#cbaf85', 0, 0, -0.096),
      surface(cutPlate(sigil, 0.07, 0.018), '#e3c7a1', 0, 0, -0.13)
    ],
    5,
    (p, i, n, cast, s, c) => {
      const t = Math.min(1, Math.max(0, cast.u * 1.24 - i * 0.055));
      const fan = (i - 2) * 0.88;
      const press = Math.min(1, Math.max(0, sinceImpact(cast) * 3.2 - i * 0.23));
      p.position.set(
        fan * t,
        0.16 + 1.95 * Math.sin(Math.PI * t) + 0.97 * (1 - press),
        t * cast.length - Math.abs(fan) * 0.72
      );
      p.rotation.set(-t * 0.24 - press * 1.04, Math.sin(Math.PI * t) * 1.9, fan * 0.48 + t * 0.38);
      p.scale.setScalar(0.91 + 0.08 * Math.sin(i * 2));
    }
  );
}
