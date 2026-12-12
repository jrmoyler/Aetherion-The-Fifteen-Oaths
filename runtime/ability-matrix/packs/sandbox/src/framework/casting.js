/**
 * Ability Framework — Universal Casting API.
 *
 * One API for real-time, turn-based and vehicle casting by every caster kind
 * (humanoid, card, vehicle, building, creature, civilization, environment).
 *
 *   const s = new CastingSession({ mode: 'realtime', seed: 7 });
 *   s.addCaster(createCaster({ id: 'mage', kind: 'humanoid', team: 'blue', abilities: [fireball] }));
 *   s.canCast('mage', 'fireball', { unit: 'orc' });   // { ok, reason }
 *   s.cast('mage', 'fireball', { unit: 'orc' });      // { ok, castId, events }
 *   s.step(0.1);                                       // time, cooldowns, channels, passives, combat
 *
 * The session owns a small, deterministic entity state (health, shield,
 * resources, statuses, positions) for its casters. It feeds an optional
 * PassiveEngine (always present; one is created when none is passed), an
 * optional CombatStateManager and an optional CompositionLayer, and writes
 * every observable change to one ordered event log. Same seed + same command
 * sequence → identical event log.
 *
 * Reference: docs/framework/casting-api.md
 */
import { CASTER_KINDS, CAST_MODES, COMPILED_FORMAT, rng, stableStringify, hash32 } from './schema.js';
import { compile } from './compiler.js';
import { PassiveEngine, PASSIVE_LIBRARY } from './passives.js';
import { CompositionLayer, toUcsmEvent } from './composition.js';
import { STATUS_OF, isElement } from '../combat/ucsm/ontology.js';

export const CASTING_FORMAT = 'collective-casting-session@1';

/** Reason codes a CastResult / canCast() may carry. */
export const CAST_ERRORS = Object.freeze({
  UNKNOWN_CASTER: 'unknown-caster',
  UNKNOWN_ABILITY: 'unknown-ability',
  DEAD: 'caster-dead',
  WRONG_KIND: 'wrong-caster-kind',
  ON_COOLDOWN: 'on-cooldown',
  INSUFFICIENT_RESOURCE: 'insufficient-resource',
  OUT_OF_RANGE: 'out-of-range',
  NO_TARGET: 'no-target',
  INVALID_TARGET: 'invalid-target',
  NOT_YOUR_TURN: 'not-your-turn',
  NO_ACTION_POINTS: 'no-action-points',
  ALREADY_CASTING: 'already-casting',
  SILENCED: 'silenced',
  STUNNED: 'stunned',
  OUT_OF_ARC: 'out-of-arc',
  NO_HARDPOINT: 'no-hardpoint',
  OVERHEATED: 'overheated',
  NOT_IN_HAND: 'not-in-hand',
  IMMOBILE: 'immobile',
  UNKNOWN_CAST: 'unknown-cast',
  NOT_CHARGING: 'not-charging'
});

/** Statuses that stop a caster from casting. */
export const STUN_STATUSES = Object.freeze(['stunned', 'frozen', 'suppressed']);
export const SILENCE_STATUSES = Object.freeze(['silenced']);
/** Statuses `cleanse` keeps (everything else is removable). */
const HELPFUL_STATUSES = new Set(['shielded', 'hasted', 'warded', 'fortified', 'regrowing', 'amplified', 'sanctified']);
const HARMFUL_OPS = new Set(['damage', 'stun', 'slow', 'knockback', 'pull']);
const OP_STATUS = Object.freeze({ stun: 'stunned', slow: 'slowed', haste: 'hasted', shield: 'shielded' });
/** Seconds the element status of a harmful hit lasts (the combat manager's `exposure`). */
const EXPOSURE = 4;

const EPS = 1e-9;
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const clone = (v) => (v === undefined ? undefined : structuredClone(v));
const cmpId = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);

// ───────────────────────────── geometry ─────────────────────────────

