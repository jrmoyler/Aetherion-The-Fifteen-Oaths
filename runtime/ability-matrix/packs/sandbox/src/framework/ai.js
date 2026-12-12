/**
 * Ability AI — utility-based ability selection for any caster.
 *
 * One brain for a humanoid mage, a creature, a vehicle, a turret building, a
 * card in a card game, a civilization in a 4X or an environmental hazard, in
 * real-time or turn-based play. It reads only CompiledAbility data (see
 * schema.js) and a plain snapshot of the world, so it runs in node.
 *
 *   for every (ability, candidate target):
 *     gates      eligible · inRange · affordability(0 = can't pay) · cooldownReady · canCast
 *     values     expectedValue, areaValue, healNeed, selfPreservation, controlValue,
 *                comboValue, setupValue, threat, structure       (0 = doesn't apply)
 *     modifiers  affordability, friendlyFire, compatibility, castTimeRisk (1 = no penalty)
 *     score  =  Σ w·value  ×  Π (1 − w·(1 − modifier))      (0 when any gate fails)
 *
 * Profiles are weight presets; difficulty adds seeded noise, a top-K pick and
 * how much the brain "sees" elemental reactions. Everything is deterministic
 * for a given seed and ctx: the PRNG is re-seeded from (seed, self.id, time).
 */
import { rng, hash32 } from './schema.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';
import { STATUS_OF, ELEMENT_OF_STATUS } from '../combat/ucsm/ontology.js';

// ---------------------------------------------------------------- vocabulary

/** Statuses that mean "this unit is already locked down". */
const HARD_CONTROL = new Set(['stunned', 'frozen', 'suppressed', 'orbiting']);
const SOFT_CONTROL = new Set(['slowed', 'chilled', 'rooted', 'entangled', 'heavy', 'delayed', 'staggered', 'blinded']);
const CONTROL_STATUSES = new Set([...HARD_CONTROL, ...SOFT_CONTROL]);
const HELPFUL_STATUSES = new Set(['warded', 'fortified', 'intercepted', 'regrowing', 'cleansed', 'hasted', 'shielded', 'amplified', 'momentum']);
const ESCAPE_TAGS = ['escape', 'blink', 'teleport', 'dash', 'retreat', 'stealth', 'evade'];
const STRUCTURE_KINDS = new Set(['building', 'vehicle']);

const HARMFUL_OPS = new Set(['damage', 'stun', 'slow', 'knockback', 'pull']);
const HELPFUL_OPS = new Set(['heal', 'shield', 'haste', 'cleanse']);

// ---------------------------------------------------------------- presets

/**
 * Weight presets. Value weights scale benefit; modifier weights scale how hard
 * a penalty bites (0 = ignore it, 1 = full). Params: `reserve` (fraction of a
 * resource pool to keep), `healThreshold` (ally health fraction that counts as
 * hurt), `lowHealth` (own health fraction that triggers self-preservation).
 */
export const PROFILES = Object.freeze({
  balanced: Object.freeze({
    expectedValue: 1, areaValue: 0.6, healNeed: 1, selfPreservation: 1, controlValue: 0.6,
    comboValue: 0.6, setupValue: 0.4, threat: 0.3, structure: 0,
    affordability: 1, friendlyFire: 1, compatibility: 1, castTimeRisk: 1, roleFit: 0.45,
    reserve: 0.15, healThreshold: 0.6, lowHealth: 0.35
  }),
  aggressive: Object.freeze({
    expectedValue: 1.4, areaValue: 0.7, healNeed: 0.5, selfPreservation: 0.5, controlValue: 0.4,
    comboValue: 1, setupValue: 0.3, threat: 0.5, structure: 0,
    affordability: 0.6, friendlyFire: 0.7, compatibility: 1, castTimeRisk: 0.5, roleFit: 0.35,
    reserve: 0.05, healThreshold: 0.4, lowHealth: 0.2
  }),
  defensive: Object.freeze({
    expectedValue: 0.7, areaValue: 0.5, healNeed: 1.3, selfPreservation: 1.6, controlValue: 0.8,
    comboValue: 0.6, setupValue: 0.3, threat: 0.3, structure: 0,
    affordability: 1, friendlyFire: 1, compatibility: 1, castTimeRisk: 1, roleFit: 0.45,
    reserve: 0.3, healThreshold: 0.7, lowHealth: 0.5
  }),
  support: Object.freeze({
    expectedValue: 0.5, areaValue: 0.5, healNeed: 1.8, selfPreservation: 1, controlValue: 0.6,
    comboValue: 0.6, setupValue: 0.5, threat: 0.3, structure: 0,
    affordability: 1, friendlyFire: 1, compatibility: 1, castTimeRisk: 1, roleFit: 0.45,
    reserve: 0.2, healThreshold: 0.8, lowHealth: 0.35
  }),
  controller: Object.freeze({
    expectedValue: 0.7, areaValue: 0.6, healNeed: 0.8, selfPreservation: 1, controlValue: 1.6,
    comboValue: 1.2, setupValue: 0.8, threat: 0.5, structure: 0,
    affordability: 1, friendlyFire: 1, compatibility: 1, castTimeRisk: 1, roleFit: 0.45,
    reserve: 0.15, healThreshold: 0.6, lowHealth: 0.35
  }),
  siege: Object.freeze({
    expectedValue: 0.8, areaValue: 1.6, healNeed: 0.3, selfPreservation: 0.4, controlValue: 0.3,
    comboValue: 0.6, setupValue: 0.2, threat: 0.2, structure: 0.8,
    affordability: 0.8, friendlyFire: 1, compatibility: 0.8, castTimeRisk: 0.2, roleFit: 0.25,
    reserve: 0.05, healThreshold: 0.5, lowHealth: 0.2
  })
});

