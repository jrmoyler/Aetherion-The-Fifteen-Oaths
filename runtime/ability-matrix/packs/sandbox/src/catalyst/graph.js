// Pure graph evaluator. The host owns time, effects, attribution and persistence.
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';
import { SIGNATURE_REACTIONS } from './signatures.js';
import { applyFamily, REACTION_FAMILIES } from './families.js';

export { ELEMENT_IDS };
export const REACTION_VERSION = 1;
export const PARAMETERS = Object.freeze([
  'intensity', 'concentration', 'temperature', 'moisture', 'conductivity', 'pressure', 'density',
  'viscosity', 'saturation', 'volatility', 'stability', 'contamination', 'resonance', 'exposureDuration', 'decayRate'
]);
export const TARGET_KINDS = Object.freeze([
  'environment', 'character', 'equipment', 'projectile', 'hazard', 'domain', 'product', 'element', 'shield', 'summon'
]);

const FAMILIES = new Set(REACTION_FAMILIES);
const COMBAT_KINDS = new Set(['damage', 'shield', 'status', 'interruption', 'displacement']);
const REDUCED_MOTION_POLICIES = new Set(['static']);
const unit = x => Number.isFinite(x) && x >= 0 && x <= 1;
const uint = x => Number.isSafeInteger(x) && x >= 0;
const word = x => typeof x === 'string' && x.length > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const stableKey = elements => [...elements].sort(compare).join('|');

function freezeTree(object) {
  if (object && typeof object === 'object') {
    for (const value of Object.values(object)) freezeTree(value);
    Object.freeze(object);
  }
  return object;
}

// Kiln ribs preserve their material lineage. Unworked earth cannot ring like fired ceramic.
// In a simultaneous three-way field, water/force/sound instead form a pressure curtain.
const SHARED_EDGES = [
  {
    id: 'catalyst:product:ceramic-reed', version: 1, name: 'Ceramic Reed', element: 'sound',
    role: 'constructive', family: 'resonance', inputs: ['earth', 'sound'], ordered: true,
    targetKinds: ['environment', 'equipment', 'product', 'hazard', 'domain', 'element'],
    requiredProducts: ['kiln-rib'], threshold: 0.35, conditions: {}, catalysts: [], inhibitors: ['void'],
    priority: 90, products: [{ id: 'ceramic-reed', element: 'sound' }], transfer: 0.7, consumption: 0.45,
    propagation: { depth: 0, delayTicks: 1 }, durationTicks: 36, decay: 0.12, secondary: false,
    combat: { kind: 'displacement', status: 'staggered', magnitude: 0.16 }, environment: { parameter: 'resonance', delta: 0.16 },
    presentation: { form: 'reed', accent: '#dfc288', audio: 'ceramic-chord' },
    policy: { reducedMotion: 'static', maxInstances: 4 }
  }, {
    id: 'catalyst:convergence:pressure-curtain', version: 1, name: 'Pressure Curtain', element: 'force',
    role: 'suppressive', family: 'inhibition', inputs: ['force', 'sound', 'water'], ordered: false,
    modes: ['simultaneous'], threshold: 0.45, priority: 100, conditions: { moisture: 0.35 }, catalysts: [], inhibitors: ['void'],
    products: [{ id: 'pressure-curtain', element: 'water' }], transfer: 0.5, consumption: 0.6,
    propagation: { depth: 0, delayTicks: 1 }, durationTicks: 40, decay: 0.08, secondary: false,
    combat: { kind: 'status', status: 'slowed', magnitude: 0.22 }, environment: { parameter: 'pressure', delta: 0.22 },
    presentation: { form: 'curtain', accent: '#a2d0cd', audio: 'damped-wave' },
    policy: { reducedMotion: 'static', maxInstances: 4 }
  }
];

