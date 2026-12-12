import { BoxGeometry } from 'three';
import { assembly, sculpture, surface, turned } from './Sculpture.js';

function placeDie(p, i, n, cast) {
  p.position.set((i - 1) * 1.28, 0.3, cast.u * cast.length - Math.abs(i - 1) * 0.64);
  p.rotation.y = 0.42 + (i - 1) * 0.14;
  p.scale.setScalar(0.78);
}

export function createSignature() {
  // The stationary jaw, guides and crown leave the throat open on the camera side.
  const frame = sculpture(
    [
      surface(new BoxGeometry(1.48, 0.16, 0.84), '#555250'),
      surface(new BoxGeometry(1.48, 0.15, 0.46), '#56595a', 0, 1.36, 0.12),
      surface(new BoxGeometry(0.15, 1.32, 0.36), '#73716d', -0.66, 0.66, 0.14),
      surface(new BoxGeometry(0.15, 1.32, 0.36), '#73716d', 0.66, 0.66, 0.14),
      surface(
        turned(
          [
            [0.25, 1.4],
            [0.33, 1.35],
            [0.33, 1.05],
            [0.22, 1.0]
          ],
          12
        ),
        '#9b7960'
      )
    ],
    3,
    placeDie
  );
  // The chrome piston slides out of the fixed cylinder; the lower face meets the anvil.
  const ram = sculpture(
    [
      surface(
        turned(
          [
            [0.14, 0],
            [0.14, 0.86]
          ],
          16
        ),
        '#b5a79a'
      ),
      surface(new BoxGeometry(1.04, 0.16, 0.6), '#bb7849'),
      surface(new BoxGeometry(1.04, 0.055, 0.6), '#504843', 0, -0.1)
    ],
    3,
    (p, i, n, cast, s, c) => {
      placeDie(p, i, n, cast);
      const stroke = Math.pow(0.5 + 0.5 * Math.cos(cast.age * 10.3 - i * 1.85), 1.5);
      p.position.y += (0.2 + stroke * 0.57 * Math.min(1.3, c.heroLift)) * c.heroSize * 0.78;
    }
  );
  return assembly(frame, ram);
}
