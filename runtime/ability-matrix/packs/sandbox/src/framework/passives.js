/**
 * Ability Framework — Passive Engine.
 *
 * Conditional and persistent powers for any caster kind (humanoid, card,
 * vehicle, building, creature, civilization, environment). Passives are plain
 * data; the engine is deterministic: the same seed and the same calls give the
 * same applications, in the same order, every time.
 *
 * The engine never mutates the world. It answers "which passive effects fire
 * now, on whom" and "what stat multipliers apply to this owner"; the host
 * applies the returned effects with its own damage / status / resource code.
 */
import { CASTER_KINDS, EFFECT_OPS, RESOURCES, rng } from './schema.js';

export const PASSIVE_TRIGGERS = Object.freeze([
  'always', 'on-cast', 'on-hit', 'on-damaged', 'on-kill', 'on-status',
  'on-turn-start', 'on-turn-end', 'interval', 'threshold', 'aura'
]);

export const EFFECT_TARGETS = Object.freeze(['self', 'source', 'target', 'allies', 'enemies']);
export const SUBJECTS = Object.freeze(['source', 'target', 'any']);
export const STACK_MODES = Object.freeze(['accumulate', 'burst']);
export const AURA_TARGETS = Object.freeze(['allies', 'enemies', 'all']);
export const SCALE_BY = Object.freeze(['stacks', 'allies', 'enemies', 'event-amount']);

/** Maximum cascade depth for passive-triggered events inside one emit(). */
export const MAX_DEPTH = 3;

/** Which event types feed which event triggers, and whose side the owner must be on by default. */
const EVENT_TRIGGERS = Object.freeze({
  'cast-start': ['on-cast'], cast: ['on-cast'],
  hit: ['on-hit', 'on-damaged'], damage: ['on-hit', 'on-damaged'],
  kill: ['on-kill'], death: ['on-kill'],
  status: ['on-status']
});
const DEFAULT_SUBJECT = Object.freeze({
  'on-cast': 'source', 'on-hit': 'source', 'on-damaged': 'target', 'on-kill': 'source', 'on-status': 'target'
});
const EVENT_DRIVEN = new Set(Object.keys(DEFAULT_SUBJECT));
const STATIC_TRIGGERS = new Set(['always', 'aura']);

// ───────────────────────────── world helpers ─────────────────────────────

function hasStatus(entity, status) {
  const s = entity?.statuses;
  if (!s) return false;
  if (Array.isArray(s)) return s.includes(status);
  if (s instanceof Set || s instanceof Map) return s.has(status);
  return !!s[status];
}

function resourceOf(entity, name) {
  const raw = entity?.resources?.[name];
  if (raw == null) return { value: undefined, max: undefined };
  if (typeof raw === 'number') return { value: raw, max: entity?.maxResources?.[name] };
  return { value: raw.value ?? raw.current ?? raw.amount, max: raw.max ?? entity?.maxResources?.[name] };
}

function planar(p) {
  if (!p) return null;
  if (Array.isArray(p)) return p.length >= 3 ? [p[0], p[2]] : [p[0], p[1] ?? 0];
  return [p.x ?? 0, p.z ?? p.y ?? 0];
}

function distance(a, b) {
  const pa = planar(a), pb = planar(b);
  if (!pa || !pb) return Infinity;
  return Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
}

function compare(value, cond, max) {
  // { fraction } compares value/max, { amount } compares the absolute value.
  if (!Number.isFinite(value)) return null;
  if (cond.fraction != null) return Number.isFinite(max) && max > 0 ? value / max : null;
  return value;
}

const round6 = (n) => Math.round(n * 1e6) / 1e6;

// ───────────────────────────── conditions ─────────────────────────────

/**
 * Condition registry. Each entry is `(cond, ctx) => boolean` where
 * ctx = { engine, inst, event, self, ownerId, world(id), nearby(radius), random() }.
 * Compose with `{ all:[...] }`, `{ any:[...] }`, `{ not: cond }`.
 * Integrators may add types with `registerCondition(type, fn)`.
 */
