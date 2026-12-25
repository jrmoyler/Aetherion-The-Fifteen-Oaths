/**
 * Declarative, directed Mutation Graph.
 *
 * Nodes are phenotype states (delivery × topology × composition); edges are
 * mutation definitions. Definitions are validated once, deep-frozen and
 * indexed by trigger, ordered by priority (high first) then stable id.
 * The same `staticEligibility` drives the runtime and the compatibility
 * matrix, so the Lab can never display a compatibility the runtime does not have.
 */
import {
  CHANNELS, DELIVERIES, FAMILIES, MICRO, MILLI, MUTATION_SCHEMA, REFUSALS, deepFreeze, expect, expectElement,
  expectId, expectList, expectNumber, expectOneOf, ELEMENT_IDS
} from './schema.js';
import { FAMILY_DEFINITIONS, validateFamilyParams } from './families.js';
import { validateWhen } from './conditions.js';
import { SIGNATURE_MUTATIONS } from './signatures.js';

export const COUNTERPLAY_MECHANISMS = Object.freeze(['suppress', 'starve', 'interrupt', 'resist', 'disperse']);
export const MOTIFS = Object.freeze(['front', 'absorb', 'crystal-growth', 'bloom', 'echo', 'split', 'reverse', 'fuse', 'phase', 'retime',
  'resonate', 'transmute', 'redeliver', 'decay', 'lock', 'reshape', 'ascend', 'misdirect', 'renew']);

/** Channels a definition writes, derived from family core channels plus parameters. */
const CORE = {
  absorption: ['energetic'],
  transmutation: ['elemental', 'effect'],
  bifurcation: ['energetic', 'kinetic', 'effect'],
  fusion: ['elemental', 'energetic', 'delivery'],
  morphogenesis: ['spatial'],
  'delivery-metamorphosis': ['delivery'],
  'kinetic-adaptation': ['kinetic'],
  'targeting-adaptation': ['targeting'],
  'resonant-evolution': ['effect', 'energetic'],
  'phase-shift': ['control'],
  'recursive-manifestation': ['energetic', 'delivery'],
  reversal: [],
  'adaptive-persistence': ['temporal', 'energetic'],
  degradation: ['energetic', 'effect'],
  ascension: ['energetic', 'spatial']
};
const PARAM_CHANNELS = { radiusScale: 'spatial', lengthScale: 'spatial', shift: 'elemental', anchor: 'kinetic', speedScale: 'kinetic', curve: 'kinetic', lifeTicks: 'temporal', lifeLoss: 'temporal', to: null, displacement: 'effect' };

export function requiredChannels(def) {
  const set = new Set(CORE[def.family]);
  if (def.family === 'reversal') set.add({ direction: 'kinetic', effect: 'effect', ownership: 'control' }[def.params.mode]);
  for (const [key, channel] of Object.entries(PARAM_CHANNELS)) if (channel && def.params[key] !== undefined) set.add(channel);
  if (['ascension', 'morphogenesis'].includes(def.family) && def.params.to) set.add('delivery');
  if (def.family === 'morphogenesis' && def.params.speedScale !== undefined) set.add('kinetic');
  set.add('presentation');
  return CHANNELS.filter(c => set.has(c));
}

export function validateMutation(def) {
  const path = def?.id ?? 'mutation';
  expectId(def.id, `${path}.id`);
  expect(typeof def.name === 'string' && def.name.length > 1, `${path}.name`, 'expected a name');
  expectElement(def.element, `${path}.element`);
  expect(def.id.startsWith(def.element + '/'), `${path}.id`, 'id must be <element>/<slug>');
  expectOneOf(def.kind, ['intrinsic', 'reactive'], `${path}.kind`);
  expectOneOf(def.family, FAMILIES, `${path}.family`);
  expectOneOf(def.subject ?? 'self', ['self', 'other'], `${path}.subject`);
  expectList(def.elements, ELEMENT_IDS, `${path}.elements`, { min: 1 });
  expect(def.elements.includes(def.element), `${path}.elements`, 'must include its own element');
  if (def.kind === 'intrinsic') expect(def.elements.length === 1, `${path}.elements`, 'an intrinsic modifier rides only on its own element');
  expectList(def.deliveries, DELIVERIES, `${path}.deliveries`, { min: 1 });
  if (def.subjectDeliveries) expectList(def.subjectDeliveries, DELIVERIES, `${path}.subjectDeliveries`, { min: 1 });
  validateWhen(def.when, `${path}.when`);
  if (def.subject === 'other') expect(def.when.trigger === 'contact', `${path}.when`, 'a modifier acting on another ability needs a contact trigger');
  expectNumber(def.priority, `${path}.priority`, { min: -100, max: 100, integer: true });
  expectNumber(def.cost?.energy, `${path}.cost.energy`, { min: 0, max: 1 });
  expectNumber(def.cost?.stability, `${path}.cost.stability`, { min: 0, max: 1 });
  validateFamilyParams(def.family, def.params, path);
  const family = FAMILY_DEFINITIONS[def.family];
  for (const c of requiredChannels(def)) expect(family.channels.includes(c), `${path}.params`, `family ${def.family} may not write channel ${c}`);
  if (def.delayTicks !== undefined) expectNumber(def.delayTicks, `${path}.delayTicks`, { min: 1, max: 120, integer: true });
  if (def.aftermath) {
    expectOneOf(def.aftermath.channel, ['temperature', 'moisture', 'charge', 'integrity', 'contamination', 'saturation'], `${path}.aftermath.channel`);
    expectNumber(def.aftermath.delta, `${path}.aftermath.delta`, { min: -1, max: 1 });
  }
  expectOneOf(def.counterplay?.mechanism, COUNTERPLAY_MECHANISMS, `${path}.counterplay.mechanism`);
  expect(typeof def.counterplay.text === 'string' && def.counterplay.text.length > 10, `${path}.counterplay.text`, 'describe the counterplay');
  expect(typeof def.consequence === 'string' && def.consequence.length > 10, `${path}.consequence`, 'describe the mechanical consequence');
  expectOneOf(def.visual?.motif, MOTIFS, `${path}.visual.motif`);
  return def;
}

