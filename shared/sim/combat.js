// Combat resolution: ability shapes, damage math, element reactions, statuses, threat.
// Functions take the simulation instance `S` (see index.js) as their first argument.
import { artAt } from './regional.js';
import { ABILITY_BY_ID } from '../abilities.js';
import { CATALYSTS, MUTATIONS } from '../matrix.js';
import { elementOf } from '../ability-elements.js'; // ultimates
import { ELEMENT_STATUS, LIGHT_MANA, STATUSES, ELEMENT_MOD, REACTIONS, SELF_BUFF } from './data.js';
import { clamp, segDist2 } from './util.js';
import { matchBlow } from '../wars.js';
import { pvpHostile, inScope, isPvp, diminish, onPvpDamage, PVP_DAMAGE_MUL } from './social.js';
import { dodgeBlocks, onStruck, moveCaster } from './motion.js'; // motion
import { resolveWeaponBasic, blockFactor, MELEE_RISE } from './armory.js'; // arsenal-sim
import { difficultyMul } from './records.js';
import { warded } from './rescue.js'; // a stuck hero's ward
import { blast, sweep, fan, forceOf } from './property.js'; // what else the blow covers
import { knock } from './combat-knock.js'; // a blow moves what it hits
import { screened } from './meetings.js'; // a screen of steam or stone stops a bolt
import { controlled } from './control.js'; // the shared ceiling on being held
import { atWork } from './arts.js'; // a technique put to work
import { exposed } from './upkeep.js'; // an Oath run dry
import { identityCast, identityStrike, identityLanded, identityFell } from './identity.js'; // the rule each hero lives by

export const TEAM_PLAYER = 1, TEAM_MOB = 2;
// creature-sim: height in combat. A ground strike reaches feet at most HEIGHT_REACH above the striker; a move marked
// `low` reaches LOW_REACH (jump it); projectiles and moves marked `tall` reach any height.
export { MELEE_RISE as HEIGHT_REACH } from './armory.js'; // one constant for both streams (2.5 m)
export const LOW_REACH = 0.6;
/** Metres between an entity's feet and the ground under it: a creature's flight altitude, a hero's jump or glide (`hov`, set in onMove). */
export const heightOver = (S, e) => (e.k === 'p' ? e.hov ?? 0 : e.alt ?? 0);
/** True when one of the two is too far above the other for a ground blade to reach. */
export const outOfReach = (a, b) => Math.abs(heightOver(null, a) - heightOver(null, b)) > MELEE_RISE;
/**
 * Hostility. Different teams fight (neutral team 0 never); two TEAM_PLAYER entities (players or their
 * pets) are hostile only under the PvP rules in social.js (duel partners, or both flagged outside
 * sanctuaries and not in the same party).
 */
export const hostile = (a, b) => {
  if ((a.scope && !inScope(a.scope, b)) || (b.scope && !inScope(b.scope, a))) return false;
  if (a.team !== b.team) return a.team !== 0 && b.team !== 0;
  return a.team === TEAM_PLAYER && a !== b && pvpHostile(a, b);
};

// ---------- statuses ----------
export function hasStatus(e, id) {
  const st = e.st;
  for (let i = 0; i < st.length; i++) if (st[i].id === id) return st[i];
  return null;
}
export function statusKind(e, kind) {
  const st = e.st;
  for (let i = 0; i < st.length; i++) if (STATUSES[st[i].id]?.kind === kind) return st[i];
  return null;
}
export const isStunned = (e) => !!statusKind(e, 'stun');
export const isRooted = (e) => !!statusKind(e, 'root');

/** Movement multiplier from slow / haste / root / stun statuses. */
export function moveMul(e) {
  let m = 1;
  for (const s of e.st) {
    const k = STATUSES[s.id]?.kind;
    if (k === 'slow') m *= 1 - s.mag;
    else if (k === 'haste') m *= 1 + s.mag;
    else if (k === 'root' || k === 'stun') m = 0;
  }
  return m;
}

export function applyStatus(S, dst, id, dur, mag = 0, src = null, dps = 0) {
  if (!dst.alive) return;
  const kind = STATUSES[id]?.kind;
  if (dst.role === 'boss' && (kind === 'stun' || kind === 'root')) { id = 'slow'; mag = 0.2; dur = Math.min(dur, 1.5); }
  else {
    // PvP crowd-control diminishing returns (stun / root / slow): x1, x0.5, x0.25, then immune for 15 s
    if (dst.k === 'p' && src && (kind === 'stun' || kind === 'root' || kind === 'slow')) {
      const c = src.k === 'p' ? src : src.ownerEnt;
      if (c && c !== dst) { const f = diminish(S, dst, kind); if (f <= 0) return; dur *= f; }
    }
    if (kind === 'stun') {
      if (dst.stunImmune > S.t) return;
      dst.stunImmune = S.t + (dur + 3) * 1000;
    }
    if (kind === 'stun' || kind === 'root') { dur = controlled(S, dst, dur, src); if (!(dur > 0)) return; }
  }
  const until = S.t + dur * 1000;
  const ex = hasStatus(dst, id);
  if (ex) {
    ex.until = Math.max(ex.until, until);
    ex.mag = Math.max(ex.mag, mag);
    if (STATUSES[id]?.stacks) { ex.stacks = Math.min(STATUSES[id].stacks, (ex.stacks || 1) + 1); ex.dps = Math.max(ex.dps, dps); }
    else if (dps) ex.dps = Math.max(ex.dps, dps);
  } else {
    dst.st.push({ id, until, mag, src: src?.id ?? null, dps, stacks: 1, next: S.t + 1000 });
    dst.fxVer++;
    S.statused.add(dst);
  }
  S.ev({ type: 'status', dst: dst.id, status: id, dur }, dst.x, dst.z);
}

