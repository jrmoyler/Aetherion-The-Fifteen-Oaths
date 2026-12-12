import { sculpture, surface, turned } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  const beds = [];
  for (let j = 0; j < 5; j++) {
    const outer = 1.06 - j * 0.044;
    const face = [
      [-0.58, -0.48],
      [0.49, -0.56],
      [0.81, -0.18],
      [0.67, 0.43],
      [0.11, 0.63],
      [-0.65, 0.42],
      [-0.79, -0.07]
    ].map(([x, y], k) => [outer * x + 0.035 * Math.sin(k * 4 + j * 0.6), outer * y]);
    beds.push(
      surface(
        cutPlate(face, 0.086, 0.021),
        ['#59443a', '#785f4b', '#987551', '#a98f69', '#746456'][j],
        0,
        j * 0.08,
        0,
        Math.PI / 2
      )
    );
  }
  // Fractured cap with an exposed mineral vein running downhill across the bed.
  beds.push(
    surface(
      cutPlate(
        [
          [-0.5, -0.21],
          [-0.23, -0.13],
          [-0.08, 0.04],
          [0.14, -0.01],
          [0.47, 0.25],
          [0.16, 0.1],
          [-0.12, 0.15],
          [-0.26, -0.04]
        ],
        0.035,
        0.008
      ),
      '#d9ad77',
      0,
      0.38,
      0,
      Math.PI / 2
    )
  );
  for (const [x, z, height, tilt] of [
    [-0.32, 0.09, 0.33, -0.31],
    [-0.46, 0.15, 0.19, 0.21],
    [0.31, -0.13, 0.24, 0.36]
  ]) {
    const spar = turned(
      [
        [0.08, 0],
        [0.12, 0.08],
        [0.09, height],
        [0, height + 0.17]
      ],
      5
    );
    beds.push(surface(spar, '#b99e81', x, 0.34, z, tilt, 0, tilt * 0.5));
  }
  return sculpture(beds, 7, (p, i, n, cast, s, c) => {
    const since = sinceImpact(cast);
    const stamp = Math.min(1, Math.max(0, since * 3.4 - i * 0.13));
    const angle = (i * Math.PI * 2) / n + cast.u * 1.65;
    const radius = s.radius * (0.74 - 0.4 * stamp);
    p.position.set(
      Math.cos(angle) * radius,
      0.08 + (1 - stamp) * (0.75 + 0.46 * Math.sin(i + cast.u * 4)) + 0.6 * Math.sin(stamp * Math.PI),
      cast.u * cast.length + Math.sin(angle) * radius
    );
    const settling = stamp * Math.exp(-1.7 * since) * Math.sin(since * 9 - i * 0.5);
    p.rotation.set(
      (1 - stamp) * 0.65 + settling * 0.36,
      -angle,
      (1 - stamp) * 0.38 * Math.sin(angle) + settling * 0.19
    );
    p.scale.set(1.12, 0.85, 1);
  });
}
