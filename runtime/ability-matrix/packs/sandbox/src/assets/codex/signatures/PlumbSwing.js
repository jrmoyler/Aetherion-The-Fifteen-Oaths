import { TorusGeometry } from 'three';
import { sinceImpact } from './Profiles.js';
import { sculpture, surface, turned } from './Sculpture.js';

export function createSignature() {
  // The brass collar separates the pointed iron bob from its braided drop line.
  return sculpture(
    [
      surface(
        turned(
          [
            [0, -1.05],
            [0.47, -0.03],
            [0.49, 0.2],
            [0.31, 0.37],
            [0.14, 0.43],
            [0.13, 0.59],
            [0, 0.59]
          ],
          10
        ),
        '#594f4b'
      ),
      surface(
        turned(
          [
            [0.39, 0.24],
            [0.46, 0.21],
            [0.48, 0.16],
            [0.48, 0.09],
            [0.455, 0.08]
          ],
          10
        ),
        '#ccb18a'
      ),
      surface(new TorusGeometry(0.13, 0.035, 8, 16), '#b9a387', 0, 0.63),
      surface(
        turned(
          [
            [0.023, 0.72],
            [0.023, 1.53]
          ],
          8
        ),
        '#9e8b74'
      )
    ],
    1,
    (p, i, n, cast, s, c) => {
      // Release at the travel angle so the bob keeps its momentum through contact.
      const elapsed = sinceImpact(cast);
      const ringdown = -1.08 * Math.exp(-2.9 * elapsed) * Math.cos(8.2 * elapsed);
      const angle = s.phrase ? ringdown * s.fade : (1 - 2 * cast.u) * 1.08;
      const swing = angle * c.heroSwing;
      p.scale.setScalar(0.58);
      const drop = s.phrase ? 0.36 * s.beat : 0;
      p.position.set(
        Math.sin(swing) * 2.1,
        0.62 * c.heroSize + (1 - Math.cos(swing)) * 0.8 - drop,
        cast.u * cast.length
      );
      p.rotation.z = swing;
    }
  );
}
