// Weapon classes: how each kind of weapon fights. One table, read by the simulation (the basic attack on hotbar
// slot 0) and by the client (which hand, which clip, how it feels). Kept free of the Arsenal registry so the
// title bundle can carry it: a weapon's class is read from its arsenal key alone.
//
// Balance rule: a class never changes how much a hero's basic attack deals per second by more than 10%.
// `power` is that share (0.9 to 1.1); the damage of one hit is the hero's damage per second times the class
// cooldown times `power`. What differs between classes is rhythm, reach and shape.
//
// Two profiles per class. `basic` is how the weapon is fought with. `focus` is how a sorcerer channels through it:
// a sorcerer always casts, so a mace in a sorcerer's hand throws slow, heavy bolts and a dagger quick, light ones.
// Classes that already shoot have no separate way to be channelled beyond a steadier aim.
import { CLASSES } from './oaths.js';

const CAST = ['cast_projectile', 'cast_release'];
/** A channelled bolt. Range never drops under 18 m: a sorcerer keeps their distance whatever they hold. */
const bolt = (cooldown, more) => ({ shape: 'projectile', range: 22, arc: 0, cooldown, power: 1, targets: 1, speed: 34, radius: 0.6, turn: 4.5, name: 'Bolt', clips: CAST, ...more });
const steady = (basic, more) => ({ ...basic, power: 1, turn: 4.5, ...more });
const feel = (hitStop, shake, sfx) => ({ hitStop, shake, sfx });

const ARROW = { shape: 'projectile', range: 22, arc: 0, cooldown: 0.95, power: 0.92, targets: 1, speed: 46, radius: 0.35, turn: 1.6, name: 'Loose' };
const QUARREL = { shape: 'projectile', range: 24, arc: 0, cooldown: 1.3, power: 0.92, targets: 1, speed: 56, radius: 0.35, turn: 1.0, name: 'Quarrel' };
const SPELL = { shape: 'projectile', range: 22, arc: 0, cooldown: 1.0, power: 0.92, targets: 1, speed: 34, radius: 0.6, turn: 3, name: 'Bolt' };
const RITE = { shape: 'projectile', range: 22, arc: 0, cooldown: 1.3, power: 0.92, targets: 1, speed: 28, radius: 0.9, turn: 3, status: 0.75, name: 'Invoke' };
const SHOT = { shape: 'projectile', range: 24, arc: 0, cooldown: 0.6, power: 0.9, targets: 1, speed: 60, radius: 0.3, turn: 1.0, name: 'Fire' };
const EMIT = { shape: 'projectile', range: 14, arc: 0, cooldown: 0.8, power: 0.96, targets: 1, speed: 40, radius: 0.5, turn: 3, name: 'Discharge' };
const TOSS = { shape: 'thrown', range: 10, arc: 0, cooldown: 0.7, power: 0.95, targets: 1, speed: 24, radius: 0.55, turn: 2.2, name: 'Throw' };
// The press sends the helper's shot (`share` of the damage); the helper's own strikes carry the rest while it lives.
const DEPLOY = { shape: 'deploy', range: 18, arc: 0, cooldown: 1.2, power: 1, targets: 1, speed: 40, radius: 0.4, turn: 3, life: 12, share: 0.45, name: 'Deploy' };

/**
 * WEAPON_CLASSES[id] = { id, label, hand, aim, basic, focus, clips, feel, block? }.
 * hand: 'right' | 'both' | 'off' | 'worn' | 'placed'. aim: the model axis that points at the enemy ('y' blade up, 'z' barrel forward).
 * basic/focus: { shape, range (m), arc (degrees; 0 for shots), cooldown (s), power (share of the hero's damage per second),
 *   targets, falloff (later targets), speed (m/s), radius (m; a thrust's half width), turn (rad/s homing), status (on-hit status share) }.
 * shape: 'melee' | 'sweep' | 'thrust' | 'projectile' | 'thrown' | 'deploy'. clips: existing hero clip names, in chain order.
 * Every arsenal family has a class under its own name; `great`, `paired` and `crossbow` are styles a single piece can take.
 */
