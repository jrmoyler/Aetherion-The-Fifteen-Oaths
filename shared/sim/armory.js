// Armory: what the simulation does with gear beyond its numbers. Weapon-class basic attacks the old shapes cannot
// express (thrusts, deployed helpers), the shield's block, the quartermaster's stock, the artisan's bench, and the
// stowed second weapon. shared/weapon-classes.js holds the table; this module only applies it.
import { OATH_BY_ID, MAX_LEVEL } from '../oaths.js';
import { stableIndex, arsenalEntry } from '../arsenal.js';
import { PROCEDURAL_KINDS, elementalKey, PROCEDURAL_WEAPONS } from '../arsenal-procedural.js';
import { weaponClassId, WEAPON_CLASSES } from '../weapon-classes.js';
import { MATERIALS } from '../crafting.js';
import { RARITIES } from './data.js';
import { makeRng, segDist2 } from './util.js';
import { makeGear, computeStats, freshItemId } from './items.js';
import { dealDamage, launchBolt, hostile } from './combat.js';
import { lacking, spend } from './wilds.js';
import { sweep, forceOf } from './property.js';

// ---------------------------------------------------------------------------------------------- basic attacks
/** A ground thrust or strike does not reach a target standing this far above the attacker (the height rule). */
export const MELEE_RISE = 2.5;

/**
 * Basic attacks whose form the shared shapes do not cover. Called from resolveAbility for `ab.form`
 * 'thrust' and 'deploy'; melee, sweep, projectile and thrown run through the shared melee and bolt code with
 * the class's arc, reach, target count and speed.
 */
export function resolveWeaponBasic(S, c, ab, d, target, el) {
  if (ab.form === 'thrust') return thrust(S, c, ab, d, target, el);
  if (ab.form === 'deploy') return deploy(S, c, ab, d, target, el);
}

/** A narrow line from the wielder: everything in it is run through, nearest first, each a little less than the last. */
function thrust(S, c, ab, d, target, el) {
  const len = ab.range + 0.8, half = ab.radius ?? 0.7;
  const ex = c.x + d.x * len, ez = c.z + d.z * len;
  sweep(S, c, c.x, c.z, ex, ez, half, forceOf(c, ab.damage), el, ab.id);
  const near = S.grid.query(c.x + d.x * len / 2, c.z + d.z * len / 2, len / 2 + half + 4, [], (e) => e.alive && e.k !== 'n' && hostile(c, e));
  const hits = [];
  for (const e of near) {
    const reach = half + (e.radius ?? 0.5);
    if (segDist2(e.x, e.z, c.x, c.z, ex, ez) > reach * reach || (e.y ?? 0) - (c.y ?? 0) > MELEE_RISE) continue;
    hits.push([e, Math.hypot(e.x - c.x, e.z - c.z)]);
  }
  hits.sort((a, b) => (a[0] === target ? -1 : b[0] === target ? 1 : a[1] - b[1]));
  for (let i = 0; i < hits.length && i < ab.targets; i++) dealDamage(S, c, hits[i][0], ab.damage * ab.falloff ** i, el, ab.id, { statusMul: ab.statusMul });
}

/** Strikes a deployed helper makes each second: mobs.js gives a pet one every 1.4 s. */
const HELPER_PERIOD = 1.4;

/**
 * A deployable does not swing. The first press sets the helper down; every press sends its shot at what the
 * wielder aims at. The helper carries the rest of the damage in its own strikes, and folds up when its time is out.
 */
