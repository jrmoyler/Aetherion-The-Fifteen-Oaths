// Domain Lab creations: brand-new territories, scored out of 10 and saved to
// the spellbook. Same contract as foundry/quality.js for spells:
//
//   newDomain(opts)  -> a fresh domain definition that meets the bar
//   score(def)       -> { score, pass, criteria, notes }
//   refine(def)      -> { definition, ...score, changes }   (always >= 8.5)
//   publish(def, o)  -> saves it to the spellbook (refused below 8.5)
//   load(uid)        -> a saved domain, re-scored, ready to deploy
//
// Admission, formation, the rules each side feels, the edge and expiry are all
// measured on a seeded DomainEngine, the same engine the arena runs.
import { DomainEngine } from './engine.js';
import { validateDefinition, FAMILIES, CONFLICTS, CHANNELS } from './rules.js';
import { validateBoundary } from './spatial.js';
import { DOMAINS } from './catalog.js';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
import { QUALITY_BAR, ADJECTIVE, PLACEHOLDER } from '../foundry/quality.js';
import { saveCreation, creationUid, projectUid, list } from '../foundry/creations.js';

export { QUALITY_BAR, FAMILIES };
export const CRITERIA = Object.freeze([
  { key: 'identity', label: 'Identity', weight: 1 },
  { key: 'admission', label: 'Forms in the arena', weight: 2 },
  { key: 'effect', label: 'Effect', weight: 2 },
  { key: 'edge', label: 'Boundary', weight: 1 },
  { key: 'balance', label: 'Balance', weight: 1 },
  { key: 'counterplay', label: 'Counterplay', weight: 1.5 },
  { key: 'variety', label: 'Both sides feel it', weight: 0.5 },
  { key: 'distinct', label: 'Originality', weight: 0.5 },
  { key: 'presentation', label: 'Presentation', weight: 0.5 },
]);

const CATALOG_NAMES = new Set(DOMAINS.map(d => d.name.toLowerCase()));
const ally = (channel, value) => ({ channel, value, target: 'ally' });
const enemy = (channel, value) => ({ channel, value, target: 'enemy' });
const all = (channel, value) => ({ channel, value, target: 'all' });
const affinity = (element, value) => ({ ...ally('elementalAmplification', value), element });
// Each family's signature rules: one for allies, one against enemies, one shared.
const RECIPES = {
  elemental: e => [affinity(e, 1.3), all('reactionThreshold', 0.8), enemy('movementSpeed', 0.9)],
  gravitational: () => [enemy('gravityVector', [0, -3, 0]), enemy('movementSpeed', 0.85), ally('damageMitigation', 0.15)],
  kinetic: () => [ally('movementSpeed', 1.25), enemy('projectileVelocity', 0.8), ally('acceleration', 1.2)],
  temporal: () => [enemy('localTime', 0.82), ally('localTime', 1.15), ally('statusDuration', 0.8)],
  suppression: () => [enemy('elementalSuppression', 0.75), enemy('resourceConsumption', 1.2), ally('damageMitigation', 0.12)],
  amplification: e => [affinity(e, 1.35), ally('resourceRegeneration', 1.2), enemy('elementalExposure', 1.15)],
  sanctuary: () => [ally('damageMitigation', 0.26), ally('resourceRegeneration', 1.25), enemy('movementSpeed', 0.9)],
  entropy: () => [enemy('resourceConsumption', 1.3), enemy('statusDuration', 1.25), ally('statusDuration', 0.8)],
  resonance: e => [ally('resourceRegeneration', 1.3), affinity(e, 1.25), enemy('resourceRegeneration', 0.85)],
  refraction: () => [enemy('projectileSteering', 0.8), ally('visibility', 1.2), ally('damageMitigation', 0.15)],
  environmental: () => [all('environmentalDeposition', 0.24), enemy('movementSpeed', 0.85), ally('damageMitigation', 0.12)],
  mutation: e => [ally('mutationStability', 1.25), affinity(e, 1.2), enemy('mutationStability', 0.8)],
  reaction: e => [all('reactionThreshold', 0.62), affinity(e, 1.25), ally('projectileVelocity', 1.15)],
  'spatial-fold': () => [ally('spatialTraversal', true), enemy('targetAcquisition', 0.8), ally('movementSpeed', 1.15)],
  sovereign: () => [enemy('gravityVector', [0, -2, -1]), ally('damageMitigation', 0.2), enemy('movementSpeed', 0.85)],
};
const SHAPES = [
  { kind: 'cylinder', r: 5 }, { kind: 'hemisphere', r: 4.5 }, { kind: 'box', r: 4, width: 8, length: 5 },
  { kind: 'capsule', r: 2.8, length: 6 }, { kind: 'terrain', r: 5 }, { kind: 'cylinder', r: 4.2, motion: 'expand', rate: 0.2 },
];
const NOUN = {
  elemental: ['Hearth', 'Crucible', 'Font'], gravitational: ['Well', 'Undertow', 'Sink'], kinetic: ['Causeway', 'Slipstream', 'Runway'],
  temporal: ['Hourfield', 'Stillwater', 'Lapse'], suppression: ['Muzzle', 'Hush', 'Silence'], amplification: ['Amplifier', 'Bellows', 'Choir'],
  sanctuary: ['Sanctum', 'Haven', 'Refuge'], entropy: ['Rot', 'Decay', 'Wane'], resonance: ['Chamber', 'Belfry', 'Drum'],
  refraction: ['Prism', 'Mirrorhall', 'Lens'], environmental: ['Marsh', 'Grove', 'Steppe'], mutation: ['Nursery', 'Crucible', 'Brood'],
  reaction: ['Retort', 'Kiln', 'Still'], 'spatial-fold': ['Fold', 'Crease', 'Threshold'], sovereign: ['Throne', 'Court', 'Dominion'],
};
const COUNTER = 'Break its anchor, contest it with your own domain, or simply step outside the edge before it forms.';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const DRAFT_ID = 'domain/my-draft';

