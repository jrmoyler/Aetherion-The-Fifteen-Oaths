// What a returning player is reminded of. Pure: tested in node, drawn by recap.js.
import { PERKS, checkPurchase } from '../../../shared/sim/mastery.js';
import { trackedObjective } from './questNavigation.js';
import { opening } from './heroStage.js';
import { theOath } from './words.js';
import { soFar } from './storySoFar.js';
export { opening };

const away = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z));
const stock = (you, key) => (Array.isArray(you.inventory) ? you.inventory : []).filter((i) => i?.key === key).reduce((n, i) => n + (i.qty ?? 1), 0);

/** One thing worth ten minutes, most useful first. `window` is what its button opens. */
export function suggestion({ you = {}, level = 1, xp = 0, next = 0, pos = { x: 0, z: 0 }, rifts = [], shrines = new Set(), realms = [] }) {
  const mastery = { shards: you.mastery?.shards ?? 0, perks: you.mastery?.perks ?? {} };
  if (mastery.shards && PERKS.some((p) => { const c = checkPurchase(mastery, p.id); return c?.ok && !c.change; })) return { text: `Spend your ${mastery.shards} Weave Shards on a mastery.`, window: 'mastery', label: 'Open Mastery' };
  const rift = rifts.filter((r) => Number.isFinite(r.x) && !r.active).sort((a, b) => away(a, pos) - away(b, pos))[0];
  if (rift && away(rift, pos) < 900) return { text: `Seal the rift ${away(rift, pos)} m away for shards and gear.`, window: 'map', label: 'Show on map' };
  if (next > 0 && xp / next >= .7) return { text: `You are ${Math.ceil((1 - xp / next) * 100)}% short of level ${level + 1}. A camp or two will do it.`, window: 'map', label: 'Open the map' };
  if (stock(you, 'potion') < 2) return { text: 'You are nearly out of Restorative Draughts. Craft some or buy them from a quartermaster.', window: 'wilds', label: 'Open Craft' };
  const shrine = realms.filter((o) => !shrines.has(o.id)).map((o) => ({ o, d: away({ x: o.center[0], z: o.center[1] }, pos) })).sort((a, b) => a.d - b.d)[0];
  if (shrine) return { text: `Attune the shrine of ${theOath(shrine.o.name)}. You can travel there from then on.`, window: 'map', label: 'Open the map' };
  return { text: 'Hunt a regional guardian for a new best time.', window: 'records', label: 'Open Records' };
}

/** character: {oath, cls}; without one there is no history to tell. lore: the saga's index, for the names of finished tales. */
export function recapOf({ quests, realm, character = null, lore = null, ...state }) {
  const quest = trackedObjective(quests), pos = state.pos ?? { x: 0, z: 0 };
  return {
    where: `${realm?.name ?? 'The open road'} · Level ${state.level ?? 1}`,
    ...(character ? soFar({ you: state.you, quests: [...quests.values()], ...character, lore }) : { happened: quest ? opening(quest.text) : '', chose: '' }),
    next: quest ? `${quest.objective || quest.waypoint.label || quest.title}, ${away(quest.waypoint, pos)} m away` : 'Your story has no open step. The realms are yours to roam.',
    ten: suggestion({ ...state, pos }),
  };
}
