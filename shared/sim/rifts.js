import { campaignFinished } from './campaign.js';
// Fracture Rifts: the repeatable core loop. Rifts tear open in the open world near players (one is
// guaranteed a few seconds after the story's opening fight, then every ~90-150 s while the player is
// out in the wilds). Walking into a rift starts it: three escalating waves of the region's creatures,
// the last led by a Rift Warden (elite), under a time limit. Clearing pays XP, gear with rarity and
// Weave Shards (spent on Oath Mastery, shared/sim/mastery.js); a timeout, a wipe or fleeing collapses
// the rift for a small consolation.
//
// Events (see shared/protocol.js "RIFTS"):
//   riftOpen  {id, x, y, z, tier, oath, expiresAt}                       global
//   riftStart {id, waves, timeLimit, deadline, tier, x, z}               global
//   riftWave  {id, wave, waves, count}                                   near the rift
//   riftProgress {id, wave, left, total}                                 near the rift (a wave mob died)
//   riftClear {id, tier, xp, shards, gold, items:[{id,name,rarity,slot}]} private, every participant
//   riftFail  {id, reason:'timeout'|'defeat'|'fled', xp, shards}         private, every participant
//   riftClose {id, reason:'clear'|'fail'|'expired'}                      global (remove the marker)
import { CREATURES } from '../creatures.js';
import { OATHS, OATH_BY_ID, xpForLevel, wildXp } from '../oaths.js';
import { createMob, engage } from './mobs.js';
import { riftFailed, riftWon } from './rescue.js';
import { wardenScript, wardenAffixes } from './bosses.js';
import { makeGear } from './items.js';
import { landOk, SAFE_RADIUS } from './world.js';
import { GROUNDS } from '../wars.js';
import { masteryBonuses, masteryView } from './mastery.js';
import { clamp, q2, makeRng } from './util.js';
import { recordRift, riftLost, difficultyOf } from './records.js'; // connect

export const RIFT = {
  radius: 9, // stepping inside starts the rift
  arena: 48, // participants are players inside this radius while it runs
  openMs: 240000, // an unentered rift collapses after 4 minutes
  timeLimit: 150, // seconds for all three waves
  waves: 3,
  waveGapMs: 3500,
  perRegion: 2,
  worldMax: 24,
  intervalMs: [90000, 150000],
  steady: 1.15, steadyAfter: 3, // once a hero has closed this many, tears come a little less often: the road is for other things too
  strayTier: 2, stray: 0.5, // from this tier, how often a tear opens on another realm and its creatures
  introDelayMs: 6000, // after the story's opening fight (campaign step 4)
  firstMs: 35000, // characters outside the story: first rift after this long in the wilds
  absentMs: 8000, // nobody alive inside the arena for this long: the rift collapses
  playerGap: 150, // no new rift for a player with one already within this distance
};

/** One pair of hands closes a tear in the same time as three: fewer creatures at once, and thinner ones the higher the tier. */
/** creature-sim: rift creatures now fly, guard and make a hero move, and the clock did not change, so each carries less health. */
export const RIFT_FIGHT_HP = 0.78;
export const loneHp = (tier) => clamp(1.1 - 0.07 * tier, 0.42, 1);

/** A rift lost makes the next ones a step gentler (a tier, a level, and a little off every marked blow); each one sealed takes half a step back. */
export function easeRift(p, won) { p.riftEase = clamp((p.riftEase ?? 0) + (won ? -0.5 : 1), 0, 5); }
export const riftTier = (lvl) => clamp(1 + Math.floor((lvl - 1) / 3), 1, 10);

export function initRifts(S, opts = {}) {
  S.rifts = {
    enabled: opts.rifts !== false,
    list: [],
    checkAt: 0,
    rng: makeRng((S.seed ^ 0x41f7) >>> 0),
    interval: opts.riftIntervalMs ?? RIFT.intervalMs,
    firstMs: opts.riftFirstMs ?? RIFT.firstMs,
    introMs: opts.riftIntroMs ?? RIFT.introDelayMs,
  };
}