/**
 * noise: ± fraction each score is jittered; topK: how many of the best rows
 * the pick is drawn from; comboAwareness: scales combo/setup values (an
 * apprentice mostly misses reactions); lookahead: planTurn search breadth
 * (0 = greedy, no setup→payoff planning).
 */
export const DIFFICULTIES = Object.freeze({
  apprentice: Object.freeze({ id: 'apprentice', noise: 0.35, topK: 3, comboAwareness: 0.15, lookahead: 0 }),
  adept: Object.freeze({ id: 'adept', noise: 0.08, topK: 2, comboAwareness: 0.7, lookahead: 4 }),
  archmage: Object.freeze({ id: 'archmage', noise: 0, topK: 1, comboAwareness: 1, lookahead: 8 })
});

const VALUE_KEYS = ['expectedValue', 'areaValue', 'healNeed', 'selfPreservation', 'controlValue', 'comboValue', 'setupValue', 'threat', 'structure', 'roleFit'];
const MODIFIER_KEYS = ['affordability', 'friendlyFire', 'compatibility', 'castTimeRisk'];
const GATE_KEYS = ['eligible', 'inRange', 'cooldownReady', 'conditionReady'];

/** Below this a row means "hold / reposition" and choose() returns null. */
export const MIN_SCORE = 0.05;

// ---------------------------------------------------------------- geometry & helpers

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const r2 = (n) => Math.round(n * 100) / 100;

function vec(p) {
  if (!p) return [0, 0, 0];
  if (Array.isArray(p)) return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0];
  return [p.x ?? 0, p.y ?? 0, p.z ?? 0];
}
const euclid = (a, b) => {
  const [ax, ay, az] = vec(a);
  const [bx, by, bz] = vec(b);
  return Math.hypot(ax - bx, ay - by, az - bz);
};
const dist = (ctx, a, b) => (ctx.distance ? ctx.distance(vec(a), vec(b)) : euclid(a, b));

function centroid(points) {
  const s = [0, 0, 0];
  for (const p of points) { const v = vec(p); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; }
  return s.map((x) => x / Math.max(1, points.length));
}

/** Distance from point p to segment a→b. */
function segDist(p, a, b) {
  const [px, py, pz] = vec(p); const [ax, ay, az] = vec(a); const [bx, by, bz] = vec(b);
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t), pz - (az + dz * t));
}

const statusIds = (u) => (u?.statuses ?? []).map((s) => (typeof s === 'string' ? s : s?.id ?? s?.tag ?? s?.status)).filter(Boolean);
const hpFrac = (u) => clamp01((u?.health ?? 1) / Math.max(1e-6, u?.maxHealth ?? u?.health ?? 1));
const elementsOf = (a) => (a.elements?.length ? a.elements : [a.element]).filter(Boolean);
const opsOf = (a) => (a.effects ?? []).map((e) => e.op);

/** estimate with a fallback computed from effects, so hand-made abilities work too. */
function est(a) {
  if (a.estimate) return a.estimate;
  let damage = 0, heal = 0, control = 0;
  for (const fx of a.effects ?? []) {
    if (fx.op === 'damage') damage += fx.amount ?? 0;
    else if (fx.op === 'heal' || fx.op === 'shield') heal += fx.amount ?? 0;
    else if (fx.op === 'stun' || fx.op === 'slow' || fx.op === 'knockback' || fx.op === 'pull') control += fx.duration ?? 1;
  }
  return { damage, heal, control, dps: damage / Math.max(a.cooldown ?? 1, a.castTime ?? 0, 0.1), area: Math.PI * (a.radius ?? 0) ** 2, power: damage + heal + control * 10 };
}

/** Statuses an ability leaves on what it hits: its element's status plus explicit status ops. */
function statusesLeft(a) {
  const out = new Set();
  const s = STATUS_OF[a.element];
  if (s) out.add(s);
  for (const fx of a.effects ?? []) {
    if (fx.op === 'status' && fx.status) out.add(fx.status);
    if (fx.op === 'stun') out.add('stunned');
    if (fx.op === 'slow') out.add('slowed');
  }
  return [...out];
}

