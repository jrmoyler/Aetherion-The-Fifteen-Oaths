// The names the arsenal streams agree on (docs/upgrades/CONNECT_AND_PLAY.md), read through one thin adapter.
//
// The simulation side owns `shared/weapon-classes.js` (WEAPON_CLASSES, weaponClassOf), `shared/arsenal-procedural.js`
// (PROCEDURAL_WEAPONS), `item.element`, an `arsenalEntry()` that answers for either kind of record, and the public
// `gear: { w, r, el, a }` of every player. Each of those is optional here: when a module or an export is missing this
// file answers from its own tables, so the client runs (and is tested) on its own. No three.js, no DOM.
import * as sharedArsenal from '../../../../shared/arsenal.js';
import { OATHS, OATH_BY_ID } from '../../../../shared/oaths.js';

// Vite resolves the glob while it builds: a file that is not there simply leaves the object empty.
// Node (tests) has no import.meta.env; it uses the tables below, or loadContract() for the real modules.
const found = import.meta.env ? import.meta.glob(['../../../../shared/weapon-classes.js', '../../../../shared/arsenal-procedural.js'], { eager: true }) : {};
const moduleNamed = (name) => Object.entries(found).find(([path]) => path.endsWith(name))?.[1] ?? null;

export const ELEMENTS = Object.freeze(OATHS.map((oath) => oath.element));
export const RARITY_IDS = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary']);
/** Rarity as an index 0..4 from an id, an index or an item. */
export function rarityIndex(value) {
  const raw = value && typeof value === 'object' ? value.rarity : value;
  if (Number.isFinite(raw)) return Math.max(0, Math.min(4, raw | 0));
  const at = RARITY_IDS.indexOf(String(raw ?? 'common').toLowerCase());
  return at < 0 ? (raw === 'relic' ? 4 : 0) : at;
}

// ---------------------------------------------------------------- weapon classes
const melee = (range, arc, cooldown, power, targets = 3) => ({ shape: 'melee', range, arc, cooldown, power, targets });
const C = (id, hand, aim, basic, clips, hitStop, shake, sfx) => Object.freeze({ id, hand, aim, basic: Object.freeze(basic), clips: Object.freeze(clips), feel: Object.freeze({ hitStop, shake, sfx }) });
const SWING = ['attack_1', 'attack_2', 'attack_3'];
// Stand-in table, used only while shared/weapon-classes.js does not exist. Damage per second of every row is the
// class's own (power × 1 / cooldown is constant), so nothing here changes balance.
export const FALLBACK_CLASSES = Object.freeze({
  swords: C('swords', 'right', 'y', melee(3.2, 1.9, .75, 1), SWING, 1, 1, 'blade'),
  short_blades: C('short_blades', 'right', 'y', melee(2.6, 1.5, .6, .8, 2), ['attack_2', 'attack_1', 'attack_2', 'attack_3'], .7, .7, 'blade'),
  polearms: C('polearms', 'both', 'y', { shape: 'thrust', range: 4.4, arc: .7, cooldown: .9, power: 1.2, targets: 2 }, ['attack_3', 'attack_1', 'attack_3'], 1.1, 1, 'pierce'),
  heavy_impact: C('heavy_impact', 'both', 'y', { shape: 'sweep', range: 3.4, arc: 2.4, cooldown: 1.05, power: 1.4, targets: 4 }, ['attack_1', 'attack_3', 'heavy_slam'], 1.6, 1.7, 'blunt'),
  archery: C('archery', 'both', 'y', { shape: 'projectile', range: 24, arc: 0, cooldown: 1, power: 1, targets: 1 }, ['cast_projectile'], .6, .5, 'arrow'),
  casting_implements: C('casting_implements', 'right', 'y', { shape: 'projectile', range: 22, arc: 0, cooldown: 1, power: 1, targets: 1 }, ['cast_release', 'cast_projectile'], .7, .6, 'arcane'),
  ritual: C('ritual', 'right', 'y', { shape: 'projectile', range: 20, arc: 0, cooldown: 1, power: 1, targets: 1 }, ['cast_release'], .7, .6, 'arcane'),
  martial: C('martial', 'worn', 'y', melee(2.4, 1.6, .5, .67, 2), ['attack_1', 'attack_2', 'attack_1', 'attack_2', 'attack_3'], .8, .9, 'blunt'),
  flexible: C('flexible', 'right', 'y', { shape: 'sweep', range: 5, arc: 2.2, cooldown: .9, power: 1.2, targets: 4 }, ['attack_2', 'attack_3'], .8, .8, 'whip'),
  thrown: C('thrown', 'right', 'y', { shape: 'thrown', range: 16, arc: 0, cooldown: .8, power: .9, targets: 1 }, ['cast_projectile', 'attack_2'], .6, .5, 'pierce'),
  tech_ranged: C('tech_ranged', 'right', 'z', { shape: 'projectile', range: 24, arc: 0, cooldown: .8, power: .8, targets: 1 }, ['cast_projectile'], .5, .9, 'shot'),
  integrated: C('integrated', 'worn', 'y', melee(2.8, 1.6, .7, .93, 2), SWING, .9, 1, 'shot'),
  shields: C('shields', 'off', 'y', { shape: 'sweep', range: 2.6, arc: 2, cooldown: .9, power: 1.2, targets: 3 }, ['attack_2', 'attack_3'], 1.3, 1.4, 'blunt'),
  manifested: C('manifested', 'right', 'y', melee(3.4, 2, .8, 1.07), SWING, 1, 1, 'arcane'),
  deployables: C('deployables', 'placed', 'y', { shape: 'projectile', range: 18, arc: 0, cooldown: 1, power: 1, targets: 1 }, ['cast_buff', 'cast_release'], .5, .5, 'shot'),
});
// What a hero's own discipline swings when the item says nothing: today's basic attack, unchanged.
const DEFAULT_CLASS = Object.freeze({
  ninja: C('ninja', 'right', 'y', melee(3.2, 1.9, .75, 1), SWING, 1, 1, 'blade'),
  sorcerer: C('sorcerer', 'right', 'y', { shape: 'projectile', range: 22, arc: 0, cooldown: 1, power: 1, targets: 1 }, ['cast_release'], .7, .6, 'arcane'),
});

