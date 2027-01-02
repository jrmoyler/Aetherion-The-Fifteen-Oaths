import { inWard } from '../ward-plan.js';
// Camps: a patch of ground a traveller may call theirs. Placing and raising them, the stations they offer, the owner's
// store, and rest. Contract: docs/upgrades/OPEN_WORLD.md. Costs and names: STRUCTURES in shared/crafting.js.
//
// The records in p.camp.camps are the truth and travel with the save; the entities in the world are only their shape while
// the owner is present. Nothing else in the world ever removes one.
import { OATH_BY_ID } from '../oaths.js';
import { onApproach } from '../road-approaches.js';
import { roadInfo, heightAt, WORLD_HALF } from '../terrain.js';
import { CAMP_MAX, CAMP_REACH, MATERIALS, STORAGE_MAX, STRUCTURES, structureCost } from '../crafting.js';
import { campsFor } from '../unlocks.js';
import { SAFE_RADIUS } from './world.js';
import { heal } from './combat.js';
import { partyOf } from './social.js';
import { q2, clamp } from './util.js';
import * as covenant from './covenant.js';
import * as home from './home.js';
import { homeGround } from '../home-ground.js';
import {
  allow, cleanMaterials, cleanse, count, give, isNum, lacking, makeObject, openGround, removeObject, setBoon, spend, touch,
} from './wilds.js';

export const id = 'camp';
const PLACE_REACH = 10;
const REST_AGAIN_MS = 30000;
export const GARDEN_MS = 480000, GARDEN_HERBS = 3; // one picking for all a traveller's beds together
const UNWELCOME = -25; // standing at or below this, without an accord, makes building trespass
const PARTS = Object.keys(STRUCTURES).filter((k) => k !== 'camp');
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function init(S) { S.campsites = new Map(); } // owner id -> their standing camps [{owner, rec, e, foundry}]

// ---------------------------------------------------------------------------------------------- shape in the world
const levelOf = (rec) => 1 + rec.parts.length;
/** Marks on a trophy post: lairs emptied and night watches kept, as many as the post has room for. */
export const TROPHY_MAX = 8;
export const trophies = (p) => Math.min(TROPHY_MAX, Object.keys(p.records?.bosses ?? {}).filter((k) => !k.startsWith('warden:')).length + (p.ladder?.watch ?? 0));
const pubOf = (p, rec) => ({ obj: 'camp', sub: 'camp', oath: rec.oath, stage: levelOf(rec), owner: p.id, parts: [...rec.parts], ...(rec.parts.includes('trophy') && { marks: trophies(p) }) });
/** Where the foundry stands: a few steps from the bedroll, on the most level side. Pure, so it returns to the same spot. */
function foundrySpot(rec) {
  let best = null, bd = Infinity;
  const y = heightAt(rec.x, rec.z);
  for (let i = 0; i < 8; i++) {
    const a = rec.ry + Math.PI / 2 + (i * Math.PI) / 4, x = rec.x + Math.sin(a) * 6, z = rec.z + Math.cos(a) * 6;
    const d = Math.abs(heightAt(x, z) - y) + (openGround(x, z) == null ? 50 : 0) + (onApproach(x, z) ? 40 : 0) + i * 0.01;
    if (d < bd) { bd = d; best = { x, z, ry: a + Math.PI }; }
  }
  return best;
}
function raise(S, p, rec) {
  const site = { owner: p.id, rec, foundry: null };
  site.e = makeObject(S, {
    name: `${p.name}'s Camp`, oath: rec.oath, x: rec.x, z: rec.z, ry: rec.ry, radius: 2,
    pub: pubOf(p, rec),
  });
  rec.id = site.e.id;
  if (rec.parts.includes('foundry')) raiseFoundry(S, p, site);
  if (S.campsites.has(p.id)) S.campsites.get(p.id).push(site); else S.campsites.set(p.id, [site]);
  return site;
}
function raiseFoundry(S, p, site) {
  const o = OATH_BY_ID[site.rec.oath];
  site.foundry = makeObject(S, {
    name: `${o.name} Foundry`, oath: o.id, ...foundrySpot(site.rec), radius: 1.5,
    pub: { obj: 'foundry', sub: o.element, oath: o.id, stage: 1, owner: p.id, camp: site.rec.id },
  });
}
function strike(S, site) {
  removeObject(S, site.e);
  if (site.foundry) removeObject(S, site.foundry);
  const kept = S.campsites.get(site.owner).filter((c) => c !== site);
  if (kept.length) S.campsites.set(site.owner, kept); else S.campsites.delete(site.owner);
}

