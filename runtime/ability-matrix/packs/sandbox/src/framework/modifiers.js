/**
 * Ability Framework — Modifier System.
 *
 * A modifier is plain data `{ type, ...params }` stored in `def.modifiers`.
 * Each type lives in MODIFIER_TYPES with a category, a param schema and a pure
 * `apply(def, params) -> def`. `applyModifiers(def)` runs every modifier of a
 * def in a deterministic order (category order, then insertion order) and
 * returns a new def; the input is never mutated and `def.modifiers` is kept
 * as-is for provenance.
 *
 * Behaviour-specific knobs (repeat count, bounce count, channel ticks…) live in
 * `def.extra.behaviorParams`; chain parameters in `def.extra.chain`; stacking
 * rules in `def.extra.stacking`.
 */
import {
  BEHAVIORS, TARGETING, RESOURCES, CASTER_KINDS, EFFECT_OPS
} from './schema.js';
import { CAPABILITIES, STATUS_OF, ELEMENT_IDS } from '../combat/ucsm/ontology.js';

/** Order categories are applied in. Structure first, then numbers, then metadata. */
export const MODIFIER_CATEGORIES = Object.freeze([
  'behavior', 'targeting', 'range', 'duration', 'potency', 'economy', 'element', 'caster'
]);

const NUMERIC_FIELDS = ['range', 'radius', 'duration', 'cooldown', 'castTime'];
const SINGLE_TARGET = new Set(['unit', 'ally', 'enemy', 'direction', 'point', 'random']);

// ── param schema helpers ────────────────────────────────────────────────────
const num = (description, { required = false, min = 0, def } = {}) =>
  Object.freeze({ type: 'number', required, min, default: def, description });
const int = (description, { required = false, min = 0, def } = {}) =>
  Object.freeze({ type: 'integer', required, min, default: def, description });
const oneOf = (values, description, { required = false } = {}) =>
  Object.freeze({ type: 'enum', values, required, description });
const listOf = (values, description, { required = false } = {}) =>
  Object.freeze({ type: 'array', values, required, description });
const bool = (description, { def } = {}) => Object.freeze({ type: 'boolean', required: false, default: def, description });
const obj = (description, { required = false } = {}) => Object.freeze({ type: 'object', required, description });

// ── small pure helpers (operate on a def that is already a private copy) ────
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const nonneg = (x) => (Number.isFinite(x) ? Math.max(0, r6(x)) : x);
const extraOf = (def) => (def.extra ??= {});
const addTags = (def, tags) => { def.tags = [...new Set([...(def.tags ?? []), ...tags])]; };

function setBehaviorParams(def, params) {
  const extra = extraOf(def);
  if (params && Object.keys(params).length) extra.behaviorParams = params;
  else delete extra.behaviorParams;
}

/** Behaviour side-effects: what switching to each behaviour does to the def. */
const BEHAVIOR_FX = {
  instant(def) { setBehaviorParams(def, null); },
  channel(def, p) {
    const ticks = p.ticks ?? 5; const interval = p.interval ?? 0.5;
    setBehaviorParams(def, { ticks, interval });
    def.duration = Math.max(def.duration, ticks * interval);
  },
  charge(def, p) {
    const chargeTime = p.chargeTime ?? 1; const maxBonus = p.maxBonus ?? 0.5;
    setBehaviorParams(def, { chargeTime, maxBonus });
    def.castTime += chargeTime;
  },
  toggle(def, p) { setBehaviorParams(def, { drain: p.drain ?? 1 }); },
  delayed(def, p) { setBehaviorParams(def, { delay: p.delay ?? 1 }); },
  repeating(def, p) { setBehaviorParams(def, { count: p.count ?? 3, interval: p.interval ?? 0.5 }); },
  homing(def, p) {
    setBehaviorParams(def, { turnRate: p.turnRate ?? 3 });
    if (!['projectile', 'chain'].includes(def.delivery)) def.delivery = 'projectile';
    if (['direction', 'point', 'self', 'area'].includes(def.targeting)) def.targeting = 'enemy';
  },
  piercing(def, p) {
    setBehaviorParams(def, { count: p.count ?? 3 });
    if (['self', 'aura', 'zone', 'global'].includes(def.delivery)) def.delivery = 'line';
    if (['self', 'area'].includes(def.targeting)) def.targeting = 'direction';
  },
  bouncing(def, p) {
    setBehaviorParams(def, { count: p.count ?? 3, falloff: p.falloff ?? 0.25, bounceRange: p.bounceRange ?? 6 });
    if (['self', 'aura', 'global'].includes(def.delivery)) def.delivery = 'projectile';
  }
};