function validName(name) {
  const n = String(name ?? '').trim();
  return n.length >= 3 && n.length <= 40 && !PLACEHOLDER.test(n) && !CATALOG_NAMES.has(n.toLowerCase());
}
function nameFor(element, family, seed) {
  return `${pick(ADJECTIVE[element] ?? ['Strange'], seed)} ${pick(NOUN[family] ?? ['Domain'], seed >> 1)}`;
}
function neutral(rule) { return CHANNELS[rule.channel].neutral; }
function strength(rule) {
  const n = neutral(rule), v = rule.value;
  if (typeof v === 'boolean') return v === n ? 0 : 0.25;
  if (Array.isArray(v)) return Math.min(1, Math.hypot(...v) / 6);
  return Math.abs(v - n);
}
/** Cost and upkeep that pay for the rules' total strength. */
function priced(rules) {
  const power = rules.reduce((s, r) => s + strength(r), 0);
  const cost = Math.round(clamp(16 + power * 30, 18, 56));
  return { cost, maintenance: power > 1 ? 2 : 1 };
}

/** A brand-new domain. Every option is optional; the result meets the bar. */
export function newDomain({ element = 'fire', family = 'elemental', seed = 1, name = null, counterplay = null } = {}) {
  if (!ELEMENT_IDS.includes(element)) element = 'fire';
  if (!FAMILIES.includes(family)) family = 'elemental';
  const rules = RECIPES[family](element).map(r => {
    if (typeof r.value !== 'number') return r;
    const n = neutral(r), spec = CHANNELS[r.channel];
    const nudged = n + (r.value - n) * (0.9 + ((seed * 3 + r.channel.length) % 5) * 0.05);
    return { ...r, value: round(clamp(nudged, spec.min, spec.max)) };
  });
  const { cost, maintenance } = priced(rules);
  const duration = 300 + ((seed * 37) % 5) * 45;
  const shape = pick(SHAPES, seed + element.length);
  return {
    id: DRAFT_ID, element, name: name && validName(name) ? name.trim() : nameFor(element, family, seed), family,
    boundary: { motion: 'static', height: 5, ...shape }, conflict: 'contest', priority: Math.floor(cost / 4), intensity: 1,
    cost, maintenance, budget: duration * maintenance, duration, formation: Math.ceil(cost / 2), integrity: 80 + cost,
    contestable: true, anchor: true, rules,
    counterplay: counterplay && String(counterplay).trim().length >= 30 ? String(counterplay).trim().slice(0, 256) : COUNTER,
    presentation: element,
  };
}