export const CONDITIONS = {
  'resource-above': (c, ctx) => {
    const { value, max } = resourceOf(ctx.self, c.resource);
    const v = compare(value, c, max);
    return v != null && v > (c.fraction ?? c.amount);
  },
  'resource-below': (c, ctx) => {
    const { value, max } = resourceOf(ctx.self, c.resource);
    const v = compare(value, c, max);
    return v != null && v < (c.fraction ?? c.amount);
  },
  'health-below': (c, ctx) => {
    const v = compare(ctx.self?.health, c, ctx.self?.maxHealth);
    return v != null && v < (c.fraction ?? c.amount);
  },
  'health-above': (c, ctx) => {
    const v = compare(ctx.self?.health, c, ctx.self?.maxHealth);
    return v != null && v > (c.fraction ?? c.amount);
  },
  'has-status': (c, ctx) => hasStatus(ctx.self, c.status),
  'target-has-status': (c, ctx) => {
    const id = ctx.event?.targetId;
    return id != null && hasStatus(ctx.world(id), c.status);
  },
  'event-status': (c, ctx) => ctx.event?.status === c.status,
  'element-is': (c, ctx) => {
    const els = c.elements ?? [c.element];
    const ev = ctx.event;
    if (!ev) return false;
    return els.includes(ev.element) || (ev.elements ?? []).some((e) => els.includes(e));
  },
  'ability-tag': (c, ctx) => {
    const tags = c.tags ?? [c.tag];
    return (ctx.event?.abilityTags ?? []).some((t) => tags.includes(t));
  },
  'caster-kind': (c, ctx) => (c.kinds ?? [c.kind]).includes(ctx.inst.ownerKind ?? ctx.self?.kind),
  'ally-count': (c, ctx) => inRange(ctx.nearby(c.radius ?? Infinity, 'allies').length, c),
  'enemy-count': (c, ctx) => inRange(ctx.nearby(c.radius ?? Infinity, 'enemies').length, c),
  'stack-count': (c, ctx) => inRange(ctx.inst.stacks, c),
  chance: (c, ctx) => ctx.random() < (c.p ?? c.chance ?? 0),
  'turn-mod': (c, ctx) => {
    const turn = ctx.engine.turnOf(ctx.ownerId);
    const every = Math.max(1, c.every | 0);
    return turn > 0 && turn % every === ((c.offset ?? 0) % every);
  }
};

function inRange(n, c) {
  return n >= (c.min ?? -Infinity) && n <= (c.max ?? Infinity);
}

/** Register (or override) a condition type. */
export function registerCondition(type, fn) {
  if (typeof type !== 'string' || typeof fn !== 'function') throw new TypeError('registerCondition(type, fn)');
  CONDITIONS[type] = fn;
}

/** Evaluate a (possibly composite) condition. Missing condition = true. */
export function evaluateCondition(cond, ctx) {
  if (cond == null) return true;
  if (Array.isArray(cond.all)) return cond.all.every((c) => evaluateCondition(c, ctx));
  if (Array.isArray(cond.any)) return cond.any.some((c) => evaluateCondition(c, ctx));
  if (cond.not !== undefined) return !evaluateCondition(cond.not, ctx);
  const fn = CONDITIONS[cond.type];
  if (!fn) throw new Error(`unknown passive condition "${cond.type}"`);
  return !!fn(cond, ctx);
}

function validateCondition(cond, path, errs) {
  if (cond == null) return;
  if (typeof cond !== 'object') { errs.push(`${path} must be an object`); return; }
  if (cond.all !== undefined || cond.any !== undefined) {
    const key = cond.all !== undefined ? 'all' : 'any';
    if (!Array.isArray(cond[key])) errs.push(`${path}.${key} must be an array`);
    else cond[key].forEach((c, i) => validateCondition(c, `${path}.${key}[${i}]`, errs));
    return;
  }
  if (cond.not !== undefined) { validateCondition(cond.not, `${path}.not`, errs); return; }
  if (!CONDITIONS[cond.type]) { errs.push(`${path}: unknown condition type "${cond.type}"`); return; }
  const t = cond.type;
  if (t === 'resource-above' || t === 'resource-below') {
    if (!RESOURCES.includes(cond.resource)) errs.push(`${path}: unknown resource "${cond.resource}"`);
  }
  if (['resource-above', 'resource-below', 'health-below', 'health-above'].includes(t)) {
    const v = cond.fraction ?? cond.amount;
    if (!Number.isFinite(v)) errs.push(`${path}: needs a finite fraction or amount`);
  }
  if (['has-status', 'target-has-status', 'event-status'].includes(t) && typeof cond.status !== 'string') {
    errs.push(`${path}: status must be a string`);
  }
  if (t === 'chance' && !(Number.isFinite(cond.p ?? cond.chance) && (cond.p ?? cond.chance) >= 0 && (cond.p ?? cond.chance) <= 1)) {
    errs.push(`${path}: chance p must be in [0,1]`);
  }
  if (t === 'turn-mod' && !(Number.isInteger(cond.every) && cond.every >= 1)) errs.push(`${path}: turn-mod every must be an integer >= 1`);
  if (t === 'caster-kind') {
    for (const k of cond.kinds ?? [cond.kind]) if (!CASTER_KINDS.includes(k)) errs.push(`${path}: unknown caster kind "${k}"`);
  }
}

// ───────────────────────────── validation ─────────────────────────────

