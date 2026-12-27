// What an Oath and a fighting style feel like in the hand, for the hero picker. Numbers come from the rules, never from here.
import { CLASSES } from '@shared/oaths.js';
import { identityOf } from '@shared/oath-identity.js';
import { ultimateFor, ULT_UNLOCK_LEVEL } from '@shared/ultimates.js';

/** One line per Oath, true of both of its kits. */
export const IN_A_FIGHT = {
  'oath-01': 'Build the fire on one foe, then set it off.',
  'oath-02': 'Freeze them where they stand, then shatter what cannot move.',
  'oath-03': 'Lightning that jumps from one body to the next. Best against a crowd.',
  'oath-04': 'Water never stops. It hits harder for moving, and comes back to mend you.',
  'oath-05': 'Stone and crystal. Give no ground, and make them pay for coming to you.',
  'oath-06': 'Rhythm. Keep the run going, answer each note with another, and never pause.',
  'oath-07': 'Plant it and let it grow. Roots hold while seeds and spores do the work.',
  'oath-08': 'Poison that keeps working after you have moved on.',
  'oath-09': 'Beams and falling light that mend as they strike. Stay well, stay clear. A good first Oath.',
  'oath-10': 'Gravity drags a crowd together, then crushes it.',
  'oath-11': 'Wait for the moment. Strike from behind, after a miss, or when they are nearly gone.',
  'oath-12': 'Your own health is the fuel. Spend it, then drink it back.',
  'oath-13': 'Everything you do happens twice, if you vary it.',
  'oath-14': 'Bring your techniques back early, or have them strike again later.',
  'oath-15': 'Blades that run hot, and a machine that shoots what you point at.',
};
export function playstyle(oath, cls) {
  const c = CLASSES[cls], own = identityOf(oath, cls), ult = ultimateFor(oath, cls);
  return {
    name: own.name, feel: `${own.name}. ${own.rule}`, fight: IN_A_FIGHT[oath],
    facts: [['Health', c.hp], ['Mana', c.mp], ['Reach', `${Math.round(c.basicRange)} m`]],
    ultimate: ult && { name: ult.name, line: ult.tagline, level: ULT_UNLOCK_LEVEL },
  };
}
