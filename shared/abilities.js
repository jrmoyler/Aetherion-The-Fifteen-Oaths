import { withMatrix } from './matrix.js';
import { ABILITIES_BY_OATH as BASE, KITS } from './abilities.generated.js';
import { basicAttackFor } from './weapon-classes.js';
import { tuneTechnique } from './technique-tuning.js';
import { identityOf } from './oath-identity.js';

export const ABILITIES_BY_OATH = withMatrix(BASE);
export { KITS };

/** Flat ability lookup by uid (e.g. "codex/riptide"). */
export const ABILITY_BY_ID = Object.fromEntries(
  Object.values(ABILITIES_BY_OATH).flat().map((a) => [a.id, a]),
);

/** Basic attack pseudo-ability id per class. */
export const BASIC_ATTACK = { ninja: 'basic/ninja', sorcerer: 'basic/sorcerer' };

const HOME_OATH = new Map(Object.entries(ABILITIES_BY_OATH).flatMap(([oath, list]) => list.map((a) => [a.id, oath])));

/**
 * Shared client/server tuning for an equipped slot (hotbar slots 1..5). A technique keeps its own recharge, cost and power
 * wherever it sits; the fifth place makes it the signature. `learned` lists foreign techniques this character was taught;
 * they carry `foreign: <oath id>`.
 */
export function equippedAbilityForSlot(oathId, cls, slot, id, learned = []) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 5 || typeof id !== 'string') return null;
  const home = HOME_OATH.get(id), foreign = home !== oathId;
  const ability = home && (!foreign || learned.includes(id)) ? ABILITY_BY_ID[id] : null;
  const hero = identityOf(oathId, cls);
  if (!ability || !hero) return null;
  return { ...ability, ...(foreign && { foreign: home }), slot: slot - 1, ...tuneTechnique(ability, slot === 5, hero.power) };
}

/**
 * Full 6-slot hotbar for an oath + class: slot 0 = basic attack, 1..4 = abilities, 5 = ultimate.
 * Slot 0 is built by shared/weapon-classes.js; with a weapon equipped it carries that weapon class's reach and rhythm.
 * Each entry merges catalog data (name, shape, radius, accent, glyph) with kit tuning
 * (cooldown, mana, damage, castTime). `learned`: foreign techniques the character may also equip.
 */
export function hotbarFor(oathId, cls, selectedIds, learned = []) {
  const kit = KITS[oathId]?.[cls] ?? [];
  // Slot 0 is the bare-handed basic here; the simulation swaps in the equipped weapon's class (basicAttackFor).
  const basic = basicAttackFor(cls);
  const defaults = kit.map((k) => ({ ...ABILITY_BY_ID[k.id], ...k }));
  if (selectedIds === undefined) return [basic, ...defaults];
  if (!Array.isArray(selectedIds) || selectedIds.length !== 5 || new Set(selectedIds).size !== 5) {
    throw new RangeError('Loadout must contain five unique abilities');
  }
  const selected = selectedIds.map((id, i) => equippedAbilityForSlot(oathId, cls, i + 1, id, learned));
  if (selected.some(a => !a)) throw new RangeError('Ability does not belong to this oath');
  return [basic, ...selected];
}
