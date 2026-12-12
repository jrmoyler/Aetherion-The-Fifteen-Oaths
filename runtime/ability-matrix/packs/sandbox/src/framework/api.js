/**
 * Ability Framework — external, data-driven API.
 *
 * The one entry point a game outside this repo needs:
 *
 *   import { createAbilityKit } from '.../framework/index.js';
 *   const kit = createAbilityKit({ abilities: [defOrPresetOrGraphJson, ...], mode: 'realtime', seed: 1 });
 *   const session = kit.session();
 *   session.addCaster({ id: 'hero', team: 'blue', abilities: ['fireball'], passives: ['arcane-focus'] });
 *   session.cast('hero', 'fireball', { unit: 'goblin' });
 *
 * Inputs may be AbilityDefs, repo presets ("collective-ability-preset@1"),
 * Ability Graph JSON ("collective-ability-graph@1") or CompiledAbilities.
 * `kit.toJSON()` writes a portable "collective-ability-kit@1" bundle that
 * `AbilityKit.loadKit(json)` reads back, hash-checked.
 *
 * Reference: docs/framework/external-api.md
 */
import {
  FRAMEWORK_VERSION, ABILITY_FORMAT, COMPILED_FORMAT, CASTER_KINDS, CAST_MODES, DELIVERY, TARGETING, BEHAVIORS,
  RESOURCES, EFFECT_OPS, ELEMENT_IDS, DEFAULT_DEF, normalizeDef, stableStringify
} from './schema.js';
import { compile, fromPreset, AbilityCompileError, PRESET_FORMAT } from './compiler.js';
import { GRAPH_FORMAT, AbilityGraph, graphToDef } from './graph.js';
import { fuse } from './fusion.js';
import { validatePassive, PASSIVE_LIBRARY } from './passives.js';
import { CastingSession } from './casting.js';

export const KIT_FORMAT = 'collective-ability-kit@1';

/** Which input format a value is: 'def' | 'preset' | 'graph' | 'compiled' | null. */
export function inputKind(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  if (input.format === PRESET_FORMAT) return 'preset';
  if (input.format === GRAPH_FORMAT) return 'graph';
  if (input.format === COMPILED_FORMAT) return 'compiled';
  return 'def';
}

/**
 * Turn any accepted input into the AbilityDef to compile (modifiers still
 * pending). A CompiledAbility's def already has its modifiers applied, so it is
 * returned with `modifiers: []` to avoid applying them twice.
 */
export function toSourceDef(input) {
  switch (inputKind(input)) {
    case 'preset': return fromPreset(input);
    case 'graph': return graphToDef(AbilityGraph.fromJSON(input));
    case 'compiled': return { ...structuredClone(input.def), modifiers: [] };
    case 'def': return normalizeDef(input);
    default: throw new AbilityCompileError('ability input must be an object', ['ability input must be an object'], '');
  }
}

/**
 * Fill defaults into a partial AbilityDef and check it compiles. Returns the
 * normalized def (plain data, safe to JSON.stringify).
 * @throws {AbilityCompileError}
 */
export function defineAbility(partial) {
  const def = normalizeDef(partial);
  compile(def);
  return def;
}

const num = (description, extra = {}) => ({ type: 'number', minimum: 0, description, ...extra });

