import { activeBonus } from '../../../../presets/eteru/gameplay.js';
import { eteruEffects } from '../eteru/landing.js';
/**
 * The Ability Framework, live in the sandbox.
 *
 * The framework modules (`./index.js`) are portable: plain data, no scene.
 * This is the one place that plugs them into the running sandbox, and it only
 * talks to the sandbox through seams that already exist:
 *
 *  - **Kit.** An `AbilityKit` of every live castable (the App's own roster:
 *    native, Matrix Expansion and every hosted pack), each written as a
 *    `collective-ability-preset@1` from its live settings block and compiled
 *    through `compiler.fromPreset` (via `kit.add`). Built in idle time after
 *    boot, a few at a time, so boot is never slowed. If `presets/balance.json`
 *    can be loaded and the compiler exposes a balance-data setter, that data is
 *    handed to the compiler first (guarded: it works either way).
 *  - **Composition.** Every cast the sandbox reports to the unified combat
 *    state (`cast-start`, then its landing `terrain-impact`) is observed by a
 *    `CompositionLayer` at the landing point. Two casts that land within the
 *    window and distance budget and whose elements fuse become a composed
 *    reaction: submitted to the running `CombatStateManager` (via
 *    `toUcsmEvent`), which commits the feed line and floor ring on its tick and
 *    deals the damage through its own outbox. Nothing here deals damage.
 *  - **Passives.** `PASSIVE_LIBRARY` passives on the player (`caster`) and the
 *    Arch-Wizard. A `PassiveEngine` is fed from the committed UCSM events, and
 *    what it fires goes back as manager events (hits, statuses, terrain) or
 *    manager state (shields, heals, cleanses). Stats: `range.scale` widens the
 *    player's aim reach, `cooldown.scale` scales the cooldowns the App writes
 *    after a cast and the wizard's brain cooldowns.
 *  - **Duel brain.** `duelBrain(duel, opts)` builds a `FrameworkDuelBrain`
 *    whose casts are chosen by `AbilityAI` from compiled loadout abilities and
 *    the live combat state.
 *
 * Node-safe (no three.js): tests drive it with a bare CombatStateManager.
 * Reference: docs/framework/sandbox-integration.md
 */
import * as F from './index.js';
import * as compilerApi from './compiler.js';
import { STATUS_OF, ELEMENT_OF_STATUS, isElement } from '../combat/ucsm/ontology.js';
import { settings as nativeSettings, ELEMENT_META, castShapeOf, zoneRadiusOf } from '../config/settings.js';
import { elementOf } from '../config/elements.js';
import { MECHANIC_PRESETS, MECHANIC_VARIANTS } from '../combat/ucsm/mechanics/presets.js';
import { FrameworkDuelBrain } from '../combat/duel/FrameworkBrain.js';

/** Framework amounts are authored around 10 per hit; one sandbox blow is 1 manager health. */
export const UCSM_DAMAGE_SCALE = 0.1;

export const COMPOSE_DEFAULTS = Object.freeze({ window: 2.5, distance: 4, maxPerTick: 2, maxRadius: 4.5 });

/** Who can hold passives here, and their combat-state ids. */
export const PASSIVE_HOLDERS = Object.freeze(['player', 'wizard']);
export const PLAYER_ID = 'caster';

/** Effect ops a passive can fire that reach the live sandbox, and how. */
export const LIVE_PASSIVE_OPS = Object.freeze({
  damage: 'a `hit` event from the holder (×0.1 → manager damage)',
  status: 'a `status` event of the status’s element',
  terrain: 'a `terrain-impact` region under the target',
  shield: 'manager shields on the target (×0.1)',
  heal: 'manager health on the target (×0.1)',
  cleanse: 'removes the target’s oldest manager status'
});

/** Stats a passive can scale that the sandbox reads. */
export const LIVE_PASSIVE_STATS = Object.freeze({
  'range.scale': 'the player’s aim reach (native and Matrix Expansion casts)',
  'cooldown.scale': 'the cooldown written after each player cast, and the wizard’s cast cooldowns'
});

/** Triggers that never fire in a real-time sandbox. */
const TURN_TRIGGERS = new Set(['on-turn-start', 'on-turn-end']);

/** uids the composition layer ignores: its own products, passives and reactions. */
const DERIVED = /^(fusion|passive|reaction)\//;

const BALANCE_SETTERS = ['setBalanceData', 'loadBalanceData', 'useBalanceData'];

const idle = () => new Promise((resolve) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 200 });
  else setTimeout(resolve, 0);
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r3 = (n) => Math.round(n * 1000) / 1000;

/**
 * A `collective-ability-preset@1` for one live castable, from the App's own
 * roster and live settings (the same block the editor edits). Returns null for
 * something the App cannot describe.
 */
