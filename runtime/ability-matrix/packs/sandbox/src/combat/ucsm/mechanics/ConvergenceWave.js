import { CONVERGENCE_FINALE, stepFinale } from './ConvergenceFinale.js';

/** The shape order also defines the path of a travelling secondary reaction. */
const disc = (x, z, r) => ({ kind: 'disc', x, z, r });
const rail = (ax, az, bx, bz, r) => ({ kind: 'capsule', ax, az, bx, bz, r });
const entries = [
  [
    'Atmospheric Ascension',
    'wind',
    'water',
    0.45,
    0.65,
    'Carry the first imprint through two updrafts downwind.',
    [disc(0, 0, 1.85), disc(-0.9, 2.4, 1.4), disc(0.5, 4.5, 1.1)],
  ],
  [
    'Harmonic Amplification',
    'sound',
    'earth',
    0.4,
    0.55,
    'A tuning fork sounds the center and echoes along its two tines.',
    [disc(0, 0, 1.45), rail(-1.2, 0, -1.2, 4, 0.57), rail(1.2, 0, 1.2, 4, 0.57)],
  ],
  [
    'Symbiotic Bloom',
    'nature',
    'water',
    0.6,
    0.5,
    'Three blooms root in a triangle and release the consumed element as pollen.',
    [disc(0, 0, 1.65), disc(-2.15, 1.7, 1.2), disc(2.15, 1.7, 1.2)],
  ],
  [
    'Mutagenic Confluence',
    'poison',
    'water',
    0.55,
    0.65,
    'A toxin culture ruptures at the center and spreads to two offset colonies.',
    [disc(0, 0, 1.7), disc(-1.8, -1, 1.15), disc(2.2, 0.55, 1.45)],
  ],
  [
    'Photonic Transmutation',
    'light',
    'illusion',
    0.46,
    1.15,
    'Focus a narrow beam through three lenses. Its light exposes targets along the sightline.',
    [rail(0, -1.4, 0, 6, 0.62)],
  ],
  [
    'Sacred Concordance',
    'holy',
    'poison',
    0.64,
    0.38,
    'Consecrate an archway. Allies sheltering below it gain a shield.',
    [disc(0, 0, 2.8)],
  ],
  [
    'Stellar Synthesis',
    'cosmic',
    'time',
    0.52,
    0.72,
    'Four stellar nodes hand off a captured element along a tilted orbit.',
    [disc(0, 0, 1.45), disc(2.25, 1.4, 1.1), disc(0, 3.1, 1.15), disc(-2.25, 1.4, 1.1)],
  ],
];

export const CONVERGENCE_WAVE = [...entries.map(
  ([name, element, ingredientExample, anticipation, damage, detail, localShapes]) =>
    Object.freeze({
      uid: 'mechanics/convergence/' + name.toLowerCase().replaceAll(' ', '-'),
      name,
      family: 'convergence',
      element,
      ingredientExample,
      pattern: element,
      anticipation,
      damage,
      detail,
      localShapes,
      range: 18,
      cost: 21,
      cooldown: 7,
      recovery: 0.55,
      castAnim: 'cast2',
      life: 2,
      radius: 3.8,
      maxIngredients: 3,
    }),
), ...CONVERGENCE_FINALE];

export function orientShape(shape, { position: [x, , z], direction: [dx, , dz] }) {
  const project = (u, v) => [x + u * dz + v * dx, z - u * dx + v * dz];
  if (shape.kind === 'disc') return disc(...project(shape.x, shape.z), shape.r);
  return rail(...project(shape.ax, shape.az), ...project(shape.bx, shape.bz), shape.r);
}

/** Secondary beats query positions at contact time. Missed beats expire, and
 * chain-derived imprints live for a fraction of the original field's life. */
export function stepConvergence(s, cast, tick) {
  const { command: c, preset: p, shapes, ingredient, started } = cast;
  const age = tick - started;
  if (age >= s.t(p.life) || !s.alive(c.ownerId)) return false;
  if (p.beats) return stepFinale(s, cast, age);
  const index = cast.next;
  const interval = p.element === 'sound' ? 0.3 : 0.39;
  if (age < s.t(interval * (index + 1))) return true;
  const area = shapes[index];
  const beat = { ...c, id: c.id + ':response:' + index };
  const inherited = ['wind', 'nature', 'cosmic'].includes(p.element);
  if (p.element === 'holy') {
    const team = s.m.entities.get(c.ownerId).teamId;
    const allies = [...s.m.entities.values()]
      .filter(
        (e) =>
          e.alive && e.teamId === team && Math.hypot(e.position[0] - area.x, e.position[2] - area.z) <= area.r,
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    for (const ally of allies.slice(0, s.b.maxTargets)) ally.shields = Math.max(ally.shields, 0.75);
  } else if (p.element === 'sound' || p.element === 'poison') {
    s.area(beat, area, p.damage * 0.5, { allowEgress: true });
  } else if (inherited) {
    s.emit(beat, {
      type: 'terrain-impact',
      element: ingredient,
      shape: area,
      position: [area.x, 0, area.z],
      durationTicks: s.t(0.8),
      depth: 1,
    });
  }
  cast.next++;
  return cast.next < shapes.length && p.element !== 'light';
}
