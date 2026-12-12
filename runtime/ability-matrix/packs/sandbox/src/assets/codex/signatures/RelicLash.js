import { TorusGeometry, Vector3 } from 'three';
import { assembly, sculpture, surface, turned } from './Sculpture.js';
import { createHolyRadiance } from '../../holy/HolyRadiance.js';

const first = new Vector3(),
  last = new Vector3(),
  tangent = new Vector3();
const forward = new Vector3(0, 0, 1);

// A raised bight travels from hand to tip. On arrival it overshoots the
// target sideways, pulls taut, and sends a smaller recoil back to the hand.
function lashPoint(out, t, cast, state, config) {
  const reach = cast.u * cast.length;
  const start = Math.min(1.35, reach * 0.4);
  const since = cast.impactTime + cast.fadeTime;
  const crest = state.phrase ? 1 - Math.min(1, since * 1.25) : cast.u;
  const wave = Math.exp(-Math.pow((t - crest) / 0.19, 2));
  const tension = state.phrase ? Math.exp(-since * 2.6) : 1;
  const fan = Math.sin(Math.PI * t);
  const snap = state.phrase ? Math.sin(since * 12) * Math.exp(-since * 3.6) : Math.sin(Math.PI * cast.u);
  out.set(
    0.65 * (1 - t) + (fan * (1.35 + 1.9 * wave) * tension + t * t * snap * 2.8) * config.heroSwing,
    0.4 + 0.65 * (1 - t) + tension * (wave * (0.5 + 1.7 * fan) + fan * 0.52),
    start + (reach - start) * t
  );
}

export function createSignature() {
  const link = new TorusGeometry(0.29, 0.055, 8, 20);
  link.scale(0.8, 1.46, 1);
  const chain = sculpture(
    [
      surface(link, '#785a33', 0, 0, 0, Math.PI / 2),
      surface(
        turned(
          [
            [0, -0.14],
            [0.095, 0],
            [0, 0.14]
          ],
          4
        ),
        '#e1c38b',
        0,
        0,
        -0.41,
        Math.PI / 2
      )
    ],
    18,
    (p, i, n, cast, s, c) => {
      lashPoint(first, i / n, cast, s, c);
      lashPoint(last, (i + 1) / n, cast, s, c);
      p.position.addVectors(first, last).multiplyScalar(0.5);
      tangent.subVectors(last, first);
      const span = Math.max(0.01, tangent.length());
      p.quaternion.setFromUnitVectors(forward, tangent.multiplyScalar(1 / span));
      p.rotateZ((i % 2) * Math.PI * 0.47);
      p.scale.set(0.46, 0.46, Math.max(0.06, span / (0.71 * Math.max(0.1, c.heroSize))));
    }
  );
  // The terminal seal has a dark glass core and three pierced bronze ribs.
  const pendant = [
    surface(
      turned(
        [
          [0, -0.65],
          [0.2, -0.22],
          [0.24, 0.12],
          [0, 0.37]
        ],
        6
      ),
      '#504245'
    )
  ];
  for (let rib = 0; rib < 3; rib++) {
    const cage = new TorusGeometry(0.32, 0.035, 8, 20);
    cage.scale(0.84, 1.72, 1);
    pendant.push(surface(cage, '#b79559', 0, -0.1, 0, 0, (rib * Math.PI) / 3));
  }
  const seal = sculpture(pendant, 1, (p, i, n, cast, s, c) => {
    lashPoint(p.position, 1, cast, s, c);
    p.position.y += 0.24 + 0.18 * Math.sin(cast.age * 4.2);
    p.rotation.set(0.59 + s.beat * 0.55, cast.age * 2.8, 0.36 * Math.sin(cast.age * 4.1));
    p.scale.setScalar(0.85);
  });
  return assembly(
    assembly(chain, seal),
    createHolyRadiance({ zone: false, radius: () => 2.1, pillars: 4, haloSize: 0.5, height: 1.35, glyph: 0.85, motes: 60 })
  );
}