export function presetForUid(app, uid) {
  if (typeof uid !== 'string' || !uid.includes('/')) return null;
  const ref = app?.parse ? app.parse(uid) : { uid, pack: uid.slice(0, uid.indexOf('/')), id: uid.slice(uid.indexOf('/') + 1), native: true };
  let block;
  let meta;
  let cast;
  let element = elementOf(uid);
  if (ref.native) {
    const expansion = app?.expansionLive?.byUid?.get(uid);
    const row = app?.eteru?.rows.get(uid);
    block = nativeSettings[ref.id] ?? (row && app.eteru.eteruSettings(row));
    meta = ELEMENT_META[ref.id] ?? expansion?.config?.meta ?? {};
    element ??= expansion?.config?.meta?.element ?? null;
    if (!block && !expansion) return null;
    block ??= {};
    cast = meta.cast ?? castShapeOf(ref.id);
    if (cast === 'zone' && !Number.isFinite(block.zoneRadius)) block = { ...block, zoneRadius: zoneRadiusOf(ref.id) || undefined };
  } else {
    const runtime = app?.runtimes?.get(ref.pack);
    if (!runtime || !runtime.ids?.includes(ref.id)) return null;
    meta = runtime.meta(ref.id) ?? {};
    block = runtime.settings?.[ref.id] ?? {};
    cast = meta.cast ?? 'line';
  }
  const num = (...xs) => xs.find((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0);
  return {
    format: compilerApi.PRESET_FORMAT,
    uid,
    pack: ref.pack,
    id: ref.id,
    label: meta.label ?? ref.id,
    hint: meta.hint ?? '',
    ...(meta.pack === 'eteru' ? { effects: eteruEffects(meta, block.lifetime) } : {}),
    ...(meta.kind ? { kind: meta.kind } : {}),
    ...(meta.key ? { key: meta.key } : {}),
    ...(element && isElement(element) ? { element } : {}),
    cast,
    cooldown: num(block.cooldown, meta.cooldown) ?? null,
    range: num(block.range, meta.range) ?? null,
    minRange: num(block.minRange, meta.minRange) ?? null,
    zoneRadius: cast === 'zone' ? num(block.zoneRadius, meta.zoneRadius) ?? null : null,
    // Only plain numbers (and the hit impulse) reach the compiler: visuals stay behind.
    settings: Object.fromEntries(Object.entries(block).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
      .concat(block.hit && typeof block.hit === 'object' && Number.isFinite(block.hit.impulse) ? [['hit', { impulse: block.hit.impulse }]] : []))
  };
}

/** Every live castable as a preset (see `presetForUid`). */
export function sandboxCatalog(app) {
  const out = [];
  for (const uid of app?.uids ?? []) {
    const preset = presetForUid(app, uid);
    if (preset) out.push(preset);
  }
  return out;
}

export class SandboxFramework {
  /**
   * @param {object} options
   * @param {object} [options.app]      the sandbox App (optional in tests)
   * @param {object} [options.manager]  the CombatStateManager (default app.combat.manager)
   * @param {() => object[]} [options.catalog] live castables as presets (default `sandboxCatalog(app)`)
   * @param {boolean} [options.compose=true]
   * @param {number} [options.seed=1]
   */
  constructor({ app = null, manager = null, catalog = null, compose = true, seed = 1, composeOptions = {} } = {}) {
    this.app = app;
    this.manager = manager ?? app?.combat?.manager ?? null;
    this.catalog = catalog ?? (() => sandboxCatalog(app));
    this.seed = seed;
    this.kit = F.createAbilityKit({ seed, mode: 'realtime' });
    this.kitState = { built: false, building: false, total: 0, done: 0, balance: 'not loaded', ms: 0 };
    this._kitJob = null;

    this.composeEnabled = !!compose;
    this.composeOptions = { ...COMPOSE_DEFAULTS, ...composeOptions };
    this.layer = this._makeLayer();
    /** castId → what its cast-start said, until it lands (or is too old). */
    this._casts = new Map();
    /** castId → element, for the cue's arrival order. */
    this._elements = new Map();
    this.compositions = [];

    this.passives = new F.PassiveEngine({ seed, cascade: true });
    this.passives.setWorld((id) => this._entity(id), { ids: () => [...(this.manager?.entities.keys() ?? [])] });
    /** holder → Set of library passive ids. */
    this.selected = { player: new Set(), wizard: new Set() };
    /** `${ownerId}|${passiveId}` → instance id. */
    this._instances = new Map();
    this._apps = [];
    this._passiveSeq = 0;
    this.passiveLog = [];
    this._stats = { player: {}, wizard: {} };

    this._unsubscribe = this.manager?.onEvent?.((event) => this._onEvent(event)) ?? null;
    this._ui = null;
  }

  /* ------------------------------------------------------------------ */
  /* the kit                                                             */
  /* ------------------------------------------------------------------ */

  /**
   * Hand `presets/balance.json` to the compiler, if the compiler takes it.
   * Guarded both ways: no setter → nothing is fetched; no file → nothing set.
   * @returns {Promise<string>} what happened
   */
  async loadBalance({ url = '../../presets/balance.json', fetch: fetchFn = globalThis.fetch, data } = {}) {
    const name = BALANCE_SETTERS.find((n) => typeof compilerApi[n] === 'function');
    if (!name) return (this.kitState.balance = 'compiler has no balance setter');
    try {
      let json = data;
      if (json === undefined) {
        if (typeof fetchFn !== 'function') return (this.kitState.balance = 'no fetch');
        const response = await fetchFn(url, { cache: 'no-cache' });
        if (!response?.ok) return (this.kitState.balance = `not found (${response?.status ?? 'no response'})`);
        const type = response.headers?.get?.('content-type') ?? 'application/json';
        if (!/json/.test(type)) return (this.kitState.balance = `not found (${type})`);
        json = await response.json();
      }
      compilerApi[name](json);
      compilerApi.clearCompileCache?.();
      return (this.kitState.balance = `loaded via ${name}`);
    } catch (error) {
      return (this.kitState.balance = `failed: ${String(error?.message ?? error)}`);
    }
  }

  /**
   * Build the kit from the live catalog. `idle` yields between chunks so the
   * frame loop keeps running. Safe to call twice (the second waits on the first).
   */
  buildKit({ idle: useIdle = true, chunk = 24 } = {}) {
    if (this._kitJob) return this._kitJob;
    const started = Date.now();
    this.kitState.building = true;
    this._kitJob = (async () => {
      const presets = this.catalog();
      this.kitState.total = presets.length;
      for (let i = 0; i < presets.length; i++) {
        if (!this.kit.abilities.has(presets[i].uid)) this.kit.add(presets[i]);
        this.kitState.done = i + 1;
        if (useIdle && (i + 1) % chunk === 0) await idle();
      }
      this.kitState.built = true;
      this.kitState.building = false;
      this.kitState.ms = Date.now() - started;
      return this.kit;
    })();
    return this._kitJob;
  }

  /** Build everything now (tests, or a bridge call that cannot wait). */
  buildKitNow() {
    for (const preset of this.catalog()) if (!this.kit.abilities.has(preset.uid)) this.kit.add(preset);
    this.kitState.built = true;
    this.kitState.total = this.kit.abilities.size + this.kit.errors.length;
    this.kitState.done = this.kitState.total;
    return this.kit;
  }

  /** The compiled ability for a uid, compiling it on demand if the kit has not reached it yet. */
  compiled(uid) {
    const have = this.kit.get(uid);
    if (have) return have;
    const preset = this.app ? presetForUid(this.app, uid) : this.catalog().find((p) => p.uid === uid);
    return preset ? this.kit.add(preset) : null;
  }

  /** A def for a reported cast: the kit's, with the element the sandbox reported. */
  defFor(uid, element) {
    const c = this.compiled(uid);
    const def = c?.def ?? { id: uid, name: uid, element, delivery: 'zone', targeting: 'point', radius: 2, effects: [{ op: 'damage', amount: 10 }] };
    return isElement(element) && def.element !== element ? { ...def, element } : def;
  }

  /** compile(uid | def) for the bridge. */
  compile(input) {
    if (typeof input === 'string') {
      const c = this.compiled(input);
      if (!c) throw new Error(`unknown ability ${input}`);
      return c;
    }
    return F.compile(input);
  }

  /** Fuse two abilities by uid (or def), as the Fusion Engine would. */
  fuse(a, b, opts = {}) {
    const def = (x) => (typeof x === 'string' ? this.compile(x).def : x);
    const r = F.fuse(def(a), def(b), opts);
    return { ok: r.ok, reaction: r.reaction?.name ?? null, tier: r.tier ?? null, tierName: r.tierName ?? null, reasons: [...(r.reasons ?? [])], def: r.def ?? null };
  }

  /* ------------------------------------------------------------------ */
  /* composition                                                         */
  /* ------------------------------------------------------------------ */

  _makeLayer() {
    const o = this.composeOptions;
    return new F.CompositionLayer({ window: o.window, distance: o.distance, maxPerTick: o.maxPerTick, allowCrossTeam: false, allowSameCaster: true });
  }

  /** Re-read the window/distance budget (the editor changed it). */
  setCompose({ enabled, window, distance, maxPerTick } = {}) {
    if (enabled !== undefined) {
      this.composeEnabled = !!enabled;
      if (!this.composeEnabled) {
        this.layer.reset();
        this._casts.clear();
      }
    }
    if (Number.isFinite(window)) this.composeOptions.window = clamp(window, 0.1, 10);
    if (Number.isFinite(distance)) this.composeOptions.distance = clamp(distance, 0.25, 30);
    if (Number.isFinite(maxPerTick)) this.composeOptions.maxPerTick = clamp(Math.round(maxPerTick), 1, 16);
    this.layer.window = this.composeOptions.window;
    this.layer.distance = this.composeOptions.distance;
    this.layer.maxPerTick = this.composeOptions.maxPerTick;
    this._syncUi();
    return this.composeState();
  }

  composeState() {
    return { enabled: this.composeEnabled, ...this.composeOptions, pending: this.layer.pending.size, stats: { ...this.layer.stats } };
  }

  get now() {
    return this.manager?.seconds ?? 0;
  }

  _onEvent(event) {
    if (DERIVED.test(String(event.abilityUid))) {
      // Our own passive outputs are not fed back (the engine cascades them itself).
      if (!String(event.abilityUid).startsWith('passive/')) this._feedPassives(event);
      return;
    }
    if (this.composeEnabled) this._observe(event);
    this._feedPassives(event);
  }

  /** A cast-start opens a cast; its first landing is what composes. */
  _observe(event) {
    if (event.mechanic !== 'standard' || !event.castId || !event.ownerId) return;
    const now = this.now;
    if (event.type === 'cast-start') {
      const def = this.defFor(event.abilityUid, event.element);
      const record = { uid: event.abilityUid, element: event.element, ownerId: event.ownerId, teamId: event.teamId, def, time: now, observed: false };
      this._casts.set(event.castId, record);
      this._elements.set(event.castId, event.element);
      // Self-centred casts never travel: they compose where they are cast.
      if (def.delivery === 'self' || def.delivery === 'aura' || def.targeting === 'self') this._land(event.castId, record, event.position, now);
    } else if (event.type === 'terrain-impact' || event.type === 'spawn') {
      const record = this._casts.get(event.castId);
      if (record && !record.observed) this._land(event.castId, record, event.position, now);
    }
    // Casts that never landed stop waiting after a while.
    const stale = now - this.composeOptions.window - 4;
    for (const [id, record] of this._casts) if (record.time < stale) this._casts.delete(id);
    if (this._elements.size > 512) this._elements = new Map([...this._elements].slice(-256));
  }

  _land(castId, record, position, time) {
    record.observed = true;
    this.layer.observe({ castId, casterId: record.ownerId, team: record.teamId, def: record.def, position: [position[0], 0, position[2]], time });
  }

  /**
   * Observe a cast directly (casts that never report to the manager, such as
   * the Arch-Wizard's, or a host without a PackAdapter).
   */
  observeCast({ castId, uid, element, ownerId, teamId = 'player', position, time = this.now }) {
    if (!this.composeEnabled) return false;
    const def = this.defFor(uid, element);
    this._elements.set(castId, def.element);
    return this.layer.observe({ castId, casterId: ownerId, team: teamId, def, position: [position[0], 0, position[2]], time });
  }

  _submitComposition(composed) {
    const m = this.manager;
    if (!m) return;
    const owner = composed.casters.find((c) => c !== null && c !== undefined) ?? PLAYER_ID;
    const team = Array.isArray(composed.team) ? composed.team[0] : composed.team;
    const radius = r3(clamp(composed.def.radius || 2, 1.5, this.composeOptions.maxRadius));
    const elements = composed.from.map((id) => this._elements.get(id)).filter(isElement);
    const start = F.toUcsmEvent(composed, { type: 'cast-start', ownerId: owner, tick: m.tick });
    start.shape = { ...start.shape, r: radius };
    start.composition = { reaction: composed.reaction, tier: composed.tier, elements: elements.length === 2 ? elements : [...(composed.def.elements ?? [composed.def.element])].slice(0, 2), radius, intensity: composed.intensity, from: composed.from };
    m.submit(start);
    // The damage: a hit on every hostile body inside the footprint, dealt by the manager.
    const [cx, , cz] = composed.position;
    const targets = [...m.entities.values()]
      .filter((e) => e.alive && e.teamId !== team && (e.position[0] - cx) ** 2 + (e.position[2] - cz) ** 2 <= radius * radius)
      .map((e) => e.id)
      .sort();
    const damage = composed.def.effects.reduce((s, fx) => s + (fx.op === 'damage' && Number.isFinite(fx.amount) ? fx.amount : 0), 0);
    if (targets.length) {
      const hit = F.toUcsmEvent(composed, { type: 'hit', targetIds: targets, ownerId: owner, tick: m.tick });
      hit.damage = clamp(damage * UCSM_DAMAGE_SCALE, 0, 10);
      hit.shape = { ...hit.shape, r: radius };
      m.submit(hit);
    }
    const entry = { id: composed.id, reaction: composed.reaction, tier: composed.tier, elements: start.composition.elements, from: [...composed.from], position: [...composed.position], radius, targets, damage: r3(damage * UCSM_DAMAGE_SCALE), time: composed.time, abilityUid: composed.def.id };
    this.compositions.push(entry);
    if (this.compositions.length > 32) this.compositions.shift();
  }

  /* ------------------------------------------------------------------ */
  /* passives                                                            */
  /* ------------------------------------------------------------------ */

  /** The combat-state id of a holder ('player' | 'wizard'), or null when absent. */
  holderId(holder) {
    if (holder === 'player') return PLAYER_ID;
    if (holder === 'wizard') {
      const duel = this.app?.duel;
      return duel && duel.mode !== 'off' && duel.ownerId ? duel.ownerId : null;
    }
    return null;
  }

  _entity(id) {
    const e = this.manager?.entities.get(id);
    if (!e) return null;
    let health = e.maxHealth > 0 ? (e.health / e.maxHealth) * 100 : 100;
    let maxHealth = 100;
    const duel = this.app?.duel;
    const round = duel?.mode === 'duel' ? duel.round : null;
    if (round && (id === PLAYER_ID || id === duel.ownerId)) {
      const side = id === PLAYER_ID ? 'player' : 'wizard';
      health = round.hp?.[side] ?? health;
      maxHealth = round.max?.[side] ?? maxHealth;
    }
    const holder = id === PLAYER_ID || id === this.holderId('wizard');
    return {
      id,
      health,
      maxHealth,
      // The sandbox has no resource economy: a holder's pools read as full.
      resources: holder ? { mana: 100, energy: 100, stamina: 100 } : {},
      maxResources: holder ? { mana: 100, energy: 100, stamina: 100 } : {},
      statuses: e.statuses.map((s) => s.tag),
      position: e.position,
      team: e.teamId,
      kind: 'humanoid'
    };
  }

  /** Library passives with what each can and cannot do here. */
  listPassives() {
    return Object.values(F.PASSIVE_LIBRARY).map((p) => {
      const holdable = !p.casters || p.casters.includes('humanoid');
      const ops = [...new Set([...(p.effects ?? []), ...(p.onExpire ?? [])].map((fx) => fx.op))];
      const stats = Object.keys(p.stats ?? {});
      const live = ops.filter((op) => LIVE_PASSIVE_OPS[op]);
      const liveStats = stats.filter((s) => LIVE_PASSIVE_STATS[s]);
      const ignored = [...ops.filter((op) => !LIVE_PASSIVE_OPS[op]), ...stats.filter((s) => !LIVE_PASSIVE_STATS[s])];
      const turnOnly = TURN_TRIGGERS.has(p.trigger);
      return {
        id: p.id,
        name: p.name,
        trigger: p.trigger,
        holdable,
        live: holdable && !turnOnly && (live.length + liveStats.length) > 0,
        note: !holdable ? `held only by ${p.casters.join(', ')}` : turnOnly ? 'turn trigger: never fires in the real-time sandbox' : ignored.length ? `not applied here: ${ignored.join(', ')}` : '',
        applies: [...live, ...liveStats],
        ignored,
        attached: { player: this.selected.player.has(p.id), wizard: this.selected.wizard.has(p.id) }
      };
    });
  }

  /** Attach a library passive to 'player' or 'wizard'. Throws for an unknown or unholdable passive. */
  attachPassive(id, holder = 'player') {
    const p = F.PASSIVE_LIBRARY[id];
    if (!p) throw new Error(`unknown passive ${id}`);
    if (!PASSIVE_HOLDERS.includes(holder)) throw new Error(`unknown holder ${holder} (player | wizard)`);
    if (p.casters && !p.casters.includes('humanoid')) throw new Error(`passive "${id}" cannot be held by a humanoid (only ${p.casters.join(', ')})`);
    this.selected[holder].add(id);
    this._syncPassives();
    this._syncUi();
    return this.attachedPassives();
  }

  detachPassive(id, holder = 'player') {
    if (!PASSIVE_HOLDERS.includes(holder)) throw new Error(`unknown holder ${holder} (player | wizard)`);
    this.selected[holder].delete(id);
    this._syncPassives();
    this._syncUi();
    return this.attachedPassives();
  }

  attachedPassives() {
    return { player: [...this.selected.player].sort(), wizard: [...this.selected.wizard].sort() };
  }

  /** Make the engine's instances match the selection and who is on the field. */
  _syncPassives() {
    const want = new Map();
    for (const holder of PASSIVE_HOLDERS) {
      const owner = this.holderId(holder);
      if (!owner || !this.manager?.entities.has(owner)) continue;
      for (const id of this.selected[holder]) want.set(`${owner}|${id}`, { owner, id });
    }
    for (const [key, instance] of this._instances) {
      if (want.has(key)) continue;
      this.passives.detach(instance);
      this._instances.delete(key);
    }
    for (const [key, { owner, id }] of want) {
      if (this._instances.has(key)) continue;
      this._instances.set(key, this.passives.attach(owner, F.PASSIVE_LIBRARY[id], { ownerKind: 'humanoid', source: 'sandbox' }));
    }
  }

  /** UCSM event → PassiveEngine events. */
  _feedPassives(event) {
    if (!this._instances.size) return;
    const time = this.now;
    const base = { sourceId: event.ownerId, element: event.element, abilityTags: event.tags, time };
    const out = [];
    if (event.type === 'cast-start') out.push(this.passives.emit({ ...base, type: 'cast-start' }));
    if (event.type === 'hit') {
      for (const targetId of event.targetIds) {
        out.push(this.passives.emit({ ...base, type: 'hit', targetId, amount: (event.damage ?? 1) / UCSM_DAMAGE_SCALE }));
        out.push(this.passives.emit({ ...base, type: 'status', targetId, status: STATUS_OF[event.element] }));
        // A body the sandbox reported felled by this hit.
        if (event.tags.includes('sandbox-kill')) out.push(this.passives.emit({ ...base, type: 'kill', targetId }));
      }
    }
    if (event.type === 'status') {
      for (const targetId of event.targetIds) out.push(this.passives.emit({ ...base, type: 'status', targetId, status: STATUS_OF[event.element] }));
    }
    for (const apps of out) this._apps.push(...apps);
  }

  /** A passive's output, routed through the manager. */
  _applyPassive(application) {
    const m = this.manager;
    const owner = m.entities.get(application.ownerId);
    if (!owner) return;
    for (const fx of application.effects ?? []) {
      const target = m.entities.get(fx.targetId);
      const element = isElement(fx.element) ? fx.element : (ELEMENT_OF_STATUS[fx.status] ?? null);
      const base = {
        ownerId: application.ownerId,
        actorId: application.ownerId,
        teamId: owner.teamId,
        abilityUid: `passive/${application.passiveId}`,
        castId: `passive:${application.instanceId}:${++this._passiveSeq}`,
        mechanic: 'standard',
        tags: ['passive'],
        tick: m.tick
      };
      let applied = false;
      let why = '';
      const amount = Number.isFinite(fx.amount) ? fx.amount : 0;
      switch (fx.op) {
        case 'damage':
          if (!target?.alive) why = 'no live target';
          else if (target.teamId === owner.teamId) why = 'same team';
          else {
            m.submit({ ...base, type: 'hit', element: element ?? this._lastElement(application.ownerId), targetIds: [target.id], position: target.position, sourcePosition: owner.position, damage: clamp(amount * UCSM_DAMAGE_SCALE, 0, 10) });
            applied = true;
          }
          break;
        case 'status':
          if (!target) why = 'no target';
          else if (!element) why = `status ${fx.status} has no element`;
          else {
            m.submit({ ...base, type: 'status', element, targetIds: [target.id], position: target.position });
            applied = true;
          }
          break;
        case 'terrain': {
          const at = target?.position ?? owner.position;
          if (!element) why = 'no element';
          else {
            const r = Number.isFinite(fx.radius) ? fx.radius : 2;
            m.submit({ ...base, type: 'terrain-impact', element, position: at, shape: { kind: 'disc', x: at[0], z: at[2], r }, durationTicks: m.ticksFor(Number.isFinite(fx.duration) ? fx.duration : 3) });
            applied = true;
          }
          break;
        }
        case 'shield':
          if (!target) why = 'no target';
          else {
            target.shields = r3((target.shields ?? 0) + amount * UCSM_DAMAGE_SCALE);
            applied = true;
          }
          break;
        case 'heal':
          if (!target?.alive) why = 'no live target';
          else {
            const heal = clamp(amount * UCSM_DAMAGE_SCALE, 0, 10);
            const healed = heal > 0 ? m.commitHeal({
              ownerId: application.ownerId, targetId: target.id, amount: heal,
              abilityUid: `passive/${application.passiveId}`,
              element: element ?? this._lastElement(application.ownerId),
              castId: base.castId, mechanic: 'standard', position: target.position, tags: ['passive']
            }) : { ok: false, reason: 'no heal' };
            applied = healed.ok;
            if (!healed.ok) why = healed.reason ?? 'refused heal';
          }
          break;
        case 'cleanse':
          if (!target?.statuses.length) why = 'nothing to cleanse';
          else {
            target.statuses.sort((a, b) => a.expiresTick - b.expiresTick).shift();
            applied = true;
          }
          break;
        default:
          why = `${fx.op} has no sandbox seam`;
      }
      this.passiveLog.push({ passiveId: application.passiveId, ownerId: application.ownerId, op: fx.op, targetId: fx.targetId ?? null, applied, why, time: r3(this.now) });
      if (this.passiveLog.length > 64) this.passiveLog.shift();
    }
  }

  _lastElement(ownerId) {
    const recent = this.manager?.recentEvents ?? [];
    for (let i = recent.length - 1; i >= 0; i--) if (recent[i].ownerId === ownerId && isElement(recent[i].element)) return recent[i].element;
    return 'arcane';
  }

  /** Current passive stats for a holder (multipliers; 1 when absent). */
  stats(holder = 'player') {
    return this._stats[holder] ?? {};
  }

  /** The multiplier the App applies to a cooldown it writes after a player cast. */
  cooldownScale(holder = 'player') {
    const v = this._stats[holder]?.['cooldown.scale'];
    return Number.isFinite(v) && v > 0 ? v : 1;
  }

  rangeScale(holder = 'player') {
    const v = this._stats[holder]?.['range.scale'];
    return Number.isFinite(v) && v > 0 ? v : 1;
  }

  /* ------------------------------------------------------------------ */
  /* the duel brain                                                      */
  /* ------------------------------------------------------------------ */

  /** A CompiledAbility for one duel loadout entry, with the duel's own reach and cooldown. */
  compileDuelEntry(entry) {
    if (entry.kind === 'mechanic') {
      const preset = MECHANIC_VARIANTS[entry.uid] ?? Object.values(MECHANIC_PRESETS).find((p) => p.uid === entry.uid) ?? {};
      const selfish = ['stance', 'counter'].includes(entry.family);
      return F.compile({
        id: entry.id,
        name: entry.label ?? entry.id,
        element: isElement(preset.element) ? preset.element : 'force',
        delivery: selfish ? 'aura' : 'zone',
        targeting: selfish ? 'self' : 'point',
        range: selfish ? 0 : entry.range,
        radius: entry.radius ?? 2.5,
        cooldown: entry.cooldown ?? 6,
        effects: selfish ? [{ op: 'shield', amount: 10, duration: 4 }] : [{ op: 'damage', amount: Math.max(1, (preset.damage ?? 1) * 10) }],
        tags: [`mechanic:${entry.family}`]
      });
    }
    const base = this.compiled(entry.uid)?.def ?? compilerApi.fromPreset({ format: compilerApi.PRESET_FORMAT, uid: entry.uid, label: entry.label, cast: entry.shape === 'zone' ? 'zone' : 'line', element: elementOf(entry.uid) ?? undefined, settings: {} });
    const zone = entry.shape === 'zone';
    return F.compile({
      ...base,
      id: entry.id,
      name: entry.label ?? base.name,
      delivery: zone ? 'zone' : 'line',
      targeting: zone ? 'point' : 'direction',
      range: entry.range ?? base.range,
      radius: zone ? (entry.radius ?? base.radius) : Math.max(base.radius ?? 0, entry.radius ?? 1),
      cooldown: entry.cooldown ?? base.cooldown,
      castTime: 0,
      modifiers: []
    });
  }

  /** The units the wizard's brain sees: itself, and everyone it may hit, with UCSM statuses. */
  duelWorld(duel) {
    const m = this.manager;
    const wizard = duel.wizard;
    if (!wizard) return { self: null, enemies: [] };
    const statuses = (id) => m?.entities.get(id)?.statuses.map((s) => s.tag) ?? [];
    const round = duel.round;
    const self = {
      id: duel.ownerId ?? 'wizard',
      team: 'cpu',
      position: [wizard.position.x, 0, wizard.position.z],
      health: round?.hp?.wizard ?? 100,
      maxHealth: round?.max?.wizard ?? 100,
      statuses: statuses(duel.ownerId)
    };
    const enemies = [];
    if (duel.mode === 'duel') {
      const p = this.app.character.position;
      enemies.push({ id: PLAYER_ID, position: [p.x, 0, p.z], health: round?.hp?.player ?? 100, maxHealth: round?.max?.player ?? 100, statuses: statuses(PLAYER_ID), power: 10 });
    } else {
      // Watching: the dummies are the field.
      for (const slot of this.app.dummies?.slots ?? []) {
        const d = slot.dummy;
        if (slot.external || !d?.alive || d === wizard) continue;
        const id = this.app.combat?._dummyId?.(d) ?? null;
        if (!id) continue;
        enemies.push({ id, position: [d.position.x, 0, d.position.z], health: 10, maxHealth: 10, statuses: statuses(id) });
      }
    }
    return { self, enemies };
  }

  /** A FrameworkDuelBrain for the duel's loadout. */
  duelBrain(duel, { difficulty, loadout, random } = {}) {
    const abilities = new Map();
    for (const entry of loadout) {
      try {
        abilities.set(entry.id, this.compileDuelEntry(entry));
      } catch (error) {
        console.warn(`[framework] ${entry.uid} has no compiled form for the duel brain: ${error.message}`);
      }
    }
    const brain = new FrameworkDuelBrain({ difficulty, loadout, random, abilities, world: () => this.duelWorld(duel) });
    this.duelBrainRef = brain;
    return brain;
  }

  /**
   * The Arch-Wizard's casts never pass through the PackAdapter (they run on
   * the duel's own managers), so the duel's `cast` event feeds composition:
   * two wizard casts that land together compose against the player.
   */
  attachDuel(duel) {
    let seq = 0;
    this._detachDuel?.();
    this._detachDuel = duel.on((kind, detail) => {
      if (kind !== 'cast' || !detail?.fired || detail.kind === 'mechanic' || !Number.isFinite(detail.x) || !duel.ownerId) return;
      const element = elementOf(detail.uid) ?? this.compiled(detail.uid)?.element;
      if (!isElement(element)) return;
      this.observeCast({ castId: `duel:${duel.ownerId}:${++seq}`, uid: detail.uid, element, ownerId: duel.ownerId, teamId: 'cpu', position: [detail.x, 0, detail.z] });
    });
    return this._detachDuel;
  }

  /** explain() for the bridge: the framework brain's last decision table. */
  explain(limit = 12) {
    const duel = this.app?.duel;
    const brain = duel?.brain;
    if (!brain || duel.mode === 'off') return { brain: duel?.brainKind ?? 'classic', active: false, rows: [], note: 'no duel running' };
    if (brain.kind !== 'framework') return { brain: 'classic', active: true, rows: [], note: 'the classic brain picks the least recently used cast in reach; start a duel with brain: "framework" to see scores' };
    return { brain: 'framework', active: true, decisions: brain.decisions, choice: brain.lastChoice ? { abilityId: brain.lastChoice.abilityId, score: r3(brain.lastChoice.score) } : null, rows: brain.explain(limit) };
  }

  /* ------------------------------------------------------------------ */
  /* tools: simulate, graph, wire                                        */
  /* ------------------------------------------------------------------ */

  /**
   * Balance Simulator on compiled sandbox abilities.
   *  - `versus` given: a duel, `uids` vs `versus`.
   *  - otherwise: an abilityReport of `uids`.
   */
  simulate(uids, { versus = null, trials = 12, seed = this.seed, mode = 'realtime' } = {}) {
    const list = (xs) => (Array.isArray(xs) ? xs : [xs]).map((x) => this.compile(x));
    const sim = new F.BalanceSimulator({ seed, mode });
    if (versus) return sim.duel(list(uids), list(versus), { trials, seed });
    const report = sim.abilityReport(list(uids), { trials, seed });
    return JSON.parse(JSON.stringify(report));
  }

  /** The Ability Graph of a uid's def, as an SVG string. */
  graph(input) {
    const def = typeof input === 'string' ? this.compile(input).def : input;
    return F.renderGraphSVG(F.defToGraph(def));
  }

  encode(event, opts) {
    return F.encodeEvent(event, opts);
  }

  decode(bytes, opts) {
    return F.decodeEvent(bytes, opts);
  }

  /* ------------------------------------------------------------------ */
  /* the frame                                                           */
  /* ------------------------------------------------------------------ */

  /** After the combat adapter has stepped the manager (App.frame). */
  update() {
    if (!this.manager) return;
    const now = this.now;
    if (this.composeEnabled) for (const composed of this.layer.step(now)) this._submitComposition(composed);

    this._syncPassives();
    if (this._instances.size) this._apps.push(...this.passives.step(0, now));
    const apps = this._apps;
    this._apps = [];
    for (const application of apps) this._applyPassive(application);

    for (const holder of PASSIVE_HOLDERS) {
      const id = this.holderId(holder);
      this._stats[holder] = id && this._instances.size ? this.passives.statsFor(id) : {};
    }
    // Live stats: the aim's reach, and the wizard's brain cooldowns.
    if (this.app?.aim) {
      this.app.aim.rangeScale = this.rangeScale('player') * (1 + activeBonus(this.app.abilities?.active, 'empower'));
    }
    const brain = this.app?.duel?.brain;
    if (brain) brain.cooldownScale = this.cooldownScale('wizard');
  }

  state() {
    return {
      kit: { ...this.kitState, abilities: this.kit.abilities.size, errors: this.kit.errors.length },
      compose: this.composeState(),
      compositions: this.compositions.slice(-8),
      passives: { attached: this.attachedPassives(), stats: { player: { ...this._stats.player }, wizard: { ...this._stats.wizard } }, log: this.passiveLog.slice(-8) },
      brain: this.app?.duel?.brainKind ?? 'classic'
    };
  }

  /* ------------------------------------------------------------------ */
  /* editor                                                              */
  /* ------------------------------------------------------------------ */

  /** Controls in the editor's "Combat — unified state" folder. */
  buildEditor(folder) {
    const ui = { compose: this.composeEnabled, window: this.composeOptions.window, distance: this.composeOptions.distance, perTick: this.composeOptions.maxPerTick };
    const controllers = [];
    controllers.push(folder.add(ui, 'compose').name('Compose casts').onChange((v) => this.setCompose({ enabled: v })));
    controllers.push(folder.add(ui, 'window', 0.25, 6, 0.05).name('compose window (s)').onChange((v) => this.setCompose({ window: v })));
    controllers.push(folder.add(ui, 'distance', 0.5, 12, 0.25).name('compose distance (m)').onChange((v) => this.setCompose({ distance: v })));
    controllers.push(folder.add(ui, 'perTick', 1, 8, 1).name('compositions / tick').onChange((v) => this.setCompose({ maxPerTick: v })));
    const boxes = { player: {}, wizard: {} };
    const rows = this.listPassives().filter((p) => p.holdable);
    const passiveControllers = [];
    for (const [holder, title] of [['player', 'Passives — you'], ['wizard', 'Passives — Arch-Wizard']]) {
      const sub = folder.addFolder(title);
      for (const p of rows) {
        boxes[holder][p.id] = this.selected[holder].has(p.id);
        const c = sub.add(boxes[holder], p.id).name(p.live ? p.name : `${p.name} (no effect here)`).onChange((on) => {
          try {
            if (on) this.attachPassive(p.id, holder);
            else this.detachPassive(p.id, holder);
          } catch (error) {
            console.warn('[framework]', error.message);
          }
        });
        passiveControllers.push(c);
      }
      sub.close?.();
    }
    this._ui = { ui, boxes, controllers: [...controllers, ...passiveControllers] };
    return folder;
  }

  _syncUi() {
    if (!this._ui) return;
    const { ui, boxes, controllers } = this._ui;
    ui.compose = this.composeEnabled;
    ui.window = this.composeOptions.window;
    ui.distance = this.composeOptions.distance;
    ui.perTick = this.composeOptions.maxPerTick;
    for (const holder of PASSIVE_HOLDERS) for (const id of Object.keys(boxes[holder])) boxes[holder][id] = this.selected[holder].has(id);
    for (const c of controllers) c.updateDisplay?.();
  }

  dispose() {
    this._unsubscribe?.();
    this._detachDuel?.();
    this.layer.reset();
    this._casts.clear();
    for (const instance of this._instances.values()) this.passives.detach(instance);
    this._instances.clear();
    if (this.app?.aim) this.app.aim.rangeScale = 1;
  }
}
