// The living country between sanctuaries: resource nodes, game animals and their carcasses, the material pouch, crafting and
// meals. Contract: docs/upgrades/OPEN_WORLD.md. Tables: shared/crafting.js. Camps and their stations: camp.js.
//
// Placement draws on its own generator, never S.rng, so the rest of the simulation is the same with or without it.
import { attune } from './household.js';
import { OATHS, OATH_BY_ID, MAX_LEVEL, ROUTES } from '../oaths.js';
import { heightAt, sampleTerrain, waterLevelAt, roadInfo, WORLD_HALF } from '../terrain.js';
import { INTEREST_RADIUS } from '../protocol.js';
import { WILDLIFE } from '../creatures.js';
import {
  MATERIALS, MATERIAL_CAP, NODE_KINDS, NODE_USES, nodeName, nodeGives, CARCASS, QUOTA, QUOTA_RECOVER_MS, RECIPES, knownRecipes, skillLevel,
} from '../crafting.js';
import { CONSUMABLES } from './data.js';
import { makeRng, clamp } from './util.js';
import { SAFE_RADIUS, levelForDistance } from './world.js';
import { createMob, moveToward } from './mobs.js';
import { STATUSES } from './data.js';
import { isStunned, removeStatus, heal } from './combat.js';
import { addItem, computeStats, makeConsumable, makeGear } from './items.js';
import * as camp from './camp.js';
import { rideOf } from '../beasts.js';

export const id = 'wilds';
export const REACH = 6; // m, to a node or carcass
const REGROW_MS = 150000; // one working comes back
const CARCASS_MS = 120000;
const HERD_RESPAWN_MS = 300000;
const HERDS_PER_REALM = 8;
const HERD_IN = INTEREST_RADIUS + 25, HERD_OUT = INTEREST_RADIUS + 70; // animals appear and leave beyond sight
const AID_EVERY_MS = 600000, AID_COST = 3;
const SKILLS = ['hunting', 'gathering', 'crafting'];
const TAU = Math.PI * 2;
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= r * r;
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// ---------------------------------------------------------------------------------------------- ground
/** Height at (x, z) when a person could stand and work there: dry, level within `rise` m over 3 m, not molten. Else null. */
export function openGround(x, z, rise = 1.7) {
  if (!isNum(x) || !isNum(z) || Math.abs(x) > WORLD_HALF - 60 || Math.abs(z) > WORLD_HALF - 60) return null;
  const { h, lava } = sampleTerrain(x, z);
  if (lava > 0.05 || h < Math.max(1.5, waterLevelAt(x, z) + 0.5)) return null;
  for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (Math.abs(heightAt(x + dx, z + dz) - h) > rise) return null;
  return h;
}
/** Open ground with open ground around it: never a ledge or an islet. */
function openCountry(x, z) {
  const h = openGround(x, z);
  if (h == null) return null;
  let open = 0;
  for (let i = 0; i < 6; i++) if (openGround(x + Math.cos(i) * 14, z + Math.sin(i) * 14, 2.6) != null) open++;
  return open >= 4 ? h : null;
}
const realmAt = (x, z) => {
  let best = null, bd = Infinity;
  for (const o of OATHS) { const d = (o.center[0] - x) ** 2 + (o.center[1] - z) ** 2; if (d < bd) { bd = d; best = o; } }
  return { oath: best, d: Math.sqrt(bd) };
};
const clearOf = (list, x, z, r) => !list.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < r * r);

/** A world object (entity kind 'o'): drawn by the client, never a target. */
export function makeObject(S, fields) {
  const e = {
    id: fields.id ?? S.nextId('o'), k: 'o', team: 0, role: 'object', oath: null, cls: null, model: null, lvl: 1, ry: 0, anim: 'idle', hp: 1, mhp: 1, alive: true,
    st: [], fxVer: 0, tgt: null, radius: 0.6, ...fields,
  };
  e.y ??= heightAt(e.x, e.z);
  S.addEnt(e);
  return e;
}
export function removeObject(S, e) { S.grid.remove(e); S.ents.delete(e.id); }

