// Prowess: what good play earns in a fight. Two things live here, both fed by the same blows:
//
//   Poise   every elite and every scripted creature (bosses, wardens, Heralds) carries a stagger meter, 0 to 100. Heavy
//           fourth strikes, perfect dodges, counterstrikes, reactions and techniques fill it; a full meter breaks the
//           creature's stance. While a creature is broken, by the meter or by its own signature mechanic answered
//           right, one hero at blade's reach may execute a finisher: one per break, a capped share of its health.
//   Style   every hero carries a rank, D to S. Variety, timing and staying untouched raise it; a blow taken, one
//           button repeated, or idling lowers it. The rank held for at least half of a boss fight is the grade.
//
// Contract
//   message  {t:'finisher', target}
//   event    {type:'poise', id, v}                               the meter moved (at most five a second for each creature)
//            {type:'poise', id, v, op:'broken', sec, why}        stance broken: a finisher is open for `sec`
//            {type:'poise', id, v, op:'closed'}                  the window ran out, or a finisher took it
//            {type:'finisher', op:'start', src, dst, wind, x, z} the blow lands `wind` seconds later as a hit, ability 'finisher'
//            {type:'finisher', op:'fail', reason}                private: dead|mounted|stunned|casting|target|closed|range
//            {type:'style', v, rank, why?}                       private: the rank meter
//   hit      heavy:true on every fourth basic strike in a row
//
// A meter never cuts a signature mechanic short: while one is running the meter fills and waits, and answering the
// mechanic breaks the boss at once, for longer. Everything runs on the simulation clock; nothing here rolls a die.
import { CLASSES, wildXp } from '../oaths.js';
import { dealDamage, heal, hostile, isStunned, outOfReach, schedule } from './combat.js';
import { stagger } from './bosses.js';
import { grantCharge } from './ultimates.js';
import { protect } from './motion.js';
import { q2 } from './util.js';

export const id = 'prowess';

export const POISE = Object.freeze({
  max: 100,
  basicPerSecond: 0.7,  // of the weapon's own cooldown, so a dagger and a great axe fill at one pace
  heavyPerSecond: 2.4,  // extra on every fourth basic strike in a row
  technique: 2.4,       // a technique that connects, once a cast
  reaction: 6, reactionMs: 1000,
  perfect: 20,          // a perfect dodge of its blow
  sidestep: 7,          // a blow stepped out of, or a tiring move that caught nobody
  counter: 14,          // the answering strike
  elite: 1.7,           // elites carry less poise than bosses
  party: 0.6,           // each extra hero asks for this much more
  tire: 0.25, tireMin: 0.45, // each break by the meter makes the next one harder, down to this share
  bossSec: 4, eliteSec: 3.5,
  lockMs: 6000,         // no poise is taken for this long after a break ends
  keep: 0.5,            // a signature break leaves half of what the meter held
  idleMs: 7000, drain: 5, // per second once nobody presses it
});

export const FINISHER = Object.freeze({
  wind: 0.5, reach: 3.6, protectMs: 900, tryMs: 200,
  bossShare: 0.045, eliteShare: 0.2, // of the creature's full health
  capSeconds: 14,                    // and never more than this many seconds of the hero's own basic attack
  heal: 0.08, charge: 8,
});

