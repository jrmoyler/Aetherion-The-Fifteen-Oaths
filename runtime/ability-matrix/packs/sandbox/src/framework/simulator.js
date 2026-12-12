/**
 * Ability Framework — Balance Simulator.
 *
 * Automated interaction and balance testing over CompiledAbility data. It runs
 * its own small, deterministic combat model (no three.js, runs in node):
 *
 *   combatants  HP, shield, resource pools with regen, 2D position, move speed
 *   casting     cooldowns, cast time (interrupted by stun / knockback), cost
 *   effects     damage, heal, shield, stun, slow, haste, knockback, pull,
 *               status (DoT for burning / poisoned / bleeding), cleanse, resource
 *   geometry    single target, area (radius), line / piercing, chain, all, self
 *   elements    every hit leaves STATUS_OF[element]; an arriving element meeting
 *               a status resolves through resolvePair — AUTHORED / RULE tiers
 *               consume the status, multiply the hit and apply the reaction's
 *               status (stun / DoT / slow / vulnerability / ally ward)
 *   passives    optional PassiveEngine instances per combatant
 *   modes       'realtime' (dt ticks) and 'turn' (one action per unit per round)
 *
 * Decisions come from a pluggable policy `(ctx) => {abilityId, target} | null`
 * using the AbilityAI ctx contract; by default the framework AbilityAI
 * (framework/ai.js) when it is importable, else a greedy policy.
 *
 * Everything is deterministic per seed: one seeded PRNG per battle (schema.rng),
 * battle seeds derived with hash32, and stable iteration orders throughout.
 *
 * Reference: docs/framework/balance-simulator.md
 */
import { rng, hash32, COMPILED_FORMAT, normalizeDef } from './schema.js';
import { compile } from './compiler.js';
import { fuse, powerOf } from './fusion.js';
import { PassiveEngine, PASSIVE_LIBRARY } from './passives.js';
import { resolvePair, pairTable, TIER } from '../combat/ucsm/reactions.js';
import { STATUS_OF, ELEMENT_OF_STATUS } from '../combat/ucsm/ontology.js';

let AbilityAI = null;
try { ({ AbilityAI } = await import('./ai.js')); } catch { AbilityAI = null; }

export const SIM_VERSION = '1.0.0';

/** Tunable constants of the combat model (all documented in the reference). */
export const SIM_DEFAULTS = Object.freeze({
  hp: 300,
  speed: 6,                 // m/s (m per turn in turn mode)
  resourceMax: 100,
  resourceRegen: 10,        // per second / per turn
  startDistance: 20,
  arena: 40,                // |x|,|z| clamp
  variance: 0.1,            // ±10 % per damage instance
  elementStatusLife: 3,     // seconds an element marker stays (min of this and def.duration when set)
  reactionBonus: Object.freeze({ authored: 0.4, rule: 0.2, kill: 0.2 }), // hit multiplier bonus × intensity
  reactionFlat: 5,          // added damage when a reaction lands on a zero-damage hit
  reactionDot: 2,           // dps of a DoT status produced by a reaction (burning / poisoned / bleeding)
  reactionControl: 0.5,     // scale on stun seconds from a reaction's hard-control status
  vulnerability: 1.2,       // damage taken while brittle / fractured / …
  slowFactor: 0.5,
  hasteFactor: 1.3,
  value: Object.freeze({ damage: 1, heal: 1, shield: 0.8, stunSecond: 8, slowSecond: 4 })
});

/** Hard-control reaction / status tags → stun seconds per second of status life. */
const HARD = Object.freeze({ stunned: 1, frozen: 0.5, suppressed: 0.3, orbiting: 0.5, shocked: 0.25 });
const DOT = Object.freeze({ burning: 6, poisoned: 5, bleeding: 5 });
const SLOW = new Set(['slowed', 'chilled', 'rooted', 'entangled', 'heavy', 'staggered', 'delayed']);
const VULN = new Set(['brittle', 'fractured', 'scarred', 'shorted']);
const HARMFUL_OPS = new Set(['damage', 'stun', 'slow', 'knockback', 'pull']);
const HELPFUL_OPS = new Set(['heal', 'shield', 'haste', 'cleanse', 'resource']);
const HELPFUL_STATUS = new Set(['warded', 'fortified', 'intercepted', 'regrowing', 'cleansed', 'hasted', 'shielded', 'amplified']);

const r3 = (x) => Math.round(x * 1000) / 1000;
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const EPS = 1e-9;
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Wilson 95 % interval for a proportion. */
export function wilson95(p, n) {
  if (!n) return { low: 0, high: 1, halfWidth: 0.5 };
  const z = 1.96;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { low: r4(Math.max(0, c - h)), high: r4(Math.min(1, c + h)), halfWidth: r4(h) };
}

// ───────────────────────────── ability helpers ─────────────────────────────

/** Accept a CompiledAbility, an AbilityDef or a repo preset; return a CompiledAbility. */
export function toCompiled(x) {
  if (x && x.format === COMPILED_FORMAT && x.estimate) return x;
  return compile(x);
}

/** Payload landings per cast from behaviour (chain hops are simulated, not multiplied). */
function behaviorMult(a) {
  const bp = a.def?.extra?.behaviorParams ?? {};
  switch (a.behavior) {
    case 'repeating': return bp.count ?? 3;
    case 'channel': return bp.ticks ?? 5;
    case 'bouncing': return 1 + (bp.count ?? 3) * (1 - Math.min(1, bp.falloff ?? 0.25));
    case 'charge': return 1 + (bp.maxBonus ?? 0.5);
    default: return 1;
  }
}

/** Side an ability is aimed at: 'enemies' | 'allies' | 'self'. */
export function sideOf(a) {
  if (a.targeting === 'self' && !(a.radius > 0 && isHarmful(a))) return 'self';
  if (a.targeting === 'ally' || a.targeting === 'all-allies') return 'allies';
  if (a.targeting === 'enemy' || a.targeting === 'all-enemies') return 'enemies';
  return isHarmful(a) ? 'enemies' : 'allies';
}
function isHarmful(a) {
  return (a.effects ?? []).some((fx) => HARMFUL_OPS.has(fx.op) || (fx.op === 'status' && fx.status && !HELPFUL_STATUS.has(fx.status) && fx.target !== 'ally'));
}

const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t));
}
const pos2 = (p) => (Array.isArray(p) ? (p.length >= 3 ? [p[0], p[2]] : [p[0], p[1] ?? 0]) : [p?.x ?? 0, p?.z ?? p?.y ?? 0]);

// ───────────────────────────── policies ─────────────────────────────

/**
 * Greedy policy (fallback and the "throughput" policy used for dummy tests):
 * the ready, affordable ability with the highest estimated power whose target
 * is in reach. Harmful → nearest enemy (area abilities aim at the enemy
 * centroid when it is in range); helpful → self or the most hurt ally.
 */
export function greedyPolicy(ctx) {
  const self = ctx.self;
  const sp = pos2(self.position);
  const ready = (ctx.abilities ?? []).filter((a) => !(self.cooldowns?.[a.id] > 0) && affordable(self, a));
  ready.sort((x, y) => (y.estimate?.power ?? 0) - (x.estimate?.power ?? 0) || (x.id < y.id ? -1 : 1));
  for (const a of ready) {
    const side = sideOf(a);
    if (a.targeting === 'all-enemies' || a.targeting === 'all-allies' || a.delivery === 'global') {
      return { abilityId: a.id, target: { kind: 'all', side: side === 'enemies' ? 'enemies' : 'allies' } };
    }
    if (side === 'self' || a.delivery === 'self' || a.delivery === 'aura') {
      if (side === 'enemies' && !(ctx.enemies ?? []).some((u) => dist2(pos2(u.position), sp) <= a.radius + 0.5)) continue;
      return { abilityId: a.id, target: { kind: 'self', id: self.id, position: [sp[0], 0, sp[1]] } };
    }
    if (a.targeting === 'random') return { abilityId: a.id, target: { kind: 'random', side } };
    if (side === 'allies') {
      const friends = [self, ...(ctx.allies ?? [])];
      const f = friends.slice().sort((x, y) => x.health / x.maxHealth - y.health / y.maxHealth || (x.id < y.id ? -1 : 1))[0];
      return { abilityId: a.id, target: { kind: 'unit', id: f.id, position: f.position } };
    }
    const foes = (ctx.enemies ?? []).map((u) => ({ u, d: dist2(pos2(u.position), sp) })).sort((x, y) => x.d - y.d || (x.u.id < y.u.id ? -1 : 1));
    if (!foes.length) return null;
    const near = foes[0];
    if (a.radius > 0 && (a.targeting === 'point' || a.targeting === 'area')) {
      const c = [0, 0];
      for (const { u } of foes) { const p = pos2(u.position); c[0] += p[0] / foes.length; c[1] += p[1] / foes.length; }
      if (dist2(c, sp) <= a.range + 0.5) return { abilityId: a.id, target: { kind: 'point', position: [c[0], 0, c[1]] } };
    }
    if (near.d > a.range + 0.5) continue;
    const kind = a.targeting === 'direction' ? 'direction' : a.targeting === 'point' || a.targeting === 'area' ? 'point' : 'unit';
    return { abilityId: a.id, target: { kind, id: near.u.id, position: near.u.position } };
  }
  return null;
}

