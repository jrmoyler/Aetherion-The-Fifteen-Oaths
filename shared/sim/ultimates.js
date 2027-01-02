// Oath Ultimates in the authoritative simulation: the charge meter, the unlock, and the rule set of each
// of the thirty techniques in shared/ultimates.js. Registered as a system (shared/sim/systems.js).
//
// Contract
//   message   {t:'ult', aim?, dir?, target?}        fire, or the second press of one that takes input
//             {t:'ult', op:'steer', aim}            feed the aim of one that is steered (no press)
//   you.ult   {id, unlocked, charge, max, active, level}
//   event     {type:'ult', op:'start', src, id, x, z, dx, dz, windup, duration}   wind-up begins
//             {type:'ult', op:'stage', src, id, stage, ...}                       a beat of its timeline
//             {type:'ult', op:'end', src, id, cancelled?}
//             {type:'ult', op:'fail', reason}                                     to the caster only
//   damage is ordinary 'hit' events whose `ability` is the ultimate's id.
//
// Rules that hold for all thirty
//   - Charge comes from fighting: hits dealt and taken, kills, counters, reactions, perfect dodges.
//     Damage over time and ultimates themselves give none.
//   - Bosses are never moved, held, frozen or removed. Stuns and roots on a boss become a short slow
//     (applyStatus does that); pulls, shoves and cages skip them; "remove outright" becomes bonus damage.
//   - What a boss is spared it pays for: every blow of an ultimate lands on one with that ultimate's BOSS_WEIGHT, so all
//     thirty are worth about three and a half of the hero's own signature against a lone boss, crowd or no crowd.
//   - An ultimate is never thrown at nobody. With no enemy it could reach it is refused and the charge kept ('reach'); a
//     short fan turns to face whoever is in reach; and one that still strikes nothing gives half its charge back.
//   - Every timeline is driven by the simulation clock and S.rng, so the same inputs replay the same way.
//   - Tallies (the Court's sentence, the debt, the understudies, the Covenant's share) ignore ultimate
//     damage, so two ultimates cannot feed each other without bound.
import { BOSS_WEIGHT, BOSS_WORTH, MENDS, ultimateReach, ULTIMATE_BY_ID, ULT_CHARGE_MAX, ULT_UNIT, ULT_UNLOCK_LEVEL, ULT_UNLOCK_STEP, ultimateFor } from '../ultimates.js';
import { STATUSES } from './data.js';
import { alongside } from './wars.js';
import { applyStatus, dealDamage, hasStatus, heal, hostile, isStunned, removeStatus, statusKind } from './combat.js';
import { speak } from './identity.js';
import { rider } from './path.js';
import { clamp, q2, segDist2 } from './util.js';
import { WORLD_HALF } from '../terrain.js';
import { blast, fan, sweep } from './property.js';

export const id = 'ult';

/** Charge per event. A full meter is about a minute of ordinary fighting; a boss kill alone is a third. */
export const CHARGE = Object.freeze({
  hit: 0.9, hitsPerSecond: 4.5, taken: 2, takenPerSecond: 6, counter: 6, reaction: 1.5, dodge: 10,
  kill: 4, elite: 10, boss: 30, refund: 50,
});

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const HARM = new Set(['dot', 'slow', 'root', 'stun', 'weaken', 'expose', 'sunder']);
const isBoss = (e) => e.role === 'boss';
const movable = (e) => e.k === 'm' && !isBoss(e) && !e.own;
const d2 = (a, x, z) => (a.x - x) ** 2 + (a.z - z) ** 2;
const power = (p) => p.stats?.power ?? p.pow ?? 1;

export const unlocked = (p) => !!p.ult && (p.ult.forced || (p.lvl ?? 1) >= ULT_UNLOCK_LEVEL || (p.riftClears ?? 0) >= 1 || (p.chainStep ?? 1) >= ULT_UNLOCK_STEP || (p.campaignStep ?? 1) >= ULT_UNLOCK_STEP);
const activeOf = (S, p) => S.ults.find((a) => a.p === p) ?? null;

// ---------------------------------------------------------------------------------------------- system hooks
export function init(S) { S.ults = []; }

export function join(S, p, saved) {
  const c = saved?.ult?.charge;
  p.ult = { charge: isNum(c) ? clamp(c, 0, ULT_CHARGE_MAX) : 0, forced: false, sec: -1, dealt: 0, taken: 0 };
}
export function leave(S, p) { const a = activeOf(S, p); if (a) finish(S, a, true); }
export const save = (p) => ({ charge: Math.round(p.ult?.charge ?? 0) });
export const sig = (p) => `${unlocked(p) ? 1 : 0}|${Math.floor((p.ult?.charge ?? 0) / 2)}|${p.ult?.active ? 1 : 0}`;
export function view(p) {
  const def = ultimateFor(p.oath, p.cls);
  return { id: def?.id ?? null, unlocked: unlocked(p), charge: Math.floor(p.ult?.charge ?? 0), max: ULT_CHARGE_MAX, active: !!p.ult?.active, level: ULT_UNLOCK_LEVEL };
}

/** Add charge. Other systems may call this (the motion stream's perfect dodge already arrives as an event). */
export function grantCharge(S, p, amount, reason = '') {
  const u = p?.ult;
  if (!u || !(amount > 0) || u.active) return 0;
  const before = u.charge;
  u.charge = Math.min(ULT_CHARGE_MAX, u.charge + amount);
  if (Math.floor(before / 2) !== Math.floor(u.charge / 2)) p.youDirty = true;
  if (before < ULT_CHARGE_MAX && u.charge >= ULT_CHARGE_MAX) {
    p.saveDirty = true;
    if (unlocked(p)) S.evTo(p, { type: 'ult', op: 'ready', src: p.id, id: view(p).id, reason });
  }
  return u.charge - before;
}

export function kill(S, p, mob) {
  grantCharge(S, p, isBoss(mob) ? CHARGE.boss : mob.role === 'elite' ? CHARGE.elite : CHARGE.kill, 'kill');
  const a = activeOf(S, p);
  if (a?.mech.kill) a.mech.kill(S, a, mob);
}

/** A hotbar technique was released: the two stances answer it. */
export function cast(S, p, ab, slot) {
  const a = activeOf(S, p);
  if (a && a.live && a.mech.cast) a.mech.cast(S, a, ab, slot);
}

/** Offline test worlds: "/ult" fills the meter and opens the ultimate for this session. */
export function command(S, p, cmd) {
  if (cmd !== 'ult' || !p.ult) return false;
  p.ult.forced = true; p.ult.charge = ULT_CHARGE_MAX; p.youDirty = true;
  S.sysTo(p, `${ultimateFor(p.oath, p.cls)?.name ?? 'Ultimate'} is charged.`);
  return true;
}

export const messages = { ult: onMessage };

