/**
 * Project Metamorphosis — schema vocabulary and validation.
 *
 * Pure data, no three.js or DOM. Everything here is authoring vocabulary:
 * the runtime reads it, it never writes it. Definitions validated here are
 * deep-frozen by their registries, so a runtime instance can never change a
 * shared authored definition.
 */
import { ELEMENT_IDS, isElement } from '../combat/ucsm/ontology.js';

export const METAMORPHOSIS_VERSION = 'metamorphosis@1';
export const MUTATION_SCHEMA = 'metamorphosis/mutation@1';
export const GENOME_SCHEMA = 'metamorphosis/genome@1';
export const SNAPSHOT_VERSION = 'metamorphosis-snapshot@1';
export const REPLAY_VERSION = 'metamorphosis-replay@1';

/** Integer resolution for energy, damage and element shares. */
export const MICRO = 1_000_000;
/** Integer resolution for potency, stability and resistance (1000 = 1.0). */
export const MILLI = 1000;

/** The ten functional channels of a phenotype (brief §4). */
export const CHANNELS = Object.freeze([
  'elemental', 'delivery', 'spatial', 'kinetic', 'targeting',
  'effect', 'temporal', 'energetic', 'control', 'presentation'
]);

/** The fifteen mutation mechanic families (brief §6). */
export const FAMILIES = Object.freeze([
  'absorption', 'transmutation', 'bifurcation', 'fusion', 'morphogenesis',
  'delivery-metamorphosis', 'kinetic-adaptation', 'targeting-adaptation', 'resonant-evolution', 'phase-shift',
  'recursive-manifestation', 'reversal', 'adaptive-persistence', 'degradation', 'ascension'
]);

/** Delivery mechanisms a phenotype can take. */
export const DELIVERIES = Object.freeze(['projectile', 'beam', 'pulse', 'field', 'tether', 'construct', 'summon', 'aura']);

/**
 * Supported delivery transitions. Anything not listed is refused with
 * `unsupported-delivery-transition`, deterministically.
 */
export const DELIVERY_TRANSITIONS = Object.freeze({
  projectile: Object.freeze(['field', 'pulse', 'construct', 'tether']),
  beam: Object.freeze(['pulse', 'tether', 'field']),
  pulse: Object.freeze(['field', 'projectile']),
  field: Object.freeze(['construct', 'pulse']),
  tether: Object.freeze(['beam', 'pulse']),
  construct: Object.freeze(['field', 'pulse']),
  summon: Object.freeze([]),
  aura: Object.freeze(['pulse'])
});

/** Spatial topologies a phenotype can present. */
export const TOPOLOGIES = Object.freeze(['point', 'line', 'disc', 'ring', 'network', 'lattice', 'front']);

/** Interaction states with distinct collision rules (Phase Shift). */
export const PHASES = Object.freeze(['material', 'ethereal', 'grounded']);

/** Trigger kinds that can wake a mutation definition. */
export const TRIGGERS = Object.freeze(['tick', 'environment', 'reaction', 'contact', 'impact', 'expiring', 'combat']);

/** Lifecycle states of a runtime instance (brief §11). */
export const LIFECYCLE = Object.freeze(['prepared', 'casting', 'active', 'expiring', 'terminated']);

/**
 * Outcome statuses. `success` carries `persistence: 'reversible' | 'permanent'`,
 * which together with the others covers the eight outcomes in brief §5:
 * successful, suppressed, ineligible, delayed, partial, reversible,
 * permanent runtime mutation, and explicit no-mutation.
 */
export const OUTCOMES = Object.freeze(['success', 'partial', 'delayed', 'suppressed', 'ineligible', 'interrupted', 'none']);

/** Stable refusal codes. A rejection is data, not an exception. */
export const REFUSALS = Object.freeze({
  UNSUPPORTED_CHANNEL: 'unsupported-channel',
  UNSUPPORTED_DELIVERY: 'unsupported-delivery',
  UNSUPPORTED_DELIVERY_TRANSITION: 'unsupported-delivery-transition',
  ELEMENT_MISMATCH: 'element-mismatch',
  LIFECYCLE: 'lifecycle-state',
  COOLDOWN: 'mutation-cooldown',
  MAX_APPLICATIONS: 'max-applications',
  MAX_MUTATIONS: 'max-mutations-per-instance',
  MAX_DEPTH: 'max-lineage-depth',
  MAX_DESCENDANTS: 'max-descendants-per-root',
  RESOURCES: 'insufficient-resources',
  LINEAGE_BUDGET: 'lineage-budget',
  STABILITY: 'insufficient-stability',
  RESISTED: 'mutation-resisted',
  SUPPRESSED: 'suppressed',
  CONDITION: 'condition-unmet',
  CHANCE: 'chance-failed',
  ALLEGIANCE: 'allegiance',
  FUSION_LOOP: 'fusion-loop',
  CYCLE: 'lineage-cycle',
  EVENT_BUDGET: 'event-budget',
  CAUSAL_DEPTH: 'causal-depth',
  DUPLICATE: 'duplicate-event',
  INCOMPATIBLE: 'incompatible-composition',
  LOCKED: 'control-locked',
  PROTECTED: 'combat-protection'
});

const REFUSAL_CODES = new Set(Object.values(REFUSALS));
export const isRefusal = code => REFUSAL_CODES.has(code);

/* ------------------------------------------------------------------ */
/* validation helpers (useful messages, with a path)                   */
/* ------------------------------------------------------------------ */

export class SchemaError extends TypeError {
  constructor(path, message) {
    super(`${path}: ${message}`);
    this.path = path;
    this.name = 'SchemaError';
  }
}

export const idPattern = /^[a-z][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;

export function expect(condition, path, message) {
  if (!condition) throw new SchemaError(path, message);
}

export function expectId(value, path) {
  expect(typeof value === 'string' && idPattern.test(value) && value.length <= 96, path, `expected a lowercase id, got ${JSON.stringify(value)}`);
}

export function expectOneOf(value, list, path) {
  expect(list.includes(value), path, `expected one of ${list.join(', ')}, got ${JSON.stringify(value)}`);
}

export function expectList(value, list, path, { min = 0 } = {}) {
  expect(Array.isArray(value) && value.length >= min, path, `expected a list${min ? ` with at least ${min} entries` : ''}`);
  value.forEach((item, i) => expectOneOf(item, list, `${path}[${i}]`));
  expect(new Set(value).size === value.length, path, 'duplicate entries');
}

export function expectNumber(value, path, { min = -Infinity, max = Infinity, integer = false } = {}) {
  expect(typeof value === 'number' && Number.isFinite(value), path, `expected a finite number, got ${JSON.stringify(value)}`);
  expect(value >= min && value <= max, path, `expected ${min}..${max}, got ${value}`);
  if (integer) expect(Number.isSafeInteger(value), path, `expected an integer, got ${value}`);
}

export function expectElement(value, path) {
  expect(isElement(value), path, `unknown element ${JSON.stringify(value)}; canonical registry: ${ELEMENT_IDS.join(', ')}`);
}

export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

export { ELEMENT_IDS, isElement };
