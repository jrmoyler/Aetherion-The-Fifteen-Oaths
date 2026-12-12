import { FINAL_WEAVES } from './WeaveFinal.js';
// Production Bible dossiers 284–291. All distances are in metres, timings in seconds.
export const WEAVE_WAVE = Object.freeze([
  [
    'harmonic-interference',
    'Harmonic Interference',
    'sound',
    'standing-wave',
    'Close the triangle. Sound bursts at each junction where two conduits meet.',
    { radius: 1.35, damage: 0.85, pulse: 1.1 }
  ],
  [
    'worldroot-network',
    'Worldroot Network',
    'nature',
    'root-conduit',
    'Crossing roots bind opponents. Wounded allies on a connected root regain health.',
    { width: 0.55, heal: 0.12, pulse: 1.4, damage: 0.3 }
  ],
  [
    'plague-circuit',
    'Plague Circuit',
    'poison',
    'contamination',
    'Contamination travels from the first anchor along each conduit. Step over the moving front to avoid infection.',
    { radius: 0.9, pulse: 1.6, damage: 0.55 }
  ],
  [
    'helios-array',
    'Helios Array',
    'light',
    'solar-focus',
    'Collectors focus on one enemy crossing a lane. Complete the triangle to concentrate a third ray.',
    { width: 0.57, damage: 0.36, pulse: 1.25 }
  ],
  [
    'sanctum-concord',
    'Sanctum Concord',
    'holy',
    'sanctuary',
    'Stand on a consecrated path to reduce incoming damage. Breaking its shrines removes the protection.',
    { width: 0.85, reduction: 0.47, damage: 0 }
  ],
  [
    'constellation-engine',
    'Constellation Engine',
    'cosmic',
    'stellar-strike',
    'Three linked stars aim a falling strike at their common center. Moving an anchor changes the impact point.',
    { radius: 1.65, damage: 1.3, pulse: 1.6 }
  ],
  [
    'lagrangian-architecture',
    'Lagrangian Architecture',
    'gravity',
    'equilibrium',
    'Orbiting equilibrium points on each span divert hostile projectiles crossing their field.',
    { radius: 1.35, orbitPeriod: 2.2, damage: 0 }
  ],
  [
    'penumbra-web',
    'Penumbra Web',
    'shadow',
    'shadow-step',
    'Step onto your shadow lane to slip unseen to the farther anchor. Leave the lane before entering again.',
    { width: 0.58, damage: 0 }
  ],
  ...FINAL_WEAVES
]);

export const WAVE_STYLE = Object.freeze(
  Object.fromEntries(WEAVE_WAVE.map(([slug, , element]) => ['mechanics/weave/' + slug, element]))
);