// ---------------------------------------------------------------- code-built weapons
/** Kinds this client can build. A kind the simulation invents later falls back to the nearest (forge/index.js). */
export const FALLBACK_KINDS = Object.freeze({
  blade: { family: 'swords', hit: 'slash', dims: [.2, 1.12, .04], name: 'Blade' },
  greatblade: { family: 'swords', hit: 'slash', dims: [.3, 1.62, .05], name: 'Greatblade' },
  daggers: { family: 'short_blades', hit: 'pierce', dims: [.09, .44, .03], name: 'Twin Fangs' },
  spear: { family: 'polearms', hit: 'pierce', dims: [.12, 2.05, .05], name: 'Spear' },
  axe: { family: 'heavy_impact', hit: 'slash', dims: [.42, .98, .05], name: 'Axe' },
  hammer: { family: 'heavy_impact', hit: 'blunt', dims: [.3, 1.02, .16], name: 'Maul' },
  bow: { family: 'archery', hit: 'pierce', dims: [.3, 1.5, .04], name: 'Bow' },
  staff: { family: 'casting_implements', hit: 'arcane', dims: [.22, 1.78, .22], name: 'Staff' },
  catalyst: { family: 'ritual', hit: 'arcane', dims: [.22, .42, .22], name: 'Catalyst' },
  whip: { family: 'flexible', hit: 'slash', dims: [.7, 1.1, .06], name: 'Lash' },
  shield: { family: 'shields', hit: 'blunt', dims: [.6, .8, .12], name: 'Aegis' },
});
const ELEMENT_NAME = { fire: 'Kiln', frost: 'Rime', storm: 'Relay', water: 'Tidal', earth: 'Fault', wind: 'Reed', nature: 'Graft', poison: 'Bitterglass', light: 'Daybreak', cosmic: 'Observatory', shadow: 'Court', blood: 'Sanguine', arcane: 'Folded', time: 'Escapement', tech: 'Impulse' };
const SOCKETS = Object.freeze(['grip.primary', 'grip.secondary', 'edge.base', 'edge.tip', 'vfx.muzzle']);
/** One record in the contract's shape. Exported so tests and fixtures build entries the same way. */
export function proceduralRecord(element, kind) {
  const base = FALLBACK_KINDS[kind] ?? FALLBACK_KINDS.blade;
  return Object.freeze({ name: `${ELEMENT_NAME[element] ?? element} ${base.name}`, family: base.family, hit: base.hit, dims: base.dims, sockets: SOCKETS, build: Object.freeze({ kind, element, school: element }), preview: null });
}
let fallbackProcedural = null;
function fallbackWeapons() {
  if (fallbackProcedural) return fallbackProcedural;
  const out = {};
  for (const element of ELEMENTS) for (const kind of Object.keys(FALLBACK_KINDS)) out[`arsenal:elemental/${element}-${kind}`] = proceduralRecord(element, kind);
  return fallbackProcedural = Object.freeze(out);
}

// ---------------------------------------------------------------- the adapter
const installed = { classes: null, classOf: null, procedural: null };
const classModule = moduleNamed('weapon-classes.js'), proceduralModule = moduleNamed('arsenal-procedural.js');
if (classModule?.WEAPON_CLASSES) { installed.classes = classModule.WEAPON_CLASSES; installed.classOf = classModule.weaponClassOf ?? null; }
if (proceduralModule?.PROCEDURAL_WEAPONS) installed.procedural = proceduralModule.PROCEDURAL_WEAPONS;