export function removeStatus(S, dst, id) {
  const i = dst.st.findIndex((s) => s.id === id);
  if (i >= 0) { dst.st.splice(i, 1); dst.fxVer++; }
}

export function clearStatuses(dst) { dst.imprint = null; dst.marks = null; if (dst.st.length) { dst.st.length = 0; dst.fxVer++; } }

/** Per tick: DoT/HoT ticks and expiry for every entity carrying statuses. */
export function tickStatuses(S) {
  for (const e of S.statused) {
    if (!e.alive || !S.ents.has(e.id)) { clearStatuses(e); S.statused.delete(e); continue; }
    const st = e.st;
    for (let i = st.length - 1; i >= 0; i--) {
      const s = st[i];
      const kind = STATUSES[s.id]?.kind;
      if ((kind === 'dot' || kind === 'hot') && S.t >= s.next && s.next <= s.until) {
        s.next += 1000;
        if (kind === 'dot') {
          const src = S.ents.get(s.src) ?? null;
          dealDamage(S, src, e, s.dps * (s.stacks || 1), STATUSES[s.id].element, `status/${s.id}`, { dot: true });
          if (!e.alive) break;
        } else heal(S, e, e, s.dps);
      }
      if (S.t >= s.until) { st.splice(i, 1); e.fxVer++; }
    }
    if (!st.length) S.statused.delete(e);
  }
}

// ---------- damage ----------
export function heal(S, src, dst, amount) {
  if (!dst.alive || amount <= 0) return;
  const a = Math.min(Math.round(amount), dst.mhp - Math.ceil(dst.hp));
  if (a <= 0) return;
  dst.hp += a;
  S.ev({ type: 'heal', src: src?.id ?? dst.id, dst: dst.id, amount: a }, dst.x, dst.z);
}

/** Credit owner for pets (kill credit / xp / quests). */
export const creditOf = (S, e) => (e && e.own ? S.ents.get(e.own) ?? null : e);

// One four-second imprint per victim. A Systemic cast carries its own second
// material for solo play. Weave and Worldshape prime the other two pairs.
// Follow-up pulses cannot seed a contact, proc another pulse, or chain counters.
function matrixContact(S, src, dst, ab, base) {
  const school = ab.school;
  const prior = dst.imprint?.until > S.t ? dst.imprint : null;
  const other = prior?.school === school && prior.id !== ab.id && prior.primer
    ? prior.primer : ab.secondary ?? prior?.school;
  const catalystKey = other && school + '/' + other;
  const contact = catalystKey && CATALYSTS.get(catalystKey);
  const marked = prior && prior.id !== ab.id;
  const mutationKey = ab.family === 'systemic' ? school + '/intrinsic'
    : ab.family === 'signature' && marked ? school + '/reactive' : null;
  const mutation = mutationKey && MUTATIONS.get(mutationKey);
  dst.imprint = { school, id: ab.id, primer: ab.primer, until: S.t + 4000 };
  let factor = 1;
  const push = (distance) => {
    if (dst.k !== 'm' || dst.role === 'boss') return;
    const dx = dst.x - src.x, dz = dst.z - src.z, length = Math.hypot(dx, dz) || 1;
    S.pushEnt(dst, distance * dx / length, distance * dz / length);
  };
  if (contact) {
    const m = contact.magnitude;
    switch (contact.effect) {
      case 'damage': factor += m; break;
      case 'shield': {
        applyStatus(S, src, 'shield', 2, m, src);
        const shield = hasStatus(src, 'shield');
        if (shield) shield.pool = Math.max(shield.pool || 0, Math.round(base * m));
        break;
      }
      case 'status': applyStatus(S, dst, 'slow', 2, m, src); break;
      case 'interruption': applyStatus(S, dst, 'stun', .5, 1, src); break;
      case 'displacement': push(m * 5); break;
    }
  }
  if (ab.family === 'worldshape') applyStatus(S, dst, 'slow', 1.3, .3, src);
  const detonate = ab.family === 'convergence' && marked;
  if (detonate) factor += .3;
  if (mutation) {
    const echo = (r, max, scale) => schedule(S, .35, {
      kind:'area', src:src.id, team:src.team, x:dst.x, z:dst.z, r, max,
      amount:base * scale, element:ab.element, ability:ab.id, opts:{ followup:true, noStatus:true, noCrit:true },
    });
    switch (mutation.family) {
      case 'delivery-metamorphosis': echo(3, 4, .2); break;
      case 'morphogenesis': applyStatus(S, dst, 'root', .8, 1, src); break;
      case 'recursive-manifestation': echo(1.6, 2, .3); break;
      case 'bifurcation': echo(5, 3, .18); break;
      case 'adaptive-persistence': applyStatus(S, src, 'regen', 3, 0, src, Math.ceil(base * .08)); break;
      case 'absorption': heal(S, src, src, base * .25); break;
      case 'reversal': push(-1.2); break;
      case 'kinetic-adaptation': push(1.5); break;
      case 'phase-shift': applyStatus(S, src, 'haste', 2, .2, src); break;
      case 'transmutation': applyStatus(S, dst, 'sunder', 3, .25, src); break;
      case 'fusion': echo(3.5, 4, .15); break;
      case 'degradation': applyStatus(S, dst, 'weaken', 3, .15, src); break;
      case 'resonant-evolution': applyStatus(S, src, 'empower', 3, .15, src); break;
      case 'targeting-adaptation': applyStatus(S, dst, 'expose', 3, .1, src); break;
      case 'ascension': factor += .3; break;
    }
  }
  const name = contact && mutation ? contact.name + ' · ' + mutation.name : contact?.name ?? mutation?.name;
  return { factor, name: name ?? (detonate ? 'Convergence +30%' : ''),
    catalyst:contact && catalystKey, mutation:mutation && mutationKey };
}