/** Delivery fix-ups so a targeting switch yields a coherent def. */
function retarget(def, targeting, p = {}) {
  def.targeting = targeting;
  switch (targeting) {
    case 'self': {
      const radius = p.radius ?? def.radius;
      def.range = 0;
      if (radius > 0) { def.delivery = 'aura'; def.radius = radius; } else { def.delivery = 'self'; def.radius = 0; }
      break;
    }
    case 'unit': case 'ally': case 'enemy': case 'random':
      if (['self', 'aura', 'global'].includes(def.delivery)) def.delivery = 'projectile';
      break;
    case 'point':
      if (['self', 'aura', 'global'].includes(def.delivery)) def.delivery = 'zone';
      break;
    case 'direction':
      if (['self', 'aura', 'global', 'zone'].includes(def.delivery)) def.delivery = 'line';
      break;
    case 'area':
      def.radius = Math.max(def.radius, p.radius ?? 3);
      if (!['zone', 'aura', 'projectile'].includes(def.delivery)) def.delivery = def.delivery === 'self' ? 'aura' : 'zone';
      break;
    case 'all-enemies': case 'all-allies':
      def.delivery = 'global'; def.radius = 0;
      break;
    default: break;
  }
  if (p.radius !== undefined && targeting !== 'self') def.radius = p.radius;
}

function scaleEffects(def, field, factor, ops) {
  def.effects = (def.effects ?? []).map((fx) => {
    if (ops && !ops.includes(fx.op)) return fx;
    if (!Number.isFinite(fx[field])) return fx;
    return { ...fx, [field]: fx[field] * factor };
  });
}

// ── the registry ─────────────────────────────────────────────────────────────
const T = {};
const define = (type, spec) => { T[type] = Object.freeze({ type, conflictsWith: [], exclusive: false, ...spec, params: Object.freeze(spec.params ?? {}) }); };

// range (spatial: range + radius)
define('range.scale', { category: 'range', description: 'Multiply range by factor.',
  params: { factor: num('multiplier', { required: true }) }, apply(d, p) { d.range *= p.factor; return d; } });
define('range.add', { category: 'range', description: 'Add metres (may be negative) to range.',
  params: { amount: num('metres to add', { required: true, min: -Infinity }) }, apply(d, p) { d.range += p.amount; return d; } });
define('range.set', { category: 'range', description: 'Set range outright.', exclusive: true,
  params: { value: num('metres', { required: true }) }, apply(d, p) { d.range = p.value; return d; } });
define('range.min', { category: 'range', description: 'Range is at least value.',
  params: { value: num('minimum metres', { required: true }) }, apply(d, p) { d.range = Math.max(d.range, p.value); return d; } });
define('range.max', { category: 'range', description: 'Range is at most value.',
  params: { value: num('maximum metres', { required: true }) }, apply(d, p) { d.range = Math.min(d.range, p.value); return d; } });
define('range.clamp', { category: 'range', description: 'Clamp range to [min, max].',
  params: { min: num('minimum metres', { def: 0 }), max: num('maximum metres', { def: Infinity }) },
  apply(d, p) { d.range = Math.min(Math.max(d.range, p.min ?? 0), p.max ?? Infinity); return d; } });
define('radius.scale', { category: 'range', description: 'Multiply area radius by factor.',
  params: { factor: num('multiplier', { required: true }) }, apply(d, p) { d.radius *= p.factor; return d; } });
define('radius.add', { category: 'range', description: 'Add metres to area radius.',
  params: { amount: num('metres to add', { required: true, min: -Infinity }) }, apply(d, p) { d.radius += p.amount; return d; } });
define('radius.set', { category: 'range', description: 'Set area radius outright.', exclusive: true,
  params: { value: num('metres', { required: true }) }, apply(d, p) { d.radius = p.value; return d; } });

