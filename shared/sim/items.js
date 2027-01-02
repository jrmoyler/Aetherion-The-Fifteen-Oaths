// Items: loot generation (rarity tiers, Oath-flavoured names), gear stats, derived player stats.
import { OATH_BY_ID, CLASSES, MAX_LEVEL } from '../oaths.js';
import { DIFFICULTY } from './records.js';
import { RARITIES, GEAR_SLOTS, SLOT_NOUNS, RARITY_ADJ, CONSUMABLES, OATH_LEADERS, RESOURCES } from './data.js';
import { clamp } from './util.js';
import { arsenalForGear, arsenalEntry, canonWeapon } from '../arsenal.js';
import { basicAttackFor, blockOf } from '../weapon-classes.js';
import { masteryBonuses } from './mastery.js';
import { rankPerks } from '../covenant.js';
import { pathBonuses } from '../path.js';

let uid = 0;
const nextUid = (rng) => `i${(++uid).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`;
const cap = (s) => s.replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());
/** Slots a drop can be: the seven gear slots and the off hand, which carries a shield. */
export const LOOT_SLOTS = Object.freeze([...GEAR_SLOTS, 'offhand']);
const RANK = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
/** A fresh unique item id, for an item made outside makeGear (a vendor's piece changing hands). */
export const freshItemId = (rng) => nextUid(rng);

function rollRarity(rng, bonus = 0) {
  const total = RARITIES.reduce((s, r, i) => s + r.w * (i === 0 ? 1 : 1 + bonus * i), 0);
  let x = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    x -= RARITIES[i].w * (i === 0 ? 1 : 1 + bonus * i);
    if (x <= 0) return RARITIES[i];
  }
  return RARITIES[0];
}

/**
 * Gear piece for an oath (flavour) at item level `lvl`. `forge` makes a weapon or shield a code-built elemental
 * piece (true, or { kind, element }); `id` fixes the item id, and with it the look, for stock that must not change.
 */
export function makeGear(rng, { oath, cls, lvl, slot, rarity, rarityBonus = 0, forge = null, id = null }) {
  const o = OATH_BY_ID[oath] ?? OATH_BY_ID['oath-01'];
  const r = rarity ? RARITIES.find((x) => x.id === rarity) : rollRarity(rng, rarityBonus);
  slot = slot ?? rng.pick(LOOT_SLOTS);
  cls = cls ?? (rng() < 0.5 ? 'ninja' : 'sorcerer');
  const adj = rng.pick(RARITY_ADJ[r.id]);
  const material = slot === 'weapon' ? '' : cap(rng.pick(o.materials));
  const noun = slot !== 'weapon' && SLOT_NOUNS[slot] ? rng.pick(SLOT_NOUNS[slot]) : '';
  const L = clamp(lvl, 1, MAX_LEVEL);
  const k = r.mul * (0.9 + rng() * 0.2);
  const stats = {};
  if (slot === 'weapon') { stats.power = Math.round((4 + L * 1.6) * k); if (r.mul > 1.2) stats.crit = Math.round(r.mul * 2); }
  else if (slot === 'trinket') { stats.crit = Math.round((1 + L * 0.12) * k); stats.mp = Math.round((4 + L * 2) * k); if (r.mul > 1.5) stats.haste = Math.round(r.mul * 2); }
  else if (slot === 'offhand') { stats.armor = Math.round((3 + L * 1.4) * k * 0.9); stats.hp = Math.round((6 + L * 3) * k * 0.5); stats.block = 12 + RANK[r.id] * 3; }
  else {
    stats.armor = Math.round((3 + L * 1.4) * k * (slot === 'chest' ? 1.4 : 1));
    stats.hp = Math.round((6 + L * 3) * k);
    if (r.mul > 1.2) stats[rng() < 0.5 ? 'power' : 'mp'] = Math.round((1 + L * 0.5) * k);
  }
  id = id ?? nextUid(rng);
  const hand = slot === 'weapon' || slot === 'offhand';
  const title = (base, plain) => r.id === 'legendary' ? `${OATH_LEADERS[o.index - 1]}'s ${base}` : `${adj} ${base}${(r.id === 'rare' || r.id === 'epic') && !plain ? ` of ${o.name}` : ''}`;
  let name = hand ? '' : title(`${material} ${noun}`);
  // The Arsenal piece this gear is: drives its icon, tooltip, the model the wearer carries and how a weapon fights.
  const arsenal = arsenalForGear({ slot, oath: o.id, cls, rarity: r.id, seed: id, name, forge });
  const piece = hand ? arsenalEntry(arsenal) : null;
  // A weapon is called what it is: the discipline's own name for its canon piece, the forged piece's name otherwise.
  // An elemental piece already carries its Oath's name for the element.
  if (hand) name = title(slot === 'offhand' && !piece.build ? `${material} ${piece.name}` : arsenal === canonWeapon(o.id, cls) ? cap(o[cls].weapon) : piece.name, !!piece.build);
  const item = { id, kind: 'gear', slot, name, rarity: r.id, lvl: L, oath: o.id, stats, qty: 1, value: gearValue(L, r.mul), arsenal };
  // An elemental piece strikes with its own element, whoever holds it (shared/weapon-classes.js basicAttackFor).
  if (piece?.build) item.element = piece.build.element;
  return item;
}