function affordable(self, a) {
  const c = a.cost ?? { resource: 'none', amount: 0 };
  if (!c.amount || c.resource === 'none') return true;
  if (c.resource === 'health') return (self.health ?? 0) > c.amount;
  return (self.resources?.[c.resource] ?? 0) >= c.amount;
}

/** Build a policy: explicit function > AbilityAI (when importable) > greedy. */
function makePolicy(policy, aiOptions, seed, unitId) {
  if (typeof policy === 'function') return policy;
  if (policy === 'greedy' || !AbilityAI) return greedyPolicy;
  const ai = new AbilityAI({ difficulty: 'adept', profile: 'balanced', ...(aiOptions ?? {}), seed: (hash32(`${seed}|${unitId}|ai`) || 1) });
  return (ctx) => ai.choose(ctx);
}

// ───────────────────────────── loadouts ─────────────────────────────

/**
 * Loadout: an array of abilities, or `{ abilities, passives?, kind?, hp?, speed?, name?, count? }`.
 * Passives are PASSIVE_LIBRARY ids or passive objects.
 */
export function normalizeLoadout(l, fallbackName = 'loadout') {
  const o = Array.isArray(l) ? { abilities: l } : (l && Array.isArray(l.abilities) ? l : { abilities: [l] });
  const abilities = o.abilities.map(toCompiled);
  const passives = (o.passives ?? []).map((p) => (typeof p === 'string' ? PASSIVE_LIBRARY[p] : p)).filter(Boolean);
  return {
    name: o.name ?? (abilities.map((a) => a.id).join('+') || fallbackName),
    abilities, passives,
    kind: o.kind ?? 'humanoid',
    hp: o.hp ?? SIM_DEFAULTS.hp,
    speed: o.speed ?? SIM_DEFAULTS.speed,
    count: Math.max(1, o.count ?? 1),
    resources: o.resources ?? null
  };
}

// ───────────────────────────── the battle ─────────────────────────────

/**
 * One deterministic fight. Teams are 'A' and 'B'.
 * units: [{ id, team, kind, hp, speed, pos:[x,z], abilities, passives, dummy?, policy? }]
 */
export class Battle {
  constructor({ units, seed = 1, mode = 'realtime', dt = 0.1, maxTime = 60, maxTurns = 40, policy, aiOptions, flip = false, recordEvents = false, cfg = SIM_DEFAULTS }) {
    this.mode = mode === 'turn' ? 'turn' : 'realtime';
    this.turn = this.mode === 'turn';
    this.dt = this.turn ? 1 : dt;
    this.maxTime = this.turn ? maxTurns : maxTime;
    this.cfg = cfg;
    this.seed = seed >>> 0 || 1;
    this.rand = rng(this.seed);
    this.t = 0;
    this.tick = 0;
    this.flip = flip;
    this.reactions = {};
    this.reactionTiers = { authored: 0, rule: 0 };
    this.events = recordEvents ? [] : null;
    this.units = units.map((u) => this._makeUnit(u, policy, aiOptions));
    this.byId = new Map(this.units.map((u) => [u.id, u]));
    this.engine = null;
    if (this.units.some((u) => u.passives.length)) {
      this.engine = new PassiveEngine({ seed: this.seed });
      this.engine.setWorld((id) => this._entityView(this.byId.get(id)), { ids: () => this.units.filter((u) => u.alive).map((u) => u.id) });
      for (const u of this.units) for (const p of u.passives) this.engine.attach(u.id, p, { ownerKind: p.casters && !p.casters.includes(u.kind) ? undefined : u.kind });
    }
  }

  _makeUnit(u, policy, aiOptions) {
    const res = {};
    const max = {};
    for (const a of u.abilities ?? []) {
      const r = a.cost?.resource;
      if (r && r !== 'none' && r !== 'health') { res[r] = u.resources?.[r] ?? this.cfg.resourceMax; max[r] = res[r]; }
    }
    return {
      id: u.id, team: u.team, kind: u.kind ?? 'humanoid', dummy: !!u.dummy,
      hp: u.hp ?? this.cfg.hp, maxHp: u.hp ?? this.cfg.hp, shield: 0, shieldUntil: 0,
      pos: [...u.pos], speed: u.speed ?? this.cfg.speed,
      res, maxRes: max, regen: u.regen ?? this.cfg.resourceRegen,
      abilities: u.abilities ?? [], passives: u.passives ?? [],
      ready: Object.fromEntries((u.abilities ?? []).map((a) => [a.id, 0])),
      casting: null, stunUntil: -1, slowUntil: -1, hasteUntil: -1, vulnUntil: -1,
      statuses: new Map(), dots: [], alive: true, diedAt: null,
      policy: u.dummy ? null : makePolicy(u.policy ?? policy, aiOptions, this.seed, u.id),
      stats: { damage: 0, heal: 0, healRaw: 0, shield: 0, spent: 0, controlled: 0, slowed: 0, casts: {}, byAbility: {} }
    };
  }

  _abStats(u, id) {
    return u.stats.byAbility[id] ??= { casts: 0, damage: 0, heal: 0, healRaw: 0, shield: 0, stunApplied: 0, slowApplied: 0, hits: 0, reactions: 0 };
  }

  _entityView(u) {
    if (!u) return {};
    return {
      id: u.id, team: u.team, kind: u.kind, position: [u.pos[0], 0, u.pos[1]], health: u.hp, maxHealth: u.maxHp,
      statuses: this._statusList(u), resources: { ...u.res }, maxResources: { ...u.maxRes }
    };
  }

  _statusList(u) {
    const out = [...u.statuses.keys()];
    if (u.stunUntil > this.t) out.push('stunned');
    if (u.slowUntil > this.t) out.push('slowed');
    if (u.shield > 0) out.push('shielded');
    return out.sort();
  }

  _ctx(u) {
    const view = (x) => {
      const v = this._entityView(x);
      v.cooldowns = {};
      for (const a of x.abilities) { const left = x.ready[a.id] - this.t; if (left > EPS) v.cooldowns[a.id] = r3(left); }
      return v;
    };
    return {
      self: view(u),
      allies: this.units.filter((x) => x.alive && x.team === u.team && x !== u).map(view),
      enemies: this.units.filter((x) => x.alive && x.team !== u.team).map(view),
      abilities: u.abilities, mode: this.mode, time: r3(this.t)
    };
  }

  _log(e) { if (this.events) this.events.push({ t: r3(this.t), ...e }); }

  // ── simulation loop ──

  run() {
    while (this.t < this.maxTime - EPS && !this.over()) this.step();
    return this.summary();
  }

  over() {
    const teams = new Set(this.units.filter((u) => u.alive && !u.dummy).map((u) => u.team));
    const live = new Set(this.units.filter((u) => u.alive).map((u) => u.team));
    return live.size < 2 || teams.size === 0;
  }

  /** Advance one tick (realtime) or one round (turn mode). */
  step() {
    const order = this.units.filter((u) => u.alive).sort((a, b) => (a.id < b.id ? -1 : 1));
    if ((this.tick + (this.flip ? 1 : 0)) % 2 === 1) order.reverse();
    // Team-alternating order so neither side always acts first.
    for (const u of order) {
      if (!u.alive || this.over()) continue;
      if (this.turn && this.engine) this._applyApps(this.engine.turnStart(u.id));
      this._act(u);
      if (this.turn && this.engine && u.alive) this._applyApps(this.engine.turnEnd(u.id));
    }
    this._tickWorld(this.dt);
    this.t = r4(this.t + this.dt);
    this.tick++;
    if (this.engine) this._applyApps(this.engine.step(0, this.t));
  }

  _tickWorld(dt) {
    for (const u of this.units) {
      if (!u.alive) continue;
      if (u.stunUntil > this.t) u.stats.controlled += Math.min(dt, u.stunUntil - this.t);
      if (u.slowUntil > this.t) u.stats.slowed += Math.min(dt, u.slowUntil - this.t);
      for (const d of u.dots) {
        const span = Math.max(0, Math.min(dt, d.until - this.t));
        if (span > 0) this._damage(this.byId.get(d.source), u, d.dps * span, d.abilityId, { dot: true });
        if (!u.alive) break;
      }
      u.dots = u.dots.filter((d) => d.until > this.t + dt + EPS);
      for (const [k, s] of u.statuses) if (s.until <= this.t + dt + EPS) u.statuses.delete(k);
      if (u.shieldUntil <= this.t + dt + EPS) u.shield = 0;
      for (const r of Object.keys(u.res)) u.res[r] = Math.min(u.maxRes[r], u.res[r] + u.regen * dt);
    }
  }

  _act(u) {
    if (u.dummy || !u.alive) return;
    if (u.casting) {
      if (this.t + EPS >= u.casting.resolveAt) { const c = u.casting; u.casting = null; this._resolve(u, c.ability, c.target); }
      return;
    }
    if (u.stunUntil > this.t + EPS) return;
    if (this._tryCast(u)) return;
    this._move(u);
    if (this.turn) this._tryCast(u);
  }