/** Returns a list of human-readable problems; empty when valid. */
export function validatePassive(p) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  if (!p || typeof p !== 'object') return ['passive must be an object'];
  need(typeof p.id === 'string' && p.id.length > 0, 'id is required');
  need(PASSIVE_TRIGGERS.includes(p.trigger), `unknown trigger "${p.trigger}"`);
  need(p.effects === undefined || Array.isArray(p.effects), 'effects must be an array');
  (p.effects ?? []).forEach((fx, i) => {
    need(EFFECT_OPS.includes(fx?.op), `effects[${i}]: unknown op "${fx?.op}"`);
    need(EFFECT_TARGETS.includes(fx?.target ?? 'self'), `effects[${i}]: unknown target "${fx?.target}"`);
    need(fx?.amount === undefined || Number.isFinite(fx.amount), `effects[${i}]: amount must be finite`);
    need(fx?.op !== 'status' || typeof fx.status === 'string', `effects[${i}]: status op needs a status`);
    need(fx?.duration === undefined || (Number.isFinite(fx.duration) && fx.duration >= 0), `effects[${i}]: duration must be >= 0`);
    need(fx?.scaleBy === undefined || SCALE_BY.includes(fx.scaleBy), `effects[${i}]: unknown scaleBy "${fx?.scaleBy}"`);
    need(fx?.op !== 'resource' || RESOURCES.includes(fx.resource), `effects[${i}]: resource op needs a known resource`);
  });
  if (p.stats !== undefined) {
    need(p.stats && typeof p.stats === 'object' && !Array.isArray(p.stats), 'stats must be an object');
    for (const [k, v] of Object.entries(p.stats ?? {})) need(Number.isFinite(v) && v >= 0, `stats["${k}"] must be a finite number >= 0`);
  }
  const nonNeg = (k) => need(p[k] === undefined || (Number.isFinite(p[k]) && p[k] >= 0), `${k} must be a finite number >= 0`);
  const pos = (k) => need(p[k] === undefined || (Number.isFinite(p[k]) && p[k] > 0), `${k} must be a finite number > 0`);
  nonNeg('cooldown'); nonNeg('cooldownTurns'); pos('stackDecay'); pos('interval'); pos('radius'); pos('duration'); pos('buffDuration');
  need(p.maxStacks === undefined || (Number.isInteger(p.maxStacks) && p.maxStacks >= 1), 'maxStacks must be an integer >= 1');
  need(p.priority === undefined || Number.isFinite(p.priority), 'priority must be finite');
  need(p.subject === undefined || SUBJECTS.includes(p.subject), `unknown subject "${p.subject}"`);
  need(p.stackMode === undefined || STACK_MODES.includes(p.stackMode), `unknown stackMode "${p.stackMode}"`);
  need(p.stackMode !== 'burst' || p.maxStacks >= 1, 'stackMode "burst" needs maxStacks');
  need(p.auraTargets === undefined || AURA_TARGETS.includes(p.auraTargets), `unknown auraTargets "${p.auraTargets}"`);
  need(p.trigger !== 'interval' || Number.isFinite(p.interval), 'interval trigger needs interval');
  need(p.trigger !== 'aura' || Number.isFinite(p.radius), 'aura trigger needs radius');
  need(p.trigger !== 'threshold' || p.condition != null, 'threshold trigger needs a condition');
  if (p.casters !== undefined) {
    need(Array.isArray(p.casters) && p.casters.length > 0, 'casters must be a non-empty array');
    for (const c of p.casters ?? []) need(CASTER_KINDS.includes(c), `unknown caster kind "${c}"`);
  }
  validateCondition(p.condition, 'condition', errs);
  return errs;
}

// ───────────────────────────── engine ─────────────────────────────

const clone = (v) => (v === undefined ? undefined : structuredClone(v));

/**
 * Deterministic passive runtime.
 *
 * World access: `setWorld(getEntity, { nearby, ids })`.
 *   getEntity(id) -> { health, maxHealth, resources, maxResources?, statuses, position, team, kind }
 *   nearby(id, radius) -> ids (or entities with `.id`) within radius (optional)
 *   ids() -> every entity id the engine may consider (optional)
 * Without `nearby`, the engine scans `ids()` (or every owner / event id it has
 * seen) and measures planar distance itself.
 */
export class PassiveEngine {
  constructor({ seed = 1, cascade = true, maxDepth = MAX_DEPTH } = {}) {
    this.seed = seed >>> 0;
    this.cascade = cascade;
    this.maxDepth = maxDepth;
    this._draws = 0;
    this._rand = rng(this.seed);
    this._seq = 0;
    this.now = 0;
    this._instances = new Map();
    this._turns = new Map();
    this._known = new Set();
    this._getEntity = () => ({});
    this._nearbyFn = null;
    this._idsFn = null;
  }

  // ── world ──
  setWorld(getEntity, { nearby = null, ids = null } = {}) {
    this._getEntity = typeof getEntity === 'function' ? getEntity : () => ({});
    this._nearbyFn = nearby;
    this._idsFn = ids;
    return this;
  }

  _entity(id) { return (id == null ? null : this._getEntity(id)) ?? {}; }