const PROBE_POINTS = [[0, 0, 0.5], [0.5, 0, 0], [0, 0, 1.5], [1, 0, 1]];
function measure(def) {
  const engine = new DomainEngine({ seed: 7 });
  const admitted = engine.create(structuredClone(def), { ownerId: 'p', teamId: 'a', castId: 'probe', origin: [0, 0, 0] });
  if (!admitted.ok) return { admitted, formed: false };
  const at = { p: [0, 0, 0] };
  for (let i = 0; i < def.formation + 3; i++) engine.step(at);
  const formed = engine.instances.some(x => x.state === 'ACTIVE');
  const friend = { id: 'p', teamId: 'a', element: def.element };
  const foe = { id: 'x', teamId: 'b', element: def.element };
  let inside = null;
  for (const point of PROBE_POINTS) {
    const f = engine.facts(point, friend);
    if (f.domainIds.length) { inside = point; break; }
  }
  const felt = new Set();
  if (inside) for (const who of [friend, foe]) for (const a of engine.facts(inside, who).active) felt.add(a.ruleId);
  const outside = engine.facts([60, 0, 60], foe).domainIds.length === 0;
  let ticks = 0;
  while (engine.instances.some(x => x.state === 'ACTIVE' || x.state === 'FORMING') && ticks < 4000) { engine.step(at); ticks++; }
  const expires = ticks < 4000;
  return { admitted, formed, inside, felt, outside, expires };
}

/** Score a domain out of 10. Never throws. */
export function score(def) {
  const criteria = [];
  const notes = [];
  const add = (key, fraction, note) => {
    const c = CRITERIA.find(x => x.key === key);
    const f = clamp(fraction, 0, 1);
    criteria.push({ key, label: c.label, weight: c.weight, points: round(c.weight * f), notes: f < 1 && note ? [note] : [] });
    if (f < 1 && note) notes.push(note);
  };
  const own = def && typeof def === 'object' ? { ...def, id: typeof def.id === 'string' && def.id.startsWith('domain/my-') ? def.id : DRAFT_ID } : null;
  try {
    validateDefinition(own);
  } catch (error) {
    return { score: 0, pass: false, criteria: CRITERIA.map(c => ({ key: c.key, label: c.label, weight: c.weight, points: 0, notes: [] })),
      notes: [error.message], definition: def };
  }
  add('identity', (validName(own.name) ? 0.7 : 0) + (own.presentation === own.element ? 0.3 : 0), 'Give it an original name');

  let m;
  try { m = measure(own); } catch (error) { m = { admitted: { ok: false, reason: error.message }, formed: false }; }
  add('admission', m.admitted.ok ? (m.formed ? 1 : 0.4) : 0, m.admitted.ok ? 'It never finishes forming' : `Refused: ${m.admitted.reason}`);

  const ruleIds = own.rules.length;
  add('effect', m.felt ? m.felt.size / ruleIds : 0, 'Some of its rules are never felt by anyone inside');
  add('edge', (m.inside ? 0.5 : 0) + (m.outside ? 0.3 : 0) + (own.boundary.r >= 2.5 && own.boundary.r <= 8 ? 0.2 : 0),
    'Its edge should hold a few metres around the caster, no more');

  const { cost } = priced(own.rules);
  const checks = [
    own.cost >= cost * 0.8 && own.cost <= 60,
    own.maintenance >= 1 && own.maintenance <= 4,
    own.duration >= 180 && own.duration <= 720,
    own.budget === own.duration * own.maintenance,
    own.integrity >= 50 && own.integrity <= 200,
  ];
  add('balance', checks.filter(Boolean).length / checks.length, 'Its cost, upkeep or lifetime does not match its power');

  add('counterplay', (own.contestable ? 0.35 : 0) + (String(own.counterplay ?? '').length >= 30 ? 0.3 : 0) + (m.expires ? 0.35 : 0),
    'It must be contestable, say how to beat it, and end on its own');

  const sides = new Set(own.rules.map(r => r.target));
  add('variety', (sides.has('ally') || sides.has('owner')) && (sides.has('enemy') || sides.has('all') || sides.has('other')) ? 1 : 0.3,
    'Give it a rule for allies and one for enemies');

  const signature = d => JSON.stringify([...d.rules].map(r => [r.channel, r.target, r.element ?? '', r.value]).sort());
  const copy = DOMAINS.some(d => signature(d) === signature(own));
  add('distinct', copy ? 0 : 1, 'It is a copy of a signature domain');

  let shapeOk = true;
  try { validateBoundary(own.boundary); } catch { shapeOk = false; }
  add('presentation', shapeOk && own.boundary.kind !== 'composite' && (own.boundary.height ?? 5) >= 3 && (own.boundary.height ?? 5) <= 8 ? 1 : 0.4,
    'Use a simple readable shape');

  const total = round(criteria.reduce((s, c) => s + c.points, 0), 1);
  return { score: total, pass: total >= QUALITY_BAR, criteria, notes, definition: def };
}