  _tryCast(u) {
    const ready = u.abilities.some((a) => u.ready[a.id] <= this.t + EPS && this._affordable(u, a));
    if (!ready) return false;
    let choice = null;
    try { choice = u.policy(this._ctx(u)); } catch (e) { throw new Error(`policy failed for ${u.id}: ${e.message}`); }
    if (!choice) return false;
    const ability = u.abilities.find((a) => a.id === choice.abilityId);
    if (!ability || u.ready[ability.id] > this.t + EPS || !this._affordable(u, ability)) return false;
    this.cast(u, ability, choice.target);
    return true;
  }

  _affordable(u, a) {
    const c = a.cost ?? { resource: 'none', amount: 0 };
    if (!c.amount || c.resource === 'none') return true;
    if (c.resource === 'health') return u.hp > c.amount;
    return (u.res[c.resource] ?? 0) >= c.amount - EPS;
  }

  /** Begin a cast now (pays cost, starts cooldown); resolves at once when castTime is 0. */
  cast(u, ability, target, { free = false } = {}) {
    let a = ability;
    if (this.engine && u.passives.length) a = this.engine.applyToAbility(u.id, ability);
    const c = a.cost ?? { resource: 'none', amount: 0 };
    if (!free && c.amount && c.resource !== 'none') {
      if (c.resource === 'health') u.hp -= c.amount; else u.res[c.resource] = (u.res[c.resource] ?? 0) - c.amount;
      u.stats.spent += c.amount;
    }
    const cd = this.turn ? (a.turn?.cooldownTurns ?? Math.ceil(a.cooldown)) : a.cooldown;
    const ct = this.turn ? (a.turn?.castTurns ?? Math.ceil(a.castTime)) : a.castTime;
    if (!free) u.ready[ability.id] = this.t + Math.max(cd, ct, 0);
    u.stats.casts[ability.id] = (u.stats.casts[ability.id] ?? 0) + 1;
    this._abStats(u, ability.id).casts++;
    this._log({ type: 'cast', source: u.id, ability: ability.id });
    if (this.engine) this._applyApps(this.engine.emit({ type: 'cast', sourceId: u.id, element: a.element, elements: a.elements, abilityTags: a.tags, time: this.t }));
    if (ct > EPS) u.casting = { ability: a, target, resolveAt: this.t + ct };
    else this._resolve(u, a, target);
  }

  _move(u) {
    const foes = this.units.filter((x) => x.alive && x.team !== u.team);
    if (!foes.length || u.speed <= 0) return;
    const near = foes.map((f) => ({ f, d: dist2(f.pos, u.pos) })).sort((x, y) => x.d - y.d || (x.f.id < y.f.id ? -1 : 1))[0];
    const harmful = u.abilities.filter((a) => sideOf(a) === 'enemies');
    const reach = harmful.length ? Math.max(...harmful.map((a) => (a.targeting === 'self' ? a.radius : a.range + (a.radius > 0 ? a.radius * 0.5 : 0)))) : 0;
    const want = Math.max(1, reach * 0.85);
    let dir = 0;
    if (near.d > want) dir = 1;
    else if (near.d < want * 0.4 && reach > 4) dir = -1;
    if (!dir) return;
    let sp = u.speed * (u.slowUntil > this.t ? this.cfg.slowFactor : 1) * (u.hasteUntil > this.t ? this.cfg.hasteFactor : 1);
    const stepLen = Math.min(sp * this.dt, dir > 0 ? Math.max(0, near.d - want * 0.95) : Infinity);
    const d = near.d || 1;
    const v = [(near.f.pos[0] - u.pos[0]) / d, (near.f.pos[1] - u.pos[1]) / d];
    this._place(u, [u.pos[0] + v[0] * stepLen * dir, u.pos[1] + v[1] * stepLen * dir]);
  }

  _place(u, p) {
    const A = this.cfg.arena;
    u.pos = [Math.max(-A, Math.min(A, p[0])), Math.max(-A, Math.min(A, p[1]))];
  }

  // ── resolution ──

  _hits(u, a, target) {
    const side = sideOf(a);
    const pool = this.units.filter((x) => x.alive && (side === 'enemies' ? x.team !== u.team : x.team === u.team));
    target = target ?? {};
    if (target.kind === 'all' || a.targeting === 'all-enemies' || a.targeting === 'all-allies' || a.delivery === 'global') return pool;
    if (target.kind === 'random') {
      const inReach = pool.filter((x) => dist2(x.pos, u.pos) <= a.range + 0.5);
      return inReach.length ? [inReach[Math.floor(this.rand() * inReach.length)]] : [];
    }
    if (side === 'self') return a.radius > 0 ? pool.filter((x) => dist2(x.pos, u.pos) <= a.radius) : [u];
    if (target.kind === 'self' || a.delivery === 'self' || a.delivery === 'aura') {
      return pool.filter((x) => dist2(x.pos, u.pos) <= Math.max(a.radius, 0.5) && !(side === 'enemies' && x === u));
    }
    const tUnit = target.id != null ? this.byId.get(target.id) : null;
    if (a.delivery === 'line' || a.behavior === 'piercing') {
      const aim = tUnit && tUnit.alive ? tUnit.pos : pos2(target.position ?? [u.pos[0] + 1, 0, u.pos[1]]);
      const d = dist2(aim, u.pos) || 1;
      const end = [u.pos[0] + ((aim[0] - u.pos[0]) / d) * a.range, u.pos[1] + ((aim[1] - u.pos[1]) / d) * a.range];
      const width = Math.max(a.radius, 1);
      return pool.filter((x) => x !== u && segDist(x.pos, u.pos, end) <= width);
    }
    if (a.delivery === 'chain' && tUnit && tUnit.alive) {
      const hop = a.radius > 0 ? a.radius : 5;
      const jumps = a.def?.extra?.chain?.jumps ?? 3;
      const chain = [tUnit];
      while (chain.length <= jumps) {
        const last = chain[chain.length - 1];
        const next = pool.filter((x) => !chain.includes(x) && x !== u).map((x) => ({ x, d: dist2(x.pos, last.pos) }))
          .filter((o) => o.d <= hop).sort((p, q) => p.d - q.d || (p.x.id < q.x.id ? -1 : 1))[0];
        if (!next) break;
        chain.push(next.x);
      }
      return chain;
    }
    let aim = tUnit && tUnit.alive ? tUnit.pos : (target.position ? pos2(target.position) : null);
    if (!aim) return [];
    const d = dist2(aim, u.pos);
    if (d > a.range + EPS && d > 0) aim = [u.pos[0] + ((aim[0] - u.pos[0]) / d) * a.range, u.pos[1] + ((aim[1] - u.pos[1]) / d) * a.range];
    if (a.radius > 0) return pool.filter((x) => dist2(x.pos, aim) <= a.radius + EPS);
    if (tUnit && tUnit.alive && pool.includes(tUnit)) return [tUnit];
    return [];
  }

  _resolve(u, a, target) {
    if (!u.alive) return;
    const hits = this._hits(u, a, target);
    const side = sideOf(a);
    const mult = behaviorMult(a);
    const chainFall = a.delivery === 'chain' ? Math.min(1, a.def?.extra?.chain?.falloff ?? 0.2) : 0;
    const st = this._abStats(u, a.id);
    // Helpful ops of a hostile ability land on the caster.
    if (side === 'enemies' && hits.length) {
      for (const fx of a.effects) if (HELPFUL_OPS.has(fx.op) && fx.target !== 'enemy') this._applyHelpful(u, u, a, fx, mult);
    }
    hits.forEach((h, i) => {
      const scale = mult * (chainFall ? (1 - chainFall) ** i : 1);
      st.hits++;
      if (side === 'enemies') this._hostileHit(u, h, a, scale);
      else for (const fx of a.effects) this._applyHelpful(u, h, a, fx, scale);
    });
  }

  _statusLife(a) { return Math.max(0.5, Math.min(this.cfg.elementStatusLife * 2, a.duration > 0 ? a.duration : this.cfg.elementStatusLife)); }