function deploy(S, c, ab, d, target, el) {
  let helper = c.deployed && c.deployed.alive && S.ents.has(c.deployed.id) ? c.deployed : null;
  if (!helper) {
    const key = c.equipment?.weapon?.arsenal, piece = arsenalEntry(key);
    const perSecond = ab.damage / ab.cooldown;
    // spawnPet scales a pet's strike to 35% of the ability it is given; hand it the damage that leaves the helper its share.
    helper = S.spawnPet(c, { id: key, name: piece?.name ?? 'Helper', element: el, damage: perSecond * (1 - ab.share) * HELPER_PERIOD / 0.35 }, d);
    helper.expires = S.t + ab.life * 1000;
    helper.deploy = true;
    c.deployed = helper;
  }
  const dir = target ? aimAt(helper, target) ?? d : d;
  const lock = target && target.alive && hostile(c, target) && Math.hypot(target.x - helper.x, target.z - helper.z) <= ab.range + 6 ? target : null;
  launchBolt(S, {
    src: helper.id, team: helper.team, x: helper.x, z: helper.z, dx: dir.x, dz: dir.z, speed: ab.speed,
    left: lock ? Math.min(ab.range + 6, Math.hypot(lock.x - helper.x, lock.z - helper.z) + 6) : ab.range,
    r: ab.radius, amount: ab.damage * ab.share, element: el, ability: ab.id,
    home: lock?.id ?? null, lock: lock?.id ?? null, only: lock?.id ?? null, turn: ab.turn, opts: { statusMul: ab.statusMul },
  });
  S.ev({ type: 'deploy', src: c.id, helper: helper.id, x: Math.round(helper.x * 100) / 100, z: Math.round(helper.z * 100) / 100, dir: { x: dir.x, z: dir.z }, target: lock?.id ?? null }, helper.x, helper.z);
}
function aimAt(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz);
  return l > 0.01 ? { x: dx / l, z: dz / l } : null;
}

// ---------------------------------------------------------------------------------------------- block
/**
 * Share of a direct hit that gets past a raised shield (1 when it does not block). A shield covers the arc the
 * hero faces; a blow from behind or the side lands in full. `dst.guard` is set by items.js from the gear worn.
 */
export function blockFactor(src, dst) {
  const g = dst.guard;
  if (!g || !src) return 1;
  const dx = src.x - dst.x, dz = src.z - dst.z, l = Math.hypot(dx, dz);
  if (l > 0.01 && (dx * Math.sin(dst.ry) + dz * Math.cos(dst.ry)) / l < Math.cos(g.arc * Math.PI / 360)) return 1;
  return 1 - g.pct;
}

// ---------------------------------------------------------------------------------------------- quartermaster
/** The quartermaster's shelf turns over this often (simulation time), and whenever the customer gains a level. */
export const SHOP_ROTATION_MS = 600000;
/** What a piece costs over what the same piece sells for. */
export const SHOP_MARKUP = 5;
const ARMOR = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];

/**
 * A quartermaster's gear for one customer: five pieces in the way of the vendor's Oath at the customer's level.
 * Decided by the world seed, the Oath, the rotation and the level alone, so it is the same shelf every time it is
 * looked at and costs the simulation's random stream nothing. Returns [{ item, sold }].
 */
export function vendorStock(S, p, n) {
  const rotation = Math.floor(S.t / SHOP_ROTATION_MS), lvl = Math.min(p.lvl, MAX_LEVEL);
  const key = `${S.seed}|${n.oath}|${rotation}|${lvl}|${p.cls}`;
  if (p.shop?.key !== key) p.shop = { key, bought: new Set() };
  const rng = makeRng(stableIndex(key, 4294967296));
  const other = p.cls === 'ninja' ? 'sorcerer' : 'ninja';
  const lines = [
    { cls: p.cls, slot: 'weapon', rarity: rng() < 0.5 ? 'uncommon' : 'rare' },
    { cls: other, slot: 'weapon', rarity: 'rare' },
    { cls: p.cls, slot: rng.pick(ARMOR), rarity: rng() < 0.6 ? 'uncommon' : 'rare' },
    { cls: p.cls, slot: 'offhand', rarity: rng() < 0.6 ? 'uncommon' : 'rare' },
    { cls: p.cls, slot: 'weapon', rarity: 'epic' }, // the piece kept under the counter
  ];
  return lines.map((line, i) => ({
    item: makeGear(rng, { oath: n.oath, lvl, ...line, id: `v${stableIndex(key, 1679616).toString(36)}${i}` }),
    sold: p.shop.bought.has(i),
  }));
}

