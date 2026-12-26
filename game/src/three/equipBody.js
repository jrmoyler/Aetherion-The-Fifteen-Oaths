// Put a player's gear on a body that stands outside the world: the character window and previews.
import { carryArsenal, weaponLook } from './arsenal.js';
import { wearArmor } from './arsenal-armor.js';
import { weaponClassOf, rarityIndex, lookElement } from './forge/contract.js';

export const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];

/** Resolves once the gear is on (or could not be fitted); returns a release for the handles it made. */
export async function dressBody(body, { oath, cls }, equipment = {}, actorRoot = null) {
  const armor = ARMOR_SLOTS.map((slot) => equipment[slot]?.arsenal).filter(Boolean);
  // The window shows the same loadout the world does: drawn weapon, off hand, and the second weapon on the back.
  const main = weaponLook(equipment.weapon ?? null, oath, cls), hand = weaponClassOf(main.id, cls).hand;
  const carry = (item, stowed) => (item?.arsenal ? carryArsenal(body, item.arsenal, { lod: 1, actorRoot, rarity: rarityIndex(item), element: lookElement(item, oath), stowed }).catch(() => null) : null);
  const [weapon, off, second, worn] = await Promise.all([
    carryArsenal(body, main.id, { lod: 1, actorRoot, rarity: main.rarity, element: main.element }).catch(() => null),
    carry(equipment.offhand, hand === 'both' || hand === 'placed'), carry(equipment.weapon2, true),
    armor.length ? wearArmor(body, armor, { oath, cls, root: actorRoot }).catch(() => null) : null,
  ]);
  return () => { weapon?.dispose(); off?.dispose(); second?.dispose(); worn?.dispose(); };
}