// ---------------------------------------------------------------------------------------------- helpers
const foes = (S, p, x, z, r) => S.grid.query(x, z, r + 3, [], (e) => e.alive && e.k !== 'n' && e.k !== 'o' && hostile(p, e) && d2(e, x, z) <= (r + (e.radius ?? 0.5)) ** 2);
const allies = (S, p, x, z, r) => S.pgrid.query(x, z, r, [], (e) => e.alive && (e === p || (!hostile(p, e) && alongside(p, e))));
const onSeg = (S, p, x0, z0, x1, z1, w) => S.grid.query((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + w + 3, [],
  (e) => e.alive && e.k !== 'n' && e.k !== 'o' && hostile(p, e) && segDist2(e.x, e.z, x0, z0, x1, z1) <= (w + (e.radius ?? 0.5)) ** 2);
const byDist = (x, z) => (a, b) => d2(a, x, z) - d2(b, x, z) || (a.idn ?? 0) - (b.idn ?? 0);

const TICK = Object.freeze({ noCrit: true, statusMul: 0.3 });
/** One blow of the ultimate, in multiples of ULT_UNIT. */
function strike(S, a, e, mult, opts) {
  if (!e?.alive) return 0;
  a.landed = true;
  return settle(a, e, dealDamage(S, a.p, e, ULT_UNIT * worth(a, e, mult), a.def.element, a.def.id, opts));
}
/** What a blow is worth on this enemy, in ULT_UNITs. On a boss it is weighted until the ultimate has paid its full worth;
 *  what a busy fight adds beyond that lands at its natural strength, so a long tally cannot fell a boss alone. */
function worth(a, e, units) {
  if (!isBoss(e)) return units;
  return Math.max(units, Math.min(units * (BOSS_WEIGHT[a.def.id] ?? 1), BOSS_WORTH - (a.paid?.get(e.id) ?? 0) / capOf(a, 1)));
}
function settle(a, e, dealt) {
  if (dealt > 0 && isBoss(e)) (a.paid ??= new Map()).set(e.id, (a.paid.get(e.id) ?? 0) + dealt);
  return dealt;
}
/** A blow of a known size (a tally paid back): the caster's power and the target's armour are not applied twice. */
function repay(S, a, e, amount) {
  if (!e?.alive || amount < 1) return 0;
  const armor = e.stats?.armor ?? e.armor ?? 0;
  a.landed = true;
  const due = worth(a, e, amount / capOf(a, 1)) * capOf(a, 1);
  return settle(a, e, dealDamage(S, a.p, e, due * (100 + armor) / 100, a.def.element, a.def.id, { raw: true, noCrit: true, noStatus: true, followup: true }));
}
const capOf = (a, mult) => ULT_UNIT * mult * power(a.p);

function ward(S, e, amount, seconds, src) {
  applyStatus(S, e, 'shield', seconds, 0, src);
  const s = hasStatus(e, 'shield');
  if (s) s.pool = Math.max(s.pool || 0, Math.round(amount));
}
function cleanse(e) {
  let n = 0;
  for (let i = e.st.length - 1; i >= 0; i--) if (HARM.has(STATUSES[e.st[i].id]?.kind)) { e.st.splice(i, 1); n++; }
  if (n) e.fxVer++;
  return n;
}
/** Move an ordinary enemy. Bosses, pets and players are never moved by an ultimate. */
function shove(S, e, dx, dz) { if (movable(e) && e.alive) S.pushEnt(e, dx, dz); }
function toward(S, e, x, z, step, stop = 0.8) {
  const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz);
  if (l <= stop) return;
  const m = Math.min(step, l - stop);
  shove(S, e, (dx / l) * m, (dz / l) * m);
}
function relocate(S, p, x, z) {
  // Walls are known only to the client: it may stop short of one, once, anywhere along the way (see onMove).
  p.short = { x: p.x, z: p.z, until: S.t + 1200 };
  if (p.hall) return S.place(p, x, z, 'ability'); // kept inside the hall by place
  S.place(p, clamp(x, -WORLD_HALF + 2, WORLD_HALF - 2), clamp(z, -WORLD_HALF + 2, WORLD_HALF - 2), 'ability');
}
const after = (S, a, seconds, fn) => { a.q.push({ at: S.t + seconds * 1000, n: a.seq++, fn }); };
/**
 * What the ultimate does to the street it is thrown in: the blows of its timeline, by stage, each with the footprint the stage
 * announces. Marks, holds and wards leave things standing. [force, radius or half width when the stage names none]
 */
const TOLL = {
  erupt: [5], collapse: [5], breaker: [5], tide: [3], slam: [4], crescendo: [5], rest: [4], nova: [5], fold: [4], impact: [5], sentence: [4], stroke: [3],
  bar: [1.2], swell: [1.2], bloom: [2.5], drift: [.8], dash: [2, 1.2], rip: [3, 2], heave: [5, 2], shot: [5, 1.2], hop: [2.5, 1.6], step: [2, 1.6], bolt: [1],
  verdict: [3, 1.6], due: [3, 1.6], answer: [2, 1.4], removed: [2, 1.6], sworn: [2], recall: [3], crescent: [1], vial: [1.5], seed: [1.5], sweep: [4], borrow: [2],
};
function wreck(S, a, name, d) {
  const n = a.n, [force, w] = TOLL[name] ?? [0], el = a.def.element, tag = a.def.id, r = d.r ?? w ?? a.def.radius;
  if (name === 'quench') for (const s of d.seams) sweep(S, a.p, ...s, n.seamRadius, 3, el, tag);
  if (!force) return;
  if (d.to) sweep(S, a.p, d.from.x, d.from.z, d.to.x, d.to.z, n.width ?? w, force, el, tag);
  else if (name === 'sweep') after(S, a, n.sweep / 2, () => fan(S, a.p, a, { x: Math.sin(a.base), z: Math.cos(a.base) }, n.length, Math.cos(n.arc / 2), force, el, tag));
  else if (name === 'crescent' || name === 'vial' || name === 'seed') fan(S, a.p, a.p, name === 'crescent' ? { x: d.dx, z: d.dz } : a.dir, n.reach, n.arc, force, el, tag);
  else if (name === 'borrow') blast(S, a.p, d.x, d.z, n.reach, force, el, tag);
  else if (name === 'sworn') blast(S, a.p, d.x, d.z, 6, force, el, tag);
  else if (name === 'recall') blast(S, a.p, d.from.x, d.from.z, n.echoRadius, force, el, tag);
  else blast(S, a.p, d.x, d.z, r, force, el, tag);
}
function stage(S, a, name, data) { wreck(S, a, name, data); S.ev({ type: 'ult', op: 'stage', src: a.p.id, id: a.def.id, stage: name, ...data }, a.p.x, a.p.z); }
const pt = (x, z) => ({ x: q2(x), z: q2(z) });
function dirTo(p, aim, fallback) {
  if (aim) { const dx = aim.x - p.x, dz = aim.z - p.z, l = Math.hypot(dx, dz); if (l > 1.5) return { x: dx / l, z: dz / l }; }
  return fallback;
}
function inArc(p, d, e, reach, cos) {
  const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz);
  return l <= reach + (e.radius ?? 0.5) && (l < 0.8 || (dx * d.x + dz * d.z) / l >= cos);
}
function leash(p, aim, range) {
  const dx = aim.x - p.x, dz = aim.z - p.z, l = Math.hypot(dx, dz);
  return l > range ? { x: p.x + (dx / l) * range, z: p.z + (dz / l) * range } : { x: aim.x, z: aim.z };
}

// ---------------------------------------------------------------------------------------------- firing
function fail(S, p, reason) { S.evTo(p, { type: 'ult', op: 'fail', src: p.id, reason }); }

function validLock(S, p, e, range) {
  return e?.alive && S.ents.get(e.id) === e && hostile(p, e) && Math.hypot(e.x - p.x, e.z - p.z) <= range;
}

function onMessage(S, p, msg) {
  const u = p.ult;
  if (!u) return;
  let aim = msg.aim && isNum(msg.aim.x) && isNum(msg.aim.z) ? { x: msg.aim.x, z: msg.aim.z } : null;
  const a = activeOf(S, p);
  if (a) {
    if (aim) a.aim = aim;
    // Coalesce steering to simulation ticks. The charging sight and the
    // server use the same bearing, even when the caster walks sideways.
    if (msg.op !== 'steer' && a.live && a.mech.input) a.mech.input(S, a);
    return;
  }
  if (msg.op === 'steer') return;
  const def = ultimateFor(p.oath, p.cls);
  if (!def || !MECH[def.mech]) return fail(S, p, 'none');
  if (!p.alive) return fail(S, p, 'dead');
  if (!unlocked(p)) return fail(S, p, 'locked');
  if (u.charge < ULT_CHARGE_MAX) return fail(S, p, 'charge');
  if (isStunned(p)) return fail(S, p, 'stunned');
  if (p.casting) return fail(S, p, 'casting');
  if (p.mount) return fail(S, p, 'mounted');

  let dir = null;
  if (msg.dir && isNum(msg.dir.x) && isNum(msg.dir.z)) { const l = Math.hypot(msg.dir.x, msg.dir.z); if (l > 1e-3) dir = { x: msg.dir.x / l, z: msg.dir.z / l }; }
  let target = null;
  if (msg.target != null) { const t = S.ents.get(String(msg.target)); if (t?.alive && hostile(p, t)) target = t; }
  if (!target && p.tgt) { const t = S.ents.get(p.tgt); if (t?.alive && hostile(p, t)) target = t; }
  if (def.shape === 'target') {
    if (target && Math.hypot(target.x - p.x, target.z - p.z) > def.range + 4) target = null;
    if (!target) target = foes(S, p, aim?.x ?? p.x, aim?.z ?? p.z, aim ? 6 : def.range).sort(byDist(aim?.x ?? p.x, aim?.z ?? p.z))[0] ?? null;
    if (!target || Math.hypot(target.x - p.x, target.z - p.z) > def.range + 4) return fail(S, p, 'target');
  }
  const at = def.shape === 'zone' ? leash(p, aim ?? target ?? { x: p.x + Math.sin(p.ry) * def.range * 0.6, z: p.z + Math.cos(p.ry) * def.range * 0.6 }, def.range)
    : def.shape === 'target' ? { x: target.x, z: target.z } : { x: p.x, z: p.z };
  dir = dir ?? dirTo(p, aim ?? target, null) ?? { x: Math.sin(p.ry), z: Math.cos(p.ry) };
  // Never at nobody: somebody has to be where it goes, or it stays in hand with its charge.
  if (def.shape !== 'target') {
    const reach = ultimateReach(def), close = foes(S, p, p.x, p.z, reach).sort(byDist(p.x, p.z));
    if (!close.length) {
      const wounded = MENDS.has(def.mech) && allies(S, p, p.x, p.z, def.radius).some((f) => f.hp < f.mhp * 0.7);
      if (!wounded) return S.evTo(p, { type: 'ult', op: 'fail', src: p.id, id: def.id, reason: 'reach', reach: Math.round(reach) });
    } else if (def.shape === 'zone') {
      const ring = def.radius; // match the hit query, which already includes creature radius
      if (!foes(S, p, at.x, at.z, ring).length) { const t = leash(p, close[0], def.range); at.x = t.x; at.z = t.z; aim = null; dir = dirTo(p, close[0], dir); }
    } else if (def.shape === 'line' && def.mech !== 'rail') {
      const cos = def.n.arc && def.n.reach ? def.n.arc : 0.8;
      if (!close.some((e) => inArc(p, dir, e, reach, cos))) dir = dirTo(p, close[0], dir);
    }
  }
  p.ry = Math.atan2(dir.x, dir.z);

  u.charge = 0; u.active = true; p.youDirty = true; p.saveDirty = true;
  p.combatUntil = Math.max(p.combatUntil ?? 0, S.t + 6000);
  p.anim = 'cast';
  const rec = {
    p, def, n: def.n, mech: MECH[def.mech], q: [], seq: 0, live: false, done: false, t0: S.t, end: Infinity,
    x: at.x, z: at.z, dir, aim: aim ?? at, target, ox: p.x, oz: p.z,
  };
  S.ults.push(rec);
  S.ev({ type: 'ult', op: 'start', src: p.id, id: def.id, ...pt(at.x, at.z), dx: q2(dir.x), dz: q2(dir.z), target: target?.id ?? null, windup: def.windup, duration: def.duration }, p.x, p.z);
  after(S, rec, def.windup, () => {
    // A target can die, despawn or travel while the cast winds up. Never
    // teleport to a stale coordinate or debit a blood stake against a corpse.
    if (def.shape === 'target' && !validLock(S, p, target, def.range + 4)) {
      finish(S, rec, true);
      return;
    }
    rec.live = true; rec.t0 = S.t; rec.end = S.t + (def.duration - def.windup) * 1000;
    rec.mech.fire(S, rec);
    if (p.mastery?.perks?.spoken) speak(S, p, 8000);
    rider(S, p, rec); // the Path: what the hero's calling adds
  });
}