/** The most of a hero's full health one blow from an ordinary creature can take. */
export const BLOW_MAX = 0.7;
export function dealDamage(S, src, dst, base, element, abilityId, opts = {}) {
  if (!dst || !dst.alive || dst.invuln || dst.k === 'o') return 0;
  if (src && !hostile(src, dst)) return 0;
  if (dst.mo && dodgeBlocks(S, src, dst, opts)) return 0; // motion: a dodge's i-frames ignore strikes
  let mul = 1;
  let rx = null, matrix = null;
  if (dst.cost && src) mul *= exposed(S, dst);
  const direct = src?.alive && !opts.dot && !opts.followup;
  const guard = direct && hasStatus(dst, 'counter');
  if (guard && guard.until > S.t) {
    removeStatus(S, dst, 'counter');
    mul *= 1 - guard.mag;
    schedule(S, 0, { kind:'hit', src:dst.id, team:dst.team, dst:src.id, amount:guard.power,
      ability:guard.ability, element:guard.element, opts:{ followup:true, retaliation:true } });
  }
  const block = direct && dst.guard ? blockFactor(src, dst) : 1; // arsenal-sim: a raised shield, from the front
  mul *= block;
  if (opts.domain && src?.alive) applyStatus(S, dst, 'slow', 1.3, .3, src);
  const contactAbility = direct && ABILITY_BY_ID[abilityId === 'pet/strike' ? src.ab ?? src.model : abilityId];
  if (contactAbility?.school) {
    const result = matrixContact(S, src, dst, contactAbility, base);
    mul *= result.factor;
    matrix = result; rx = result.name;
  }
  const vow = direct && src.k === 'p' && !opts.retaliation ? identityStrike(S, src, dst, abilityId, base, opts.cast) : null;
  if (vow) mul *= vow.mul;
  const opening = dst.counterOpening;
  const counter = opening && src?.id === opening.player && S.t < opening.until && !opts.dot;
  if (counter) {
    mul *= 1.5;
    dst.counterOpening = null;
  }
  if (src) {
    const stance = hasStatus(src, 'stance');
    if (stance && stance.until > S.t) mul *= 1 + stance.mag;
    const emp = hasStatus(src, 'empower'); if (emp) mul *= 1 + emp.mag;
    const wk = hasStatus(src, 'weaken'); if (wk) mul *= 1 - wk.mag;
    if (!opts.raw) mul *= src.pow ?? src.stats?.power ?? 1;
  }
  if (element && dst.element) mul *= 1 + (ELEMENT_MOD[element]?.[dst.element] ?? 0);
  if (element === 'storm' && S.world?.storm && S.regionOf(dst.x, dst.z) === S.world.storm) mul *= 1.2;
  if (element && !opts.dot && !opts.followup) {
    for (const r of REACTIONS) {
      if (r.el !== element) continue;
      const s = hasStatus(dst, r.on);
      if (!s) continue;
      mul *= r.mul; rx ||= r.name;
      if (r.consume) removeStatus(S, dst, r.on);
      if (r.then) applyStatus(S, dst, r.then[0], r.then[1], 1, src);
      break;
    }
  }
  const ex = hasStatus(dst, 'expose'); if (ex) mul *= 1 + ex.mag;
  const ward = dst.mitigate && src ? dst.mitigate(S, src, dst, opts) : 1; mul *= ward; // creature-sim: armoured fronts, links, boss wards (mobs.js)
  if (src && src.lvl && dst.lvl) mul *= clamp(1 + (src.lvl - dst.lvl) * 0.04, 0.55, 1.3);
  let crit = false;
  if (src && !opts.dot && !opts.noCrit) {
    const cc = src.stats?.crit ?? (src.role === 'boss' ? 0.08 : 0.04);
    if (S.rng() < cc) { crit = true; mul *= 1.75; }
  }
  const sunder = hasStatus(dst, 'sunder');
  const armor = (dst.stats?.armor ?? dst.armor ?? 0) * (sunder ? 1 - sunder.mag : 1);
  mul *= 100 / (100 + armor);
  if (!opts.dot) mul *= 0.9 + S.rng() * 0.2;
  const credit = creditOf(S, src);
  const pvp = isPvp(credit, dst);
  if (pvp) mul *= PVP_DAMAGE_MUL * (dst.match ? matchBlow(!!credit.bot, !!dst.bot) : 1);
  mul *= difficultyMul(credit, dst); // each player's chosen difficulty (shared/sim/records.js)
  let amount = Math.max(1, Math.round(opts.fixed ? base : base * mul)); // fixed: a finisher deals its named share, no more
  // A creature short of a guardian never takes a hero from full to nothing in one blow: the first mark is the lesson.
  if (src?.k === 'm' && dst.k === 'p' && src.role !== 'boss' && !src.own) amount = Math.min(amount, Math.max(1, Math.round(dst.mhp * BLOW_MAX)));
  // shields absorb first
  const sh = hasStatus(dst, 'shield');
  let absorbed = 0;
  if (sh && sh.pool > 0) {
    absorbed = Math.min(sh.pool, amount); sh.pool -= absorbed; amount -= absorbed;
    if (sh.pool <= 0) removeStatus(S, dst, 'shield');
  }
  if (dst.k === 'p' && src) { const kept = warded(S, src, dst, amount); absorbed += amount - kept; amount = kept; }
  // duels end at 1 HP: the opponent can never kill a duellist
  let duelWon = false;
  if (pvp && dst.duelLive && credit.duel === dst.duel && dst.hp - amount < 1) { amount = Math.max(0, Math.ceil(dst.hp) - 1); duelWon = true; }
  if (dst.phaseFloor) amount = Math.min(amount, Math.max(1, Math.ceil(dst.hp - dst.phaseFloor()))); // a guardian answers for every phase of its fight
  if (dst.mo) onStruck(S, dst, amount); // motion: a heavy blow throws a rider, any blow shuts a wing
  dst.hp -= amount;
  dst.combatUntil = S.t + 6000;
  if (pvp) onPvpDamage(S, credit, dst);
  if (src) {
    src.combatUntil = S.t + 6000;
    if (credit && credit !== src) credit.combatUntil = S.t + 6000;
    if (dst.threat) {
      dst.threat.set(src.id, (dst.threat.get(src.id) || 0) + amount + absorbed);
      if (credit && credit.k === 'p') dst.credit.set(credit.id, (dst.credit.get(credit.id) || 0) + amount);
      S.onMobDamaged(dst, src);
    }
  }
  const hit = { type: 'hit', src: src?.id ?? null, dst: dst.id, ability: abilityId, amount, crit, element: element ?? null, x: Math.round(dst.x * 100) / 100, y: Math.round((dst.y + (dst.headY ?? 1.6)) * 100) / 100, z: Math.round(dst.z * 100) / 100 };
  if (counter || opts.retaliation) hit.counter = true;
  if (contactAbility?.primedName) hit.primed = contactAbility.primedName;
  if (absorbed) hit.absorbed = absorbed;
  if (block < 1) hit.block = true;
  if (ward < .8) hit.ward = true; // plate, a link or a boss ward took most of it: the client shows that blow cyan
  // Names are not unique (Holy has two different Absolution effects).
  const tag = vow?.tag ?? opts.tag;
  if (tag || rx) hit.rx = [tag, rx].filter(Boolean).join(' · ');
  if (tag && !rx) hit.tag = true; // a hero's own rule spoke, not a reaction (prowess.js pays reactions only)
  if (matrix?.catalyst) hit.catalyst = matrix.catalyst;
  if (matrix?.mutation) hit.mutation = matrix.mutation;
  if (opts.dot) hit.dot = true;
  if (opts.kb && dst.k === 'p') hit.kb = opts.kb; // creature-sim: heavy strikes shove players (applied by the client)
  S.ev(hit, dst.x, dst.z);
  S.stats.hits++;
  // lifesteal / radiant healing
  if (src && src.alive && element === 'blood' && !opts.dot) heal(S, src, src, amount * 0.15);
  if (src && src.alive && element === 'light' && !opts.dot) {
    heal(S, src, src, amount * ELEMENT_STATUS.light[3]);
    if (src.k === 'p' && src.mp < src.mmp && !opts.followup) { src.mp = Math.min(src.mmp, src.mp + src.mmp * LIGHT_MANA); src.youDirty = true; }
  }
  if (duelWon) { dst.hp = Math.max(1, dst.hp); S.duelDefeat(dst, credit); return amount; }
  if (dst.hp <= 0) { dst.hp = 0; identityFell(S, dst); S.kill(dst, src, abilityId === 'lava' ? 'the molten ground' : ''); if (vow) identityLanded(S, src, dst, vow, amount); return amount; }
  if (vow) identityLanded(S, src, dst, vow, amount);
  if (opts.inflict) applyStatus(S, dst, opts.inflict[0], opts.inflict[1], opts.inflict[2] ?? 1, src); // creature-sim: a move's own status
  // on-hit element status
  let gale = 0;
  if (element && !opts.dot && !opts.noStatus) {
    const es = ELEMENT_STATUS[element];
    if (es && es[2] > 0 && S.rng() < es[1] * (opts.statusMul ?? 1)) {
      const [id, , dur, mag] = es;
      const kind = STATUSES[id].kind;
      if (id === 'stagger' && src) { // knockback
        gale = mag;
        applyStatus(S, dst, id, dur, 1, src);
      } else if (kind === 'dot') applyStatus(S, dst, id, dur, mag, src, Math.max(1, Math.round(amount * mag)));
      else applyStatus(S, dst, id, dur, mag, src);
      if (id === 'slow' && element === 'time' && src?.cds) { for (let i = 1; i < src.cds.length; i++) src.cds[i] = Math.max(S.t, src.cds[i] - 500); src.youDirty = true; }
    }
  }
  if (src?.alive && dst.k === 'm' && !opts.dot && (!opts.followup || abilityId === 'finisher')) knock(S, src, dst, amount, gale);
  return amount;
}