// ---------------------------------------------------------------------------------------------- who may use what
/** The player's own camps and those of everyone travelling in their party. */
function shared(S, p) {
  const party = p.party ? partyOf(S, p) : null, old = p.ladder?.found && S.oldCamp ? [S.oldCamp] : []; // ladder.js: the fire nobody else keeps
  if (!party) return [...S.campsites.get(p.id) ?? [], ...old];
  return [...new Set([p.id, ...party.members])].flatMap((m) => S.campsites.get(m) ?? []).concat(old);
}
/** Usable camps within reach of the player, nearest first. */
export function atHand(S, p, r = CAMP_REACH) {
  return shared(S, p).filter((site) => dist(site.rec, p) <= r && Math.abs(site.e.y - p.y) < 8).sort((a, b) => dist(a.rec, p) - dist(b.rec, p));
}
/** True when a usable camp here offers the station (and, for realm work, stands in that realm). */
export const stationNear = (S, p, station, oath) => home.stationNear(S, p, station, oath) || atHand(S, p).some((c) => c.rec.parts.some((k) => STRUCTURES[k].station === station) && (!oath || c.rec.oath === oath));

const siteById = (S, p, cid) => shared(S, p).find((site) => site.rec.id === cid || site.foundry?.id === cid) ?? null;

// ---------------------------------------------------------------------------------------------- placing
/** Why a camp may not stand at (x, z), or null when it may. */
export function groundRefusal(S, x, z) {
  if (!isNum(x) || !isNum(z) || Math.abs(x) > WORLD_HALF - 60 || Math.abs(z) > WORLD_HALF - 60) return 'That is not ground anyone could reach.';
  if (S.sanctuaries.some((s) => Math.hypot(s.center[0] - x, s.center[1] - z) < SAFE_RADIUS + 5)) return 'The sanctuary keeps its own beds. Pitch your camp beyond the ward.';
  if (openGround(x, z, 1.7) == null) return 'The ground here is too steep or too wet to sleep on.';
  // Only new placements are checked. Previously saved camps and their contents still load.
  if (onApproach(x, z) || inWard(x,z)) return 'Leave the district entrance clear for travellers.';
  if (roadInfo(x, z).d < 8) return 'Leave the road clear for those still walking it.';
  if (S.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 34) || S.lairs.some((c) => Math.hypot(c.x - x, c.z - z) < 65) || S.storyEncounters.some((c) => Math.hypot(c.x - x, c.z - z) < 40)) return 'Something else sleeps here. Find quieter ground.';
  if (homeGround(x, z, 3)) return 'This ground is kept for homes. The steward\'s board says how to have one.';
  if (S.oldCamp && Math.hypot(S.oldCamp.rec.x - x, S.oldCamp.rec.z - z) < 22) return 'There is a camp here already.';
  for (const camps of S.campsites.values()) if (camps.some((c) => Math.hypot(c.rec.x - x, c.rec.z - z) < 22)) return 'There is a camp here already.';
  if (S.wilds.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 3.5)) return 'You would be sleeping on what you came to gather.';
  return null;
}

/** A clan that has turned its back on you does not want your fires in its country. */
function announce(S, p, rec, kind) {
  const standing = covenant.standing?.(p, rec.oath);
  const unwelcome = isNum(standing) && standing <= UNWELCOME && !covenant.hasAccord?.(p, rec.oath);
  const at = { oath: rec.oath, x: rec.x, z: rec.z, weight: kind === 'foundry' ? 2 : 1, detail: { structure: kind } };
  if (unwelcome) {
    S.sysTo(p, `${OATH_BY_ID[rec.oath].name} did not give you leave to build here. They will hear of it.`);
    return S.deed(p, { kind: 'trespass', ...at });
  }
  // Told once per realm and kind: striking and pitching the same tent earns nothing twice.
  const told = `${rec.oath}:${kind}`;
  if (p.camp.told.includes(told)) return;
  p.camp.told.push(told);
  S.deed(p, { kind: 'build', ...at });
}

