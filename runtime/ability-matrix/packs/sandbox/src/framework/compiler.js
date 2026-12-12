/**
 * Ability Framework — Ability Compiler.
 *
 * compile(input) : AbilityDef (or a repo preset) -> deep-frozen CompiledAbility
 *   normalizeDef → validate modifiers → applyModifiers → validateDef →
 *   derive tags → turn view → estimate → hash → deep-freeze.
 *
 * Results are memoised by stableStringify(input) + options, so recompiling the
 * same def is a Map lookup. Same input (in any key order) → same hash.
 */
import {
  COMPILED_FORMAT, normalizeDef, validateDef, hash32, stableStringify, isElement
} from './schema.js';
import { CAPABILITIES } from '../combat/ucsm/ontology.js';
import { applyModifiers, validateModifier } from './modifiers.js';

export const PRESET_FORMAT = 'collective-ability-preset@1';

export class AbilityCompileError extends Error {
  /** @param {string} message @param {string[]} errors @param {string} [id] */
  constructor(message, errors = [], id = '') {
    super(message);
    this.name = 'AbilityCompileError';
    this.errors = errors;
    this.id = id;
  }
}

const r4 = (x) => Math.round(x * 1e4) / 1e4;

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** How many times the payload lands per cast, given the behaviour/delivery. */
export function hitMultiplier(def) {
  const bp = def.extra?.behaviorParams ?? {};
  let mult = 1;
  switch (def.behavior) {
    case 'repeating': mult = bp.count ?? 3; break;
    case 'channel': mult = bp.ticks ?? 5; break;
    case 'bouncing': mult = 1 + (bp.count ?? 3) * (1 - Math.min(1, bp.falloff ?? 0.25)); break;
    case 'charge': mult = 1 + (bp.maxBonus ?? 0.5); break;
    default: break;
  }
  if (def.delivery === 'chain') {
    const ch = def.extra?.chain ?? {};
    mult *= 1 + (ch.jumps ?? 3) * (1 - Math.min(1, ch.falloff ?? 0.2));
  }
  return mult;
}

/**
 * Static estimates. damage/heal = Σ amounts × hits; control = seconds of
 * stun (1×), slow (0.5×), knockback/pull (0.5 s each); dps = damage /
 * max(cooldown, castTime, 0.1); area = π·radius²; power = one budget number:
 *   (damage + heal + 0.8·shield + 8·control) × (1 + min(area,200)/100)
 *   × (1 + range/100) × (3 for all-enemies/all-allies, else 1).
 */
export function estimate(def) {
  const mult = hitMultiplier(def);
  let damage = 0; let heal = 0; let shield = 0; let control = 0;
  for (const fx of def.effects ?? []) {
    const amt = Number.isFinite(fx.amount) ? fx.amount : 0;
    const dur = Number.isFinite(fx.duration) ? fx.duration : (def.duration || 1);
    switch (fx.op) {
      case 'damage': damage += amt; break;
      case 'heal': heal += amt; break;
      case 'shield': shield += amt; break;
      case 'stun': control += dur; break;
      case 'slow': control += dur * 0.5; break;
      case 'knockback': case 'pull': control += 0.5; break;
      default: break;
    }
  }
  damage *= mult; heal *= mult; shield *= mult;
  const area = def.radius > 0 ? Math.PI * def.radius * def.radius : 0;
  const dps = damage / Math.max(def.cooldown, def.castTime, 0.1);
  const global = def.targeting === 'all-enemies' || def.targeting === 'all-allies' ? 3 : 1;
  const power = (damage + heal + 0.8 * shield + 8 * control) * (1 + Math.min(area, 200) / 100) * (1 + def.range / 100) * global;
  return { damage: r4(damage), heal: r4(heal), control: r4(control), dps: r4(dps), area: r4(area), power: r4(power) };
}

const finiteNonNeg = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Numeric problems in a def (top-level numbers, cost amount, effect amounts/durations). */
function numberProblems(def) {
  const errs = [];
  for (const k of ['range', 'radius', 'duration', 'cooldown', 'castTime']) if (!finiteNonNeg(def[k])) errs.push(`${k} must be a finite number >= 0`);
  if (!finiteNonNeg(def.cost?.amount)) errs.push('cost.amount must be >= 0');
  for (const [i, fx] of (def.effects ?? []).entries()) {
    if (!fx || typeof fx !== 'object') { errs.push(`effects[${i}] must be an object`); continue; }
    if (fx.amount !== undefined && !finiteNonNeg(fx.amount)) errs.push(`effects[${i}].amount must be a finite number >= 0`);
    if (fx.duration !== undefined && !finiteNonNeg(fx.duration)) errs.push(`effects[${i}].duration must be a finite number >= 0`);
  }
  return errs;
}

