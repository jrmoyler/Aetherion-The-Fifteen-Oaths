import { plate, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#211a35', '#543e64', '#b68a94', '#edc89c'];

export function createSignature() {
  // Each upright is an open, branching rune cut from forged stock.
  const rune = chased(
    [
      plate(
        [
          [-0.12, 0],
          [0.02, -0.18],
          [0.15, 0.13],
          [0.12, 0.76],
          [0.63, 1.28],
          [0.52, 1.45],
          [0.1, 1.07],
          [0.1, 1.84],
          [-0.02, 2.02],
          [-0.13, 1.84],
          [-0.12, 1.47],
          [-0.48, 1.74],
          [-0.58, 1.59],
          [-0.13, 1.16]
        ],
        0.16,
        body
      ),
      wire(
        [
          [0, 0.1, 0.1],
          [0, 0.77, 0.1],
          [0.49, 1.29, 0.1]
        ],
        0.033,
        light
      ),
      plate(
        [
          [-0.14, 0.26],
          [0.14, 0.26],
          [0.14, 0.35],
          [-0.14, 0.35]
        ],
        0.23,
        trim
      )
    ],
    5,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        breakaway = clamp((t - 0.62) * 2.5),
        a = (tau * i) / n;
      polar(p, a, s.radius * (0.52 + 0.31 * breakaway), 0.08 + 0.24 * Math.sin(breakaway * Math.PI), cast);
      // The binding buckles at each joint before the staves peel open.
      const recoil = Math.sin(Math.PI * breakaway) * Math.sin(2.2 * i + 9 * breakaway);
      p.position.y += 0.16 * recoil;
      p.rotation.z = (i % 2 ? 1 : -1) * breakaway * 0.8 + 0.19 * recoil;
      p.scale.x = 1.14;
      p.rotation.x = 0.8 * (1 - cast.u) - 0.3 + 0.9 * breakaway;
    }
  );
  const brand = chased(
    [
      plate(
        [
          [-0.14, -0.7],
          [0.13, -0.7],
          [0.13, 0.08],
          [0.57, 0.49],
          [0.42, 0.59],
          [0.12, 0.35],
          [0.12, 0.86],
          [-0.14, 0.7]
        ],
        0.07,
        trim
      )
    ],
    5,
    (p, i, n, cast, s) => {
      const a = (tau * i) / n;
      polar(p, a, s.radius * 0.34, 0.06, cast);
      p.rotateX(-Math.PI / 2);
      p.scale.y = 0.44 + clamp(sinceImpact(cast) * 2);
    }
  );
  return assembly(rune, brand);
}