export const RANKS = Object.freeze(['D', 'C', 'B', 'A', 'S']);
export const STYLE = Object.freeze({
  at: Object.freeze([0, 18, 38, 60, 82]),   // where each rank begins, of 100
  ebb: Object.freeze([1, 1.6, 2.4, 3.2, 4]), // lost each second while holding it
  idleMs: 2500, idle: 7,
  fresh: 9, known: 5, same: 0.5, memory: 3,  // a technique not among the last three; among them; the last one again
  basicPerSecond: 1.2, heavy: 4,
  perfect: 15, sidestep: 6, counter: 9, reaction: 4, broke: 10, finisher: 16,
  hurt: 18, hurtShare: 0.4,                  // a blow taken costs the larger of the two
  clean: 0.5, cleanSeconds: 30,              // gains grow by up to half over thirty seconds untouched
});
/** Paid once for each boss felled, by grade. Gold is per creature level; XP is a share of what the kill itself paid. */
export const GRADE_REWARD = Object.freeze({ D: { gold: 0, xp: 0 }, C: { gold: 1, xp: 0.05 }, B: { gold: 2, xp: 0.1 }, A: { gold: 4, xp: 0.18 }, S: { gold: 7, xp: 0.3 } });
/** The answering strike after a perfect dodge or a sidestep hands back this much of every technique's wait. */
export const COUNTER_REFUND_MS = 1000;

export const rankIndex = (v) => { let i = 0; while (i + 1 < STYLE.at.length && v >= STYLE.at[i + 1]) i++; return i; };

// ---------------------------------------------------------------------------------------------- hooks
export function init(S) { S.poised = new Set(); }
export function join(S, p) {
  p.prowess = { v: 0, recent: [], at: -1e9, hurtAt: -1e9, rxAt: -1e9, chain: 0, chainAt: -1e9, last: null, lastAt: -1e9, sent: 0, sentAt: 0, rank: 0, why: null, tryAt: -1e9, fights: new Map() };
}

const heldPoise = (m) => m?.k === 'm' && m.alive && !m.own && !m.inert && !m.image && (!!m.script || m.role === 'elite') && m.state !== 'return';
const isBossLike = (m) => !!m.script;
const poiseOf = (m) => (m.poise ??= { v: 0, n: 0, at: 0, lockUntil: 0, until: 0, open: false, by: null, sent: 0, sentAt: 0 });

/** Forget a creature's meter: it left the fight, or fell. */
export function clearPoise(S, m) {
  const o = m.poise; if (!o) return;
  m.poise = null; S.poised.delete(m);
  if (o.sent || o.open) S.ev({ type: 'poise', id: m.id, v: 0, op: 'closed' }, m.x, m.z);
}

/** Add to a creature's meter. Returns what was really taken. */
export function pressPoise(S, m, amount) {
  if (!heldPoise(m) || !(amount > 0)) return 0;
  const o = poiseOf(m);
  if (o.open || S.t < o.lockUntil) return 0;
  const n = m.bs?.n ?? 1;
  const g = amount * (isBossLike(m) ? 1 / (1 + POISE.party * (n - 1)) : POISE.elite) * Math.max(POISE.tireMin, 1 - POISE.tire * o.n);
  const before = o.v;
  o.v = Math.min(POISE.max, o.v + g); o.at = S.t;
  S.poised.add(m);
  return o.v - before;
}

/** True while breaking this creature would cut a mechanic short: its signature, a flight, an objective, a queued beat. */
export function mechanicRunning(m) {
  const bs = m.bs;
  if (!m.script) return false;
  if (!bs || bs.forced.length || bs.aloft || bs.obj || bs.guard < 1) return true;
  const mv = m.casting && !m.casting.done ? m.casting.mv : null;
  return !!mv && (mv.id === 'intro' || mv.id === m.script.signature || !!mv.clean || !!mv.break || !!mv.op || !!mv.summon);
}

function open(S, m, sec, why) {
  const o = poiseOf(m);
  o.open = true; o.by = null; o.until = S.t + sec * 1000; o.lockUntil = o.until + POISE.lockMs;
  o.v = why === 'poise' ? 0 : o.v * POISE.keep;
  if (why === 'poise') o.n++;
  o.sent = Math.floor(o.v); o.sentAt = S.t;
  S.poised.add(m);
  S.ev({ type: 'poise', id: m.id, v: o.sent, op: 'broken', sec: q2(sec), why }, m.x, m.z);
  for (const pid of m.credit.keys()) { const p = S.players.get(pid); if (p?.prowess && p.alive && !p.bot) addStyle(S, p, STYLE.broke, 'broke'); }
}