function normalize(raw) {
  const family = FAMILY_DEFINITIONS[raw.family];
  return {
    schema: MUTATION_SCHEMA, version: 1, subject: 'self', inherit: true, ...raw,
    cooldownTicks: raw.cooldownTicks ?? family?.defaults.cooldownTicks ?? 30,
    maxApplications: raw.maxApplications ?? family?.defaults.maxApplications ?? 1,
    channels: family ? requiredChannels({ ...raw, params: raw.params ?? {} }) : []
  };
}

export function createMutationGraph(definitions = SIGNATURE_MUTATIONS) {
  const registry = new Map();
  const byTrigger = new Map();
  for (const raw of definitions) {
    const def = deepFreeze(structuredClone(validateMutation(normalize(raw))));
    expect(!registry.has(def.id), def.id, 'duplicate mutation id');
    registry.set(def.id, def);
    if (!byTrigger.has(def.when.trigger)) byTrigger.set(def.when.trigger, []);
    byTrigger.get(def.when.trigger).push(def);
  }
  for (const list of byTrigger.values()) list.sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : 1));
  return Object.freeze({
    version: MUTATION_SCHEMA,
    definitions: Object.freeze([...registry.values()].sort((a, b) => (a.id < b.id ? -1 : 1))),
    lookup: id => registry.get(id) ?? null,
    forTrigger: trigger => byTrigger.get(trigger) ?? [],
    staticEligibility: (def, genome) => staticEligibility(def, genome)
  });
}

/**
 * Can this castable carry this modifier at all?
 * → { status: 'supported' | 'conditional' | 'unsupported' | 'not-validated', reasons: [string] }
 */
export function staticEligibility(def, genome) {
  const reasons = [];
  if (genome.runtime === 'pack-only') return { status: 'unsupported', reasons: ['pack-only feature is not hosted in the sandbox runtime'] };
  if (!def.elements.includes(genome.element)) return { status: 'unsupported', reasons: [`${REFUSALS.ELEMENT_MISMATCH}: rides on ${def.elements.join('/')}`] };
  const reachable = genome.deliveries;
  if (!def.deliveries.includes(genome.delivery)) {
    const via = def.deliveries.filter(d => reachable.includes(d));
    if (!via.length) return { status: 'unsupported', reasons: [`${REFUSALS.UNSUPPORTED_DELIVERY}: needs ${def.deliveries.join('/')}, cast is ${genome.delivery}`] };
    reasons.push(`after a delivery mutation to ${via.join('/')}`);
  }
  for (const c of def.subject === 'other' ? ['presentation'] : def.channels) {
    if (!genome.channels[c]) return { status: 'unsupported', reasons: [`${REFUSALS.UNSUPPORTED_CHANNEL}: ${c} — ${genome.locked[c]}`] };
  }
  const w = def.when;
  const external = w.world || w.cellElement || w.reaction || w.other || w.trigger === 'reaction' || w.trigger === 'contact' || w.trigger === 'environment';
  if (external) reasons.push(describeTrigger(w));
  if (genome.runtime === 'cinematic') return { status: 'not-validated', reasons: ['cinematic shot presentation is not validated under mutation', ...reasons] };
  return { status: reasons.length ? 'conditional' : 'supported', reasons };
}

export function describeTrigger(w) {
  if (w.trigger === 'environment') {
    const parts = Object.entries(w.world ?? {}).map(([k, v]) => `${k} ${v.min !== undefined ? '≥ ' + v.min : '≤ ' + v.max}`);
    if (w.cellElement) parts.push(`ground carrying ${w.cellElement.join('/')}`);
    return 'needs ' + parts.join(', ');
  }
  if (w.trigger === 'reaction') return w.reaction?.product ? `needs a nearby ${w.reaction.product.join('/')} reaction product` : 'needs a nearby reaction';
  if (w.trigger === 'contact') return `needs contact with ${w.other.allegiance === 'any' ? 'an' : w.other.allegiance === 'ally' ? 'an allied' : 'a hostile'} ${w.other.elements?.join('/') ?? ''} ability`.replace('  ', ' ');
  return '';
}

// The live graph. Shipped modifiers are fixed; spellbook creations (see
// quality.js) join at runtime through registerMutation. MUTATION_GRAPH is one
// stable object that reads the current graph, so engines and presentation
// built earlier see new mutations too.
const CREATION = /^[a-z]+\/my-[a-z0-9-]+$/;
const created = new Map();
let active = createMutationGraph();
export const MUTATION_GRAPH = Object.freeze({
  version: MUTATION_SCHEMA,
  get definitions() { return active.definitions; },
  lookup: id => active.lookup(id),
  forTrigger: trigger => active.forTrigger(trigger),
  staticEligibility: (def, genome) => staticEligibility(def, genome)
});
export function isCreationId(id) { return CREATION.test(id ?? ''); }
/** Add (or replace) one saved mutation in the live graph. Shipped ids are refused. */
export function registerMutation(def) {
  if (!isCreationId(def?.id)) throw new TypeError('Not a spellbook mutation');
  const next = new Map(created).set(def.id, def);
  active = createMutationGraph([...SIGNATURE_MUTATIONS, ...next.values()]);
  created.set(def.id, def);
  return active.lookup(def.id);
}
export { MICRO, MILLI };
