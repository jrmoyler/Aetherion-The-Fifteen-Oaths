// Reaction Lab creations: brand-new reactions, scored out of 10 and saved to
// the spellbook. Same contract as foundry/quality.js for spells:
//
//   newReaction(opts)  -> a fresh definition that meets the bar
//   score(def)         -> { score, pass, criteria, notes }
//   refine(def)        -> { definition, ...score, changes }   (always >= 8.5)
//   publish(def, opts) -> saves it to the spellbook (refused below 8.5)
//   load(uid)          -> registers a saved reaction in the live graph
//
// Impact is measured, not guessed: each score builds a private reaction graph
// with the candidate in it and runs a seeded ReactionEngine contact.
import { createReactionGraph, validateDefinition, registerReaction, REACTION_GRAPH, isCreationId, PARAMETERS } from './graph.js';
import { SIGNATURE_REACTIONS, familyProfiles, counter } from './signatures.js';
import { REACTION_FAMILIES } from './families.js';
import { ReactionEngine } from './engine.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';
import { ELEMENT_IDS, STATUS_OF } from '../combat/ucsm/ontology.js';
import { ELEMENT_GROUPS } from '../config/elements.js';
import { QUALITY_BAR, ADJECTIVE, PLACEHOLDER } from '../foundry/quality.js';
import { saveCreation, creationUid, projectUid, list } from '../foundry/creations.js';

export { QUALITY_BAR };
export const CRITERIA = Object.freeze([
  { key: 'identity', label: 'Identity', weight: 1 },
  { key: 'activation', label: 'Activation', weight: 1.5 },
  { key: 'impact', label: 'Impact', weight: 1.5 },
  { key: 'balance', label: 'Balance', weight: 1 },
  { key: 'counterplay', label: 'Counterplay', weight: 1 },
  { key: 'linger', label: 'Lifetime', weight: 1 },
  { key: 'world', label: 'World effect', weight: 1 },
  { key: 'presentation', label: 'Presentation', weight: 1 },
  { key: 'distinct', label: 'Originality', weight: 0.5 },
  { key: 'chain', label: 'Chain safety', weight: 0.5 },
]);

const DRAFT_ID = 'catalyst:my-draft';
const PRIORITY = 60; // above the shipped signatures (20-40), below the shared edges (90+)
const SHIPPED = REACTION_GRAPH.definitions.filter(d => !isCreationId(d.id));
const SHIPPED_NAMES = new Set(SHIPPED.map(d => d.name.toLowerCase()));
const SHIPPED_PRODUCTS = new Set(SHIPPED.flatMap(d => d.products.map(p => p.id)));
const ACCENT = Object.fromEntries(ELEMENT_GROUPS.map(g => [g.id, g.accent]));
const byFamily = family => SIGNATURE_REACTIONS.filter(d => d.family === family);
const BAND = Object.fromEntries(REACTION_FAMILIES.map(f => {
  const m = byFamily(f).map(d => d.combat.magnitude);
  return [f, m.length ? [Math.min(...m), Math.max(...m)] : [0.2, 0.3]];
}));
const FORMS = new Set(SIGNATURE_REACTIONS.map(d => d.presentation.form));
const NOUN = {
  synthesis: ['Weld', 'Braid', 'Forge'], decomposition: ['Shatter', 'Rend', 'Schism'], catalysis: ['Kindling', 'Primer', 'Spark'],
  inhibition: ['Seal', 'Damper', 'Lock'], amplification: ['Surge', 'Crescendo', 'Swell'], neutralization: ['Quench', 'Nullity', 'Hush'],
  'phase-transition': ['Turn', 'Shift', 'Thaw'], propagation: ['Creep', 'Spread', 'Bloom'], saturation: ['Soak', 'Brim', 'Deluge'],
  resonance: ['Chord', 'Toll', 'Hum'], displacement: ['Shove', 'Drift', 'Slip'], cascade: ['Cascade', 'Avalanche', 'Rush'],
};
const VERB = {
  synthesis: 'fuses into', decomposition: 'breaks apart into', catalysis: 'kindles', inhibition: 'locks down into',
  amplification: 'swells into', neutralization: 'cancels into', 'phase-transition': 'changes state into',
  propagation: 'spreads as', saturation: 'builds charge until it bursts as', resonance: 'rings out as',
  displacement: 'shoves the target aside as', cascade: 'chains onward as',
};
const ROLE = { inhibition: 'suppressive', neutralization: 'suppressive', cascade: 'cascading', propagation: 'cascading' };
const SECONDARY = new Set(['cascade', 'propagation']);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'reaction';
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const mostCommon = values => [...values.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map())]
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];