  _hostileHit(u, h, a, scale) {
    if (!h.alive) return;
    const st = this._abStats(u, a.id);
    const elements = a.elements?.length ? a.elements : [a.element];
    // Element reaction: an arriving element meets a status already on the target.
    let best = null;
    for (const [tag] of [...h.statuses].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
      const first = ELEMENT_OF_STATUS[tag];
      if (!first) continue;
      for (const el of elements) {
        if (el === first || !STATUS_OF[el]) continue;
        let r;
        try { r = resolvePair(first, el); } catch { continue; }
        if (r.tier > TIER.RULE) continue;
        const score = (r.tier === TIER.AUTHORED ? 2 : 1) * (r.intensity ?? 1);
        if (!best || score > best.score) best = { r, tag, score };
      }
    }
    let dmgMult = 1;
    let flat = 0;
    if (best) {
      const { r } = best;
      const bonus = r.tier === TIER.AUTHORED ? this.cfg.reactionBonus.authored : this.cfg.reactionBonus.rule;
      dmgMult += bonus * (r.intensity ?? 1) + (r.effect?.kill ? this.cfg.reactionBonus.kill : 0);
      flat = this.cfg.reactionFlat * (r.intensity ?? 1);
      h.statuses.delete(best.tag);
      this.reactions[r.name] = (this.reactions[r.name] ?? 0) + 1;
      this.reactionTiers[r.tier === TIER.AUTHORED ? 'authored' : 'rule']++;
      st.reactions++;
      this._log({ type: 'reaction', source: u.id, target: h.id, name: r.name, tier: r.tier });
      const e = r.effect ?? {};
      if (e.status) {
        const life = (e.statusLife ?? 2) * (r.intensity ?? 1);
        if (e.ally) this._applyHelpful(u, u, a, { op: 'shield', amount: 8 * (r.intensity ?? 1), duration: life }, 1);
        else this._applyStatusTag(u, h, e.status, life, a.id, DOT[e.status] ? this.cfg.reactionDot * (r.intensity ?? 1) : null, null, this.cfg.reactionControl);
      }
    }
    const hasDamage = a.effects.some((fx) => fx.op === 'damage' && fx.amount > 0);
    for (const fx of a.effects) {
      const dur = Number.isFinite(fx.duration) ? fx.duration : (a.duration > 0 ? a.duration : 1);
      switch (fx.op) {
        case 'damage': {
          const amt = (fx.amount ?? 0) * scale * dmgMult * (1 + this.cfg.variance * (2 * this.rand() - 1));
          this._damage(u, h, amt, a.id);
          break;
        }
        case 'stun': this._stun(u, h, dur, a.id); break;
        case 'slow': this._slow(u, h, dur, a.id); break;
        case 'knockback': case 'pull': {
          const d = dist2(h.pos, u.pos) || 1;
          const push = Math.min(10, fx.amount ?? 1) * 0.5 * (fx.op === 'pull' ? -1 : 1);
          this._place(h, [h.pos[0] + ((h.pos[0] - u.pos[0]) / d) * push, h.pos[1] + ((h.pos[1] - u.pos[1]) / d) * push]);
          this._interrupt(h);
          this._slow(u, h, 0.5, a.id);
          break;
        }
        case 'status': if (fx.target !== 'ally' && fx.status) this._applyStatusTag(u, h, fx.status, dur, a.id, fx.amount, fx.element); break;
        default: break;
      }
      if (!h.alive) return;
    }
    if (best && !hasDamage) this._damage(u, h, flat, a.id);
    if (!best && h.alive) {
      for (const el of elements) {
        const tag = STATUS_OF[el];
        if (tag) h.statuses.set(tag, { until: this.t + this._statusLife(a), element: el, source: u.id });
      }
    }
    if (this.engine && h.alive) this._applyApps(this.engine.emit({ type: 'hit', sourceId: u.id, targetId: h.id, element: a.element, elements, abilityTags: a.tags, time: this.t }));
  }

  _applyStatusTag(u, h, tag, life, abilityId, amount, element, controlScale = 1) {
    h.statuses.set(tag, { until: this.t + life, element: element ?? ELEMENT_OF_STATUS[tag] ?? null, source: u.id });
    if (HARD[tag]) this._stun(u, h, Math.min(2, life * HARD[tag] * controlScale), abilityId);
    else if (DOT[tag] || (Number.isFinite(amount) && amount > 0 && /burn|poison|bleed|dot/.test(tag))) {
      h.dots.push({ dps: Number.isFinite(amount) && amount > 0 ? amount : DOT[tag], until: this.t + life, source: u.id, abilityId, tag });
    } else if (SLOW.has(tag)) this._slow(u, h, life * controlScale, abilityId);
    else if (VULN.has(tag)) h.vulnUntil = Math.max(h.vulnUntil, this.t + life);
  }

  _stun(u, h, dur, abilityId) {
    const from = Math.max(h.stunUntil, this.t);
    const to = Math.max(h.stunUntil, this.t + dur);
    if (to > from) this._abStats(u, abilityId).stunApplied += to - from;
    h.stunUntil = to;
    this._interrupt(h);
  }

  /**
   * Stun and knockback break a wind-up, unless the ability says it cannot be
   * broken (`extra.uninterruptible`). Sandbox casts compiled from
   * presets/balance.json carry it: the duel has no interrupts, and their
   * castTime is the measured time to the first blow (travel, rise), not a wind-up.
   */
  _interrupt(h) {
    if (!h.casting || h.casting.ability?.def?.extra?.uninterruptible) return;
    h.casting = null;
    this._log({ type: 'interrupt', target: h.id });
  }

  _slow(u, h, dur, abilityId) {
    const from = Math.max(h.slowUntil, this.t);
    const to = Math.max(h.slowUntil, this.t + dur);
    if (to > from && abilityId) this._abStats(u, abilityId).slowApplied += to - from;
    h.slowUntil = to;
  }

  _applyHelpful(u, h, a, fx, scale) {
    const st = this._abStats(u, a.id);
    const dur = Number.isFinite(fx.duration) ? fx.duration : (a.duration > 0 ? a.duration : 3);
    switch (fx.op) {
      case 'heal': {
        const amt = (fx.amount ?? 0) * scale;
        const eff = Math.min(amt, h.maxHp - h.hp);
        h.hp += eff;
        u.stats.heal += eff; u.stats.healRaw += amt; st.heal += eff; st.healRaw += amt;
        break;
      }
      case 'shield': {
        const amt = (fx.amount ?? 0) * scale;
        h.shield = Math.max(h.shield, amt);
        h.shieldUntil = Math.max(h.shieldUntil, this.t + dur);
        u.stats.shield += amt; st.shield += amt;
        break;
      }
      case 'haste': h.hasteUntil = Math.max(h.hasteUntil, this.t + dur); break;
      case 'cleanse': h.dots = []; h.slowUntil = Math.min(h.slowUntil, this.t); break;
      case 'resource': { const r = fx.resource ?? Object.keys(h.res)[0]; if (r && h.res[r] != null) h.res[r] = Math.min(h.maxRes[r], h.res[r] + (fx.amount ?? 0)); break; }
      case 'status': if (fx.status) h.statuses.set(fx.status, { until: this.t + dur, element: null, source: u.id }); break;
      default: break;
    }
  }

  _damage(src, h, amount, abilityId, { dot = false } = {}) {
    if (!h.alive || !(amount > 0)) return 0;
    let amt = amount * (h.vulnUntil > this.t ? this.cfg.vulnerability : 1);
    if (this.engine) amt *= this.engine.statsFor(h.id)['damageTaken.scale'] ?? 1;
    const absorbed = Math.min(h.shield, amt);
    h.shield -= absorbed;
    h.hp -= amt - absorbed;
    if (src) {
      src.stats.damage += amt;
      if (abilityId) this._abStats(src, abilityId).damage += amt;
    }
    if (h.hp <= EPS) {
      h.alive = false; h.diedAt = this.t; h.hp = 0; h.casting = null;
      this._log({ type: 'death', target: h.id, by: src?.id ?? null });
      if (this.engine && src) this._applyApps(this.engine.emit({ type: 'kill', sourceId: src.id, targetId: h.id, time: this.t }));
    }
    return amt;
  }

  _applyApps(apps) {
    for (const app of apps ?? []) {
      const owner = this.byId.get(app.ownerId);
      if (!owner) continue;
      for (const fx of app.effects ?? []) {
        const tgt = this.byId.get(fx.targetId);
        if (!tgt || !tgt.alive) continue;
        const pa = { id: `passive:${app.passiveId}`, effects: [], duration: fx.duration ?? 0 };
        if (fx.op === 'damage') this._damage(owner, tgt, fx.amount, pa.id);
        else if (fx.op === 'status' && fx.status) this._applyStatusTag(owner, tgt, fx.status, fx.duration ?? 2, pa.id, undefined, fx.element);
        else if (fx.op === 'stun') this._stun(owner, tgt, fx.duration ?? 1, pa.id);
        else if (fx.op === 'slow') this._slow(owner, tgt, fx.duration ?? 1, pa.id);
        else if (HELPFUL_OPS.has(fx.op)) this._applyHelpful(owner, tgt, pa, fx, 1);
      }
    }
  }

  summary() {
    const teams = {};
    for (const u of this.units) {
      const t = teams[u.team] ??= { damage: 0, heal: 0, shield: 0, alive: 0, hp: 0, maxHp: 0, controlled: 0 };
      t.damage += u.stats.damage; t.heal += u.stats.heal; t.shield += u.stats.shield;
      t.alive += u.alive ? 1 : 0; t.hp += Math.max(0, u.hp); t.maxHp += u.maxHp; t.controlled += u.stats.controlled;
    }
    const live = [...new Set(this.units.filter((u) => u.alive).map((u) => u.team))];
    const winner = live.length === 1 ? live[0] : null;
    return {
      winner, time: r4(this.t), reactions: { ...this.reactions }, reactionTiers: { ...this.reactionTiers },
      teams, units: Object.fromEntries(this.units.map((u) => [u.id, { team: u.team, alive: u.alive, hp: r3(u.hp), ...u.stats, casts: { ...u.stats.casts } }])),
      ...(this.events ? { events: this.events } : {})
    };
  }
}

// ───────────────────────────── the simulator ─────────────────────────────

const BASELINE_DEF = Object.freeze({
  id: 'baseline/strike', name: 'Baseline Strike', element: 'force', delivery: 'projectile', targeting: 'enemy',
  range: 14, cooldown: 1, effects: [{ op: 'damage', amount: 10 }]
});

/** Value of what an ability did in a run (damage-equivalent). */
function valueOf(s, cfg = SIM_DEFAULTS) {
  const v = cfg.value;
  return s.damage * v.damage + s.healRaw * v.heal + s.shield * v.shield + s.stunApplied * v.stunSecond + s.slowApplied * v.slowSecond;
}

