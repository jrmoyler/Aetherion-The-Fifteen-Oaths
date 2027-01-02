// Rescue, don't punish: notices a hero who is stuck on one thing and helps, a little and once.
//   tries 1 and 2   nothing is said
//   try 3           one soft hint, chosen from what really did the harm (rescue-words.js)
//   try 5           one free help, offered once for that objective: a ward in a fight, a longer glass in a ward trial
//   the win         a line for the comeback and, once per objective, a small purse
// From the third fall on, a guardian's fallen hero also wakes at the edge of the fight and whole, so a retry costs nothing.
// Standing idle by an objective, or trying one object again and again, earns a hint and nothing else.
// The ward acts on blows that creatures of that objective deal to that hero and to nobody else, so companions fight the
// same fight as ever. A helped win never reaches the records (records.js, districts.js ask `helped`), and the offer says so.
// Never for another player's blow. State p.rescue = {help, on: Map(key -> {n, name, hint, offer}), beat: Set(key), v}.
import { bossKey, isBoss } from './records.js';
import { isPvp } from './social.js';
import { landOk } from './world.js';
import { lavaAt } from '../terrain.js';
import { questWaypoint } from './quests.js';
import { trialFor } from '../ward-trials.js';
import { foeHint, idleHint, offerText, winText, RIFT_HINT, TRIAL_HINT, TAP_HINT } from './rescue-words.js';

export const id = 'rescue';
export const RESCUE = Object.freeze({
  hintAt: 3, offerAt: 5,
  ward: 0.35,                          // share of each of that foe's blows the ward takes
  glass: 0.25,                         // more time on a trial, as a share of its limit
  idleMs: 20000, idleMove: 1.5,        // standing within this many metres, this long
  taps: 4, tapMs: 12000,               // the same refusal this many times, each within this of the last
  causeMs: 20000,                      // what struck within this is what felled them
  near: 90,                            // m from a guardian at which a fall belongs to its fight
  wake: [52, 62, 74, 88], clear: 38,   // m from the guardian's ground to wake at; how far from any other foe
  purse: Object.freeze({ gold: 10, perLevel: 4, shards: 2 }),
});
const OPEN = 1, TOOK = 2, LEFT = 3;    // an offer: open, accepted, declined
const KEY = /^[a-z][a-z0-9:_-]{0,79}$/;
const MAX_ON = 40, MAX_BEAT = 200, REACH = 8; // REACH: index.js INTERACT_RADIUS

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const whole = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const touch = (p) => { p.rescue.v++; p.youDirty = true; p.saveDirty = true; };

/** Anything a save can hold becomes a well-formed state; an old save without one starts with help on and nothing counted. */
export function restore(saved) {
  const s = obj(saved), r = { help: s.help !== false, on: new Map(), beat: new Set(), v: 0 };
  for (const [key, raw] of Object.entries(obj(s.on)).slice(0, MAX_ON)) {
    const e = obj(raw), n = whole(e.n, 99);
    if (!KEY.test(key) || (!n && e.hint !== true)) continue;
    const offer = n >= RESCUE.offerAt && [OPEN, TOOK, LEFT].includes(e.offer) ? e.offer : 0;
    r.on.set(key, { n, name: typeof e.name === 'string' ? e.name.slice(0, 60) : '', hint: e.hint === true, offer });
  }
  for (const k of Array.isArray(s.beat) ? s.beat.slice(0, MAX_BEAT) : []) if (typeof k === 'string' && KEY.test(k)) r.beat.add(k);
  return r;
}

const fresh = () => ({ cause: null, riftCause: null, helpedAt: -1, again: null, still: null, spoke: -1e9, tap: null, tapped: new Set(), msgAt: -1e9 });
export function join(S, p, saved) { p.rescue = restore(obj(saved).rescue); p.rescueLive = fresh(); }
export const save = (p) => ({ help: p.rescue.help, on: Object.fromEntries([...p.rescue.on].map(([k, e]) => [k, { ...e }])), beat: [...p.rescue.beat] });
export const sig = (p) => String(p.rescue.v);
const kindOf = (key) => (key.startsWith('trial:') ? 'trial' : key === 'rift' ? 'rift' : 'foe');
const helpOf = (key) => (kindOf(key) === 'trial' ? 'time' : 'ward');
export function view(p) {
  let offer = null; const aid = [];
  for (const [key, e] of p.rescue.on) {
    if (e.offer === OPEN && p.rescue.help) offer = { key, ...offerText(helpOf(key), e.name) };
    if (e.offer === TOOK) aid.push({ key, kind: helpOf(key), name: e.name });
  }
  return { help: p.rescue.help, offer, aid };
}

export function init(S) {
  // What struck a hero last is read off the event every client is sent, before the simulation asks whether it killed.
  const ev = S.ev;
  S.ev = function (e, x, z, global) { if (e?.type === 'hit') note(S, e); return ev.call(this, e, x, z, global); };
}

