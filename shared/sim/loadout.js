// Authoritative Oath loadouts. Catalog defines presentation/geometry; each class slot
// retains bounded slot costs; damage and windup follow the selected shape.
// Foreign techniques (shared/sim/covenant.js) take the same slot costs, within foreignSlots.
import { equippedAbilityForSlot, hotbarFor } from '../abilities.js';
import { eteruForSlot, isEteruId } from '../eteru/index.js'; // matrix-sync
import { HIGH_STANDING, attuneTier, foreignSlotsFor, XP_PER_LEVEL } from '../covenant.js';

export function abilityForSlot(oath, cls, slot, id, learned, p) {
  // matrix-sync: an Eteru cast the character has unlocked sits in a slot like any other technique
  return equippedAbilityForSlot(oath, cls, slot, id, learned) ?? (isEteruId(id) ? eteruForSlot(p, slot, id) : null);
}

const OWN_ONLY = 'Choose five unique abilities belonging to your Oath.';

/** Slots open to foreign techniques for a character ({oath, lvl, covenant}). */
export function foreignSlots(p) {
  const xp = (p.covenant?.attune[p.oath] ?? 0) + (p.lvl - 1) * XP_PER_LEVEL;
  return p.covenant ? foreignSlotsFor(attuneTier(xp, true), p.lvl) : 0;
}

/** Resolve five ids for a character: {selected} or {error}, one plain sentence. */
export function selectLoadout(p, ids) {
  const c = p.covenant;
  const selected = ids.map((id, i) => abilityForSlot(p.oath, p.cls, i + 1, id, c?.learned, p));
  if (selected.some((a) => !a)) return { error: c?.learned.length ? 'Choose five unique abilities of your Oath, or foreign ones you have learned.' : OWN_ONLY };
  const limit = foreignSlots(p), foreign = selected.filter((a) => a.foreign).length;
  if (foreign > limit) return { error: `You can carry ${limit} foreign technique${limit === 1 ? '' : 's'} for now. Deepen your own element to carry more.` };
  const ult = selected[4].foreign;
  if (ult && !(attuneTier(c.attune[ult] ?? 0) >= 4 && (c.accords.includes(ult) || Math.round(c.standing[ult] ?? 0) >= HIGH_STANDING))) {
    return { error: 'A foreign technique can be your signature only when you have mastered its element and hold high standing or an accord.' };
  }
  return { selected };
}

/** Rebuild a saved hotbar. A foreign entry that no longer holds gives way to a technique of the Oath. */
export function restoreLoadout(oath, cls, ids, p) {
  const defaults = hotbarFor(oath, cls);
  if (!Array.isArray(ids) || ids.length !== 5 || new Set(ids).size !== 5) return defaults;
  const learned = p?.covenant?.learned ?? [];
  const selected = ids.map((id, i) => abilityForSlot(oath, cls, i + 1, id, learned, p));
  if (!selected.every(Boolean)) return defaults;
  let left = p ? foreignSlots(p) : 0;
  for (let i = 0; i < 5; i++) {
    const f = selected[i].foreign;
    if (!f || (left > 0 && (i < 4 || attuneTier(p.covenant.attune[f] ?? 0) >= 4))) { if (f) left--; continue; }
    selected[i] = ownInstead(oath, cls, i, selected);
  }
  return [defaults[0], ...selected];
}

/** The first default technique not already carried, tuned for slot index i (0..4). */
export function ownInstead(oath, cls, i, selected) {
  const defaults = hotbarFor(oath, cls).slice(1), held = new Set(selected.map((a) => a.id));
  const pick = [defaults[i], ...defaults].find((a) => !held.has(a.id)) ?? defaults[i];
  return pick === defaults[i] ? pick : abilityForSlot(oath, cls, i + 1, pick.id);
}