/** JSON-Schema (draft 2020-12) description of an AbilityDef, for external tooling and editors. */
export const ABILITY_JSON_SCHEMA = Object.freeze(JSON.parse(JSON.stringify({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://collective.local/schemas/${ABILITY_FORMAT}.json`,
  title: 'AbilityDef',
  description: `Collective Ability Framework ${FRAMEWORK_VERSION} ability definition. Unknown keys are kept under "extra".`,
  type: 'object',
  required: ['id'],
  additionalProperties: true,
  properties: {
    id: { type: 'string', minLength: 1, description: 'Unique id (kebab or pack/uid form).' },
    name: { type: 'string', description: 'Display name (defaults to id).' },
    element: { enum: [...ELEMENT_IDS], default: DEFAULT_DEF.element },
    elements: { type: 'array', items: { enum: [...ELEMENT_IDS] }, description: 'Secondary elements.' },
    delivery: { enum: [...DELIVERY], default: DEFAULT_DEF.delivery },
    targeting: { enum: [...TARGETING], default: DEFAULT_DEF.targeting },
    behavior: { enum: [...BEHAVIORS], default: DEFAULT_DEF.behavior },
    casters: { type: 'array', minItems: 1, items: { enum: [...CASTER_KINDS] }, default: [...CASTER_KINDS] },
    range: num('Metres (tiles in turn mode).', { default: DEFAULT_DEF.range }),
    radius: num('Area radius; 0 = single target.', { default: DEFAULT_DEF.radius }),
    duration: num('Seconds the effect persists.', { default: DEFAULT_DEF.duration }),
    cooldown: num('Seconds (turns = ceil(cooldown / turnSeconds)).', { default: DEFAULT_DEF.cooldown }),
    castTime: num('Seconds of wind-up.', { default: DEFAULT_DEF.castTime }),
    cost: {
      type: 'object', required: ['resource', 'amount'],
      properties: { resource: { enum: [...RESOURCES] }, amount: num('Amount spent (heat is added).') },
      default: { ...DEFAULT_DEF.cost }
    },
    effects: {
      type: 'array',
      items: {
        type: 'object', required: ['op'], additionalProperties: true,
        properties: {
          op: { enum: [...EFFECT_OPS] }, amount: num('Magnitude.'), status: { type: 'string' },
          duration: num('Seconds.'), resource: { enum: [...RESOURCES] }, element: { enum: [...ELEMENT_IDS] }
        }
      }
    },
    tags: { type: 'array', items: { type: 'string' } },
    modifiers: {
      type: 'array', description: 'Modifier instances {type, ...params} (see modifiers.js MODIFIER_TYPES).',
      items: { type: 'object', required: ['type'], properties: { type: { type: 'string' } }, additionalProperties: true }
    },
    extra: {
      type: 'object', additionalProperties: true,
      description: 'behaviorParams {ticks, interval, chargeTime, maxBonus, drain, delay, count, ...}, chain {jumps, jumpRange, falloff}, actionPoints, persistent (cards), conditions (graph gates).'
    }
  }
})));

const byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export class AbilityKit {
  /**
   * @param {object} [opts]
   * @param {object[]} [opts.abilities]  AbilityDef | preset JSON | graph JSON | CompiledAbility
   * @param {(object|string)[]} [opts.passives]  passive defs, or PASSIVE_LIBRARY ids
   * @param {'realtime'|'turn'|'vehicle'} [opts.mode='realtime']
   * @param {number} [opts.seed=1]
   * @param {number} [opts.turnSeconds=1]
   */
  constructor({ abilities = [], passives = [], mode = 'realtime', seed = 1, turnSeconds = 1 } = {}) {
    if (!CAST_MODES.includes(mode)) throw new TypeError(`AbilityKit: unknown mode "${mode}"`);
    this.mode = mode;
    this.seed = seed;
    this.turnSeconds = turnSeconds;
    /** @type {Map<string, object>} id → CompiledAbility */
    this.abilities = new Map();
    /** @type {{id:string, errors:string[], source:string|null}[]} */
    this.errors = [];
    /** @type {Map<string, object>} id → passive def */
    this.passives = new Map();
    this._sources = new Map();
    for (const input of abilities) this.add(input);
    for (const p of passives) this.addPassive(p);
  }

  /** Check an input without registering it. */
  validate(input) {
    const kind = inputKind(input);
    try {
      const def = toSourceDef(input);
      const compiled = compile(def, { turnSeconds: this.turnSeconds });
      return { ok: true, id: compiled.id, kind, errors: [], hash: compiled.hash };
    } catch (e) {
      const errors = e instanceof AbilityCompileError ? e.errors : [String(e?.message ?? e)];
      return { ok: false, id: e?.id || String(input?.id ?? input?.uid ?? ''), kind, errors };
    }
  }

  /** Compile and register one input. Returns the CompiledAbility, or null (the problem goes to kit.errors). */
  add(input, { source } = {}) {
    const kind = source ?? inputKind(input);
    let def; let compiled;
    try {
      def = toSourceDef(input);
      compiled = compile(def, { turnSeconds: this.turnSeconds });
    } catch (e) {
      const errors = e instanceof AbilityCompileError ? e.errors : [String(e?.message ?? e)];
      this.errors.push({ id: e?.id || String(input?.id ?? input?.uid ?? ''), errors, source: kind });
      return null;
    }
    if (this.abilities.has(compiled.id)) {
      this.errors.push({ id: compiled.id, errors: [`duplicate id "${compiled.id}"`], source: kind });
      return null;
    }
    this.abilities.set(compiled.id, compiled);
    this._sources.set(compiled.id, { kind, def, ...(kind === 'graph' ? { graph: structuredClone(input) } : {}) });
    return compiled;
  }

  /** Register a passive (def or PASSIVE_LIBRARY id). Throws when invalid. */
  addPassive(p) {
    const def = typeof p === 'string' ? PASSIVE_LIBRARY[p] : p;
    if (!def) throw new Error(`unknown passive "${p}"`);
    const errs = validatePassive(def);
    if (errs.length) throw new Error(`invalid passive "${def.id}": ${errs.join('; ')}`);
    this.passives.set(def.id, structuredClone(def));
    return this;
  }

  get(id) { return this.abilities.get(id) ?? null; }

  /** Ability ids, sorted. */
  ids() { return [...this.abilities.keys()].sort(byId); }

  /**
   * Fuse two registered abilities and compile the result.
   * @returns {{ok:boolean, ability?:object, reaction:object|null, tier:number|null, reasons:string[]}}
   */
  fuse(idA, idB, { register = true, ...opts } = {}) {
    const a = this._sources.get(idA); const b = this._sources.get(idB);
    if (!a || !b) return { ok: false, reaction: null, tier: null, reasons: [`unknown ability "${!a ? idA : idB}"`] };
    // Fuse the modifier-applied defs so modifiers are not applied twice.
    const r = fuse({ ...structuredClone(this.abilities.get(idA).def), modifiers: [] }, { ...structuredClone(this.abilities.get(idB).def), modifiers: [] }, opts);
    if (!r.ok) return { ok: false, reaction: r.reaction, tier: r.tier, reasons: r.reasons };
    let ability;
    try { ability = compile(r.def, { turnSeconds: this.turnSeconds }); } catch (e) {
      return { ok: false, reaction: r.reaction, tier: r.tier, reasons: e.errors ?? [String(e.message)] };
    }
    if (register && !this.abilities.has(ability.id)) {
      this.abilities.set(ability.id, ability);
      this._sources.set(ability.id, { kind: 'fusion', def: r.def });
    }
    return { ok: true, ability, reaction: r.reaction, tier: r.tier, reasons: r.reasons };
  }

  /** A CastingSession that resolves ability / passive ids against this kit. */
  session(opts = {}) {
    return new CastingSession({
      mode: this.mode, seed: this.seed, turnSeconds: this.turnSeconds, ...opts,
      library: this.abilities, passiveLibrary: this.passives
    });
  }

  /** Portable bundle: defs (ready to compile) + hashes, sorted by id. */
  toJSON() {
    return {
      format: KIT_FORMAT,
      version: FRAMEWORK_VERSION,
      mode: this.mode,
      seed: this.seed,
      turnSeconds: this.turnSeconds,
      abilities: this.ids().map((id) => {
        const src = this._sources.get(id);
        return { id, source: src.kind, hash: this.abilities.get(id).hash, def: structuredClone(src.def), ...(src.graph ? { graph: structuredClone(src.graph) } : {}) };
      }),
      passives: [...this.passives.keys()].sort(byId).map((id) => structuredClone(this.passives.get(id)))
    };
  }

  /** Stable JSON string of toJSON(). */
  serialize() { return stableStringify(this.toJSON()); }

  /**
   * Read a bundle written by toJSON() (object or JSON string). Graph entries
   * are rebuilt from their graph; every recompiled hash is checked against the
   * bundle and mismatches are reported in kit.errors.
   */
  static loadKit(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (!data || data.format !== KIT_FORMAT) throw new Error(`loadKit: expected format "${KIT_FORMAT}"`);
    const kit = new AbilityKit({ mode: data.mode ?? 'realtime', seed: data.seed ?? 1, turnSeconds: data.turnSeconds ?? 1, passives: data.passives ?? [] });
    for (const entry of data.abilities ?? []) {
      const input = entry.graph ?? entry.def;
      const c = kit.add(input, { source: entry.source });
      if (c && entry.hash && c.hash !== entry.hash) kit.errors.push({ id: c.id, errors: [`hash mismatch: bundle ${entry.hash}, compiled ${c.hash}`], source: entry.source });
    }
    return kit;
  }
}

/** Build an AbilityKit (see the class). */
export function createAbilityKit(opts = {}) { return new AbilityKit(opts); }

export const loadKit = (json) => AbilityKit.loadKit(json);