const turns = (seconds, turnSeconds) => Math.max(0, Math.ceil(seconds / turnSeconds - 1e-9));

function compileUncached(input, turnSeconds) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new AbilityCompileError('ability input must be an object', ['ability input must be an object'], '');
  }
  const source = input.format === PRESET_FORMAT ? fromPreset(input) : input;
  const def0 = normalizeDef(source);
  const id = typeof def0.id === 'string' ? def0.id : '';
  const fail = (errors) => { throw new AbilityCompileError(`cannot compile ability "${id}": ${errors.join('; ')}`, errors, id); };

  if (!Array.isArray(def0.modifiers)) fail(['modifiers must be an array']);
  const modErrs = [];
  def0.modifiers.forEach((m, i) => { for (const e of validateModifier(m)) modErrs.push(`modifiers[${i}]: ${e}`); });
  if (modErrs.length) fail(modErrs);
  for (const k of ['elements', 'casters', 'effects', 'tags']) if (!Array.isArray(def0[k])) fail([`${k} must be an array`]);
  if (!def0.cost || typeof def0.cost !== 'object') fail(['cost must be {resource, amount}']);
  // Authored numbers must already be valid: applyModifiers clamps to >= 0, which would hide them.
  const pre = numberProblems(def0);
  if (pre.length) fail(pre);

  let def;
  try { def = applyModifiers(def0); } catch (e) { fail([String(e.message ?? e)]); }

  const errs = [...validateDef(def), ...numberProblems(def).filter((e) => e.startsWith('effects['))];
  if (errs.length) fail(errs);

  const elements = [def.element, ...[...new Set(def.elements)].filter((e) => e !== def.element)];
  const tags = [...new Set([...def.tags, ...elements.filter(isElement).flatMap((e) => CAPABILITIES[e] ?? [])])].sort();
  const hash = hash32(stableStringify(def)).toString(16).padStart(8, '0');

  return deepFreeze({
    format: COMPILED_FORMAT,
    id: def.id,
    name: def.name,
    hash,
    element: def.element,
    elements,
    delivery: def.delivery,
    targeting: def.targeting,
    behavior: def.behavior,
    casters: [...def.casters],
    range: def.range,
    radius: def.radius,
    duration: def.duration,
    cooldown: def.cooldown,
    castTime: def.castTime,
    cost: { ...def.cost },
    effects: structuredClone(def.effects),
    tags,
    turn: {
      cooldownTurns: turns(def.cooldown, turnSeconds),
      durationTurns: turns(def.duration, turnSeconds),
      castTurns: turns(def.castTime, turnSeconds)
    },
    estimate: estimate(def),
    def
  });
}

const CACHE = new Map();

/**
 * Compile an AbilityDef (or a raw repo preset) into a deep-frozen CompiledAbility.
 * @param {object} input
 * @param {{turnSeconds?: number}} [opts]
 * @throws {AbilityCompileError}
 */
export function compile(input, { turnSeconds = 1 } = {}) {
  if (!(Number.isFinite(turnSeconds) && turnSeconds > 0)) {
    throw new AbilityCompileError('turnSeconds must be > 0', ['turnSeconds must be > 0'], input?.id ?? '');
  }
  let key;
  try { key = `${turnSeconds}|${stableStringify(input)}`; } catch { key = null; }
  if (key !== null && CACHE.has(key)) return CACHE.get(key);
  const out = compileUncached(input, turnSeconds);
  if (key !== null) CACHE.set(key, out);
  return out;
}
compile.cache = CACHE;

export function clearCompileCache() { CACHE.clear(); }

/**
 * Compile many; never throws for a bad ability.
 * @param {Iterable<object>|Record<string, object>} inputs
 * @returns {{abilities: Map<string, object>, errors: {id: string, errors: string[]}[]}}
 */
export function compileAll(inputs, opts) {
  const list = inputs && typeof inputs[Symbol.iterator] === 'function' ? [...inputs] : Object.values(inputs ?? {});
  const abilities = new Map();
  const errors = [];
  for (const input of list) {
    try {
      const c = compile(input, opts);
      if (abilities.has(c.id)) errors.push({ id: c.id, errors: [`duplicate id "${c.id}"`] });
      else abilities.set(c.id, c);
    } catch (e) {
      if (e instanceof AbilityCompileError) errors.push({ id: e.id || String(input?.id ?? input?.uid ?? ''), errors: e.errors });
      else errors.push({ id: String(input?.id ?? input?.uid ?? ''), errors: [String(e?.message ?? e)] });
    }
  }
  return { abilities, errors };
}