  _random() { this._draws++; return this._rand(); }

  _candidateIds() {
    const ids = this._idsFn ? this._idsFn() : [...this._known];
    return [...new Set(ids)];
  }

  /** Entities around `ownerId` within `radius`, filtered by relation, sorted by id. Excludes the owner. */
  nearby(ownerId, radius = Infinity, relation = 'all') {
    const me = this._entity(ownerId);
    let ids;
    if (this._nearbyFn) {
      ids = (this._nearbyFn(ownerId, radius) ?? []).map((e) => (typeof e === 'object' && e ? e.id : e));
    } else {
      ids = this._candidateIds().filter((id) => {
        if (id === ownerId) return false;
        if (radius === Infinity) return true;
        return distance(me.position, this._entity(id).position) <= radius;
      });
    }
    ids = ids.filter((id) => id != null && id !== ownerId);
    if (relation !== 'all') {
      ids = ids.filter((id) => {
        const ally = this._entity(id).team === me.team;
        return relation === 'allies' ? ally : !ally;
      });
    }
    return [...new Set(ids)].sort(cmpId);
  }

  // ── attachment ──
  attach(ownerId, passive, { ownerKind, source } = {}) {
    const problems = validatePassive(passive);
    if (problems.length) throw new Error(`invalid passive "${passive?.id}": ${problems.join('; ')}`);
    if (ownerKind !== undefined && !CASTER_KINDS.includes(ownerKind)) throw new Error(`unknown caster kind "${ownerKind}"`);
    if (passive.casters && ownerKind && !passive.casters.includes(ownerKind)) {
      throw new Error(`passive "${passive.id}" cannot be held by a ${ownerKind}`);
    }
    const seq = ++this._seq;
    const id = `${ownerId}/${passive.id}#${seq}`;
    const p = structuredClone(passive);
    this._instances.set(id, {
      id, seq, ownerId, ownerKind: ownerKind ?? null, source: source ?? null, passive: p,
      stacks: 0, lastStackAt: this.now, readyAt: -Infinity, readyTurn: -Infinity,
      attachedAt: this.now, expiresAt: p.duration ? this.now + p.duration : Infinity,
      activeUntil: -Infinity, nextAt: this._needsPulse(p) ? this.now + (p.interval ?? 1) : null,
      armed: true, fired: 0
    });
    this._known.add(ownerId);
    return id;
  }

  _needsPulse(p) { return p.trigger === 'interval' || (p.trigger === 'aura' && (p.effects ?? []).length > 0); }

  detach(instanceId) { return this._instances.delete(instanceId); }

  detachAll(ownerId) {
    let n = 0;
    for (const [id, inst] of this._instances) if (inst.ownerId === ownerId) { this._instances.delete(id); n++; }
    return n;
  }

  /** Instance ids held by an owner (or all), in deterministic order. */
  instances(ownerId) {
    return this._sorted().filter((i) => ownerId === undefined || i.ownerId === ownerId).map((i) => i.id);
  }

  /** Read-only copy of an instance's runtime state (stacks, cooldown, …). */
  inspect(instanceId) {
    const i = this._instances.get(instanceId);
    if (!i) return null;
    return {
      id: i.id, ownerId: i.ownerId, passiveId: i.passive.id, ownerKind: i.ownerKind, stacks: i.stacks,
      readyAt: i.readyAt, readyTurn: i.readyTurn, expiresAt: i.expiresAt, activeUntil: i.activeUntil,
      armed: i.armed, fired: i.fired
    };
  }

  turnOf(ownerId) { return this._turns.get(ownerId) ?? 0; }

  _sorted() {
    return [...this._instances.values()].sort((a, b) => (b.passive.priority ?? 0) - (a.passive.priority ?? 0) || a.seq - b.seq);
  }

  _ctx(inst, event) {
    const ownerId = inst.ownerId;
    return {
      engine: this, inst, event: event ?? null, ownerId,
      self: this._entity(ownerId),
      world: (id) => this._entity(id),
      nearby: (radius, relation) => this.nearby(ownerId, radius, relation),
      random: () => this._random()
    };
  }

  _alive(inst, t) { return t < inst.expiresAt; }

  // ── firing ──
  _fire(inst, trigger, event, t) {
    const p = inst.passive;
    if (!this._alive(inst, t)) return null;
    if (t < inst.readyAt || this.turnOf(inst.ownerId) < inst.readyTurn) return null;
    const ctx = this._ctx(inst, event);
    // Threshold conditions were already evaluated by the edge detector.
    if (trigger !== 'threshold' && !evaluateCondition(p.condition, ctx)) return null;

    let stacksForEffects = inst.stacks;
    if (p.maxStacks) {
      inst.stacks = Math.min(p.maxStacks, inst.stacks + 1);
      inst.lastStackAt = t;
      stacksForEffects = inst.stacks;
      if (p.stackMode === 'burst') {
        if (inst.stacks < p.maxStacks) return null;
        inst.stacks = 0;
      }
    }
    inst.readyAt = t + (p.cooldown ?? 0);
    if (p.cooldownTurns) inst.readyTurn = this.turnOf(inst.ownerId) + p.cooldownTurns;
    if (p.buffDuration) inst.activeUntil = t + p.buffDuration;
    inst.fired++;
    const effects = this._resolveEffects(inst, p.effects ?? [], event, stacksForEffects, ctx);
    return { instanceId: inst.id, passiveId: p.id, ownerId: inst.ownerId, trigger, time: t, effects };
  }