export function validateDefinition(def, elements = ELEMENT_IDS) {
  const require = (ok, field) => {
    if (!ok) throw new TypeError(`Invalid reaction ${def?.id ?? '(unnamed)'}: ${field}`);
  };
  require(def?.version === REACTION_VERSION && word(def.id) && word(def.name), 'identity/version');
  require(elements.includes(def.element) && FAMILIES.has(def.family), 'element/family');
  require(['constructive', 'suppressive', 'cascading'].includes(def.role), 'role');
  require(Array.isArray(def.inputs) && [2, 3].includes(def.inputs.length)
    && def.inputs.every(e => elements.includes(e)), 'inputs');
  require(typeof def.ordered === 'boolean' && Number.isSafeInteger(def.priority), 'order/priority');
  for (const key of ['threshold', 'consumption', 'transfer', 'decay']) require(unit(def[key]), key);
  for (const key of ['catalysts', 'inhibitors']) {
    require(Array.isArray(def[key]) && def[key].every(e => elements.includes(e)), key);
  }
  for (const [key, allowed] of [['targetKinds', TARGET_KINDS], ['modes', ['sequential', 'simultaneous']]]) {
    if (def[key] !== undefined) require(Array.isArray(def[key]) && def[key].every(v => allowed.includes(v)), key);
  }
  if (def.requiredProducts) require(Array.isArray(def.requiredProducts) && def.requiredProducts.every(word), 'requiredProducts');
  if (def.minQuantities) require(Array.isArray(def.minQuantities) && def.minQuantities.length === def.inputs.length
    && def.minQuantities.every(unit), 'minQuantities');
  require(def.conditions && typeof def.conditions === 'object' && !Array.isArray(def.conditions)
    && Object.entries(def.conditions).every(([k,v]) => PARAMETERS.includes(k) && unit(v)), 'conditions');
  require(Array.isArray(def.products) && def.products.length > 0 && def.products.length <= 4
    && def.products.every(p => word(p.id) && elements.includes(p.element)), 'products');
  require(uint(def.durationTicks) && def.durationTicks > 0 && uint(def.propagation?.depth)
    && uint(def.propagation?.delayTicks) && typeof def.secondary === 'boolean', 'lifecycle');
  require(COMBAT_KINDS.has(def.combat?.kind) && word(def.combat?.status) && unit(def.combat?.magnitude)
    && PARAMETERS.includes(def.environment?.parameter)
    && Number.isFinite(def.environment.delta) && Math.abs(def.environment.delta) <= 1, 'consequences');
  require(word(def.presentation?.form) && /^#[0-9a-f]{6}$/i.test(def.presentation?.accent)
    && word(def.presentation?.audio) && REDUCED_MOTION_POLICIES.has(def.policy?.reducedMotion)
    && uint(def.policy?.maxInstances) && def.policy.maxInstances > 0, 'presentation/policy');
  return def;
}

function outcome(classification, name, reason, fields = {}) {
  return { version: REACTION_VERSION, classification, reactionId: null, name, definition: null,
    legacy: null, products: [], consequence: null, reason, ...fields };
}

function classification(def) {
  const byFamily = { decomposition: 'destructive', catalysis: 'catalytic', 'phase-transition': 'transformative',
    neutralization: 'suppressive', displacement: 'transformative', synthesis: 'transformative' };
  return def.role === 'suppressive' ? 'suppressive' : byFamily[def.family] ?? 'constructive';
}

// Use the weakest substrate. Excess feedstock does not multiply the product energy.
function activate(def, inputs, ctx, legacy) {
  const intensity = Math.min(...inputs.map(i => i.intensity));
  const quantity = Math.min(...inputs.map(i => i.quantity));
  const consequence = applyFamily(def, { intensity, quantity, exposure: ctx.exposure ?? ctx.parameters.saturation ?? 0,
    resonance: ctx.parameters.resonance ?? 0 });
  // The scheduler settles only the operands of the winning edge. A third,
  // simultaneous spectator may also be an inventory-backed reagent.
  const keyed = inputs.filter(i => i.productKey != null);
  if (keyed.length) consequence.materialUse = keyed.map(i => ({ key: i.productKey, quantity: consequence.consumed }));
  if (consequence.activated === false) return outcome('conditional', def.name, 'family threshold pending', {
    reactionId: def.id, definition: def, legacy, consequence
  });
  const material = def.family === 'catalysis' ? quantity : consequence.consumed;
  const products = def.products.map(p => ({ ...p, intensity: consequence.productIntensity / def.products.length,
    quantity: material / def.products.length }));
  return outcome(classification(def), def.name, 'activation thresholds satisfied', {
    reactionId: def.id, definition: def, legacy, products, consequence
  });
}

