// What an Oath and a fighting style feel like in the hand, for the hero picker. Numbers come from the rules, never from here.
import { CLASSES } from '@shared/oaths.js';
import { ultimateFor, ULT_UNLOCK_LEVEL } from '@shared/ultimates.js';

/** One line per Oath, true of both of its kits. */
export const IN_A_FIGHT = {
  'oath-01': 'Set the ground alight and keep them standing in it.',
  'oath-02': 'Freeze them where they stand, then shatter what cannot move.',
  'oath-03': 'Lightning that jumps from one body to the next. Best against a crowd.',
  'oath-04': 'Waves and whirlpools that drag enemies where you want them.',
  'oath-05': 'Raise stone and crystal under their feet, and wall off the way out.',
  'oath-06': 'Wind that lifts, throws and cuts in long lines.',
  'oath-07': 'Plant it and let it grow. Roots hold while seeds and spores do the work.',
  'oath-08': 'Poison that keeps working after you have moved on.',
  'oath-09': 'Beams and falling light with long reach and clear marks. A good first Oath.',
  'oath-10': 'Gravity drags a crowd together, then crushes it.',
  'oath-11': 'Rifts, a night scythe, and a pool of dark that grips whoever enters.',
  'oath-12': 'Blood waves and thorns that drain whoever stands in them.',
  'oath-13': 'Spectral swords and a double of yourself. They strike where you are not.',
  'oath-14': 'Blink, rewind, stop the clock. For players who like to dance around a fight.',
  'oath-15': 'Rail slugs, ricochets and machines that fight beside you.',
};
const FEEL = {
  ninja: 'Fast and close. Step in, cut, slip out before the answer lands.',
  sorcerer: 'Patient and far. Pick your ground, place each spell, keep them off you.',
};

export function playstyle(oath, cls) {
  const c = CLASSES[cls], ult = ultimateFor(oath, cls);
  return {
    feel: FEEL[cls], fight: IN_A_FIGHT[oath],
    facts: [['Health', c.hp], ['Mana', c.mp], ['Reach', `${Math.round(c.basicRange)} m`]],
    ultimate: ult && { name: ult.name, line: ult.tagline, level: ULT_UNLOCK_LEVEL },
  };
}