  _resolveEffects(inst, list, event, stacks, ctx) {
    const out = [];
    const radius = inst.passive.radius ?? Infinity;
    for (const fx of list) {
      const { target = 'self', scaleBy, factor, ...rest } = fx;
      let amount = fx.amount ?? 0;
      if (scaleBy === 'stacks') amount *= stacks;
      else if (scaleBy === 'allies') amount *= ctx.nearby(fx.radius ?? radius, 'allies').length;
      else if (scaleBy === 'enemies') amount *= ctx.nearby(fx.radius ?? radius, 'enemies').length;
      else if (scaleBy === 'event-amount') amount *= event?.amount ?? 0;
      amount = round6(amount);
      let ids;
      if (target === 'self') ids = [inst.ownerId];
      else if (target === 'source') ids = [event?.sourceId];
      else if (target === 'target') ids = [event?.targetId];
      else ids = ctx.nearby(fx.radius ?? radius, target);
      for (const targetId of ids) {
        if (targetId == null) continue;
        out.push({ ...clone(rest), amount, targetId });
      }
    }
    return out;
  }

  _matches(inst, trigger, event) {
    const subject = inst.passive.subject ?? DEFAULT_SUBJECT[trigger];
    if (subject === 'any') return event.sourceId === inst.ownerId || event.targetId === inst.ownerId;
    return event[subject === 'source' ? 'sourceId' : 'targetId'] === inst.ownerId;
  }

  _dispatch(event, fired, t) {
    const triggers = EVENT_TRIGGERS[event.type] ?? [];
    const apps = [];
    if (!triggers.length) return apps;
    for (const inst of this._sorted()) {
      const trig = inst.passive.trigger;
      if (!EVENT_DRIVEN.has(trig) || !triggers.includes(trig)) continue;
      if (fired.has(inst.id) || !this._matches(inst, trig, event)) continue;
      const app = this._fire(inst, trig, event, t);
      if (app) { fired.add(inst.id); apps.push(app); }
    }
    return apps;
  }

  /** Edge-triggered thresholds: fire on false→true, re-arm on true→false. */
  _thresholds(event, fired, t) {
    const apps = [];
    for (const inst of this._sorted()) {
      if (inst.passive.trigger !== 'threshold' || !this._alive(inst, t)) continue;
      const ok = evaluateCondition(inst.passive.condition, this._ctx(inst, event));
      if (!ok) { inst.armed = true; continue; }
      if (!inst.armed || fired.has(inst.id)) continue;
      inst.armed = false;
      const app = this._fire(inst, 'threshold', event, t);
      if (app) { fired.add(inst.id); apps.push(app); }
    }
    return apps;
  }

  _derive(app, parent, depth, t) {
    const out = [];
    for (const fx of app.effects) {
      if (fx.op !== 'damage' && fx.op !== 'status') continue;
      out.push({
        type: fx.op === 'damage' ? 'hit' : 'status',
        sourceId: app.ownerId, targetId: fx.targetId, amount: fx.op === 'damage' ? fx.amount : undefined,
        status: fx.status, element: fx.element ?? null, abilityTags: ['passive', app.passiveId],
        time: t, depth, passive: app.instanceId, parent: parent.type
      });
    }
    return out;
  }

  _run(roots, t, fired) {
    const out = [];
    const queue = roots.map((r) => ({ event: r.event, depth: r.depth, apps: r.apps }));
    while (queue.length) {
      const { event, depth, apps: pre } = queue.shift();
      if (event?.sourceId != null) this._known.add(event.sourceId);
      if (event?.targetId != null) this._known.add(event.targetId);
      const apps = pre ?? [...this._dispatch(event, fired, t), ...this._thresholds(event, fired, t)];
      out.push(...apps);
      if (!this.cascade || depth >= this.maxDepth) continue;
      for (const app of apps) {
        for (const ev of this._derive(app, event ?? { type: app.trigger }, depth + 1, t)) {
          queue.push({ event: ev, depth: depth + 1 });
        }
      }
    }
    return out;
  }