const ready = (S, p) => {
  if (!p.alive || p.trade || p.duel) { S.sysTo(p, 'This is not the moment.'); return false; }
  if (p.combatUntil > S.t) { S.sysTo(p, 'Not while blades are drawn.'); return false; }
  return true;
};

function place(S, p, m) {
  if (!ready(S, p)) return;
  if (m.kind != null && m.kind !== 'camp' && m.kind !== 'camp-kit') return S.sysTo(p, 'Pitch the camp first. The rest is raised around it.');
  const x = isNum(m.x) ? m.x : p.x + Math.sin(p.ry) * 3, z = isNum(m.z) ? m.z : p.z + Math.cos(p.ry) * 3;
  const most = campsFor(p.lvl, CAMP_MAX);
  if (p.camp.camps.length >= most) return S.sysTo(p, `You keep ${most} camps already. Strike one before you pitch another.`);
  if (Math.hypot(x - p.x, z - p.z) > PLACE_REACH) return S.sysTo(p, 'Too far away.');
  const no = groundRefusal(S, x, z);
  if (no) return S.sysTo(p, no);
  if (!spend(p, STRUCTURES.camp.cost)) return S.sysTo(p, 'You carry no Camp Kit. Four Timber and four Fibre will make one.');
  const rec = { x: q2(x), z: q2(z), ry: isNum(m.ry) ? q2(m.ry % (Math.PI * 2)) : q2(p.ry), oath: S.regionOf(x, z), parts: [] };
  p.camp.camps.push(rec);
  raise(S, p, rec);
  S.sysTo(p, `You pitch camp in the lands of ${OATH_BY_ID[rec.oath].name}. It will be here when you come back.`);
  announce(S, p, rec, 'camp');
  changed(S, p);
  S.persist(p);
}

function mine(S, p, cid) {
  const site = cid ? siteById(S, p, cid) : atHand(S, p).find((c) => c.owner === p.id);
  if (!site) { S.sysTo(p, 'You have no camp there.'); return null; }
  if (site.owner !== p.id) { S.sysTo(p, 'This camp is a friend\'s. Only its owner may change it.'); return null; }
  if (dist(site.rec, p) > CAMP_REACH) { S.sysTo(p, 'Too far away.'); return null; }
  return site;
}

function upgrade(S, p, m, free = false) {
  if (!ready(S, p)) return;
  if (!PARTS.includes(m.kind)) return S.sysTo(p, 'You do not know how to raise that.');
  const site = mine(S, p, m.id);
  if (!site) return;
  const { rec } = site, def = STRUCTURES[m.kind];
  if (rec.parts.includes(m.kind)) return S.sysTo(p, `This camp has its ${def.name} already.`);
  if (def.lvl > p.lvl && !free) return S.sysTo(p, `You will know how to raise that at level ${def.lvl}.`);
  const wants = def.needs.filter((k) => !rec.parts.includes(k));
  if (wants.length) return S.sysTo(p, `First raise: ${wants.map((k) => STRUCTURES[k].name).join(', ')}.`);
  const cost = structureCost(m.kind, rec.oath), miss = lacking(p, cost);
  if (miss) return S.sysTo(p, `You are short ${miss}.`);
  spend(p, cost);
  rec.parts.push(m.kind);
  site.e.pub = pubOf(p, rec);
  if (m.kind === 'garden') p.camp.pickAt = S.t + GARDEN_MS;
  S.republish(site.e);
  if (m.kind === 'foundry') { raiseFoundry(S, p, site); announce(S, p, rec, 'foundry'); }
  S.sysTo(p, `${def.name} raised. ${def.text}`);
  changed(S, p);
  S.persist(p);
}