const wall = (S, t) => Math.round(S.wall0 + t);

export function riftView(S, r) {
  return {
    id: r.id, x: q2(r.x), y: q2(r.y), z: q2(r.z), tier: r.tier, oath: r.oath, expiresAt: wall(S, r.expiresAt),
    ...(r.from && { from: r.from }), active: r.state === 'active', wave: r.wave, waves: RIFT.waves,
    timeLimit: RIFT.timeLimit, deadline: r.state === 'active' ? wall(S, r.deadline) : 0,
  };
}
export const listRifts = (S) => (S.rifts?.list ?? []).map((r) => riftView(S, r));

function nearestCenter(x, z) {
  let bd = Infinity, o = null;
  for (const oath of OATHS) { const d = Math.hypot(oath.center[0] - x, oath.center[1] - z); if (d < bd) { bd = d; o = oath; } }
  return { d: bd, oath: o };
}

function spotClear(S, x, z, y0) {
  const y = landOk(x, z);
  if (y == null || Math.abs(y - y0) > 12) return null;
  const nc = nearestCenter(x, z);
  if (nc.d < SAFE_RADIUS + 30) return null;
  for (const s of S.storyEncounters) if (!s.resolved && (s.x - x) ** 2 + (s.z - z) ** 2 < 45 * 45) return null;
  for (const l of S.lairs) if ((l.x - x) ** 2 + (l.z - z) ** 2 < 70 * 70) return null;
  for (const c of S.camps) if ((c.x - x) ** 2 + (c.z - z) ** 2 < 26 * 26) return null;
  for (const g of GROUNDS) if ((g.x - x) ** 2 + (g.z - z) ** 2 < (g.r + 20) ** 2) return null; // no rift tears open in the middle of a match
  for (const r of S.rifts.list) if ((r.x - x) ** 2 + (r.z - z) ** 2 < 80 * 80) return null;
  return { x, y, z, oath: nc.oath.id };
}