// ---------- what a hero is up against
/** The objective a creature belongs to, or null. Whatever a guardian calls belongs to the guardian's fight. */
export function objectiveOf(S, m) {
  if (!m || m.k !== 'm' || m.own) return null;
  if (m.encounterOwner != null) m = S.ents.get(m.encounterOwner) ?? m;
  if (m.hall) return `hall:${m.hall}`;
  if (m.rift) return 'rift';
  const key = m.camp?.storyEncounter ? `site:${m.camp.oath ?? m.oath}:${m.camp.storyEncounter}` : m.saga ? `saga:${String(m.saga).split(':').slice(0, 2).join(':')}` : isBoss(m) ? bossKey(m) : null;
  return key && KEY.test(key) ? key : null;
}
const leader = (S, m) => (m?.encounterOwner != null ? S.ents.get(m.encounterOwner) ?? m : m);

function note(S, e) {
  const p = S.ents.get(e.dst); if (p?.k !== 'p' || !p.rescueLive || e.src == null) return;
  const src = S.ents.get(e.src); if (src?.k !== 'm' || src.own || e.dot) return;
  p.rescueLive.cause = { at: S.t, foe: src, move: moveOf(S, src, String(e.ability)) };
}
/** Which of its moves that was. A `hit` names only the family (mob/sweep), and a bolt or a pool may land after the cast has closed. */
function moveOf(S, src, ability) {
  if (src.encounterOwner != null) return 'adds';
  const as = ability.slice(4), now = src.casting?.mv;
  if (!ability.startsWith('mob/')) return null;
  if (now?.as === as) return now.id;
  const known = [...Object.values(src.script?.moves ?? {}), ...(src.fight?.moves ?? [])].filter((m) => m.as === as);
  const late = known.find((m) => m.shape === 'bolt') ?? (known.some((m) => m.linger) ? { id: 'pool' } : known[0]);
  return late?.id ?? (src.script?.basic ?? src.fight?.basic)?.id ?? null;
}

// ---------- counting
function entry(p, key) {
  const on = p.rescue.on; let e = on.get(key);
  if (!e) {
    if (on.size >= MAX_ON) on.delete([...on].find(([, x]) => x.offer !== TOOK)?.[0] ?? on.keys().next().value);
    on.set(key, e = { n: 0, name: '', hint: false, offer: 0 });
  }
  return e;
}
/** One more failed try at `key`. `hint` is asked for only when it will be said. */
function failed(S, p, key, name, hint) {
  const e = entry(p, key);
  e.n = Math.min(99, e.n + 1); e.name = String(name ?? '').slice(0, 60);
  if (p.rescue.help && e.n >= RESCUE.hintAt && !e.hint) { const text = hint(); if (text) { e.hint = true; say(S, p, key, text); } }
  if (p.rescue.help && e.n >= RESCUE.offerAt && !e.offer) e.offer = OPEN;
  touch(p);
  return e;
}
const say = (S, p, key, text) => S.evTo(p, { type: 'rescue', op: 'hint', key, text });

/** It is done: forget the count, and honour a hero who had been stuck on it. */
function won(S, p, key) {
  const e = p.rescue?.on.get(key); if (!e) return;
  p.rescue.on.delete(key);
  if (e.n >= RESCUE.hintAt) {
    const first = !p.rescue.beat.has(key) && p.rescue.beat.size < MAX_BEAT, { purse } = RESCUE;
    const gold = first ? purse.gold + purse.perLevel * p.lvl : 0, shards = first && p.mastery ? purse.shards : 0;
    if (first) { p.rescue.beat.add(key); p.gold += gold; if (shards) p.mastery.shards += shards; }
    S.evTo(p, { type: 'rescue', op: 'won', key, text: winText(kindOf(key), e.n, e.name), n: e.n, gold, shards, helped: e.offer === TOOK });
  }
  touch(p);
}

/** Did help take a share in the fight that began at `since`? Then it is the hero's win and not the record's. */
export const helped = (p, key, since) => p?.rescue?.on.get(key)?.offer === TOOK || (p?.rescueLive?.helpedAt ?? -1) >= since;

/** What is left of a creature's blow after the ward. Called by dealDamage for every blow a hero takes. */
export function warded(S, src, dst, amount) {
  if (!dst.rescue?.on.size || src?.k !== 'm' || amount < 2) return amount;
  const key = objectiveOf(S, src);
  if (!key || dst.rescue.on.get(key)?.offer !== TOOK) return amount;
  dst.rescueLive.helpedAt = S.t;
  return Math.max(1, Math.round(amount * (1 - RESCUE.ward)));
}