const sellable = (p, it) => it && !Object.values(p.equipment).includes(it);
const worth = (it) => (it.value ?? 1) * (it.qty ?? 1);
const isJunk = (it) => it.kind === 'gear' && (it.rarity === 'common' || it.rarity === 'uncommon');

/** Dialog options at the quartermaster, by the page the customer is on. */
export function shopOptions(S, p, n, fresh) {
  if (fresh) p.shopPage = null;
  if (p.shopPage === 'wares') {
    return [...vendorStock(S, p, n).map(({ item, sold }, i) => !sold && { id: `buy:${i}`, label: `${item.name} · ${item.rarity} · level ${item.lvl} (${S.price(p, n, item.value * SHOP_MARKUP)}g)` }).filter(Boolean), { id: 'back', label: 'Back' }];
  }
  if (p.shopPage === 'sell') {
    return [...p.inventory.filter((it) => it.kind === 'gear').slice(0, 12).map((it) => ({ id: `sell:${it.id}`, label: `Sell ${it.name} (${worth(it)}g)` })), { id: 'back', label: 'Back' }];
  }
  return [{ id: 'wares', label: 'Show me your arms and armour' }, { id: 'sell-pick', label: 'Sell one piece' }, { id: 'sell', label: 'Sell unequipped common and uncommon gear' }, { id: 'sell-mats', label: 'Sell carried materials' }];
}

/** Dialog options at the artisan. */
export function artisanOptions(S, p, n, fresh) {
  if (fresh) p.shopPage = null;
  if (p.shopPage === 'forge') {
    const o = OATH_BY_ID[n.oath], cost = forgeCost(S, p, n);
    return [...Object.entries(PROCEDURAL_KINDS).map(([kind]) => ({ id: `forge:${kind}`, label: `${PROCEDURAL_WEAPONS[elementalKey(o.element, kind)].name} (${cost.gold}g, ${costText(cost.mats)})` })), { id: 'back', label: 'Back' }];
  }
  if (p.shopPage === 'reforge') return [...Object.keys(p.equipment).map((slot) => reforgeOffer(S, p, n, slot)).filter(Boolean)
    .map((o) => ({ id: `reforge:${o.slot}`, label: `${o.it.name}, ${o.at + 1} of ${REFORGE_MAX} (${o.gold}g, ${costText(o.mats)})` })), { id: 'back', label: 'Back' }];
  const options = [];
  const w = p.equipment.weapon;
  if (w) options.push({ id: 'temper', label: `Temper ${w.name} (${S.price(p, n, S.temperCost(w))}g)` });
  const kit = kitOffer(S, p, n);
  if (kit.steps > 1) options.push({ id: 'temper-kit', label: `Temper everything you wear (${kit.gold}g)` });
  if (Object.values(p.equipment).some((it) => it && (it.ref ?? 0) < REFORGE_MAX)) options.push({ id: 'reforge', label: 'Reforge what you wear' });
  const up = w && bindOffer(w);
  if (up) options.push({ id: 'bind', label: `Bind ${w.name}: ${w.rarity} to ${up.rarity} (${up.shards} Weave Shards, you have ${p.mastery?.shards ?? 0})` });
  options.push({ id: 'forge', label: `Forge an arm in ${OATH_BY_ID[n.oath].elementLabel.toLowerCase()}` }, { id: 'salvage', label: 'Trade materials for coin' });
  return options;
}

