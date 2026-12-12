import { IcosahedronGeometry, TorusGeometry } from 'three';
import { sculpture, surface } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

export function createSignature() {
  const ore = new IcosahedronGeometry(0.54, 1);
  const pos = ore.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k),
      y = pos.getY(k),
      z = pos.getZ(k);
    const cut = 1 + 0.16 * Math.sin(x * 8 + y * 5 - z * 7);
    pos.setXYZ(k, x * cut, y * cut * 0.86, z * cut);
  }
  ore.computeVertexNormals();
  return sculpture(
    [surface(ore, '#635c61'), surface(new TorusGeometry(0.52, 0.055, 7, 16), '#bc936e', 0, 0, 0, 0.9, 0.3)],
    4,
    (p, i, n, cast, s, c) => {
      const t = sinceImpact(cast);
      const flight = Math.min(1, Math.max(0, (t - i * 0.07) / 0.62));
      const angle = (i * Math.PI) / 2 + cast.u * 4.6 + flight * 0.9;
      const orbit = (1.12 + flight * 2.05) * c.heroReach;
      p.position.set(
        Math.cos(angle) * orbit,
        0.52 + (1 - flight) * (1.0 + 0.55 * Math.sin(angle)) + 1.45 * Math.sin(Math.PI * flight),
        cast.u * cast.length + Math.sin(angle) * orbit
      );
      p.rotation.set(angle * 0.71, angle + s.beat, flight * 1.9);
      p.scale.setScalar(0.85 + 0.1 * i);
    }
  );
}