export class BalanceSimulator {
  /**
   * @param {{seed?:number, mode?:'realtime'|'turn', dt?:number, maxTime?:number, maxTurns?:number,
   *          policy?:Function|'ai'|'greedy', aiOptions?:object, config?:object}} [opts]
   */
  constructor({ seed = 1, mode = 'realtime', dt = 0.1, maxTime = 60, maxTurns = 40, policy, aiOptions, config } = {}) {
    this.seed = seed >>> 0 || 1;
    this.mode = mode === 'turn' ? 'turn' : 'realtime';
    this.dt = dt;
    this.maxTime = maxTime;
    this.maxTurns = maxTurns;
    this.policy = policy;
    this.aiOptions = aiOptions;
    this.cfg = config ? { ...SIM_DEFAULTS, ...config } : SIM_DEFAULTS;
    this.policyName = typeof policy === 'function' ? 'custom' : (policy === 'greedy' || !AbilityAI ? 'greedy' : 'ability-ai');
  }

  _battle(units, seed, extra = {}) {
    return new Battle({
      units, seed, mode: this.mode, dt: this.dt, maxTime: this.maxTime, maxTurns: this.maxTurns,
      policy: this.policy, aiOptions: this.aiOptions, cfg: this.cfg, ...extra
    });
  }

  _teamUnits(lo, team, flipped, r) {
    const out = [];
    const sign = (team === 'A') !== flipped ? -1 : 1;
    for (let i = 0; i < lo.count; i++) {
      out.push({
        id: `${team}${i + 1}`, team, kind: lo.kind, hp: lo.hp, speed: lo.speed, resources: lo.resources,
        pos: [sign * this.cfg.startDistance / 2, (i - (lo.count - 1) / 2) * 2 + (r() - 0.5) * 2],
        abilities: lo.abilities, passives: lo.passives
      });
    }
    return out;
  }

  /** One fight between two loadouts (`flip` swaps spawn sides and act order). */
  battle(loadoutA, loadoutB, { seed = this.seed, flip = false, recordEvents = false } = {}) {
    const A = normalizeLoadout(loadoutA, 'A');
    const B = normalizeLoadout(loadoutB, 'B');
    const r = rng(hash32(`${seed}|spawn`) || 1);
    const units = [...this._teamUnits(A, 'A', flip, r), ...this._teamUnits(B, 'B', flip, r)];
    return this._battle(units, seed, { flip, recordEvents }).run();
  }

  /**
   * Many fights, alternating the starting side every trial.
   * @returns {{winRateA,winRateB,draws,drawRate,avgTime,avgDamage:{A,B},ttk,reactions,ci95,trials,outcomes}}
   */
  duel(loadoutA, loadoutB, { trials = 50, seed = this.seed } = {}) {
    const A = normalizeLoadout(loadoutA, 'A');
    const B = normalizeLoadout(loadoutB, 'B');
    let wa = 0, wb = 0, dr = 0, time = 0, ttkSum = 0, ttkN = 0, share = 0;
    const dmg = { A: 0, B: 0 };
    const reactions = {};
    const tiers = { authored: 0, rule: 0 };
    const casts = { A: {}, B: {} };
    let outcomes = '';
    for (let i = 0; i < trials; i++) {
      const s = hash32(`${seed}|duel|${i}`) || 1;
      const res = this.battle(A, B, { seed: s, flip: i % 2 === 1 });
      if (res.winner === 'A') { wa++; outcomes += 'A'; } else if (res.winner === 'B') { wb++; outcomes += 'B'; } else { dr++; outcomes += 'D'; }
      time += res.time;
      if (res.winner) { ttkSum += res.time; ttkN++; }
      const da = res.teams.A?.damage ?? 0, db = res.teams.B?.damage ?? 0;
      dmg.A += da; dmg.B += db;
      share += da + db > EPS ? da / (da + db) : 0.5;
      for (const [k, v] of Object.entries(res.reactions)) reactions[k] = (reactions[k] ?? 0) + v;
      tiers.authored += res.reactionTiers.authored; tiers.rule += res.reactionTiers.rule;
      for (const u of Object.values(res.units)) for (const [id, n] of Object.entries(u.casts)) casts[u.team][id] = (casts[u.team][id] ?? 0) + n;
    }
    const n = Math.max(1, trials);
    const score = (wa + 0.5 * dr) / n;
    return {
      kind: 'duel', a: A.name, b: B.name, trials, seed, mode: this.mode,
      winRateA: r4(wa / n), winRateB: r4(wb / n), draws: dr, drawRate: r4(dr / n), scoreA: r4(score),
      damageShareA: r4(share / n), avgTime: r3(time / n), avgDamage: { A: r3(dmg.A / n), B: r3(dmg.B / n) }, ttk: ttkN ? r3(ttkSum / ttkN) : null,
      reactions: sortObj(reactions), reactionTiers: tiers, casts: { A: sortObj(casts.A), B: sortObj(casts.B) },
      ci95: wilson95(score, trials), outcomes
    };
  }