function legacyOutcome(legacy) {
  if (!legacy) return outcome('neutral', 'Independent inputs', 'no matching reaction');
  const classification = legacy.tier === TIER.INCOMPATIBLE ? 'rejection'
    : legacy.tier === TIER.GENERIC ? 'neutral' : 'transformative';
  return outcome(classification, legacy.name, legacy.reason ?? legacy.rule, {
    reactionId: legacy.effect ? `ucsm:${legacy.key}` : null, legacy
  });
}

// Match quantities against the correct reagent even when the input packet is a permutation.
function matchOrder(def, inputs, mode) {
  if (def.ordered && mode === 'sequential') {
    return inputs.every((i, n) => i.element === def.inputs[n]) ? inputs : null;
  }
  const remaining = [...inputs].sort((a,b) => b.quantity - a.quantity);
  const ordered = Array(inputs.length);
  const slots = def.inputs.map((element, n) => ({ element, n, min: def.minQuantities?.[n] ?? 0 }))
    .sort((a,b) => b.min - a.min);
  for (const {element, n} of slots) {
    const index = remaining.findIndex(i => i.element === element);
    if (index < 0) return null;
    ordered[n] = remaining.splice(index, 1)[0];
  }
  return ordered;
}

function blockedBy(def, inputs, ctx) {
  const scale = ctx.domainThreshold ?? 1;
  if (!Number.isFinite(scale) || scale < .5 || scale > 2) return 'invalid domain threshold';
  if (inputs.some((i,n) => i.intensity < def.threshold * scale || i.quantity <= 0 || i.quantity < (def.minQuantities?.[n] ?? 0))) return 'insufficient input';
  if (def.targetKinds && !def.targetKinds.includes(ctx.targetKind)) return 'target kind';
  if (def.inhibitors.some(i => ctx.inhibitors.includes(i))) return 'inhibitor present';
  if (!def.catalysts.every(c => ctx.catalysts.includes(c))) return 'missing catalyst';
  const required = def.requiredProducts ?? [];
  if (!required.every(id => inputs.some(i => i.productId === id) || ctx.products.includes(id))) return 'missing reaction product';
  if (Object.entries(def.conditions).some(([k,v]) => (ctx.parameters[k] ?? 0) < v)) return 'environmental threshold';
  return '';
}