// ---------- falls
/** Called by Sim.kill as a hero falls. Returns {wake: {x, z} | null} when this is a stuck hero who may try again at once. */
export function fell(S, p, credit) {
  const live = p.rescueLive; if (!live || p.bot) return null;
  live.again = null; live.still = null;
  const c = live.cause && S.t - live.cause.at < RESCUE.causeMs ? live.cause : null; live.cause = null;
  if (p.duel || isPvp(credit, p)) return null;
  live.riftCause = null;
  if (c?.foe.rift || leader(S, c?.foe)?.rift) { live.riftCause = c; return null; } // counted when the tear closes: companions may yet hold it
  // The blow names the fight; a fall to anything else within a guardian's fight still belongs to it.
  let foe = objectiveOf(S, c?.foe) ? leader(S, c.foe) : null;
  if (!foe) for (const m of S.mobs) if (m.alive && m.state === 'chase' && !m.rift && m.encounterOwner == null && (m.tgt === p.id || m.credit?.has(p.id)) && dist(m, p) < RESCUE.near && objectiveOf(S, m)) { foe = m; break; }
  const key = foe && objectiveOf(S, foe);
  if (!key) return null;
  const e = failed(S, p, key, foe.name, () => foeHint({ script: foe.script, fight: foe.fight, cause: c && leader(S, c.foe) === foe ? c.move : null }));
  if (e.n < RESCUE.hintAt || heldBy(S, p, foe)) return null;
  live.again = { foe, x: p.x, z: p.z, wake: edgeOf(S, p, foe) };
  return { wake: live.again.wake };
}
/** Is someone else still standing in this fight? Then it goes on, and the fallen walk back like anyone: a whole hero every few
 * seconds from its edge would wear any guardian down. */
function heldBy(S, p, foe) {
  for (const q of S.players.values()) if (q !== p && !q.bot && q.alive && (foe.tgt === q.id || foe.credit?.has(q.id)) && dist(q, foe) < RESCUE.near) return true;
  return false;
}
/** Ground at the edge of the fight, on the side the hero fell, out of every foe's sight. */
function edgeOf(S, p, foe) {
  const c = foe.worldBoss ? foe : foe.home ?? foe, a0 = Math.atan2(p.x - c.x, p.z - c.z);
  const foes = S.mobs.filter((m) => m.alive && m !== foe && !m.own && !m.wild && m.encounterOwner !== foe.id && dist(m, c) < 140);
  for (const r of RESCUE.wake) for (let k = 0; k < 12; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6, at = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
    if (landOk(at.x, at.z) == null || lavaAt(at.x, at.z) > 0.1) continue;
    if (foes.every((m) => dist(m, at) > RESCUE.clear && dist(m.home ?? m, at) > RESCUE.clear)) return at;
  }
  return null;
}
/** Called by Sim.respawn: {wake} for a stuck hero, whose next try starts whole. Used up by asking. */
export function tryAgain(S, p) {
  const again = p.rescueLive?.again; if (!again) return null;
  p.rescueLive.again = null;
  // A Herald walks on while the hero lies there: ask again where its edge is.
  const moved = again.wake && dist(again.wake, again.foe) < RESCUE.clear;
  return { wake: moved ? edgeOf(S, p, again.foe) : again.wake };
}

// ---------- rifts and ward trials (called by rifts.js and districts.js)
export function riftFailed(S, p, reason) {
  if (!p.rescue || p.bot) return;
  const c = p.rescueLive.riftCause; p.rescueLive.riftCause = null;
  failed(S, p, 'rift', 'the tear', () => (reason === 'defeat' && c ? foeHint({ script: leader(S, c.foe).script, fight: leader(S, c.foe).fight, cause: c.move }) : RIFT_HINT[reason] ?? RIFT_HINT.timeout));
}
export const riftWon = (S, p) => { if (!p.bot) won(S, p, 'rift'); };
/** A dungeon's guardian has yielded (dungeons.js). */
export const hallWon = (S, p, n) => { if (!p.bot) won(S, p, `hall:${n}`); };
export function trialFailed(S, p, n, why) { if (p.rescue && !p.bot) failed(S, p, `trial:${n}`, trialFor(n).name, () => TRIAL_HINT[why]); }
/** More time on this course, in ms, for a hero who took the longer glass. */
export const trialGrace = (p, n) => (p.rescue?.on.get(`trial:${n}`)?.offer === TOOK ? Math.round(trialFor(n).limit * RESCUE.glass) : 0);
export const trialWon = (S, p, n) => { if (!p.bot) won(S, p, `trial:${n}`); };

export function kill(S, p, mob) {
  if (!p.rescue?.on.size || mob.own || mob.encounterOwner != null) return;
  const key = objectiveOf(S, mob);
  if (!key || key === 'rift' || key.startsWith('saga:') || key.startsWith('hall:')) return; // a tear is won when it is sealed, a story's step when it moves on
  if (mob.camp?.storyEncounter && mob.camp.mobs?.some((m) => m !== mob && m.alive)) return;
  won(S, p, key);
}