// Story steps cannot be handed in twice. If gear would overflow the pack,
// settle it at the Saga rate, and show the same total the journal saves.
/**
 * What a piece is worth to a vendor. Past level 15 each level adds half as much as before: by then a hero sells far more than
 * they wear, and sold gear was the largest faucet in the game (server/economy.mjs). Pieces already made keep the value they have.
 */
export const gearValue = (lvl, mul) => Math.round((5 + Math.min(lvl, 15) * 3 + Math.max(0, lvl - 15) * 1.5) * mul * mul);

export function giveQuestLoot(S, p, { gold = 0, rarity, slot }) {
  const items = [];
  if (rarity) {
    const item = makeGear(S.rng, { oath: p.oath, cls: p.cls, lvl: Math.min(p.lvl + 1, MAX_LEVEL), slot, rarity });
    if (S.giveItem(p, item)) {
      const { id, name, qty } = item;
      items.push({ id, name, rarity: item.rarity, qty });
    } else {
      const payout = 20 + p.lvl * 6;
      gold += payout;
      S.sysTo(p, `Received ${payout} gold in place of ${item.name}.`);
    }
  }
  p.gold += gold;
  if (items.length || gold) S.evTo(p, { type: 'loot', id: p.id, gold, items });
}

export function makeConsumable(rng, key, qty = 1) {
  const c = CONSUMABLES[key];
  return { id: nextUid(rng), kind: 'consumable', key, name: c.name, rarity: 'common', qty, value: Math.round(c.price / 4) };
}

export function makeMaterial(rng, oath, qty = 1) {
  const o = OATH_BY_ID[oath];
  const res = RESOURCES[o.index - 1];
  return { id: nextUid(rng), kind: 'material', key: `res-${o.index}`, name: cap(res), rarity: 'common', qty, value: 3 };
}

/** Share of lair-boss first drops that are an elemental weapon of the boss's realm. */
export const BOSS_ELEMENTAL = 0.35;
/** Loot roll for a killed mob, personal to one player. */
export function rollLoot(rng, mob, player) {
  if (mob.wild) return { gold: 0, items: [] }; // an animal carries nothing: its carcass is dressed by hand
  const roleBonus = { common: 0, veteran: 0.4, elite: 1.2, boss: 3 }[mob.role] ?? 0;
  const items = [];
  const gold = Math.round((2 + mob.lvl * 1.6) * (1 + roleBonus) * (0.7 + rng() * 0.6));
  const gearChance = { common: 0.14, veteran: 0.3, elite: 0.75, boss: 1 }[mob.role] ?? 0.1;
  const n = mob.role === 'boss' ? 3 : 1;
  for (let i = 0; i < n; i++) {
    if (rng() < gearChance) {
      items.push(makeGear(rng, {
        oath: rng() < 0.7 ? mob.oath : player.oath, cls: rng() < 0.75 ? player.cls : undefined,
        lvl: mob.lvl, rarityBonus: roleBonus + (DIFFICULTY[player.records?.diff]?.loot ?? 0), rarity: mob.role === 'boss' && i === 0 ? (rng() < 0.25 ? 'legendary' : 'epic') : undefined,
        // A lair boss's sure drop is, one time in three, a weapon forged in its realm's element.
        ...(mob.role === 'boss' && i === 0 && rng() < BOSS_ELEMENTAL && { slot: 'weapon', forge: true }),
      }));
    }
  }
  if (rng() < 0.3) items.push(makeMaterial(rng, mob.oath, 1 + Math.floor(rng() * 3)));
  if (rng() < 0.12) items.push(makeConsumable(rng, rng() < 0.6 ? 'potion' : 'ether'));
  return { gold, items };
}