  /**
   * Every pair of loadouts duels; standings, win matrix and Elo ratings.
   * @param {Array|Record<string,object>} loadouts
   */
  roundRobin(loadouts, { trials = 20, seed = this.seed, k = 24 } = {}) {
    const entries = Array.isArray(loadouts) ? loadouts.map((l, i) => normalizeLoadout(l, `L${i + 1}`)) : Object.entries(loadouts).map(([name, l]) => ({ ...normalizeLoadout(l, name), name }));
    const names = entries.map((e, i) => (entries.findIndex((x) => x.name === e.name) === i ? e.name : `${e.name}#${i + 1}`));
    const n = entries.length;
    const matrix = names.map(() => names.map(() => null));
    const table = names.map((name) => ({ name, wins: 0, losses: 0, draws: 0, points: 0, games: 0 }));
    const elo = names.map(() => 1500);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = this.duel(entries[i], entries[j], { trials, seed: hash32(`${seed}|rr|${i}|${j}`) || 1 });
        matrix[i][j] = d.scoreA; matrix[j][i] = r4(1 - d.scoreA);
        for (const ch of d.outcomes) {
          const sa = ch === 'A' ? 1 : ch === 'B' ? 0 : 0.5;
          const ea = 1 / (1 + 10 ** ((elo[j] - elo[i]) / 400));
          elo[i] += k * (sa - ea); elo[j] -= k * (sa - ea);
          table[i].games++; table[j].games++;
          if (sa === 1) { table[i].wins++; table[j].losses++; } else if (sa === 0) { table[j].wins++; table[i].losses++; } else { table[i].draws++; table[j].draws++; }
        }
      }
    }
    for (const [i, row] of table.entries()) { row.points = row.wins + 0.5 * row.draws; row.winRate = row.games ? r4(row.points / row.games) : 0; row.elo = Math.round(elo[i]); }
    const standings = [...table].sort((x, y) => y.points - x.points || y.elo - x.elo || (x.name < y.name ? -1 : 1));
    return { kind: 'roundRobin', trials, seed, mode: this.mode, names, standings, winMatrix: matrix, elo: Object.fromEntries(names.map((nm, i) => [nm, Math.round(elo[i])])) };
  }

  /** Caster with one ability vs stationary dummies for a fixed time, greedy (throughput) policy. */
  _throughput(ability, { dummies = 1, time = 20, seed }) {
    const caster = { id: 'A1', team: 'A', pos: [0, 0], abilities: [ability], policy: greedyPolicy };
    const at = [[10, 0], [11.5, 0.6], [11.5, -0.6], [13, 0], [10, 1.5]];
    const units = [caster];
    for (let i = 0; i < dummies; i++) units.push({ id: `D${i + 1}`, team: 'B', dummy: true, hp: 1e9, speed: 0, pos: at[i % at.length], abilities: [] });
    const b = this._battle(units, seed, { maxTime: time, maxTurns: time });
    b.run();
    const u = b.byId.get('A1');
    const st = u.stats.byAbility[ability.id] ?? { casts: 0, damage: 0, heal: 0, healRaw: 0, shield: 0, stunApplied: 0, slowApplied: 0, hits: 0, reactions: 0 };
    const elapsed = Math.max(b.t, EPS);
    const dummyUnits = b.units.filter((x) => x.dummy);
    const controlUptime = mean(dummyUnits.map((x) => x.stats.controlled / elapsed));
    const resource = ability.cost?.resource ?? 'none';
    return {
      casts: st.casts, hits: st.hits, damage: r3(st.damage), dps: r4(st.damage / elapsed), value: r3(valueOf(st, this.cfg)),
      vps: r4(valueOf(st, this.cfg) / elapsed), controlUptime: r4(controlUptime), costPerSecond: r4(u.stats.spent / elapsed),
      sustainable: resource === 'none' || !ability.cost?.amount || resource === 'health' ? !ability.cost?.amount : u.stats.spent / elapsed <= u.regen + EPS,
      reactions: { ...b.reactions }, targetsPerCast: st.casts ? r3(st.hits / st.casts) : 0
    };
  }

  /**
   * Per-ability metrics and flags.
   * opts: { trials=30, seed, baseline (loadout), dummyTime=20, zThreshold=2, winThreshold=0.3,
   *         degenerateUptime=0.9, minSpread=0.1 }
   */
  abilityReport(defs, opts = {}) {
    const {
      trials = 30, seed = this.seed, baseline = 'median', dummyTime = 20, zThreshold = 2, winThreshold = 0.3,
      degenerateUptime = 0.9, minSpread = 0.1, shareMargin = 0.1, panel = 3
    } = opts;
    const abilities = defs.map(toCompiled);
    // Pass 1: throughput against dummies (independent of the mirror reference).
    const pre = abilities.map((a) => {
      const s = hash32(`${seed}|ability|${a.id}`) || 1;
      const dummy = this._throughput(a, { dummies: 1, time: dummyTime, seed: s });
      const cluster = this._throughput(a, { dummies: 3, time: dummyTime, seed: s ^ 0x9e3779b9 });
      return { a, s, dummy, cluster };
    });
    // The mirror opponent. 'median' (default): head-to-head against a panel of
    // the `panel` abilities nearest the set's median by dummy value/s (trials
    // split between them), so a typical ability scores ~0.5 and one quirky
    // reference (a slow first hit, a short range) does not skew every row.
    // A loadout: the old kit test (that kit + this ability vs that kit).
    let mirrorMode;
    let refs;
    if (baseline === 'median' || baseline === undefined || baseline === null) {
      mirrorMode = 'vs-median';
      const order = [...pre].sort((x, y) => x.dummy.vps - y.dummy.vps || (x.a.id < y.a.id ? -1 : 1));
      if (!order.length) refs = [normalizeLoadout({ abilities: [toCompiled(BASELINE_DEF)] }, 'median')];
      else {
        const k = Math.max(1, Math.min(panel, order.length));
        const mid = (order.length - 1) >> 1;
        const lo = Math.max(0, Math.min(order.length - k, mid - ((k - 1) >> 1)));
        refs = order.slice(lo, lo + k).map(({ a }) => normalizeLoadout({ abilities: [a], name: `median:${a.id}` }, 'median'));
      }
    } else {
      mirrorMode = 'kit';
      refs = [normalizeLoadout(baseline === 'strike' ? { abilities: [BASELINE_DEF] } : baseline, 'baseline')];
    }
    const rows = pre.map(({ a, s, dummy, cluster }, idx) => {
      const parts = refs.map((base, i) => {
        const n = Math.floor(trials / refs.length) + (i < trials % refs.length ? 1 : 0);
        if (!n) return null;
        const withA = mirrorMode === 'kit'
          ? { ...base, abilities: [...base.abilities.filter((x) => x.id !== a.id), a], name: `baseline+${a.id}` }
          : { ...base, abilities: [a], name: a.id };
        return { n, d: this.duel(withA, base, { trials: n, seed: (s ^ 0x85ebca6b) + i }) };
      }).filter(Boolean);
      const tot = parts.reduce((m, p) => m + p.n, 0) || 1;
      const wsum = (f) => parts.reduce((m, p) => m + f(p.d) * p.n, 0) / tot;
      const scoreA = r4(wsum((d) => d.scoreA));
      const dmgA = wsum((d) => d.avgDamage.A), dmgB = wsum((d) => d.avgDamage.B);
      const d = {
        scoreA, ci95: wilson95(scoreA, tot), avgTime: r3(wsum((d) => d.avgTime)), damageShareA: r4(wsum((d) => d.damageShareA)),
        avgDamage: { A: dmgA, B: dmgB }, casts: { A: { [a.id]: parts.reduce((m, p) => m + (p.d.casts.A[a.id] ?? 0), 0) } }
      };
      const casts = (d.casts.A[a.id] ?? 0);
      return {
        id: a.id, name: a.name, element: a.element, delivery: a.delivery, targeting: a.targeting, index: idx,
        cooldown: a.cooldown, castTime: a.castTime, cost: { ...a.cost },
        effects: a.effects.map((fx) => ({ op: fx.op, ...(Number.isFinite(fx.amount) ? { amount: fx.amount } : {}), ...(Number.isFinite(fx.duration) ? { duration: fx.duration } : {}) })),
        estimate: { power: a.estimate.power, dps: a.estimate.dps, damage: a.estimate.damage, control: a.estimate.control },
        balanceSource: a.def?.extra?.balanceSource ?? null,
        dummy, cluster: { ...cluster, aoeFactor: dummy.vps > EPS ? r3(cluster.vps / dummy.vps) : null },
        mirror: {
          winRate: d.scoreA, delta: r4(d.scoreA - 0.5), ci95: d.ci95, casts, castsPerTrial: r3(casts / Math.max(1, trials)), avgTime: d.avgTime,
          damageRatio: d.avgDamage.B > EPS ? r3(d.avgDamage.A / d.avgDamage.B) : null,
          damageShare: d.damageShareA
        },
        efficiency: dummy.vps, combined: r4((dummy.vps + cluster.vps) / 2)
      };
    });
    // Robust z-scores (median / MAD, floored at minSpread × |median|).
    const effs = rows.map((r) => r.efficiency);
    const med = median(effs);
    const mad = median(effs.map((x) => Math.abs(x - med)));
    let scale = Math.max(1.4826 * mad, minSpread * Math.abs(med));
    if (!(scale > EPS)) scale = 1;
    const wins = rows.map((r) => r.mirror.winRate);
    const medWin = median(wins);
    // Against the median ability the fair centre is 0.5 by construction; with a
    // kit baseline it is the set's median win rate.
    const centre = mirrorMode === 'vs-median' ? 0.5 : medWin;
    for (const r of rows) {
      r.z = r3((r.efficiency - med) / scale);
      r.winVsMedian = r4(r.mirror.winRate - medWin);
      const dWin = r4(r.mirror.winRate - centre);
      r.flags = [];
      r.reasons = [];
      if (r.z > zThreshold) { r.flags.push('overtuned'); r.reasons.push(`efficiency z=${r.z} > ${zThreshold} (value/s ${r.efficiency} vs median ${r3(med)})`); }
      else if (r.z < -zThreshold) { r.flags.push('undertuned'); r.reasons.push(`efficiency z=${r.z} < -${zThreshold} (value/s ${r.efficiency} vs median ${r3(med)})`); }
      // A win-rate flag needs the point estimate beyond winThreshold AND the
      // CI's bound nearest the centre beyond winThreshold / 2, so trial noise
      // in short runs does not flag a typical ability. Against the median
      // ability the duel is close to deterministic, so a near-tie still ends
      // 1.0 or 0.0: the flag also needs the damage share (A's share of all
      // damage dealt, 0.5 = even) to be off even by more than shareMargin.
      const ci = r.mirror.ci95;
      const share = r.mirror.damageShare;
      const shareOk = (sign) => mirrorMode !== 'vs-median' || !Number.isFinite(share) || sign * (share - 0.5) > shareMargin;
      if (dWin > winThreshold && ci.low - centre > winThreshold / 2 && shareOk(1) && !r.flags.includes('overtuned')) { r.flags.push('overtuned'); r.reasons.push(`mirror win ${r.mirror.winRate} (CI ${ci.low}–${ci.high}, damage share ${share}) is ${dWin} above ${centre}`); }
      if (dWin < -winThreshold && centre - ci.high > winThreshold / 2 && shareOk(-1) && !r.flags.includes('undertuned')) { r.flags.push('undertuned'); r.reasons.push(`mirror win ${r.mirror.winRate} (CI ${ci.low}–${ci.high}, damage share ${share}) is ${-dWin} below ${centre}`); }
      if (r.dummy.controlUptime >= degenerateUptime && r.dummy.sustainable) {
        r.flags.push('degenerate'); r.reasons.push(`control uptime ${r.dummy.controlUptime} ≥ ${degenerateUptime} at sustainable cost (lock)`);
      } else if (r.cooldown === 0 && r.castTime === 0 && !r.cost.amount && (r.estimate.damage > 0 || r.estimate.control > 0)) {
        r.flags.push('degenerate'); r.reasons.push('zero cost, cooldown and cast time: spammable every tick');
      }
      if (r.mirror.casts === 0) { r.flags.push('dead'); r.reasons.push(`never chosen by the ${this.policyName} policy in ${trials} mirror trials`); }
    }
    const flagged = {};
    for (const r of rows) for (const f of r.flags) (flagged[f] ??= []).push(r.id);
    return {
      kind: 'abilityReport', version: SIM_VERSION, seed, mode: this.mode, trials, policy: this.policyName,
      baseline: refs.flatMap((b) => b.abilities.map((a) => a.id)), mirrorMode,
      thresholds: { zThreshold, winThreshold, degenerateUptime, minSpread, dummyTime, shareMargin, panel },
      median: { efficiency: r4(med), winRate: r4(medWin), mad: r4(mad), scale: r4(scale) },
      abilities: rows, flagged
    };
  }

  /** Total value dealt to a dummy by casting `sequence` (ability list) in order, ignoring cooldowns. */
  combo(sequence, { seed = this.seed, gap = 0.2, window = 4 } = {}) {
    const seq = sequence.map(toCompiled);
    const caster = { id: 'A1', team: 'A', pos: [0, 0], abilities: seq, policy: () => null, speed: 0 };
    const dummy = { id: 'D1', team: 'B', dummy: true, hp: 1e9, speed: 0, pos: [6, 0], abilities: [] };
    const b = this._battle([caster, dummy], seed, { maxTime: 1e9, maxTurns: 1e9 });
    const u = b.byId.get('A1');
    const d = b.byId.get('D1');
    const target = { kind: 'unit', id: 'D1', position: [6, 0, 0] };
    const advance = (secs) => { const end = b.t + secs - EPS; while (b.t < end) b.step(); };
    for (const a of seq) {
      const tgt = sideOf(a) === 'enemies' ? (a.targeting === 'self' || a.delivery === 'self' || a.delivery === 'aura' ? { kind: 'self', id: 'A1' } : target) : { kind: 'self', id: 'A1' };
      const reach = a.targeting === 'self' || a.delivery === 'self' || a.delivery === 'aura' ? Math.max(0.5, a.radius - 0.1) : Math.max(0.5, Math.min(6, a.range));
      d.pos = [reach, 0];
      b.cast(u, a, tgt, { free: true });
      const ct = this.mode === 'turn' ? (a.turn?.castTurns ?? 0) : a.castTime;
      advance(Math.max(ct, 0) + (this.mode === 'turn' ? 1 : gap));
    }
    advance(this.mode === 'turn' ? Math.ceil(window) : window);
    let value = 0;
    for (const st of Object.values(u.stats.byAbility)) value += valueOf(st, this.cfg);
    return { value: r3(value), damage: r3(u.stats.damage), controlled: r3(d.stats.controlled), reactions: { ...b.reactions }, reactionTiers: { ...b.reactionTiers } };
  }

  /**
   * Every unordered pair: fusion result and simulated combo value.
   * opts: { seed, k=1.75 (combo-overtuned when best order > k × (soloA + soloB)), allowGeneric=false, window=4 }
   */
  interactionMatrix(defs, opts = {}) {
    const { seed = this.seed, k = 1.75, allowGeneric = false, window = 4 } = opts;
    const abilities = defs.map(toCompiled);
    const table = new Map(pairTable().map((r) => [r.key, r]));
    const tierName = { [TIER.AUTHORED]: 'authored', [TIER.RULE]: 'rule', [TIER.GENERIC]: 'generic', [TIER.INCOMPATIBLE]: 'incompatible' };
    const solo = new Map(abilities.map((a) => [a.id, this.combo([a], { seed: hash32(`${seed}|solo|${a.id}`) || 1, window: window + 1 })]));
    const pairs = [];
    const tierCounts = { authored: 0, rule: 0, generic: 0, incompatible: 0 };
    const fusionCounts = { ok: 0, refused: 0, scaled: 0 };
    const reactionCounts = {};
    for (let i = 0; i < abilities.length; i++) {
      for (let j = i + 1; j < abilities.length; j++) {
        const a = abilities[i], b = abilities[j];
        const key = a.element < b.element ? `${a.element}|${b.element}` : `${b.element}|${a.element}`;
        const pt = table.get(key);
        const ab = resolvePair(a.element, b.element);
        const ba = resolvePair(b.element, a.element);
        tierCounts[tierName[pt?.tier ?? ab.tier]]++;
        const f = fuse(a.def ?? normalizeDef(a), b.def ?? normalizeDef(b), { allowGeneric });
        const parentPower = [r3(powerOf(a.def ?? a)), r3(powerOf(b.def ?? b))];
        const fusion = {
          ok: f.ok, tier: f.tier, tierName: f.tierName, name: f.ok ? f.def.name : (f.reaction?.name ?? null),
          power: f.ok ? r3(powerOf(f.def)) : null, parentPower,
          ratio: f.ok && Math.max(...parentPower) > 0 ? r3(powerOf(f.def) / Math.max(...parentPower)) : null,
          budget: f.ok ? f.def.extra?.fusion?.budget ?? null : null,
          scaled: f.ok && f.reasons.includes('scaled to budget'), reasons: f.reasons
        };
        if (f.ok) fusionCounts.ok++; else fusionCounts.refused++;
        if (fusion.scaled) fusionCounts.scaled++;
        const ps = hash32(`${seed}|pair|${a.id}|${b.id}`) || 1;
        const cab = this.combo([a, b], { seed: ps, window });
        const cba = this.combo([b, a], { seed: ps ^ 0x27d4eb2f, window });
        const soloA = solo.get(a.id).value, soloB = solo.get(b.id).value;
        const sum = soloA + soloB;
        const best = Math.max(cab.value, cba.value);
        const synergy = sum > EPS ? r3(best / sum) : (best > EPS ? Infinity : 1);
        for (const [nm, v] of Object.entries(cab.reactions)) reactionCounts[nm] = (reactionCounts[nm] ?? 0) + v;
        for (const [nm, v] of Object.entries(cba.reactions)) reactionCounts[nm] = (reactionCounts[nm] ?? 0) + v;
        const flags = [];
        if (best > k * sum + EPS) flags.push('combo-overtuned');
        if (fusion.ok && fusion.ratio != null && fusion.ratio > 1.6 + 1e-6) flags.push('fusion-over-budget');
        pairs.push({
          a: a.id, b: b.id, elements: [a.element, b.element],
          reaction: {
            ab: { tier: ab.tier, tierName: tierName[ab.tier], name: ab.name, intensity: ab.intensity ?? 1 },
            ba: { tier: ba.tier, tierName: tierName[ba.tier], name: ba.name, intensity: ba.intensity ?? 1 }
          },
          fusion,
          combo: { soloA, soloB, ab: cab.value, ba: cba.value, best, synergy, bestOrder: cab.value >= cba.value ? 'ab' : 'ba', reactions: mergeCounts(cab.reactions, cba.reactions) },
          flags
        });
      }
    }
    return {
      kind: 'interactionMatrix', version: SIM_VERSION, seed, mode: this.mode, k, abilities: abilities.map((a) => a.id),
      pairs, tierCounts, fusionCounts, reactionCounts: sortObj(reactionCounts),
      flagged: pairs.filter((p) => p.flags.length).map((p) => ({ a: p.a, b: p.b, flags: p.flags, synergy: p.combo.synergy }))
    };
  }
}

