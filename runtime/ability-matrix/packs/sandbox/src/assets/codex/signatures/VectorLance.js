import { BoxGeometry } from 'three';
import { sculpture, surface, turned } from './Sculpture.js';
import { cutPlate, sinceImpact } from './Profiles.js';

export function createSignature() {
  const parts = [
    surface(
      turned(
        [
          [0, 1.27],
          [0.19, 0.42],
          [0.13, -0.74],
          [0.22, -0.94],
          [0.1, -1.12]
        ],
        8
      ),
      '#8e9395',
      0,
      0,
      0,
      Math.PI / 2
    )
  ];
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3;
    const fin = cutPlate(
      [
        [0, -0.94],
        [0.52, -1.25],
        [0.41, -0.54],
        [0.07, 0.36]
      ],
      0.075
    )
      .rotateX(Math.PI / 2)
      .rotateZ(a);
    parts.push(surface(fin, k === 0 ? '#e3a965' : '#415d64'));
  }
  // A stepped ferrule separates the piercing tip from the fin assembly.
  parts.push(
    surface(
      turned(
        [
          [0.14, 0.32],
          [0.25, 0.37],
          [0.25, 0.44],
          [0.16, 0.47]
        ],
        12
      ),
      '#c39b70',
      0,
      0,
      0,
      Math.PI / 2
    )
  );
  parts.push(surface(new BoxGeometry(0.12, 0.12, 0.72), '#edb87e', 0, 0.14, -0.17));
  return sculpture(parts, 1, (p, i, n, cast, s, c) => {
    const t = sinceImpact(cast);
    const pitch = s.phrase ? 0.3 + 0.46 * Math.min(1, t * 2.8) : -0.22;
    const pin = s.phrase ? 1 - Math.exp(-t * 5) : 0;
    p.position.set(
      (1 - cast.u) * 0.74,
      0.66 + Math.sin(Math.PI * cast.u) * 1.16 - pin * 0.46,
      cast.u * cast.length + pin * 0.49
    );
    p.rotation.set(
      pitch,
      0.68 + 0.48 * pin + 0.18 * (1 - cast.u),
      s.phrase ? 2 + 0.42 * Math.sin(t * 14) * Math.exp(-t * 2.2) : cast.u * 2
    );
  });
}