/** Recompute derived stats from class + level + equipment (+ buffs handled at runtime). */
export function computeStats(p) {
  const c = CLASSES[p.cls];
  const g = { power: 0, armor: 0, hp: 0, mp: 0, crit: 0, haste: 0 };
  for (const slot in p.equipment) {
    const it = p.equipment[slot];
    if (!it || slot === 'weapon2') continue; // the stowed weapon waits for {t:'swap'}: it gives nothing until drawn
    for (const k in it.stats) g[k] = (g[k] || 0) + it.stats[k];
  }
  const L = p.lvl;
  // Oath Mastery (shared/sim/mastery.js): permanent perks bought with Weave Shards.
  const mb = masteryBonuses(p.mastery);
  if (p.covenant) { const cp = rankPerks(p.covenant.loyalty, p.covenant.suspicion); mb.hpPct += cp.hpPct; mb.dmgPct += cp.dmgPct; } // clan rank
  if (p.path) for (const [k, v] of Object.entries(pathBonuses(p.path))) mb[k] += v; // the Path: what they have become
  p.mhp = Math.round((c.hp + c.hpPerLevel * (L - 1) + g.hp) * (1 + mb.hpPct));
  p.mmp = Math.round(c.mp + c.mpPerLevel * (L - 1) + g.mp);
  p.stats = {
    power: Math.round(((1 + 0.06 * (L - 1)) * 100 + g.power) * (1 + mb.dmgPct)) / 100, // damage multiplier
    armor: Math.round((4 + L * 1.5 + g.armor) * (1 + mb.armorPct)),
    crit: Math.min(0.6, Math.min(0.5, 0.05 + g.crit / 100) + mb.crit),
    haste: Math.min(0.4, g.haste / 100),
    speed: c.moveSpeed,
  };
  // Meals, whetted edges and a night's rest (wilds.js setBoon): small, timed, never a penalty when absent.
  if (p.boons) for (const k in p.boons) {
    const b = p.boons[k];
    if (b.hp) p.mhp = Math.round(p.mhp * (1 + b.hp));
    if (b.mp) p.mmp = Math.round(p.mmp * (1 + b.mp));
    if (b.power) p.stats.power = Math.round(p.stats.power * (1 + b.power) * 100) / 100;
    if (b.armor) p.stats.armor = Math.round(p.stats.armor * (1 + b.armor));
  }
  if (mb.cdr) p.stats.cdr = Math.round(mb.cdr * 1000) / 1000; // cooldown reduction (castFor)
  if (p.hp > p.mhp) p.hp = p.mhp;
  if (p.mp > p.mmp) p.mp = p.mmp;
  armGear(p);
}

const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];
/**
 * What others see a hero carrying: { w: weapon arsenal key, r: its rarity index, el: its element, a: [armor keys],
 * o: off-hand key, s: stowed weapon key }. Keys are absent when the slot is empty.
 */
export function gearPublic(p) {
  const e = p.equipment ?? {}, w = e.weapon, g = {};
  if (w?.arsenal) { g.w = w.arsenal; g.r = RANK[w.rarity] ?? 0; if (w.element) g.el = w.element; }
  g.a = ARMOR_SLOTS.map((slot) => e[slot]?.arsenal).filter(Boolean);
  if (e.offhand?.arsenal) g.o = e.offhand.arsenal;
  if (e.weapon2?.arsenal) g.s = e.weapon2.arsenal;
  return g;
}

/**
 * Everything that follows from what is equipped besides numbers: the basic attack on slot 0 (`p.basic`, by weapon
 * class; null for a wandering bot or a weapon with no class, which keep the bare-handed basic), the shield's block,
 * and the gear other players are shown.
 */
function armGear(p) {
  if (!p.equipment) return;
  // `p.basic` stands in for hotbar slot 0 while a classed weapon is in hand; p.hotbar itself is the loadout and is left alone.
  const basic = p.bot ? null : basicAttackFor(p.cls, p.equipment);
  p.basic = basic?.form ? basic : null;
  p.guard = p.bot ? null : blockOf(p.equipment);
  p.gear = gearPublic(p);
  p.gearSig = JSON.stringify(p.gear);
}

export function addItem(p, item, maxSlots = 40) {
  if (item.kind !== 'gear') {
    const same = p.inventory.find((i) => i.kind === item.kind && i.key === item.key);
    if (same) { same.qty += item.qty; return true; }
  }
  if (p.inventory.length >= maxSlots) return false;
  p.inventory.push(item);
  return true;
}