function dismantle(S, p, m) {
  if (!ready(S, p)) return;
  const site = mine(S, p, m.id);
  if (!site) return;
  strike(S, site);
  p.camp.camps.splice(p.camp.camps.indexOf(site.rec), 1);
  // The kit comes back whole, and half of what was built.
  give(S, p, 'camp-kit', 1);
  for (const k of site.rec.parts) for (const [mat, n] of Object.entries(structureCost(k, site.rec.oath))) give(S, p, mat, Math.floor(n / 2));
  if (p.camp.wake === site.rec) p.camp.wake = null;
  S.sysTo(p, 'You strike the camp and leave the ground as you found it.');
  changed(S, p);
  S.persist(p);
}

// ---------------------------------------------------------------------------------------------- the store
const stored = (p) => Object.values(p.camp.storage).reduce((a, b) => a + b, 0);
/** The store belongs to its owner alone: these only ever touch p's own, and only at p's own camp. */
function store(S, p, m, inward) {
  if (!own(MATERIALS, m.kind) || !Number.isInteger(m.n ?? 1) || (m.n ?? 1) < 1) return S.sysTo(p, 'You consider it, and do nothing.');
  if (p.trade) return S.sysTo(p, 'This is not the moment.');
  if (!home.atOwn(S, p) && !atHand(S, p).some((c) => c.owner === p.id)) return S.sysTo(p, 'Your store is kept at your own camps and homes.');
  const box = p.camp.storage, name = MATERIALS[m.kind].name;
  if (inward) {
    const n = Math.min(m.n ?? 1, count(p, m.kind), STORAGE_MAX - stored(p));
    if (n <= 0) return S.sysTo(p, count(p, m.kind) ? 'The store is full.' : `You carry no ${name}.`);
    spend(p, { [m.kind]: n });
    box[m.kind] = (box[m.kind] ?? 0) + n;
    S.sysTo(p, `Put by: ${n} ${name}.`);
  } else {
    const n = give(S, p, m.kind, Math.min(m.n ?? 1, box[m.kind] ?? 0));
    if (!n) return S.sysTo(p, box[m.kind] ? 'Your pouch will hold no more of that.' : `There is no ${name} in the store.`);
    if (!(box[m.kind] -= n)) delete box[m.kind];
    S.sysTo(p, `Taken from the store: ${n} ${name}.`);
  }
  changed(S, p);
}

/** Goods carried to the store by somebody else (services.js): how many went. */
export function send(S, p, mat, n) {
  const k = Math.min(n, count(p, mat), STORAGE_MAX - stored(p));
  if (!p.camp.camps.length || p.trade || !(k > 0) || !spend(p, { [mat]: k })) return 0;
  p.camp.storage[mat] = (p.camp.storage[mat] ?? 0) + k;
  changed(S, p);
  return k;
}

// ---------------------------------------------------------------------------------------------- rest
/** Offline, with no one else abroad, a night's sleep may carry the sky to morning. Events and timers run on S.t and are untouched. */
function sleepTillDawn(S) {
  if (!S.allowSpawn || [...S.players.values()].filter((q) => !q.bot).length > 1) return false;
  const h = S.timeOfDay();
  if (h >= 5.5 && h < 19.5) return false;
  S.startHour += (30 - h) % 24; // to six o'clock
  return true;
}

function rest(S, p, m) {
  if (!ready(S, p)) return;
  if (p.casting) return S.sysTo(p, 'This is not the moment.');
  const site = m.id ? siteById(S, p, m.id) : atHand(S, p)[0];
  if (!site || dist(site.rec, p) > CAMP_REACH) return S.sysTo(p, 'There is no bed for you here.');
  if (S.t < p.camp.restAt) return S.sysTo(p, 'You have only just risen.');
  p.camp.restAt = S.t + REST_AGAIN_MS;
  const parts = site.rec.parts, minutes = 10 + (parts.includes('fire') ? 5 : 0) + (parts.includes('shelter') ? 10 : 0);
  cleanse(S, p);
  setBoon(p, 'rested', { hp: 0.05, mp: 0.08, until: S.t + minutes * 60000 });
  heal(S, p, p, p.mhp);
  p.hp = p.mhp; p.mp = p.mmp;
  p.camp.wake = site.owner === p.id ? site.rec : p.camp.wake;
  if (site.owner === p.id && parts.includes('garden') && S.t >= p.camp.pickAt) {
    const n = give(S, p, 'herb', GARDEN_HERBS);
    if (n) { p.camp.pickAt = S.t + GARDEN_MS; S.sysTo(p, `The herb bed has come up: ${n} Herbs.`); }
  }
  const night = m.option !== 'brief' && sleepTillDawn(S);
  S.ev({ type: 'rest', id: p.id, camp: site.rec.id, night }, p.x, p.z);
  S.sysTo(p, night ? 'You bank the fire and sleep. When you wake the light is coming up grey over the road.' : parts.includes('fire') ? 'You sit until the fire has said what it had to say. The road feels shorter.' : 'You lie down for a while. The road feels shorter.');
  changed(S, p);
}