/** What kind of help/harm an ability carries. */
export function classify(a) {
  const ops = opsOf(a);
  const e = est(a);
  const statusOps = (a.effects ?? []).filter((fx) => fx.op === 'status' && fx.status);
  const harmful = e.damage > 0 || ops.some((o) => HARMFUL_OPS.has(o)) || statusOps.some((fx) => !HELPFUL_STATUSES.has(fx.status));
  const helpful = e.heal > 0 || ops.some((o) => HELPFUL_OPS.has(o)) || statusOps.some((fx) => HELPFUL_STATUSES.has(fx.status));
  const control = e.control > 0 || ops.some((o) => o === 'stun' || o === 'slow' || o === 'knockback' || o === 'pull') || statusOps.some((fx) => CONTROL_STATUSES.has(fx.status));
  const stuns = ops.includes('stun') || statusOps.some((fx) => HARD_CONTROL.has(fx.status));
  const escape = (a.tags ?? []).some((t) => ESCAPE_TAGS.includes(t)) || (a.targeting === 'self' && ops.includes('haste'));
  let side;
  if (a.targeting === 'self') side = 'self';
  else if (a.targeting === 'ally' || a.targeting === 'all-allies') side = 'allies';
  else if (a.targeting === 'enemy' || a.targeting === 'all-enemies') side = 'enemies';
  else side = harmful ? 'enemies' : 'allies';
  return { harmful, helpful, control, stuns, escape, side };
}

function unitPower(u) {
  if (Number.isFinite(u.power)) return u.power;
  if (Number.isFinite(u.threat)) return u.threat;
  if (Array.isArray(u.abilities) && u.abilities.length) return u.abilities.reduce((s, a) => s + (est(a).power ?? 0), 0);
  return u.maxHealth ?? u.health ?? 1;
}

// ---------------------------------------------------------------- candidates

/**
 * Candidate targets for one ability. Each is
 * `{ kind: 'self'|'unit'|'point'|'direction'|'all'|'random', id?, position?, direction? }`.
 */
export function candidateTargets(ability, ctx) {
  const self = ctx.self;
  const cls = classify(ability);
  const friends = [self, ...(ctx.allies ?? [])];
  const foes = ctx.enemies ?? [];
  const t = ability.targeting;
  const pool = cls.side === 'enemies' ? foes : friends;
  if (t === 'self' || ability.delivery === 'self' || ability.delivery === 'aura') {
    return [{ kind: 'self', id: self.id, position: vec(self.position) }];
  }
  if (t === 'all-enemies' || t === 'all-allies' || ability.delivery === 'global') {
    return [{ kind: 'all', side: t === 'all-allies' || (t !== 'all-enemies' && cls.side !== 'enemies') ? 'allies' : 'enemies' }];
  }
  if (t === 'random') return [{ kind: 'random', side: cls.side === 'enemies' ? 'enemies' : 'allies' }];
  if (t === 'direction') {
    return pool.filter((u) => u !== self).map((u) => {
      const [sx, sy, sz] = vec(self.position); const [ux, uy, uz] = vec(u.position);
      const d = Math.hypot(ux - sx, uy - sy, uz - sz) || 1;
      return { kind: 'direction', id: u.id, position: [ux, uy, uz], direction: [(ux - sx) / d, (uy - sy) / d, (uz - sz) / d] };
    });
  }
  if (t === 'point' || t === 'area') {
    const out = [];
    const seen = new Set();
    const add = (p, id) => {
      const key = p.map((x) => x.toFixed(2)).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ kind: 'point', position: p, ...(id ? { id } : {}) });
    };
    const capped = pool.slice(0, 16);
    for (const u of capped) add(vec(u.position), u.id);
    const reach = Math.max(ability.radius ?? 0, 0.5) * 2;
    if ((ability.radius ?? 0) > 0) {
      for (const u of capped) {
        const near = capped.filter((v) => dist(ctx, v.position, u.position) <= reach);
        if (near.length > 1) add(centroid(near.map((v) => v.position)));
      }
    }
    return out;
  }
  // unit / enemy / ally
  return pool.map((u) => ({ kind: 'unit', id: u.id, position: vec(u.position) }));
}

/** Where the cast actually lands (point targets clamp to the ability's reach). */
function aimPoint(ability, cand, ctx) {
  if (cand.kind !== 'point') return cand.position;
  const s = vec(ctx.self.position);
  const d = dist(ctx, s, cand.position);
  const range = ability.range ?? 0;
  if (d <= range || d === 0) return cand.position;
  const k = range / d;
  const p = vec(cand.position);
  return [s[0] + (p[0] - s[0]) * k, s[1] + (p[1] - s[1]) * k, s[2] + (p[2] - s[2]) * k];
}

