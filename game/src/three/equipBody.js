// Put a player's forged gear on a body that stands outside the world: the character window and previews.
import { arsenalWeaponOf, slingWeapon } from './arsenal.js';
import { wearArmor } from './arsenal-armor.js';

export const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];

/** Resolves once the gear is on (or could not be fitted); returns a release for the handles it made. */
export async function dressBody(body, { oath, cls }, equipment = {}, actorRoot = null) {
  const armor = ARMOR_SLOTS.map((slot) => equipment[slot]?.arsenal).filter(Boolean);
  const [weapon, worn] = await Promise.all([
    slingWeapon(body, arsenalWeaponOf(equipment.weapon ?? null, oath, cls), { lod: 1, actorRoot }).catch(() => null),
    armor.length ? wearArmor(body, armor, { oath, cls, root: actorRoot }).catch(() => null) : null,
  ]);
  return () => { weapon?.dispose(); worn?.dispose(); };
}