function finish(S, a, cancelled = false) {
  if (a.done) return;
  a.done = true;
  const missed = !cancelled && !a.landed && !MENDS.has(a.def.mech); // everyone had left: half the charge comes back
  if (a.live && !cancelled) a.mech.end?.(S, a);
  a.mech.cleanup?.(S, a);
  const u = a.p.ult;
  if (u) { u.active = false; if ((cancelled && !a.live) || missed) u.charge = CHARGE.refund; }
  a.p.youDirty = true;
  S.ev({ type: 'ult', op: 'end', src: a.p.id, id: a.def.id, ...(cancelled ? { cancelled: true } : missed ? { missed: true } : {}) }, a.p.x, a.p.z);
}

export function tick(S, dt) {
  // 1. Read this tick's blows: charge, and the ultimates that keep a tally.
  const sec = Math.floor(S.t / 1000);
  for (let i = 0; i < S.evq.length; i++) {
    const h = S.evq[i].e;
    if (h.type === 'dodged') { if (h.perfect) grantCharge(S, S.players.get(h.dst), CHARGE.dodge, 'dodge'); continue; }
    if (h.type !== 'hit' || h.dot || !(h.amount > 0)) continue;
    const own = typeof h.ability === 'string' && h.ability.startsWith('ultimate/');
    const srcE = h.src == null ? null : S.ents.get(h.src) ?? null;
    const credit = srcE?.own ? S.ents.get(srcE.own) ?? null : srcE;
    const dst = S.ents.get(h.dst) ?? null;
    if (!own) {
      const cu = credit?.ult;
      if (cu) {
        if (cu.sec !== sec) { cu.sec = sec; cu.dealt = 0; cu.taken = 0; }
        const g = Math.min(CHARGE.hit + (h.rx ? CHARGE.reaction : 0), CHARGE.hitsPerSecond - cu.dealt);
        if (g > 0) { cu.dealt += g; grantCharge(S, credit, g, 'hit'); }
        if (h.counter) grantCharge(S, credit, CHARGE.counter, 'counter');
      }
      const du = dst?.ult;
      if (du && srcE && srcE !== dst) {
        if (du.sec !== sec) { du.sec = sec; du.dealt = 0; du.taken = 0; }
        const g = Math.min(CHARGE.taken, CHARGE.takenPerSecond - du.taken);
        if (g > 0) { du.taken += g; grantCharge(S, dst, g, 'taken'); }
      }
    }
    for (const a of S.ults) if (a.live && !a.done && a.mech.hit) a.mech.hit(S, a, h, srcE, dst, credit, own);
  }
  // 2. Advance every running ultimate.
  for (let i = S.ults.length - 1; i >= 0; i--) {
    const a = S.ults[i], p = a.p;
    if (!a.done && (!p.alive || !S.players.has(p.id) || (!a.live && isStunned(p)))) finish(S, a, true);
    if (!a.done) {
      if (a.live && a.mech.step) a.mech.step(S, a, dt);
      for (let guard = 0; guard < 64 && !a.done; guard++) {
        let k = -1;
        for (let j = 0; j < a.q.length; j++) if (a.q[j].at <= S.t && (k < 0 || a.q[j].at < a.q[k].at || (a.q[j].at === a.q[k].at && a.q[j].n < a.q[k].n))) k = j;
        if (k < 0) break;
        const [item] = a.q.splice(k, 1);
        item.fn();
      }
      if (!a.done && a.live && S.t >= a.end && !a.q.length) finish(S, a);
    }
    if (a.done) S.ults.splice(S.ults.indexOf(a), 1);
  }
}