/** Which units a cast at this candidate would touch: { enemies:[], allies:[] } (allies include self). */
export function unitsHit(ability, cand, ctx) {
  const self = ctx.self;
  const friends = [self, ...(ctx.allies ?? [])];
  const foes = ctx.enemies ?? [];
  const all = [...foes.map((u) => ['e', u]), ...friends.map((u) => ['a', u])];
  const radius = ability.radius ?? 0;
  const split = (list) => ({ enemies: list.filter(([s]) => s === 'e').map(([, u]) => u), allies: list.filter(([s]) => s === 'a').map(([, u]) => u) });
  const byId = (id) => all.find(([, u]) => u.id === id);

  if (cand.kind === 'all') return cand.side === 'allies' ? { enemies: [], allies: friends } : { enemies: foes, allies: [] };
  if (cand.kind === 'random') {
    const pool = cand.side === 'allies' ? friends : foes.filter((u) => dist(ctx, self.position, u.position) <= (ability.range ?? Infinity));
    return cand.side === 'allies' ? { enemies: [], allies: pool } : { enemies: pool, allies: [] };
  }
  if (cand.kind === 'self') {
    if (radius <= 0) return { enemies: [], allies: [self] };
    // A nova / aura centred on the caster never hits the caster itself when hostile.
    const cls = classify(ability);
    const near = all.filter(([, u]) => dist(ctx, u.position, self.position) <= radius && !(cls.harmful && u === self));
    return split(near);
  }
  if (cand.kind === 'direction' || ability.delivery === 'line') {
    const s = vec(self.position);
    const dir = cand.direction ?? (() => {
      const p = vec(cand.position); const d = euclid(s, p) || 1;
      return [(p[0] - s[0]) / d, (p[1] - s[1]) / d, (p[2] - s[2]) / d];
    })();
    if (ability.delivery === 'line' || ability.behavior === 'piercing') {
      const range = ability.range ?? 0;
      const end = [s[0] + dir[0] * range, s[1] + dir[1] * range, s[2] + dir[2] * range];
      const width = Math.max(radius, 1);
      return split(all.filter(([, u]) => u !== self && segDist(u.position, s, end) <= width));
    }
    // projectile: the first thing it meets is the aimed unit (plus splash)
  }
  if (ability.delivery === 'chain' && cand.id) {
    const first = byId(cand.id);
    if (!first) return { enemies: [], allies: [] };
    const hop = radius > 0 ? radius : 5;
    const chain = [first];
    const sameSide = all.filter(([s]) => s === first[0]);
    while (chain.length < 4) {
      const last = chain[chain.length - 1][1];
      const next = sameSide.filter((e) => !chain.includes(e) && e[1] !== self)
        .map((e) => [e, dist(ctx, e[1].position, last.position)]).filter(([, d]) => d <= hop)
        .sort((x, y) => x[1] - y[1] || String(x[0][1].id).localeCompare(String(y[0][1].id)))[0];
      if (!next) break;
      chain.push(next[0]);
    }
    return split(chain);
  }
  const at = aimPoint(ability, cand, ctx);
  if (radius > 0) return split(all.filter(([, u]) => dist(ctx, u.position, at) <= radius));
  if (cand.id) {
    const hit = byId(cand.id);
    return hit ? split([hit]) : { enemies: [], allies: [] };
  }
  return { enemies: [], allies: [] };
}

// ---------------------------------------------------------------- considerations

/**
 * `c` is an evaluation record built by `evaluate()`:
 * { ability, cls, est, cand, aim, hits:{enemies,allies}, ctx, self, profile, difficulty, maxPower }.
 * Every consideration is pure: (c) -> { value: 0..1, reason }.
 */
const R = (value, reason) => ({ value: clamp01(value), reason });

function reactionsOn(ability, unit) {
  const out = [];
  for (const status of statusIds(unit)) {
    const first = ELEMENT_OF_STATUS[status];
    if (!first) continue;
    for (const el of elementsOf(ability)) {
      try { out.push({ status, ...resolvePair(first, el) }); } catch { /* unknown element: no reaction */ }
    }
  }
  return out;
}

const reactionValue = (r) => (r.tier === TIER.AUTHORED ? clamp01(r.intensity / 1.25) : r.tier === TIER.RULE ? 0.6 : 0);