function placeNodes(S, o, rng) {
  const [cx, cz] = o.center, mine = [];
  const roads = ROUTES.filter((r) => r.includes(o.id)).map((r) => OATH_BY_ID[r[0] === o.id ? r[1] : r[0]].center);
  const add = (kind, x, z, y) => {
    const e = makeObject(S, { name: nodeName(kind, o.id), oath: o.id, x, y, z, ry: rng() * TAU, pub: { obj: 'node', sub: kind, oath: o.id, stage: 'full', owner: null } });
    e.uses = NODE_USES; e.regrowAt = 0;
    mine.push(e);
    S.wilds.nodes.push(e);
  };
  const free = (x, z, gap) => clearOf(mine, x, z, gap) && clearOf(S.camps, x, z, 14) && clearOf(S.lairs, x, z, 45) && clearOf(S.storyEncounters, x, z, 16);
  for (const [kind, def] of Object.entries(NODE_KINDS)) {
    // First steps: a little of everything a camp needs stands beside the roads, just outside the ward.
    for (let n = 0, tries = 0; n < def.starter && tries < 300; tries++) {
      const [tx, tz] = roads[tries % roads.length], L = Math.hypot(tx - cx, tz - cz), ux = (tx - cx) / L, uz = (tz - cz) / L;
      const d = SAFE_RADIUS + 3 + rng() * 34, side = (rng() < 0.5 ? -1 : 1) * (10 + rng() * (12 + tries / 8));
      const x = cx + ux * d - uz * side, z = cz + uz * d + ux * side;
      const y = free(x, z, 8) ? openCountry(x, z) : null;
      if (y != null) { add(kind, x, z, y); n++; }
    }
    for (let n = 0, tries = 0; n < def.perRealm && tries < 400; tries++) {
      const a = rng() * TAU, d = SAFE_RADIUS + 14 + rng() ** 1.25 * 560;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const at = realmAt(x, z);
      if (at.oath !== o || at.d < SAFE_RADIUS + 4 || roadInfo(x, z).d < 9 || !free(x, z, 26)) continue;
      const y = openCountry(x, z);
      if (y != null) { add(kind, x, z, y); n++; }
    }
  }
}

function placeHerds(S, o, rng) {
  const kinds = WILDLIFE.filter((c) => c.oath === o.id), mine = [];
  for (let tries = 0; mine.length < HERDS_PER_REALM && tries < 600; tries++) {
    const a = rng() * TAU, first = !mine.length, d = first ? SAFE_RADIUS + 25 + rng() * 60 + tries / 4 : SAFE_RADIUS + 50 + rng() ** 1.2 * 540;
    const x = o.center[0] + Math.cos(a) * d, z = o.center[1] + Math.sin(a) * d;
    const at = realmAt(x, z);
    if (at.oath !== o || at.d < SAFE_RADIUS + 20 || roadInfo(x, z).d < 16) continue;
    if (!clearOf(mine, x, z, 90) || !clearOf(S.camps, x, z, 42) || !clearOf(S.lairs, x, z, 70) || !clearOf(S.storyEncounters, x, z, 45)) continue;
    if (openCountry(x, z) == null) continue;
    const def = kinds[mine.length % 2];
    const n = def.temper === 'skittish' ? 3 : 2;
    mine.push({ x, z, oath: o.id, def, lvl: first ? 1 : clamp(levelForDistance(at.d), 1, 14), slots: Array.from({ length: n }, () => ({ m: null, readyAt: 0 })) });
  }
  S.wilds.herds.push(...mine);
}

export function init(S) {
  S.wilds = { rng: makeRng(S.seed * 53 + 7919), nodes: [], herds: [], carcasses: [], regrow: new Set(), nextAt: 0 };
  for (const o of OATHS) {
    placeNodes(S, o, makeRng(S.seed * 97 + o.index * 1009));
    placeHerds(S, o, makeRng(S.seed * 61 + o.index * 1511));
  }
}

