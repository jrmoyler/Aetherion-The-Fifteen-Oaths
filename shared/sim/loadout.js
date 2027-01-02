// Authoritative Oath loadouts. The catalogue defines presentation and geometry; each technique carries its own recharge,
// cost and power (shared/technique-tuning.js). Foreign techniques (shared/sim/covenant.js) are priced alike, within foreignSlots.
import { equippedAbilityForSlot, hotbarFor } from '../abilities.js';
import { eteruForSlot, isEteruId } from '../eteru/index.js'; // matrix-sync
import { HIGH_STANDING, attuneTier, foreignSlotsFor, tooManyOaths, XP_PER_LEVEL } from '../covenant.js';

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
  if (tooManyOaths(p.oath, ids, (p.hotbar ?? []).slice(1).map((a) => a.id))) return { error: 'You can work two Oaths at a time: your own, and one that has taught you. Set down the other first.' };
  const ult = selected[4].foreign;
  if (ult && !(attuneTier(c.attune[ult] ?? 0) >= 4 && (c.accords.includes(ult) || Math.round(c.standing[ult] ?? 0) >= HIGH_STANDING))) {
    return { error: 'A foreign technique can be your signature only when you have mastered its element and hold high standing or an accord.' };
  }
  return { selected };
}

/** Written into every save. Saves without it date from when both heroes of an Oath carried nearly the same bar. */
export const BAR_VERSION = 2;
/** Fingerprints of those thirty first bars, Oath by Oath, ninja then sorcerer. */
const FIRST_BARS = '1bvwphs qgn78u 15j7wat opu07n 9t01vu 1jaq1lb 3g1cma 13fdu5n u16zes 32ddmz t9i6mr 19urazh 1v6tjd6 pdpx6i 1bhi8gj 1mq6gwb znt3qu rqrdzv mseh41 mseh41 9ttrrc a6tyrx 1ma0jtm cjkxh0 1uemiux 9r9bed 1wlewwi caxpab 10n3t98 80mv5x'.split(' ');
export function barPrint(ids) {
  let n = 2166136261;
  for (const c of ids.join('|')) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return n.toString(36);
}
/** True for an old save still on the bar it was given: it moves to the hero's new one. A bar the player chose stays theirs. */
export function onFirstBar(oath, cls, saved) {
  if (saved?.bar >= BAR_VERSION || !Array.isArray(saved?.loadout) || saved.loadout.length !== 5) return false;
  return FIRST_BARS[(Number(oath.slice(5)) - 1) * 2 + (cls === 'sorcerer' ? 1 : 0)] === barPrint(saved.loadout);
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
