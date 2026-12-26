// The names the arsenal streams agree on (docs/upgrades/CONNECT_AND_PLAY.md), read in one place by the client:
// weapon classes (shared/weapon-classes.js), code-built weapon records (shared/arsenal-procedural.js), the element
// an item is made of, and other players' public `gear { w, r, el, a, o, s }`. No three.js, no DOM.
import { ARSENAL_WEAPONS, ARSENAL_ARMOR, PROCEDURAL_WEAPONS, PROCEDURAL_KINDS, arsenalEntry, weaponEntry as sharedWeapon } from '../../../../shared/arsenal.js';
import { weaponClassOf as sharedClassOf, basicAttackFor, basicDps, blockOf } from '../../../../shared/weapon-classes.js';
import { OATHS, OATH_BY_ID } from '../../../../shared/oaths.js';

export { PROCEDURAL_KINDS, basicAttackFor, blockOf };
export const ELEMENTS = Object.freeze(OATHS.map((oath) => oath.element));
export const RARITY_IDS = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary']);
/** Rarity as an index 0..4 from an id, an index or an item. */
export function rarityIndex(value) {
  const raw = value && typeof value === 'object' ? value.rarity : value;
  if (Number.isFinite(raw)) return Math.max(0, Math.min(4, raw | 0));
  const at = RARITY_IDS.indexOf(String(raw ?? 'common').toLowerCase());
  return at < 0 ? (raw === 'relic' ? 4 : 0) : at;
}

/** A code-built record for any element and kind, including kinds the simulation does not (yet) hand out. */
export function proceduralRecord(element, kind) {
  const known = PROCEDURAL_WEAPONS[`arsenal:elemental/${element}-${kind}`];
  if (known) return known;
  return Object.freeze({ name: `${element} ${kind}`, family: PROCEDURAL_KINDS[kind]?.family ?? null, hit: 'slash', dims: [.2, 1, .05], build: Object.freeze({ kind, element, school: element }), preview: null });
}
export const proceduralWeapons = () => PROCEDURAL_WEAPONS;
export const isProcedural = (id) => !!PROCEDURAL_WEAPONS[id];
/** Any arsenal record: forged weapon, code-built weapon or armour piece. */
export const entryOf = (id) => (id ? arsenalEntry(id) : null);
/** A weapon record only (forged or code-built), never armour. */
export const weaponEntry = (id) => (id ? sharedWeapon(id) : null);
/** Every weapon id the game knows: the 75 forged pieces, then the code-built ones. */
export const allWeaponIds = () => [...Object.keys(ARSENAL_WEAPONS), ...Object.keys(PROCEDURAL_WEAPONS)];

/** Weapon class of an item or an arsenal key; with neither, the discipline's bare basic. */
export const weaponClassOf = (item, cls = 'ninja') => sharedClassOf(item, cls);
/** Element a weapon is made of, for its look: the item's own, a code-built piece's, else the wielder's Oath. */
export const lookElement = (item, oath) => (item?.element && ELEMENTS.includes(item.element) ? item.element : weaponEntry(item?.arsenal)?.build?.element ?? OATH_BY_ID[oath]?.element ?? null);

/** Public gear of another player, tolerant of anything missing: what to draw, or null when it says nothing usable. */
export function readGear(gear) {
  if (!gear || typeof gear !== 'object') return null;
  const key = (k) => (typeof k === 'string' && weaponEntry(k) ? k : null);
  const weapon = key(gear.w), offhand = key(gear.o), stowed = key(gear.s);
  const armor = Array.isArray(gear.a) ? gear.a.filter((k) => typeof k === 'string' && ARSENAL_ARMOR[k]).slice(0, 6) : [];
  if (!weapon && !offhand && !stowed && !armor.length) return null;
  return { weapon, offhand, stowed, rarity: rarityIndex(gear.r), element: ELEMENTS.includes(gear.el) ? gear.el : weaponEntry(weapon)?.build?.element ?? null, armor };
}

/**
 * What a weapon does in this hero's hands, for tooltips and comparison: the simulation's own slot-0 entry.
 * @returns {{ dps, damage, range, cooldown, form, classId, hand, sfx, element }} or null for anything but a weapon
 */
export function weaponRating(item, cls = 'ninja') {
  if (!item || item.slot !== 'weapon') return null;
  let entry; try { entry = basicAttackFor(cls, { weapon: item }); } catch { return null; }
  if (!entry) return null;
  const crit = Math.min(60, item.stats?.crit ?? 0) / 100, power = 1 + (item.stats?.power ?? 0) / 100;
  return { dps: +(basicDps(entry) * power * (1 + crit * .5)).toFixed(1), damage: entry.damage, range: entry.range, cooldown: entry.cooldown, form: entry.form ?? entry.shape, classId: entry.wclass ?? null, hand: entry.hand ?? 'right', sfx: entry.feel?.sfx ?? 'blade', element: item.element ?? null };
}
