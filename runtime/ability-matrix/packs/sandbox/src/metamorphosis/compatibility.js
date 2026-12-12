/**
 * Compatibility matrix: every shipped castable × every signature modifier,
 * computed with the same `staticEligibility` the runtime uses. The Lab, the
 * generated docs file and the tests all call this; there is no second table.
 *
 * Status codes: S supported, C conditional (needs a world/reaction/contact
 * trigger, or a delivery mutation first), U unsupported, N not yet validated.
 */
import { MUTATION_GRAPH } from './graph.js';
import { METAMORPHOSIS_VERSION } from './schema.js';

export const STATUS_CODE = Object.freeze({ supported: 'S', conditional: 'C', unsupported: 'U', 'not-validated': 'N' });
export const CODE_STATUS = Object.freeze(Object.fromEntries(Object.entries(STATUS_CODE).map(([k, v]) => [v, k])));

/** Why a catalog castable has no genome at all. */
function excludedReason(c) {
  if (!['ability', 'buff', 'summon'].includes(c.kind)) return `not a castable (${c.kind})`;
  if (c.status === 'archived') return 'archived source (unreachable in the runtime)';
  return 'no genome';
}

export function compatibilityRow(genome, graph = MUTATION_GRAPH) {
  let codes = '';
  const counts = { supported: 0, conditional: 0, unsupported: 0, 'not-validated': 0 };
  const reasons = {};
  for (const def of graph.definitions) {
    const r = graph.staticEligibility(def, genome);
    codes += STATUS_CODE[r.status];
    counts[r.status]++;
    if (r.status === 'unsupported') {
      const key = r.reasons[0].split(':')[0];
      reasons[key] = (reasons[key] ?? 0) + 1;
    }
  }
  return { uid: genome.uid, pack: genome.pack, element: genome.element, delivery: genome.delivery, runtime: genome.runtime, codes, counts, unsupportedBy: reasons, locked: { ...genome.locked } };
}

/**
 * @param {Map<string, object>} registry uid → genome
 * @param {object[]} [castables] the source list, to report entries with no genome
 */
export function compatibilityMatrix(registry, castables = [], graph = MUTATION_GRAPH) {
  const rows = [...registry.values()].sort((a, b) => (a.uid < b.uid ? -1 : 1)).map(g => compatibilityRow(g, graph));
  const totals = { supported: 0, conditional: 0, unsupported: 0, 'not-validated': 0 };
  const perModifier = graph.definitions.map((d, i) => {
    const c = { supported: 0, conditional: 0, unsupported: 0, 'not-validated': 0 };
    for (const r of rows) c[CODE_STATUS[r.codes[i]]]++;
    return { id: d.id, name: d.name, element: d.elements.join('/'), kind: d.kind, family: d.family, ...c };
  });
  for (const r of rows) for (const k of Object.keys(totals)) totals[k] += r.counts[k];
  const byDelivery = {};
  const byRuntime = {};
  for (const r of rows) {
    byDelivery[r.delivery] = (byDelivery[r.delivery] ?? 0) + 1;
    byRuntime[r.runtime] = (byRuntime[r.runtime] ?? 0) + 1;
  }
  const withAny = rows.filter(r => r.counts.supported + r.counts.conditional > 0).length;
  const excluded = castables.filter(c => !registry.has(c.uid)).map(c => ({ uid: c.uid, reason: excludedReason(c) }));
  return {
    schema: 'metamorphosis-compatibility@1', engine: METAMORPHOSIS_VERSION,
    modifiers: graph.definitions.map(d => d.id),
    summary: { castables: rows.length, excluded: excluded.length, withAnyModifier: withAny, cells: rows.length * graph.definitions.length, totals, byDelivery, byRuntime },
    perModifier, excluded, rows
  };
}