function tickPoise(S, dt) {
  for (const m of S.poised) {
    const o = m.poise;
    if (!o || !heldPoise(m) || !S.ents.has(m.id)) { if (o) clearPoise(S, m); else S.poised.delete(m); continue; }
    if (o.open) {
      if (S.t >= o.until) { o.open = false; S.ev({ type: 'poise', id: m.id, v: Math.floor(o.v), op: 'closed' }, m.x, m.z); }
      continue;
    }
    if (o.v >= POISE.max && !mechanicRunning(m)) {
      const sec = isBossLike(m) ? POISE.bossSec : POISE.eliteSec;
      stagger(S, m, sec, 'poise');
      open(S, m, sec, 'poise');
      continue;
    }
    if (o.v < POISE.max && S.t - o.at > POISE.idleMs) o.v = Math.max(0, o.v - POISE.drain * dt);
    const v = Math.floor(o.v);
    if (v !== o.sent && S.t - o.sentAt >= 200) { o.sent = v; o.sentAt = S.t; S.ev({ type: 'poise', id: m.id, v }, m.x, m.z); }
    if (o.v <= 0 && S.t >= o.lockUntil && o.sent === 0) S.poised.delete(m);
  }
}

// ---------------------------------------------------------------------------------------------- the finisher
export const messages = { finisher: onFinisher };

/** What one finisher deals: a share of full health, held to what the hero could do in fourteen seconds of plain blows. */
export function finisherDamage(p, m) {
  const c = CLASSES[p.cls] ?? CLASSES.ninja;
  const own = c.basicDamage / c.basicCooldown * (p.stats?.power ?? 1) * FINISHER.capSeconds;
  return Math.max(1, Math.round(Math.min(m.mhp * (isBossLike(m) ? FINISHER.bossShare : FINISHER.eliteShare), own)));
}

/** Why `p` may not finish `m` right now, or null. */
export function finisherRefusal(S, p, m) {
  if (!p.alive) return 'dead';
  if (p.mount) return 'mounted';
  if (isStunned(p)) return 'stunned';
  if (p.casting) return 'casting';
  if (!m || m.k !== 'm' || !m.alive || !hostile(p, m)) return 'target';
  if (!m.poise?.open || S.t >= m.poise.until) return 'closed';
  if ((m.x - p.x) ** 2 + (m.z - p.z) ** 2 > (FINISHER.reach + (m.radius ?? 0.5)) ** 2 || outOfReach(p, m)) return 'range';
  return null;
}

function onFinisher(S, p, msg) {
  const o = p.prowess; if (!o || S.t - o.tryAt < FINISHER.tryMs) return;
  o.tryAt = S.t;
  const m = S.ents.get(String(msg.target ?? '')) ?? null;
  const reason = finisherRefusal(S, p, m);
  if (reason) return void S.evTo(p, { type: 'finisher', op: 'fail', reason });
  // Claimed on the press: the window shuts for everyone, so neither a second press nor a second hero lands another.
  m.poise.open = false; m.poise.by = p.id; m.poise.lockUntil = Math.max(m.poise.lockUntil, m.poise.until + POISE.lockMs);
  p.ry = Math.atan2(m.x - p.x, m.z - p.z); p.anim = 'attack';
  p.combatUntil = Math.max(p.combatUntil, S.t + 4000);
  protect(S, p, FINISHER.protectMs);
  S.ev({ type: 'poise', id: m.id, v: Math.floor(m.poise.v), op: 'closed' }, m.x, m.z);
  S.ev({ type: 'finisher', op: 'start', src: p.id, dst: m.id, wind: FINISHER.wind, x: q2(m.x), z: q2(m.z) }, p.x, p.z);
  schedule(S, FINISHER.wind, { kind: 'call', fn: land, src: p.id, team: p.team, dst: m.id });
}