function vec(p) {
  if (!p) return [0, 0, 0];
  if (Array.isArray(p)) return [Number(p[0]) || 0, Number(p[1]) || 0, Number(p[2]) || 0];
  return [Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => len(sub(a, b));
const norm = (a) => { const l = len(a); return l > EPS ? scale(a, 1 / l) : [0, 0, 1]; };
const snap3 = (a) => a.map((x) => Math.round(x * 1e6) / 1e6);

/** Yaw convention: facing θ (radians about +Y), forward = [sin θ, 0, cos θ]. */
export const forwardOf = (facing) => [Math.sin(facing), 0, Math.cos(facing)];
/** Rotate a local offset (x = right, z = forward) by a yaw. */
export function rotateY(offset, facing) {
  const [x, y, z] = vec(offset);
  const c = Math.cos(facing), s = Math.sin(facing);
  return [x * c + z * s, y, -x * s + z * c];
}
const yawOf = (d) => Math.atan2(d[0], d[2]);
const wrapAngle = (a) => { let x = a % (2 * Math.PI); if (x > Math.PI) x -= 2 * Math.PI; if (x < -Math.PI) x += 2 * Math.PI; return x; };

// ───────────────────────────── casters ─────────────────────────────

const isCompiled = (a) => a && typeof a === 'object' && a.format === COMPILED_FORMAT;

/**
 * Compile a caster's ability sources. A string source is an id looked up in
 * `library` (a Map id → CompiledAbility, e.g. an AbilityKit's); without a
 * library it is deferred until the caster joins a session that has one.
 */
function compileAbilities(caster, turnSeconds, library = null) {
  caster.abilities = new Map();
  for (const src of caster.abilitySources) {
    if (typeof src === 'string') {
      const found = library?.get(src);
      if (found) caster.abilities.set(found.id, found);
      else if (library) throw new Error(`caster "${caster.id}": unknown ability "${src}"`);
      continue;
    }
    const c = isCompiled(src) ? src : compile(src, { turnSeconds });
    caster.abilities.set(c.id, c);
  }
  return caster;
}

const sourceId = (src) => (typeof src === 'string' ? src : src?.id ?? src?.uid ?? null);

/**
 * Create a caster (plain data; give it to `CastingSession.addCaster`).
 * Kind-specific options:
 *   vehicle:      hardpoints [{id, abilityIds, arc=2π (radians, total), offset=[0,0,0] (local: x right, z forward), yaw=0}],
 *                 heat (resources.heat, default 0 / maxResources.heat 100), coolRate=10 per s, overheatLockout=2 s
 *   building:     footprint=1 (range is measured from the footprint edge); immobile
 *   card:         hand (ability ids, default all), deck=[] (ids for draw()); cards are discarded when played
 *   civilization: targets regions ({region:id}) or 'global'; no range limit
 *   environment:  schedule [{abilityId, interval (s) | everyTurns, target?, offset?}]; casts cost nothing
 * Common: regen {resource: perSecond | perTurn}, initiative, actionPoints (per turn), immobile, mount (caster id), tags.
 */
export function createCaster({
  id, kind = 'humanoid', team = 'neutral', position = [0, 0, 0], facing = 0, health = 100, maxHealth,
  resources = {}, maxResources, abilities = [], passives = [], mount = null,
  hardpoints = [], coolRate = 10, overheatLockout = 2, footprint = 1, immobile, hand, deck = [],
  schedule = [], regen = {}, initiative = 0, actionPoints, tags = [], turnSeconds = 1
} = {}) {
  if (id === undefined || id === null || id === '') throw new TypeError('createCaster: id is required');
  if (!CASTER_KINDS.includes(kind)) throw new TypeError(`createCaster: unknown caster kind "${kind}"`);
  const res = { ...resources };
  const maxRes = { ...(maxResources ?? resources) };
  if (kind === 'vehicle') { res.heat ??= 0; maxRes.heat ??= 100; }
  if (kind === 'civilization') res.influence ??= 0;
  const caster = {
    id: String(id), kind, team: String(team),
    position: vec(position), facing: Number(facing) || 0,
    health, maxHealth: maxHealth ?? health, shield: 0, alive: health > 0,
    resources: res, maxResources: maxRes, regen: { ...regen },
    statuses: [],
    abilitySources: [...abilities],
    abilities: new Map(),
    passives: passives.map(clone),
    mount: mount ?? null,
    hardpoints: kind === 'vehicle' ? hardpoints.map((h, i) => ({
      id: String(h.id ?? `hp${i}`), abilityIds: [...(h.abilityIds ?? [])], arc: h.arc ?? 2 * Math.PI,
      offset: vec(h.offset), yaw: h.yaw ?? 0
    })) : [],
    coolRate, overheatLockout, overheated: false, overheatUntil: -Infinity,
    footprint: kind === 'building' ? footprint : 0,
    immobile: immobile ?? kind === 'building',
    hand: null, deck: [...deck], discard: [],
    schedule: kind === 'environment' ? schedule.map((e) => ({ ...clone(e) })) : [],
    initiative, actionPointsPerTurn: actionPoints ?? null, actionPoints: 0, turnsTaken: 0,
    cooldowns: {}, casting: null, toggles: {}, tags: [...tags]
  };
  compileAbilities(caster, turnSeconds);
  if (kind === 'card') caster.hand = hand ? [...hand] : caster.abilitySources.map((src) => (isCompiled(src) ? src.id : sourceId(src))).filter(Boolean).map((x) => (typeof x === 'string' ? x : String(x)));
  return caster;
}

/** Does any op of this ability hurt? Decides which side area/global casts hit. */
export function isHarmful(ability) {
  return (ability.effects ?? []).some((fx) => HARMFUL_OPS.has(fx.op) || (fx.op === 'status' && fx.status && !HELPFUL_STATUSES.has(fx.status)));
}

// ───────────────────────────── session ─────────────────────────────

export class CastingSession {
  /**
   * @param {object} [opts]
   * @param {'realtime'|'turn'|'vehicle'} [opts.mode='realtime']  'vehicle' runs on the real-time clock
   * @param {number} [opts.seed=1]
   * @param {object} [opts.combat]       CombatStateManager to feed (optional)
   * @param {object} [opts.passives]     PassiveEngine (one is created when absent)
   * @param {object|boolean} [opts.composition]  CompositionLayer, or true for a default one
   * @param {number} [opts.turnSeconds=1]
   * @param {number} [opts.actionPointsPerTurn=1]
   * @param {string[]} [opts.turnOrder]  explicit initiative order (otherwise initiative desc, then id)
   * @param {Record<string,{position:number[], radius:number}>} [opts.regions]  named regions (civilization targets)
   * @param {boolean} [opts.elementalStatuses=true]  harmful hits leave their element's status (wet, burning…)
   * @param {boolean} [opts.applyCombatKills=false]  apply the combat manager's reaction kills to session casters
   * @param {Map<string,object>} [opts.library]  id → CompiledAbility, so casters may list ability ids
   * @param {Map<string,object>|object} [opts.passiveLibrary]  id → passive def, so casters may list passive ids
   */
  constructor({
    mode = 'realtime', seed = 1, combat = null, passives = null, composition = null, turnSeconds = 1,
    actionPointsPerTurn = 1, turnOrder = null, regions = {}, elementalStatuses = true, applyCombatKills = false,
    library = null, passiveLibrary = null
  } = {}) {
    if (!CAST_MODES.includes(mode)) throw new TypeError(`CastingSession: unknown mode "${mode}"`);
    if (!(Number.isFinite(turnSeconds) && turnSeconds > 0)) throw new TypeError('CastingSession: turnSeconds must be > 0');
    this.mode = mode;
    this.seed = seed >>> 0;
    this.turnSeconds = turnSeconds;
    this.actionPointsPerTurn = actionPointsPerTurn;
    this.elementalStatuses = elementalStatuses;
    this.applyCombatKills = applyCombatKills;
    this.combat = combat ?? null;
    /** Map id → CompiledAbility: string ability ids in addCaster() resolve here. */
    this.library = library ?? null;
    /** Map/object id → passive def: string passive ids in addCaster() resolve here, then in PASSIVE_LIBRARY. */
    this.passiveLibrary = passiveLibrary ?? null;
    this.passives = passives ?? new PassiveEngine({ seed: this.seed });
    this.composition = composition === true ? new CompositionLayer() : (composition || null);
    this.regions = new Map(Object.entries(regions).map(([k, r]) => [k, { position: vec(r.position), radius: r.radius ?? 5 }]));
    this.time = 0;
    this.turn = 0;
    this.round = 0;
    this.activeId = null;
    this._lastTurnId = null;
    this._explicitOrder = turnOrder ? [...turnOrder].map(String) : null;
    this._casters = new Map();
    this._pending = [];
    this._castSeq = 0;
    this._seq = 0;
    this._rand = rng(this.seed);
    this._draws = 0;
    this._listeners = new Map();
    this._passiveIds = new Map();
    this._schedules = new Map();
    /** Every event, in order. */
    this.events = [];
    this.passives.setWorld((id) => this._worldView(id), { ids: () => [...this._casters.keys()].sort(cmpId) });
  }

  // ── casters ──

  /** Add a caster (createCaster() output, or its options). Compiles its abilities with the session's turnSeconds. */
  addCaster(input) {
    const caster = input && input.abilities instanceof Map ? input : createCaster(input);
    if (this._casters.has(caster.id)) throw new Error(`addCaster: duplicate caster id "${caster.id}"`);
    compileAbilities(caster, this.turnSeconds, this.library ?? new Map());
    if (caster.kind === 'card' && !caster.hand) caster.hand = [...caster.abilities.keys()];
    caster.passives = caster.passives.map((p) => (typeof p === 'string' ? this._passiveById(p) : p));
    this._casters.set(caster.id, caster);
    const inst = [];
    for (const p of caster.passives) inst.push(this.passives.attach(caster.id, p, { ownerKind: caster.kind }));
    this._passiveIds.set(caster.id, inst);
    this._schedules.set(caster.id, caster.schedule.map((e) => ({ ...e, nextAt: e.offset ?? e.interval ?? 1 })));
    this._combatUpsert(caster);
    this._emit({ type: 'caster-added', sourceId: caster.id, kind: caster.kind, team: caster.team });
    return caster;
  }

  _passiveById(id) {
    const lib = this.passiveLibrary;
    const found = lib instanceof Map ? lib.get(id) : lib?.[id];
    const p = found ?? PASSIVE_LIBRARY[id];
    if (!p) throw new Error(`unknown passive "${id}"`);
    return structuredClone(p);
  }

  removeCaster(id) {
    const c = this._casters.get(String(id));
    if (!c) return false;
    this._pending = this._pending.filter((r) => r.casterId !== c.id);
    this.passives.detachAll(c.id);
    this._casters.delete(c.id);
    this._schedules.delete(c.id);
    if (this.combat) this.combat.setAlive(c.id, false);
    if (this.activeId === c.id) this.activeId = null;
    this._emit({ type: 'caster-removed', sourceId: c.id });
    return true;
  }

  caster(id) { return this._casters.get(String(id)) ?? null; }

  /** Casters sorted by id. */
  casters() { return [...this._casters.values()].sort((a, b) => cmpId(a.id, b.id)); }

  addRegion(id, { position, radius = 5 }) { this.regions.set(String(id), { position: vec(position), radius }); return this; }

  /** Move a caster. Buildings (and `immobile` casters) refuse. */
  move(casterId, position, facing) {
    const c = this.caster(casterId);
    if (!c) return { ok: false, reason: CAST_ERRORS.UNKNOWN_CASTER };
    if (c.immobile) return { ok: false, reason: CAST_ERRORS.IMMOBILE };
    if (position) c.position = vec(position);
    if (Number.isFinite(facing)) c.facing = facing;
    this._combatUpsert(c);
    return { ok: true };
  }

  /** Card casters: move `count` ability ids from the front of the deck into the hand. */
  draw(casterId, count = 1) {
    const c = this.caster(casterId);
    if (!c || !c.hand) return [];
    const drawn = c.deck.splice(0, count);
    c.hand.push(...drawn);
    for (const abilityId of drawn) this._emit({ type: 'card-drawn', sourceId: c.id, abilityId });
    return drawn;
  }

  posOf(c) {
    if (c.mount) { const m = this._casters.get(c.mount); if (m) return [...m.position]; }
    return [...c.position];
  }

  // ── subscriptions ──

  /** Subscribe to one event type ('*' for all). Returns an unsubscribe function. */
  on(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) {
    const l = this._listeners.get(type);
    if (l) this._listeners.set(type, l.filter((f) => f !== fn));
  }

  _emit(ev) {
    const out = { seq: ++this._seq, time: r6(this.time), ...(this.mode === 'turn' ? { turn: this.turn } : {}), ...ev };
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    this.events.push(out);
    for (const fn of this._listeners.get(out.type) ?? []) fn(out);
    for (const fn of this._listeners.get('*') ?? []) fn(out);
    return out;
  }

  _random() { this._draws++; return this._rand(); }

  // ── turn order ──

  /** Initiative order: explicit order if given, else initiative desc then id. Environment casters act on schedules, not turns. */
  get turnOrder() {
    if (this._explicitOrder) return this._explicitOrder.filter((id) => this._casters.get(id)?.alive);
    return this.casters().filter((c) => c.alive && c.kind !== 'environment')
      .sort((a, b) => (b.initiative - a.initiative) || cmpId(a.id, b.id)).map((c) => c.id);
  }

  set turnOrder(order) { this._explicitOrder = order ? [...order].map(String) : null; }

  // ── checks ──

  /** Passive-scaled copy of an ability for this caster. */
  effective(casterId, ability) {
    return this.passives.applyToAbility(casterId, ability);
  }

  _hasStatus(c, ids) { return c.statuses.some((s) => ids.includes(s.id)); }

  _apCost(ability) { return ability.def?.extra?.actionPoints ?? 1; }

  _onHardpoints(c, abilityId) {
    return c.hardpoints.filter((h) => h.abilityIds.includes(abilityId)).sort((a, b) => cmpId(a.id, b.id));
  }

  _hardpointPos(c, hp) { return add(this.posOf(c), rotateY(hp.offset, c.facing)); }

  /** Normalize the many accepted target spellings into {kind, id?, position?, direction?}. */
  _rawTarget(target) {
    if (target === undefined || target === null) return null;
    if (target === 'self') return { kind: 'self' };
    if (target === 'global' || target === 'all') return { kind: 'global' };
    if (typeof target === 'string' || typeof target === 'number') {
      const id = String(target);
      if (!this._casters.has(id) && this.regions.has(id)) return { kind: 'region', id };
      return { kind: 'unit', id };
    }
    if (Array.isArray(target)) return { kind: 'point', position: vec(target) };
    if (typeof target === 'object') {
      if (target.kind) {
        const k = target.kind === 'all' ? 'global' : target.kind;
        return { ...target, kind: k, ...(target.position ? { position: vec(target.position) } : {}), ...(target.direction ? { direction: vec(target.direction) } : {}) };
      }
      if (target.global) return { kind: 'global' };
      if (target.region !== undefined) return { kind: 'region', id: String(target.region) };
      if (target.unit !== undefined) return { kind: 'unit', id: String(target.unit) };
      if (target.id !== undefined && !target.point && !target.position) return { kind: 'unit', id: String(target.id) };
      if (target.point || target.position) return { kind: 'point', position: vec(target.point ?? target.position), ...(target.id !== undefined ? { id: String(target.id) } : {}) };
      if (target.direction) return { kind: 'direction', direction: vec(target.direction) };
      if (Number.isFinite(target.yaw)) return { kind: 'direction', direction: forwardOf(target.yaw) };
    }
    return { kind: 'invalid' };
  }

  /** Resolve the aim of a cast against the ability's targeting rule. Returns {aim} or {reason}. */
  _aim(c, ability, target, origin) {
    const raw = this._rawTarget(target);
    if (raw?.kind === 'invalid') return { reason: CAST_ERRORS.INVALID_TARGET };
    const t = ability.targeting;
    const harmful = isHarmful(ability);
    const self = { kind: 'self', id: c.id, position: this.posOf(c) };
    if (t === 'self' || ability.delivery === 'self' || (ability.delivery === 'aura' && t !== 'point' && t !== 'area')) return { aim: self };
    if (t === 'all-enemies' || t === 'all-allies' || ability.delivery === 'global') {
      return { aim: { kind: 'global', side: t === 'all-allies' ? 'allies' : t === 'all-enemies' ? 'enemies' : (harmful ? 'enemies' : 'allies') } };
    }
    if (raw?.kind === 'global') {
      if (c.kind !== 'civilization') return { reason: CAST_ERRORS.INVALID_TARGET };
      return { aim: { kind: 'global', side: harmful ? 'enemies' : 'allies' } };
    }
    if (t === 'random') return { aim: { kind: 'random', side: harmful ? 'enemies' : 'allies' } };
    if (raw?.kind === 'region') {
      const r = this.regions.get(raw.id);
      if (!r) return { reason: CAST_ERRORS.INVALID_TARGET };
      return { aim: { kind: 'region', id: raw.id, position: [...r.position], radius: r.radius } };
    }
    const unitOf = (id) => {
      const u = this._casters.get(String(id));
      if (!u) return { reason: CAST_ERRORS.INVALID_TARGET };
      if (!u.alive) return { reason: CAST_ERRORS.INVALID_TARGET };
      return { unit: u };
    };
    if (t === 'unit' || t === 'enemy' || t === 'ally') {
      let id = raw && (raw.kind === 'unit' || raw.kind === 'direction' || raw.kind === 'point') ? raw.id : undefined;
      if (raw?.kind === 'self') id = c.id;
      if (id === undefined) {
        if (t === 'ally') id = c.id;
        else return { reason: CAST_ERRORS.NO_TARGET };
      }
      const { unit, reason } = unitOf(id);
      if (reason) return { reason };
      if (t === 'enemy' && unit.team === c.team) return { reason: CAST_ERRORS.INVALID_TARGET };
      if (t === 'ally' && unit.team !== c.team) return { reason: CAST_ERRORS.INVALID_TARGET };
      return { aim: { kind: 'unit', id: unit.id, position: this.posOf(unit) } };
    }
    if (t === 'point' || t === 'area') {
      if (!raw) return { reason: CAST_ERRORS.NO_TARGET };
      if (raw.kind === 'self') return { aim: { kind: 'point', position: this.posOf(c), id: c.id } };
      if (raw.kind === 'point' && raw.position) return { aim: { kind: 'point', position: raw.position, ...(raw.id !== undefined ? { id: raw.id } : {}) } };
      if (raw.kind === 'unit' || (raw.kind === 'direction' && raw.id !== undefined)) {
        const { unit, reason } = unitOf(raw.id);
        if (reason) return { reason };
        return { aim: { kind: 'point', position: this.posOf(unit), id: unit.id } };
      }
      if (raw.kind === 'direction' && raw.direction) {
        return { aim: { kind: 'point', position: add(origin, scale(norm(raw.direction), ability.range)) } };
      }
      return { reason: CAST_ERRORS.INVALID_TARGET };
    }
    // direction
    if (!raw) return { aim: { kind: 'direction', direction: forwardOf(c.facing) } };
    if (raw.kind === 'direction' && raw.direction && raw.id === undefined) return { aim: { kind: 'direction', direction: norm(raw.direction) } };
    let p; let uid;
    if (raw.kind === 'unit' || raw.kind === 'direction') {
      const { unit, reason } = unitOf(raw.id);
      if (reason) return { reason };
      p = this.posOf(unit); uid = unit.id;
    } else if (raw.kind === 'point') p = raw.position;
    else if (raw.kind === 'self') return { aim: { kind: 'direction', direction: forwardOf(c.facing) } };
    else return { reason: CAST_ERRORS.INVALID_TARGET };
    return { aim: { kind: 'direction', direction: norm(sub(p, origin)), position: p, ...(uid !== undefined ? { id: uid } : {}) } };
  }

  /**
   * Can this caster cast this ability at this target right now?
   * @returns {{ok:boolean, reason:string|null}}
   */
  canCast(casterId, abilityId, target, opts = {}) {
    const r = this._check(casterId, abilityId, target, opts);
    return { ok: r.ok, reason: r.reason ?? null, ...(r.detail ? { detail: r.detail } : {}) };
  }

  _check(casterId, abilityId, target, { ignoreTurn = false, ignoreCost = false, ignoreCooldown = false, ignoreRange = false } = {}) {
    const fail = (reason, detail) => ({ ok: false, reason, detail });
    const c = this._casters.get(String(casterId));
    if (!c) return fail(CAST_ERRORS.UNKNOWN_CASTER);
    const ability = c.abilities.get(abilityId);
    if (!ability) return fail(CAST_ERRORS.UNKNOWN_ABILITY);
    if (!c.alive) return fail(CAST_ERRORS.DEAD);
    if (!ability.casters.includes(c.kind)) return fail(CAST_ERRORS.WRONG_KIND, `${c.kind} not in [${ability.casters.join(', ')}]`);
    if (ability.behavior === 'toggle' && c.toggles[abilityId]) return { ok: true, toggleOff: true, caster: c, ability };
    if (this._hasStatus(c, STUN_STATUSES)) return fail(CAST_ERRORS.STUNNED);
    if (this._hasStatus(c, SILENCE_STATUSES)) return fail(CAST_ERRORS.SILENCED);
    if (c.casting) return fail(CAST_ERRORS.ALREADY_CASTING, c.casting);
    const eff = this.effective(c.id, ability);
    const turnMode = this.mode === 'turn';
    if (turnMode && c.kind !== 'environment' && !ignoreTurn) {
      if (this.activeId !== c.id) return fail(CAST_ERRORS.NOT_YOUR_TURN, this.activeId);
      if (c.actionPoints < this._apCost(ability)) return fail(CAST_ERRORS.NO_ACTION_POINTS);
    }
    if (c.hand && !c.hand.includes(abilityId)) return fail(CAST_ERRORS.NOT_IN_HAND);
    if (!ignoreCooldown) {
      const cd = c.cooldowns[abilityId];
      if (cd) {
        if (turnMode && c.turnsTaken < cd.readyTurn) return fail(CAST_ERRORS.ON_COOLDOWN, `${cd.readyTurn - c.turnsTaken} turn(s)`);
        if (!turnMode && this.time < cd.readyAt - EPS) return fail(CAST_ERRORS.ON_COOLDOWN, `${r6(cd.readyAt - this.time)} s`);
      }
    }
    const hps = c.kind === 'vehicle' ? this._onHardpoints(c, abilityId) : [];
    if (c.kind === 'vehicle' && c.hardpoints.length && !hps.length) return fail(CAST_ERRORS.NO_HARDPOINT);
    if (c.overheated && (hps.length || eff.cost.resource === 'heat')) return fail(CAST_ERRORS.OVERHEATED);
    if (!ignoreCost && c.kind !== 'environment') {
      const { resource, amount } = eff.cost;
      if (resource === 'health') { if (c.health <= amount) return fail(CAST_ERRORS.INSUFFICIENT_RESOURCE, 'health'); }
      else if (resource !== 'none' && resource !== 'heat' && amount > 0 && (c.resources[resource] ?? 0) < amount - EPS) {
        return fail(CAST_ERRORS.INSUFFICIENT_RESOURCE, `${resource}: ${c.resources[resource] ?? 0} < ${amount}`);
      }
    }
    const origin0 = hps.length ? this._hardpointPos(c, hps[0]) : this.posOf(c);
    const { aim, reason } = this._aim(c, eff, target, origin0);
    if (reason) return fail(reason);
    // Vehicle: pick the first hardpoint (by id) whose arc covers the aim.
    let hardpoint = hps[0] ?? null;
    if (hps.length && (aim.kind === 'unit' || aim.kind === 'point' || aim.kind === 'direction')) {
      hardpoint = null;
      for (const hp of hps) {
        const o = this._hardpointPos(c, hp);
        const d = aim.kind === 'direction' && !aim.position ? aim.direction : sub(aim.position, o);
        if (len([d[0], 0, d[2]]) < EPS) { hardpoint = hp; break; }
        const delta = wrapAngle(yawOf(d) - (c.facing + hp.yaw));
        if (Math.abs(delta) <= hp.arc / 2 + EPS) { hardpoint = hp; break; }
      }
      if (!hardpoint) return fail(CAST_ERRORS.OUT_OF_ARC);
    }
    const origin = hardpoint ? this._hardpointPos(c, hardpoint) : this.posOf(c);
    const skipRange = ignoreRange || c.kind === 'civilization' || (c.kind === 'card' && turnMode)
      || !(aim.kind === 'unit' || aim.kind === 'point');
    if (!skipRange) {
      const d = dist(origin, aim.position) - c.footprint;
      if (d > eff.range + EPS) return fail(CAST_ERRORS.OUT_OF_RANGE, `${r6(d)} > ${eff.range}`);
    }
    return { ok: true, reason: null, caster: c, ability, eff, aim, hardpoint, origin };
  }

  // ── casting ──

  /**
   * Cast. Spends the cost, starts the cooldown, then resolves now or later
   * (castTime / channel / delayed / repeating / charge / toggle).
   * @returns {{ok:boolean, reason?:string, castId:string|null, pending?:boolean, events:object[]}}
   */
  cast(casterId, abilityId, target, opts = {}) {
    const start = this.events.length;
    const chk = this._check(casterId, abilityId, target, opts);
    if (!chk.ok) return { ok: false, reason: chk.reason, ...(chk.detail ? { detail: chk.detail } : {}), castId: null, events: [] };
    const { caster: c, ability } = chk;
    if (chk.toggleOff) {
      const rec = this._pending.find((r) => r.castId === c.toggles[abilityId]);
      if (rec) this._toggleOff(rec, 'manual');
      return { ok: true, castId: rec?.castId ?? null, events: this.events.slice(start) };
    }
    const { eff, aim, hardpoint, origin } = chk;
    const turnMode = this.mode === 'turn';
    const castId = `${c.id}#${++this._castSeq}`;

    // pay
    if (!opts.ignoreCost && c.kind !== 'environment') this._pay(c, eff.cost);
    if (turnMode && c.kind !== 'environment' && !opts.ignoreTurn) c.actionPoints -= this._apCost(ability);
    if (c.hand && !ability.def?.extra?.persistent) {
      c.hand.splice(c.hand.indexOf(abilityId), 1);
      c.discard.push(abilityId);
    }
    if (!opts.ignoreCooldown) {
      c.cooldowns[abilityId] = turnMode
        ? { readyTurn: c.turnsTaken + (eff.turn?.cooldownTurns ?? Math.ceil(eff.cooldown / this.turnSeconds - EPS)) }
        : { readyAt: r6(this.time + eff.cooldown) };
    }

    const rec = {
      castId, casterId: c.id, abilityId, eff, ability, aim, origin, hardpointId: hardpoint?.id ?? null,
      seq: this._castSeq, startedAt: this.time, startTurn: c.turnsTaken, phase: null, resolves: 0, observed: false
    };
    this._emit({
      type: 'cast-start', castId, sourceId: c.id, abilityId, element: eff.element, elements: [...eff.elements],
      abilityTags: [...eff.tags], behavior: eff.behavior, targetId: aim.id, position: snap3(origin),
      aim: aim.kind, ...(hardpoint ? { hardpointId: hardpoint.id } : {}), ...(opts.trigger ? { trigger: true } : {}),
      ...(c.kind === 'card' ? { card: true } : {})
    });
    this._feedPassives({ type: 'cast-start', sourceId: c.id, targetId: aim.id, element: eff.element, elements: [...eff.elements], abilityTags: [...eff.tags], time: this.time });
    this._combatCastStart(c, rec);

    const windup = turnMode ? (eff.turn?.castTurns ?? 0) : eff.castTime;
    let pending = false;
    if (eff.behavior === 'charge') {
      const bp = eff.def?.extra?.behaviorParams ?? {};
      rec.phase = 'charging';
      rec.chargeTime = bp.chargeTime ?? 1;
      rec.maxBonus = bp.maxBonus ?? 0.5;
      rec.dueAt = this.time + eff.castTime;
      rec.dueTurn = c.turnsTaken + Math.max(1, eff.turn?.castTurns ?? 1);
      c.casting = castId;
      this._pending.push(rec);
      this._emit({ type: 'charge-start', castId, sourceId: c.id, abilityId });
      pending = true;
    } else if (windup > 0) {
      rec.phase = 'windup';
      rec.dueAt = this.time + eff.castTime;
      rec.dueTurn = c.turnsTaken + windup;
      c.casting = castId;
      this._pending.push(rec);
      this._emit({ type: 'cast-windup', castId, sourceId: c.id, abilityId, ...(turnMode ? { turns: windup } : { seconds: r6(eff.castTime) }) });
      pending = true;
    } else {
      pending = this._begin(rec);
    }
    this._pumpComposition();
    return { ok: true, castId, pending, events: this.events.slice(start) };
  }

  /** Environment / scripted trigger: cast ignoring turn, cost, cooldown and range. */
  trigger(casterId, abilityId, target) {
    return this.cast(casterId, abilityId, target, { ignoreTurn: true, ignoreCost: true, ignoreCooldown: true, ignoreRange: true, trigger: true });
  }

  _pay(c, cost) {
    const { resource, amount } = cost;
    if (resource === 'none' || !(amount > 0)) return;
    if (resource === 'health') { c.health = r6(c.health - amount); }
    else if (resource === 'heat') this._addHeat(c, amount);
    else c.resources[resource] = r6((c.resources[resource] ?? 0) - amount);
    this._emit({ type: 'resource', sourceId: c.id, targetId: c.id, resource, amount: r6(resource === 'heat' ? amount : -amount), spent: true });
  }

  _addHeat(c, amount) {
    const max = c.maxResources.heat ?? 100;
    c.resources.heat = r6(Math.min(max, (c.resources.heat ?? 0) + amount));
    if (c.resources.heat >= max - EPS && !c.overheated) {
      c.overheated = true;
      c.overheatUntil = this.mode === 'turn'
        ? c.turnsTaken + Math.max(1, Math.ceil(c.overheatLockout / this.turnSeconds - EPS))
        : r6(this.time + c.overheatLockout);
      this._emit({ type: 'overheat', sourceId: c.id, until: c.overheatUntil });
    }
  }

  /** After wind-up: start the behaviour. Returns true while something is still pending. */
  _begin(rec) {
    const c = this._casters.get(rec.casterId);
    const eff = rec.eff;
    const bp = eff.def?.extra?.behaviorParams ?? {};
    const turnMode = this.mode === 'turn';
    switch (eff.behavior) {
      case 'channel': {
        const ticks = bp.ticks ?? 5; const interval = Math.max(1e-3, bp.interval ?? 0.5);
        rec.phase = 'channel'; rec.ticksLeft = ticks; rec.interval = interval;
        if (c) c.casting = rec.castId;
        this._emit({ type: 'channel-start', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId, ticks });
        this._pending.push(rec);
        if (turnMode) { rec.perTurn = Math.max(1, Math.round(this.turnSeconds / interval)); this._channelTicks(rec, rec.perTurn); }
        else rec.dueAt = this.time + interval;
        return this._pending.includes(rec);
      }
      case 'repeating': {
        const count = bp.count ?? 3; const interval = Math.max(1e-3, bp.interval ?? 0.5);
        if (turnMode) { for (let i = 0; i < count; i++) this._resolve(rec); return false; }
        this._resolve(rec);
        if (count > 1) { rec.phase = 'repeat'; rec.left = count - 1; rec.interval = interval; rec.dueAt = this.time + interval; this._pending.push(rec); return true; }
        return false;
      }
      case 'delayed': {
        const delay = bp.delay ?? 1;
        rec.phase = 'delayed';
        rec.dueAt = this.time + delay;
        rec.dueTurn = (c?.turnsTaken ?? 0) + Math.max(1, Math.ceil(delay / this.turnSeconds - EPS));
        this._pending.push(rec);
        this._emit({ type: 'cast-delayed', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId });
        return true;
      }
      case 'toggle': {
        rec.phase = 'toggle';
        rec.drain = bp.drain ?? 1;
        rec.interval = Math.max(1e-3, bp.interval ?? 1);
        rec.dueAt = this.time + rec.interval;
        if (c) c.toggles[rec.abilityId] = rec.castId;
        this._pending.push(rec);
        this._emit({ type: 'toggle-on', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId });
        this._resolve(rec);
        return true;
      }
      default:
        this._resolve(rec);
        return false;
    }
  }

  _channelTicks(rec, n) {
    for (let i = 0; i < n && rec.ticksLeft > 0; i++) {
      rec.ticksLeft--;
      this._emit({ type: 'channel-tick', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId, left: rec.ticksLeft });
      this._resolve(rec);
    }
    if (rec.ticksLeft <= 0) this._finish(rec, 'channel-end');
  }

  _finish(rec, type) {
    this._pending = this._pending.filter((r) => r !== rec);
    const c = this._casters.get(rec.casterId);
    if (c && c.casting === rec.castId) c.casting = null;
    if (c && c.toggles[rec.abilityId] === rec.castId) delete c.toggles[rec.abilityId];
    if (type) this._emit({ type, castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId });
  }

  _toggleOff(rec, why) {
    this._finish(rec, null);
    this._emit({ type: 'toggle-off', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId, why });
  }

  /** Toggle upkeep: drain `drain` × interval (per turn in turn mode) of the cost resource, then pulse. */
  _togglePulse(rec, units) {
    const c = this._casters.get(rec.casterId);
    if (!c || !c.alive) { this._toggleOff(rec, 'dead'); return; }
    const { resource } = rec.eff.cost;
    const need = r6(rec.drain * units);
    if (resource !== 'none' && need > 0 && c.kind !== 'environment') {
      if (resource === 'heat') this._addHeat(c, need);
      else {
        const have = resource === 'health' ? c.health : (c.resources[resource] ?? 0);
        if (have < need - EPS || (resource === 'health' && have <= need)) { this._toggleOff(rec, 'drained'); return; }
        if (resource === 'health') c.health = r6(c.health - need);
        else c.resources[resource] = r6(have - need);
        this._emit({ type: 'resource', sourceId: c.id, targetId: c.id, resource, amount: -need, drain: true });
      }
    }
    this._resolve(rec);
  }

  /** Release a charging cast. Bonus = maxBonus × min(1, held / chargeTime). */
  release(castId) {
    const start = this.events.length;
    const rec = this._pending.find((r) => r.castId === castId);
    if (!rec) return { ok: false, reason: CAST_ERRORS.UNKNOWN_CAST, castId, events: [] };
    if (rec.phase !== 'charging') return { ok: false, reason: CAST_ERRORS.NOT_CHARGING, castId, events: [] };
    this._release(rec);
    this._pumpComposition();
    return { ok: true, castId, events: this.events.slice(start) };
  }

  _release(rec) {
    const c = this._casters.get(rec.casterId);
    const fraction = this.mode === 'turn'
      ? Math.min(1, ((c?.turnsTaken ?? rec.startTurn) - rec.startTurn) / Math.max(1, rec.dueTurn - rec.startTurn))
      : Math.min(1, (this.time - rec.startedAt) / Math.max(EPS, rec.chargeTime));
    rec.mult = r6(1 + rec.maxBonus * fraction);
    this._finish(rec, null);
    this._emit({ type: 'charge-release', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId, fraction: r6(fraction), multiplier: rec.mult });
    this._resolve(rec);
  }

  /** Cancel a caster's wind-up, channel or charge. Toggles stay on. Returns the cancelled cast ids. */
  interrupt(casterId, why = 'interrupt') {
    const c = this._casters.get(String(casterId));
    if (!c) return [];
    const out = [];
    for (const rec of this._pending.filter((r) => r.casterId === c.id && ['windup', 'channel', 'charging'].includes(r.phase))) {
      this._finish(rec, null);
      this._emit({ type: 'interrupt', castId: rec.castId, sourceId: c.id, abilityId: rec.abilityId, why });
      out.push(rec.castId);
    }
    c.casting = null;
    return out;
  }

  /** Process one due pending record. */
  _advanceRecord(rec) {
    switch (rec.phase) {
      case 'windup':
        this._pending = this._pending.filter((r) => r !== rec);
        { const c = this._casters.get(rec.casterId); if (c && c.casting === rec.castId) c.casting = null; }
        this._emit({ type: 'cast-complete', castId: rec.castId, sourceId: rec.casterId, abilityId: rec.abilityId });
        this._begin(rec);
        break;
      case 'charging': this._release(rec); break;
      case 'channel':
        if (this.mode === 'turn') this._channelTicks(rec, rec.perTurn);
        else { this._channelTicks(rec, 1); rec.dueAt += rec.interval; }
        break;
      case 'repeat':
        this._resolve(rec);
        rec.left--;
        rec.dueAt += rec.interval;
        if (rec.left <= 0) this._finish(rec, null);
        break;
      case 'delayed':
        this._pending = this._pending.filter((r) => r !== rec);
        this._resolve(rec);
        break;
      case 'toggle':
        this._togglePulse(rec, this.mode === 'turn' ? this.turnSeconds : rec.interval);
        rec.dueAt += rec.interval;
        break;
      default: this._finish(rec, null);
    }
  }

  // ── resolution ──

  _sidePool(source, side) {
    return this.casters().filter((u) => u.alive && (side === 'enemies' ? u.team !== source.team : u.team === source.team));
  }

  _area(source, center, radius, side, exclude = new Set()) {
    return this._sidePool(source, side)
      .map((u) => ({ u, d: dist(this.posOf(u), center) }))
      .filter((x) => x.d <= radius + EPS && !exclude.has(x.u.id))
      .sort((a, b) => a.d - b.d || cmpId(a.u.id, b.u.id))
      .map((x) => x.u);
  }

  _chain(source, first, eff, side) {
    const ch = eff.def?.extra?.chain ?? {};
    const bp = eff.def?.extra?.behaviorParams ?? {};
    const bouncing = eff.behavior === 'bouncing';
    const jumps = eff.delivery === 'chain' ? (ch.jumps ?? 3) : (bp.count ?? 3);
    const jumpRange = eff.delivery === 'chain' ? (ch.jumpRange ?? 5) : (bp.bounceRange ?? 6);
    const falloff = Math.min(1, eff.delivery === 'chain' ? (ch.falloff ?? 0.2) : (bp.falloff ?? 0.25));
    const out = [{ id: first.id, factor: 1 }];
    const hit = new Set([first.id]);
    let cur = first;
    for (let k = 1; k <= jumps; k++) {
      const next = this._area(source, this.posOf(cur), jumpRange, side, hit)[0];
      if (!next) break;
      hit.add(next.id);
      out.push({ id: next.id, factor: r6((1 - falloff) ** k) });
      cur = next;
      if (!bouncing && eff.delivery !== 'chain') break;
    }
    return out;
  }

  /** Who a resolution touches: [{id, factor}] in deterministic order, plus the impact point. */
  _resolveTargets(source, eff, aim, origin) {
    const side = aim.side ?? (isHarmful(eff) ? 'enemies' : 'allies');
    const radius = eff.radius ?? 0;
    const chainy = eff.delivery === 'chain' || eff.behavior === 'bouncing';
    const list = (units, factor = 1) => units.map((u) => ({ id: u.id, factor }));
    const withArea = (primary, center) => {
      if (chainy) return this._chain(source, primary, eff, side);
      const out = [{ id: primary.id, factor: 1 }];
      if (radius > 0) out.push(...list(this._area(source, center, radius, side, new Set([primary.id]))));
      return out;
    };
    switch (aim.kind) {
      case 'self': {
        const pos = this.posOf(source);
        if (radius > 0) return { targets: list(this._area(source, pos, radius, side)), impact: pos };
        return { targets: side === 'allies' ? [{ id: source.id, factor: 1 }] : [], impact: pos };
      }
      case 'global': return { targets: list(this._sidePool(source, aim.side)), impact: this.posOf(source) };
      case 'region': return { targets: list(this._area(source, aim.position, aim.radius, side)), impact: aim.position };
      case 'random': {
        const pool = this._sidePool(source, side).filter((u) => side === 'allies' || u.id !== source.id);
        if (!pool.length) return { targets: [], impact: this.posOf(source) };
        const pick = pool[Math.floor(this._random() * pool.length)];
        return { targets: withArea(pick, this.posOf(pick)), impact: this.posOf(pick) };
      }
      case 'unit': {
        const u = this._casters.get(aim.id);
        if (!u || !u.alive) return { targets: [], impact: aim.position };
        return { targets: withArea(u, this.posOf(u)), impact: this.posOf(u) };
      }
      case 'point': {
        if (chainy) {
          const first = this._area(source, aim.position, Math.max(radius, 1), side)[0];
          return { targets: first ? this._chain(source, first, eff, side) : [], impact: aim.position };
        }
        return { targets: list(this._area(source, aim.position, Math.max(radius, 0.5), side)), impact: aim.position };
      }
      case 'direction': {
        const dir = norm(aim.direction);
        const width = Math.max(radius, 1);
        const along = this._sidePool(source, side).filter((u) => u.id !== source.id).map((u) => {
          const rel = sub(this.posOf(u), origin);
          const t = dot(rel, dir);
          const perp = len(sub(rel, scale(dir, t)));
          return { u, t, perp };
        }).filter((x) => x.t >= -EPS && x.t <= eff.range + EPS && x.perp <= width + EPS)
          .sort((a, b) => a.t - b.t || cmpId(a.u.id, b.u.id));
        const piercing = eff.delivery === 'line' || eff.behavior === 'piercing';
        if (piercing) {
          const cap = eff.behavior === 'piercing' ? (eff.def?.extra?.behaviorParams?.count ?? 3) + 1 : Infinity;
          const hits = along.slice(0, cap).map((x) => x.u);
          return { targets: list(hits), impact: add(origin, scale(dir, eff.range)) };
        }
        if (along.length) {
          const first = along[0].u;
          return { targets: withArea(first, this.posOf(first)), impact: this.posOf(first) };
        }
        const end = add(origin, scale(dir, eff.range));
        return { targets: radius > 0 ? list(this._area(source, end, radius, side)) : [], impact: end };
      }
      default: return { targets: [], impact: origin };
    }
  }

  /** graph.js condition gates: which effect indices apply to this target. */
  _gates(eff, source, target) {
    const conds = eff.def?.extra?.conditions;
    if (!Array.isArray(conds) || !conds.length) return null;
    const blocked = new Set();
    for (const cond of conds) {
      let ok = true;
      if (cond.kind === 'target-has-status') ok = !!target && this._hasStatus(target, [cond.status]);
      else if (cond.kind === 'caster-resource-above') ok = (source.resources?.[cond.resource] ?? 0) > (cond.amount ?? 0);
      else if (cond.kind === 'random-chance') ok = this._random() < (cond.chance ?? 1);
      if (!ok) for (const i of cond.effects ?? []) blocked.add(i);
    }
    return blocked;
  }

  /** One landing of a cast's payload. */
  _resolve(rec) {
    const source = rec.source ?? this._casters.get(rec.casterId);
    if (!source) return;
    const eff = rec.eff;
    const live = rec.aim.kind === 'unit' ? this._casters.get(rec.aim.id) : null;
    const aim = live ? { ...rec.aim, position: this.posOf(live) } : rec.aim;
    const { targets, impact } = this._resolveTargets(source, eff, aim, rec.origin);
    rec.resolves++;
    const mult = rec.mult ?? 1;
    this._emit({
      type: 'impact', castId: rec.castId, sourceId: source.id, abilityId: rec.abilityId, element: eff.element,
      position: snap3(impact), targets: targets.map((t) => t.id), n: rec.resolves, ...(mult !== 1 ? { multiplier: mult } : {})
    });
    const meta = { castId: rec.castId, abilityId: rec.abilityId, element: eff.element, elements: [...eff.elements], abilityTags: [...eff.tags], feed: true };
    const harmful = isHarmful(eff);
    const landed = [];
    let maxDamage = 0;
    for (const { id, factor } of targets) {
      const target = this._casters.get(id);
      if (!target || !target.alive) continue;
      const blocked = this._gates(eff, source, target);
      landed.push(id);
      eff.effects.forEach((fx, i) => {
        if (blocked?.has(i) || !target.alive) return;
        const dealt = this._applyOp(source, target, fx, factor * mult, { ...meta, duration: eff.duration });
        if (fx.op === 'damage') maxDamage = Math.max(maxDamage, dealt ?? 0);
      });
      if (this.elementalStatuses && harmful && target.alive && target.team !== source.team && STATUS_OF[eff.element]) {
        this._addStatus(target, STATUS_OF[eff.element], EXPOSURE, source.id, { ...meta, elemental: true });
      }
    }
    this._combatHit(source, rec, landed, harmful, maxDamage);
    if (!rec.observed && this.composition && !rec.virtual) {
      rec.observed = true;
      this.composition.observe({
        castId: rec.castId, casterId: source.id, team: source.team,
        def: { ...structuredClone(rec.ability.def), modifiers: [] }, position: snap3(impact), time: this.time
      });
    }
  }

  _durationOf(fx, meta) {
    const sec = Number.isFinite(fx.duration) && fx.duration > 0 ? fx.duration : (meta.duration > 0 ? meta.duration : 1);
    return this.mode === 'turn' ? Math.max(1, Math.ceil(sec / this.turnSeconds - EPS)) : sec;
  }

  _addStatus(target, status, seconds, sourceId, meta, { raw = false } = {}) {
    const remaining = raw ? seconds : (this.mode === 'turn' ? Math.max(1, Math.ceil(seconds / this.turnSeconds - EPS)) : seconds);
    const existing = target.statuses.find((s) => s.id === status);
    if (existing) { existing.remaining = Math.max(existing.remaining, remaining); existing.source = sourceId; }
    else target.statuses.push({ id: status, remaining, source: sourceId });
    target.statuses.sort((a, b) => cmpId(a.id, b.id));
    this._emit({ type: 'status', castId: meta.castId, sourceId, targetId: target.id, abilityId: meta.abilityId, element: meta.element, status, duration: remaining, ...(meta.elemental ? { elemental: true } : {}), ...(meta.passive ? { passive: meta.passive } : {}) });
    if (meta.feed) this._feedPassives({ type: 'status', sourceId, targetId: target.id, status, element: meta.element, elements: meta.elements, abilityTags: meta.abilityTags, time: this.time });
    if (STUN_STATUSES.includes(status) && target.casting) this.interrupt(target.id, status);
  }

  /** Apply one effect op to one target. Returns damage dealt for 'damage'. */
  _applyOp(source, target, fx, factor, meta) {
    const amount = r6((Number.isFinite(fx.amount) ? fx.amount : 0) * factor);
    const base = { castId: meta.castId, sourceId: source.id, targetId: target.id, abilityId: meta.abilityId, element: fx.element ?? meta.element, ...(meta.passive ? { passive: meta.passive } : {}) };
    switch (fx.op) {
      case 'damage': {
        const taken = this.passives.statsFor(target.id)['damageTaken.scale'] ?? 1;
        const dmg = r6(amount * taken);
        const absorbed = r6(Math.min(target.shield, dmg));
        target.shield = r6(target.shield - absorbed);
        target.health = r6(Math.max(0, target.health - (dmg - absorbed)));
        this._emit({ type: 'hit', ...base, abilityTags: meta.abilityTags, amount: dmg, absorbed });
        if (meta.feed) this._feedPassives({ type: 'hit', sourceId: source.id, targetId: target.id, element: base.element, elements: meta.elements, abilityTags: meta.abilityTags, amount: dmg, time: this.time });
        if (target.health <= 0 && target.alive) this._kill(source, target, meta);
        return dmg;
      }
      case 'heal': {
        const before = target.health;
        target.health = r6(Math.min(target.maxHealth, target.health + amount));
        this._emit({ type: 'heal', ...base, amount: r6(target.health - before) });
        return 0;
      }
      case 'shield': {
        target.shield = r6(target.shield + amount);
        this._emit({ type: 'shield', ...base, amount });
        this._addStatus(target, 'shielded', this._durationOf(fx, meta), source.id, { ...meta, feed: false }, { raw: true });
        return 0;
      }
      case 'status': case 'stun': case 'slow': case 'haste': {
        const status = fx.op === 'status' ? fx.status : OP_STATUS[fx.op];
        if (status) this._addStatus(target, status, this._durationOf(fx, meta), source.id, meta, { raw: true });
        return 0;
      }
      case 'knockback': case 'pull': {
        if (target.immobile || target.id === source.id) return 0;
        const from = this.posOf(source);
        const tp = this.posOf(target);
        const away = norm([tp[0] - from[0], 0, tp[2] - from[2]]);
        const d = Math.min(20, amount);
        const step = fx.op === 'pull' ? -Math.min(d, Math.max(0, dist(tp, from) - 1)) : d;
        target.position = snap3(add(target.position, scale(away, step)));
        this._combatUpsert(target);
        this._emit({ type: fx.op, ...base, amount: r6(Math.abs(step)), position: snap3(target.position) });
        return 0;
      }
      case 'cleanse': {
        const removable = target.statuses.filter((s) => !HELPFUL_STATUSES.has(s.id));
        const n = amount > 0 ? Math.ceil(amount) : removable.length;
        const gone = removable.slice(0, n).map((s) => s.id);
        target.statuses = target.statuses.filter((s) => !gone.includes(s.id));
        this._emit({ type: 'cleanse', ...base, removed: gone });
        return 0;
      }
      case 'resource': {
        const res = fx.resource ?? 'mana';
        const max = target.maxResources?.[res];
        const before = target.resources[res] ?? 0;
        let next = before + amount;
        if (Number.isFinite(max)) next = Math.min(max, next);
        target.resources[res] = r6(Math.max(0, next));
        this._emit({ type: 'resource', ...base, resource: res, amount: r6(target.resources[res] - before) });
        return 0;
      }
      case 'spawn': case 'terrain':
        this._emit({ type: fx.op, ...base, amount, position: snap3(this.posOf(target)), ...(fx.unit ? { unit: fx.unit } : {}), ...(Number.isFinite(fx.duration) ? { duration: fx.duration } : {}) });
        return 0;
      default: return 0;
    }
  }

  _kill(source, target, meta) {
    target.alive = false;
    target.health = 0;
    for (const rec of this._pending.filter((r) => r.casterId === target.id && ['windup', 'channel', 'charging', 'toggle'].includes(r.phase))) this._finish(rec, null);
    target.casting = null;
    this._emit({ type: 'kill', castId: meta.castId, sourceId: source.id, targetId: target.id, abilityId: meta.abilityId, element: meta.element, ...(meta.passive ? { passive: meta.passive } : {}) });
    if (this.combat) this.combat.setAlive(target.id, false);
    this._feedPassives({ type: 'kill', sourceId: source.id, targetId: target.id, element: meta.element, abilityTags: meta.abilityTags ?? [], time: this.time });
  }

  // ── passives ──

  _worldView(id) {
    const c = this._casters.get(id);
    if (!c) return {};
    return {
      health: c.health, maxHealth: c.maxHealth, resources: c.resources, maxResources: c.maxResources,
      statuses: c.statuses.map((s) => s.id), position: this.posOf(c), team: c.team, kind: c.kind
    };
  }

  _feedPassives(event) { this._applyPassiveApps(this.passives.emit(event)); }

  _applyPassiveApps(apps) {
    for (const app of apps ?? []) {
      const owner = this._casters.get(app.ownerId);
      this._emit({ type: 'passive', sourceId: app.ownerId, passiveId: app.passiveId, trigger: app.trigger, instanceId: app.instanceId });
      for (const fx of app.effects) {
        const target = this._casters.get(fx.targetId);
        if (!target || !target.alive) continue;
        const src = owner ?? { id: app.ownerId, team: 'neutral', position: [0, 0, 0] };
        this._applyOp(src, target, fx, 1, { castId: null, abilityId: null, element: fx.element ?? null, elements: [], abilityTags: ['passive', app.passiveId], passive: app.passiveId, feed: false, duration: 0 });
      }
    }
  }

  // ── combat manager ──

  _combatUpsert(c) {
    if (!this.combat) return;
    this.combat.upsertEntity({ id: c.id, kind: c.kind === 'building' ? 'structure' : 'actor', teamId: c.team, position: this.posOf(c), health: c.health, tags: [c.kind] });
  }

  _combatCastStart(c, rec) {
    if (!this.combat || !isElement(rec.eff.element)) return;
    this._combatUpsert(c);
    this.combat.submit({
      eventId: `${rec.castId}:start`, type: 'cast-start', ownerId: c.id, actorId: c.id, teamId: c.team,
      abilityUid: rec.abilityId, castId: rec.castId, element: rec.eff.element, mechanic: 'standard',
      position: rec.origin, tags: [...rec.eff.tags]
    });
  }

  _combatHit(source, rec, ids, harmful, damage) {
    if (!this.combat || !ids.length || !isElement(rec.eff.element)) return;
    for (const id of ids) { const u = this._casters.get(id); if (u) this._combatUpsert(u); }
    this.combat.submit({
      eventId: `${rec.castId}:${harmful ? 'hit' : 'status'}:${rec.resolves}`, type: harmful ? 'hit' : 'status',
      ownerId: rec.virtual ? (rec.ownerId ?? source.id) : source.id, actorId: source.id, teamId: source.team,
      abilityUid: rec.abilityId, castId: rec.castId, element: rec.eff.element, mechanic: 'standard',
      targetIds: [...ids], position: rec.origin, tags: [...rec.eff.tags],
      ...(harmful && damage > 0 ? { damage: Math.min(10, damage) } : {})
    });
  }

  _drainCombat() {
    if (!this.combat) return;
    const { effects, cues } = this.combat.drain();
    for (const cue of cues) {
      if (cue.kind !== 'reaction') continue;
      this._emit({ type: 'reaction', name: cue.name, tier: cue.tier, elements: [...cue.elements], reactionId: cue.reactionId, position: snap3(cue.position), intensity: r6(cue.intensity), depth: cue.depth });
    }
    for (const fx of effects) {
      if (fx.kind !== 'kill') continue;
      this._emit({ type: 'reaction-kill', targetId: fx.targetId, reactionId: fx.reactionId, applied: this.applyCombatKills });
      const t = this._casters.get(fx.targetId);
      if (this.applyCombatKills && t?.alive) this._kill({ id: 'combat', team: 'neutral' }, t, { castId: null, abilityId: fx.reactionId, element: null, abilityTags: ['reaction'] });
      this.combat.settle(fx.effectId, fx.targetId);
    }
  }

  // ── composition ──

  _pumpComposition() {
    if (!this.composition) return;
    for (const comp of this.composition.step(this.time)) {
      this._emit({ type: 'composition', compositionId: comp.id, reaction: comp.reaction, tier: comp.tier, from: [...comp.from], casters: [...comp.casters], position: snap3(comp.position), abilityId: comp.def.id });
      let compiled;
      try { compiled = compile({ ...comp.def, modifiers: [] }, { turnSeconds: this.turnSeconds }); } catch (e) {
        this._emit({ type: 'composition-failed', compositionId: comp.id, reason: String(e?.message ?? e) });
        continue;
      }
      const team = Array.isArray(comp.team) ? comp.team[0] : comp.team;
      const source = { id: 'composition', kind: 'environment', team, position: [...comp.position], resources: {}, alive: true, virtual: true };
      const eff = { ...structuredClone(compiled), targeting: 'area', radius: Math.max(compiled.radius, 1) };
      const rec = {
        castId: comp.id, casterId: 'composition', abilityId: compiled.id, eff, ability: compiled, virtual: true, source,
        ownerId: comp.casters.find((x) => x != null) ?? 'composition',
        aim: { kind: 'point', position: [...comp.position] }, origin: [...comp.position], resolves: 0, observed: true
      };
      if (this.combat) this.combat.submit(toUcsmEvent(comp, { type: 'cast-start' }));
      this._resolve(rec);
    }
  }

  // ── time ──

  _nextDue(limit) {
    const due = [];
    for (const rec of this._pending) {
      if (rec.dueAt !== undefined && rec.dueAt <= limit + EPS) due.push({ kind: 'rec', at: rec.dueAt, order: 0, key: rec.seq, rec });
    }
    for (const c of this.casters()) {
      if (!c.alive) continue;
      (this._schedules.get(c.id) ?? []).forEach((entry, i) => {
        if (entry.interval > 0 && entry.nextAt <= limit + EPS) due.push({ kind: 'sched', at: entry.nextAt, order: 1, key: `${c.id}|${String(i).padStart(4, '0')}`, caster: c, entry });
      });
    }
    due.sort((a, b) => (a.at - b.at) || (a.order - b.order) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    return due[0] ?? null;
  }

  /**
   * Real-time / vehicle mode: advance `dt` seconds. Pending casts, channel
   * ticks, repeats, delayed casts, toggles and environment schedules fire in
   * time order; then regen / heat / statuses, passives, the combat manager and
   * the composition layer advance. Returns the events emitted.
   */
  step(dt) {
    if (this.mode === 'turn') throw new Error('step() drives realtime/vehicle sessions; use beginTurn()/endTurn() in turn mode');
    const start = this.events.length;
    const t0 = this.time;
    const end = r6(this.time + Math.max(0, dt));
    let guard = 0;
    for (let due = this._nextDue(end); due && guard++ < 10000; due = this._nextDue(end)) {
      this.time = Math.max(this.time, due.at);
      if (due.kind === 'rec') this._advanceRecord(due.rec);
      else {
        due.entry.nextAt = r6(due.entry.nextAt + Math.max(1e-3, due.entry.interval));
        const r = this.trigger(due.caster.id, due.entry.abilityId, due.entry.target ?? { point: this.posOf(due.caster) });
        if (!r.ok) this._emit({ type: 'trigger-failed', sourceId: due.caster.id, abilityId: due.entry.abilityId, reason: r.reason });
      }
    }
    this.time = end;
    const elapsed = end - t0;
    for (const c of this.casters()) {
      if (!c.alive) continue;
      this._regen(c, elapsed);
      if (c.resources.heat !== undefined && elapsed > 0) c.resources.heat = r6(Math.max(0, c.resources.heat - c.coolRate * elapsed));
      if (c.overheated && this.time >= c.overheatUntil - EPS) { c.overheated = false; this._emit({ type: 'overheat-end', sourceId: c.id }); }
      this._tickStatuses(c, elapsed);
    }
    this._applyPassiveApps(this.passives.step(elapsed, this.time));
    if (this.combat) { this.combat.step(elapsed); this._drainCombat(); }
    this._pumpComposition();
    return this.events.slice(start);
  }

  _regen(c, units) {
    for (const [res, rate] of Object.entries(c.regen).sort((a, b) => cmpId(a[0], b[0]))) {
      if (res === 'health') { c.health = r6(Math.min(c.maxHealth, c.health + rate * units)); continue; }
      const max = c.maxResources[res];
      let v = (c.resources[res] ?? 0) + rate * units;
      if (Number.isFinite(max)) v = Math.min(max, v);
      c.resources[res] = r6(Math.max(0, v));
    }
  }

  _tickStatuses(c, units) {
    if (!(units > 0)) return;
    const kept = [];
    for (const s of c.statuses) {
      s.remaining = r6(s.remaining - units);
      if (s.remaining > EPS) kept.push(s);
      else {
        this._emit({ type: 'status-expire', targetId: c.id, status: s.id });
        if (s.id === 'shielded') c.shield = 0;
      }
    }
    c.statuses = kept;
  }

  /**
   * Turn mode: start a caster's turn (the next in `turnOrder` when omitted).
   * Ends the current turn first if one is open. Refills action points,
   * regenerates, cools heat, fires on-turn-start passives and the caster's
   * pending turn-based casts. Returns the events emitted.
   */
  beginTurn(casterId) {
    if (this.mode !== 'turn') throw new Error('beginTurn() is for turn mode');
    const start = this.events.length;
    if (this.activeId) this.endTurn();
    const order = this.turnOrder;
    let id = casterId !== undefined ? String(casterId) : null;
    if (id === null) {
      if (!order.length) return this.events.slice(start);
      const i = this._lastTurnId ? order.indexOf(this._lastTurnId) : -1;
      id = order[(i + 1) % order.length];
    }
    const c = this._casters.get(id);
    if (!c) throw new Error(`beginTurn: unknown caster "${id}"`);
    const prevIdx = this._lastTurnId ? order.indexOf(this._lastTurnId) : -1;
    const idx = order.indexOf(id);
    this.turn++;
    this.time = r6((this.turn - 1) * this.turnSeconds);
    if (this.round === 0 || (idx !== -1 && idx <= prevIdx)) this._beginRound();
    this.activeId = c.id;
    this._lastTurnId = c.id;
    c.turnsTaken++;
    c.actionPoints = c.actionPointsPerTurn ?? this.actionPointsPerTurn;
    this._emit({ type: 'turn-start', sourceId: c.id, round: this.round, actionPoints: c.actionPoints });
    if (c.alive) {
      this._regen(c, 1);
      if (c.resources.heat !== undefined) c.resources.heat = r6(Math.max(0, c.resources.heat - c.coolRate * this.turnSeconds));
      if (c.overheated && c.turnsTaken >= c.overheatUntil) { c.overheated = false; this._emit({ type: 'overheat-end', sourceId: c.id }); }
    }
    this._applyPassiveApps(this.passives.step(0, this.time));
    this._applyPassiveApps(this.passives.turnStart(c.id));
    for (const rec of this._pending.filter((r) => r.casterId === c.id).sort((a, b) => a.seq - b.seq)) {
      if (!this._pending.includes(rec)) continue;
      if (rec.phase === 'channel' || rec.phase === 'toggle') this._advanceRecord(rec);
      else if (rec.dueTurn !== undefined && c.turnsTaken >= rec.dueTurn) this._advanceRecord(rec);
    }
    this._pumpComposition();
    return this.events.slice(start);
  }

  _beginRound() {
    this.round++;
    this._emit({ type: 'round-start', round: this.round });
    for (const c of this.casters()) {
      if (!c.alive || c.kind !== 'environment') continue;
      for (const e of this._schedules.get(c.id) ?? []) {
        const every = e.everyTurns ?? Math.max(1, Math.ceil((e.interval ?? 1) / this.turnSeconds - EPS));
        if (this.round % every !== 0) continue;
        const r = this.trigger(c.id, e.abilityId, e.target ?? { point: this.posOf(c) });
        if (!r.ok) this._emit({ type: 'trigger-failed', sourceId: c.id, abilityId: e.abilityId, reason: r.reason });
      }
    }
  }

  /** Turn mode: end the active caster's turn (on-turn-end passives, status countdown, combat + composition). */
  endTurn() {
    if (this.mode !== 'turn') throw new Error('endTurn() is for turn mode');
    const start = this.events.length;
    const c = this._casters.get(this.activeId);
    if (!c) { this.activeId = null; return []; }
    this._applyPassiveApps(this.passives.turnEnd(c.id));
    this._tickStatuses(c, 1);
    this._emit({ type: 'turn-end', sourceId: c.id, round: this.round });
    this.activeId = null;
    if (this.combat) { this.combat.step(this.turnSeconds); this._drainCombat(); }
    this._pumpComposition();
    return this.events.slice(start);
  }

  /** Turn mode convenience: end the open turn and begin the next one in order. */
  nextTurn() { return this.beginTurn(); }

  // ── views ──

  /** Remaining cooldowns for a caster: seconds (realtime) or turns (turn mode). */
  cooldownsOf(casterId) {
    const c = this.caster(casterId);
    if (!c) return {};
    const out = {};
    for (const [id, cd] of Object.entries(c.cooldowns).sort((a, b) => cmpId(a[0], b[0]))) {
      const left = this.mode === 'turn' ? cd.readyTurn - c.turnsTaken : r6(cd.readyAt - this.time);
      if (left > 0) out[id] = left;
    }
    return out;
  }

  /** Plain unit view (the AI's and the simulator's input). */
  view(casterId) {
    const c = this.caster(casterId);
    if (!c) return null;
    return {
      id: c.id, kind: c.kind, team: c.team, position: this.posOf(c), facing: c.facing, health: c.health, maxHealth: c.maxHealth,
      shield: c.shield, alive: c.alive, resources: { ...c.resources }, maxResources: { ...c.maxResources },
      statuses: c.statuses.map((s) => s.id), cooldowns: this.cooldownsOf(c.id), abilities: [...c.abilities.values()]
    };
  }

  /** Context for `AbilityAI.choose(ctx)`. */
  aiContext(casterId) {
    const c = this.caster(casterId);
    if (!c) return null;
    const others = this.casters().filter((u) => u.alive && u.id !== c.id);
    return {
      self: this.view(c.id),
      allies: others.filter((u) => u.team === c.team).map((u) => this.view(u.id)),
      enemies: others.filter((u) => u.team !== c.team).map((u) => this.view(u.id)),
      abilities: [...c.abilities.values()].filter((a) => !c.hand || c.hand.includes(a.id)).map((a) => this.effective(c.id, a)),
      mode: this.mode === 'turn' ? 'turn' : 'realtime',
      time: this.time,
      canCast: (abilityId, target) => this.canCast(c.id, abilityId, target)
    };
  }

  /** Deterministic, JSON-safe state summary. Two sessions fed the same commands produce equal snapshots. */
  snapshot() {
    const enc = (n) => (n === Infinity ? 'inf' : n === -Infinity ? '-inf' : n);
    const casters = this.casters().map((c) => ({
      id: c.id, kind: c.kind, team: c.team, position: snap3(this.posOf(c)), facing: c.facing,
      health: c.health, maxHealth: c.maxHealth, shield: c.shield, alive: c.alive,
      resources: { ...c.resources }, statuses: c.statuses.map((s) => ({ ...s })),
      cooldowns: structuredClone(c.cooldowns), actionPoints: c.actionPoints, turnsTaken: c.turnsTaken,
      overheated: c.overheated, overheatUntil: enc(c.overheatUntil), casting: c.casting, toggles: { ...c.toggles },
      ...(c.hand ? { hand: [...c.hand], discard: [...c.discard], deck: [...c.deck] } : {}),
      abilities: [...c.abilities.values()].map((a) => `${a.id}@${a.hash}`).sort()
    }));
    const pending = [...this._pending].sort((a, b) => a.seq - b.seq).map((r) => ({
      castId: r.castId, casterId: r.casterId, abilityId: r.abilityId, phase: r.phase,
      ...(r.dueAt !== undefined ? { dueAt: r6(r.dueAt) } : {}), ...(r.dueTurn !== undefined ? { dueTurn: r.dueTurn } : {})
    }));
    const snap = {
      format: CASTING_FORMAT, mode: this.mode, seed: this.seed, time: r6(this.time), turn: this.turn, round: this.round,
      activeId: this.activeId, castSeq: this._castSeq, draws: this._draws, events: this.events.length,
      casters, pending, passivesNow: this.passives.now
    };
    snap.eventHash = this.eventHash();
    return snap;
  }

  /** hex hash of the whole event log. */
  eventHash() { return hash32(stableStringify(this.events)).toString(16).padStart(8, '0'); }

  /** Copy of the event log (optionally only one type). */
  log(type) { return (type ? this.events.filter((e) => e.type === type) : this.events).map((e) => structuredClone(e)); }
}