export const WEAPON_CLASSES = Object.freeze({
  swords: { label: 'Sword', hand: 'right', aim: 'y', basic: { shape: 'melee', range: 3.2, arc: 140, cooldown: 0.75, power: 1, targets: 2, falloff: 0.7, name: 'Slash' }, focus: bolt(1.0), clips: ['attack_1', 'attack_2', 'attack_3', 'attack_4'], feel: feel(0.05, 0.25, 'blade') },
  great: { label: 'Great weapon', hand: 'both', aim: 'y', basic: { shape: 'melee', range: 3.9, arc: 200, cooldown: 1.45, power: 1.05, targets: 4, falloff: 0.7, name: 'Cleave' }, focus: bolt(1.45, { range: 20, speed: 26, radius: 0.9 }), clips: ['attack_3', 'attack_4', 'heavy_slam'], feel: feel(0.11, 0.7, 'blade') },
  short_blades: { label: 'Short blade', hand: 'right', aim: 'y', basic: { shape: 'melee', range: 2.5, arc: 100, cooldown: 0.5, power: 1.08, targets: 1, falloff: 0.7, name: 'Stab' }, focus: bolt(0.6, { range: 18, speed: 42, radius: 0.4 }), clips: ['attack_1', 'attack_2', 'attack_1', 'attack_3'], feel: feel(0.03, 0.12, 'pierce') },
  paired: { label: 'Paired blades', hand: 'both', aim: 'y', basic: { shape: 'melee', range: 2.6, arc: 130, cooldown: 0.42, power: 1.05, targets: 2, falloff: 0.5, name: 'Flurry' }, focus: bolt(0.5, { range: 18, speed: 42, radius: 0.4 }), clips: ['attack_1', 'attack_2', 'attack_3'], feel: feel(0.03, 0.14, 'blade') },
  polearms: { label: 'Polearm', hand: 'both', aim: 'y', basic: { shape: 'thrust', range: 5.2, arc: 24, cooldown: 1.0, power: 0.97, targets: 3, falloff: 0.85, radius: 0.7, name: 'Thrust' }, focus: bolt(1.0, { range: 24, speed: 46, radius: 0.45 }), clips: ['attack_3', 'dash_strike'], feel: feel(0.07, 0.35, 'pierce') },
  heavy_impact: { label: 'Heavy weapon', hand: 'right', aim: 'y', basic: { shape: 'melee', range: 3.0, arc: 120, cooldown: 1.1, power: 1.04, targets: 2, falloff: 0.7, name: 'Crush' }, focus: bolt(1.25, { range: 20, speed: 28, radius: 0.85 }), clips: ['attack_3', 'heavy_slam'], feel: feel(0.09, 0.55, 'blunt') },
  archery: { label: 'Bow', hand: 'both', aim: 'y', basic: ARROW, focus: steady(ARROW), clips: ['cast_projectile'], feel: feel(0.03, 0.1, 'arrow') },
  crossbow: { label: 'Crossbow', hand: 'both', aim: 'z', basic: QUARREL, focus: steady(QUARREL), clips: ['cast_projectile'], feel: feel(0.05, 0.2, 'arrow') },
  casting_implements: { label: 'Casting implement', hand: 'right', aim: 'y', basic: SPELL, focus: steady(SPELL), clips: CAST, feel: feel(0.03, 0.1, 'arcane') },
  ritual: { label: 'Ritual focus', hand: 'right', aim: 'y', basic: RITE, focus: steady(RITE), clips: ['cast_release', 'cast_projectile'], feel: feel(0.04, 0.15, 'arcane') },
  martial: { label: 'Martial weapon', hand: 'worn', aim: 'y', basic: { shape: 'melee', range: 2.3, arc: 110, cooldown: 0.45, power: 1.06, targets: 1, falloff: 0.7, name: 'Jab' }, focus: bolt(0.7, { range: 20, speed: 38, radius: 0.5 }), clips: ['attack_1', 'attack_2', 'attack_4'], feel: feel(0.04, 0.2, 'blunt') },
  flexible: { label: 'Flexible weapon', hand: 'right', aim: 'y', basic: { shape: 'sweep', range: 5.5, arc: 220, cooldown: 1.05, power: 0.92, targets: 4, falloff: 0.8, name: 'Lash' }, focus: bolt(1.05), clips: ['attack_2', 'attack_3'], feel: feel(0.05, 0.3, 'whip') },
  thrown: { label: 'Thrown weapon', hand: 'right', aim: 'y', basic: TOSS, focus: steady(TOSS, { range: 20, speed: 30 }), clips: ['attack_2', 'cast_projectile'], feel: feel(0.03, 0.12, 'blade') },
  tech_ranged: { label: 'Tech firearm', hand: 'both', aim: 'z', basic: SHOT, focus: steady(SHOT), clips: ['cast_projectile'], feel: feel(0.02, 0.18, 'shot') },
  integrated: { label: 'Integrated arm', hand: 'worn', aim: 'z', basic: EMIT, focus: steady(EMIT, { range: 20 }), clips: ['cast_release', 'attack_1'], feel: feel(0.03, 0.15, 'shot') },
  // A shield belongs in the off hand, where it only blocks. Held as the weapon (the Impulse Foundry's folding shield) it bashes.
  shields: { label: 'Shield', hand: 'off', aim: 'y', basic: { shape: 'melee', range: 2.4, arc: 120, cooldown: 0.9, power: 0.92, targets: 2, falloff: 0.7, name: 'Bash' }, focus: bolt(1.0), clips: ['attack_2', 'attack_3'], feel: feel(0.08, 0.4, 'blunt'), block: { arc: 150, base: 12, max: 30 } },
  manifested: { label: 'Manifested weapon', hand: 'right', aim: 'y', basic: { shape: 'melee', range: 3.4, arc: 150, cooldown: 0.8, power: 1, targets: 2, falloff: 0.7, status: 0.7, name: 'Rend' }, focus: bolt(0.9, { status: 0.7 }), clips: ['attack_1', 'attack_2', 'attack_3', 'attack_4'], feel: feel(0.05, 0.25, 'arcane') },
  deployables: { label: 'Deployable', hand: 'placed', aim: 'y', basic: DEPLOY, focus: DEPLOY, clips: ['cast_buff', 'cast_release'], feel: feel(0.02, 0.1, 'shot') },
});
for (const id in WEAPON_CLASSES) WEAPON_CLASSES[id].id = id;