export const CONSIDERATIONS = Object.freeze({
  /** Gate: the caster's kind may cast this ability. */
  eligible(c) {
    const kinds = c.ability.casters;
    if (Array.isArray(kinds) && kinds.length && c.self.kind && !kinds.includes(c.self.kind)) return R(0, `${c.self.kind} cannot cast this`);
    return R(1, 'eligible');
  },

  /** Gate: distance vs range, honouring area/line/zone geometry. */
  inRange(c) {
    const { ability, cand, ctx, hits, cls } = c;
    if (cand.kind === 'all' || cand.kind === 'self') return R(1, cand.kind === 'self' ? 'self-cast' : 'global reach');
    const intended = cls.side === 'enemies' ? hits.enemies : hits.allies;
    if (cand.kind === 'random') return intended.length ? R(1, `${intended.length} in reach`) : R(0, 'nothing in reach');
    const d = dist(ctx, ctx.self.position, cand.position);
    const range = ability.range ?? 0;
    if (cand.kind === 'point') {
      if (!intended.length) return R(0, `nothing inside radius at ${r2(d)}m (reach ${range})`);
      return R(1, d > range ? `clamped to reach ${range}, ${intended.length} inside` : `point at ${r2(d)}m`);
    }
    if (cand.kind === 'direction' && (ability.delivery === 'line' || ability.behavior === 'piercing')) {
      return intended.length ? R(1, `line covers ${intended.length}`) : R(0, 'line misses');
    }
    if (cand.id === ctx.self.id) return R(1, 'self');
    return d <= range + 0.5 ? R(1, `${r2(d)}m ≤ ${range}`) : R(0, `out of range ${r2(d)}m > ${range}`);
  },

  /** Gate + modifier: can pay the cost, keeping the profile's reserve. */
  affordability(c) {
    const { ability, self, profile } = c;
    const cost = ability.cost ?? { resource: 'none', amount: 0 };
    if (!cost.amount || cost.resource === 'none') return R(1, 'free');
    const res = cost.resource;
    const pool = res === 'health' ? (self.health ?? 0) : (self.resources?.[res] ?? 0);
    const max = res === 'health' ? (self.maxHealth ?? pool) : (self.maxResources?.[res] ?? self.resources?.[`${res}Max`] ?? Math.max(pool, cost.amount));
    if (res === 'health' ? pool <= cost.amount : pool < cost.amount) return R(0, `cannot afford ${cost.amount} ${res} (have ${pool})`);
    const after = (pool - cost.amount) / Math.max(1e-6, max);
    const reserve = profile.reserve ?? 0.15;
    let v = 1 - 0.3 * (cost.amount / Math.max(1e-6, pool));
    if (after < reserve) v *= 0.5 + 0.5 * (after / reserve);
    return R(v, `${cost.amount} ${res} of ${pool}${after < reserve ? ' (dips into reserve)' : ''}`);
  },

  /** Gate: off cooldown (seconds in realtime, turns in turn mode). */
  cooldownReady(c) {
    const left = c.self.cooldowns?.[c.ability.id] ?? 0;
    return left > 0 ? R(0, `cooldown ${r2(left)} left`) : R(1, 'ready');
  },

  /** Damage vs remaining health: finishers high, overkill trimmed. */
  expectedValue(c) {
    const dmg = c.est.damage ?? 0;
    if (dmg <= 0 || !c.hits.enemies.length) return R(0, 'no damage');
    const per = c.hits.enemies.map((u) => {
      const hp = Math.max(1e-6, u.health ?? 1);
      const ratio = dmg / hp;
      return ratio >= 1 ? 0.85 + 0.15 / ratio : 0.15 + 0.55 * ratio;
    });
    const max = Math.max(...per);
    const mean = per.reduce((s, v) => s + v, 0) / per.length;
    const kills = c.hits.enemies.filter((u) => dmg >= (u.health ?? 1)).length;
    const v = c.cand.kind === 'random' ? mean : max * 0.6 + mean * 0.4;
    return R(v, kills ? `finishes ${kills} (${dmg} dmg)` : `${dmg} dmg`);
  },

  /** More enemies inside the area is better (allies are handled by friendlyFire). */
  areaValue(c) {
    const area = (c.ability.radius ?? 0) > 0 || c.ability.delivery === 'line' || c.cand.kind === 'all' || c.ability.delivery === 'chain';
    if (!area) return R(0, 'single target');
    const n = c.cls.side === 'enemies' ? c.hits.enemies.length : c.hits.allies.length;
    return R((n - 1) / 3, `${n} ${c.cls.side === 'enemies' ? 'enemies' : 'allies'} inside`);
  },

  /** Modifier: damage/control that lands on friends, or help that lands on foes. */
  friendlyFire(c) {
    if (c.cls.harmful && c.cls.side === 'enemies') {
      const allies = c.hits.allies.length;
      if (!allies) return R(1, 'no allies hit');
      const self = c.hits.allies.includes(c.self) ? 1 : 0;
      return R(1 - 0.5 * allies - 0.25 * self, `hits ${allies} ally${allies > 1 ? 'ies' : ''}${self ? ' incl. self' : ''}`);
    }
    if (c.cls.helpful && c.hits.enemies.length) return R(1 - 0.3 * c.hits.enemies.length, `helps ${c.hits.enemies.length} enemies`);
    return R(1, 'clean');
  },

  /** Heals/shields go to the most hurt friend below the profile's threshold. */
  healNeed(c) {
    const heal = c.est.heal ?? 0;
    if (heal <= 0 || !c.hits.allies.length) return R(0, 'no heal');
    const th = c.profile.healThreshold ?? 0.6;
    let total = 0, worst = 1;
    for (const u of c.hits.allies) {
      const f = hpFrac(u);
      worst = Math.min(worst, f);
      const missing = Math.max(0, (u.maxHealth ?? u.health ?? 0) - (u.health ?? 0));
      if (missing <= 0) continue;
      const need = f < th ? 0.5 + 0.5 * (th - f) / th : 0.5 * (1 - f);
      total += need * (0.5 + 0.5 * Math.min(1, missing / heal));
    }
    const v = c.hits.allies.length > 1 ? Math.max(total / c.hits.allies.length, Math.min(1, total * 0.6)) : total;
    return R(v, v > 0 ? `lowest ally at ${Math.round(worst * 100)}%` : 'nobody hurt');
  },

  /** Low own health: value shields/heals on self and escapes. */
  selfPreservation(c) {
    const f = hpFrac(c.self);
    const low = c.profile.lowHealth ?? 0.35;
    if (f >= low) return R(0, 'healthy');
    const urgency = 1 - f / low;
    const protects = (c.cls.helpful && c.hits.allies.includes(c.self)) || c.cls.escape;
    const pushesAway = c.cls.control && c.hits.enemies.some((u) => dist(c.ctx, u.position, c.self.position) <= 4);
    if (!protects && !pushesAway) return R(0, `low health ${Math.round(f * 100)}%, no help`);
    return R((protects ? 0.5 : 0.3) + 0.5 * urgency, `self at ${Math.round(f * 100)}%: ${protects ? (c.cls.escape ? 'escape' : 'protect self') : 'peel'}`);
  },

  /** Stun/slow the most threatening target that isn't already controlled. */
  controlValue(c) {
    if (!c.cls.control || !c.hits.enemies.length) return R(0, 'no control');
    let best = 0, why = '';
    for (const u of c.hits.enemies) {
      const st = statusIds(u);
      const locked = st.some((s) => HARD_CONTROL.has(s));
      const soft = st.some((s) => SOFT_CONTROL.has(s));
      const th = unitPower(u) / Math.max(1e-6, c.maxPower);
      let v = 0.4 + 0.6 * th;
      if (locked) v *= c.cls.stuns ? 0.05 : 0.3;
      else if (soft && !c.cls.stuns) v *= 0.3;
      if (v > best) { best = v; why = locked ? `${u.id} already locked down` : `control ${u.id} (threat ${r2(th)})`; }
    }
    const n = c.hits.enemies.length;
    return R(Math.min(1, best + 0.1 * (n - 1)), why);
  },

  /** Target carries a status that reacts with this ability's element. */
  comboValue(c) {
    let best = null;
    for (const u of c.hits.enemies.length ? c.hits.enemies : c.hits.allies) {
      for (const r of reactionsOn(c.ability, u)) if (!best || reactionValue(r) > reactionValue(best)) best = r;
    }
    if (!best || reactionValue(best) <= 0) return R(0, 'no reaction');
    const v = reactionValue(best) * (c.difficulty.comboAwareness ?? 1);
    return R(v, `${best.status} + ${best.catalyst} → ${best.name} (${best.tier === TIER.AUTHORED ? 'authored' : 'rule'})`);
  },

  /** Modifier: the reaction with the target's status is refused (tier INCOMPATIBLE). */
  compatibility(c) {
    for (const u of c.hits.enemies) {
      for (const r of reactionsOn(c.ability, u)) {
        if (r.tier === TIER.INCOMPATIBLE) return R(1 - 0.5 * (0.4 + 0.6 * (c.difficulty.comboAwareness ?? 1)), `${r.status} + ${r.catalyst}: ${r.name}`);
      }
    }
    return R(1, 'compatible');
  },

  /** This ability leaves a status that one of my other ready abilities can exploit. */
  setupValue(c) {
    if (!c.hits.enemies.length || !c.cls.harmful) return R(0, 'no setup');
    const left = statusesLeft(c.ability).filter((s) => ELEMENT_OF_STATUS[s]);
    if (!left.length) return R(0, 'no setup');
    const present = new Set(c.hits.enemies.flatMap(statusIds));
    let best = 0, why = '';
    for (const other of c.ctx.abilities ?? []) {
      if (other.id === c.ability.id) continue;
      if ((c.self.cooldowns?.[other.id] ?? 0) > (c.ctx.mode === 'turn' ? 1 : 3)) continue;
      for (const s of left) {
        if (present.has(s)) continue;
        for (const el of elementsOf(other)) {
          let r; try { r = resolvePair(ELEMENT_OF_STATUS[s], el); } catch { continue; }
          const v = reactionValue(r);
          if (v > best) { best = v; why = `sets ${s} for ${other.id} → ${r.name}`; }
        }
      }
    }
    return best > 0 ? R(best * (c.difficulty.comboAwareness ?? 1), why) : R(0, 'no follow-up');
  },

  /** Prefer hitting the most dangerous enemy (estimated power). */
  threat(c) {
    if (!c.cls.harmful || !c.hits.enemies.length) return R(0, 'n/a');
    const th = Math.max(...c.hits.enemies.map((u) => unitPower(u))) / Math.max(1e-6, c.maxPower);
    return R(th, `threat ${r2(th)}`);
  },

  /** Siege: buildings and vehicles are worth more. */
  structure(c) {
    const n = c.hits.enemies.filter((u) => STRUCTURE_KINDS.has(u.kind) || (u.tags ?? []).includes('structure')).length;
    return n ? R(Math.min(1, 0.6 + 0.2 * n), `${n} structure${n > 1 ? 's' : ''}`) : R(0, 'no structures');
  },

  /** Gate: a conditional cast stays in the pocket until something primes it. */
  conditionReady(c) {
    const role = c.ability?.def?.extra?.balance?.role;
    if (role !== 'conditional') return R(1, 'not conditional');
    const statuses = (c.ctx.enemies ?? []).some((u) => (u.statuses?.length ?? 0) > 0);
    const primed = !!(c.ctx.primed || (c.ctx.threats?.length ?? 0) > 0 || statuses);
    return primed ? R(1, 'condition is primed') : R(0, 'condition is not primed');
  },

  /**
   * Value: role fit. Guards and heals matter when someone is hurt. Everything
   * else is a modest preference so a finisher still wins a race.
   */
  roleFit(c) {
    const role = c.ability?.def?.extra?.balance?.role;
    if (!role) return R(0, 'no role');
    const hp = (c.self.health ?? 1) / Math.max(1, c.self.maxHealth ?? c.self.health ?? 1);
    if (role === 'defense' || role === 'support') {
      return hp < (c.profile.lowHealth ?? 0.4) ? R(0.9, `${role} while hurt`) : R(0.12, `${role} while healthy`);
    }
    if (role === 'conditional') return R(0.85, 'condition paid');
    if (role === 'persistent' || role === 'zone') return R(0.4, 'area, leave it to beat it');
    if (role === 'summon') return R(0.5, 'summon window');
    if (role === 'ultimate') return R(0.55, 'committed cast');
    return R(0.3, role);
  },

  /** Modifier: long wind-up while enemies are close. */
  castTimeRisk(c) {
    const turn = c.ctx.mode === 'turn';
    const ct = turn ? (c.ability.turn?.castTurns ?? Math.ceil(c.ability.castTime ?? 0)) : (c.ability.castTime ?? 0);
    if (ct <= 0) return R(1, 'instant');
    const near = turn ? 2 : 6;
    const closest = Math.min(Infinity, ...(c.ctx.enemies ?? []).map((u) => dist(c.ctx, u.position, c.self.position)));
    if (!Number.isFinite(closest) || closest > near) return R(1, `${ct}${turn ? 't' : 's'} cast, safe`);
    const closeness = 1 - closest / near;
    return R(1 - Math.min(0.7, ct * 0.3) * (0.3 + 0.7 * closeness), `${ct}${turn ? 't' : 's'} cast with enemy ${r2(closest)} away`);
  }
});