// ---------- ability shapes ----------
function forward(e) { return { x: Math.sin(e.ry), z: Math.cos(e.ry) }; }

function hostilesNear(S, src, x, z, r) {
  return S.grid.query(x, z, r + 4, [], (e) => e.alive && hostile(src, e) && e.k !== 'n');
}

/** Schedule a damage application (projectile travel, line sweep speed, zone delay). */
export function schedule(S, delaySec, item) {
  item.at = S.t + Math.max(0, delaySec) * 1000;
  S.delayed.push(item);
}

// ---------- projectiles ----------
// Bolts are simulated in flight instead of resolving as a timed hit. Each tick a bolt
// sweeps the segment it travelled and strikes the first hostile body it touches, so a
// target that sidesteps or dashes out of the path is missed, and a body standing in the
// path takes the shot. Locked bolts steer toward their target at a bounded turn rate.

/** Homing turn rates in rad/s. Player locks follow ordinary movement; enemy bolts can be sidestepped. */
export const BOLT_TURN = { player: 4.5, mob: 1.1 };
/** Extra contact radius in metres, so a bolt that grazes a body still connects. */
export const BOLT_GRACE = 0.25;
const BOLT_SUBSTEP = 0.05; // s; keeps homing stable when the server steps a long frame

/**
 * Launch a travelling bolt. Required: src, team, x, z, dx, dz (unit), speed (m/s), left (max
 * distance, m), r (bolt radius), amount, element, ability. Optional: home (entity id to steer
 * toward), turn (rad/s), only (strike nothing but this entity while it lives), opts.
 */