/** Today's bare-handed basics, exactly: what a hero with no weapon, a wandering bot, and an item this table cannot place use. */
export const DEFAULT_CLASS = ({
  ninja: { id: 'default-ninja', label: 'Strike', hand: 'right', aim: 'y', basic: { shape: 'melee', range: CLASSES.ninja.basicRange, arc: 140, cooldown: CLASSES.ninja.basicCooldown, power: 1, targets: 2, falloff: 0.7, name: 'Strike' }, clips: ['attack_1', 'attack_2', 'attack_3'], feel: feel(0.05, 0.25, 'blade') },
  sorcerer: { id: 'default-sorcerer', label: 'Bolt', hand: 'right', aim: 'y', basic: bolt(CLASSES.sorcerer.basicCooldown, { range: CLASSES.sorcerer.basicRange }), clips: CAST, feel: feel(0.03, 0.1, 'arcane') },
});

for (const cls in DEFAULT_CLASS) DEFAULT_CLASS[cls].focus = DEFAULT_CLASS[cls].basic; // nothing to channel through: the same either way

/** Single pieces that fight unlike the rest of their family. */
export const PIECE_CLASS = Object.freeze({
  'arsenal:swords/greatsword': 'great', 'arsenal:heavy_impact/great-axe': 'great', 'arsenal:short_blades/twin-shortblade': 'paired',
  'arsenal:archery/crossbow': 'crossbow', 'arsenal:archery/repeating-crossbow': 'crossbow',
});
/** Code-built elemental kinds (shared/arsenal-procedural.js) and the class each fights as. */
export const KIND_CLASS = Object.freeze({
  blade: 'swords', greatblade: 'great', spear: 'polearms', hammer: 'heavy_impact', bow: 'archery', staff: 'casting_implements',
  focus: 'ritual', daggers: 'paired', whip: 'flexible', shield: 'shields',
});

/** Class id for an arsenal key, or null when the key names no weapon ('arsenal:<family>/<piece>', 'arsenal:elemental/<element>-<kind>'). */
export function weaponClassId(key) {
  if (typeof key !== 'string' || !key.startsWith('arsenal:')) return null;
  if (PIECE_CLASS[key]) return PIECE_CLASS[key];
  const slash = key.indexOf('/'), family = key.slice(8, slash);
  if (family === 'elemental') return KIND_CLASS[key.slice(key.lastIndexOf('-') + 1)] ?? null;
  return slash > 8 && Object.hasOwn(WEAPON_CLASSES, family) ? family : null;
}