// ---------- idle hands
export function tick(S) {
  for (const p of S.players.values()) {
    if (p.bot || !p.rescue || (S.tickN + p.idn) % 20) continue;
    for (const key of p.rescue.on.keys()) if (key.startsWith('saga:') && p.saga) {
      const [, quest, step] = key.split(':'), a = p.saga.active.get(quest);
      if (a && a.step > Number(step) || p.saga.done.has(quest)) won(S, p, key); else if (!a) { p.rescue.on.delete(key); touch(p); }
    }
    for (const key of p.rescue.on.keys()) if (key.startsWith('quest:') && !(p.quests.get(key.slice(6))?.done === false)) { p.rescue.on.delete(key); touch(p); }
    idle(S, p);
  }
}
const stepsOf = (p) => { let n = 0; for (const q of p.quests.values()) n += (q.progress ?? 0) + (q.done ? 1 : 0); return n; };
function idle(S, p) {
  const live = p.rescueLive, s = live.still;
  if (!p.rescue.help || !p.alive || p.combatUntil > S.t || p.duel || p.trade || p.casting || p.districtClock?.trial || S.t - live.spoke < 60000) { live.still = null; return; }
  const steps = stepsOf(p);
  if (!s || dist(s, p) > RESCUE.idleMove || s.steps !== steps) { live.still = { x: p.x, z: p.z, at: S.t, steps, said: false }; return; }
  if (s.said || S.t - s.at < RESCUE.idleMs) return;
  s.said = true; // one look for each time they stand still, so the search below is rare
  for (const q of p.quests.values()) {
    const key = `quest:${q.id}`; if (q.done || !KEY.test(key) || p.rescue.on.get(key)?.hint) continue;
    const at = questWaypoint(S, p, q);
    if (!at || !Number.isFinite(at.x) || dist(at, p) > (q.kind === 'kill' || q.kind === 'bounty' || q.encounter ? 40 : 14)) continue;
    entry(p, key).hint = true; touch(p);
    return say(S, p, key, idleHint(q, at.label));
  }
}

/** Runs {t:'interact'} and listens: the same object refusing the same hand again and again is a hero who needs another word. */
export function tapped(S, p, msg, run) {
  const live = p.rescueLive; if (!live || p.bot || !p.alive) return run();
  const eid = String(msg.id ?? ''), e = S.ents.get(eid), told = S.sysTo, saved = p.saveDirty;
  let refusal = null;
  p.saveDirty = false;
  S.sysTo = function (to, text) { if (to === p) refusal = text; return told.call(this, to, text); };
  let changed = false;
  try { run(); } finally { S.sysTo = told; changed = p.saveDirty; p.saveDirty = saved || changed; }
  live.still = null;
  if (e?.k === 'n') { live.spoke = S.t; live.tap = null; return; }
  if (changed || !refusal) { live.tap = null; return; }
  const t = live.tap;
  live.tap = t && t.id === eid && S.t - t.at < RESCUE.tapMs ? { id: eid, n: t.n + 1, at: S.t } : { id: eid, n: 1, at: S.t };
  if (live.tap.n < RESCUE.taps || !p.rescue.help || live.tapped.has(eid) || live.tapped.size > 60) return;
  live.tapped.add(eid);
  const far = !e || dist(e, p) > REACH + (e.radius ?? 0) || refusal === 'Too far away.';
  say(S, p, 'tap', far ? TAP_HINT.far : e.pub?.obj === 'prop' ? (e.pub.stage === 'whole' ? TAP_HINT.whole : TAP_HINT.lacks) : TAP_HINT.other);
}

export const messages = {
  rescue(S, p, m) {
    const r = p.rescue, live = p.rescueLive; if (!r || S.t - live.msgAt < 200) return;
    live.msgAt = S.t;
    if (m.op === 'help') {
      if (typeof m.on !== 'boolean' || m.on === r.help) return;
      if (p.combatUntil > S.t) return void S.sysTo(p, 'That cannot change in the middle of a fight.');
      r.help = m.on;
      // Turning help away lifts what was taken. An offer is made once, so neither comes back.
      if (!m.on) for (const e of r.on.values()) if (e.offer) e.offer = LEFT;
      return touch(p);
    }
    const e = typeof m.key === 'string' ? r.on.get(m.key) : null;
    if (!e || e.offer !== OPEN || !r.help) return; // nothing was offered: a hand-made message earns nothing
    if (m.op === 'accept') e.offer = TOOK; else if (m.op === 'decline') e.offer = LEFT; else return;
    touch(p);
    if (e.offer === TOOK) S.evTo(p, { type: 'rescue', op: 'aid', key: m.key, kind: helpOf(m.key), name: e.name });
  },
};