export function launchBolt(S, bolt) {
  bolt.kind = 'bolt';
  bolt.at = S.t;
  bolt.lastT = S.t;
  S.delayed.push(bolt);
  return bolt;
}

function boltCanHit(S, src, it, e) {
  if (!e?.alive || e.k === 'n' || e.id === it.src) return false;
  if (it.only && e.id !== it.only) return false;
  if (src) return hostile(src, e);
  // A disconnected caster keeps its launch allegiance: never an ally or a neutral.
  return it.team != null && e.team !== it.team && e.team !== 0;
}

/** First body touched along (ax,az)->(bx,bz): returns [entity, u in 0..1] or null. */
function boltContact(S, src, it, ax, az, bx, bz) {
  const sx = bx - ax, sz = bz - az;
  const len2 = sx * sx + sz * sz;
  const reach = Math.sqrt(len2) / 2 + it.r + BOLT_GRACE + 4;
  const list = S.grid.query((ax + bx) / 2, (az + bz) / 2, reach, [], (e) => boltCanHit(S, src, it, e));
  let best = null, bestU = Infinity;
  for (const e of list) {
    if (!boltCanHit(S, src, it, e)) continue;
    const R = it.r + (e.radius ?? 0.5) + BOLT_GRACE;
    const fx = ax - e.x, fz = az - e.z;
    const c = fx * fx + fz * fz - R * R;
    let u;
    if (c <= 0) u = 0; // already overlapping at the start of the step
    else {
      if (len2 < 1e-9) continue;
      const b = fx * sx + fz * sz;
      const disc = b * b - len2 * c;
      if (disc < 0) continue;
      u = (-b - Math.sqrt(disc)) / len2;
      if (u < 0 || u > 1) continue;
    }
    if (u < bestU) { bestU = u; best = e; }
  }
  return best ? [best, bestU] : null;
}