/** A rift spot 28-55 m from the player, preferring the direction they face. */
export function findRiftSpot(S, p) {
  const rng = S.rifts.rng;
  const face = p.ry ?? 0;
  // The second act returns along the same road. A rift placed in front
  // of a sprinting player used to start three waves during a story fight.
  const road = p.campaignStep != null && !campaignFinished(p)
    ? S.storyEncounters.find(s => s.oath === p.oath && s.storyEncounter === 'ambush') : null;
  for (let i = 0; i < 40; i++) {
    const a = i < 12 ? face + (rng() - 0.5) * 1.6 : rng() * Math.PI * 2;
    const d = 28 + rng() * 27;
    const spot = spotClear(S, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, p.y);
    if (!spot) continue;
    if (road) {
      const origin = road.approach.origin, end = road.arrival.origin;
      const dx = end.x - origin.x, dz = end.z - origin.z;
      const u = clamp(((spot.x - origin.x) * dx + (spot.z - origin.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const lateral = Math.hypot(spot.x - origin.x - u * dx, spot.z - origin.z - u * dz);
      if (lateral < RIFT.radius + 26) continue;
    }
    return spot;
  }
  return null;
}

export function openRift(S, spot, owner = null, lvl = owner?.lvl ?? 1) {
  const R = S.rifts, by = Math.floor(owner?.riftEase ?? 0);
  lvl = Math.max(1, lvl - by);
  const r = {
    id: S.nextId('rift'), x: spot.x, y: spot.y ?? S.groundY(spot.x, spot.z), z: spot.z, oath: spot.oath ?? S.regionOf(spot.x, spot.z),
    tier: clamp(riftTier(lvl + by) - by, 1, 10), soft: 1 - 0.08 * by, level: clamp(lvl, 1, 30), state: 'open', openedAt: S.t, expiresAt: S.t + RIFT.openMs,
    wave: 0, deadline: 0, nextWaveAt: 0, mobs: [], participants: new Set(), absentSince: 0, owner: owner?.id ?? null,
  };
  // A tear can open on somewhere else. The ground, the tier and the realm it counts for stay here; what walks out does not.
  if (owner && r.tier >= RIFT.strayTier && (owner.riftClears ?? 0) >= 2 && R.rng() < RIFT.stray) {
    const roads = S.sanctuaries.find((s) => s.oathId === r.oath)?.neighbours ?? [];
    if (roads.length) r.from = roads[Math.floor(R.rng() * roads.length)];
  }
  shapeRift(S, r, owner);
  R.list.push(r);
  const v = riftView(S, r);
  S.ev({ type: 'riftOpen', id: r.id, x: v.x, y: v.y, z: v.z, tier: r.tier, oath: r.oath, ...(r.from && { from: r.from }), expiresAt: v.expiresAt }, 0, 0, true);
  if (owner && !owner.bot) S.sysTo(owner, `A Fracture Rift (tier ${r.tier}) tears open ${Math.round(Math.hypot(r.x - owner.x, r.z - owner.z))} m away${r.from ? `, and ${OATH_BY_ID[r.from].name} is on the other side` : ''}. ${TEARS[r.kind].sign}Step inside to seal it.`);
  return r;
}

/** What a tear asks for. `sign` is what a hero sees of it from outside. The first one a hero meets is always the plain one. */
export const TEARS = Object.freeze({
  waves: { sign: '' },
  swarm: { sign: 'It is crowded in there. ' },
  vanguard: { sign: 'Few shapes move in it, and none of them small. ' },
  anchors: { sign: 'Something is holding it open. ' },
});
/** Choose this tear's kind, its warden and what the warden carries, so that no hero meets the same one twice running. */
function shapeRift(S, r, owner) {
  const rng = S.rifts.rng, past = owner?.riftPast ?? [], pick = (list, was) => { const fresh = list.filter((x) => !was.includes(x)); return (fresh.length ? fresh : list)[Math.floor(rng() * (fresh.length || list.length))]; };
  const seasoned = (owner?.riftClears ?? 0) >= 1 || r.tier >= 3;
  r.kind = 'waves'; r.turn = r.tier; r.warden = null;
  if (!owner) return;
  if (!seasoned) { owner.riftPast = [{ kind: 'waves', warden: CREATURES.find((c) => c.oath === (r.from ?? r.oath) && c.role === 'elite').id }]; return; }
  r.kind = pick(Object.keys(TEARS), past.slice(-1).map((x) => x.kind));
  r.turn = r.tier + Math.floor(rng() * 12);
  // Half the wardens belong to the ground; the rest have walked through from any of the fifteen realms.
  const elites = CREATURES.filter((c) => c.role === 'elite'), home = elites.find((c) => c.oath === (r.from ?? r.oath))?.id;
  const met = past.slice(-4).map((x) => x.warden);
  r.warden = !met.includes(home) && rng() < 0.5 ? home : pick(elites.map((c) => c.id), met);
  owner.riftPast = [...past, { kind: r.kind, warden: r.warden }].slice(-4);
}

function removeRift(S, r, reason) {
  const i = S.rifts.list.indexOf(r);
  if (i >= 0) S.rifts.list.splice(i, 1);
  for (const m of r.mobs) if (S.ents.has(m.id)) S.despawnMob(m);
  r.mobs.length = 0;
  r.state = 'closed';
  S.ev({ type: 'riftClose', id: r.id, reason }, 0, 0, true);
}

function participantsIn(S, r, radius) {
  const out = [];
  S.pgrid.forEachNear(r.x, r.z, radius, (p) => {
    if (p.bot || !p.alive) return;
    if ((p.x - r.x) ** 2 + (p.z - r.z) ** 2 <= radius * radius) out.push(p);
  });
  return out;
}

function waveRoster(r, wave, extra, alone) {
  const roster = CREATURES.filter((c) => c.oath === (r.from ?? r.oath));
  const common = roster.find((c) => c.role === 'common'), vet = roster.find((c) => c.role === 'veteran') ?? common;
  const elite = roster.find((c) => c.role === 'elite') ?? vet;
  const n = r.tier >= 3 ? 1 : 0, chief = { def: CREATURES.find((c) => c.id === r.warden) ?? elite, warden: true };
  const many = (count, spec) => Array.from({ length: count }, () => ({ ...spec }));
  if (r.kind === 'swarm') {
    if (wave < 3) return many(3 + wave + extra, { def: common, hp: 0.55 });
    return [...many(2 + extra, { def: common, hp: 0.55 }), chief];
  }
  if (r.kind === 'vanguard') {
    if (wave < 3) return many(wave + (extra > 1 ? 1 : 0), { def: vet, hp: 1.15 });
    return [...many(extra ? 1 : 0, { def: vet }), { ...chief, hp: 1.2 }];
  }
  if (r.kind === 'anchors' && wave === 2) return [...many(2, { def: vet, anchor: true }), ...many(2 + extra, { def: common, hp: 0.8 })];
  if (wave === 1) return Array.from({ length: 2 + n + extra }, () => ({ def: common }));
  if (wave === 2) return [...Array.from({ length: 1 + (alone ? 0 : n) + extra }, () => ({ def: common })), ...Array.from({ length: 1 + (r.tier >= 5 && !alone ? 1 : 0) }, () => ({ def: vet }))];
  return [...(r.tier >= 2 ? [{ def: vet }] : []), ...(extra > 1 ? [{ def: common }] : []), chief];
}

function spawnMob(S, r, spec, idx, count, targets) {
  const rng = S.rifts.rng;
  const a = (idx / Math.max(1, count)) * Math.PI * 2 + rng() * 0.5;
  const d = 9 + rng() * 4;
  const x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
  const hpScale = clamp(0.55 + 0.08 * r.tier, 0.55, 1.25) * (0.85 + 0.12 * r.wave) * (r.participants.size > 1 ? 1 : loneHp(r.tier));
  const lvl = clamp(r.level + (spec.warden ? 1 : 0), 1, 30);
  const m = createMob(S, spec.def.id, x, z, lvl, {
    hpMul: hpScale * RIFT_FIGHT_HP * (spec.warden ? 0.75 + 0.05 * r.tier : 1) * (spec.hp ?? 1),
    ...(spec.warden && { name: `Rift Warden ${spec.def.name}`, scale: 1.2, script: wardenScript(spec.def, r.tier, r.turn), afx: wardenAffixes(r.tier, r.turn) }), // creature-sim: a script and affixes by tier
    fields: { temp: true, respawnMs: 0, rift: r.id, soft: r.soft, riftWave: r.wave, riftSpec: spec, leash: RIFT.arena + 30, ...(spec.anchor && { inert: true }) },
  });
  m.home = { x: r.x, z: r.z };
  m.oath = r.from ?? r.oath; // whoever they were, they count for the realm the tear opens on
  if (spec.anchor) { m.name = 'Rift Anchor'; m.home = { x, z }; m.speed = 0; m.pub = { ...m.pub, prop: 'anchor' }; return m; }
  let best = null, bd = Infinity;
  for (const p of targets) { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; best = p; } }
  if (best) engage(S, m, best);
  return m;
}

function spawnWave(S, r) {
  r.wave++;
  r.nextWaveAt = 0;
  const targets = participantsIn(S, r, RIFT.arena);
  const extra = clamp(r.participants.size - 1, 0, 2);
  const specs = waveRoster(r, r.wave, extra, r.participants.size < 2);
  r.mobs = specs.map((spec, i) => spawnMob(S, r, spec, i, specs.length, targets));
  r.waveTotal = r.mobs.length;
  S.ev({ type: 'riftWave', id: r.id, wave: r.wave, waves: RIFT.waves, count: r.mobs.length }, r.x, r.z);
}

function startRift(S, r, ps) {
  r.state = 'active';
  r.deadline = S.t + RIFT.timeLimit * 1000;
  for (const p of ps) r.participants.add(p.id);
  S.ev({ type: 'riftStart', id: r.id, waves: RIFT.waves, timeLimit: RIFT.timeLimit, deadline: wall(S, r.deadline), tier: r.tier, x: q2(r.x), z: q2(r.z) }, 0, 0, true);
  spawnWave(S, r);
}

export function masteryEvent(p) { return { type: 'mastery', id: p.id, ...masteryView(p.mastery) }; }

function rollRiftRarity(rng, tier) {
  const x = rng();
  if (x < 0.01 + 0.012 * tier) return 'legendary';
  if (x < 0.07 + 0.042 * tier) return 'epic';
  if (x < 0.45 + 0.07 * tier) return 'rare';
  return 'uncommon';
}

function participantsLive(S, r) {
  const out = [];
  for (const id of r.participants) { const p = S.players.get(id); if (p && !p.bot) out.push(p); }
  return out;
}

function clearRift(S, r) {
  S.flushEvents(); // the final riftProgress (queued by the kill) reaches clients before the private reward
  const rng = S.rifts.rng;
  for (const p of participantsLive(S, r)) {
    if ((p.x - r.x) ** 2 + (p.z - r.z) ** 2 > 140 * 140) continue;
    const mb = masteryBonuses(p.mastery);
    const first = !p.riftClears;
    const shards = Math.round((4 + 2 * r.tier) * (1 + mb.shardPct) * difficultyOf(p).reward) + (first ? 4 : 0);
    const xp = Math.round(xpForLevel(p.lvl) * wildXp(p.lvl) * (0.22 + 0.012 * r.tier));
    const gold = 10 + r.tier * 6;
    const items = [];
    const count = rng() < 0.45 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const it = makeGear(rng, { oath: rng() < 0.6 ? r.from ?? r.oath : p.oath, cls: p.cls, lvl: Math.min(30, p.lvl + 1), rarity: i === 0 ? rollRiftRarity(rng, r.tier) : (rng() < 0.5 ? 'uncommon' : 'rare') });
      if (S.giveItem(p, it)) items.push(it);
    }
    p.mastery.shards += shards;
    p.riftClears = (p.riftClears ?? 0) + 1; easeRift(p, true);
    S.deed(p, { kind: 'riftClear', x: r.x, z: r.z, oath: r.oath });
    p.gold += gold;
    S.giveXp(p, xp);
    // connect: the seal's time against the player's best (shared/sim/records.js)
    const record = recordRift(S, p, r.tier, S.t - (r.deadline - RIFT.timeLimit * 1000));
    riftWon(S, p); // rescue: after the record has asked whether a ward helped
    S.evTo(p, { type: 'riftClear', id: r.id, tier: r.tier, xp, shards, gold, first, record, items: items.map((i) => ({ id: i.id, name: i.name, rarity: i.rarity, slot: i.slot })) });
    S.evTo(p, masteryEvent(p));
    p.youDirty = true; p.saveDirty = true;
    S.persist(p);
  }
  removeRift(S, r, 'clear');
}

function failRift(S, r, reason) {
  S.flushEvents();
  for (const p of participantsLive(S, r)) {
    const shards = 1, xp = Math.round(xpForLevel(p.lvl) * wildXp(p.lvl) * 0.03);
    p.mastery.shards += shards;
    S.giveXp(p, xp);
    easeRift(p, false);
    riftLost(S, p); // connect: a collapse ends the sealing streak
    riftFailed(S, p, reason); // rescue
    S.evTo(p, { type: 'riftFail', id: r.id, reason, xp, shards });
    S.evTo(p, masteryEvent(p));
    p.youDirty = true; p.saveDirty = true;
  }
  removeRift(S, r, 'fail');
}

/** Called from Sim.kill for mobs carrying `rift`. */
export function onRiftMobKilled(S, m) {
  m.riftDead = true;
  const r = S.rifts.list.find((x) => x.id === m.rift);
  if (!r || r.state !== 'active' || m.riftWave !== r.wave) return;
  const left = r.mobs.filter((x) => !x.riftDead).length;
  S.ev({ type: 'riftProgress', id: r.id, wave: r.wave, left, total: r.waveTotal }, r.x, r.z);
}

function schedulePlayers(S) {
  const R = S.rifts;
  const [lo, hi] = R.interval;
  for (const p of S.players.values()) {
    if (p.bot) continue;
    if (!p.riftArmed) {
      if (p.campaignStep != null && p.campaignStep < 4) continue; // the story's opening fight comes first
      p.riftArmed = true;
      p.riftNext = S.t + (p.campaignStep != null ? R.introMs : R.firstMs);
      continue;
    }
    if (S.t < p.riftNext || !p.alive || S.inSafe(p.x, p.z) || p.duel || p.trade || p.storyFightUntil > S.t) continue; // never on top of a story fight
    if (R.list.length >= RIFT.worldMax) { p.riftNext = S.t + 15000; continue; }
    if (R.list.some((r) => (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < RIFT.playerGap ** 2)) { p.riftNext = S.t + 15000; continue; }
    const region = S.regionOf(p.x, p.z);
    if (R.list.filter((r) => r.oath === region).length >= RIFT.perRegion) { p.riftNext = S.t + 30000; continue; }
    const spot = findRiftSpot(S, p);
    if (!spot) { p.riftNext = S.t + 5000; continue; }
    openRift(S, spot, p);
    p.riftNext = S.t + (lo + R.rng() * (hi - lo)) * ((p.riftClears ?? 0) >= RIFT.steadyAfter ? RIFT.steady : 1);
  }
}

export function tickRifts(S) {
  const R = S.rifts;
  if (!R?.enabled) return;
  if (S.t >= R.checkAt) { R.checkAt = S.t + 1000; schedulePlayers(S); }
  for (const r of [...R.list]) {
    if (r.state === 'open') {
      if (S.t >= r.expiresAt) { removeRift(S, r, 'expired'); continue; }
      // Someone backing away from a story foe has not chosen to enter: it waits for them, or for another.
      const inside = participantsIn(S, r, RIFT.radius).filter((p) => !(p.storyFightUntil > S.t));
      if (inside.length) startRift(S, r, participantsIn(S, r, RIFT.arena));
      continue;
    }
    // active
    if (S.t >= r.deadline) { failRift(S, r, 'timeout'); continue; }
    const here = participantsIn(S, r, RIFT.arena);
    for (const p of here) r.participants.add(p.id);
    const live = participantsLive(S, r);
    if (live.length && live.every((p) => !p.alive)) { failRift(S, r, 'defeat'); continue; }
    if (!here.length) {
      if (!r.absentSince) r.absentSince = S.t;
      else if (S.t - r.absentSince > RIFT.absentMs) { failRift(S, r, live.length ? 'fled' : 'defeat'); continue; }
    } else r.absentSince = 0;
    // a wave creature that left without dying (leash reset) is replaced: only kills clear a wave
    for (let i = 0; i < r.mobs.length; i++) {
      const m = r.mobs[i];
      if (m.riftDead || (m.alive && S.ents.has(m.id) && m.state !== 'return')) continue;
      if (m.alive && S.ents.has(m.id)) S.despawnMob(m);
      r.mobs[i] = spawnMob(S, r, m.riftSpec, i, r.mobs.length, here);
    }
    if (r.mobs.every((m) => m.riftDead)) {
      if (r.wave >= RIFT.waves) { clearRift(S, r); continue; }
      if (!r.nextWaveAt) r.nextWaveAt = S.t + RIFT.waveGapMs;
      else if (S.t >= r.nextWaveAt) spawnWave(S, r);
    }
  }
}

/** A player leaving the world stops counting toward rifts (they keep nothing from an unfinished one). */
export function riftPlayerLeft(S, p) {
  for (const r of S.rifts?.list ?? []) r.participants.delete(p.id);
}