  /**
   * Feed one gameplay event. Returns triggered applications (including those
   * cascaded from passive damage/status effects, up to MAX_DEPTH), ordered by
   * priority desc then attach order, breadth-first by cascade depth.
   * An instance fires at most once per emit(); ids listed in `event.chain`
   * are treated as already fired (for hosts that re-feed effects themselves).
   */
  emit(event) {
    const t = Number.isFinite(event?.time) ? event.time : this.now;
    this.now = Math.max(this.now, t);
    const fired = new Set(event?.chain ?? []);
    return this._run([{ event, depth: event?.depth ?? 0 }], t, fired);
  }

  /** Advance time: stack decay, timed expiry, interval / aura pulses, thresholds. */
  step(dt = 0, now) {
    const t = Number.isFinite(now) ? now : this.now + dt;
    this.now = Math.max(this.now, t);
    const fired = new Set();
    const apps = [];
    for (const inst of this._sorted()) {
      const p = inst.passive;
      // stack decay
      if (p.stackDecay && inst.stacks > 0) {
        while (inst.stacks > 0 && t - inst.lastStackAt >= p.stackDecay) {
          inst.stacks--; inst.lastStackAt += p.stackDecay;
        }
      }
      // pulses
      if (inst.nextAt != null) {
        const iv = p.interval ?? 1;
        let guard = 0;
        while (inst.nextAt <= t && inst.nextAt <= inst.expiresAt && guard++ < 1000) {
          const at = inst.nextAt;
          inst.nextAt += iv;
          if (fired.has(inst.id)) continue;
          const app = this._fire(inst, p.trigger, null, at);
          if (app) { fired.add(inst.id); apps.push(app); }
        }
        if (guard >= 1000) inst.nextAt = t + iv;
      }
    }
    // expiry (after the last pulse that fits inside the lifetime)
    for (const inst of this._sorted()) {
      if (inst.expiresAt <= t) {
        this._instances.delete(inst.id);
        if (inst.passive.onExpire?.length) {
          const ctx = this._ctx(inst, null);
          apps.push({ instanceId: inst.id, passiveId: inst.passive.id, ownerId: inst.ownerId, trigger: 'expire', time: inst.expiresAt,
            effects: this._resolveEffects(inst, inst.passive.onExpire, null, inst.stacks, ctx) });
        }
      }
    }
    apps.push(...this._thresholds(null, fired, t));
    return this._run([{ event: null, depth: 0, apps }], t, fired);
  }

  _turn(ownerId, trigger) {
    const t = this.now;
    const fired = new Set();
    const apps = [];
    for (const inst of this._sorted()) {
      if (inst.ownerId !== ownerId || inst.passive.trigger !== trigger) continue;
      const app = this._fire(inst, trigger, { type: trigger, sourceId: ownerId, time: t }, t);
      if (app) { fired.add(inst.id); apps.push(app); }
    }
    apps.push(...this._thresholds(null, fired, t));
    return this._run([{ event: null, depth: 0, apps }], t, fired);
  }

  /** Turn mode: advance the owner's turn counter, fire on-turn-start passives. */
  turnStart(ownerId) {
    this._turns.set(ownerId, this.turnOf(ownerId) + 1);
    this._known.add(ownerId);
    return this._turn(ownerId, 'on-turn-start');
  }

  /** Turn mode: fire on-turn-end passives. */
  turnEnd(ownerId) { return this._turn(ownerId, 'on-turn-end'); }

  // ── stats ──
  _statFactor(inst, value) {
    const p = inst.passive;
    if (p.maxStacks && p.stackMode !== 'burst') return 1 + (value - 1) * inst.stacks;
    return value;
  }

  _statsActive(inst, t) {
    const p = inst.passive;
    if (!this._alive(inst, t) || !p.stats) return false;
    if (STATIC_TRIGGERS.has(p.trigger)) return evaluateCondition(p.condition, this._ctx(inst, null));
    if (p.buffDuration) return t < inst.activeUntil;
    if (p.maxStacks && p.stackMode !== 'burst') return inst.stacks > 0;
    return false;
  }

  _auraCovers(inst, ownerId) {
    const p = inst.passive;
    const rel = p.auraTargets ?? 'allies';
    if (inst.ownerId === ownerId) return rel !== 'enemies' && p.auraSelf !== false;
    const me = this._entity(inst.ownerId), other = this._entity(ownerId);
    if (distance(me.position, other.position) > p.radius) return false;
    if (rel === 'all') return true;
    return (me.team === other.team) === (rel === 'allies');
  }

  /**
   * Aggregated multiplicative stat modifiers acting on `ownerId`: its own
   * always / active / stacking passives plus every aura that covers it.
   * Keys are free-form ('range.scale', 'cooldown.scale', 'potency.scale',
   * 'damageTaken.scale', 'damage.scale', …); absent keys mean 1.
   */
  statsFor(ownerId) {
    const t = this.now;
    const out = {};
    for (const inst of this._sorted()) {
      const p = inst.passive;
      if (!p.stats) continue;
      if (p.trigger === 'aura') {
        if (!this._auraCovers(inst, ownerId)) continue;
      } else if (inst.ownerId !== ownerId) continue;
      if (!this._statsActive(inst, t)) continue;
      for (const [k, v] of Object.entries(p.stats)) out[k] = round6((out[k] ?? 1) * this._statFactor(inst, v));
    }
    return out;
  }