// duration (time the effect lasts and wind-up)
define('duration.scale', { category: 'duration', description: 'Multiply duration (and every effect duration) by factor.',
  params: { factor: num('multiplier', { required: true }) },
  apply(d, p) { d.duration *= p.factor; scaleEffects(d, 'duration', p.factor); return d; } });
define('duration.add', { category: 'duration', description: 'Add seconds to duration.',
  params: { amount: num('seconds to add', { required: true, min: -Infinity }) }, apply(d, p) { d.duration += p.amount; return d; } });
define('duration.set', { category: 'duration', description: 'Set duration outright.', exclusive: true,
  params: { value: num('seconds', { required: true }) }, apply(d, p) { d.duration = p.value; return d; } });
define('duration.extend-per-stack', { category: 'duration',
  description: 'Each re-application while active adds `amount` seconds, up to maxStacks. `stacks` pre-applies stacks at compile time.',
  params: { amount: num('seconds per stack', { required: true }), maxStacks: int('stack cap', { def: 3, min: 1 }), stacks: int('pre-applied stacks', { def: 0 }) },
  apply(d, p) {
    const maxStacks = p.maxStacks ?? 3; const stacks = Math.min(p.stacks ?? 0, maxStacks);
    extraOf(d).stacking = { durationPerStack: p.amount, maxStacks };
    d.duration += p.amount * stacks;
    addTags(d, ['stacking']);
    return d;
  } });
define('cast-time.scale', { category: 'duration', description: 'Multiply wind-up (castTime) by factor.',
  params: { factor: num('multiplier', { required: true }) }, apply(d, p) { d.castTime *= p.factor; return d; } });

// behavior
define('behavior.set', { category: 'behavior', exclusive: true,
  description: 'Switch behaviour. Extra params: channel{ticks,interval} charge{chargeTime,maxBonus} toggle{drain} delayed{delay} repeating{count,interval} homing{turnRate} piercing{count} bouncing{count,falloff,bounceRange}.',
  params: {
    behavior: oneOf(BEHAVIORS, 'target behaviour', { required: true }),
    ticks: int('channel ticks', { min: 1 }), interval: num('seconds between ticks/repeats'),
    chargeTime: num('extra wind-up seconds'), maxBonus: num('potency bonus at full charge'),
    drain: num('resource per second while toggled'), delay: num('seconds before detonation'),
    count: int('repeats / pierces / bounces', { min: 1 }), turnRate: num('homing turn rate (rad/s)'),
    falloff: num('potency lost per bounce (0..1)'), bounceRange: num('metres a bounce can travel')
  },
  apply(d, p) {
    const { behavior, ...rest } = p;
    d.behavior = behavior;
    BEHAVIOR_FX[behavior](d, rest);
    addTags(d, [behavior]);
    return d;
  } });

// targeting
define('targeting.set', { category: 'targeting', exclusive: true,
  description: "Switch targeting with delivery fix-ups ('self' becomes radius-around-self when a radius is given or present).",
  params: { targeting: oneOf(TARGETING, 'target rule', { required: true }), radius: num('area radius for self/area targeting') },
  apply(d, p) { retarget(d, p.targeting, p); return d; } });
define('targeting.widen', { category: 'targeting', conflictsWith: ['targeting.chain'],
  description: 'Turn a single-target ability into an area one with the given radius.',
  params: { radius: num('area radius', { def: 3 }) },
  apply(d, p) {
    const radius = p.radius ?? 3;
    if (SINGLE_TARGET.has(d.targeting)) d.targeting = 'area';
    if (d.delivery === 'self') d.delivery = 'aura';
    d.radius = Math.max(d.radius, radius);
    addTags(d, ['area']);
    return d;
  } });
define('targeting.chain', { category: 'targeting', conflictsWith: ['targeting.widen'],
  description: 'Deliver as a chain that jumps between targets.',
  params: { jumps: int('extra targets', { def: 3, min: 1 }), jumpRange: num('metres per jump', { def: 5 }), falloff: num('potency lost per jump (0..1)', { def: 0.2 }) },
  apply(d, p) {
    d.delivery = 'chain';
    if (['direction', 'point', 'self', 'area'].includes(d.targeting)) d.targeting = 'enemy';
    extraOf(d).chain = { jumps: p.jumps ?? 3, jumpRange: p.jumpRange ?? 5, falloff: p.falloff ?? 0.2 };
    addTags(d, ['chain']);
    return d;
  } });