export function createReactionGraph(definitions = [...SIGNATURE_REACTIONS, ...SHARED_EDGES], elements = ELEMENT_IDS) {
  if (!Array.isArray(elements) || !elements.length || elements.some(e => !/^[a-z][a-z0-9-]*$/.test(e))
    || new Set(elements).size !== elements.length) throw new TypeError('Invalid canonical element registry');
  const known = new Set(elements);
  const registry = new Map();
  const legacyCache = new Map();
  const index = new Map();
  for (const raw of definitions) {
    const def = freezeTree(structuredClone(validateDefinition(raw, elements)));
    if (registry.has(def.id)) throw new TypeError(`Duplicate reaction: ${def.id}`);
    registry.set(def.id, def);
    const key = stableKey(def.inputs);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(def);
  }
  for (const bucket of index.values()) bucket.sort((a,b) => b.priority - a.priority || compare(a.id,b.id));

  function contact(inputs, ctx) {
    const [a,b] = inputs;
    let legacy = null;
    if (inputs.length === 2 && ELEMENT_IDS.includes(a.element) && ELEMENT_IDS.includes(b.element)) {
      // Never expose UCSM's mutable nested effect records to graph consumers.
      const key = a.element + '|' + b.element;
      if (!legacyCache.has(key)) legacyCache.set(key, freezeTree(structuredClone(resolvePair(a.element, b.element))));
      legacy = legacyCache.get(key);
    }
    if (legacy?.tier === TIER.INCOMPATIBLE) return legacyOutcome(legacy);
    let pending;
    for (const def of index.get(stableKey(inputs.map(i => i.element))) ?? []) {
      if (def.modes && !def.modes.includes(ctx.mode)) continue;
      const ordered = matchOrder(def, inputs, ctx.mode);
      if (!ordered) continue;
      const reason = blockedBy(def, ordered, ctx);
      if (!reason) return activate(def, ordered, ctx, legacy);
      pending ??= outcome('conditional', def.name, reason, { reactionId: def.id, candidateId: def.id, legacy });
    }
    return pending ?? legacyOutcome(legacy);
  }

  function evaluateReaction(rawInputs, context = {}) {
    const ctx = { mode: 'sequential', targetKind: 'environment', parameters: {}, products: [], catalysts: [], inhibitors: [], ...context };
    if (!Array.isArray(rawInputs) || ![1,2,3].includes(rawInputs.length)
      || !['sequential','simultaneous'].includes(ctx.mode)) return outcome('rejection', 'Invalid input', 'expected one to three reagents and a valid mode');
    if (!TARGET_KINDS.includes(ctx.targetKind) || (ctx.exposure !== undefined && !unit(ctx.exposure)) || (ctx.intensity !== undefined && !unit(ctx.intensity))
      || !ctx.parameters || typeof ctx.parameters !== 'object' || Array.isArray(ctx.parameters)
      || Object.entries(ctx.parameters).some(([k,v]) => !PARAMETERS.includes(k) || !unit(v))
      || ![ctx.products, ctx.catalysts, ctx.inhibitors].every(a => Array.isArray(a) && a.every(word))) {
      return outcome('rejection', 'Invalid context', 'expected normalized parameters and identifier lists');
    }
    const inputs = rawInputs.map(raw => {
      const i = typeof raw === 'string' ? { element: raw } : (raw ?? {});
      const intensity = i.intensity ?? ctx.intensity ?? 1;
      return { element: i.element, intensity: unit(intensity) ? Math.min(intensity, ctx.intensity ?? 1) : intensity, quantity: i.quantity ?? 1, productId: i.productId ?? null, productKey: i.productKey ?? null };
    });
    if (inputs.some(i => !known.has(i.element) || !unit(i.intensity) || !unit(i.quantity)
      || (i.productId !== null && !word(i.productId)))) return outcome('rejection', 'Invalid reagent', 'unknown element or invalid quantity, intensity or product');
    if (inputs.some(i => i.intensity === 0 || i.quantity === 0)) return outcome('neutral', 'No exposure', 'zero energy or material');
    if (inputs.length === 1) return outcome('neutral', 'Isolated element', 'single substrate');
    if (ctx.mode === 'simultaneous') inputs.sort((a,b) => compare(a.element,b.element) || compare(a.productId ?? '',b.productId ?? '') || a.intensity-b.intensity || a.quantity-b.quantity);
    if (ctx.domainInhibited === true) return outcome('rejection', 'Suppressed', 'territory inhibits reaction');
    if (inputs.length === 2) return contact(inputs,ctx);
    const direct = contact(inputs,ctx);
    if (direct.consequence || (direct.classification === 'conditional' && ctx.mode === 'simultaneous')) return direct;
    if (ctx.mode === 'simultaneous') {
      // A single winning edge claims the shared material in this atomic packet.
      const pairs = [[0,1,2],[0,2,1],[1,2,0]].map(([i,j,k]) => {
        // Unconsumed matter in the same packet can enable or inhibit an edge.
        const spectator = inputs[k];
        const local = { ...ctx, catalysts: [...ctx.catalysts, spectator.element],
          inhibitors: [...ctx.inhibitors, spectator.element],
          products: spectator.productId ? [...ctx.products, spectator.productId] : ctx.products };
        return contact([inputs[i], inputs[j]], local);
      });
      const rank = o => o.consequence ? 4 : o.legacy?.effect ? 3 : o.classification === 'conditional' ? 2 : o.classification === 'neutral' ? 1 : 0;
      pairs.sort((a,b) => rank(b)-rank(a) || (b.definition?.priority ?? 0)-(a.definition?.priority ?? 0) || compare(a.reactionId ?? a.name,b.reactionId ?? b.name));
      return { ...pairs[0], trace: [pairs[0]], reason: 'simultaneous pair arbitration: ' + pairs[0].reason };
    }
    // Product becomes the substrate for the next arrival. Without fusion the last arrival remains.
    const first = contact(inputs.slice(0,2),ctx);
    const second = contact([carry(first, inputs[1]), inputs[2]],ctx);
    return { ...second, trace: [first,second] };
  }

  return Object.freeze({ version: REACTION_VERSION, definitions: Object.freeze([...registry.values()]), evaluateReaction,
    lookup: id => registry.get(id) ?? null });
}