// ---------------------------------------------------------------------------------------------- pouch and boons
/** Mark the player's wilds view and save as changed. */
export function touch(p) { p.wilds.v++; p.youDirty = true; p.saveDirty = true; }
const carried = (p, mat) => (mat.startsWith('res-') ? p.inventory.reduce((n, i) => n + (i.kind === 'material' && i.key === mat ? i.qty : 0), 0) : 0);
/** How many of a material the player holds (refined goods taken from creatures sit in the inventory and count). */
export const count = (p, mat) => (p.wilds?.materials[mat] ?? 0) + carried(p, mat);
/** Add n of a material to the pouch; returns how many fitted. */
export function give(S, p, mat, n = 1) {
  if (!p.wilds || !own(MATERIALS, mat) || !(n > 0)) return 0;
  const had = p.wilds.materials[mat] ?? 0, got = Math.min(Math.floor(n), MATERIAL_CAP - had);
  if (got <= 0) return 0;
  p.wilds.materials[mat] = had + got;
  touch(p);
  return got;
}
/** Take {material: n} all together, or nothing. */
export function spend(p, cost) {
  if (!p.wilds) return false;
  for (const [mat, n] of Object.entries(cost)) if (!own(MATERIALS, mat) || !Number.isInteger(n) || n < 0 || count(p, mat) < n) return false;
  for (const [mat, n] of Object.entries(cost)) {
    const pouch = Math.min(n, p.wilds.materials[mat] ?? 0);
    if (pouch && !(p.wilds.materials[mat] -= pouch)) delete p.wilds.materials[mat];
    for (let left = n - pouch; left > 0;) {
      const i = p.inventory.findIndex((it) => it.kind === 'material' && it.key === mat), it = p.inventory[i], take = Math.min(left, it.qty);
      left -= take; it.qty -= take;
      if (it.qty <= 0) p.inventory.splice(i, 1);
    }
  }
  touch(p);
  return true;
}
/** "2 Timber, 1 Stone": what is missing from a cost, or null when it can be paid. */
export function lacking(p, cost) {
  const miss = Object.entries(cost).filter(([m, n]) => count(p, m) < n).map(([m, n]) => `${n - count(p, m)} ${MATERIALS[m].name}`);
  return miss.length ? miss.join(', ') : null;
}

/** Set (or with null, end) one timed bonus: 'food', 'edge' or 'rested'. Health keeps its proportion. Stats: items.js. */
export function setBoon(p, slot, boon, recompute = true) {
  p.boons ??= {};
  if (boon) p.boons[slot] = boon; else delete p.boons[slot];
  if (!recompute) return;
  const hp = p.mhp > 0 ? p.hp / p.mhp : 1, mp = p.mmp > 0 ? p.mp / p.mmp : 1;
  computeStats(p);
  if (p.alive) { p.hp = Math.max(1, Math.min(p.mhp, p.mhp * hp)); p.mp = Math.min(p.mmp, p.mmp * mp); }
  p.youDirty = true; p.saveDirty = true;
}
/** Lift burns, poisons, slows and the like; leave what helps. */
export function cleanse(S, p) {
  for (const s of [...p.st]) if (['dot', 'slow', 'root', 'stun', 'weaken', 'expose', 'sunder'].includes(STATUSES[s.id]?.kind)) removeStatus(S, p, s.id);
}

export function learn(S, p, skill, xp) {
  const w = p.wilds, before = skillLevel(w.xp[skill]);
  w.xp[skill] = Math.min(1e6, w.xp[skill] + xp);
  const after = skillLevel(w.xp[skill]);
  if (after > before) S.sysTo(p, `Your ${skill} deepens. (${skill} ${after})`);
  touch(p);
}

/** Per-player limit shared by the wilds and camp messages, so a flood is answered cheaply. */
export function allow(S, p) {
  const b = (p.wildsBucket ??= { n: 10, t: S.t });
  b.n = Math.min(10, b.n + (S.t - b.t) / 200); b.t = S.t;
  if (b.n < 1) return false;
  b.n--;
  return true;
}

const lootEvent = (S, p, src, gives) => S.evTo(p, { type: 'loot', id: p.id, src, gold: 0, items: Object.entries(gives).map(([m, n]) => ({ id: m, name: MATERIALS[m].name, rarity: 'common', qty: n })) });
const words = (gives) => Object.entries(gives).map(([m, n]) => `${n} ${MATERIALS[m].name}`).join(', ');

// ---------------------------------------------------------------------------------------------- gathering
const stageOf = (e) => (e.uses >= NODE_USES ? 'full' : e.uses > 0 ? 'worked' : 'spent');
export function setUses(S, e, uses) {
  e.uses = uses;
  if (uses < NODE_USES) { e.regrowAt = S.t + REGROW_MS; S.wilds.regrow.add(e); } else S.wilds.regrow.delete(e);
  const stage = stageOf(e);
  if (stage !== e.pub.stage) { e.pub.stage = stage; S.republish(e); }
}