/** Tests and tools: use these tables instead (pass null to return one to the built-in stand-in). */
export function installContract({ classes, classOf, procedural } = {}) {
  if (classes !== undefined) { installed.classes = classes; installed.classOf = classOf ?? null; }
  if (procedural !== undefined) installed.procedural = procedural;
}
/** Node only: pick up the simulation's modules when they exist. The browser build already has them. */
export async function loadContract() {
  if (import.meta.env) return contractSource();
  const optional = async (file) => { try { return await import(/* @vite-ignore */ new URL(`../../../../shared/${file}`, import.meta.url).href); } catch { return null; } };
  const [classes, procedural] = await Promise.all([optional('weapon-classes.js'), optional('arsenal-procedural.js')]);
  if (classes?.WEAPON_CLASSES) installContract({ classes: classes.WEAPON_CLASSES, classOf: classes.weaponClassOf });
  if (procedural?.PROCEDURAL_WEAPONS) installContract({ procedural: procedural.PROCEDURAL_WEAPONS });
  return contractSource();
}
/** Which side answered: 'shared' when the simulation's module is in use, 'client' for the stand-in. */
export const contractSource = () => ({ classes: installed.classes ? 'shared' : 'client', procedural: installed.procedural ? 'shared' : 'client' });

export const proceduralWeapons = () => installed.procedural ?? fallbackWeapons();
export const isProcedural = (id) => !!proceduralWeapons()[id];
/** Any arsenal record: forged weapon, code-built weapon or armour piece. */
export function entryOf(id) {
  if (!id) return null;
  return sharedArsenal.arsenalEntry?.(id) ?? sharedArsenal.ARSENAL_WEAPONS[id] ?? proceduralWeapons()[id] ?? null;
}
/** A weapon record only (forged or code-built), never armour. */
export function weaponEntry(id) {
  const entry = entryOf(id);
  return entry && entry.family && !entry.slot ? entry : null;
}
/** Every weapon id the game knows: the 75 forged pieces, then the code-built ones. */
export const allWeaponIds = () => [...Object.keys(sharedArsenal.ARSENAL_WEAPONS), ...Object.keys(proceduralWeapons())];

const complete = (cls, fallback) => (cls && cls.basic && cls.feel && Array.isArray(cls.clips) ? cls : fallback);
/** Class of a weapon family (shared table first, stand-in otherwise). */
export function classOfFamily(family, cls = 'ninja') {
  const fallback = FALLBACK_CLASSES[family] ?? DEFAULT_CLASS[cls] ?? DEFAULT_CLASS.ninja;
  return complete(installed.classes?.[family], fallback);
}
/**
 * Weapon class of an item (or of nothing: the discipline's default, so old saves, bots and bare hands behave as today).
 * `cls` is the wielder's discipline.
 */
export function weaponClassOf(item, cls = 'ninja') {
  const fallback = DEFAULT_CLASS[cls] ?? DEFAULT_CLASS.ninja;
  if (installed.classOf) { try { const got = complete(installed.classOf(item), null); if (got) return got; } catch { /* fall through to the table */ } }
  if (!installed.classes) return fallback; // the stand-in changes nothing until the simulation resolves attacks by class
  const family = weaponEntry(item?.arsenal)?.family;
  return family ? classOfFamily(family, cls) : fallback;
}
/** Element a weapon strikes with: the item's own, else the wielder's Oath. */
export const elementOf = (item, oath) => (item?.element && ELEMENTS.includes(item.element) ? item.element : OATH_BY_ID[oath]?.element ?? null);
/** Element a weapon is made of, for its look: a code-built piece carries it in its record. */
export const lookElement = (item, oath) => (item?.element && ELEMENTS.includes(item.element) ? item.element : weaponEntry(item?.arsenal)?.build?.element ?? OATH_BY_ID[oath]?.element ?? null);

/** Public gear of another player, tolerant of anything missing: `{ w, r, el, a }` → what to draw. */
export function readGear(gear) {
  if (!gear || typeof gear !== 'object') return null;
  const weapon = typeof gear.w === 'string' && weaponEntry(gear.w) ? gear.w : null;
  const armor = Array.isArray(gear.a) ? gear.a.filter((key) => typeof key === 'string' && sharedArsenal.ARSENAL_ARMOR[key]).slice(0, 6) : [];
  if (!weapon && !armor.length && gear.w !== null) return null;
  return { weapon, bare: gear.w === null, rarity: rarityIndex(gear.r), element: ELEMENTS.includes(gear.el) ? gear.el : null, armor };
}

/** A DPS-style figure for comparing weapons: item power through the class's swing, per second. */
export function weaponRating(item, cls = 'ninja') {
  if (!item || item.slot !== 'weapon') return null;
  const wc = weaponClassOf(item, cls), power = item.stats?.power ?? 0, crit = Math.min(60, item.stats?.crit ?? 0) / 100;
  const perSwing = (10 + power) * (wc.basic.power ?? 1) * (1 + crit * .5);
  return { dps: +(perSwing / Math.max(.2, wc.basic.cooldown ?? 1)).toFixed(1), range: wc.basic.range, cooldown: wc.basic.cooldown, shape: wc.basic.shape, classId: wc.id, sfx: wc.feel.sfx };
}