const temperCap = (p) => Math.min(p.lvl + 2, MAX_LEVEL + 5);
const temperOnce = (it) => { it.lvl++; for (const k in it.stats) if (k !== 'block') it.stats[k] = Math.round(it.stats[k] * 1.08 + 1); };
/** Bring every worn piece up to the hero's own level, the furthest behind first, for as long as the coin lasts: {steps, gold, plan}. */
export function kitOffer(S, p, n) {
  const plan = Object.values(p.equipment).filter((it) => it?.stats).map((it) => ({ it, lvl: it.lvl }));
  let gold = 0, steps = 0;
  for (;;) {
    const low = plan.filter((x) => x.lvl < Math.min(p.lvl, temperCap(p))).sort((a, b) => a.lvl - b.lvl)[0];
    if (!low) break;
    const cost = S.price(p, n, S.temperCost(low));
    if (gold + cost > p.gold) break;
    gold += cost; low.lvl++; steps++;
  }
  return { steps, gold, plan };
}
/** A worn piece can be reforged this many times. Each asks more than the last, and none ever makes it worse. */
export const REFORGE_MAX = 5, REFORGE_BY = 1.03;
export function reforgeOffer(S, p, n, slot) {
  const it = Object.hasOwn(p.equipment, slot) ? p.equipment[slot] : null, at = it?.ref ?? 0;
  if (!it?.stats || at >= REFORGE_MAX) return null;
  return { slot, it, at, gold: S.price(p, n, (60 + it.lvl * 22) * (at + 1)), mats: { [slot === 'weapon' || slot === 'offhand' ? 'ingot' : 'leather']: at + 1 } };
}

/** Weave Shards an artisan binds into the drawn weapon to raise it to this rarity: what shards are for once Mastery is bought. */
export const BIND_SHARDS = Object.freeze({ uncommon: 6, rare: 16, epic: 40, legendary: 90 });
/** The next rarity for a weapon: {rarity, shards, by: what its stats are multiplied by}, or null at the top. */
export function bindOffer(w) {
  const i = RARITIES.findIndex((r) => r.id === w?.rarity), next = i >= 0 ? RARITIES[i + 1] : null;
  return next ? { rarity: next.id, shards: BIND_SHARDS[next.id], by: next.mul / RARITIES[i].mul } : null;
}

const costText = (mats) => Object.entries(mats).map(([m, q]) => `${q} ${MATERIALS[m].name}`).join(', ');
/** What the artisan asks for an elemental piece: coin, the realm's own export, and what the wilds give. */
export function forgeCost(S, p, n) {
  const o = OATH_BY_ID[n.oath];
  return { gold: S.price(p, n, 120 + p.lvl * 25), mats: { [`res-${o.index}`]: 3, ingot: 2, leather: 1 } };
}
/** Rarity of an artisan-forged elemental piece: mostly rare, sometimes better. */
const forgeRarity = (rng) => { const x = rng(); return x < 0.04 ? 'legendary' : x < 0.25 ? 'epic' : 'rare'; };

/**
 * A choice at the quartermaster or the artisan. Returns the vendor's reply, or undefined when the option is not
 * the armory's. Nothing is ever sold that the customer did not name: `sell` takes unequipped common and uncommon
 * gear only, `sell-mats` the carried materials, `sell:<item id>` one piece (one unit of a stack).
 */
