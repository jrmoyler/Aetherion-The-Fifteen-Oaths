import { prefs } from '../ui/prefs.js';
// Put a player's gear on a body that stands outside the world: the character window and previews.
import { wearArmor } from './arsenal-armor.js';

export const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];

/** Resolves once the gear is on (or could not be fitted); returns a release for the handles it made. */
export async function dressBody(body, { oath, cls }, equipment = {}, actorRoot = null) {
  const armor = ARMOR_SLOTS.map((slot) => equipment[slot]?.arsenal).filter(Boolean);
  // The window shows the same loadout the world does: drawn weapon, off hand, and the second weapon on the back.
  const { loadoutParts, carryArsenal } = await import('./arsenal.js');
  const parts = loadoutParts({ equipment: Object.keys(equipment).length ? equipment : null, oath, cls });
  const [worn, ...carried] = await Promise.all([
    armor.length ? wearArmor(body, prefs.get('oathLook') !== false ? ['trim', ...armor] : armor, { oath, cls, root: actorRoot }).catch(() => null) : null,
    ...parts.map((part) => carryArsenal(body, part.id, { lod: 1, actorRoot, rarity: part.rarity, element: part.element, stowed: part.stowed }).catch(() => null)),
  ]);
  return () => { worn?.dispose(); for (const handle of carried) handle?.dispose(); };
}