// ── preset import ────────────────────────────────────────────────────────────

/** Sandbox `cast` → framework delivery/targeting. */
export const CAST_MAP = Object.freeze({
  projectile: { delivery: 'projectile', targeting: 'direction' },
  line: { delivery: 'line', targeting: 'direction' },
  path: { delivery: 'line', targeting: 'direction' },
  zone: { delivery: 'zone', targeting: 'point' },
  ground: { delivery: 'zone', targeting: 'point' },
  point: { delivery: 'zone', targeting: 'point' },
  gate: { delivery: 'zone', targeting: 'point' },
  scribe: { delivery: 'zone', targeting: 'point' },
  ring: { delivery: 'aura', targeting: 'self' },
  self: { delivery: 'self', targeting: 'self' },
  move: { delivery: 'self', targeting: 'self' },
  summon: { delivery: 'summon', targeting: 'point' }
});

const firstNum = (...xs) => { for (const x of xs) if (typeof x === 'number' && Number.isFinite(x) && x >= 0) return x; return undefined; };

// ── balance data ─────────────────────────────────────────────────────────────

/** Format tag of presets/balance.json (written by tools/measure-balance.mjs). */
export const BALANCE_FORMAT = 'collective-ability-balance@1';

let BALANCE = null;

/**
 * Install the per-ability balance table (`presets/balance.json`) that
 * `fromPreset` reads effect numbers, cooldown, cast time, range, radius and
 * duration from. Pass the parsed JSON (or `{ abilities }`); `null` removes it.
 * The compile cache is cleared, because compiled presets change with it.
 * Works the same in node and the browser: node callers read the file
 * (tools/balance-data.mjs `loadBalanceData()`), a page fetches it.
 * @param {object|null} json
 * @returns {number} entries installed
 */
export function setBalanceData(json) {
  if (json == null) { BALANCE = null; CACHE.clear(); return 0; }
  if (typeof json !== 'object' || !json.abilities || typeof json.abilities !== 'object') {
    throw new TypeError('setBalanceData: expected { format, abilities: { uid: entry } }');
  }
  if (json.format !== undefined && json.format !== BALANCE_FORMAT) {
    throw new TypeError(`setBalanceData: unsupported format "${json.format}"`);
  }
  BALANCE = { format: BALANCE_FORMAT, rules: json.rules ?? null, generatedAt: json.generatedAt ?? null, abilities: json.abilities };
  CACHE.clear();
  return Object.keys(json.abilities).length;
}

/** The installed balance table, or null. */
export function getBalanceData() { return BALANCE; }

/** The balance entry for a uid, or null (`table` overrides the installed one). */
export function balanceEntryFor(uid, table = BALANCE) {
  const e = table?.abilities?.[uid];
  return e && typeof e === 'object' && Array.isArray(e.effects) ? e : null;
}

const cleanEffects = (list) => list.map((fx) => {
  const o = { op: fx.op };
  if (Number.isFinite(fx.amount)) o.amount = fx.amount;
  if (Number.isFinite(fx.duration)) o.duration = fx.duration;
  if (typeof fx.status === 'string') o.status = fx.status;
  if (typeof fx.target === 'string') o.target = fx.target;
  return o;
});

/**
 * Old inference, kept only for presets with no balance entry (flagged
 * `extra.balanceSource: 'inferred'`): heal/shield words in label or hint,
 * buff → haste, summon → spawn, otherwise one flat damage, plus knockback
 * from settings.hit.impulse.
 */
function inferEffects(p, s, duration) {
  if (Array.isArray(p.effects) && p.effects.length) return structuredClone(p.effects);
  const text = `${p.label ?? ''} ${p.hint ?? ''}`.toLowerCase();
  const fx = [];
  if (/\bheal|restor|mend|sanctuary|regen/.test(text)) fx.push({ op: 'heal', amount: firstNum(s.heal, s.power && s.power * 10) ?? 10 });
  if (/shield|barrier|bulwark|ward|aegis|dome/.test(text)) fx.push({ op: 'shield', amount: firstNum(s.shield) ?? 10, duration: duration || 1 });
  if (p.kind === 'buff') fx.push({ op: 'haste', amount: 1, duration: duration || 1 });
  if (p.kind === 'summon') fx.push({ op: 'spawn', amount: 1, duration: duration || 1 });
  if (!fx.length) fx.push({ op: 'damage', amount: firstNum(s.damage) ?? 10 });
  const impulse = firstNum(s.hit?.impulse, s.impulse);
  if (impulse) fx.push({ op: 'knockback', amount: impulse });
  return fx;
}

