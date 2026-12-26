// Arsenal Forge registry: which forged weapon and armor piece stands behind each piece of gear.
// Pure data and deterministic lookups, shared by the simulation (item identity) and the client (models, icons).
import { ARSENAL_WEAPONS, ARSENAL_ARMOR, ARSENAL_COMMIT, ARSENAL_REVISION } from './arsenal.generated.js';
import { PROCEDURAL_WEAPONS, PROCEDURAL_KINDS, WEAPON_KINDS, OFFHAND_KINDS, elementalKey } from './arsenal-procedural.js';
import { OATH_BY_ID } from './oaths.js';

export { ARSENAL_WEAPONS, ARSENAL_ARMOR, ARSENAL_COMMIT, ARSENAL_REVISION, PROCEDURAL_WEAPONS };

const W = (key) => `arsenal:${key}`;
// Canon names each discipline's weapon (shared/oaths.js). The first entry is the forged piece closest to that
// description; the rest are kindred pieces that rare drops take. Epic and legendary drops never draw from here:
// they take the exalted pieces below, so the best loot is recognisable at a glance.
export const CANON_ARMS = Object.freeze({
  'oath-01': { ninja: ['short_blades/kukri', 'heavy_impact/war-axe'], sorcerer: ['tech_ranged/grenade-launcher', 'tech_ranged/beam-projector'] },
  'oath-02': { ninja: ['swords/saber', 'swords/katana'], sorcerer: ['archery/repeating-crossbow', 'archery/crossbow'] },
  'oath-03': { ninja: ['flexible/whip', 'flexible/weighted-chain', 'flexible/rope-dart'], sorcerer: ['casting_implements/channeling-rod', 'polearms/trident'] },
  'oath-04': { ninja: ['polearms/glaive', 'polearms/trident'], sorcerer: ['casting_implements/crystal-staff', 'casting_implements/oak-staff'] },
  'oath-05': { ninja: ['short_blades/dagger', 'short_blades/punch-dagger', 'manifested/crystal-scythe'], sorcerer: ['heavy_impact/flanged-mace', 'casting_implements/scepter'] },
  'oath-06': { ninja: ['thrown/chakram', 'thrown/boomerang'], sorcerer: ['casting_implements/wand', 'ritual/talisman-array'] },
  'oath-07': { ninja: ['archery/recurve-bow', 'archery/longbow', 'archery/composite-bow'], sorcerer: ['casting_implements/oak-staff', 'casting_implements/crystal-staff'] },
  'oath-08': { ninja: ['swords/saber', 'short_blades/kukri'], sorcerer: ['archery/crossbow', 'archery/repeating-crossbow'] },
  'oath-09': { ninja: ['short_blades/tanto', 'swords/longsword'], sorcerer: ['casting_implements/crystal-staff', 'casting_implements/scepter'] },
  'oath-10': { ninja: ['flexible/meteor-hammer', 'flexible/weighted-chain'], sorcerer: ['casting_implements/channeling-rod', 'ritual/relic-orb'] },
  'oath-11': { ninja: ['heavy_impact/war-axe', 'heavy_impact/military-pick'], sorcerer: ['heavy_impact/flanged-mace', 'casting_implements/scepter'] },
  'oath-12': { ninja: ['flexible/chain-sickle', 'flexible/whip'], sorcerer: ['martial/cestus', 'martial/talons', 'integrated/energy-gauntlet'] },
  'oath-13': { ninja: ['swords/rapier', 'swords/saber'], sorcerer: ['ritual/grimoire', 'ritual/rune-tablet'] },
  'oath-14': { ninja: ['manifested/crystal-scythe', 'polearms/halberd'], sorcerer: ['ritual/ceremonial-seal', 'thrown/chakram'] },
  'oath-15': { ninja: ['heavy_impact/warhammer', 'integrated/servo-blade', 'martial/power-knuckles'], sorcerer: ['shields/kinetic-disc', 'shields/tower-shield'] },
});
// Exalted arms: the pieces only epic and legendary drops can be, by the discipline they suit. No rare is ever one of
// these, and no epic is ever a legendary piece. Manifested weapons are an Oath's element given an edge; great weapons,
// lances and rail arms are the heaviest thing a discipline can carry; deployables answer to the Oaths that build.
const X = (epic, legendary) => Object.freeze({ epic, legendary });
export const EXALTED_ARMS = Object.freeze({
  'oath-01': { ninja: X(['manifested/flame-sword'], ['heavy_impact/great-axe']), sorcerer: X(['tech_ranged/pulse-rifle', 'deployables/trip-mine'], ['tech_ranged/railgun']) },
  'oath-02': { ninja: X(['manifested/ice-spear'], ['swords/greatsword']), sorcerer: X(['manifested/ice-spear', 'deployables/turret'], ['deployables/sentry-node']) },
  'oath-03': { ninja: X(['thrown/kunai'], ['thrown/javelin']), sorcerer: X(['deployables/pulse-pylon'], ['tech_ranged/railgun']) },
  'oath-04': { ninja: X(['polearms/spear'], ['polearms/war-lance']), sorcerer: X(['integrated/wrist-emitter'], ['polearms/war-lance']) },
  'oath-05': { ninja: X(['martial/arm-blade'], ['short_blades/twin-shortblade']), sorcerer: X(['deployables/pulse-pylon'], ['deployables/sentry-node']) },
  'oath-06': { ninja: X(['thrown/shuriken'], ['thrown/javelin']), sorcerer: X(['integrated/wrist-emitter'], ['deployables/combat-drone']) },
  'oath-07': { ninja: X(['polearms/spear', 'thrown/kunai'], ['thrown/javelin']), sorcerer: X(['polearms/spear'], ['deployables/sentry-node']) },
  'oath-08': { ninja: X(['thrown/kunai'], ['short_blades/twin-shortblade']), sorcerer: X(['tech_ranged/sidearm', 'deployables/trip-mine'], ['tech_ranged/railgun']) },
  'oath-09': { ninja: X(['manifested/light-blade'], ['swords/greatsword']), sorcerer: X(['manifested/light-blade'], ['swords/greatsword']) },
  'oath-10': { ninja: X(['thrown/shuriken'], ['heavy_impact/great-axe']), sorcerer: X(['deployables/pulse-pylon'], ['deployables/combat-drone']) },
  'oath-11': { ninja: X(['martial/arm-blade'], ['heavy_impact/great-axe', 'martial/hook-claws']), sorcerer: X(['manifested/void-disc'], ['martial/hook-claws']) },
  'oath-12': { ninja: X(['thrown/kunai', 'martial/arm-blade'], ['martial/hook-claws']), sorcerer: X(['martial/arm-blade'], ['martial/hook-claws']) },
  'oath-13': { ninja: X(['thrown/shuriken', 'manifested/light-blade'], ['short_blades/twin-shortblade', 'swords/greatsword']), sorcerer: X(['manifested/void-disc'], ['deployables/sentry-node']) },
  'oath-14': { ninja: X(['polearms/spear'], ['polearms/war-lance']), sorcerer: X(['manifested/void-disc'], ['deployables/sentry-node']) },
  'oath-15': { ninja: X(['martial/arm-blade'], ['integrated/exo-arm']), sorcerer: X(['deployables/turret', 'integrated/shoulder-mount'], ['deployables/combat-drone', 'integrated/exo-arm']) },
});
/** Off-hand shields, plain to ornate: one forged shield per rarity tier. */
export const SHIELD_LADDER = Object.freeze(['shields/buckler', 'shields/round-shield', 'shields/kite-shield', 'shields/tower-shield', 'shields/kinetic-disc']);
/** Percent of rare, epic and legendary weapon or shield rolls that come out as a code-built elemental piece instead. */
export const ELEMENTAL_CHANCE = Object.freeze([0, 0, 10, 25, 35]);
// Gear slot -> Arsenal armor families. Five pieces per family, ordered plain to ornate, one per rarity tier.
export const ARMOR_FAMILIES = Object.freeze({
  head: ['helmet', 'mask'], chest: ['chest', 'robe'], hands: ['glove', 'arm'], legs: ['legs', 'belt'], feet: ['boot'], trinket: ['accessory'],
});
// What a piece is called decides which family it is: a Robe is a robe and a Cuirass is plate, whoever wears it.
const NOUN_FAMILY = Object.freeze({
  Helm: 'helmet', Hood: 'helmet', Circlet: 'helmet', Visor: 'mask', Mask: 'mask',
  Cuirass: 'chest', Harness: 'chest', Vestment: 'robe', Coat: 'robe', Robe: 'robe',
  Gauntlets: 'glove', Grips: 'glove', Wraps: 'arm', Bracers: 'arm',
  Greaves: 'legs', Leggings: 'legs', Trousers: 'legs', Tassets: 'belt',
});
const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