// ---------------------------------------------------------------- scoring

function evaluate(ability, cand, ctx, profile, difficulty, maxPower) {
  const cls = classify(ability);
  const hits = unitsHit(ability, cand, ctx);
  const c = { ability, cls, est: est(ability), cand, hits, ctx, self: ctx.self, profile, difficulty, maxPower };
  const cons = {};
  for (const [name, fn] of Object.entries(CONSIDERATIONS)) cons[name] = fn(c);
  let gate = GATE_KEYS.every((k) => cons[k].value > 0) && cons.affordability.value > 0;
  if (gate && ctx.canCast) {
    const res = ctx.canCast(ability.id, publicTarget(cand)) ?? { ok: true };
    cons.canCast = R(res.ok ? 1 : 0, res.ok ? 'host allows' : `host refuses: ${res.reason ?? 'no'}`);
    if (!res.ok) gate = false;
  }
  let value = 0;
  for (const k of VALUE_KEYS) value += (profile[k] ?? 0) * cons[k].value;
  let mod = 1;
  for (const k of MODIFIER_KEYS) mod *= Math.max(0, 1 - (profile[k] ?? 1) * (1 - cons[k].value));
  const score = gate ? value * mod : 0;
  const reasons = [];
  for (const k of [...GATE_KEYS, 'affordability', 'canCast']) if (cons[k] && cons[k].value === 0) reasons.push(`${k}: ${cons[k].reason}`);
  if (gate) {
    for (const k of VALUE_KEYS) if (cons[k].value >= 0.2 && (profile[k] ?? 0) > 0) reasons.push(`${k}: ${cons[k].reason}`);
    for (const k of MODIFIER_KEYS) if (cons[k].value < 0.95) reasons.push(`${k}: ${cons[k].reason}`);
  }
  return {
    abilityId: ability.id, target: publicTarget(cand), score, eligible: gate, reasons,
    considerations: cons, hits: { enemies: hits.enemies.map((u) => u.id), allies: hits.allies.map((u) => u.id) }
  };
}

