import { assembly, sculpture, surface, turned } from './Sculpture.js';

// A choir of tuned bronze bells. The turned profile doubles back inside
// the lip so the mouth stays hollow when each bell swings toward the camera.
function hang(p, i, n, cast, s, c) {
  const a = (i * 2 * Math.PI) / n + cast.age * 0.23 * c.heroSpin;
  const arrive = Math.min(1, cast.u * 1.4);
  const radius = s.radius * c.heroReach * (0.76 - 0.34 * s.beat);
  p.position.set(
    Math.cos(a) * radius * arrive,
    0.65 + 0.35 * Math.sin(a * 2 + cast.age * 3),
    cast.u * cast.length + Math.sin(a) * radius * arrive
  );
  p.rotation.set(0.64 * Math.sin(a + cast.age * 5) * c.heroSwing, -a, 0.34 * Math.cos(a));
  p.scale.setScalar(0.78 + 0.18 * Math.cos(i * 2));
}

export function createSignature() {
  const bells = sculpture(
    [
      surface(
        turned([
          [0, 0.77],
          [0.12, 0.8],
          [0.24, 0.62],
          [0.31, 0.29],
          [0.49, 0.04],
          [0.55, 0],
          [0.54, -0.07],
          [0.45, -0.05],
          [0.29, 0.18],
          [0.17, 0.53],
          [0, 0.58]
        ]),
        '#976a37'
      ),
      surface(
        turned(
          [
            [0.47, 0.02],
            [0.55, 0.015],
            [0.55, -0.04],
            [0.51, -0.065]
          ],
          32
        ),
        '#edcb88'
      )
    ],
    9,
    hang
  );
  // The tongue lags the shell, then catches the lip on the return stroke.
  const tongues = sculpture(
    [
      surface(
        turned(
          [
            [0, -0.18],
            [0.1, -0.12],
            [0.12, -0.05],
            [0.06, 0.04],
            [0.035, 0.46]
          ],
          12
        ),
        '#483021'
      )
    ],
    9,
    (p, i, n, cast, s, c) => {
      hang(p, i, n, cast, s, c);
      const bearing = (i * 2 * Math.PI) / n + cast.age * 0.23 * c.heroSpin;
      const lag = Math.sin(bearing + cast.age * 5 - 1.05);
      p.rotateX(0.38 * lag * c.heroSwing);
    }
  );
  return assembly(bells, tongues);
}
