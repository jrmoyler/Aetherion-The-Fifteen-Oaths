import { Shape, ExtrudeGeometry } from 'three';
import { sculpture, surface } from './Sculpture.js';

// A recurved eclipse blade cut from a crescent rather than a complete disc.
export function createSignature() {
  const moon = new Shape();
  moon.moveTo(-0.72, -0.82);
  moon.bezierCurveTo(1.27, -0.79, 1.39, 0.91, -0.58, 1.15);
  moon.bezierCurveTo(0.3, 0.62, 0.27, -0.16, -0.72, -0.82);
  const crescent = new ExtrudeGeometry(moon, {
    depth: 0.12,
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 20
  });
  return sculpture([surface(crescent, '#574963')], 5, (p, i, n, cast, s, c) => {
    const wing = (i - 2) / 2;
    const sweep = Math.sin(cast.u * Math.PI) * c.sweep;
    // Gather the five flying crescents into a vertical eclipse shutter.
    // As its aperture contracts, the curved blades slide over one another.
    const settle = s.phrase ? Math.min(1, (cast.impactTime + cast.fadeTime) / 0.88) : 0;
    const fold = settle * settle * (3 - 2 * settle);
    const angle = (i * Math.PI * 2) / n + cast.age * 0.42 * c.heroSpin;
    const reach = 1.15 + 0.34 * Math.cos(cast.age * 2.3);
    p.position.set(
      (wing * 1.28 + sweep) * (1 - fold) + Math.cos(angle) * reach * fold,
      (0.85 + 0.4 * (1 - Math.abs(wing))) * (1 - fold) + (1.65 + Math.sin(angle) * reach) * fold,
      cast.u * cast.length - Math.abs(wing) * (1.1 - fold * 0.85)
    );
    p.rotation.set(
      -0.35 * (1 - fold),
      0.45 * wing * (1 - fold),
      -0.75 * wing * (1 - fold) + angle * fold + Math.sin(cast.age * 2.2) * 0.22 * c.heroSwing
    );
    p.scale.setScalar(1 - 0.18 * Math.abs(wing));
  });
}