function carry(result, fallback) {
  if (result.products.length) {
    const p = result.products[0];
    return { element: p.element, intensity: p.intensity, quantity: p.quantity, productId: p.id };
  }
  return { ...fallback, element: result.legacy?.emits ?? fallback.element };
}

// The live graph. Shipped definitions are fixed; spellbook creations (see
// quality.js) join it at runtime through registerReaction. `evaluateReaction`
// stays one stable function so engines built earlier see new reactions too.
const SHIPPED = [...SIGNATURE_REACTIONS, ...SHARED_EDGES];
const CREATION = /^catalyst:my-[a-z0-9-]+$/;
const extra = new Map();
export let REACTION_GRAPH = createReactionGraph();
export function evaluateReaction(inputs, context) { return REACTION_GRAPH.evaluateReaction(inputs, context); }
export function isCreationId(id) { return CREATION.test(id); }
/** Add (or replace) one saved creation in the live graph. Shipped ids are refused. */
export function registerReaction(def) {
  if (!CREATION.test(def?.id ?? '')) throw new TypeError('Not a spellbook reaction');
  const next = new Map(extra).set(def.id, def);
  REACTION_GRAPH = createReactionGraph([...SHIPPED, ...next.values()]);
  extra.set(def.id, def);
  return REACTION_GRAPH.lookup(def.id);
}
/** The definition that made a product, shipped or created. */
export function productDefinition(productId) {
  return REACTION_GRAPH.definitions.find(d => d.products.some(p => p.id === productId)) ?? null;
}

// This sparse inventory also tells a host which channels can affect a signature.
export const ELEMENT_PARAMETERS = freezeTree(Object.fromEntries(ELEMENT_IDS.map(element => {
  const used = new Set(['intensity']);
  for (const def of REACTION_GRAPH.definitions) {
    if (def.element !== element) continue;
    used.add(def.environment.parameter);
    for (const key of Object.keys(def.conditions)) used.add(key);
    if (def.family === 'saturation') used.add('saturation');
    if (def.family === 'resonance') used.add('resonance');
  }
  return [element, [...used].sort(compare)];
})));

// Explicit parentheses matter. Both operands of a group are themselves evaluated before contact.
export function evaluateGrouping(tree, context = {}) {
  let count = 0;
  const trace = [];
  function fold(node, depth) {
    if (depth > 2) throw new RangeError('group depth exceeds two');
    if (!Array.isArray(node)) {
      if (++count > 3) throw new RangeError('group exceeds three leaves');
      const single = evaluateReaction([node], context);
      if (single.classification === 'rejection') throw new TypeError(single.reason);
      return typeof node === 'string' ? {element: node, intensity: 1, quantity: 1} : {intensity:1, quantity:1, ...node};
    }
    if (node.length !== 2) throw new TypeError('expected binary reaction group');
    const left = fold(node[0],depth+1);
    const right = fold(node[1],depth+1);
    const result = evaluateReaction([left,right], { ...context, mode: 'sequential' });
    trace.push(result);
    return carry(result,right);
  }
  try { fold(tree,0); } catch (e) { return outcome('rejection', 'Invalid group', e.message); }
  return trace.length ? { ...trace.at(-1), trace } : outcome('neutral', 'Isolated element', 'single substrate');
}