/** Take a yield into the pouch. False (and says so) when nothing would fit. */
function take(S, p, e, gives) {
  const got = {};
  for (const [m, n] of Object.entries(gives)) { const g = give(S, p, m, n); if (g) got[m] = g; }
  if (!Object.keys(got).length) { S.sysTo(p, 'Your pouch will hold no more of that.'); return null; }
  lootEvent(S, p, e.id, got);
  S.ev({ type: 'gather', id: p.id, node: e.id, obj: e.pub.obj, sub: e.pub.sub, oath: e.oath }, p.x, p.z);
  return got;
}

function gather(S, p, e) {
  if (!p.alive || p.casting || isStunned(p)) return S.sysTo(p, 'Your hands are not free.');
  if (!near(p, e, REACH + 0.5) || Math.abs(p.y - e.y) > 8) return S.sysTo(p, 'Too far away.');
  const w = p.wilds;
  if (S.t < w.readyAt) return;
  w.readyAt = S.t + 700;
  if (e.pub.obj === 'carcass') {
    if (!e.credit.has(p.id)) return S.sysTo(p, e.taken.has(p.id) ? 'You have taken your share.' : 'Another hunter brought this down.');
    const bonus = skillLevel(w.xp.hunting) >= 5 ? 1 : 0;
    const got = take(S, p, e, Object.fromEntries(Object.entries(e.gives).map(([m, n], i) => [m, n + (i ? 0 : bonus)])));
    if (!got) return;
    e.credit.delete(p.id); e.taken.add(p.id);
    S.sysTo(p, `You dress the carcass and waste nothing: ${words(got)}.`);
    learn(S, p, 'hunting', 8);
    if (!e.credit.size) dropCarcass(S, e);
    return;
  }
  if (e.uses <= 0) {
    if (!spend(p, { 'seed-bundle': 1 })) return S.sysTo(p, 'Picked bare. Give it time, or set a Replanting Bundle here.');
    setUses(S, e, NODE_USES);
    S.sysTo(p, 'You press the bundle into the ground. The place will come back sooner for it.');
    learn(S, p, 'gathering', 8);
    S.deed(p, { kind: 'restore', oath: e.oath, x: e.x, z: e.z, weight: 0.5, detail: { node: e.pub.sub } });
    return;
  }
  const extra = (skillLevel(w.xp.gathering) >= 5 ? 1 : 0) + (p.boons?.rested ? 1 : 0) + (S.warWork?.('carts', e.x, e.z) ? 1 : 0); // carts lent by whoever holds the ground (wars.js)
  const got = take(S, p, e, Object.fromEntries(Object.entries(nodeGives(e.pub.sub, e.oath)).map(([m, n]) => [m, n + extra])));
  if (!got) return;
  setUses(S, e, e.uses - 1);
  S.sysTo(p, `${NODE_KINDS[e.pub.sub].verb} ${words(got)}.`);
  if (!w.hint) { w.hint = 1; S.sysTo(p, 'Four Timber and four Fibre make a Camp Kit. Your own hands are workshop enough.'); }
  learn(S, p, 'gathering', 4);
}