function sortObj(o) { return Object.fromEntries(Object.entries(o).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))); }
function mergeCounts(...objs) {
  const out = {};
  for (const o of objs) for (const [k, v] of Object.entries(o)) out[k] = (out[k] ?? 0) + v;
  return sortObj(out);
}

// ───────────────────────────── tuning suggestions ─────────────────────────────

const round = (x, step) => Math.round(x / step) * step;

/**
 * Concrete, unapplied proposals that move outliers toward the median.
 * Overtuned/undertuned: scale = clamp(median / efficiency) applied to cooldown
 * (÷ scale) when the cooldown is meaningful, else to effect amounts (× scale).
 * Degenerate: a cooldown at least 1.5 × the longest control and a cost.
 * Dead: review reach / cost. Each suggestion: {abilityId, field, from, to, scale?, reason}.
 */
export function suggestTuning(report, { maxScale = 4 } = {}) {
  if (!report || report.kind !== 'abilityReport') throw new TypeError('suggestTuning: expected an abilityReport result');
  const out = [];
  const med = report.median.efficiency;
  for (const r of report.abilities) {
    const tuned = r.flags.includes('overtuned') || r.flags.includes('undertuned');
    if (tuned) {
      let scale = r.efficiency > EPS ? med / r.efficiency : maxScale;
      if (r.flags.includes('overtuned') && scale >= 1) scale = 0.8; // win-rate outlier with median efficiency
      if (r.flags.includes('undertuned') && scale <= 1) scale = 1.25;
      scale = Math.min(maxScale, Math.max(1 / maxScale, scale));
      const why = `${r.flags.includes('overtuned') ? 'overtuned' : 'undertuned'}: ${r.reasons[0] ?? ''}`.trim();
      if (r.cooldown >= 0.5) {
        out.push({ abilityId: r.id, field: 'cooldown', from: r.cooldown, to: r3(Math.max(0.1, round(r.cooldown / scale, 0.05))), scale: r3(1 / scale), reason: why });
      }
      const effects = r.effects ?? null;
      if (effects && effects.some((fx) => ['damage', 'heal', 'shield'].includes(fx.op) && fx.amount > 0)) {
        effects.forEach((fx, i) => {
          if (['damage', 'heal', 'shield'].includes(fx.op) && fx.amount > 0) {
            out.push({ abilityId: r.id, field: `effects[${i}].amount`, from: fx.amount, to: r3(Math.max(0.5, round(fx.amount * scale, 0.5))), scale: r3(scale), reason: why });
          }
        });
      } else if (r.estimate.damage > 0) {
        out.push({ abilityId: r.id, field: 'estimate.damage', from: r.estimate.damage, to: r3(round(r.estimate.damage * scale, 0.5)), scale: r3(scale), reason: `${why} (scale every damage effect)` });
      }
    }
    if (r.flags.includes('degenerate')) {
      const lock = Math.max(1, r.estimate.control);
      out.push({ abilityId: r.id, field: 'cooldown', from: r.cooldown, to: r3(Math.max(r.cooldown, round(lock * 1.5, 0.25))), reason: `degenerate: control uptime ${r.dummy.controlUptime}; cooldown must exceed the control it applies` });
      if (!r.cost.amount) out.push({ abilityId: r.id, field: 'cost.amount', from: 0, to: 15, reason: 'degenerate: give the lock a resource cost (e.g. 15 mana)' });
    }
    if (r.flags.includes('dead')) {
      out.push({ abilityId: r.id, field: 'review', from: null, to: null, reason: `dead: never picked by the policy — check range (${r.cooldown}s cd, cost ${r.cost.amount} ${r.cost.resource}), targeting and effect value` });
    }
  }
  return out;
}

