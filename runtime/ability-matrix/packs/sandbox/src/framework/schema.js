/**
 * Ability Framework — shared contract.
 *
 * Every framework module (graph, fusion, modifiers, passives, AI, compiler,
 * casting API, simulator, composition, external API, net serialisation)
 * speaks this one shape. Plain data, no three.js, runs in node.
 *
 * An AbilityDef is the authoring-time description of an ability. The
 * compiler turns it into a frozen CompiledAbility that runtimes execute.
 */
import { ELEMENT_IDS, MECHANICS, isElement } from '../combat/ucsm/ontology.js';

export const FRAMEWORK_VERSION = '1.0.0';
export const ABILITY_FORMAT = 'collective-ability-def@1';
export const COMPILED_FORMAT = 'collective-ability-compiled@1';

/** Who or what can cast. Every kind uses the same Universal Casting API. */
export const CASTER_KINDS = Object.freeze([
  'humanoid', 'card', 'vehicle', 'building', 'creature', 'civilization', 'environment'
]);

/** How a cast is driven. */
export const CAST_MODES = Object.freeze(['realtime', 'turn', 'vehicle']);

/** Delivery shapes (the sandbox's `cast` field plus framework additions). */
export const DELIVERY = Object.freeze(['projectile', 'line', 'zone', 'self', 'aura', 'summon', 'chain', 'global']);

/** Targeting rules. */
export const TARGETING = Object.freeze(['point', 'direction', 'unit', 'self', 'ally', 'enemy', 'area', 'all-enemies', 'all-allies', 'random']);

/** Behaviours a modifier may switch an ability to. */
export const BEHAVIORS = Object.freeze(['instant', 'channel', 'charge', 'toggle', 'delayed', 'repeating', 'homing', 'piercing', 'bouncing']);

/** Resources a cost may draw on (a card spends mana, a vehicle energy, a civilization influence…). */
export const RESOURCES = Object.freeze(['mana', 'energy', 'stamina', 'health', 'heat', 'ammo', 'influence', 'none']);

/** Effect ops an ability applies on hit, in order. */
export const EFFECT_OPS = Object.freeze(['damage', 'heal', 'status', 'shield', 'knockback', 'pull', 'stun', 'slow', 'haste', 'spawn', 'terrain', 'cleanse', 'resource']);

export { ELEMENT_IDS, MECHANICS, isElement };

/**
 * Canonical AbilityDef with defaults. Unknown keys are kept under `extra`.
 * @typedef {object} AbilityDef
 * @property {string} id           unique, kebab or pack/uid form
 * @property {string} name
 * @property {string} element      one of ELEMENT_IDS
 * @property {string[]} [elements] secondary elements (fusions carry two)
 * @property {string} delivery     one of DELIVERY
 * @property {string} targeting    one of TARGETING
 * @property {string} behavior     one of BEHAVIORS
 * @property {string[]} casters    CASTER_KINDS allowed to cast it
 * @property {number} range        metres (or tiles in turn mode)
 * @property {number} radius       area radius, 0 for single target
 * @property {number} duration     seconds the effect persists (turns in turn mode)
 * @property {number} cooldown     seconds (turns in turn mode)
 * @property {number} castTime     seconds of wind-up (0 = instant)
 * @property {{resource:string, amount:number}} cost
 * @property {{op:string, amount?:number, status?:string, duration?:number}[]} effects
 * @property {string[]} tags       free capability tags (e.g. 'heat', 'ignite')
 * @property {object[]} modifiers  modifier instances applied at compile time
 * @property {object} [extra]
 */
export const DEFAULT_DEF = Object.freeze({
  id: '', name: '', element: 'force', elements: [], delivery: 'projectile', targeting: 'direction',
  behavior: 'instant', casters: [...CASTER_KINDS], range: 20, radius: 0, duration: 0,
  cooldown: 1, castTime: 0, cost: { resource: 'none', amount: 0 }, effects: [], tags: [], modifiers: []
});

const KNOWN = new Set(Object.keys(DEFAULT_DEF));

/** Fill defaults; never mutates the input. */
export function normalizeDef(input = {}) {
  const def = { ...structuredClone(DEFAULT_DEF), extra: {} };
  for (const [k, v] of Object.entries(input)) {
    if (KNOWN.has(k)) def[k] = structuredClone(v);
    else if (k === 'extra') Object.assign(def.extra, structuredClone(v));
    else def.extra[k] = structuredClone(v);
  }
  if (!def.name) def.name = def.id;
  return def;
}

/** Returns a list of human-readable problems; empty when valid. */
export function validateDef(def) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  need(typeof def.id === 'string' && def.id.length > 0, 'id is required');
  need(isElement(def.element), `unknown element "${def.element}"`);
  for (const e of def.elements ?? []) need(isElement(e), `unknown secondary element "${e}"`);
  need(DELIVERY.includes(def.delivery), `unknown delivery "${def.delivery}"`);
  need(TARGETING.includes(def.targeting), `unknown targeting "${def.targeting}"`);
  need(BEHAVIORS.includes(def.behavior), `unknown behavior "${def.behavior}"`);
  need(Array.isArray(def.casters) && def.casters.length > 0, 'casters must list at least one kind');
  for (const c of def.casters ?? []) need(CASTER_KINDS.includes(c), `unknown caster kind "${c}"`);
  for (const k of ['range', 'radius', 'duration', 'cooldown', 'castTime']) {
    need(Number.isFinite(def[k]) && def[k] >= 0, `${k} must be a finite number >= 0`);
  }
  need(def.cost && RESOURCES.includes(def.cost.resource), `unknown cost resource "${def.cost?.resource}"`);
  need(def.cost && Number.isFinite(def.cost.amount) && def.cost.amount >= 0, 'cost.amount must be >= 0');
  for (const fx of def.effects ?? []) need(EFFECT_OPS.includes(fx.op), `unknown effect op "${fx.op}"`);
  return errs;
}

/** Deterministic 32-bit FNV-1a hash of a string — used for ids and checksums. */
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** Stable JSON (sorted keys) so hashes and wire bytes are reproducible. */
export function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(',')}}`;
}

/** Seeded PRNG (mulberry32) — every random choice in the framework goes through one. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * What `compile()` (framework/compiler.js) returns. Deep-frozen; runtimes,
 * the AI and the simulator read only this.
 * @typedef {object} CompiledAbility
 * @property {string} format       COMPILED_FORMAT
 * @property {string} id
 * @property {string} name
 * @property {string} hash         hex of hash32(stableStringify(def)) — identical defs compile to the same hash
 * @property {string} element
 * @property {string[]} elements   [element, ...secondary]
 * @property {string} delivery
 * @property {string} targeting
 * @property {string} behavior
 * @property {string[]} casters
 * @property {number} range
 * @property {number} radius
 * @property {number} duration
 * @property {number} cooldown
 * @property {number} castTime
 * @property {{resource:string, amount:number}} cost
 * @property {object[]} effects
 * @property {string[]} tags       def.tags ∪ CAPABILITIES of every element
 * @property {{cooldownTurns:number, durationTurns:number, castTurns:number}} turn  turn-mode view (ceil of seconds / turnSeconds, turnSeconds = 1 by default)
 * @property {{damage:number, heal:number, control:number, dps:number, area:number, power:number}} estimate
 *           static estimates: damage/heal = sum of effect amounts (× repeats for repeating/channel),
 *           control = seconds of stun/slow/knockback-equivalent, dps = damage / max(cooldown, castTime, 0.1),
 *           area = π·radius² (0 for single target), power = a single comparable budget number
 * @property {object} def          the normalized, modifier-applied AbilityDef it came from
 */
