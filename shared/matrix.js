// The Matrix source uses 23 schools. Physical damage and PvP still belong to the
// 15 Oaths. Atelier already maps each school to its canonical Oath.
import { MATRIX_COMMIT, MATRIX_ROWS } from './matrix.generated.js';

const MECHANICS = {
  weave: ['zone', 3.6, 'Bind three anchors. The web strikes once per second for three pulses.'],
  stance: ['self', 4, 'Gain 12% power for 8 seconds. Every third attack erupts around you.'],
  counter: ['self', 2, 'Guard for 2 seconds. Halve the next direct hit and retaliate against its source.'],
  worldshape: ['zone', 5, 'Raise a slowing domain that strikes four times, once per second.'],
  convergence: ['zone', 3.6, 'Detonate a nova. Hit a marked foe within 4 seconds of another technique for 30% more damage.'],
};
const FOUNDRY = ['tactical', 'systemic', 'signature'];
export const CATALYSTS = new Map();
export const MUTATIONS = new Map();

const MUTATION_EFFECT = {
  'delivery-metamorphosis':'echo in a 3 m area', morphogenesis:'root the foe',
  'recursive-manifestation':'echo on two foes', bifurcation:'split between three foes',
  'adaptive-persistence':'regenerate health', absorption:'drain health',
  reversal:'pull the foe towards you', 'kinetic-adaptation':'push the foe back',
  'phase-shift':'gain speed', transmutation:'shred armor', fusion:'expand the impact',
  degradation:'weaken the foe', 'resonant-evolution':'gain power',
  'targeting-adaptation':'expose the foe', ascension:'deal 30% more damage',
};

// The names and ordered school pairs come from Catalyst. Keep them available
// even in headless clients importing this module without the hotbar.
for (const [school, , , , contacts, mutations] of MATRIX_ROWS) {
  for (const [other, name, effect, magnitude] of contacts) {
    CATALYSTS.set(school + '/' + other, { name, effect, magnitude });
  }
  for (const [kind, name, family] of mutations) MUTATIONS.set(school + '/' + kind, { name, family });
}

export function withMatrix(base) {
  const out = Object.fromEntries(Object.entries(base).map(([id, list]) => [id, list.slice()]));
  for (const [row, [school, color, mechanics, skills, contacts]] of MATRIX_ROWS.entries()) {
    const list = Object.values(out).find(group => group.some(a => a.school === school && a.id.startsWith('matrix-atelier/')));
    const common = { school, element: list[0].element, sourceCommit: MATRIX_COMMIT };
    // A solo player can prime the two contacts the systemic cast does not carry.
    const primers = contacts.filter(([other]) => other !== skills[1][7]);
    for (const [family, slug, name, reach, accent, castAnim] of mechanics) {
      const [shape, radius, hint] = MECHANICS[family];
      const primer = family === 'weave' ? primers[0] : family === 'worldshape' ? primers[1] : null;
      const combo = primer ? ' Within 4s, hit with a different ' + school + ' technique to trigger ' + primer[1] + ' (' + primer[2] + ').' : '';
      list.push({ ...common, id: 'mechanics/' + family + '/' + slug, kind:'mechanic', family,
        name, accent, castAnim, shape, radius, range: shape === 'self' ? 0 : reach, hint:hint + combo, primer:primer?.[0], primedName:primer?.[1],
        sigil: row * 8 + Object.keys(MECHANICS).indexOf(family) });
    }
    for (const [tier, [name, delivery, reach, width, speed, repeat, interval, secondary, healing]] of skills.entries()) {
      const family = FOUNDRY[tier];
      const shape = healing ? 'self' : delivery === 'projectile' ? 'projectile' :
        ['beam','tether'].includes(delivery) ? 'line' : delivery === 'summon' ? 'summon' : 'zone';
      const radius = shape === 'zone' ? Math.max(1.5, width) : shape === 'line' ? Math.max(.8, width) : width;
      const catalyst = CATALYSTS.get(school + '/' + secondary);
      const mutation = tier ? MUTATIONS.get(school + (tier === 1 ? '/intrinsic' : '/reactive')) : null;
      const detail = healing ? 'Mend your wounds and regenerate for 3 seconds.' : shape === 'summon' ?
        'Summon a companion to fight at your side.' :
        (repeat > 1 ? 'Release ' + repeat + ' strikes.' : 'Release one strike.');
      const bonus = catalyst ? ' Primes ' + secondary + ' for ' + catalyst.name + ' (' + catalyst.effect + ').' : '';
      const evolve = mutation ? ' ' + mutation.name + ' lets you ' + MUTATION_EFFECT[mutation.family]
        + (tier === 1 ? ' on impact.' : ' if another technique hit the foe within 4s.') : '';
      list.push({ ...common, id:'foundry/' + name.toLowerCase().replaceAll(' ','-'), kind:'foundry', family,
        name, accent:color, shape, range:healing ? 0 : shape === 'summon' ? 2 : reach, radius, speed, delivery, secondary,
        repeat: healing || shape === 'summon' ? 1 : repeat, interval:interval / 30, healing,
        hint:detail + bonus + evolve, sigil: row * 8 + 5 + tier });
    }
  }
  return out;
}