// ---------------------------------------------------------------------------------------------- the thirty rule sets
const MECH = {
  // 01 ninja — Tempering Run: three steered dashes, then the seams they left are quenched.
  dashes: {
    fire(S, a) { a.i = 0; a.seams = []; MECH.dashes.dash(S, a); },
    dash(S, a) {
      const n = a.n, p = a.p;
      const d = a.i === 0 ? a.dir : dirTo(p, a.aim, a.dir);
      a.dir = d; p.ry = Math.atan2(d.x, d.z);
      const x0 = p.x, z0 = p.z, x1 = x0 + d.x * n.length, z1 = z0 + d.z * n.length;
      for (const e of onSeg(S, p, x0, z0, x1, z1, n.width)) strike(S, a, e, n.pass, { statusMul: 0.5 });
      relocate(S, p, x1, z1);
      a.seams.push([x0, z0, p.x, p.z]);
      stage(S, a, 'dash', { i: a.i, from: pt(x0, z0), to: pt(p.x, p.z) });
      if (++a.i < n.dashes) after(S, a, n.gap, () => MECH.dashes.dash(S, a));
      else after(S, a, n.quenchDelay, () => MECH.dashes.quench(S, a));
    },
    quench(S, a) {
      const n = a.n, seen = new Map();
      for (const s of a.seams) for (const e of onSeg(S, a.p, s[0], s[1], s[2], s[3], n.seamRadius)) seen.set(e, (seen.get(e) ?? 0) + 1);
      stage(S, a, 'quench', { seams: a.seams.map((s) => s.map(q2)) });
      for (const [e, c] of seen) strike(S, a, e, n.quench * (c >= 2 ? n.crossed : 1));
    },
  },

  // 01 sorcerer — Cindervault Unsealed: a fused eruption, then a cooled causeway that shields allies.
  caldera: {
    fire(S, a) {
      const n = a.n, r = a.def.radius;
      stage(S, a, 'mark', { ...pt(a.x, a.z), r, fuse: n.fuse });
      after(S, a, n.fuse, () => {
        stage(S, a, 'erupt', { ...pt(a.x, a.z), r });
        for (const e of foes(S, a.p, a.x, a.z, r)) {
          const pinned = statusKind(e, 'slow') || statusKind(e, 'root') || statusKind(e, 'stun');
          strike(S, a, e, n.eruption * (pinned ? n.pinned : 1));
        }
        for (let i = 1; i <= n.field; i++) after(S, a, i, () => {
          for (const e of foes(S, a.p, a.x, a.z, r)) strike(S, a, e, n.burn, TICK);
          for (const f of allies(S, a.p, a.x, a.z, r)) ward(S, f, f.mhp * n.ward, 2.5, a.p);
        });
      });
    },
  },

  // 02 ninja — Winter Keeps the Count: basic attacks throw crescents; the fourth entry on a target freezes it.
  rimestance: {
    fire(S, a) { a.count = new Map(); stage(S, a, 'stance', { seconds: a.n.stand ?? a.def.duration }); },
    cast(S, a, ab, slot) {
      if (slot !== 0) return;
      const n = a.n, p = a.p, d = { x: Math.sin(p.ry), z: Math.cos(p.ry) };
      const list = foes(S, p, p.x, p.z, n.reach).filter((e) => inArc(p, d, e, n.reach, n.arc)).sort(byDist(p.x, p.z)).slice(0, 6);
      stage(S, a, 'crescent', { ...pt(p.x, p.z), dx: q2(d.x), dz: q2(d.z) });
      for (const e of list) {
        if (!strike(S, a, e, n.crescent, { statusMul: 0.6 }) || !e.alive) continue;
        const c = (a.count.get(e.id) ?? 0) + 1;
        if (c < n.entries) { a.count.set(e.id, c); stage(S, a, 'entry', { dst: e.id, count: c }); continue; }
        a.count.set(e.id, 0);
        stage(S, a, 'verdict', { dst: e.id, ...pt(e.x, e.z) });
        strike(S, a, e, n.verdict, { noStatus: true });
        if (!e.alive) continue;
        if (isBoss(e)) applyStatus(S, e, 'expose', 4, n.brittle, p); else applyStatus(S, e, 'freeze', n.freeze, 1, p);
      }
    },
  },

  // 02 sorcerer — The Sealed Stacks: a ring that holds ordinary enemies, wards allies, then falls.
  cage: {
    fire(S, a) {
      const n = a.n, r = a.def.radius;
      a.held = new Set();
      stage(S, a, 'raise', { ...pt(a.x, a.z), r, hold: n.hold });
      for (let t = n.tick; t < n.hold - 1e-6; t += n.tick) after(S, a, t, () => {
        for (const e of foes(S, a.p, a.x, a.z, r)) { strike(S, a, e, n.frostbite, TICK); if (e.alive) applyStatus(S, e, 'chill', 1, n.chill, a.p); }
        for (const f of allies(S, a.p, a.x, a.z, r)) ward(S, f, f.mhp * n.ward, 1.5, a.p);
      });
      after(S, a, n.hold, () => {
        stage(S, a, 'collapse', { ...pt(a.x, a.z), r });
        for (const e of foes(S, a.p, a.x, a.z, r)) { strike(S, a, e, n.collapse, { noStatus: true }); if (e.alive) applyStatus(S, e, 'freeze', n.freeze, 1, a.p); }
        a.held = null;
      });
    },
    step(S, a) {
      if (!a.held) return;
      const r = a.def.radius;
      S.grid.forEachNear(a.x, a.z, r + 4, (e) => {
        if (!e.alive || !movable(e) || !hostile(a.p, e)) return;
        const l = Math.hypot(e.x - a.x, e.z - a.z);
        if (l <= r - 0.6) a.held.add(e.id);
        else if (a.held.has(e.id) && l < r + 3) { const k = (r - 0.9) / l; S.pushEnt(e, a.x + (e.x - a.x) * k - e.x, a.z + (e.z - a.z) * k - e.z); }
      });
    },
  },

  // 03 ninja — Relay Break: the caster arcs between enemies, each jump stronger, and ends at the last.
  chain: {
    fire(S, a) { a.i = 0; a.seen = new Set(); a.cur = a.target; a.lone = 0; MECH.chain.hop(S, a); },
    hop(S, a) {
      const n = a.n, p = a.p, e = a.cur;
      if (!validLock(S, p, e, a.i ? n.hop + 4 : a.def.range + 4)) return;
      const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1, gap = 1.3 + (e.radius ?? 0.5);
      const from = pt(p.x, p.z);
      if (l > gap) relocate(S, p, e.x - (dx / l) * gap, e.z - (dz / l) * gap);
      p.ry = Math.atan2(dx, dz);
      const again = a.seen.has(e.id);
      a.seen.add(e.id);
      stage(S, a, 'hop', { i: a.i, from, dst: e.id, ...pt(e.x, e.z) });
      strike(S, a, e, n.strike * (1 + n.growth * a.i) * (again ? n.again ** Math.max(1, a.lone) : 1), { statusMul: 0.6 });
      if (++a.i >= n.jumps) return;
      const near = foes(S, p, e.x, e.z, n.hop).sort(byDist(e.x, e.z));
      let next = near.find((o) => !a.seen.has(o.id)) ?? near.find((o) => o !== e) ?? null; // new stations first, then back along the line
      if (!next && e.alive && ++a.lone < n.lone) next = e;
      if (!next) return;
      a.cur = next;
      after(S, a, n.beat, () => MECH.chain.hop(S, a));
    },
  },

  // 03 sorcerer — Answering Sky: a steered column of lightning, held while the caster stands still.
  beam: {
    fire(S, a) {
      const n = a.n;
      a.bx = a.x; a.bz = a.z;
      stage(S, a, 'open', { ...pt(a.bx, a.bz), hold: n.hold });
      for (let t = n.tick; t <= n.hold + 1e-6; t += n.tick) after(S, a, t, () => MECH.beam.bolt(S, a));
    },
    step(S, a, dt) {
      const n = a.n, p = a.p;
      if (Math.hypot(p.x - a.ox, p.z - a.oz) > n.leash || isStunned(p)) { stage(S, a, 'closed', {}); return finish(S, a); }
      const t = leash(p, a.aim, a.def.range), dx = t.x - a.bx, dz = t.z - a.bz, l = Math.hypot(dx, dz);
      if (l > 1e-3) { const m = Math.min(l, n.speed * dt); a.bx += (dx / l) * m; a.bz += (dz / l) * m; }
    },
    bolt(S, a) {
      const n = a.n, list = foes(S, a.p, a.bx, a.bz, a.def.radius);
      stage(S, a, 'bolt', pt(a.bx, a.bz));
      for (const e of list) {
        const soaked = hasStatus(e, 'soak');
        strike(S, a, e, n.bolt, TICK);
        if (!soaked) continue;
        const o = foes(S, a.p, e.x, e.z, n.forkReach).filter((x) => x !== e && !list.includes(x)).sort(byDist(e.x, e.z))[0];
        if (o) { stage(S, a, 'fork', { from: e.id, dst: o.id }); strike(S, a, o, n.bolt * n.fork, TICK); }
      }
    },
  },

  // 04 ninja — Undertow: a rip that carries ordinary enemies to its far end, then a breaker.
  undertow: {
    fire(S, a) {
      const n = a.n, p = a.p, d = a.dir, x0 = p.x, z0 = p.z;
      let x1 = x0 + d.x * n.length, z1 = z0 + d.z * n.length;
      const list = onSeg(S, p, x0, z0, x1, z1, n.width).sort(byDist(x0, z0)).slice(0, n.drag);
      const rock = list.find(isBoss); // a boss is not carried: the water breaks where it stands
      if (rock) { const l = clamp((rock.x - x0) * d.x + (rock.z - z0) * d.z, 3, n.length); x1 = x0 + d.x * l; z1 = z0 + d.z * l; }
      stage(S, a, 'rip', { from: pt(x0, z0), to: pt(x1, z1), carried: list.filter(movable).map((e) => e.id) });
      list.forEach((e, i) => {
        strike(S, a, e, n.pass, { statusMul: 0.5 });
        const ang = (i / Math.max(1, list.length)) * Math.PI * 2;
        if (e.alive) shove(S, e, x1 + Math.sin(ang) * 1.8 - e.x, z1 + Math.cos(ang) * 1.8 - e.z);
      });
      relocate(S, p, x1 - d.x * 3, z1 - d.z * 3);
      a.x = x1; a.z = z1;
      after(S, a, n.breakDelay, () => {
        stage(S, a, 'breaker', { ...pt(a.x, a.z), r: n.breakRadius });
        for (const e of foes(S, p, a.x, a.z, n.breakRadius)) { strike(S, a, e, n.breaker); if (e.alive) applyStatus(S, e, 'soak', 5, 0.15, p); }
      });
    },
  },

  // 04 sorcerer — What the Tide Returns: mend, cleanse and ward the party; wash enemies back.
  rescue: {
    fire(S, a) {
      const n = a.n, p = a.p, saved = [];
      for (const f of allies(S, p, p.x, p.z, a.def.radius)) {
        const brink = f.hp < f.mhp * n.brink;
        cleanse(f);
        heal(S, p, f, f.mhp * n.mend);
        ward(S, f, f.mhp * n.ward, n.wardTime, p);
        if (brink) { applyStatus(S, f, 'invuln', n.breath, 1, p); f.invuln = true; f.invulnUntil = Math.max(f.invulnUntil ?? 0, S.t + n.breath * 1000); }
        f.youDirty = true;
        saved.push(f.id);
      }
      stage(S, a, 'tide', { ...pt(p.x, p.z), r: a.def.radius, saved });
      for (const e of foes(S, p, p.x, p.z, n.washRadius)) {
        strike(S, a, e, n.wash);
        if (!e.alive) continue;
        applyStatus(S, e, 'soak', 5, 0.15, p);
        const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1;
        shove(S, e, (dx / l) * n.shove, (dz / l) * n.shove);
      }
    },
  },

  // 05 ninja — Faultline Verdict: a fused fault along a line, then a hedge of crystal.
  fault: {
    fire(S, a) {
      const n = a.n, p = a.p, d = a.dir, x0 = p.x + d.x, z0 = p.z + d.z, x1 = p.x + d.x * n.length, z1 = p.z + d.z * n.length;
      stage(S, a, 'crack', { from: pt(x0, z0), to: pt(x1, z1), fuse: n.fuse });
      after(S, a, n.fuse, () => {
        stage(S, a, 'heave', { from: pt(x0, z0), to: pt(x1, z1), hedge: n.hedge });
        for (const e of onSeg(S, p, x0, z0, x1, z1, n.width)) { strike(S, a, e, n.heave); if (e.alive) applyStatus(S, e, 'stun', n.stun, 1, p); }
        for (let i = 1; i <= n.hedge; i++) after(S, a, i, () => { for (const e of onSeg(S, p, x0, z0, x1, z1, n.hedgeWidth)) strike(S, a, e, n.hedgeTick, TICK); });
      });
    },
  },

  // 05 sorcerer — The Choir Stands: a colossus that draws ordinary enemies and slams on a rhythm.
  colossus: {
    fire(S, a) {
      const n = a.n, p = a.p;
      const pet = S.spawnPet(p, { id: a.def.id, name: 'Choir Colossus', damage: 0, element: a.def.element }, a.dir);
      Object.assign(pet, { x: a.x, z: a.z, y: S.groundY(a.x, a.z), radius: 1.6, headY: 4.4, speed: 5.5, dmg: ULT_UNIT * n.strike, expires: S.t + n.stand * 1000, colossus: true });
      pet.mhp = pet.hp = Math.round(p.mhp * n.health);
      S.grid.move(pet);
      a.pet = pet;
      stage(S, a, 'rise', { pet: pet.id, ...pt(a.x, a.z), stand: n.stand });
      for (const e of foes(S, p, a.x, a.z, n.slamRadius)) strike(S, a, e, n.arrival);
      MECH.colossus.taunt(S, a);
      for (let t = n.slamEvery; t < n.stand - 0.6; t += n.slamEvery) after(S, a, t, () => {
        if (!pet.alive || !S.ents.has(pet.id)) return;
        stage(S, a, 'raise', { pet: pet.id, ...pt(pet.x, pet.z) });
        after(S, a, 0.5, () => {
          if (!pet.alive || !S.ents.has(pet.id)) return;
          stage(S, a, 'slam', { pet: pet.id, ...pt(pet.x, pet.z), r: n.slamRadius });
          for (const e of foes(S, p, pet.x, pet.z, n.slamRadius)) { strike(S, a, e, n.slam, { noStatus: true }); if (e.alive) applyStatus(S, e, 'root', n.root, 1, p); }
          MECH.colossus.taunt(S, a);
        });
      });
    },
    taunt(S, a) {
      const pet = a.pet;
      for (const e of foes(S, a.p, pet.x, pet.z, a.n.taunt)) if (movable(e) && e.threat) { let top = 0; for (const v of e.threat.values()) top = Math.max(top, v); e.threat.set(pet.id, top + 50); }
    },
    step(S, a) { if (a.pet && (!a.pet.alive || !S.ents.has(a.pet.id))) { stage(S, a, 'fall', { pet: a.pet.id }); finish(S, a); } },
    cleanup(S, a) { if (a.pet?.alive && S.ents.has(a.pet.id)) S.despawnMob(a.pet); },
  },

  // 06 ninja — Fourfold Cadence: four ring-cuts on a beat; a press on the beat makes the bar true.
  cadence: {
    fire(S, a) {
      const n = a.n;
      a.trueBars = 0; a.press = -1e9; a.bars = [];
      for (let i = 0; i < n.bars; i++) {
        const bar = { at: S.t + (i + 1) * n.beat * 1000, played: false };
        a.bars.push(bar);
        after(S, a, (i + 1) * n.beat + n.window, () => MECH.cadence.bar(S, a, i, bar));
      }
      stage(S, a, 'count', { beat: n.beat, bars: n.bars });
      after(S, a, (n.bars + 1) * n.beat + n.window, () => {
        if (a.trueBars < n.bars) return;
        stage(S, a, 'crescendo', { ...pt(a.p.x, a.p.z), r: n.crescendoRadius });
        for (const e of foes(S, a.p, a.p.x, a.p.z, n.crescendoRadius)) strike(S, a, e, n.crescendo);
      });
    },
    input(S, a) {
      const w = a.n.window * 1000;
      const bar = a.bars.find((b) => !b.played && !b.missed && Math.abs(S.t - b.at) <= w);
      if (bar) bar.played = true;
      else { const next = a.bars.find((b) => !b.played && !b.missed && b.at > S.t); if (next) next.missed = true; } // a press off the beat spoils the next bar
    },
    bar(S, a, i, bar) {
      const n = a.n, p = a.p, good = bar.played;
      if (good) a.trueBars++;
      stage(S, a, 'bar', { i, true: good, ...pt(p.x, p.z), r: a.def.radius });
      for (const e of foes(S, p, p.x, p.z, a.def.radius)) {
        strike(S, a, e, n.bar * (good ? n.trueBar : 1), { statusMul: good ? 1 : 0.3 });
        if (good && e.alive) applyStatus(S, e, 'stagger', 0.5, 1, p);
      }
    },
  },

  // 06 sorcerer — Standing Wave: three swells outward, then the rest pulls everything in and silences it.
  wave: {
    fire(S, a) {
      const n = a.n, p = a.p, r = a.def.radius;
      for (let i = 0; i < n.swells; i++) after(S, a, i * n.every, () => {
        stage(S, a, 'swell', { i, ...pt(a.x, a.z), r });
        for (const e of foes(S, p, a.x, a.z, r)) {
          strike(S, a, e, n.swell, TICK);
          const dx = e.x - a.x, dz = e.z - a.z, l = Math.hypot(dx, dz) || 1;
          shove(S, e, (dx / l) * n.shove, (dz / l) * n.shove);
        }
      });
      after(S, a, (n.swells - 1) * n.every + n.rest, () => {
        stage(S, a, 'rest', { ...pt(a.x, a.z), r: r * 1.6 });
        for (const e of foes(S, p, a.x, a.z, r * 1.6)) {
          toward(S, e, a.x, a.z, n.pull, 1.2);
          strike(S, a, e, n.restHit, { noStatus: true });
          if (e.alive) applyStatus(S, e, 'stun', n.silence, 1, p);
        }
      });
    },
  },

  // 07 ninja — Graftwound: seed up to six; grafts bloom together, or at once (and jump) when the host dies.
  seeds: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.marks = new Map(); a.bloomAt = S.t + n.grow * 1000;
      const list = foes(S, p, p.x, p.z, n.reach).filter((e) => inArc(p, a.dir, e, n.reach, n.arc)).sort(byDist(p.x, p.z)).slice(0, n.marks);
      for (const e of list) { strike(S, a, e, n.cut, { statusMul: 0.5 }); if (e.alive) a.marks.set(e.id, { e, x: e.x, z: e.z }); }
      stage(S, a, 'seed', { ids: [...a.marks.keys()], grow: n.grow });
      after(S, a, n.grow, () => { const all = [...a.marks.values()]; a.marks.clear(); for (const m of all) MECH.seeds.bloom(S, a, m); });
    },
    step(S, a) {
      if (!a.marks?.size) return;
      for (const [k, m] of [...a.marks]) {
        if (m.e.alive) { m.x = m.e.x; m.z = m.e.z; continue; }
        a.marks.delete(k);
        MECH.seeds.bloom(S, a, m);
        const next = foes(S, a.p, m.x, m.z, a.n.jump).filter((o) => !a.marks.has(o.id)).sort(byDist(m.x, m.z))[0];
        if (next && S.t < a.bloomAt) { a.marks.set(next.id, { e: next, x: next.x, z: next.z }); stage(S, a, 'jump', { from: pt(m.x, m.z), dst: next.id }); }
      }
    },
    bloom(S, a, m) {
      const n = a.n, p = a.p;
      stage(S, a, 'bloom', { dst: m.e.id, ...pt(m.x, m.z), r: n.bloomRadius });
      if (m.e.alive) { strike(S, a, m.e, n.bloom, { noStatus: true }); if (m.e.alive) applyStatus(S, m.e, 'root', n.root, 1, p); }
      for (const e of foes(S, p, m.x, m.z, n.bloomRadius)) if (e !== m.e) strike(S, a, e, n.splash, TICK);
      for (const f of allies(S, p, m.x, m.z, n.mendRadius)) heal(S, p, f, f.mhp * n.mend);
    },
  },

  // 07 sorcerer — Sanctuary Entire: a grove that mends allies, roots each enemy once, then blooms.
  grove: {
    fire(S, a) {
      const n = a.n, p = a.p, r = a.def.radius;
      a.x = p.x; a.z = p.z; a.rooted = new Set();
      stage(S, a, 'grow', { ...pt(a.x, a.z), r, stand: n.stand });
      for (let i = 1; i <= n.stand; i++) after(S, a, i, () => {
        for (const f of allies(S, p, a.x, a.z, r)) heal(S, p, f, f.mhp * n.mend);
        for (const e of foes(S, p, a.x, a.z, r)) strike(S, a, e, n.thorn, TICK);
      });
      after(S, a, n.stand + 0.3, () => {
        stage(S, a, 'bloom', { ...pt(a.x, a.z), r });
        for (const f of allies(S, p, a.x, a.z, r)) heal(S, p, f, f.mhp * n.bloomMend);
        for (const e of foes(S, p, a.x, a.z, r)) strike(S, a, e, n.bloom);
        a.rooted = null;
      });
    },
    step(S, a) {
      if (!a.rooted) return;
      for (const e of foes(S, a.p, a.x, a.z, a.def.radius)) if (!a.rooted.has(e.id)) { a.rooted.add(e.id); applyStatus(S, e, 'root', a.n.root, 1, a.p); stage(S, a, 'snare', { dst: e.id }); }
    },
  },

  // 08 ninja — Assay: envenom a fan, then call every affliction on each enemy due at once.
  assay: {
    fire(S, a) {
      const n = a.n, p = a.p;
      const list = foes(S, p, p.x, p.z, n.reach).filter((e) => inArc(p, a.dir, e, n.reach, n.arc)).sort(byDist(p.x, p.z)).slice(0, 8);
      stage(S, a, 'vial', { ...pt(p.x, p.z), dx: q2(a.dir.x), dz: q2(a.dir.z), ids: list.map((e) => e.id) });
      for (const e of list) {
        strike(S, a, e, n.vial, { noStatus: true });
        for (let i = 0; i < n.stacks && e.alive; i++) applyStatus(S, e, 'poison', 6, 0.08, p, Math.max(1, Math.round(ULT_UNIT * n.venom * power(p))));
      }
      after(S, a, n.delay, () => {
        for (const e of list) {
          if (!e.alive) continue;
          let due = 0;
          for (let i = e.st.length - 1; i >= 0; i--) {
            const s = e.st[i];
            if (STATUSES[s.id]?.kind !== 'dot') continue;
            due += s.dps * (s.stacks || 1) * Math.max(0, (s.until - S.t) / 1000);
            e.st.splice(i, 1); e.fxVer++;
          }
          const paid = repay(S, a, e, Math.min(due * n.due, capOf(a, n.cap)));
          stage(S, a, 'due', { dst: e.id, amount: paid, ...pt(e.x, e.z) });
        }
      });
    },
  },

  // 08 sorcerer — Distillation Column: a wall of vapour that walks down the aim and feeds on what dies in it.
  column: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.cx = p.x + a.dir.x * 3; a.cz = p.z + a.dir.z * 3; a.r = a.def.radius; a.until = S.t + n.walk * 1000; a.next = S.t + n.tick * 1000;
      a.end = Infinity;
      stage(S, a, 'rise', { ...pt(a.cx, a.cz), dx: q2(a.dir.x), dz: q2(a.dir.z), r: a.r, speed: n.speed, walk: n.walk });
    },
    step(S, a, dt) {
      const n = a.n;
      if (S.t >= a.until) { stage(S, a, 'spent', pt(a.cx, a.cz)); return finish(S, a); }
      a.cx += a.dir.x * n.speed * dt; a.cz += a.dir.z * n.speed * dt;
      if (S.t < a.next) return;
      a.next += n.tick * 1000;
      stage(S, a, 'drift', { ...pt(a.cx, a.cz), r: q2(a.r) });
      for (const e of foes(S, a.p, a.cx, a.cz, a.r)) { strike(S, a, e, n.vapour, { noCrit: true, noStatus: true }); if (e.alive) applyStatus(S, e, 'poison', 6, 0.08, a.p, Math.max(1, Math.round(ULT_UNIT * 0.04 * power(a.p)))); }
    },
    kill(S, a, mob) {
      if (!a.live || a.cx == null || d2(mob, a.cx, a.cz) > (a.r + 1) ** 2 || a.r >= a.n.maxRadius) return;
      a.r = Math.min(a.n.maxRadius, a.r + a.n.grow); a.until += a.n.extend * 1000;
      stage(S, a, 'fed', { ...pt(a.cx, a.cz), r: q2(a.r) });
    },
  },

  // 09 ninja — Vow at First Light: allies are shielded and every blow on them is answered by the caster.
  vow: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.sworn = new Set(); a.left = n.answers; a.last = new Map();
      for (const f of allies(S, p, p.x, p.z, a.def.radius)) { a.sworn.add(f.id); ward(S, f, f.mhp * n.ward, n.sworn, p); }
      stage(S, a, 'sworn', { ids: [...a.sworn], seconds: n.sworn, ...pt(p.x, p.z), r: a.def.radius });
      for (const e of foes(S, p, p.x, p.z, 6)) strike(S, a, e, n.opening);
    },
    hit(S, a, h, src, dst, credit, own) {
      if (own || !src?.alive || !dst || !a.sworn.has(dst.id) || a.left <= 0 || !hostile(a.p, src)) return;
      if (S.t - (a.last.get(src.id) ?? -1e9) < a.n.perAttacker * 1000) return;
      a.last.set(src.id, S.t); a.left--;
      stage(S, a, 'answer', { from: dst.id, dst: src.id, ...pt(src.x, src.z), left: a.left });
      after(S, a, 0.12, () => strike(S, a, src, a.n.answer));
    },
  },

  // 09 sorcerer — Meridian: a blade of noon sweeps an arc once, burning enemies and mending allies.
  meridian: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.x = p.x; a.z = p.z; a.base = Math.atan2(a.dir.x, a.dir.z); a.touched = new Set();
      stage(S, a, 'sweep', { ...pt(a.x, a.z), base: q2(a.base), arc: n.arc, length: n.length, sweep: n.sweep });
      const stepA = n.arc / n.steps;
      for (let i = 0; i < n.steps; i++) after(S, a, (i + 1) * n.sweep / n.steps, () => {
        const lo = -n.arc / 2 + stepA * i, hi = lo + stepA;
        const within = (e) => {
          const dx = e.x - a.x, dz = e.z - a.z, l = Math.hypot(dx, dz);
          if (l > n.length + (e.radius ?? 0.5) || a.touched.has(e.id)) return false;
          if (l < 1.2) return true;
          let ang = Math.atan2(dx, dz) - a.base; ang = Math.atan2(Math.sin(ang), Math.cos(ang));
          const pad = Math.atan2(n.width / 2 + (e.radius ?? 0.5), l);
          return ang >= lo - pad && ang <= hi + pad;
        };
        for (const e of foes(S, p, a.x, a.z, n.length)) if (within(e)) { a.touched.add(e.id); strike(S, a, e, n.noon); if (e.alive) applyStatus(S, e, 'expose', n.expose, 0.12, p); }
        for (const f of allies(S, p, a.x, a.z, n.length)) if (within(f)) { a.touched.add(f.id); heal(S, p, f, f.mhp * n.mend); }
      });
    },
  },

  // 10 ninja — Perigee: a well that gathers ordinary enemies, then collapses harder for each body.
  well: {
    fire(S, a) {
      const n = a.n, r = a.def.radius;
      a.pulling = true;
      stage(S, a, 'open', { ...pt(a.x, a.z), r, hold: n.hold });
      for (let t = n.tick; t < n.hold - 1e-6; t += n.tick) after(S, a, t, () => { for (const e of foes(S, a.p, a.x, a.z, r)) strike(S, a, e, n.tide, TICK); });
      after(S, a, n.hold, () => {
        a.pulling = false;
        const list = foes(S, a.p, a.x, a.z, r), bodies = Math.min(n.bodies, list.length);
        stage(S, a, 'collapse', { ...pt(a.x, a.z), r, bodies });
        for (const e of list) { strike(S, a, e, n.collapse * (1 + n.perBody * bodies), { noStatus: true }); if (e.alive) applyStatus(S, e, 'gravity', n.slow, 0.3, a.p); }
      });
    },
    step(S, a, dt) { if (a.pulling) for (const e of foes(S, a.p, a.x, a.z, a.def.radius)) toward(S, e, a.x, a.z, a.n.pull * dt); },
  },

  // 10 sorcerer — Predicted Impact: a reticle that follows the aim, locks, and is struck by a falling stone.
  meteor: {
    fire(S, a) {
      const n = a.n;
      a.steer = true; a.sent = 0;
      stage(S, a, 'reticle', { ...pt(a.x, a.z), r: a.def.radius, steer: n.steer, fall: n.fall });
      after(S, a, n.steer, () => {
        a.steer = false;
        stage(S, a, 'lock', { ...pt(a.x, a.z), r: a.def.radius, fall: n.fall });
        after(S, a, n.fall, () => {
          stage(S, a, 'impact', { ...pt(a.x, a.z), r: a.def.radius, eye: n.eye });
          for (const e of foes(S, a.p, a.x, a.z, a.def.radius)) strike(S, a, e, d2(e, a.x, a.z) <= (n.eye + (e.radius ?? 0.5)) ** 2 ? n.eyeHit : n.rim);
          for (let i = 1; i <= n.crater; i++) after(S, a, i, () => { for (const e of foes(S, a.p, a.x, a.z, a.def.radius)) applyStatus(S, e, 'gravity', 1.2, n.slow, a.p); });
        });
      });
    },
    step(S, a, dt) {
      if (!a.steer) return;
      const t = leash(a.p, a.aim, a.def.range), dx = t.x - a.x, dz = t.z - a.z, l = Math.hypot(dx, dz);
      if (l > 1e-3) { const m = Math.min(l, a.n.speed * dt); a.x += (dx / l) * m; a.z += (dz / l) * m; }
      if (S.t - a.sent >= 200) { a.sent = S.t; stage(S, a, 'track', pt(a.x, a.z)); }
    },
  },

  // 11 ninja — No Witnesses: weakest first; ordinary enemies under the threshold are removed, each removal adds a step.
  execute: {
    fire(S, a) { a.left = a.n.steps; a.done2 = 0; a.seen = new Map(); MECH.execute.step1(S, a); },
    step1(S, a) {
      const n = a.n, p = a.p;
      const e = foes(S, p, a.ox, a.oz, a.def.radius).sort((x, y) => (a.seen.get(x.id) ?? 0) - (a.seen.get(y.id) ?? 0) || x.hp / x.mhp - y.hp / y.mhp || (x.idn ?? 0) - (y.idn ?? 0))[0];
      if (!e || a.left <= 0 || a.done2 >= n.most) return MECH.execute.veil(S, a);
      a.seen.set(e.id, (a.seen.get(e.id) ?? 0) + 1); a.left--; a.done2++;
      const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1, gap = 1.2 + (e.radius ?? 0.5);
      const from = pt(p.x, p.z);
      relocate(S, p, e.x + (dx / l) * gap, e.z + (dz / l) * gap); // behind it
      p.ry = Math.atan2(-dx, -dz);
      const low = e.hp < e.mhp * n.threshold;
      stage(S, a, 'step', { i: a.done2 - 1, from, dst: e.id, ...pt(e.x, e.z) });
      strike(S, a, e, n.cut * (isBoss(e) && low ? n.bossBonus : 1), { statusMul: 0.5 });
      if (e.alive && !isBoss(e) && e.k === 'm' && e.hp < e.mhp * n.threshold) {
        stage(S, a, 'removed', { dst: e.id, ...pt(e.x, e.z) });
        dealDamage(S, p, e, e.hp * 6 + 60, a.def.element, a.def.id, { raw: true, noCrit: true, noStatus: true, followup: true });
        if (e.alive) S.kill(e, p);
      }
      if (!e.alive) a.left++;
      after(S, a, n.beat, () => MECH.execute.step1(S, a));
    },
    veil(S, a) {
      const p = a.p;
      stage(S, a, 'veil', pt(p.x, p.z));
      applyStatus(S, p, 'invuln', a.n.veil, 1, p); p.invuln = true; p.invulnUntil = Math.max(p.invulnUntil ?? 0, S.t + a.n.veil * 1000);
      finish(S, a);
    },
  },

  // 11 sorcerer — The Court Adjourns: dark that blunts enemies and keeps a tally; the sentence is read when it lifts.
  adjourn: {
    fire(S, a) {
      const n = a.n, r = a.def.radius;
      a.tally = new Map(); a.inside = new Set();
      stage(S, a, 'dark', { ...pt(a.x, a.z), r, session: n.session });
      const sit = () => {
        a.inside.clear();
        for (const e of foes(S, a.p, a.x, a.z, r)) {
          a.inside.add(e.id);
          applyStatus(S, e, 'weaken', 1, n.weaken, a.p); applyStatus(S, e, 'slow', 1, n.slow, a.p); applyStatus(S, e, 'expose', 1, n.expose, a.p);
        }
      };
      sit();
      for (let t = 0.5; t < n.session - 1e-6; t += 0.5) after(S, a, t, sit);
      after(S, a, n.session, () => {
        stage(S, a, 'sentence', { ...pt(a.x, a.z), r, read: a.tally.size });
        for (const e of foes(S, a.p, a.x, a.z, r)) strike(S, a, e, n.gavel, { noStatus: true });
        for (const [k, v] of a.tally) repay(S, a, S.ents.get(k), Math.min(v * n.sentence, capOf(a, n.cap)));
        a.inside.clear();
      });
    },
    hit(S, a, h, src, dst, credit, own) { if (!own && dst && a.inside.has(dst.id)) a.tally.set(dst.id, (a.tally.get(dst.id) ?? 0) + h.amount); },
  },

  // 12 ninja — Debt Called Due: pay health to open an account on one enemy; it is charged a share of what you do to it.
  ledger: {
    fire(S, a) {
      const n = a.n, p = a.p, e = a.target;
      a.stake = Math.max(0, Math.min(Math.floor(p.hp * n.stake), Math.ceil(p.hp) - 1));
      p.hp -= a.stake; p.youDirty = true;
      a.tally = 0; a.open = true;
      stage(S, a, 'open', { dst: e.id, stake: a.stake, term: n.term });
      const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1, gap = 1.4 + (e.radius ?? 0.5);
      if (l > gap) relocate(S, p, e.x - (dx / l) * gap, e.z - (dz / l) * gap);
      strike(S, a, e, n.open);
      after(S, a, n.term, () => MECH.ledger.settle(S, a));
    },
    hit(S, a, h, src, dst, credit, own) { if (a.open && !own && credit === a.p && dst === a.target) a.tally += h.amount; },
    step(S, a) { if (a.open && !a.target.alive) MECH.ledger.settle(S, a); },
    settle(S, a) {
      if (!a.open) return;
      a.open = false;
      const n = a.n, p = a.p, e = a.target;
      const paid = repay(S, a, e, Math.min(a.tally * n.rate, capOf(a, n.cap)));
      const collected = !e.alive;
      stage(S, a, 'due', { dst: e.id, amount: paid, collected, ...pt(e.x, e.z) });
      if (collected && p.alive) heal(S, p, p, a.stake + p.mhp * n.refund);
      finish(S, a);
    },
  },

  // 12 sorcerer — Open Covenant: the caster bleeds, their hits mend the party, and a nova pays out what was given.
  veins: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.given = 0; a.shared = new Map(); a.openAt = S.t;
      stage(S, a, 'open', { seconds: n.open, ...pt(p.x, p.z), r: a.def.radius });
      for (let t = 0.5; t <= n.open + 1e-6; t += 0.5) after(S, a, t, () => {
        const take = Math.min(p.mhp * n.drain * 0.5, Math.max(0, p.hp - p.mhp * n.floor));
        if (take > 0) { p.hp -= take; a.given += take; p.youDirty = true; }
      });
      after(S, a, n.open + 0.05, () => MECH.veins.close(S, a));
    },
    input(S, a) { if (S.t - a.openAt >= 1000) MECH.veins.close(S, a); },
    hit(S, a, h, src, dst, credit, own) {
      if (own || a.closed || credit !== a.p) return;
      const n = a.n, sec = Math.floor(S.t / 1000);
      for (const f of allies(S, a.p, a.p.x, a.p.z, a.def.radius)) {
        let b = a.shared.get(f.id); if (!b || b.sec !== sec) a.shared.set(f.id, b = { sec, got: 0 });
        const amt = Math.min(h.amount * n.share, f.mhp * n.sharePerSecond - b.got);
        if (amt >= 1) { b.got += amt; heal(S, a.p, f, amt); }
      }
    },
    close(S, a) {
      if (a.closed) return;
      a.closed = true;
      const n = a.n, p = a.p, share = Math.min(1, a.given / (p.mhp * n.giftAt));
      stage(S, a, 'nova', { ...pt(p.x, p.z), r: n.novaRadius, share: q2(share) });
      for (const e of foes(S, p, p.x, p.z, n.novaRadius)) strike(S, a, e, n.nova + n.gift * share);
      finish(S, a);
    },
  },

  // 13 ninja — Understudies: every hit the caster lands is repeated twice, late, at a share of its strength.
  understudies: {
    fire(S, a) {
      const p = a.p;
      a.total = 0;
      stage(S, a, 'enter', { ...pt(p.x, p.z), seconds: a.n.run });
      for (const e of foes(S, p, p.x, p.z, 6)) applyStatus(S, e, 'expose', a.n.expose, 0.12, p);
    },
    hit(S, a, h, src, dst, credit, own) {
      const n = a.n;
      if (own || credit !== a.p || !dst?.alive || a.total >= capOf(a, n.cap) || S.t - a.t0 > n.run * 1000) return;
      const amt = h.amount * n.share;
      for (let k = 1; k <= n.echoes; k++) {
        a.total += amt;
        after(S, a, n.late * k, () => { if (dst.alive) { stage(S, a, 'echo', { dst: dst.id, k }); repay(S, a, dst, amt); } });
      }
    },
  },

  // 13 sorcerer — The Fourth Wall: a dome wards allies, keeps what it absorbs, and returns it when it folds.
  mirror: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.x = p.x; a.z = p.z; a.stored = 0; a.warded = new Set();
      for (const f of allies(S, p, a.x, a.z, a.def.radius)) { a.warded.add(f.id); ward(S, f, f.mhp * n.ward, n.stand, p); }
      stage(S, a, 'raise', { ...pt(a.x, a.z), r: a.def.radius, stand: n.stand, ids: [...a.warded] });
      after(S, a, n.stand, () => {
        const back = Math.min(a.stored * n.returned, capOf(a, n.cap - n.base));
        stage(S, a, 'fold', { ...pt(a.x, a.z), r: n.foldRadius, stored: Math.round(a.stored) });
        for (const e of foes(S, p, a.x, a.z, n.foldRadius)) { strike(S, a, e, n.base); repay(S, a, e, back); }
      });
    },
    hit(S, a, h, src, dst) { if (h.absorbed && dst && a.warded.has(dst.id) && S.t - a.t0 <= a.n.stand * 1000) { a.stored += h.absorbed; stage(S, a, 'caught', { dst: dst.id, amount: h.absorbed }); } },
  },

  // 14 ninja — Borrowed Second: a cut, then six seconds of tripled cooldown recovery, then the debt.
  overclock: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.until = S.t + n.borrowed * 1000;
      stage(S, a, 'borrow', { ...pt(p.x, p.z), seconds: n.borrowed });
      for (const e of foes(S, p, p.x, p.z, n.reach)) strike(S, a, e, n.cut);
      applyStatus(S, p, 'haste', n.borrowed, n.haste, p);
      after(S, a, n.borrowed, () => {
        stage(S, a, 'debt', { ...pt(p.x, p.z), seconds: n.debt });
        applyStatus(S, p, 'slow', n.debt, n.debtSlow, null);
      });
    },
    step(S, a, dt) {
      const p = a.p;
      if (S.t >= a.until || !p.cds) return;
      const cut = dt * 1000 * (a.n.rate - 1);
      for (let i = 1; i < p.cds.length; i++) if (p.cds[i] > S.t) p.cds[i] = Math.max(S.t, p.cds[i] - cut);
      p.youDirty = true;
    },
  },

  // 14 sorcerer — As It Was: mark where the party stands; return everyone there with the health they had.
  rewind: {
    fire(S, a) {
      const n = a.n, p = a.p;
      a.marks = allies(S, p, p.x, p.z, a.def.radius).map((f) => ({ f, x: f.x, z: f.z, hp: f.hp }));
      a.markAt = S.t;
      stage(S, a, 'mark', { ...pt(p.x, p.z), r: a.def.radius, span: n.span, marks: a.marks.map((m) => ({ id: m.f.id, ...pt(m.x, m.z) })) });
      after(S, a, n.span, () => MECH.rewind.recall(S, a));
    },
    input(S, a) { if (S.t - a.markAt >= a.n.earliest * 1000) MECH.rewind.recall(S, a); },
    recall(S, a) {
      if (a.recalled) return;
      a.recalled = true;
      const n = a.n, p = a.p, lx = p.x, lz = p.z, back = [];
      for (const m of a.marks) {
        const f = m.f;
        if (!f.alive || !S.players.has(f.id) || Math.hypot(f.x - m.x, f.z - m.z) > n.leash) continue;
        relocate(S, f, m.x, m.z);
        cleanse(f);
        if (f.hp < m.hp) heal(S, p, f, m.hp - f.hp);
        f.youDirty = true;
        back.push(f.id);
      }
      stage(S, a, 'recall', { from: pt(lx, lz), back });
      for (const e of foes(S, p, lx, lz, n.echoRadius)) { strike(S, a, e, n.echo); if (e.alive) applyStatus(S, e, 'slow', n.slow, 0.3, p); }
      finish(S, a);
    },
  },

  // 15 ninja — Hammerfall Protocol: five strokes walk down the aim; the fifth is the weld.
  barrage: {
    fire(S, a) {
      const n = a.n, p = a.p, d = a.dir, x0 = p.x, z0 = p.z;
      a.struck = new Set();
      stage(S, a, 'call', { ...pt(x0, z0), dx: q2(d.x), dz: q2(d.z), strokes: n.strokes, first: n.first, spacing: n.spacing, every: n.every, r: a.def.radius });
      for (let i = 0; i < n.strokes; i++) after(S, a, i * n.every, () => {
        const x = x0 + d.x * (n.first + n.spacing * i), z = z0 + d.z * (n.first + n.spacing * i), weld = i === n.strokes - 1;
        stage(S, a, 'stroke', { i, weld, ...pt(x, z), r: a.def.radius });
        for (const e of foes(S, p, x, z, a.def.radius)) {
          const again = a.struck.has(e.id);
          a.struck.add(e.id);
          strike(S, a, e, (weld ? n.weld : n.stroke) * (again ? n.repeat : 1), again ? TICK : undefined);
          if (weld && e.alive) applyStatus(S, e, 'stagger', n.stagger, 1, p);
        }
      });
    },
  },

  // 15 sorcerer — Railbreaker: charge, then release on the second press; a narrow band overcharges, waiting too long vents.
  rail: {
    fire(S, a) {
      const n = a.n;
      a.charging = true; a.c0 = S.t;
      stage(S, a, 'charge', { full: n.full, green: n.green, vent: n.vent });
      after(S, a, n.vent, () => MECH.rail.release(S, a));
    },
    step(S, a) {
      if (!a.charging || S.t < (a.sightAt ?? 0)) return;
      a.sightAt = S.t + 100;
      const d = dirTo(a.p, a.aim, a.dir);
      if (a.sight && Math.hypot(a.sight.x - d.x, a.sight.z - d.z) < .003) return;
      a.sight = d;
      stage(S, a, 'sight', { dx: d.x, dz: d.z });
    },
    input(S, a) { if (S.t - a.c0 >= 200) MECH.rail.release(S, a); },
    release(S, a) {
      if (!a.charging) return;
      a.charging = false;
      const n = a.n, p = a.p, t = (S.t - a.c0) / 1000;
      const d = dirTo(p, a.aim, a.dir);
      p.ry = Math.atan2(d.x, d.z);
      const grade = t > n.full + n.green + 1e-6 ? 'vented' : t >= n.full - 1e-6 ? 'green' : 'early';
      let mult = n.shot * clamp(t / n.full, n.least, 1) * (grade === 'green' ? n.overcharge : grade === 'vented' ? n.vented : 1);
      const x1 = p.x + d.x * n.length, z1 = p.z + d.z * n.length;
      stage(S, a, 'shot', { grade, charge: q2(clamp(t / n.full, 0, 1)), from: pt(p.x, p.z), to: pt(x1, z1) });
      for (const e of onSeg(S, p, p.x, p.z, x1, z1, n.width).sort(byDist(p.x, p.z))) {
        strike(S, a, e, mult);
        mult = Math.max(n.shot * n.floor * n.least, mult * n.pierce);
      }
      finish(S, a);
    },
  },
};

/** Rule-set names, for tests: every definition must name one of these. */
export const MECHANICS = Object.freeze(Object.keys(MECH));
export { ULTIMATE_BY_ID };