function land(S, p, it) {
  const m = S.ents.get(it.dst);
  if (!p?.alive || !m?.alive || !hostile(p, m)) return;
  m.counterOpening = null; // the finisher is the answer: nothing multiplies it
  dealDamage(S, p, m, finisherDamage(p, m), null, 'finisher', { fixed: true, noStatus: true, noCrit: true, followup: true });
  heal(S, p, p, p.mhp * FINISHER.heal);
  grantCharge(S, p, FINISHER.charge, 'finisher');
  addStyle(S, p, STYLE.finisher, 'finisher');
}

// ---------------------------------------------------------------------------------------------- style
export function addStyle(S, p, amount, why) {
  const o = p?.prowess; if (!o || p.bot || !p.alive) return;
  if (amount > 0) amount *= 1 + STYLE.clean * Math.min(1, Math.max(0, S.t - o.hurtAt) / (STYLE.cleanSeconds * 1000));
  o.v = Math.max(0, Math.min(100, o.v + amount));
  if (amount > 0) o.at = S.t;
  if (Math.abs(amount) >= 4) o.why = why;
}

function strike(S, p, m, h) {
  const o = p.prowess, basic = typeof h.ability === 'string' && h.ability.startsWith('basic/');
  if (h.counter) {
    pressPoise(S, m, POISE.counter); addStyle(S, p, STYLE.counter, 'counter');
    for (let i = 1; i < p.cds.length; i++) if (p.cds[i] > S.t) p.cds[i] = Math.max(S.t, p.cds[i] - COUNTER_REFUND_MS);
    p.youDirty = true;
  }
  if (h.rx && S.t - o.rxAt >= POISE.reactionMs) { o.rxAt = S.t; pressPoise(S, m, POISE.reaction); addStyle(S, p, STYLE.reaction, 'reaction'); }
  if (basic) {
    const cd = Math.min(2, p.basic?.cooldown ?? CLASSES[p.cls]?.basicCooldown ?? 1);
    if (S.t - o.chainAt < cd * 300) return; // the same swing through a second body
    o.chain = S.t - o.chainAt <= cd * 1000 + 1200 ? o.chain % 4 + 1 : 1; o.chainAt = S.t;
    const heavy = o.chain === 4;
    if (heavy) h.heavy = true;
    pressPoise(S, m, cd * (POISE.basicPerSecond + (heavy ? POISE.heavyPerSecond : 0)));
    addStyle(S, p, cd * STYLE.basicPerSecond + (heavy ? STYLE.heavy : 0), 'heavy');
    return;
  }
  const same = o.last === h.ability;
  if (same && S.t - o.lastAt < 1500) return; // one cast counts once, however often or widely it lands
  pressPoise(S, m, POISE.technique);
  addStyle(S, p, same ? STYLE.same : o.recent.includes(h.ability) ? STYLE.known : STYLE.fresh, 'variety');
  o.last = h.ability; o.lastAt = S.t;
  if (!same) { o.recent = o.recent.filter((a) => a !== h.ability); o.recent.push(h.ability); if (o.recent.length > STYLE.memory) o.recent.shift(); }
}