function publicTarget(cand) {
  const t = { kind: cand.kind };
  if (cand.id !== undefined) t.id = cand.id;
  if (cand.position) t.position = vec(cand.position).map(r2);
  if (cand.direction) t.direction = cand.direction.map((x) => Math.round(x * 1e4) / 1e4);
  if (cand.side) t.side = cand.side;
  return t;
}

function table(ctx, profile, difficulty) {
  const maxPower = Math.max(1e-6, ...(ctx.enemies ?? []).map(unitPower));
  const rows = [];
  for (const ability of ctx.abilities ?? []) {
    for (const cand of candidateTargets(ability, ctx)) rows.push(evaluate(ability, cand, ctx, profile, difficulty, maxPower));
  }
  // Stable order: score desc, then ability id, then target key.
  rows.sort((a, b) => b.score - a.score || a.abilityId.localeCompare(b.abilityId) || JSON.stringify(a.target).localeCompare(JSON.stringify(b.target)));
  return rows;
}

// ---------------------------------------------------------------- simulation (planTurn)

function cloneUnit(u) {
  return { ...u, position: vec(u.position), statuses: statusIds(u), resources: { ...(u.resources ?? {}) }, cooldowns: { ...(u.cooldowns ?? {}) } };
}

function cloneCtx(ctx) {
  return { ...ctx, self: cloneUnit(ctx.self), allies: (ctx.allies ?? []).map(cloneUnit), enemies: (ctx.enemies ?? []).map(cloneUnit) };
}

