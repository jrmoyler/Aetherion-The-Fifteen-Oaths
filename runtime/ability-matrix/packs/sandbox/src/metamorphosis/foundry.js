/**
 * Shared Foundry backend. Authoring graphs lower into this versioned session
 * format. No persistence or global registry writes occur during compilation.
 */
import { MUTATION_GRAPH, createMutationGraph, validateMutation } from './graph.js';
import { validateGenome, syntheticGenome } from './genome.js';
import { SIGNATURE_MUTATIONS } from './signatures.js';
import { DELIVERIES, expect, expectList } from './schema.js';

export const FOUNDRY_DRAFT_SCHEMA = 'spell-foundry/metamorphosis-draft@1';

/** The fields a Foundry draft may set. Everything else comes from the validators. */
export const FOUNDRY_HANDOFF = Object.freeze({
  schema: FOUNDRY_DRAFT_SCHEMA,
  castable: 'a synthetic genome request: { uid: "foundry/<slug>", element, delivery, speed?, range?, radius?, lifetime?, cooldown? }',
  modifiers: 'ids of shipped signature modifiers (validated against the live graph)',
  mutations: 'optional new mutation definitions; validated with validateMutation, graph imports require <element>/foundry-<slug> without collisions',
  persistence: 'none: a draft lives for one Lab/encounter session and is never written to presets, catalog or storage'
});

/**
 * Validate a Foundry draft and build the session-only genome and graph it implies.
 * @returns {{ genome: object, graph: object, modifiers: string[] }}
 */
export function compileFoundryDraft(draft) {
  expect(draft?.schema === FOUNDRY_DRAFT_SCHEMA, 'draft.schema', `expected ${FOUNDRY_DRAFT_SCHEMA}`);
  expect(typeof draft.castable?.uid === 'string' && draft.castable.uid.startsWith('foundry/'), 'draft.castable.uid', 'a draft castable lives under foundry/');
  expectList([draft.castable.delivery], DELIVERIES, 'draft.castable.delivery', { min: 1 });
  const genome = validateGenome(syntheticGenome({ ...draft.castable, pack: 'foundry' }));
  const extra = (draft.mutations ?? []).map(m => validateMutation({ schema: 'metamorphosis/mutation@1', version: 1, subject: 'self', inherit: true, ...m }));
  for (const m of extra) expect(!SIGNATURE_MUTATIONS.some(s => s.id === m.id), m.id, 'collides with a shipped modifier');
  // Shipped definitions are frozen. Give each session a distinct view and
  // copy trigger lists so a caller cannot mutate the shared trigger index.
  const graph = extra.length ? createMutationGraph([...SIGNATURE_MUTATIONS, ...extra])
    : Object.freeze({ ...MUTATION_GRAPH, forTrigger: trigger => MUTATION_GRAPH.forTrigger(trigger).slice() });
  const modifiers = [...new Set(draft.modifiers ?? [])].sort();
  for (const id of modifiers) expect(!!graph.lookup(id), 'draft.modifiers', `unknown modifier ${id}`);
  return { genome, graph, modifiers };
}