/** The fallen wake at the camp where they last slept, when it is nearer than any shrine they know. */
export function respawnAt(S, p, shrineDistance) {
  const rec = p.camp?.wake;
  return rec && !p.duel && p.camp.camps.includes(rec) && dist(rec, p) < shrineDistance ? { x: rec.x + Math.sin(rec.ry) * 2.5, z: rec.z + Math.cos(rec.ry) * 2.5 } : null;
}

export const messages = {
  camp(S, p, m) {
    if (!allow(S, p)) return;
    switch (m.op) {
      case 'place': return place(S, p, m);
      case 'upgrade': return upgrade(S, p, m);
      case 'dismantle': return dismantle(S, p, m);
      case 'rest': return rest(S, p, m);
      case 'store': return store(S, p, m, true);
      case 'take': return store(S, p, m, false);
      default: S.sysTo(p, 'You consider it, and do nothing.');
    }
  },
};

export function interact(S, p, eid) {
  const e = S.ents.get(eid);
  if (e?.k !== 'o' || (e.pub.obj !== 'camp' && e.pub.obj !== 'foundry')) return false;
  if (!allow(S, p)) return true;
  if (!siteById(S, p, eid)) S.sysTo(p, 'This is another traveller\'s camp. Travel in their company and it is yours to share.');
  else if (e.pub.obj === 'foundry') S.sysTo(p, dist(e, p) > CAMP_REACH ? 'Too far away.' : 'The foundry holds its heat. It will take whatever you have learned to make.');
  else rest(S, p, { id: eid });
  return true;
}

// ---------------------------------------------------------------------------------------------- lifecycle
/** Rebuild the cached view; the player is told only when it differs. */
function refresh(S, p) {
  const c = p.camp, camps = [];
  for (const site of shared(S, p)) {
    const { rec } = site;
    camps.push({
      id: rec.id, kind: rec.parts.includes('foundry') ? 'foundry' : 'camp', x: rec.x, z: rec.z, oath: rec.oath, level: levelOf(rec),
      stations: rec.parts.map((k) => STRUCTURES[k].station).filter(Boolean), parts: [...rec.parts], mine: site.owner === p.id, wake: c.wake === rec,
    });
  }
  const hand = atHand(S, p), roof = home.stationsHere(S, p);
  c.seen = { camps, nearCamp: hand[0]?.rec.id ?? null, stations: [...new Set([...roof?.stations ?? [], ...hand.flatMap((s) => s.rec.parts.map((k) => STRUCTURES[k].station).filter(Boolean))])], roof: roof?.oath ?? null };
  const s = JSON.stringify(c.seen);
  if (s !== c.seenSig) { c.seenSig = s; p.youDirty = true; }
}
function changed(S, p) { touch(p); refresh(S, p); }

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function join(S, p, saved) {
  const s = obj(obj(saved).camp), camps = [];
  for (const raw of Array.isArray(s.camps) ? s.camps : []) {
    const r = obj(raw);
    if (camps.length >= campsFor(p.lvl, CAMP_MAX) || !isNum(r.x) || !isNum(r.z) || Math.abs(r.x) >= WORLD_HALF || Math.abs(r.z) >= WORLD_HALF) continue;
    // Keep only parts whose footing is there, in building order, so a damaged save cannot conjure a foundry.
    const listed = Array.isArray(r.parts) ? r.parts : [], parts = [];
    for (const k of PARTS) if (listed.includes(k) && STRUCTURES[k].needs.every((n) => parts.includes(n))) parts.push(k);
    camps.push({ x: r.x, z: r.z, ry: isNum(r.ry) ? r.ry : 0, oath: S.regionOf(r.x, r.z), parts });
  }
  const storage = {};
  let room = STORAGE_MAX;
  for (const [m, n] of Object.entries(cleanMaterials(s.storage, STORAGE_MAX))) { const k = Math.min(n, room); if (k) { storage[m] = k; room -= k; } }
  p.camp = {
    camps, storage, restAt: 0, pickAt: S.t + GARDEN_MS, wake: Number.isInteger(s.wake) ? camps[s.wake] ?? null : null, seen: null, seenSig: '',
    told: (Array.isArray(s.told) ? s.told : []).filter((t) => typeof t === 'string' && /^oath-\d\d:(camp|foundry)$/.test(t)).slice(0, 30), now: () => S.t,
  };
  if (isNum(s.rested) && s.rested > 0) setBoon(p, 'rested', { hp: 0.05, mp: 0.08, until: S.t + Math.min(s.rested, 45 * 60000) }, false);
  for (const rec of camps) raise(S, p, rec);
  refresh(S, p);
}