/** Advance one bolt to S.t. Returns true while it is still in flight. */
function stepBolt(S, it, src) {
  let elapsed = (S.t - it.lastT) / 1000;
  it.lastT = S.t;
  while (elapsed > 1e-6) {
    const h = Math.min(BOLT_SUBSTEP, elapsed);
    elapsed -= h;
    if (it.home) {
      const tgt = S.ents.get(it.home);
      if (tgt?.alive) {
        const want = Math.atan2(tgt.x - it.x, tgt.z - it.z);
        const cur = Math.atan2(it.dx, it.dz);
        let diff = want - cur;
        diff -= Math.round(diff / (2 * Math.PI)) * 2 * Math.PI;
        const turn = it.turn ?? 0;
        const a = cur + clamp(diff, -turn * h, turn * h);
        it.dx = Math.sin(a); it.dz = Math.cos(a);
      } else {
        it.home = null; // the lock is gone: fly straight and strike whatever lies ahead
        it.only = null;
      }
    }
    const step = Math.min(it.speed * h, it.left);
    const ex = it.x + it.dx * step, ez = it.z + it.dz * step;
    const contact = boltContact(S, src, it, it.x, it.z, ex, ez), far = contact ? contact[1] : 1;
    if (screened(S, src, it, it.x, it.z, it.x + (ex - it.x) * far, it.z + (ez - it.z) * far)) return false;
    sweep(S, src, it.x, it.z, it.x + (ex - it.x) * far, it.z + (ez - it.z) * far, it.r, forceOf(src, it.amount), it.element, it.ability, it.struck ??= new Set());
    if (contact) {
      const [dst, u] = contact;
      it.x += it.dx * step * u; it.z += it.dz * step * u;
      dealDamage(S, src, dst, it.amount, it.element, it.ability, it.opts);
      return false;
    }
    it.x = ex; it.z = ez; it.left -= step;
    if (it.left <= 1e-6) {
      // An enemy bolt that a player outmanoeuvred opens the same counter window as a dodged claw.
      const locked = it.lock ? S.ents.get(it.lock) : null;
      if (src && locked?.alive && locked.k === 'p' && it.team === TEAM_MOB) {
        src.counterOpening = { player: locked.id, until: S.t + 1600 };
        S.ev({ type: 'opening', src: src.id, dst: locked.id }, src.x, src.z);
      }
      return false;
    }
  }
  return true;
}

export function processDelayed(S) {
  const d = S.delayed;
  for (let i = d.length - 1; i >= 0; i--) {
    const it = d[i];
    if (it.at > S.t) continue;
    const src = S.ents.get(it.src) ?? null;
    // Enemy windups cannot survive a death, leash reset, or despawn. World hazards
    // and already-launched player projectiles retain their existing semantics.
    const dropped = !it.world && it.team === TEAM_MOB && (!src?.alive || src.state === 'return');
    if (it.kind === 'bolt' && !dropped && stepBolt(S, it, src)) continue;
    d[i] = d[d.length - 1]; d.pop();
    if (dropped || it.kind === 'bolt') continue;
    if (it.kind === 'volley') {
      if (src?.alive) launchBolt(S, it.bolt);
    } else if (it.kind === 'hit') {
      if (it.strike && src && !isStunned(src)) fan(S, src, it.strike, it.dir, it.strike.reach, Math.cos(it.strike.halfAngle), forceOf(src, it.amount), it.element, it.ability);
      const dst = S.ents.get(it.dst);
      if (!dst?.alive) continue;
      if (it.strike) {
        if (!src || !hostile(src, dst) || isStunned(src)) continue;
        const { x, z, reach, halfAngle } = it.strike;
        const dx = dst.x - x, dz = dst.z - z;
        const distance = Math.hypot(dx, dz);
        if (distance > reach || dx * it.dir.x + dz * it.dir.z < distance * Math.cos(halfAngle) || outOfReach(src, dst)) {
          if (dst.k === 'p') {
            src.counterOpening = { player: dst.id, until: S.t + 1600 };
            S.ev({ type: 'opening', src: src.id, dst: dst.id }, src.x, src.z);
          }
          continue;
        }
      }
      if (it.reach != null && (!src || Math.hypot(dst.x - src.x, dst.z - src.z) > it.reach)) continue;
      // Sweeps occupy a corridor, not a homing lock. A target that sidesteps
      // during travel must be able to avoid the hit on the authoritative server.
      if (it.corridor) {
        const { x, z, ex, ez, radius } = it.corridor;
        if (segDist2(dst.x, dst.z, x, z, ex, ez) > (radius + (dst.radius ?? 0.5)) ** 2) continue;
      }
      // A disconnected caster cannot turn a projectile into unattributed damage
      // against a former ally. Keep team allegiance with launched attacks.
      if (!src && it.team != null && (dst.team === it.team || dst.team === 0)) continue;
      dealDamage(S, src, dst, it.amount, it.element, it.ability, it.opts);
    } else if (it.kind === 'area') {
      areaDamage(S, src, it, it.x, it.z, it.r);
    } else if (it.kind === 'call') {
      it.fn(S, src, it); // creature-sim: telegraphed moves (moves.js)
    } else if (it.kind === 'zonetick') {
      areaDamage(S, src, it, it.x, it.z, it.r);
      if (--it.left > 0) schedule(S, 1, it);
    }
  }
}

