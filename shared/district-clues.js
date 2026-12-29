// "Look closer": where in each court the plate's hidden detail can be found, in the ward's own metres (see ward-plan.js).
// Every spot is on a line the court's trial already runs, so it can always be reached on foot. Order is plate number.
import { wards } from './ward-plan.js';

export const CLUE_RANGE = 2.4;
export const CLUE_GOLD = 5;
const spots = [
  [-5, 45, 'Look under the landing'], [-5, 44.5, 'Inspect the smooth recess'], [7, 48, 'Feel under the last rail'],
  [9, 44.5, 'Lift the loose floor'], [-3, 46, 'Check the serving hatch'], [9, 44, 'Look through the backdrop'],
  [-8, 44, 'Look at the patched screen'], [10, 47, 'Turn the brake shoe over'], [0, 42, 'Follow the steam into the wall'],
  [5, 47, 'Look for the candle’s reflection'], [6, 45, 'Follow the glass under the thumb'], [2, 46, 'Look inside the charred trunk'],
  [12, 44.5, 'Read the address through the ice'], [5, 47, 'Shine a lantern through the rib'], [13, 58, 'Look below the grandstand'],
  [0, 48, 'Look beneath the deck'], [-2, 44, 'Close the shutters'], [0, 47, 'Line up the prints and the ford'],
  [0, 41.25, 'Count the handprints'], [4, 46.5, 'Look under the spool'], [0, 46, 'Look under the cradle'],
  [14, 46, 'Look behind the mirrored wheel'], [0, 40, 'Look under the root'], [10, 44.5, 'Roll the towel cart aside'],
  [8, 44, 'Read the tag on the watering can'], [7, 46, 'Search the prop room'], [5, 42.5, 'Turn the driftwood over'],
  [6, 48, 'Look for the unmatched attic'], [6, 46, 'Open the suitcase'], [2.5, 45, 'Listen to the antlers'],
  [7, 44.5, 'Feel the seam of the bell'], [0, 37, 'Look beneath the autumn cam'],
];
const clues = spots.map(([u, d, label], i) => Object.freeze({ u, d, label, ...wards[i].world(u, d) }));

export const clueAt = (n) => clues[n - 1];
export const atClue = (p, n) => { const c = clues[n - 1]; return (p.x - c.x) ** 2 + (p.z - c.z) ** 2 <= CLUE_RANGE ** 2; };