/** Partners whose legacy contact does not refuse the pair outright. */
export function partnersFor(element) {
  return ELEMENT_IDS.filter(p => p !== element && resolvePair(element, p)?.tier !== TIER.INCOMPATIBLE);
}
function kindFor(family) { return mostCommon(byFamily(family).map(d => d.combat.kind)) ?? 'status'; }
function parameterFor(element, family) {
  return mostCommon(SIGNATURE_REACTIONS.filter(d => d.element === element).map(d => d.environment.parameter))
    ?? mostCommon(byFamily(family).map(d => d.environment.parameter)) ?? 'stability';
}
function inhibitorFor(element, inputs) {
  const first = counter[element];
  return !inputs.includes(first) ? first : ELEMENT_IDS.find(e => !inputs.includes(e));
}
function nameFor(element, family, seed) {
  return `${pick(ADJECTIVE[element] ?? ['Strange'], seed)} ${pick(NOUN[family] ?? ['Reaction'], seed >> 2)}`;
}
function describe(d) {
  const partner = d.inputs.find(e => e !== d.element) ?? d.inputs[1];
  return `${cap(d.element)} meeting ${partner} ${VERB[d.family] ?? 'reacts into'} ${d.name}, leaving the target ${d.combat.status}.`;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A brand-new reaction. Every choice is optional; the result always meets the
 * bar (refine() falls back to this when an edit cannot be repaired).
 */
export function newReaction({ element = 'fire', partner = null, family = 'synthesis', seed = 1, name = null, description = null } = {}) {
  if (!ELEMENT_IDS.includes(element)) element = 'fire';
  if (!REACTION_FAMILIES.includes(family)) family = 'synthesis';
  const partners = partnersFor(element);
  if (!partners.includes(partner)) partner = pick(partners, seed * 7 + element.length);
  const profile = familyProfiles[family];
  const [lo, hi] = BAND[family];
  const duration = Math.round(profile.durationTicks * (0.9 + ((seed * 13) % 5) * 0.05));
  const title = name && validName(name) ? name.trim() : nameFor(element, family, seed);
  const product = slug(title);
  const inputs = [element, partner];
  const forms = byFamily(family).map(d => d.presentation.form);
  const def = {
    id: DRAFT_ID, version: 1, name: title, element, family, role: ROLE[family] ?? 'constructive',
    inputs, ordered: true, conditions: {}, priority: PRIORITY, catalysts: [], inhibitors: [inhibitorFor(element, inputs)],
    threshold: profile.threshold, transfer: profile.transfer, consumption: profile.consumption,
    durationTicks: duration, decay: round(1 / duration, 6),
    product, products: family === 'decomposition'
      ? [{ id: product, element }, { id: product + '-residue', element: partner }]
      : [{ id: product, element }],
    secondary: SECONDARY.has(family),
    propagation: { depth: family === 'cascade' ? 2 : family === 'propagation' ? 3 : 0, delayTicks: family === 'cascade' ? 3 : 1 },
    combat: { kind: kindFor(family), magnitude: round(lo + (hi - lo) * (((seed * 5) % 7) / 6)), status: STATUS_OF[element] ?? 'staggered' },
    environment: { parameter: parameterFor(element, family), delta: round(ROLE[family] === 'suppressive' ? -0.2 : 0.2) },
    presentation: { form: forms.length ? pick(forms, seed) : [...FORMS][0], accent: ACCENT[element] ?? '#00d9b5', audio: `reaction/${element}/${family}` },
    policy: { reducedMotion: 'static', maxInstances: 4 },
  };
  def.description = description && String(description).trim().length >= 12 ? String(description).trim() : describe(def);
  return def;
}

function validName(name) {
  const n = String(name ?? '').trim();
  return n.length >= 3 && n.length <= 40 && !PLACEHOLDER.test(n) && !SHIPPED_NAMES.has(n.toLowerCase());
}

function trial(def) {
  const own = { ...def, id: isCreationId(def.id) ? def.id : DRAFT_ID };
  const graph = createReactionGraph([...SHIPPED, own]);
  const context = { mode: own.ordered ? 'sequential' : 'simultaneous', targetKind: 'character', parameters: { ...own.conditions } };
  const inputs = own.inputs.map(element => ({ element, intensity: 1, quantity: 1 }));
  return { own, graph, context, inputs };
}

/** Score a reaction definition out of 10. Never throws. */
export function score(def) {
  const criteria = [];
  const notes = [];
  const add = (key, fraction, note) => {
    const c = CRITERIA.find(x => x.key === key);
    const points = round(c.weight * clamp(fraction, 0, 1), 2);
    criteria.push({ key, label: c.label, weight: c.weight, points, notes: note && fraction < 1 ? [note] : [] });
    if (note && fraction < 1) notes.push(note);
  };
  try {
    validateDefinition({ ...def, id: def?.id || DRAFT_ID });
  } catch (error) {
    return { score: 0, pass: false, criteria: CRITERIA.map(c => ({ key: c.key, label: c.label, weight: c.weight, points: 0, notes: [] })),
      notes: [error.message], definition: def };
  }
  const { own, graph, context, inputs } = trial(def);

  // Identity: a real name, a sentence about it, its element's accent.
  const named = validName(own.name);
  const described = typeof own.description === 'string' && own.description.trim().length >= 12;
  add('identity', (named ? 0.6 : 0) + (described ? 0.4 : 0), !named ? 'Give it an original name' : 'Describe what it does');

  // Activation: the pair resolves to this reaction under its own conditions.
  const result = graph.evaluateReaction(inputs, context);
  const activates = result.reactionId === own.id && !!result.consequence && result.classification !== 'conditional';
  const pending = result.reactionId === own.id && result.classification === 'conditional';
  add('activation', activates ? 1 : pending ? 0.4 : 0,
    activates ? null : pending ? `Pending: ${result.reason}` : `The pair resolves to ${result.name} instead`);

  // Impact: a seeded engine contact produces this reaction with real intensity.
  let produced = 0;
  try {
    const engine = new ReactionEngine({ evaluate: graph.evaluateReaction, seed: 7 });
    engine.submit({ elements: inputs, regionId: 'probe', context });
    for (let i = 0; i < 4; i++) for (const r of engine.step()) {
      if (r.resolution?.reactionId === own.id) produced = Math.max(produced, r.resolution.consequence?.productIntensity ?? 0);
    }
  } catch { produced = 0; }
  const [lo, hi] = BAND[own.family];
  const magnitudeOk = own.combat.magnitude >= 0.15 && own.combat.magnitude <= 0.4;
  add('impact', (produced >= 0.3 ? 0.5 : produced / 0.6) + (magnitudeOk ? 0.5 : 0),
    produced < 0.3 ? 'It barely produces anything in a test contact' : 'Combat magnitude should sit between 0.15 and 0.40');

  // Balance: within the shipped family's envelope.
  const profile = familyProfiles[own.family];
  const checks = [
    own.combat.magnitude >= lo * 0.8 && own.combat.magnitude <= hi * 1.15,
    own.threshold >= 0.08 && own.threshold <= 0.45,
    Math.abs(own.transfer - profile.transfer) <= 0.15,
    Math.abs(own.consumption - profile.consumption) <= 0.2,
  ];
  add('balance', checks.filter(Boolean).length / checks.length, `Keep it near other ${own.family} reactions`);

  // Counterplay: a named inhibitor that really stops it.
  const inhibitor = own.inhibitors.find(e => !own.inputs.includes(e));
  const stopped = inhibitor && graph.evaluateReaction(inputs, { ...context, inhibitors: [inhibitor] }).reactionId !== own.id
    || (inhibitor && !graph.evaluateReaction(inputs, { ...context, inhibitors: [inhibitor] }).consequence);
  add('counterplay', inhibitor ? (stopped ? 1 : 0.5) : 0, 'Name an element that can stop it');

  // Lifetime: lasts about as long as its family, with matching decay.
  const durationOk = own.durationTicks >= profile.durationTicks * 0.6 && own.durationTicks <= profile.durationTicks * 1.6;
  const decayOk = Math.abs(own.decay - 1 / own.durationTicks) < 0.01;
  add('linger', (durationOk ? 0.6 : 0) + (decayOk ? 0.4 : 0), 'Lifetime should match its family');

  // World: leaves a readable mark on the environment.
  const delta = Math.abs(own.environment.delta);
  add('world', PARAMETERS.includes(own.environment.parameter) && delta >= 0.08 && delta <= 0.4 ? 1 : delta > 0 ? 0.4 : 0,
    'Its world effect should move a channel by 0.08 to 0.40');

  // Presentation: a form the stage can draw, the element's colour, sound.
  const pres = own.presentation;
  const look = [FORMS.has(pres.form), /^#[0-9a-f]{6}$/i.test(pres.accent) && !/^#(000000|ffffff)$/i.test(pres.accent),
    /^reaction\/[a-z-]+\/[a-z-]+$/.test(pres.audio), own.policy.maxInstances >= 2 && own.policy.maxInstances <= 6];
  add('presentation', look.filter(Boolean).length / look.length, 'Use a stage form, colour and sound');

  // Originality: not a copy of a shipped reaction and no borrowed product.
  const copy = SHIPPED.some(d => d.family === own.family && [...d.inputs].sort().join() === [...own.inputs].sort().join()
    && d.combat.kind === own.combat.kind && d.environment.parameter === own.environment.parameter);
  const borrowed = own.products.some(p => SHIPPED_PRODUCTS.has(p.id));
  add('distinct', (copy ? 0 : 0.5) + (borrowed ? 0 : 0.5), borrowed ? 'Its product shares a shipped product id' : 'Too close to a shipped reaction');

  // Chain safety: secondary reactions spread a bounded distance.
  const chainOk = own.secondary === SECONDARY.has(own.family)
    && (own.secondary ? own.propagation.depth >= 1 && own.propagation.depth <= 4 && own.propagation.delayTicks >= 1 : own.propagation.depth === 0)
    && own.priority >= 50 && own.priority < 90;
  add('chain', chainOk ? 1 : 0.3, 'Chain depth, delay or priority is out of range');

  const total = round(criteria.reduce((s, c) => s + c.points, 0), 1);
  return { score: total, pass: total >= QUALITY_BAR, criteria, notes, definition: def };
}

// One fixer per criterion: the smallest change that repairs it.
const FIXERS = {
  identity(d, seed) {
    if (!validName(d.name)) d.name = nameFor(d.element, d.family, seed);
    if (!(typeof d.description === 'string' && d.description.trim().length >= 12)) d.description = describe(d);
  },
  activation(d) {
    if (!partnersFor(d.element).includes(d.inputs[1]) || d.inputs.length !== 2) d.inputs = [d.element, partnersFor(d.element)[0]];
    d.conditions = {}; d.priority = PRIORITY; d.catalysts = [];
    delete d.modes; delete d.targetKinds; delete d.requiredProducts; delete d.minQuantities;
    d.threshold = familyProfiles[d.family].threshold;
  },
  impact(d) {
    const [lo, hi] = BAND[d.family];
    d.combat.magnitude = round(clamp((lo + hi) / 2, 0.15, 0.4));
    d.transfer = familyProfiles[d.family].transfer;
  },
  balance(d) {
    const p = familyProfiles[d.family];
    const [lo, hi] = BAND[d.family];
    d.combat.magnitude = round(clamp(d.combat.magnitude, Math.max(lo * 0.8, 0.15), Math.min(hi * 1.15, 0.4)));
    d.threshold = clamp(d.threshold, 0.08, 0.45);
    d.transfer = p.transfer; d.consumption = p.consumption;
  },
  counterplay(d) { d.inhibitors = [inhibitorFor(d.element, d.inputs)]; },
  linger(d) {
    const p = familyProfiles[d.family];
    d.durationTicks = Math.round(clamp(d.durationTicks, p.durationTicks * 0.6, p.durationTicks * 1.6));
    d.decay = round(1 / d.durationTicks, 6);
  },
  world(d) {
    if (!PARAMETERS.includes(d.environment.parameter)) d.environment.parameter = parameterFor(d.element, d.family);
    const sign = d.environment.delta < 0 ? -1 : 1;
    d.environment.delta = round(sign * clamp(Math.abs(d.environment.delta), 0.08, 0.4));
  },
  presentation(d) {
    const forms = byFamily(d.family).map(x => x.presentation.form);
    if (!FORMS.has(d.presentation.form)) d.presentation.form = forms[0] ?? [...FORMS][0];
    if (!/^#[0-9a-f]{6}$/i.test(d.presentation.accent) || /^#(000000|ffffff)$/i.test(d.presentation.accent)) d.presentation.accent = ACCENT[d.element];
    d.presentation.audio = `reaction/${d.element}/${d.family}`;
    d.policy = { reducedMotion: 'static', maxInstances: 4 };
  },
  distinct(d) {
    const product = slug(d.name);
    d.product = SHIPPED_PRODUCTS.has(product) ? product + '-' + d.element : product;
    d.products = d.products.map((p, i) => ({ ...p, id: i === 0 ? d.product : d.product + '-residue' }));
    const kinds = ['damage', 'status', 'displacement', 'shield', 'interruption'];
    for (const kind of [d.combat.kind, ...kinds]) {
      d.combat.kind = kind;
      if (!SHIPPED.some(s => s.family === d.family && [...s.inputs].sort().join() === [...d.inputs].sort().join()
        && s.combat.kind === d.combat.kind && s.environment.parameter === d.environment.parameter)) break;
    }
  },
  chain(d) {
    d.secondary = SECONDARY.has(d.family);
    d.propagation = { depth: d.family === 'cascade' ? 2 : d.family === 'propagation' ? 3 : 0, delayTicks: d.family === 'cascade' ? 3 : 1 };
    d.priority = PRIORITY;
  },
};

/** Polish a reaction to the bar. Keeps the creator's choices wherever they pass. */
export function refine(def, { bar = QUALITY_BAR, rounds = 4, seed = 1 } = {}) {
  let current = salvage(def, seed);
  let card = score(current);
  const changes = [];
  for (let round = 0; round < rounds && card.score < 10; round++) {
    let improved = false;
    for (const c of [...card.criteria].sort((a, b) => (a.points / a.weight) - (b.points / b.weight))) {
      if (c.points >= c.weight) continue;
      const next = structuredClone(current);
      FIXERS[c.key](next, seed);
      const nextCard = score(next);
      if (nextCard.score > card.score) {
        current = next; card = nextCard; improved = true;
        changes.push(`${c.label}: repaired`);
      }
    }
    if (!improved) break;
  }
  if (card.score < bar) {
    // Rebuild from the creator's element, partner, family and name.
    current = newReaction({ element: current.element, partner: current.inputs?.[1], family: current.family, seed,
      name: current.name, description: current.description });
    card = score(current);
    changes.push('Rebuilt around its element, partner and family');
  }
  return { ...card, definition: current, changes };
}

// Anything that fails the schema is rebuilt from whatever fields survive.
function salvage(def, seed) {
  const copy = def && typeof def === 'object' ? structuredClone(def) : {};
  try {
    validateDefinition({ ...copy, id: DRAFT_ID });
    return { ...copy, id: copy.id && isCreationId(copy.id) ? copy.id : DRAFT_ID };
  } catch {
    return newReaction({ element: copy.element, partner: copy.inputs?.[1], family: copy.family, seed, name: copy.name, description: copy.description });
  }
}

/** Refine, gate and save to the spellbook. Republishing a project replaces it. */
export function publish(def, { project = null, store, now = Date.now() } = {}) {
  const refined = refine(def);
  if (refined.score < QUALITY_BAR) {
    throw Object.assign(Error(`Scores ${refined.score.toFixed(1)}/10, below the ${QUALITY_BAR} bar. ${refined.notes.slice(0, 3).join(' · ')}`), { card: refined });
  }
  const uid = projectUid('reaction', project, store) ?? creationUid('reaction', refined.definition.name, now);
  const definition = { ...refined.definition, id: uid };
  const card = score(definition);
  if (!card.pass) throw Error('Re-scoring after naming failed the bar.');
  const record = saveCreation({
    uid, kind: 'reaction', project, name: definition.name, element: definition.element,
    delivery: 'reaction', target: definition.inputs.join(' + '), description: definition.description,
    color: definition.presentation.accent, score: card.score, time: now, definition,
  }, { store });
  return { record, card, changes: refined.changes };
}

/** Register a saved reaction in the live graph; null if it no longer passes. */
export function load(uid, store) {
  const record = list(store, 'reaction').find(r => r.uid === uid);
  if (!record || record.definition?.id !== uid) return null;
  const card = score(record.definition);
  if (!card.pass) return null;
  try { return { record, definition: registerReaction(record.definition), card }; } catch { return null; }
}