  /**
   * Return a scaled plain copy of an ability-like object (compiled or not).
   * Never mutates the input. Scales range, radius, duration, cooldown,
   * castTime, cost.amount, effect amounts (potency.scale × <op>.scale) and,
   * when present, the turn view (cooldownTurns / durationTurns, ceil).
   */
  applyToAbility(ownerId, ability) {
    const s = this.statsFor(ownerId);
    const out = structuredClone(ability);
    const g = (k) => s[k] ?? 1;
    for (const k of ['range', 'radius', 'duration', 'cooldown', 'castTime']) {
      if (Number.isFinite(out[k])) out[k] = round6(out[k] * g(`${k}.scale`));
    }
    if (out.cost && Number.isFinite(out.cost.amount)) out.cost.amount = round6(out.cost.amount * g('cost.scale'));
    if (Array.isArray(out.effects)) {
      for (const fx of out.effects) {
        if (Number.isFinite(fx?.amount)) fx.amount = round6(fx.amount * g('potency.scale') * g(`${fx.op}.scale`));
        if (Number.isFinite(fx?.duration)) fx.duration = round6(fx.duration * g('duration.scale'));
      }
    }
    if (out.turn && typeof out.turn === 'object') {
      if (Number.isFinite(out.turn.cooldownTurns)) out.turn.cooldownTurns = Math.ceil(round6(out.turn.cooldownTurns * g('cooldown.scale')));
      if (Number.isFinite(out.turn.durationTurns)) out.turn.durationTurns = Math.ceil(round6(out.turn.durationTurns * g('duration.scale')));
    }
    return out;
  }

  // ── determinism ──
  snapshot() {
    const enc = (n) => (n === Infinity ? 'inf' : n === -Infinity ? '-inf' : n);
    return {
      format: 'collective-passives@1', seed: this.seed, draws: this._draws, seq: this._seq, now: this.now,
      turns: [...this._turns].sort((a, b) => cmpId(a[0], b[0])),
      known: [...this._known].sort(cmpId),
      instances: [...this._instances.values()].sort((a, b) => a.seq - b.seq).map((i) => ({
        ...i, passive: structuredClone(i.passive), readyAt: enc(i.readyAt), readyTurn: enc(i.readyTurn),
        expiresAt: enc(i.expiresAt), activeUntil: enc(i.activeUntil)
      }))
    };
  }

  restore(snap) {
    const dec = (n) => (n === 'inf' ? Infinity : n === '-inf' ? -Infinity : n);
    this.seed = snap.seed >>> 0;
    this._rand = rng(this.seed);
    this._draws = 0;
    for (let i = 0; i < snap.draws; i++) this._random();
    this._seq = snap.seq;
    this.now = snap.now;
    this._turns = new Map(snap.turns);
    this._known = new Set(snap.known);
    this._instances = new Map(snap.instances.map((i) => [i.id, {
      ...structuredClone(i), readyAt: dec(i.readyAt), readyTurn: dec(i.readyTurn),
      expiresAt: dec(i.expiresAt), activeUntil: dec(i.activeUntil)
    }]));
    return this;
  }
}

function cmpId(a, b) {
  const sa = String(a), sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

// ───────────────────────────── library ─────────────────────────────

const deepFreeze = (o) => {
  for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v);
  return Object.freeze(o);
};