// ───────────────────────────── markdown ─────────────────────────────

const fmt = (x, d = 2) => (x == null ? '—' : typeof x === 'number' ? (Number.isFinite(x) ? String(Math.round(x * 10 ** d) / 10 ** d) : String(x)) : String(x));
const esc = (s) => String(s).replace(/\|/g, '\\|');

/** Readable Markdown for any simulator result (or `{ report, matrix, suggestions, title }`). */
export function toMarkdown(result, { title, topPairs = 15 } = {}) {
  if (!result) return '';
  const lines = [];
  if (result.report || result.matrix) {
    lines.push(`# ${title ?? result.title ?? 'Balance report'}`, '');
    if (result.meta) {
      for (const [k, v] of Object.entries(result.meta)) lines.push(`- **${k}**: ${esc(typeof v === 'object' ? JSON.stringify(v) : v)}`);
      lines.push('');
    }
    if (result.report) lines.push(toMarkdown(result.report, { title: null }), '');
    if (result.suggestions) lines.push(suggestionsMd(result.suggestions), '');
    if (result.matrix) lines.push(toMarkdown(result.matrix, { title: null, topPairs }), '');
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  const h = (t) => lines.push(title === null ? `## ${t}` : `# ${title ?? t}`, '');
  switch (result.kind) {
    case 'duel': {
      h(`Duel: ${result.a} vs ${result.b}`);
      lines.push(`| trials | win A | win B | draws | score A (95% CI) | avg time | TTK | dmg A | dmg B |`, '|---|---|---|---|---|---|---|---|---|');
      lines.push(`| ${result.trials} | ${fmt(result.winRateA)} | ${fmt(result.winRateB)} | ${result.draws} | ${fmt(result.scoreA)} (${fmt(result.ci95.low)}–${fmt(result.ci95.high)}) | ${fmt(result.avgTime)} | ${fmt(result.ttk)} | ${fmt(result.avgDamage.A, 1)} | ${fmt(result.avgDamage.B, 1)} |`, '');
      if (Object.keys(result.reactions).length) lines.push(`Reactions: ${Object.entries(result.reactions).map(([k, v]) => `${k} ×${v}`).join(', ')}`, '');
      break;
    }
    case 'roundRobin': {
      h('Round robin');
      lines.push('| # | loadout | W | L | D | win rate | Elo |', '|---|---|---|---|---|---|---|');
      result.standings.forEach((s, i) => lines.push(`| ${i + 1} | ${esc(s.name)} | ${s.wins} | ${s.losses} | ${s.draws} | ${fmt(s.winRate)} | ${s.elo} |`));
      lines.push('', `| row vs col | ${result.names.map(esc).join(' | ')} |`, `|---|${result.names.map(() => '---').join('|')}|`);
      result.winMatrix.forEach((row, i) => lines.push(`| ${esc(result.names[i])} | ${row.map((v) => fmt(v)).join(' | ')} |`));
      lines.push('');
      break;
    }
    case 'abilityReport': {
      h('Per-ability metrics');
      const vs = result.mirrorMode === 'kit'
        ? `mirror = baseline kit \`${result.baseline.join(', ')}\` + the ability vs that kit`
        : `mirror = the ability alone vs ${result.baseline.length > 1 ? `the ${result.baseline.length} abilities nearest the set's median` : "the set's median ability"} \`${result.baseline.join(', ')}\` (by dummy value/s, trials split between them), so ~0.5 is typical. The duel is close to deterministic, so a near-tie still ends 1.0 or 0.0; damage share (this ability's share of all damage dealt, 0.5 = even) is the continuous reading`;
      lines.push(`Seed ${result.seed}, ${result.mode} mode, ${result.trials} mirror trials per ability, policy \`${result.policy}\`, ${vs}.`,
        `Median value/s ${fmt(result.median.efficiency)} (spread used for z: ${fmt(result.median.scale)}), median mirror win ${fmt(result.median.winRate)}.`, '');
      lines.push('| ability | element | est. power | dummy dps | value/s | 1v3 value/s | AoE × | control uptime | mirror win (CI) | mirror dmg share | z | flags |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
      const sorted = [...result.abilities].sort((x, y) => y.z - x.z || (x.id < y.id ? -1 : 1));
      for (const r of sorted) {
        lines.push(`| ${esc(r.id)} | ${r.element} | ${fmt(r.estimate.power, 1)} | ${fmt(r.dummy.dps)} | ${fmt(r.efficiency)} | ${fmt(r.cluster.vps)} | ${fmt(r.cluster.aoeFactor)} | ${fmt(r.dummy.controlUptime)} | ${fmt(r.mirror.winRate)} (${fmt(r.mirror.ci95.low)}–${fmt(r.mirror.ci95.high)}) | ${fmt(r.mirror.damageShare)} | ${fmt(r.z)} | ${r.flags.join(', ') || '—'} |`);
      }
      lines.push('');
      const fl = result.abilities.filter((r) => r.flags.length);
      lines.push('### Flags', '');
      if (!fl.length) lines.push('No ability crosses a threshold.');
      for (const r of fl) lines.push(`- **${esc(r.id)}** — ${r.flags.join(', ')}: ${r.reasons.map(esc).join('; ')}`);
      lines.push('');
      break;
    }
    case 'interactionMatrix': {
      h('Interaction matrix');
      const t = result.tierCounts;
      lines.push(`${result.pairs.length} pairs. Element tiers: authored ${t.authored}, rule ${t.rule}, generic ${t.generic}, incompatible ${t.incompatible}. Fusions: ${result.fusionCounts.ok} ok (${result.fusionCounts.scaled} scaled to budget), ${result.fusionCounts.refused} refused.`, '');
      if (Object.keys(result.reactionCounts).length) lines.push(`Reactions seen in combo sims: ${Object.entries(result.reactionCounts).map(([k, v]) => `${k} ×${v}`).join(', ')}.`, '');
      const top = [...result.pairs].sort((x, y) => y.combo.synergy - x.combo.synergy || (x.a + x.b < y.a + y.b ? -1 : 1)).slice(0, topPairs);
      lines.push(`### Top ${top.length} pairs by combo synergy (best order ÷ sum of solos, flag when > ${result.k})`, '');
      lines.push('| A | B | reaction A→B | reaction B→A | fusion | fused power ÷ parent | solo A | solo B | A→B | B→A | synergy | flags |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
      for (const p of top) {
        const fu = p.fusion.ok ? `${esc(p.fusion.name)} (${p.fusion.tierName}${p.fusion.scaled ? ', scaled' : ''})` : `refused (${p.fusion.tierName ?? '?'})`;
        lines.push(`| ${esc(p.a)} | ${esc(p.b)} | ${esc(p.reaction.ab.name)} (${p.reaction.ab.tierName}) | ${esc(p.reaction.ba.name)} (${p.reaction.ba.tierName}) | ${fu} | ${fmt(p.fusion.ratio)} | ${fmt(p.combo.soloA, 1)} | ${fmt(p.combo.soloB, 1)} | ${fmt(p.combo.ab, 1)} | ${fmt(p.combo.ba, 1)} | ${fmt(p.combo.synergy)} | ${p.flags.join(', ') || '—'} |`);
      }
      lines.push('');
      if (result.flagged.length) {
        lines.push('### Flagged pairs', '');
        for (const f of result.flagged) lines.push(`- ${esc(f.a)} + ${esc(f.b)}: ${f.flags.join(', ')} (synergy ${fmt(f.synergy)})`);
        lines.push('');
      }
      break;
    }
    default:
      if (Array.isArray(result)) return suggestionsMd(result);
      lines.push('```json', JSON.stringify(result, null, 2), '```');
  }
  return lines.join('\n');
}

function suggestionsMd(list) {
  const lines = ['## Tuning suggestions (not applied)', ''];
  if (!list.length) return [...lines, 'None: no ability is flagged.'].join('\n');
  lines.push('| ability | field | from | to | reason |', '|---|---|---|---|---|');
  for (const s of list) lines.push(`| ${esc(s.abilityId)} | ${s.field} | ${fmt(s.from)} | ${fmt(s.to)} | ${esc(s.reason)} |`);
  return lines.join('\n');
}

/** Convenience: abilityReport + interactionMatrix + suggestTuning in one result (what the CLI renders). */
export function balanceReport(defs, { seed = 1, mode = 'realtime', trials = 30, k = 1.75, policy, aiOptions, title, meta } = {}) {
  const sim = new BalanceSimulator({ seed, mode, policy, aiOptions });
  const abilities = defs.map(toCompiled);
  const report = sim.abilityReport(abilities, { trials, seed });
  const matrix = sim.interactionMatrix(abilities, { seed, k });
  const suggestions = suggestTuning(report);
  return { kind: 'balanceReport', title, meta, report, matrix, suggestions };
}

