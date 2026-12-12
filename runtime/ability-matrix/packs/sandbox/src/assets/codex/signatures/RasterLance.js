import { BoxGeometry, CylinderGeometry } from 'three';
import { assembly, sculpture, surface } from './Sculpture.js';

const sweep = (cast) => Math.sin(cast.age * 5.6);
export function createSignature() {
  const railParts = [
    surface(new BoxGeometry(3.8, 0.12, 0.16), '#48606b', 0, 0.76),
    surface(new BoxGeometry(3.8, 0.08, 0.12), '#9cbcc3', 0, 0.56)
  ];
  for (const side of [-1, 1]) {
    railParts.push(
      surface(new BoxGeometry(0.21, 0.47, 0.35), '#475560', side * 1.87, 0.66),
      surface(new CylinderGeometry(0.095, 0.095, 0.055, 12), '#cf9b64', side * 1.87, 0.66, -0.2, Math.PI / 2)
    );
  }
  for (let i = 0; i < 17; i++)
    railParts.push(surface(new BoxGeometry(0.05, 0.07, 0.1), '#8e9d98', (i - 8) * 0.2, 0.72, -0.12));
  const rail = sculpture(railParts, 1, (p, i, n, cast) => p.position.set(0, 0, cast.u * cast.length));
  const parts = [surface(new BoxGeometry(0.72, 0.42, 0.63), '#526977')];
  for (let j = 0; j < 5; j++)
    parts.push(surface(new BoxGeometry(0.83, 0.12, 0.052), '#93b0b7', 0, 0.23, (j - 2) * 0.12));
  parts.push(
    surface(new BoxGeometry(0.52, 0.19, 0.04), '#29414e', 0, 0, -0.34),
    surface(new CylinderGeometry(0.12, 0.12, 0.07, 16), '#79dbd3', 0, 0, -0.38, Math.PI / 2)
  );
  parts.push(
    surface(new CylinderGeometry(0.19, 0.1, 0.43, 10), '#294857', 0, -0.32, -0.12),
    surface(new CylinderGeometry(0.09, 0.035, 0.42, 8), '#ffa65e', 0, -0.71, -0.12)
  );
  const head = sculpture(parts, 1, (p, i, n, cast, s, c) => {
    p.position.set(sweep(cast) * 1.47 * c.heroSize, 0.85 * c.heroSize, cast.u * cast.length - 0.42);
    p.rotation.z = 0.12 * Math.cos(cast.age * 5.6);
  });
  // The write head sweeps across the player-facing side; each track lights
  // as the head crosses it. Reversing direction retraces the same raster.
  const rows = sculpture(
    [surface(new BoxGeometry(0.09, 0.06, 1.4), '#efb170')],
    17,
    (p, i, n, cast, s, c) => {
      const lane = (2 * i) / (n - 1) - 1;
      const heat = Math.max(0, 1 - Math.abs(lane - sweep(cast)) * 2.8);
      const length = 0.1 + heat;
      p.position.set(lane * 1.47 * c.heroSize, 0.09, cast.u * cast.length - 0.6 - length * 0.64 * c.heroSize);
      p.scale.set(0.35 + heat, 1, length);
    }
  );
  return assembly(rail, assembly(head, rows));
}