/** Ready-made passives spanning every caster kind. */
export const PASSIVE_LIBRARY = deepFreeze({
  kindling: {
    id: 'kindling', name: 'Kindling', trigger: 'on-hit',
    condition: { type: 'element-is', element: 'fire' },
    maxStacks: 3, stackMode: 'burst', stackDecay: 4,
    effects: [
      { op: 'damage', amount: 30, target: 'target', element: 'fire' },
      { op: 'status', status: 'burning', duration: 3, target: 'target' }
    ]
  },
  'last-stand': {
    id: 'last-stand', name: 'Last Stand', trigger: 'threshold',
    condition: { type: 'health-below', fraction: 0.3 },
    stats: { 'damageTaken.scale': 0.6 }, buffDuration: 5, cooldown: 30, priority: 10,
    effects: [{ op: 'shield', amount: 20, target: 'self' }]
  },
  thorns: {
    id: 'thorns', name: 'Thorns', trigger: 'on-damaged',
    effects: [{ op: 'damage', amount: 0.3, scaleBy: 'event-amount', target: 'source' }]
  },
  overclock: {
    id: 'overclock', name: 'Overclock', trigger: 'always', casters: ['vehicle'],
    condition: { type: 'resource-above', resource: 'heat', fraction: 0.8 },
    stats: { 'potency.scale': 1.25, 'cooldown.scale': 0.85 }
  },
  garrison: {
    id: 'garrison', name: 'Garrison', trigger: 'aura', casters: ['building'],
    radius: 8, auraTargets: 'allies', stats: { 'damageTaken.scale': 0.85 }
  },
  tithe: {
    id: 'tithe', name: 'Tithe', trigger: 'on-turn-start', casters: ['civilization'], radius: 50,
    effects: [{ op: 'resource', resource: 'influence', amount: 2, scaleBy: 'allies', target: 'self' }]
  },
  deathrattle: {
    id: 'deathrattle', name: 'Deathrattle', trigger: 'on-kill', subject: 'target', casters: ['card', 'creature'],
    effects: [
      { op: 'spawn', amount: 1, unit: 'ember-whelp', target: 'self' },
      { op: 'damage', amount: 10, target: 'source' }
    ]
  },
  'storm-conduit': {
    id: 'storm-conduit', name: 'Storm Conduit', trigger: 'on-status',
    condition: { type: 'event-status', status: 'charged' }, cooldown: 2,
    effects: [
      { op: 'resource', resource: 'energy', amount: 15, target: 'self' },
      { op: 'haste', amount: 0.2, duration: 3, target: 'self' }
    ]
  },
  'tidal-memory': {
    id: 'tidal-memory', name: 'Tidal Memory', trigger: 'on-turn-start',
    condition: { type: 'turn-mod', every: 3 },
    effects: [{ op: 'heal', amount: 25, target: 'self' }, { op: 'cleanse', amount: 1, target: 'self' }]
  },
  bloodlust: {
    id: 'bloodlust', name: 'Bloodlust', trigger: 'on-kill', casters: ['creature', 'humanoid'],
    maxStacks: 5, stackDecay: 10, stats: { 'potency.scale': 1.08 }
  },
  monsoon: {
    id: 'monsoon', name: 'Monsoon', trigger: 'interval', casters: ['environment'], interval: 3, radius: 12,
    condition: { type: 'chance', p: 0.5 },
    effects: [{ op: 'status', status: 'wet', duration: 4, target: 'enemies', element: 'water' }]
  },
  'arcane-focus': {
    id: 'arcane-focus', name: 'Arcane Focus', trigger: 'always',
    condition: { type: 'resource-above', resource: 'mana', fraction: 0.5 },
    stats: { 'range.scale': 1.2 }
  },
  quickdraw: {
    id: 'quickdraw', name: 'Quickdraw', trigger: 'on-cast', casters: ['card'], cooldownTurns: 1,
    condition: { type: 'ability-tag', tag: 'spell' },
    effects: [{ op: 'resource', resource: 'mana', amount: 1, target: 'self' }]
  },
  'pack-tactics': {
    id: 'pack-tactics', name: 'Pack Tactics', trigger: 'always', casters: ['creature'],
    condition: { type: 'ally-count', radius: 6, min: 2 },
    stats: { 'potency.scale': 1.15 }
  },
  'reactive-plating': {
    id: 'reactive-plating', name: 'Reactive Plating', trigger: 'on-damaged', casters: ['vehicle', 'building'],
    condition: { type: 'chance', p: 0.25 }, cooldown: 3,
    effects: [{ op: 'shield', amount: 15, target: 'self' }]
  },
  sanctuary: {
    id: 'sanctuary', name: 'Sanctuary', trigger: 'aura', casters: ['building'], radius: 10, interval: 2,
    effects: [{ op: 'heal', amount: 5, target: 'allies' }]
  },
  'war-economy': {
    id: 'war-economy', name: 'War Economy', trigger: 'on-turn-end', casters: ['civilization'], radius: 30,
    condition: { type: 'enemy-count', radius: 30, min: 1 },
    effects: [{ op: 'resource', resource: 'influence', amount: 1, scaleBy: 'enemies', target: 'self' }]
  },
  'gale-ward': {
    id: 'gale-ward', name: 'Gale Ward', trigger: 'aura', casters: ['environment'], radius: 15,
    auraTargets: 'enemies', stats: { 'range.scale': 0.8 }
  },
  'scorched-earth': {
    id: 'scorched-earth', name: 'Scorched Earth', trigger: 'on-kill',
    condition: { all: [{ type: 'element-is', element: 'fire' }, { not: { type: 'target-has-status', status: 'wet' } }] },
    effects: [{ op: 'terrain', amount: 1, duration: 6, target: 'target', element: 'fire' }]
  },
  'static-buildup': {
    id: 'static-buildup', name: 'Static Buildup', trigger: 'on-hit',
    condition: { any: [{ type: 'element-is', element: 'storm' }, { type: 'target-has-status', status: 'wet' }] },
    effects: [{ op: 'status', status: 'charged', duration: 2, target: 'target', element: 'storm' }]
  }
});
