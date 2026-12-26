// Foundry creations: brand-new spells a creator saved to the spellbook.
//
// The Labs are where things are made; the spellbook is where they are kept and
// cast. A creation enters the spellbook only through publish(), which runs the
// quality gate first: the graph is refined to QUALITY_BAR and refused if it
// cannot reach it, so nothing in the spellbook scores below 8.5/10.
//
// Stored in localStorage under one key so the arena and the outer Matrix page
// (same origin) read the same list. Each record keeps the graph, never compiled
// code; it is compiled again wherever it is loaded.
import { compile } from './compiler.js';
import { refine, score, QUALITY_BAR } from './quality.js';

export const KEY = 'ability-matrix/creations@1';
const MAX = 64;

/** Every lab saves into the same spellbook. Each kind owns one uid namespace so
 *  a creation can never shadow a shipped spell, reaction, mutation or domain. */
export const KINDS = Object.freeze({
  spell: { pattern: /^foundry\/my-[a-z0-9-]+$/, label: 'Foundry spell' },
  reaction: { pattern: /^catalyst:my-[a-z0-9-]+$/, label: 'Reaction' },
  // Mutation ids must read <element>/<slug>; creations use <element>/my-<slug>.
  mutation: { pattern: /^[a-z]+\/my-[a-z0-9-]+$/, label: 'Mutation' },
  domain: { pattern: /^domain\/my-[a-z0-9-]+$/, label: 'Domain' },
});
const kindOf = record => record.kind ?? 'spell';
function valid(r) {
  if (!r || typeof r.uid !== 'string' || !(r.score >= QUALITY_BAR)) return false;
  const kind = KINDS[kindOf(r)];
  if (!kind || !kind.pattern.test(r.uid)) return false;
  return kindOf(r) === 'spell' ? !!r.graph : !!r.definition && typeof r.definition === 'object';
}

function storage(store) {
  return store ?? globalThis.localStorage;
}
function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'spell';
}

/** Saved creations, newest first. Unreadable records are skipped, not thrown. */
export function list(store, kind = null) {
  let raw;
  try { raw = JSON.parse(storage(store)?.getItem(KEY) ?? '[]'); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.filter(r => valid(r) && (!kind || kindOf(r) === kind)).map(r => ({ ...r, kind: kindOf(r) }));
}

/** Short, unique uid for a new creation of one kind. */
export function creationUid(kind, name, now = Date.now(), element = 'arcane') {
  const prefix = { spell: 'foundry/my-', reaction: 'catalyst:my-', mutation: element + '/my-', domain: 'domain/my-' }[kind];
  return prefix + slug(name).slice(0, 28) + '-' + (now % 46656).toString(36);
}

/**
 * Save an already-gated lab creation (reaction, mutation or domain). Each lab
 * scores and refines its own definition; this only refuses a record below the
 * bar and replaces an earlier save of the same project.
 */
export function saveCreation(record, { store } = {}) {
  const full = { ...record, kind: record.kind };
  if (!KINDS[full.kind] || full.kind === 'spell') throw Error('Unknown creation kind');
  if (!(full.score >= QUALITY_BAR)) throw Error(`Scores ${Number(full.score).toFixed(1)}/10, below the ${QUALITY_BAR} bar.`);
  if (!valid(full)) throw Error('Not a spellbook creation');
  const records = list(store);
  const rest = records.filter(r => r.uid !== full.uid);
  if (rest.length >= MAX) throw Error(`The spellbook holds ${MAX} creations. Remove one first.`);
  write([full, ...rest], store);
  return full;
}

/** The saved uid of a project, so republishing replaces instead of duplicating. */
export function projectUid(kind, project, store) {
  return project ? list(store, kind).find(r => r.project === project)?.uid ?? null : null;
}
function write(records, store) {
  try {
    storage(store).setItem(KEY, JSON.stringify(records));
  } catch (error) {
    throw Error('Could not save to the spellbook. ' + error.message);
  }
}

/** Public spellbook fields for one record (no graph). */
export function entry(record) {
  const { uid, kind = 'spell', name, element, delivery, target, score: points, description, color, time } = record;
  return { uid, kind, name, element, delivery, target, score: points, description, color, time };
}

/**
 * Refine, gate and save a graph as a spellbook creation. Republishing the same
 * project replaces its earlier entry. Returns the saved record together with
 * the score card and the refinements applied.
 */
export function publish(graph, { project = null, store, now = Date.now() } = {}) {
  const refined = refine(graph);
  if (!refined.compiled || refined.score < QUALITY_BAR) {
    const reasons = refined.notes.length ? refined.notes.slice(0, 3).join(' · ') : 'It does not compile';
    throw Object.assign(Error(`Scores ${refined.score.toFixed(1)}/10, below the ${QUALITY_BAR} bar. ${reasons}`), { card: refined });
  }
  const records = list(store);
  const previous = project && records.find(r => r.kind === 'spell' && r.project === project);
  const name = refined.compiled.definition.name;
  // Creations live in their own namespace so they never shadow a shipped cast.
  const uid = previous?.uid ?? 'foundry/my-' + slug(name) + '-' + (now % 46656).toString(36);
  const final = structuredClone(refined.graph);
  const uidNode = final.nodes.find(n => n.type === 'uid');
  if (uidNode) uidNode.value = uid;
  const compiled = compile(final);
  const card = score(compiled);
  if (!card.pass) throw Error('Re-scoring after naming failed the bar.');
  const d = compiled.definition;
  const record = {
    uid, kind: 'spell', project, name: d.name, element: d.element, delivery: d.delivery, target: d.target,
    description: d.description, color: d.color, score: card.score, hash: compiled.hash, time: now, graph: final,
  };
  const rest = records.filter(r => r.uid !== uid);
  if (rest.length >= MAX) throw Error(`The spellbook holds ${MAX} creations. Remove one first.`);
  write([record, ...rest], store);
  return { record, card, changes: refined.changes };
}

export function remove(uid, store) {
  write(list(store).filter(r => r.uid !== uid), store);
}

/** Compile one saved creation for the arena; null if it no longer passes. */
export function load(uid, store) {
  const record = list(store, 'spell').find(r => r.uid === uid);
  if (!record) return null;
  try {
    const compiled = compile(record.graph);
    return compiled.definition.uid === uid ? { record, compiled } : null;
  } catch {
    return null;
  }
}