/** Small stable hash, so a drop keeps its look without consuming the simulation's random stream. */
export function stableIndex(text, modulo) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0) % modulo;
}

/** The forged weapon a discipline carries by canon. */
export function canonWeapon(oath, cls) {
  const list = CANON_ARMS[oath]?.[cls] ?? CANON_ARMS['oath-09'].ninja;
  return W(list[0]);
}

/**
 * Arsenal id for a generated gear piece, decided by the item seed alone so a drop keeps its look.
 * Weapons climb a ladder: common and uncommon are the discipline's canon piece, rare a kindred piece, epic and
 * legendary an exalted piece no lower tier can be. Off-hand shields climb SHIELD_LADDER. From rare upward a share
 * of weapons and shields (ELEMENTAL_CHANCE) are code-built pieces in the element of the Oath the gear comes from.
 * `forge` forces that: true, or { kind, element } to name either.
 */
export function arsenalForGear({ slot, oath, cls, rarity, seed = '', name = '', forge = null }) {
  const rank = RARITY_RANK[rarity] ?? 0;
  if (slot === 'weapon' || slot === 'offhand') {
    if (forge || stableIndex(`${seed}:element`, 100) < ELEMENTAL_CHANCE[rank]) {
      const kinds = slot === 'weapon' ? WEAPON_KINDS : OFFHAND_KINDS;
      const kind = kinds.includes(forge?.kind) ? forge.kind : kinds[stableIndex(`${seed}:kind`, kinds.length)];
      const element = OATH_BY_ID[oath]?.element ?? 'light';
      return elementalKey(PROCEDURAL_WEAPONS[elementalKey(forge?.element, kind)] ? forge.element : element, kind);
    }
    if (slot === 'offhand') return W(SHIELD_LADDER[rank]);
    const list = CANON_ARMS[oath]?.[cls] ?? CANON_ARMS['oath-09'].ninja;
    if (rank < 2) return W(list[0]);
    const exalted = EXALTED_ARMS[oath]?.[cls] ?? EXALTED_ARMS['oath-09'].ninja;
    const pool = rank === 2 ? list.slice(1) : rank === 3 ? exalted.epic : exalted.legendary;
    return W(pool[stableIndex(seed, pool.length)]);
  }
  const families = ARMOR_FAMILIES[slot];
  if (!families) return null;
  // The name decides where it can; otherwise sorcerers favour the cloth family (robe, mask, arm wraps).
  const noun = name.split(' ').find((word) => NOUN_FAMILY[word] && families.includes(NOUN_FAMILY[word]));
  const family = noun ? NOUN_FAMILY[noun] : families.length > 1 && cls === 'sorcerer' ? families[1] : families[0];
  return `arsenal:armor/${family}/${String(rank + 1).padStart(2, '0')}`;
}