/** Read this tick's blows once, for both meters (the ultimates' charge reads the same queue). */
function readBlows(S) {
  for (let i = 0, n = S.evq.length; i < n; i++) {
    const h = S.evq[i].e;
    if (h.type === 'hit') {
      if (h.dot || !(h.amount > 0 || h.absorbed > 0) || h.src == null) continue;
      const src = S.ents.get(h.src), dst = S.ents.get(h.dst);
      if (!src || !dst) continue;
      if (dst.k === 'p') {
        const o = dst.prowess;
        if (o && src.k === 'm' && h.amount > 0) { o.hurtAt = S.t; o.chain = 0; o.recent.length = 0; addStyle(S, dst, -Math.max(STYLE.hurt, o.v * STYLE.hurtShare), 'hurt'); }
      } else if (dst.k === 'm' && !dst.own && !dst.image && h.ability !== 'finisher') {
        const p = src.k === 'p' ? src : src.deploy ? S.ents.get(src.own) : null;
        if (p?.prowess && !p.bot) strike(S, p, dst, h);
      }
    } else if (h.type === 'dodged') {
      if (!h.perfect) continue;
      const p = S.players.get(h.dst), m = S.ents.get(h.src);
      if (!p?.prowess || p.bot || m?.k !== 'm') continue;
      p.prowess.slip = S.t;
      pressPoise(S, m, POISE.perfect); addStyle(S, p, STYLE.perfect, 'perfect');
    } else if (h.type === 'opening') {
      const p = S.players.get(h.dst), m = S.ents.get(h.src);
      if (!p?.prowess || p.bot || p.prowess.slip === S.t) continue; // a perfect dodge announces its own opening
      pressPoise(S, m, POISE.sidestep); addStyle(S, p, STYLE.sidestep, 'sidestep');
    } else if (h.type === 'boss' && h.op === 'break' && h.why !== 'poise') {
      const m = S.ents.get(h.id);
      if (heldPoise(m)) open(S, m, h.sec, h.why);
    }
  }
}

export function tick(S, dt) {
  readBlows(S);
  if (S.poised.size) tickPoise(S, dt);
  for (const p of S.players.values()) {
    const o = p.prowess; if (!o || p.bot) continue;
    const live = p.recordsLive?.fights;
    if (!p.alive) { if (o.fights.size) o.fights.clear(); o.v = 0; }
    if (o.v > 0) {
      const lost = p.combatUntil <= S.t ? 14 : S.t - o.at > STYLE.idleMs ? STYLE.idle : STYLE.ebb[rankIndex(o.v)];
      o.v = Math.max(0, o.v - lost * dt);
    }
    const rank = rankIndex(o.v), v = Math.round(o.v);
    if (v !== o.sent && (rank !== o.rank || S.t - o.sentAt >= 300)) {
      o.sent = v; o.sentAt = S.t; o.rank = rank;
      S.evTo(p, { type: 'style', v, rank: RANKS[rank], ...(o.why && { why: o.why }) });
      o.why = null;
    }
    // The share of each running boss fight spent at each rank, twice a second.
    if (live?.size && (S.tickN + p.idn) % 10 === 0) for (const [mid, start] of live) {
      const m = S.ents.get(mid);
      if (!m?.alive || m.state === 'return') continue;
      let f = o.fights.get(mid);
      if (!f || f.start !== start) o.fights.set(mid, f = { start, at: [0, 0, 0, 0, 0] });
      f.at[rank]++;
    }
  }
}

/** The grade of a boss fight just won: the highest rank held for at least half of it, one better when untouched. */
export function gradeOf(at, noHit) {
  const total = at.reduce((a, b) => a + b, 0);
  let i = 0;
  if (total > 0) for (let k = 4, sum = 0; k > 0; k--) { sum += at[k]; if (sum * 2 >= total) { i = k; break; } }
  return RANKS[Math.min(4, i + (noHit ? 1 : 0))];
}
/** Called by records.js as a boss falls: the grade, and what it paid. */
export function gradeBoss(S, p, mob, noHit) {
  const o = p.prowess, f = o?.fights.get(mob.id);
  if (!f) return null;
  o.fights.delete(mob.id);
  const rank = gradeOf(f.at, noHit), r = GRADE_REWARD[rank];
  const paid = mob.lvl >= p.lvl - 7; // a hero far above the lair is not paid for showing off there
  const gold = paid ? r.gold * mob.lvl : 0;
  const xp = paid && r.xp ? Math.round((18 + 9 * mob.lvl) * 30 * r.xp * wildXp(p.lvl) * (mob.temp ? 0.5 : 1) / Math.max(1, mob.credit?.size ?? 1)) : 0;
  if (gold) p.gold += gold;
  if (xp) S.giveXp(p, xp);
  if (gold || xp) { p.youDirty = true; p.saveDirty = true; }
  return { rank, gold, xp };
}