export function armoryChoose(S, p, n, opt) {
  const quarter = n.role === 'quartermaster', artisan = n.role === 'artisan';
  if (!quarter && !artisan) return undefined;
  if (opt === 'back') { p.shopPage = null; return '"What else?"'; }
  if (quarter) {
    if (opt === 'wares') { p.shopPage = 'wares'; return `"Made in the way of ${OATH_BY_ID[n.oath].name}. The shelf turns over; what you see is what there is." You carry ${p.gold} gold.`; }
    if (opt === 'sell-pick') { p.shopPage = 'sell'; return '"Show me the piece."'; }
    if (opt.startsWith('buy:')) {
      const i = Number(opt.slice(4)), line = vendorStock(S, p, n)[i];
      if (!line || line.sold) return '"That one is gone."';
      const cost = S.price(p, n, line.item.value * SHOP_MARKUP);
      if (p.gold < cost) return `"${line.item.name} is ${cost} gold. Come back with more coin."`;
      if (p.inventory.length >= 40) return '"Your packs are full."';
      p.inventory.push({ ...line.item, stats: { ...line.item.stats }, id: freshItemId(S.rng) });
      p.gold -= cost; p.shop.bought.add(i);
      return `"${line.item.name}. Wear it well."`;
    }
    if (opt === 'sell' || opt === 'sell-mats') {
      if (p.trade) return '"Finish your trade first."';
      const take = opt === 'sell' ? isJunk : (it) => it.kind === 'material';
      let total = 0;
      p.inventory = p.inventory.filter((it) => { if (take(it)) { total += worth(it); return false; } return true; });
      p.gold += total;
      return total ? `"I'll give you ${total} gold for the lot."` : '"Nothing I need today."';
    }
    if (opt.startsWith('sell:')) {
      if (p.trade) return '"Finish your trade first."';
      const it = p.inventory.find((x) => x.id === opt.slice(5));
      if (!sellable(p, it)) return '"I do not see it."';
      const each = it.value ?? 1;
      if (it.kind !== 'gear' && it.qty > 1) it.qty--; else p.inventory.splice(p.inventory.indexOf(it), 1);
      p.gold += each;
      return `"${each} gold for ${it.name}."`;
    }
    return undefined;
  }
  if (opt === 'temper') {
    const w = p.equipment.weapon; if (!w) return '"You carry no weapon."';
    const cost = S.price(p, n, S.temperCost(w));
    // The same limit as a camp foundry (wilds.js): never past what its bearer can still equip.
    if (w.lvl >= Math.min(p.lvl + 2, MAX_LEVEL + 5)) return '"It can take no more tempering until you have grown into it."';
    if (p.gold < cost) return `"Tempering costs ${cost} gold."`;
    p.gold -= cost; w.lvl++;
    for (const k in w.stats) if (k !== 'block') w.stats[k] = Math.round(w.stats[k] * 1.08 + 1);
    computeStats(p);
    return `"Done. ${w.name} is stronger now."`;
  }
  if (opt === 'temper-kit') {
    const kit = kitOffer(S, p, n);
    if (!kit.steps) return '"Nothing you wear is behind you, or your purse is."';
    p.gold -= kit.gold;
    for (const { it, lvl } of kit.plan) while (it.lvl < lvl) temperOnce(it);
    computeStats(p);
    return `"All of it, then. ${kit.steps} heats, ${kit.gold} gold. It fits you again."`;
  }
  if (opt === 'reforge') { p.shopPage = 'reforge'; return `"Coin and metal, and it comes back better than it went in. Five times for any one piece, and each asks more than the last." You carry ${p.gold} gold.`; }
  if (opt.startsWith('reforge:')) {
    const o = reforgeOffer(S, p, n, opt.slice(8));
    if (!o) return '"There is no more to be had out of it."';
    if (p.gold < o.gold) return `"That is ${o.gold} gold."`;
    const miss = p.wilds ? lacking(p, o.mats) : costText(o.mats);
    if (miss) return `"You are short ${miss}."`;
    spend(p, o.mats); p.gold -= o.gold; o.it.ref = o.at + 1;
    for (const k in o.it.stats) if (k !== 'block') o.it.stats[k] = Math.max(o.it.stats[k] + 1, Math.round(o.it.stats[k] * REFORGE_BY));
    computeStats(p);
    return `"${o.it.name}. Feel the difference?"`;
  }
  if (opt === 'bind') {
    const w = p.equipment.weapon, up = w && bindOffer(w);
    if (!up) return w ? '"There is nothing finer to make of it."' : '"You carry no weapon."';
    if ((p.mastery?.shards ?? 0) < up.shards) return `"The weave asks ${up.shards} shards for that. You have ${p.mastery?.shards ?? 0}. Seal rifts, or earn a feat."`;
    p.mastery.shards -= up.shards;
    for (const k in w.stats) if (k !== 'block') w.stats[k] = Math.max(w.stats[k] + 1, Math.round(w.stats[k] * up.by));
    w.rarity = up.rarity; w.value = Math.round((w.value ?? 1) * up.by * up.by);
    computeStats(p);
    S.evTo(p, { type: 'loot', id: p.id, gold: 0, items: [{ id: w.id, name: w.name, rarity: w.rarity, qty: 1 }] });
    return `"Look at it take the light. ${w.name} is ${up.rarity} work now."`;
  }
  if (opt === 'salvage') {
    let total = 0;
    p.inventory = p.inventory.filter((it) => { if (it.kind === 'material') { total += 4 * it.qty; return false; } return true; });
    p.gold += total;
    return total ? `"${total} gold for your materials."` : '"You have no materials."';
  }
  if (opt === 'forge') { p.shopPage = 'forge'; return `"I can work ${OATH_BY_ID[n.oath].elementLabel.toLowerCase()} into an arm that keeps it, whoever carries it. It strikes with our element, not yours. Bring coin, our export, ingots and leather."`; }
  if (opt.startsWith('forge:')) {
    const kind = opt.slice(6), o = OATH_BY_ID[n.oath];
    if (!Object.hasOwn(PROCEDURAL_KINDS, kind)) return undefined;
    const cost = forgeCost(S, p, n);
    if (p.gold < cost.gold) return `"That is ${cost.gold} gold."`;
    const miss = p.wilds ? lacking(p, cost.mats) : costText(cost.mats);
    if (miss) return `"You are short ${miss}."`;
    if (p.inventory.length >= 40) return '"Your packs are full."';
    spend(p, cost.mats);
    p.gold -= cost.gold;
    const it = makeGear(S.rng, { oath: o.id, cls: p.cls, lvl: p.lvl, slot: PROCEDURAL_KINDS[kind].slot, rarity: forgeRarity(S.rng), forge: { kind, element: o.element } });
    p.inventory.push(it);
    S.evTo(p, { type: 'loot', id: p.id, gold: 0, items: [{ id: it.id, name: it.name, rarity: it.rarity, qty: 1 }] });
    return `"${it.name}. It will answer in ${o.elementLabel.toLowerCase()} for as long as it holds an edge."`;
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------- equip, stow, swap
/** Seconds between two swaps of the drawn and the stowed weapon. */
export const SWAP_COOLDOWN = 1.5;
const RANK = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
export const rarityRank = (item) => RANK[item?.rarity] ?? 0;

/**
 * Where an item goes when equipped. A weapon may be sent to the stowed slot ('weapon2') by asking for it; a
 * shield always goes to the off hand, even one an old save or an Impulse Foundry sorcerer carries as a weapon when
 * the off hand is asked for. Anything else goes to its own slot.
 */
export function equipSlot(item, want) {
  if (item.slot === 'weapon' && want === 'weapon2') return 'weapon2';
  if (item.slot === 'weapon' && want === 'offhand' && weaponClassId(item.arsenal) === 'shields') return 'offhand';
  if (item.slot === 'offhand' && want === 'weapon' && weaponClassId(item.arsenal) === 'shields') return 'weapon';
  return item.slot;
}

/** {t:'swap'}: the drawn and the stowed weapon change places. Allowed in a fight; that is what it is for. */
export function swapWeapons(S, p) {
  const e = p.equipment, drawn = e.weapon, stowed = e.weapon2;
  if (!p.alive || p.casting || (!drawn && !stowed)) return;
  if (S.t < (p.swapAt ?? 0)) return S.fail(p, 0, 'cooldown');
  if (stowed && stowed.lvl > p.lvl + 2) return S.sysTo(p, `Requires level ${stowed.lvl - 2}.`);
  if (stowed) e.weapon = stowed; else delete e.weapon;
  if (drawn) e.weapon2 = drawn; else delete e.weapon2;
  p.swapAt = S.t + SWAP_COOLDOWN * 1000;
  p.cds[0] = Math.max(p.cds[0], S.t + 300); // the draw itself
  computeStats(p);
  p.youDirty = true; p.saveDirty = true;
  S.ev({ type: 'swap', id: p.id, w: e.weapon?.arsenal ?? null, el: e.weapon?.element ?? null }, p.x, p.z);
}

/** Class names for a tooltip or a test: every weapon class id. */
export const WEAPON_CLASS_IDS = Object.freeze(Object.keys(WEAPON_CLASSES));