// ---------------------------------------------------------------------------------------------- crafting and meals
function craft(S, p, rid, times) {
  if (!own(RECIPES, rid)) return S.sysTo(p, 'No one has taught you that.');
  const r = RECIPES[rid], w = p.wilds;
  if (!p.alive || p.trade) return S.sysTo(p, 'Your hands are not free.');
  if (p.combatUntil > S.t) return S.sysTo(p, 'Not while blades are drawn.');
  if (skillLevel(w.xp.crafting) < r.skill) return S.sysTo(p, `That asks for a surer hand. (crafting ${r.skill})`);
  if (r.station && !camp.stationNear(S, p, r.station, r.oath)) {
    return S.sysTo(p, r.oath ? `That can only be worked at a foundry raised in ${OATH_BY_ID[r.oath].name}.` : `You need a ${{ fire: 'fire ring', rack: 'drying rack', bench: 'workbench', foundry: 'foundry' }[r.station]} close by.`);
  }
  times = clamp(Number.isInteger(times) ? times : 1, 1, 20);
  let made = 0, stop = null, name = r.name;
  for (; made < times; made++) {
    const miss = lacking(p, r.in);
    if (miss) { stop = `You are short ${miss}.`; break; }
    const { mat, item, gear, temper } = r.out;
    // Every refusal comes before the materials are spent.
    if (mat && Object.entries(mat).some(([m, n]) => (w.materials[m] ?? 0) - (r.in[m] ?? 0) + n > MATERIAL_CAP)) { stop = 'Your pouch will hold no more of that.'; break; }
    if ((gear && p.inventory.length >= 40) || (item && p.inventory.length >= 40 && !p.inventory.some((i) => i.kind === 'consumable' && i.key === item))) { stop = 'Your packs are full.'; break; }
    const blade = p.equipment.weapon;
    if (temper && (!blade || blade.lvl >= Math.min(p.lvl + 2, MAX_LEVEL + 5))) { stop = blade ? 'It can take no more tempering until you have grown into it.' : 'You carry no weapon to mend.'; break; }
    spend(p, r.in);
    if (mat) for (const [m, n] of Object.entries(mat)) give(S, p, m, n);
    else if (item) addItem(p, makeConsumable(S.rng, item, r.out.n));
    else if (gear) {
      const it = makeGear(S.rng, { oath: r.oath ?? p.oath, cls: p.cls, lvl: p.lvl, slot: gear.slot, rarity: gear.rarity });
      if (r.oath) attune(p, r.oath, it); // a careful batch of that realm's goods shows in what is made of them
      addItem(p, it);
      name = it.name;
      S.evTo(p, { type: 'loot', id: p.id, gold: 0, items: [{ id: it.id, name: it.name, rarity: it.rarity, qty: 1 }] });
    } else if (temper) {
      blade.lvl++;
      for (const k in blade.stats) blade.stats[k] = Math.round(blade.stats[k] * 1.08 + 1); // as the sanctuary artisans do
      computeStats(p);
      name = blade.name;
    }
  }
  if (made) {
    const n = made * (r.out.mat ? Object.values(r.out.mat)[0] : r.out.n ?? 1);
    S.sysTo(p, r.out.temper ? `${name} comes back from the fire truer than it went in.` : `Made: ${name}${n > 1 ? ` x${n}` : ''}.`);
    learn(S, p, 'crafting', r.xp * made);
  }
  if (stop && !made) S.sysTo(p, stop);
}

function eat(S, p, kind) {
  const def = own(MATERIALS, kind) ? MATERIALS[kind] : null;
  if (!def?.boon && !def?.heal) return S.sysTo(p, 'You think better of eating that.');
  if (!p.alive) return S.sysTo(p, 'You are past the help of supper.');
  if (count(p, kind) < 1) return S.sysTo(p, `You carry no ${def.name}.`);
  if (def.heal) {
    if (S.t < p.potionCd) return S.fail(p, -1, 'cooldown');
    p.potionCd = S.t + CONSUMABLES.potion.cd * 1000;
    spend(p, { [kind]: 1 });
    cleanse(S, p);
    heal(S, p, p, p.mhp * def.heal);
    return S.sysTo(p, 'The salve bites, then cools.');
  }
  if (def.kind === 'food' && p.combatUntil > S.t) return S.sysTo(p, 'No one eats well with a blade coming at them.');
  spend(p, { [kind]: 1 });
  setBoon(p, def.kind === 'food' ? 'food' : 'edge', { ...def.boon, id: kind, until: S.t + def.minutes * 60000 });
  S.sysTo(p, `${def.name}: ${def.text} (${def.minutes} minutes)`);
}

export const messages = {
  wilds(S, p, m) {
    if (!allow(S, p)) return;
    if (m.op === 'gather') {
      const e = S.ents.get(String(m.id ?? ''));
      return e?.k === 'o' && (e.pub.obj === 'node' || e.pub.obj === 'carcass') ? gather(S, p, e) : S.sysTo(p, 'There is nothing left there.');
    }
    if (m.op === 'craft') return craft(S, p, m.kind, m.n);
    if (m.op === 'eat') return eat(S, p, m.kind);
    S.sysTo(p, 'You consider it, and do nothing.');
  },
};

export function interact(S, p, eid) {
  const e = S.ents.get(eid);
  if (e?.k !== 'o' || (e.pub.obj !== 'node' && e.pub.obj !== 'carcass')) return false;
  if (allow(S, p)) gather(S, p, e);
  return true;
}

// ---------------------------------------------------------------------------------------------- hunting
function dropCarcass(S, e) { removeObject(S, e); const i = S.wilds.carcasses.indexOf(e); if (i >= 0) S.wilds.carcasses.splice(i, 1); }