// potency
define('potency.scale', { category: 'potency', description: 'Multiply effect amounts by factor (optionally only the listed ops).',
  params: { factor: num('multiplier', { required: true }), ops: listOf(EFFECT_OPS, 'only these ops') },
  apply(d, p) { scaleEffects(d, 'amount', p.factor, p.ops); return d; } });
define('potency.add-effect', { category: 'potency', description: 'Append an effect {op, amount?, status?, duration?}.',
  params: { effect: obj('effect to append', { required: true }) },
  apply(d, p) { d.effects = [...(d.effects ?? []), structuredClone(p.effect)]; return d; } });

// economy
define('cooldown.scale', { category: 'economy', description: 'Multiply cooldown by factor.',
  params: { factor: num('multiplier', { required: true }) }, apply(d, p) { d.cooldown *= p.factor; return d; } });
define('cooldown.add', { category: 'economy', description: 'Add seconds to cooldown.',
  params: { amount: num('seconds', { required: true, min: -Infinity }) }, apply(d, p) { d.cooldown += p.amount; return d; } });
define('cost.scale', { category: 'economy', description: 'Multiply cost amount by factor.',
  params: { factor: num('multiplier', { required: true }) }, apply(d, p) { d.cost = { ...d.cost, amount: d.cost.amount * p.factor }; return d; } });
define('cost.swap-resource', { category: 'economy', exclusive: true, description: 'Pay with another resource (amount × ratio).',
  params: { resource: oneOf(RESOURCES, 'new resource', { required: true }), ratio: num('conversion ratio', { def: 1 }) },
  apply(d, p) { d.cost = { resource: p.resource, amount: p.resource === 'none' ? 0 : d.cost.amount * (p.ratio ?? 1) }; return d; } });

// element
define('element.infuse', { category: 'element', description: 'Add a secondary element and its capability tags (withStatus also appends its status effect).',
  params: { element: oneOf(ELEMENT_IDS, 'element to add', { required: true }), tags: listOf(null, 'extra tags'), withStatus: bool('append the element status effect', { def: false }) },
  apply(d, p) {
    if (p.element !== d.element && !(d.elements ?? []).includes(p.element)) d.elements = [...(d.elements ?? []), p.element];
    addTags(d, [...(CAPABILITIES[p.element] ?? []), ...(p.tags ?? [])]);
    if (p.withStatus) d.effects = [...(d.effects ?? []), { op: 'status', status: STATUS_OF[p.element], duration: d.duration || 1 }];
    return d;
  } });

// caster
define('caster.restrict', { category: 'caster', description: 'Limit who may cast it to the intersection with `casters`.',
  params: { casters: listOf(CASTER_KINDS, 'allowed caster kinds', { required: true }) },
  apply(d, p) { d.casters = (d.casters ?? []).filter((c) => p.casters.includes(c)); return d; } });

export const MODIFIER_TYPES = Object.freeze(T);

// ── public API ───────────────────────────────────────────────────────────────