/** The record behind an arsenal id: a forged weapon, a code-built weapon (it has `build` and no `lods`), or an armor piece. */
export const arsenalEntry = (id) => ARSENAL_WEAPONS[id] ?? PROCEDURAL_WEAPONS[id] ?? ARSENAL_ARMOR[id] ?? null;
/** The weapon record behind an id (forged or code-built), or null for armor and unknown ids. */
export const weaponEntry = (id) => ARSENAL_WEAPONS[id] ?? PROCEDURAL_WEAPONS[id] ?? null;
/** Longest measured dimension in metres: a weapon's real reach as modelled, for tooltips. */
export const arsenalLength = (id) => { const e = weaponEntry(id); return e ? Math.max(...e.dims) : null; };
/** Lowest rarity rank a forged weapon can drop at as a weapon: 0 canon or kindred, 3 epic, 4 legendary. For badges. */
export const EXALTED_RANK = Object.freeze(Object.fromEntries(Object.values(EXALTED_ARMS).flatMap((o) => Object.values(o)).flatMap((x) => [...x.epic.map((k) => [W(k), 3]), ...x.legendary.map((k) => [W(k), 4])])));
export { PROCEDURAL_KINDS };
export const FAMILY_LABEL = Object.freeze({
  swords: 'Sword', short_blades: 'Short blade', polearms: 'Polearm', heavy_impact: 'Heavy weapon', archery: 'Bow', casting_implements: 'Casting implement',
  ritual: 'Ritual focus', martial: 'Martial weapon', flexible: 'Flexible weapon', thrown: 'Thrown weapon', tech_ranged: 'Tech firearm', integrated: 'Integrated arm',
  shields: 'Shield', manifested: 'Manifested weapon', deployables: 'Deployable',
});
