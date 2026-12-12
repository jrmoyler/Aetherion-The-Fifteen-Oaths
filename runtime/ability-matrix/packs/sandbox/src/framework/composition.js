/**
 * Ability Framework — runtime Composition Layer.
 *
 * Two live casts that land close together in time and space combine into a
 * new reaction (a fused AbilityDef from fusion.js). The layer is fed cast
 * events with `observe()` and asked for newly composed reactions with
 * `step(now)`. Deterministic: same observations + same step times → same
 * output, ids included.
 *
 * Reference: docs/framework/fusion-and-composition.md
 */
import { normalizeDef, hash32, stableStringify } from './schema.js';
import { fuse } from './fusion.js';

const snap = (n) => Math.round(n * 1000) / 1000;

function byTimeThenId(x, y) {
  if (x.time !== y.time) return x.time - y.time;
  return x.castId < y.castId ? -1 : x.castId > y.castId ? 1 : 0;
}

function distance(p, q) {
  const dx = p[0] - q[0];
  const dy = p[1] - q[1];
  const dz = p[2] - q[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Deterministic id for the composition of two casts (order-independent). */
export function compositionId(castIdA, castIdB) {
  const [x, y] = [String(castIdA), String(castIdB)].sort();
  return `comp:${hash32(`${x}|${y}`).toString(16).padStart(8, '0')}`;
}

export class CompositionLayer {
  /**
   * @param {object} [opts]
   * @param {number} [opts.window=0.75]  seconds: max |tA - tB| and how long a cast waits for a partner
   * @param {number} [opts.distance=3]   metres between the two cast positions
   * @param {number} [opts.maxPerTick=4] cap on compositions returned by one step()
   * @param {boolean} [opts.allowCrossTeam=false] compose casts from different teams
   * @param {boolean} [opts.allowSameCaster=true] a caster may compose with its own earlier cast
   * @param {object} [opts.fuseOptions]  forwarded to fuse() (allowGeneric, budgetMultiplier, seed)
   */
  constructor({ window = 0.75, distance: dist = 3, maxPerTick = 4, allowCrossTeam = false, allowSameCaster = true, fuseOptions = {} } = {}) {
    this.window = window;
    this.distance = dist;
    this.maxPerTick = maxPerTick;
    this.allowCrossTeam = allowCrossTeam;
    this.allowSameCaster = allowSameCaster;
    this.fuseOptions = { ...fuseOptions };
    /** @type {Map<string, object>} castId → pending cast */
    this.pending = new Map();
    /** castIds that already composed (or were consumed) — never compose again. */
    this.spent = new Set();
    this._fuseCache = new Map();
    this.stats = { observed: 0, composed: 0, expired: 0, rejected: 0 };
  }

  /**
   * Record a cast. Returns true when accepted. Duplicate or already-spent
   * castIds and malformed events are ignored (returns false).
   * @param {{castId:string, casterId:string, team:string, def:object, position:number[], time:number}} castEvent
   */
  observe(castEvent) {
    const { castId, casterId, team, def, position, time } = castEvent ?? {};
    const ok = castId !== undefined && castId !== null && def && Number.isFinite(time)
      && Array.isArray(position) && position.length === 3 && position.every(Number.isFinite);
    if (!ok || this.pending.has(String(castId)) || this.spent.has(String(castId))) {
      this.stats.rejected++;
      return false;
    }
    this.pending.set(String(castId), {
      castId: String(castId),
      casterId: casterId ?? null,
      team: team ?? 'neutral',
      def: normalizeDef(def),
      position: position.map(Number),
      time
    });
    this.stats.observed++;
    return true;
  }

  _fuse(x, y) {
    const [p, q] = x.def.id <= y.def.id ? [x.def, y.def] : [y.def, x.def];
    // Keyed by content (stable JSON), so two different defs sharing an id never share a result.
    const full = `${stableStringify(p)}\u0000${stableStringify(q)}`;
    let r = this._fuseCache.get(full);
    if (!r) {
      r = fuse(p, q, this.fuseOptions);
      if (this._fuseCache.size > 1024) this._fuseCache.clear();
      this._fuseCache.set(full, r);
    }
    return r;
  }

  _eligible(x, y) {
    if (Math.abs(x.time - y.time) > this.window) return false;
    if (distance(x.position, y.position) > this.distance) return false;
    if (!this.allowCrossTeam && x.team !== y.team) return false;
    if (!this.allowSameCaster && x.casterId !== null && x.casterId === y.casterId) return false;
    return true;
  }

  /**
   * Advance to `now` (seconds, same clock as cast `time`). Returns the
   * reactions composed this step, at most `maxPerTick`, in deterministic
   * order. Casts later than `now` wait; casts older than `now - window`
   * that never composed expire.
   */
  step(now) {
    // Expire stale casts.
    for (const [id, c] of [...this.pending].sort((m, n) => byTimeThenId(m[1], n[1]))) {
      if (now - c.time > this.window) {
        this.pending.delete(id);
        this.spent.add(id);
        this.stats.expired++;
      }
    }
    const live = [...this.pending.values()].filter((c) => c.time <= now).sort(byTimeThenId);
    const used = new Set();
    const out = [];
    for (let i = 0; i < live.length && out.length < this.maxPerTick; i++) {
      const x = live[i];
      if (used.has(x.castId)) continue;
      for (let j = i + 1; j < live.length; j++) {
        const y = live[j];
        if (used.has(y.castId) || !this._eligible(x, y)) continue;
        const r = this._fuse(x, y);
        if (!r.ok) continue;
        used.add(x.castId);
        used.add(y.castId);
        out.push({
          id: compositionId(x.castId, y.castId),
          from: [x.castId, y.castId],
          casters: [x.casterId, y.casterId],
          team: x.team === y.team ? x.team : [x.team, y.team],
          def: structuredClone(r.def),
          position: [0, 1, 2].map((k) => snap((x.position[k] + y.position[k]) / 2)),
          time: Math.max(x.time, y.time),
          reaction: r.reaction.name,
          tier: r.tier,
          intensity: r.reaction.intensity ?? 1,
          reasons: [...r.reasons]
        });
        break;
      }
    }
    for (const id of used) {
      this.pending.delete(id);
      this.spent.add(id);
    }
    // Bound the spent set: ids are only needed long enough to reject replays.
    if (this.spent.size > 4096) this.spent = new Set([...this.spent].slice(-2048));
    this.stats.composed += out.length;
    return out;
  }

  /** Forget everything. */
  reset() {
    this.pending.clear();
    this.spent.clear();
    this._fuseCache.clear();
  }

  toUcsmEvent(composed, opts) {
    return toUcsmEvent(composed, opts);
  }
}

/**
 * Turn a composed reaction into an event descriptor for
 * CombatStateManager.submit(). `type` is 'cast-start' (default), 'hit'
 * (needs targetIds) or 'spawn'/'terrain-impact' (carry a disc footprint).
 * Damage is the sum of the fused def's damage effects, clamped to the
 * manager's 0..10 range.
 */
export function toUcsmEvent(composed, { type = 'cast-start', targetIds = [], ownerId, mechanic = 'standard', tick } = {}) {
  const def = composed.def;
  const damage = def.effects.reduce((s, fx) => s + (fx.op === 'damage' && Number.isFinite(fx.amount) ? fx.amount : 0), 0);
  const owner = ownerId ?? composed.casters?.find((c) => c !== null && c !== undefined) ?? composed.id;
  const ev = {
    eventId: `${composed.id}:${type}`,
    type,
    ownerId: owner,
    actorId: owner,
    teamId: Array.isArray(composed.team) ? composed.team[0] : (composed.team ?? 'neutral'),
    abilityUid: def.id,
    castId: composed.id,
    element: def.element,
    mechanic,
    targetIds: [...targetIds],
    position: [...composed.position],
    tags: [...def.tags],
    intensity: composed.intensity ?? 1,
    shape: { kind: 'disc', x: composed.position[0], z: composed.position[2], r: def.radius }
  };
  if (type === 'hit' && damage > 0) ev.damage = Math.max(0, Math.min(10, damage));
  if (tick !== undefined) ev.tick = tick;
  return ev;
}