/** Called once per player credited with a kill (party members in range included): one carcass, one share each. */
export function kill(S, p, mob) {
  const body = mob.def?.archetype, gives = CARCASS[body];
  if (!gives || !p.wilds || (!mob.wild && (mob.temp || mob.rift || mob.worldBoss || mob.role === 'boss' || mob.camp?.storyEncounter))) return;
  let e = mob.carcass;
  if (e?.at !== S.t) {
    e = mob.carcass = makeObject(S, {
      name: `${mob.name} carcass`, oath: mob.oath, model: mob.model, x: mob.x, z: mob.z, y: S.groundY(mob.x, mob.z), ry: mob.ry,
      pub: { obj: 'carcass', sub: body, oath: mob.oath, stage: 'full', owner: null, scale: mob.def.scale ?? 1, ...(mob.def.own && { who: mob.model }) },
    });
    Object.assign(e, { at: S.t, until: S.t + CARCASS_MS, credit: new Set(), taken: new Set(), gives });
    S.wilds.carcasses.push(e);
  }
  e.credit.add(p.id);
  if (!mob.wild) return;
  learn(S, p, 'hunting', 6);
  if (!mob.credit.has(p.id)) return; // a companion who only walked along takes a share, not the blame
  const q = p.wilds.quota, taken = (q[mob.oath] = (q[mob.oath] ?? 0) + 1);
  const realm = OATH_BY_ID[mob.oath].name;
  if (Math.ceil(taken) === QUOTA) S.sysTo(p, `The herds of ${realm} have given what they can spare. Leave the rest to breed.`);
  else if (Math.ceil(taken) > QUOTA) {
    S.sysTo(p, `You have taken more than ${realm} can renew. It will be noticed.`);
    S.deed(p, { kind: 'overhunt', oath: mob.oath, x: mob.x, z: mob.z, weight: 1, detail: { animal: mob.model, taken: Math.ceil(taken), limit: QUOTA } });
  }
}

/** Game animal behaviour (mob.wild, called by thinkMob). Returns true when it has dealt with this tick. */
function thinkGame(S, m, dt) {
  if (!m.alive) return true;
  if (m.state === 'chase' || m.state === 'return') return false; // a struck boar fights with the ordinary creature AI
  if (isStunned(m)) { m.anim = 'hit'; return true; }
  const rng = S.wilds.rng;
  if (m.fleeUntil > S.t) {
    if (S.t >= m.turnAt) {
      m.turnAt = S.t + 450;
      const from = threatNear(S, m, 45);
      if (from) m.heading = Math.atan2(m.x - from.x, m.z - from.z);
      const base = m.heading;
      m.open = false;
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6]) {
        const a = base + turn, x = m.x + Math.sin(a) * 9, z = m.z + Math.cos(a) * 9;
        if (openGround(x, z, 3) == null || S.inSafe(x + Math.sin(a) * 8, z + Math.cos(a) * 8)) continue;
        m.heading = a; m.open = true;
        break;
      }
    }
    if (!m.open) { m.anim = 'idle'; return true; } // cornered: it stands and shakes
    // A long burst, then it tires, so a patient hunter on foot can close.
    const pace = S.t - m.fledAt < 4500 ? 1.12 : 0.62;
    moveToward(S, m, m.x + Math.sin(m.heading) * 9, m.z + Math.cos(m.heading) * 9, m.speed * pace, dt);
    m.anim = 'run';
    return true;
  }
  if ((S.tickN + m.idn) % 4 !== 0) return true;
  dt *= 4;
  if (m.temper === 'skittish') {
    if (m.threat.size || S.t >= m.nextThink) {
      m.nextThink = S.t + 400;
      const from = threatNear(S, m, 24);
      if (m.threat.size || from) {
        if (!(m.restUntil > S.t)) m.fledAt = S.t;
        m.threat.clear();
        m.fleeUntil = S.t + 5000 + rng() * 2000; m.restUntil = m.fleeUntil + 9000; m.turnAt = 0; m.wander = null;
        m.heading = from ? Math.atan2(m.x - from.x, m.z - from.z) : m.ry;
        return true;
      }
    }
  }
  if (S.t >= m.nextWander) {
    m.nextWander = S.t + 5000 + rng() * 9000;
    const a = rng() * TAU, r = rng() * 11, x = m.home.x + Math.cos(a) * r, z = m.home.z + Math.sin(a) * r;
    m.wander = openGround(x, z, 3) != null ? { x, z } : null;
  }
  const left = m.wander ? moveToward(S, m, m.wander.x, m.wander.z, m.speed * 0.25, dt) : 0;
  if (left <= 0.2) m.wander = null;
  m.anim = left > 0.2 ? 'walk' : 'idle';
  return true;
}
/** Nearest person the animal has noticed. Walking softly lets you come closer; running carries. */
function threatNear(S, m, r) {
  let best = null, bd = Infinity;
  S.pgrid.forEachNear(m.x, m.z, r, (p) => {
    if (!p.alive || p.invis) return;
    const d = Math.hypot(p.x - m.x, p.z - m.z), sense = r > 30 ? r : p.mount ? 24 * rideOf(p.mount).quiet : p.anim === 'walk' || p.anim === 'idle' ? 9 : p.anim === 'sprint' ? 24 : 17;
    if (d < sense && d < bd) { bd = d; best = p; }
  });
  return best;
}