/**
 * The class a piece of gear fights as. Takes an item ({arsenal}) or an arsenal key. With nothing to go on it
 * returns the bare-handed class of `cls`, so old saves and bots behave as they did.
 */
export function weaponClassOf(item, cls = 'ninja') {
  const id = weaponClassId(typeof item === 'string' ? item : item?.arsenal);
  return id ? WEAPON_CLASSES[id] : DEFAULT_CLASS[cls] ?? DEFAULT_CLASS.ninja;
}

const BASIC_ID = { ninja: 'basic/ninja', sorcerer: 'basic/sorcerer' };
const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Hotbar slot 0 for a hero. `equipment` is the equipment object ({weapon, ...}) or null for the bare-handed
 * basic. The simulation and the client both build the entry here, so range, cooldown and damage always agree.
 * Legacy fields keep their meaning (`shape` stays 'melee' or 'projectile'); weapon classes add
 * form (the class shape), arc, arcCos, targets, falloff, speed, turn, statusMul, wclass, hand, aim, clips, feel, sig.
 */
export function basicAttackFor(cls, equipment = null) {
  const hero = CLASSES[cls] ?? CLASSES.ninja, sorcerer = hero.id === 'sorcerer';
  const entry = {
    id: BASIC_ID[hero.id], name: sorcerer ? 'Bolt' : 'Strike', shape: sorcerer ? 'projectile' : 'melee',
    range: hero.basicRange, radius: sorcerer ? 0.6 : 1.6, cooldown: hero.basicCooldown, mana: 0,
    damage: hero.basicDamage, castTime: 0, slot: -1, kind: 'basic', element: null,
  };
  const weapon = equipment?.weapon;
  const id = weaponClassId(weapon?.arsenal);
  if (!id) return entry;
  const wc = WEAPON_CLASSES[id];
  const use = sorcerer ? wc.focus : wc.basic;
  const shot = use.shape === 'projectile' || use.shape === 'thrown' || use.shape === 'deploy';
  return Object.assign(entry, {
    name: use.name, shape: shot ? 'projectile' : 'melee', form: use.shape, range: use.range,
    radius: use.radius ?? (shot ? 0.6 : 1.6), cooldown: use.cooldown,
    damage: round2(hero.basicDamage / hero.basicCooldown * use.cooldown * use.power),
    element: typeof weapon.element === 'string' ? weapon.element : null,
    arc: use.arc, arcCos: round2(Math.cos(use.arc * Math.PI / 360)), targets: use.targets, falloff: use.falloff ?? 0.7,
    ...(shot && { speed: use.speed, turn: use.turn }), ...(use.life && { life: use.life, share: use.share }),
    statusMul: use.status ?? 0.5, wclass: id, hand: wc.hand, aim: wc.aim, clips: use.clips ?? wc.clips, feel: wc.feel,
    sig: `${id}:${weapon.arsenal}:${weapon.element ?? ''}`,
  });
}

/** Damage per second of a basic entry against one target: what the ±10% rule is measured on. */
export const basicDps = (entry) => entry.damage / entry.cooldown;

/**
 * The block a hero's gear gives: { pct, arc } or null. A shield blocks from the off hand, or as the weapon itself.
 * A two-handed or placed weapon leaves no hand for the off-hand shield: it rides the back and only its armour counts.
 */
export function blockOf(equipment) {
  if (!equipment) return null;
  const main = weaponClassId(equipment.weapon?.arsenal), off = weaponClassId(equipment.offhand?.arsenal);
  const free = !main || (WEAPON_CLASSES[main].hand !== 'both' && WEAPON_CLASSES[main].hand !== 'placed');
  const shield = off === 'shields' && free ? equipment.offhand : main === 'shields' ? equipment.weapon : null;
  if (!shield) return null;
  const { arc, base, max } = WEAPON_CLASSES.shields.block;
  return { pct: Math.min(max, Math.max(0, shield.stats?.block ?? base)) / 100, arc };
}
