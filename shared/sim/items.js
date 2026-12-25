// Items: loot generation (rarity tiers, Oath-flavoured names), gear stats, derived player stats.
import { OATH_BY_ID, CLASSES, MAX_LEVEL } from '../oaths.js';
import { RARITIES, GEAR_SLOTS, SLOT_NOUNS, RARITY_ADJ, CONSUMABLES, OATH_LEADERS, RESOURCES } from './data.js';
import { clamp } from './util.js';
import { arsenalForGear } from '../arsenal.js';
import { masteryBonuses } from './mastery.js';
import { rankPerks } from '../covenant.js';

let uid = 0;
const nextUid = (rng) => `i${(++uid).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`;
const cap = (s) => s.replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());

function rollRarity(rng, bonus = 0) {
  const total = RARITIES.reduce((s, r, i) => s + r.w * (i === 0 ? 1 : 1 + bonus * i), 0);
  let x = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    x -= RARITIES[i].w * (i === 0 ? 1 : 1 + bonus * i);
    if (x <= 0) return RARITIES[i];
  }
  return RARITIES[0];
}

/** Gear piece for an oath (flavour) at item level `lvl`. */
export function makeGear(rng, { oath, cls, lvl, slot, rarity, rarityBonus = 0 }) {
  const o = OATH_BY_ID[oath] ?? OATH_BY_ID['oath-01'];
  const r = rarity ? RARITIES.find((x) => x.id === rarity) : rollRarity(rng, rarityBonus);
  slot = slot ?? rng.pick(GEAR_SLOTS);
  cls = cls ?? (rng() < 0.5 ? 'ninja' : 'sorcerer');
  const adj = rng.pick(RARITY_ADJ[r.id]);
  let base;
  if (slot === 'weapon') base = cap(o[cls].weapon);
  else base = `${cap(rng.pick(o.materials))} ${rng.pick(SLOT_NOUNS[slot])}`;
  let name = `${adj} ${base}`;
  if (r.id === 'rare' || r.id === 'epic') name += ` of ${o.name}`;
  if (r.id === 'legendary') name = `${OATH_LEADERS[o.index - 1]}'s ${base}`;
  const L = clamp(lvl, 1, MAX_LEVEL);
  const k = r.mul * (0.9 + rng() * 0.2);
  const stats = {};
  if (slot === 'weapon') { stats.power = Math.round((4 + L * 1.6) * k); if (r.mul > 1.2) stats.crit = Math.round(r.mul * 2); }
  else if (slot === 'trinket') { stats.crit = Math.round((1 + L * 0.12) * k); stats.mp = Math.round((4 + L * 2) * k); if (r.mul > 1.5) stats.haste = Math.round(r.mul * 2); }
  else {
    stats.armor = Math.round((3 + L * 1.4) * k * (slot === 'chest' ? 1.4 : 1));
    stats.hp = Math.round((6 + L * 3) * k);
    if (r.mul > 1.2) stats[rng() < 0.5 ? 'power' : 'mp'] = Math.round((1 + L * 0.5) * k);
  }
  const id = nextUid(rng);
  return {
    id, kind: 'gear', slot, name, rarity: r.id, lvl: L, oath: o.id, stats, qty: 1,
    value: Math.round((5 + L * 3) * r.mul * r.mul),
    // The Arsenal Forge piece this gear is: drives its icon, tooltip and the model the wearer carries.
    arsenal: arsenalForGear({ slot, oath: o.id, cls, rarity: r.id, seed: id, name }),
  };
}

// Story steps cannot be handed in twice. If gear would overflow the pack,
// settle it at the Saga rate, and show the same total the journal saves.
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
        lvl: mob.lvl, rarityBonus: roleBonus, rarity: mob.role === 'boss' && i === 0 ? (rng() < 0.25 ? 'legendary' : 'epic') : undefined,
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
    if (!it) continue;
    for (const k in it.stats) g[k] = (g[k] || 0) + it.stats[k];
  }
  const L = p.lvl;
  // Oath Mastery (shared/sim/mastery.js): permanent perks bought with Weave Shards.
  const mb = masteryBonuses(p.mastery);
  if (p.covenant) { const cp = rankPerks(p.covenant.loyalty, p.covenant.suspicion); mb.hpPct += cp.hpPct; mb.dmgPct += cp.dmgPct; } // clan rank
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
