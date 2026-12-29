import { PERKS, TIER_GATE } from '../../../shared/sim/mastery.js';

// The first three medals follow the actual tier gates. Divide the remaining
// ranks into thirds, counting each mutually exclusive choice only once.
// Pure display data: there is no second progression track or saved medal.
const total = PERKS.reduce((sum, perk) => sum + (perk.pick ? 0 : perk.max), 0)
  + new Set(PERKS.filter(p => p.pick).map(p => p.pick)).size;
const medals = ['apprentice', 'journeyman', 'expert', 'master', 'grandmaster', 'exalted'];

export function masteryMedal(spent) {
  const step = spent < TIER_GATE[2] ? 0 : spent < TIER_GATE[3] ? 1
    : 2 + Math.floor(3 * (spent - TIER_GATE[3]) / (total - TIER_GATE[3]));
  return 'medal/' + medals[Math.min(medals.length - 1, step)];
}