const FIXERS = {
  identity(d, seed) { if (!validName(d.name)) d.name = nameFor(d.element, d.family, seed); d.presentation = d.element; },
  admission(d) {
    d.formation = Math.min(d.formation, Math.ceil(d.cost / 2), 40);
    d.conflict = 'contest';
    d.budget = d.duration * d.maintenance;
  },
  effect(d) {
    d.rules = d.rules.map(r => r.element && r.element !== d.element ? { ...r, element: d.element } : r);
  },
  edge(d) { d.boundary = { ...d.boundary, r: clamp(d.boundary.r, 2.5, 8) }; },
  balance(d) {
    const { cost, maintenance } = priced(d.rules);
    d.cost = cost; d.maintenance = maintenance; d.duration = clamp(d.duration, 180, 720);
    d.budget = d.duration * d.maintenance; d.priority = Math.floor(cost / 4); d.formation = Math.ceil(cost / 2);
    d.integrity = clamp(d.integrity, 50, 200);
  },
  counterplay(d) {
    d.contestable = true;
    if (String(d.counterplay ?? '').length < 30) d.counterplay = COUNTER;
  },
  presentation(d) { d.boundary = { kind: 'cylinder', r: clamp(d.boundary?.r ?? 5, 2.5, 8), motion: 'static', height: 5 }; },
};

/** Polish a domain to the bar, keeping the creator's choices where they pass. */
export function refine(def, { bar = QUALITY_BAR, rounds = 3, seed = 1 } = {}) {
  let current = def && typeof def === 'object' ? structuredClone(def) : {};
  let card = score(current);
  const changes = [];
  for (let round = 0; round < rounds && card.score < 10 && card.score > 0; round++) {
    let improved = false;
    for (const c of [...card.criteria].sort((a, b) => a.points / a.weight - b.points / b.weight)) {
      if (c.points >= c.weight || !FIXERS[c.key]) continue;
      const next = structuredClone(current);
      FIXERS[c.key](next, seed);
      const nextCard = score(next);
      if (nextCard.score > card.score) { current = next; card = nextCard; improved = true; changes.push(`${c.label}: repaired`); }
    }
    if (!improved) break;
  }
  if (card.score < bar) {
    current = newDomain({ element: current.element, family: current.family, seed, name: current.name, counterplay: current.counterplay });
    card = score(current);
    changes.push('Rebuilt around its element and family');
  }
  return { ...card, definition: current, changes };
}

/** Refine, gate and save to the spellbook. Republishing a project replaces it. */
export function publish(def, { project = null, store, now = Date.now() } = {}) {
  const refined = refine(def);
  if (refined.score < QUALITY_BAR) {
    throw Object.assign(Error(`Scores ${refined.score.toFixed(1)}/10, below the ${QUALITY_BAR} bar. ${refined.notes.slice(0, 3).join(' · ')}`), { card: refined });
  }
  const uid = projectUid('domain', project, store) ?? creationUid('domain', refined.definition.name, now);
  const definition = { ...refined.definition, id: uid };
  const card = score(definition);
  if (!card.pass) throw Error('Re-scoring after naming failed the bar.');
  const record = saveCreation({
    uid, kind: 'domain', project, name: definition.name, element: definition.element, delivery: 'domain',
    target: definition.boundary.kind, description: `${definition.family} domain · ${definition.counterplay}`, color: null,
    score: card.score, time: now, definition,
  }, { store });
  return { record, card, changes: refined.changes };
}

/** A saved domain, re-scored; null if it no longer passes. */
export function load(uid, store) {
  const record = list(store, 'domain').find(r => r.uid === uid);
  if (!record || record.definition?.id !== uid) return null;
  const card = score(record.definition);
  return card.pass ? { record, definition: structuredClone(record.definition), card } : null;
}