/** Problems with one modifier instance; empty when valid. */
export function validateModifier(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['modifier must be an object'];
  const spec = MODIFIER_TYPES[m.type];
  if (!spec) return [`unknown modifier type "${m.type}"`];
  const errs = [];
  for (const [k, v] of Object.entries(m)) {
    if (k === 'type') continue;
    const ps = spec.params[k];
    if (!ps) { errs.push(`${m.type}: unknown param "${k}"`); continue; }
    if (v === undefined) continue;
    switch (ps.type) {
      case 'number': case 'integer':
        if (typeof v !== 'number' || Number.isNaN(v) || (!Number.isFinite(v) && v !== Infinity)) errs.push(`${m.type}: ${k} must be a number`);
        else if (ps.type === 'integer' && !Number.isInteger(v)) errs.push(`${m.type}: ${k} must be an integer`);
        else if (v < ps.min) errs.push(`${m.type}: ${k} must be >= ${ps.min}`);
        break;
      case 'enum':
        if (!ps.values.includes(v)) errs.push(`${m.type}: ${k} "${v}" is not one of ${ps.values.join(', ')}`);
        break;
      case 'array':
        if (!Array.isArray(v)) errs.push(`${m.type}: ${k} must be an array`);
        else if (ps.values) for (const x of v) if (!ps.values.includes(x)) errs.push(`${m.type}: ${k} has unknown value "${x}"`);
        break;
      case 'boolean':
        if (typeof v !== 'boolean') errs.push(`${m.type}: ${k} must be a boolean`);
        break;
      case 'object':
        if (!v || typeof v !== 'object' || Array.isArray(v)) errs.push(`${m.type}: ${k} must be an object`);
        break;
      default: break;
    }
  }
  for (const [k, ps] of Object.entries(spec.params)) if (ps.required && m[k] === undefined) errs.push(`${m.type}: missing required param "${k}"`);
  if (m.type === 'potency.add-effect' && m.effect && !EFFECT_OPS.includes(m.effect.op)) errs.push(`${m.type}: unknown effect op "${m.effect.op}"`);
  return errs;
}

/** Build a modifier instance; throws TypeError when invalid. */
export function modifier(type, params = {}) {
  const m = { ...structuredClone(params), type };
  const errs = validateModifier(m);
  if (errs.length) throw new TypeError(`invalid modifier: ${errs.join('; ')}`);
  return m;
}

const paramsOf = ({ type, ...rest }) => rest;
const sameParams = (a, b) => JSON.stringify(Object.entries(paramsOf(a)).sort()) === JSON.stringify(Object.entries(paramsOf(b)).sort());

/**
 * Conflicting pairs in a modifier list: two instances of an exclusive type with
 * different params (the later one silently wins), or types that declare each
 * other in `conflictsWith`. Returns [{ a, b, i, j, reason }] with i < j.
 */
export function conflicts(mods = []) {
  const out = [];
  for (let i = 0; i < mods.length; i++) {
    for (let j = i + 1; j < mods.length; j++) {
      const a = mods[i]; const b = mods[j];
      const sa = MODIFIER_TYPES[a?.type]; const sb = MODIFIER_TYPES[b?.type];
      if (!sa || !sb) continue;
      if (a.type === b.type && sa.exclusive && !sameParams(a, b)) out.push({ a, b, i, j, reason: `${a.type} set twice with different params` });
      else if (sa.conflictsWith.includes(b.type) || sb.conflictsWith.includes(a.type)) out.push({ a, b, i, j, reason: `${a.type} conflicts with ${b.type}` });
    }
  }
  return out;
}

/** Deterministic application order: category order, then insertion order. */
export function orderModifiers(mods = []) {
  return mods
    .map((m, i) => ({ m, i, c: MODIFIER_CATEGORIES.indexOf(MODIFIER_TYPES[m?.type]?.category) }))
    .sort((x, y) => (x.c - y.c) || (x.i - y.i))
    .map((x) => x.m);
}

function clampDef(def) {
  for (const k of NUMERIC_FIELDS) def[k] = nonneg(def[k]);
  if (def.cost) def.cost = { ...def.cost, amount: nonneg(def.cost.amount) };
  def.effects = (def.effects ?? []).map((fx) => {
    const o = { ...fx };
    if (o.amount !== undefined) o.amount = nonneg(o.amount);
    if (o.duration !== undefined) o.duration = nonneg(o.duration);
    return o;
  });
  return def;
}

/**
 * Apply every modifier in def.modifiers; returns a new def. Throws on an
 * unknown modifier type (call validateModifier first for friendly errors).
 */
export function applyModifiers(def) {
  let out = structuredClone(def);
  out.extra ??= {};
  const mods = Array.isArray(def.modifiers) ? def.modifiers : [];
  for (const m of orderModifiers(mods)) {
    const spec = MODIFIER_TYPES[m?.type];
    if (!spec) throw new Error(`unknown modifier type "${m?.type}"`);
    out = spec.apply(out, structuredClone(paramsOf(m))) ?? out;
    clampDef(out);
  }
  out.modifiers = structuredClone(mods);
  return clampDef(out);
}