function tickHerds(S, people) {
  for (const h of S.wilds.herds) {
    let bd = Infinity;
    for (const p of people) { const d = (p.x - h.x) ** 2 + (p.z - h.z) ** 2; if (d < bd) bd = d; }
    bd = Math.sqrt(bd);
    if (!h.awake && bd > HERD_IN) continue;
    for (const [i, s] of h.slots.entries()) {
      if (s.m && !s.m.alive) { s.m = null; s.readyAt = S.t + HERD_RESPAWN_MS; }
      if (s.m && bd > HERD_OUT) { S.despawnMob(s.m); s.m = null; }
      if (s.m || bd > HERD_IN || S.t < s.readyAt || (h.awake && bd < 120)) continue;
      const a = (i / h.slots.length) * TAU, sim = S.rng;
      S.rng = S.wilds.rng;
      s.m = createMob(S, h.def.id, h.x + Math.cos(a) * 4, h.z + Math.sin(a) * 4, h.lvl, { hpMul: 1, fields: { wild: thinkGame, temper: h.def.temper, state: h.def.temper === 'skittish' ? 'graze' : 'idle', fleeUntil: 0, camp: null } });
      S.rng = sim;
    }
    h.awake = bd <= HERD_OUT;
  }
}

// ---------------------------------------------------------------------------------------------- lifecycle
const int = (v, hi) => (Number.isFinite(v) && v > 0 ? Math.min(hi, Math.floor(v)) : 0);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** A clean {material: n} from anything a save file might hold. */
export function cleanMaterials(v, max = MATERIAL_CAP) {
  const out = {};
  for (const [m, n] of Object.entries(obj(v))) if (own(MATERIALS, m) && int(n, max)) out[m] = int(n, max);
  return out;
}

export function join(S, p, saved) {
  const s = obj(obj(saved).wilds), xp = obj(s.xp), quota = obj(s.quota);
  p.wilds = {
    materials: cleanMaterials(s.materials),
    xp: Object.fromEntries(SKILLS.map((k) => [k, int(xp[k], 1e6)])),
    quota: Object.fromEntries(OATHS.filter((o) => isNum(quota[o.id]) && quota[o.id] > 0).map((o) => [o.id, Math.min(99, quota[o.id])])),
    aid: {}, hint: s.hint ? 1 : 0, readyAt: 0, v: 0,
  };
  for (const slot of ['food', 'edge']) {
    const b = obj(s[slot]), def = own(MATERIALS, b.id) ? MATERIALS[b.id] : null;
    if (def?.boon && (def.kind === 'food') === (slot === 'food') && isNum(b.left) && b.left > 0) {
      setBoon(p, slot, { ...def.boon, id: b.id, until: S.t + Math.min(b.left, def.minutes * 60000) }, false);
    }
  }
  p.wilds.now = () => S.t; // save(p) is handed no simulation
}

export function save(p) {
  const w = p.wilds, left = (b) => (b && b.until > w.now() ? { id: b.id, left: Math.round(b.until - w.now()) } : null);
  return { materials: { ...w.materials }, xp: { ...w.xp }, quota: Object.fromEntries(Object.entries(w.quota).map(([o, n]) => [o, Math.round(n * 1000) / 1000])), food: left(p.boons?.food), edge: left(p.boons?.edge), hint: w.hint };
}

export function sig(p) {
  let s = `${p.wilds.v}|${p.boons?.food?.until ?? 0}|${p.boons?.edge?.until ?? 0}`;
  for (const o in p.wilds.quota) s += `|${o}${Math.ceil(p.wilds.quota[o])}`;
  for (const i of p.inventory) if (i.kind === 'material') s += `,${i.key}${i.qty}`;
  return s;
}

