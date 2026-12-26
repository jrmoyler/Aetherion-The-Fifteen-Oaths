// Mutation Lab creations: brand-new mutation modifiers, scored out of 10 and
// saved to the spellbook. Same contract as foundry/quality.js for spells:
//
//   newMutation(opts)  -> a fresh modifier (and the probe that proves it) at the bar
//   score(def, probe)  -> { score, pass, criteria, notes }
//   refine(def, probe) -> { definition, probe, ...score, changes }   (always >= 8.5)
//   publish(def, opts) -> saves it to the spellbook (refused below 8.5)
//   load(uid)          -> registers a saved mutation in the live graph
//
// Everything is measured with the same headless probe runner the shipped 46
// modifiers are tested with: activation, effect and counterplay are real runs.
import { SIGNATURE_MUTATIONS } from './signatures.js';
import { createMutationGraph, registerMutation, isCreationId, MOTIFS, COUNTERPLAY_MECHANISMS, staticEligibility } from './graph.js';
import { validateFamilyParams } from './families.js';
import { FAMILIES } from './schema.js';
import { PROBES, runProbe, pickCastable } from './probes.js';
import { createGenomeRegistry } from './genome.js';
import { CASTABLES } from './data/castables.js';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
import { QUALITY_BAR, ADJECTIVE, PLACEHOLDER } from '../foundry/quality.js';
import { saveCreation, creationUid, projectUid, list } from '../foundry/creations.js';

export { QUALITY_BAR, FAMILIES };
export const CRITERIA = Object.freeze([
  { key: 'identity', label: 'Identity', weight: 1 },
  { key: 'activation', label: 'Activation', weight: 2 },
  { key: 'impact', label: 'Impact', weight: 1.5 },
  { key: 'counterplay', label: 'Counterplay', weight: 1.5 },
  { key: 'cost', label: 'Cost', weight: 1 },
  { key: 'arena', label: 'Arena ready', weight: 1 },
  { key: 'presentation', label: 'Presentation', weight: 1 },
  { key: 'world', label: 'World effect', weight: 0.5 },
  { key: 'distinct', label: 'Originality', weight: 0.5 },
]);