export function leave(S, p) { for (const site of S.campsites.get(p.id) ?? []) strike(S, site); }

export function save(p) {
  const c = p.camp, rested = p.boons?.rested;
  return {
    camps: c.camps.map((r) => ({ x: r.x, z: r.z, ry: r.ry, parts: [...r.parts] })), storage: { ...c.storage }, told: [...c.told],
    wake: c.wake ? c.camps.indexOf(c.wake) : null, rested: rested ? Math.max(0, Math.round(rested.until - c.now())) : 0,
  };
}

export const sig = (p) => `${p.wilds.v}|${p.camp.seenSig}|${p.boons?.rested?.until ?? 0}`;
export function view(p, S) {
  const c = p.camp, until = p.boons?.rested?.until ?? 0;
  return { ...c.seen, rested: until > S.t ? Math.round(S.wall0 + until) : 0, storage: { ...c.storage } };
}

export function tick(S) {
  for (const p of S.players.values()) if (!p.bot && p.camp && (S.tickN + p.idn) % 10 === 0) {
    refresh(S, p);
    for (const site of S.campsites.get(p.id) ?? []) if (site.e.pub.marks != null && site.e.pub.marks !== trophies(p)) { site.e.pub = pubOf(p, site.rec); S.republish(site.e); }
  }
}

export function command(S, p, cmd, rest) {
  if (cmd !== 'camp') return false;
  // Offline QA: pitch a camp on the nearest fit ground and, with "/camp all", raise everything on it.
  let site = atHand(S, p).find((c) => c.owner === p.id);
  if (!site) {
    const from = { x: p.x, z: p.z };
    for (let i = 0; i < 400 && !site; i++) {
      const r = 3 + i * 0.7, x = from.x + Math.sin(i * 2.4) * r, z = from.z + Math.cos(i * 2.4) * r;
      if (groundRefusal(S, x, z)) continue;
      if (Math.hypot(x - p.x, z - p.z) > PLACE_REACH) S.place(p, x + 2, z, 'camp');
      give(S, p, 'camp-kit', 1);
      p.combatUntil = 0;
      place(S, p, { x, z, ry: p.ry });
      site = atHand(S, p).find((c) => c.owner === p.id);
      break;
    }
    if (!site) { S.sysTo(p, 'No camp could be pitched from here.'); return true; }
  }
  for (const k of rest === 'all' ? PARTS : own(STRUCTURES, rest) && rest !== 'camp' ? [rest] : []) {
    if (site.rec.parts.includes(k)) continue;
    for (const [m, n] of Object.entries(structureCost(k, site.rec.oath))) give(S, p, m, clamp(n, 0, 99));
    upgrade(S, p, { id: site.rec.id, kind: k }, true);
  }
  return true;
}