export function view(p, S) {
  const w = p.wilds, materials = { ...w.materials };
  for (const i of p.inventory) if (i.kind === 'material' && own(MATERIALS, i.key)) materials[i.key] = (materials[i.key] ?? 0) + i.qty;
  const boon = (b) => (b ? { id: b.id, until: Math.round(S.wall0 + b.until) } : null);
  return {
    materials, known: knownRecipes(skillLevel(w.xp.crafting)),
    quota: Object.fromEntries(OATHS.filter((o) => w.quota[o.id] > 0).map((o) => [o.id, { taken: Math.ceil(w.quota[o.id]), limit: QUOTA }])),
    food: boon(p.boons?.food), edge: boon(p.boons?.edge),
    skills: Object.fromEntries(SKILLS.map((k) => [k, skillLevel(w.xp[k])])), xp: { ...w.xp },
  };
}

export function tick(S) {
  const W = S.wilds;
  if (S.t < W.nextAt) return;
  const dt = Math.min(5000, S.t - (W.nextAt - 1000));
  W.nextAt = S.t + 1000;
  const people = [];
  for (const p of S.players.values()) {
    if (p.bot || !p.wilds) continue;
    people.push(p);
    for (const slot in p.boons) if (p.boons[slot].until <= S.t) setBoon(p, slot, null);
    for (const o in p.wilds.quota) {
      const was = Math.ceil(p.wilds.quota[o]), now = p.wilds.quota[o] - dt / QUOTA_RECOVER_MS;
      if (now > 0) p.wilds.quota[o] = now; else delete p.wilds.quota[o];
      if (Math.ceil(Math.max(0, now)) !== was) p.youDirty = true;
    }
  }
  for (const e of W.regrow) if (S.t >= e.regrowAt) setUses(S, e, e.uses + 1);
  for (let i = W.carcasses.length - 1; i >= 0; i--) if (S.t >= W.carcasses[i].until) dropCarcass(S, W.carcasses[i]);
  tickHerds(S, people);
}

// ---------------------------------------------------------------------------------------------- the people of a realm
const PROVISIONS = Object.keys(MATERIALS).filter((m) => MATERIALS[m].kind === 'food');
const provisions = (p) => PROVISIONS.reduce((n, m) => n + count(p, m), 0);
export function options(S, p, npc) {
  return npc.role === 'quartermaster' && p.wilds && provisions(p) >= AID_COST ? [{ id: 'wilds-provisions', label: `Leave ${AID_COST} meals for those who need them` }] : [];
}
export function choose(S, p, npc, option) {
  if (option !== 'wilds-provisions' || npc.role !== 'quartermaster' || !p.wilds) return null;
  if (provisions(p) < AID_COST) return '"You have less than you thought. Eat first."';
  if (S.t < (p.wilds.aid[npc.oath] ?? 0)) return '"The larder is full for now. Ask me again when the pots are empty."';
  let left = AID_COST;
  for (const m of PROVISIONS) { const n = Math.min(left, count(p, m)); if (n) { spend(p, { [m]: n }); left -= n; } }
  p.wilds.aid[npc.oath] = S.t + AID_EVERY_MS;
  S.deed(p, { kind: 'aid', oath: npc.oath, weight: 1, detail: { gift: 'provisions' } });
  return '"Someone will sleep fed tonight because of you. I will say who."';
}

// ---------------------------------------------------------------------------------------------- offline QA
export function command(S, p, cmd, rest) {
  if (cmd === 'give') {
    const [what, n] = rest.split(/\s+/);
    const mats = what === 'materials' ? Object.keys(MATERIALS) : own(MATERIALS, what) ? [what] : null;
    if (!mats) { S.sysTo(p, 'Usage: /give materials [n], or /give <material id> [n]'); return true; }
    for (const m of mats) give(S, p, m, clamp(parseInt(n, 10) || 50, 1, MATERIAL_CAP));
    S.sysTo(p, 'Your pouch is heavier.');
    return true;
  }
  if (cmd === 'gather') { // walk to the nearest node with something left and work it
    let best = null, bd = Infinity;
    for (const e of S.wilds.nodes) {
      if (e.uses <= 0 || (NODE_KINDS[rest] && e.pub.sub !== rest)) continue;
      const d = (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { S.sysTo(p, 'Nothing stands within reach.'); return true; }
    if (!near(p, best, REACH)) S.place(p, best.x + 2, best.z, 'gather');
    gather(S, p, best);
    return true;
  }
  return false;
}
