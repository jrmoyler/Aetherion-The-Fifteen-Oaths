import { LAYER } from '../../../core/Layers.js';
import { TAU, strip, ribbons, airMaterial } from '../../../assets/codex/signatures/WindAir.js';
import { poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';

/**
 * Vacuum Riposte as air: no plates, no sickle blades (a fan of bladed vanes reads as a
 * feathered wing). The guard is a spiral of swept streamlines drawn in round an open eye
 * in the middle: the open space the player sees through. On the riposte the same spiral
 * flares outward and throws its streaks forward. Everything is ribbons on the shared
 * wind-air shader, driven by the presentation's own `terrainTime`.
 */
const ARMS = 8;
function arm(impact, k) {
  const arms = ARMS;
  {
    const a0 = (TAU * k) / arms;
    return ribbons([
      strip(
        52,
        (t, c, w) => {
          const ang = a0 + TAU * (impact ? 0.55 : 0.8) * t;
          const r = impact ? 0.35 + 1.15 * Math.pow(t, 1.1) : 0.42 + 0.62 * Math.pow(t, 0.9);
          c[0] = Math.cos(ang) * r;
          c[1] = Math.sin(ang) * r;
          c[2] = (impact ? 0.55 * t : 0.08 * Math.sin(t * 7 + k)) ;
          const hw = (impact ? 0.1 : 0.085) * (0.55 + 0.7 * Math.sin(Math.PI * t));
          w[0] = Math.cos(ang + 0.5) * hw;
          w[1] = Math.sin(ang + 0.5) * hw;
          w[2] = 0;
        },
        k * 0.17 + 0.25
      )
    ]);
  }
}

/** Add the streamline spiral (one ribbon mesh per arm) to a guard / riposte root. */
export function buildVacuumRiposteAir(v, root, impact, mark) {
  const mk = poolMaterial(v, 'counter-wind-air', () => {
    const m = airMaterial({ uTime: v.terrainTime });
    m.uniforms.uLanes.value = 3;
    m.uniforms.uFlow.value = 2.2;
    m.uniforms.uOpacity.value = 0.95;
    m.uniforms.uHot.value = 0.5;
    m.uniforms.uDeep.value.set('#0a4a55');
    m.uniforms.uBody.value.set('#4fd9d0');
    m.uniforms.uLight.value.set('#e6fffb');
    return m;
  });
  for (let k = 0; k < ARMS; k++) {
    const gk = poolGeometry(v, `counter-wind-arm:${impact ? 'i' : 'g'}${k}`, () => arm(impact, k));
    const mesh = v.mesh(gk, mk, root, 0, impact ? 1.28 : 1.04, impact ? 0.2 : 0.98, impact ? 1.35 : 1.15);
    mesh.name = 'counter-wind-arm';
    mesh.layers.set(LAYER.VFX);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 14;
    if (impact) mark(mesh, { spread: 0.1 + 0.03 * k, rise: 0.25, roll: 0.12 * (k % 2 ? 1 : -1) });
    else mark(mesh, 'facet', k);
  }
  return true;
}