/** Apply a chosen row to a cloned ctx: spend, cooldown, damage, heal, statuses and reactions. */
function applyAction(state, row) {
  const ability = state.abilities.find((a) => a.id === row.abilityId);
  const self = state.self;
  const cost = ability.cost ?? { resource: 'none', amount: 0 };
  if (cost.amount && cost.resource !== 'none') {
    if (cost.resource === 'health') self.health -= cost.amount;
    else self.resources[cost.resource] = (self.resources[cost.resource] ?? 0) - cost.amount;
  }
  const cd = state.mode === 'turn' ? (ability.turn?.cooldownTurns ?? Math.ceil(ability.cooldown ?? 0)) : (ability.cooldown ?? 0);
  if (cd > 0) self.cooldowns[ability.id] = cd;
  const e = est(ability);
  const byId = new Map([self, ...state.allies, ...state.enemies].map((u) => [u.id, u]));
  for (const id of row.hits.enemies) {
    const u = byId.get(id);
    if (!u) continue;
    let mult = 1;
    const reacted = reactionsOn(ability, u).filter((r) => r.tier <= TIER.RULE).sort((a, b) => reactionValue(b) - reactionValue(a))[0];
    if (reacted) {
      mult = reacted.tier === TIER.AUTHORED ? 1 + 0.4 * reacted.intensity : 1.25;
      u.statuses = u.statuses.filter((s) => s !== reacted.status);
      if (reacted.effect?.status) u.statuses.push(reacted.effect.status);
    } else {
      for (const s of statusesLeft(ability)) if (!u.statuses.includes(s)) u.statuses.push(s);
    }
    if (e.damage) u.health = (u.health ?? 0) - e.damage * mult;
  }
  for (const id of row.hits.allies) {
    const u = byId.get(id);
    if (u && e.heal && classify(ability).helpful) u.health = Math.min(u.maxHealth ?? Infinity, (u.health ?? 0) + e.heal);
  }
  state.enemies = state.enemies.filter((u) => (u.health ?? 1) > 0);
  return state;
}

// ---------------------------------------------------------------- the brain

export class AbilityAI {
  /**
   * @param {{seed?:number, profile?:string, difficulty?:string, weights?:object}} [opts]
   */
  constructor({ seed = 1, profile = 'balanced', difficulty = 'adept', weights } = {}) {
    if (!PROFILES[profile]) throw new Error(`AbilityAI: unknown profile "${profile}"`);
    if (!DIFFICULTIES[difficulty]) throw new Error(`AbilityAI: unknown difficulty "${difficulty}"`);
    this.seed = seed >>> 0;
    this.profileId = profile;
    this.profile = Object.freeze({ ...PROFILES[profile], ...(weights ?? {}) });
    this.difficulty = DIFFICULTIES[difficulty];
  }

  _random(ctx, salt = '') {
    return rng(hash32(`${this.seed}|${ctx.self?.id ?? ''}|${ctx.time ?? 0}|${ctx.mode ?? 'realtime'}|${salt}`) || 1);
  }

  /** Full scoring table, best first: every (ability, target) with each consideration's value and reason. */
  explain(ctx) {
    return table(ctx, this.profile, this.difficulty);
  }

  _pick(rows, random) {
    const ok = rows.filter((r) => r.eligible && r.score > MIN_SCORE);
    if (!ok.length) return null;
    const { noise, topK } = this.difficulty;
    if (!noise && topK <= 1) return ok[0];
    const jittered = ok.map((r) => ({ r, s: r.score * (1 + noise * (random() * 2 - 1)) }))
      .sort((a, b) => b.s - a.s || a.r.abilityId.localeCompare(b.r.abilityId));
    const top = jittered.slice(0, Math.max(1, topK));
    const total = top.reduce((s, x) => s + Math.max(1e-6, x.s), 0);
    let roll = random() * total;
    for (const x of top) { roll -= Math.max(1e-6, x.s); if (roll <= 0) return x.r; }
    return top[top.length - 1].r;
  }

  /** Best action now, or null (hold / reposition). */
  choose(ctx) {
    const row = this._pick(this.explain(ctx), this._random(ctx, 'choose'));
    return row ? { abilityId: row.abilityId, target: row.target, score: row.score, reasons: row.reasons, hits: row.hits } : null;
  }

  /**
   * Turn mode: an ordered sequence of up to `actionPoints` actions, simulating
   * resource spend, cooldowns, damage, statuses and reactions between steps.
   * Adept/archmage look one step ahead so setup→payoff combos win.
   * Each ability costs `ability.apCost ?? ability.def?.extra?.apCost ?? 1` AP.
   */
  planTurn(ctx, actionPoints = 1) {
    let state = cloneCtx({ ...ctx, mode: ctx.mode ?? 'turn' });
    const random = this._random(ctx, 'plan');
    const apOf = (id) => {
      const a = state.abilities.find((x) => x.id === id);
      return a?.apCost ?? a?.def?.extra?.apCost ?? 1;
    };
    const plan = [];
    let ap = actionPoints;
    const breadth = this.difficulty.lookahead;
    while (ap > 0 && plan.length < 32) {
      const rows = table(state, this.profile, this.difficulty).filter((r) => r.eligible && r.score > MIN_SCORE && apOf(r.abilityId) <= ap);
      if (!rows.length) break;
      let pick;
      if (breadth > 0) {
        let best = -Infinity;
        for (const r of rows.slice(0, breadth)) {
          let total = r.score;
          const left = ap - apOf(r.abilityId);
          if (left > 0) {
            const next = applyAction(cloneCtx(state), r);
            const follow = table(next, this.profile, this.difficulty).filter((x) => x.eligible && x.score > MIN_SCORE && apOf(x.abilityId) <= left)[0];
            total += 0.9 * (follow?.score ?? 0);
          }
          if (total > best + 1e-9) { best = total; pick = r; }
        }
      } else {
        pick = this._pick(rows, random);
      }
      if (!pick) break;
      plan.push({ abilityId: pick.abilityId, target: pick.target, score: pick.score, reasons: pick.reasons, hits: pick.hits, ap: apOf(pick.abilityId) });
      ap -= apOf(pick.abilityId);
      state = applyAction(cloneCtx(state), pick);
    }
    return plan;
  }
}