/**
 * Convert a repo preset ("collective-ability-preset@1") into an AbilityDef.
 * Visual settings are not copied; uid → id, label → name, cast → delivery and
 * targeting via CAST_MAP.
 *
 * Gameplay numbers come from the balance table when the uid has an entry
 * (`setBalanceData`, or `opts.balance` for one call): effects, cooldown,
 * castTime, range, radius and duration as measured in the sandbox (or derived
 * from the ability's own settings), with `extra.balanceSource` = the entry's
 * `source` ('measured' | 'derived'). Without an entry the numbers fall back to
 * the preset's top level / settings and the effects are inferred
 * (`extra.balanceSource: 'inferred'`).
 * @param {object} preset
 * @param {{balance?: object|null}} [opts] a balance table to use instead of the installed one (null = none)
 */
export function fromPreset(preset, opts = {}) {
  if (!preset || typeof preset !== 'object') throw new TypeError('fromPreset: preset must be an object');
  const s = preset.settings ?? {};
  const cast = preset.cast ?? 'projectile';
  const map = CAST_MAP[cast] ?? CAST_MAP.projectile;
  const selfish = map.targeting === 'self';
  const id = preset.uid ?? (preset.pack && preset.id ? `${preset.pack}/${preset.id}` : preset.id ?? '');
  const table = opts && 'balance' in opts ? (opts.balance && opts.balance.abilities ? opts.balance : null) : BALANCE;
  const bal = balanceEntryFor(id, table);
  const presetDuration = firstNum(preset.duration, s.duration, s.lifetime) ?? 0;
  const presetRadius = firstNum(preset.zoneRadius, s.zoneRadius, s.radius) ?? 0;
  const duration = bal ? (firstNum(bal.duration) ?? presetDuration) : presetDuration;
  const radius = bal ? (firstNum(bal.radius) ?? presetRadius) : presetRadius;
  const element = isElement(preset.element) ? preset.element : (isElement(s.element) ? s.element : 'force');
  const tags = [`cast:${cast}`];
  if (preset.pack) tags.push(`pack:${preset.pack}`);
  if (preset.kind) tags.push(`kind:${preset.kind}`);
  const presetRange = selfish ? 0 : (firstNum(preset.range, s.range) ?? 20);
  const balanceExtra = bal
    ? {
        balanceSource: bal.source === 'measured' || bal.source === 'derived' ? bal.source : 'derived',
        // The duel never interrupts a cast; castTime here is time to the first blow.
        uninterruptible: true,
        balance: {
          ...(Number.isFinite(bal.targetsHit) ? { targetsHit: bal.targetsHit } : {}),
          ...(typeof bal.notes === 'string' ? { notes: bal.notes } : {}),
          ...(bal.governance ? {
            role: bal.governance.role,
            shape: bal.governance.shape,
            stationaryDamage: bal.governance.stationaryDamage,
            competitiveDamage: bal.governance.competitiveDamage,
            rawStationaryDamage: bal.governance.rawStationaryDamage,
            damageWindow: bal.governance.damageWindow
          } : {})
        }
      }
    : { balanceSource: 'inferred' };
  return normalizeDef({
    id,
    name: preset.label ?? id,
    element,
    elements: [],
    delivery: selfish && cast === 'self' && radius > 0 ? 'aura' : map.delivery,
    targeting: map.targeting,
    behavior: 'instant',
    range: selfish ? 0 : (bal ? (firstNum(bal.range) ?? presetRange) : presetRange),
    radius,
    duration,
    cooldown: (bal ? firstNum(bal.cooldown) : undefined) ?? firstNum(preset.cooldown, s.cooldown) ?? 1,
    castTime: (bal ? firstNum(bal.castTime) : undefined) ?? firstNum(s.castTime) ?? 0,
    cost: bal?.governance?.cost?.resource
      ? { resource: bal.governance.cost.resource, amount: bal.governance.cost.amount }
      : { resource: 'none', amount: 0 },
    effects: bal ? cleanEffects(bal.effects) : inferEffects(preset, s, duration),
    tags,
    modifiers: [],
    extra: {
      source: PRESET_FORMAT,
      uid: id,
      cast,
      ...balanceExtra,
      ...(isElement(preset.element) ? {} : { elementInferred: true }),
      ...(firstNum(preset.minRange, s.minRange) ? { minRange: firstNum(preset.minRange, s.minRange) } : {}),
      ...(preset.key ? { key: preset.key } : {}),
      ...(preset.accent ? { accent: preset.accent } : {})
    }
  });
}