/** Damage every hostile of `src` (or, for world hazards, every non-npc) within r of (x,z). */
export function areaDamage(S, src, it, x, z, r) {
  const team = it.team ?? src?.team;
  if (!it.world && src == null && team == null) return;
  blast(S, it.world ? null : src, x, z, r, forceOf(it.world ? null : src, it.amount), it.element, it.ability);
  const list = S.grid.query(x, z, r + 4, [], (e) => e.alive && e.k !== 'n' && e.k !== 'o' && (it.world ? true : src ? hostile(src, e) : e.team !== team && e.team !== 0));
  let n = 0;
  for (const e of list) {
    const rr = r + (e.radius ?? 0.5);
    if ((e.x - x) ** 2 + (e.z - z) ** 2 > rr * rr) continue;
    dealDamage(S, it.world ? null : src, e, it.amount, it.element, it.ability, it.opts);
    if (++n >= (it.max ?? 12)) break;
  }
}

/**
 * Resolve an ability for a caster. `ab` is a hotbar entry (shape, range, radius, damage, speed,
 * element). Returns the effective aim/dir for the cast event.
 */
export function resolveAbility(S, c, ab, slot, aim, dir, target) {
  const shape = ab.shape;
  const el = elementOf(ab, c); // ultimates: one resolver for element (shared/ability-elements.js)
  if (slot && c.k === 'p' && !artAt(S, c, el, aim, target)) atWork(S, c, el, aim, target); // a yard in trouble first (regional.js); before the blow lands: work it was meant for is not also struck
  const cast = identityCast(S, c, ab, slot); // the hero's rule: stored force, answers, coats of crystal
  const base = ab.damage * (cast?.mul ?? 1), first = cast ? { cast } : undefined;
  let d = dir;
  if (target && target !== c) {
    const dx = target.x - c.x, dz = target.z - c.z, l = Math.hypot(dx, dz);
    if (l > 0.01 && (!d || shape === 'melee' || shape === 'projectile')) d = { x: dx / l, z: dz / l };
  }
  if (!d && aim) { const dx = aim.x - c.x, dz = aim.z - c.z, l = Math.hypot(dx, dz); if (l > 0.5) d = { x: dx / l, z: dz / l }; }
  if (!d) d = forward(c);
  if (Math.abs(d.x) + Math.abs(d.z) > 0.01) c.ry = Math.atan2(d.x, d.z);
  const ult = slot === 5;
  const range = ab.range ?? 10;

  const stance = hasStatus(c, 'stance');
  if (stance && stance.until > S.t && ab.family !== 'stance' && ++stance.beat % 3 === 0) {
    schedule(S, 0, { kind:'area', src:c.id, team:c.team, x:c.x, z:c.z, r:4,
      amount:stance.power, element:stance.element, ability:stance.ability, max:6 });
  }
  const repeat = ab.family === 'weave' ? 3 : ab.family === 'worldshape' ? 4 : ab.repeat ?? 1;
  const interval = ab.interval ?? 1;
  // Multiple strikes share the slot budget. Later pulses have a small reward
  // for keeping the target inside the area and cannot chain status effects.
  const portion = repeat === 1 ? base : base * 1.25 / repeat;
  const followup = { followup:true, noStatus:true, noCrit:true };

  if (ab.form === 'thrust' || ab.form === 'deploy') resolveWeaponBasic(S, c, ab, d, target, el); // arsenal-sim: weapon-class forms
  else if (shape === 'melee') {
    const R = range + 0.8;
    fan(S, c, c, d, R, ab.arcCos ?? 0.34, forceOf(c, base), el, ab.id);
    const list = hostilesNear(S, c, c.x, c.z, R + 2);
    const hits = [];
    for (const e of list) {
      const dx = e.x - c.x, dz = e.z - c.z, l = Math.hypot(dx, dz);
      const reach = R + (e.radius ?? 0.5);
      if (l > reach || outOfReach(c, e)) continue; // creature-sim: a blade does not reach a flier
      if (e !== target && l > 0.8 && (dx * d.x + dz * d.z) / l < (ab.arcCos ?? 0.34)) continue; // ~140 deg arc, or the weapon class's
      hits.push([e, l]);
    }
    hits.sort((a, b) => (a[0] === target ? -1 : b[0] === target ? 1 : a[1] - b[1]));
    const max = ab.targets ?? (ab.kind === 'basic' ? 2 : 4);
    for (let i = 0; i < hits.length && i < max; i++) dealDamage(S, c, hits[i][0], base * (i === 0 ? 1 : ab.falloff ?? 0.7), el, ab.id, { statusMul: ab.statusMul ?? (ab.kind === 'basic' ? 0.5 : 1) });
  } else if (shape === 'projectile') {
    const speed = ab.speed || 34;
    const lock = target && target.alive && hostile(c, target) && Math.hypot(target.x - c.x, target.z - c.z) <= range + 6 ? target : null;
    // A locked bolt flies a little past its target so it can chase a short step; a free shot flies its range.
    const past = ab.form === 'thrown' ? 2 : 6; // a thrown weapon drops soon after its mark
    const left = lock ? Math.min(range + past, Math.hypot(lock.x - c.x, lock.z - c.z) + past) : range;
    const bolt = {
      src: c.id, team: c.team, x: c.x, z: c.z, dx: d.x, dz: d.z, speed, left,
      r: ab.radius ?? 0.6, amount: portion, element: el, ability: ab.id,
      home: lock?.id ?? null, lock: lock?.id ?? null, only: lock?.id ?? null, turn: ab.turn ?? BOLT_TURN.player,
      opts: { statusMul: ab.statusMul ?? (ab.kind === 'basic' ? 0.5 : 1), ...first },
    };
    for (let i = 1; i < repeat; i++) schedule(S, interval * i, {
      kind:'volley', src:c.id, team:c.team, bolt:{ ...bolt, opts:followup },
    });
    launchBolt(S, bolt);
  } else if (shape === 'line') {
    const len = range, r = Math.max(0.8, ab.radius ?? 1);
    const ex = c.x + d.x * len, ez = c.z + d.z * len;
    sweep(S, c, c.x, c.z, ex, ez, r, forceOf(c, base), el, ab.id);
    const list = hostilesNear(S, c, (c.x + ex) / 2, (c.z + ez) / 2, len / 2 + r + 2);
    let n = 0;
    for (const e of list) {
      const rr = r + (e.radius ?? 0.5);
      if (segDist2(e.x, e.z, c.x, c.z, ex, ez) > rr * rr) continue;
      const t = Math.max(0, (e.x - c.x) * d.x + (e.z - c.z) * d.z);
      for (let i = 0; i < repeat; i++) schedule(S, i * interval + (ab.speed ? Math.min(1, t / ab.speed) : 0), {
        kind: 'hit', src: c.id, team: c.team, dst: e.id, opts: i ? followup : first, amount: portion, element: el, ability: ab.id, corridor: { x: c.x, z: c.z, ex, ez, radius: r } });
      if (++n >= 8) break;
    }
  } else if (shape === 'zone') {
    let px, pz;
    if (aim) { px = aim.x; pz = aim.z; } else if (target && target !== c) { px = target.x; pz = target.z; } else { px = c.x + d.x * range * 0.6; pz = c.z + d.z * range * 0.6; }
    const dx = px - c.x, dz = pz - c.z, l = Math.hypot(dx, dz);
    if (l > range) { px = c.x + (dx / l) * range; pz = c.z + (dz / l) * range; }
    aim = { x: px, y: S.groundY(px, pz), z: pz };
    const r = Math.max(1.5, ab.radius ?? 3);
    const delay = ab.speed ? Math.min(1, Math.min(l, range) / ab.speed) : 0.25;
    for (let i = 0; i < repeat; i++) schedule(S, delay + i * interval, {
      kind: 'area', src: c.id, team: c.team, x: px, z: pz, r, opts: i ? { ...followup, domain:ab.family === 'worldshape' } : first, amount: portion, element: el, ability: ab.id, max: 12 });
    if (ult) schedule(S, delay + 1, { kind: 'zonetick', src: c.id, team: c.team, x: px, z: pz, r, amount: base * 0.3, element: el, ability: ab.id, left: 3, opts: { noCrit: true, statusMul: 0.6, followup: !!ab.family } });
  } else if (shape === 'self') {
    if (ab.family === 'stance' || ab.family === 'counter') {
      const guard = ab.family === 'counter';
      applyStatus(S, c, ab.family, guard ? 2 : 8, guard ? .5 : .12, c);
      Object.assign(hasStatus(c, ab.family), {
        beat:0, element:el, ability:ab.id, power:Math.round((ult ? 95 : 64) * (guard ? 1 : .55)),
      });
    } else if (ab.healing) {
      heal(S, c, c, c.mhp * (ult ? .16 : .08));
      applyStatus(S, c, 'regen', 3, 0, c, Math.max(1, Math.round(c.mhp * .02)));
    } else {
      const buffs = SELF_BUFF[el] ?? SELF_BUFF.default;
      for (const [id, dur, mag] of buffs) {
        applyStatus(S, c, id, dur, mag, c, id === 'regen' ? Math.max(1, Math.round(c.mhp * mag)) : 0);
        if (id === 'shield') { const s = hasStatus(c, 'shield'); if (s) s.pool = Math.round(c.mhp * mag + base); }
      }
      if (base > 0) schedule(S, 0.1, { kind: 'area', src: c.id, team: c.team, x: c.x, z: c.z, r: Math.max(4, ab.radius || 0), amount: base * 0.5, element: el, ability: ab.id, max: 8 });
    }
  } else if (shape === 'summon') {
    S.spawnPet(c, ab, d);
  }
  moveCaster(S, c, ab, aim, d); // motion: blinks, dashes and leaps carry the caster (CASTER_MOVES)
  return { aim: aim ?? { x: c.x + d.x * Math.min(range, 12), y: c.y, z: c.z + d.z * Math.min(range, 12) }, dir: d };
}