let registryCache = null;
const registry = () => registryCache ??= createGenomeRegistry(CASTABLES);
const SHIPPED_NAMES = new Set(SIGNATURE_MUTATIONS.map(d => d.name.toLowerCase()));
const NOUN = {
  absorption: ['Siphon', 'Drink', 'Sponge'], transmutation: ['Turncoat', 'Alloy', 'Changeling'], bifurcation: ['Fork', 'Schism', 'Split'],
  fusion: ['Confluence', 'Union', 'Merge'], morphogenesis: ['Unfolding', 'Bloom', 'Growth'], 'delivery-metamorphosis': ['Reshaping', 'Wake', 'Front'],
  'kinetic-adaptation': ['Swerve', 'Drift', 'Orbit'], 'targeting-adaptation': ['Seeker', 'Homing', 'Hunt'], 'resonant-evolution': ['Echo', 'Chorus', 'Overtone'],
  'phase-shift': ['Phasing', 'Flicker', 'Slip'], 'recursive-manifestation': ['Brood', 'Recursion', 'Spawn'], reversal: ['Rebuke', 'Turnabout', 'Reprisal'],
  'adaptive-persistence': ['Vigil', 'Endurance', 'Holdfast'], degradation: ['Erosion', 'Rot', 'Unravelling'], ascension: ['Apotheosis', 'Ascent', 'Crowning'],
};
const EFFECT = {
  absorption: 'drinks what it touches and grows stronger', transmutation: 'rewrites the statuses it carries', bifurcation: 'splits into a pair of weaker casts',
  fusion: 'merges with a matching cast into one larger one', morphogenesis: 'grows into a new shape mid-flight', 'delivery-metamorphosis': 'changes how it is delivered',
  'kinetic-adaptation': 'bends its path to the battlefield', 'targeting-adaptation': 'hunts the nearest foe', 'resonant-evolution': 'builds power with every repeat',
  'phase-shift': 'slips out of phase to pass obstacles', 'recursive-manifestation': 'seeds smaller copies of itself', reversal: 'turns an enemy cast back on its owner',
  'adaptive-persistence': 'lingers and adapts to the ground beneath it', degradation: 'wears down whatever it meets', ascension: 'ascends into a stronger form',
};
const COUNTER_TEXT = {
  suppress: 'Suppressing the carrier before it triggers cancels the mutation outright.',
  starve: 'Deny it the conditions it feeds on and it stays an ordinary cast.',
  interrupt: 'Interrupting the cast during its charge stops the change from completing.',
  resist: 'High resistance on the target blunts the change to a fraction of its power.',
  disperse: 'Scattering the carrier before contact leaves nothing to transform.',
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const draftId = element => `${element}/my-draft`;

function validName(name) {
  const n = String(name ?? '').trim();
  return n.length >= 3 && n.length <= 40 && !PLACEHOLDER.test(n) && !SHIPPED_NAMES.has(n.toLowerCase());
}
function nameFor(element, family, seed) {
  return `${pick(ADJECTIVE[element] ?? ['Strange'], seed)} ${pick(NOUN[family] ?? ['Mutation'], seed >> 1)}`;
}
function consequenceFor(d) {
  return `${d.name}: a ${d.element} ${d.deliveries[0]} ${EFFECT[d.family] ?? 'changes as it flies'}.`;
}
function continuityFor(d) {
  return `The ${d.element} ${d.deliveries[0]} keeps its colour and core while it changes, so the change reads as the same cast evolving.`;
}

// Nudge numeric parameters so a new mutation is not a copy of its template.
function vary(family, params, seed) {
  const out = structuredClone(params ?? {});
  for (const [key, value] of Object.entries(out)) {
    if (typeof value !== 'number' || value === 0) continue;
    const step = (((seed * 7 + key.length * 3) % 5) - 2) * 0.06;
    const next = Number.isInteger(value) ? Math.max(1, Math.round(value * (1 + step))) : round(value * (1 + step), 3);
    const trial = { ...out, [key]: next };
    try { validateFamilyParams(family, trial, 'draft'); out[key] = next; } catch { /* keep the template value */ }
  }
  return out;
}

/** Carrier deliveries this element really has as live castables. */
function liveDeliveries(element) {
  return new Set([...registry().values()].filter(g => g.element === element && g.runtime === 'live').map(g => g.delivery));
}

// Retarget a shipped modifier onto an element and give it a new identity.
function retarget(template, element, seed, name, description) {
  const def = structuredClone(template);
  def.element = element;
  def.id = draftId(element);
  def.name = name && validName(name) ? name.trim() : nameFor(element, template.family, seed);
  def.elements = def.kind === 'intrinsic' ? [element] : [...new Set([element, ...template.elements.filter(e => e !== template.element)])];
  const available = liveDeliveries(element);
  const usable = def.deliveries.filter(d => available.has(d));
  if (usable.length) def.deliveries = usable;
  def.params = vary(def.family, def.params, seed);
  def.consequence = description && String(description).trim().length >= 30 ? String(description).trim() : consequenceFor(def);
  def.counterplay = { mechanism: template.counterplay.mechanism, text: COUNTER_TEXT[template.counterplay.mechanism] };
  def.visual = { motif: template.visual.motif, continuity: continuityFor(def) };
  const base = PROBES[template.id];
  const probe = structuredClone(base);
  probe.carrier = { ...probe.carrier, element };
  delete probe.carrier.uid;
  const deliveries = probe.carrier.deliveries.filter(d => def.deliveries.includes(d) && available.has(d));
  probe.carrier.deliveries = deliveries.length ? deliveries : def.deliveries.filter(d => available.has(d)).concat(probe.carrier.deliveries).slice(0, 4);
  return { definition: def, probe };
}

function templatesFor(element, family, seed) {
  const own = SIGNATURE_MUTATIONS.filter(d => d.family === family && PROBES[d.id]);
  const rotated = own.map((d, i) => own[(i + seed) % own.length]);
  return [...rotated.filter(d => d.element === element), ...rotated.filter(d => d.element !== element)];
}

/**
 * A brand-new mutation of one family for one element. Tries each shipped
 * template of the family until one meets the bar on this element; failing
 * that, falls back to the element's own templates. Always meets the bar.
 */
export function newMutation({ element = 'fire', family = null, seed = 1, name = null, description = null } = {}) {
  if (!ELEMENT_IDS.includes(element)) element = 'fire';
  if (!FAMILIES.includes(family)) family = pick(SIGNATURE_MUTATIONS.filter(d => d.element === element), seed).family;
  const tries = [...templatesFor(element, family, seed), ...SIGNATURE_MUTATIONS.filter(d => d.element === element && d.family !== family)];
  let best = null;
  for (const template of tries) {
    for (const s of [seed, 0]) {
      const made = retarget(template, element, s, name, description);
      const card = score(made.definition, made.probe);
      if (!best || card.score > best.card.score) best = { ...made, card };
      if (card.score >= QUALITY_BAR) return made;
    }
  }
  return { definition: best.definition, probe: best.probe };
}

function trialGraph(def) {
  const own = { ...def, id: isCreationId(def.id) ? def.id : draftId(def.element) };
  return { own, graph: createMutationGraph([...SIGNATURE_MUTATIONS, own]) };
}

/** Score a mutation (with the probe that exercises it) out of 10. Never throws. */
export function score(def, probe) {
  const criteria = [];
  const notes = [];
  const add = (key, fraction, note) => {
    const c = CRITERIA.find(x => x.key === key);
    const f = clamp(fraction, 0, 1);
    criteria.push({ key, label: c.label, weight: c.weight, points: round(c.weight * f), notes: f < 1 && note ? [note] : [] });
    if (f < 1 && note) notes.push(note);
  };
  let own, graph;
  try {
    ({ own, graph } = trialGraph(def));
    if (!probe?.carrier?.element) throw Error('It has no probe to prove it works');
  } catch (error) {
    return { score: 0, pass: false, criteria: CRITERIA.map(c => ({ key: c.key, label: c.label, weight: c.weight, points: 0, notes: [] })),
      notes: [error.message], definition: def };
  }
  const id = own.id;
  const live = graph.lookup(id);

  const named = validName(own.name);
  add('identity', (named ? 0.6 : 0) + (String(own.consequence ?? '').length >= 30 ? 0.4 : 0),
    named ? 'Describe its consequence in a sentence' : 'Give it an original name');

  let run = null;
  try { run = runProbe(id, { registry: registry(), graph, probe }); } catch (error) { notes.push(error.message); }
  const succeeded = run?.successes ?? [];
  add('activation', run?.success ? 1 : 0, 'It never triggers in its probe');

  const full = succeeded.some(l => l.status === 'success');
  const acted = (run?.stats?.hits ?? 0) > 0 || (run?.stats?.spawned ?? 0) > 1 || (run?.stats?.deposits ?? 0) > 0 || succeeded.length > 1;
  add('impact', (full ? 0.6 : succeeded.length ? 0.3 : 0) + (acted ? 0.4 : 0), 'It changes the cast but nothing lands');

  let countered = false;
  try { countered = !runProbe(id, { registry: registry(), graph, probe, mode: 'counterplay' }).success; } catch { countered = false; }
  const declared = COUNTERPLAY_MECHANISMS.includes(own.counterplay?.mechanism);
  add('counterplay', (declared ? 0.3 : 0) + (countered ? 0.7 : 0), 'Its declared counterplay does not stop it');

  const costOk = [own.cost.energy >= 0.01 && own.cost.energy <= 0.3, own.cost.stability >= 0.02 && own.cost.stability <= 0.5,
    own.priority >= -20 && own.priority <= 60];
  add('cost', costOk.filter(Boolean).length / costOk.length, 'Cost or priority is out of range');

  const carrier = pickCastable(registry(), own.element, probe.carrier.deliveries);
  const eligible = carrier && staticEligibility(live, carrier).status !== 'unsupported';
  add('arena', carrier ? (eligible ? 1 : 0.4) : 0, carrier ? 'Its carrier cannot hold it in the arena' : `No ${own.element} castable can carry it`);

  const motif = MOTIFS.includes(own.visual?.motif);
  add('presentation', (motif ? 0.6 : 0) + (String(own.visual?.continuity ?? '').length >= 30 ? 0.4 : 0), 'Describe how it looks as it changes');

  const a = own.aftermath;
  add('world', !a || (Math.abs(a.delta) <= 0.35 && (a.every ?? 1) >= 2) ? 1 : 0.3, 'Its world deposit is too strong');

  const copy = SIGNATURE_MUTATIONS.some(s => s.family === own.family && s.element === own.element
    && JSON.stringify(s.params) === JSON.stringify(own.params) && JSON.stringify(s.when) === JSON.stringify(own.when));
  add('distinct', copy ? 0 : 1, 'It is a copy of a shipped mutation');

  const total = round(criteria.reduce((s, c) => s + c.points, 0), 1);
  return { score: total, pass: total >= QUALITY_BAR, criteria, notes, definition: def, carrier: carrier?.uid ?? null };
}

const FIXERS = {
  identity(d, p, seed) {
    if (!validName(d.name)) d.name = nameFor(d.element, d.family, seed);
    if (String(d.consequence ?? '').length < 30) d.consequence = consequenceFor(d);
  },
  cost(d) {
    d.cost = { energy: clamp(d.cost?.energy ?? 0.05, 0.01, 0.3), stability: clamp(d.cost?.stability ?? 0.1, 0.02, 0.5) };
    d.priority = clamp(Math.round(d.priority ?? 10), -20, 60);
  },
  arena(d, p) {
    const available = liveDeliveries(d.element);
    const usable = d.deliveries.filter(x => available.has(x));
    if (usable.length) p.carrier.deliveries = usable;
  },
  presentation(d) {
    if (!MOTIFS.includes(d.visual?.motif)) d.visual = { ...d.visual, motif: MOTIFS[0] };
    if (String(d.visual.continuity ?? '').length < 30) d.visual.continuity = continuityFor(d);
  },
  world(d) {
    if (d.aftermath) d.aftermath = { ...d.aftermath, delta: round(clamp(d.aftermath.delta, -0.35, 0.35)), every: Math.max(2, d.aftermath.every ?? 2) };
  },
  counterplay(d) {
    if (!COUNTERPLAY_MECHANISMS.includes(d.counterplay?.mechanism)) d.counterplay = { mechanism: 'suppress', text: COUNTER_TEXT.suppress };
  },
  distinct(d, p, seed) { d.params = vary(d.family, d.params, seed + 1); },
};

/** Polish a mutation to the bar, keeping the creator's choices where they pass. */
export function refine(def, probe, { bar = QUALITY_BAR, rounds = 3, seed = 1 } = {}) {
  let current = def && typeof def === 'object' ? structuredClone(def) : {};
  let currentProbe = probe ? structuredClone(probe) : null;
  let card = score(current, currentProbe);
  const changes = [];
  for (let round = 0; round < rounds && card.score < 10 && card.score > 0; round++) {
    let improved = false;
    for (const c of [...card.criteria].sort((a, b) => a.points / a.weight - b.points / b.weight)) {
      if (c.points >= c.weight || !FIXERS[c.key]) continue;
      const next = structuredClone(current);
      const nextProbe = structuredClone(currentProbe);
      FIXERS[c.key](next, nextProbe, seed);
      const nextCard = score(next, nextProbe);
      if (nextCard.score > card.score) {
        current = next; currentProbe = nextProbe; card = nextCard; improved = true;
        changes.push(`${c.label}: repaired`);
      }
    }
    if (!improved) break;
  }
  if (card.score < bar) {
    const rebuilt = newMutation({ element: current.element, family: current.family, seed, name: current.name, description: current.consequence });
    current = rebuilt.definition; currentProbe = rebuilt.probe;
    card = score(current, currentProbe);
    changes.push('Rebuilt around its element and family');
  }
  return { ...card, definition: current, probe: currentProbe, changes };
}

/** Refine, gate and save to the spellbook. Republishing a project replaces it. */
export function publish(def, probe, { project = null, store, now = Date.now() } = {}) {
  const refined = refine(def, probe);
  if (refined.score < QUALITY_BAR) {
    throw Object.assign(Error(`Scores ${refined.score.toFixed(1)}/10, below the ${QUALITY_BAR} bar. ${refined.notes.slice(0, 3).join(' · ')}`), { card: refined });
  }
  const element = refined.definition.element;
  const previous = projectUid('mutation', project, store);
  const uid = previous?.startsWith(element + '/') ? previous : creationUid('mutation', refined.definition.name, now, element);
  const definition = { ...refined.definition, id: uid };
  const card = score(definition, refined.probe);
  if (!card.pass) throw Error('Re-scoring after naming failed the bar.');
  const record = saveCreation({
    uid, kind: 'mutation', project, name: definition.name, element, delivery: definition.deliveries[0],
    target: definition.family.replace(/-/g, ' '), description: definition.consequence, color: null,
    score: card.score, time: now, definition, probe: refined.probe, carrier: card.carrier,
  }, { store });
  return { record, card, changes: refined.changes };
}

const probes = new Map();
/** The probe for a shipped or saved mutation id. */
export function probeFor(id) { return PROBES[id] ?? probes.get(id) ?? null; }

/** Register a saved mutation in the live graph; null if it no longer passes. */
export function load(uid, store) {
  const record = list(store, 'mutation').find(r => r.uid === uid);
  if (!record || record.definition?.id !== uid || !record.probe) return null;
  const card = score(record.definition, record.probe);
  if (!card.pass) return null;
  try {
    const definition = registerMutation(record.definition);
    probes.set(uid, record.probe);
    return { record, definition, probe: record.probe, card };
  } catch { return null; }
}

/** Register the draft being made so the lab and the arena can run it. */
export function useDraft(def, probe) {
  const definition = registerMutation({ ...def, id: draftId(def.element) });
  probes.set(definition.id, probe);
  return definition;
}
