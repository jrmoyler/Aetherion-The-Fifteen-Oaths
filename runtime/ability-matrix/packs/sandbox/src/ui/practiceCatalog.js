// Every lab entry the spellbook lists, and how each one is opened or cast.
//
// Shipped entries: Foundry casts, signature reactions, mutation probes and
// signature domains. Creations: anything a lab saved (see foundry/creations.js),
// whatever lab made it. Every entry casts straight into the arena, the same
// way a Foundry spell does; opening one in its lab is for studying it.
import { liveCatalog } from '../foundry/live.js';
import { SIGNATURE_REACTIONS } from '../catalyst/signatures.js';
import { MUTATION_GRAPH } from '../metamorphosis/graph.js';
import { PROBES } from '../metamorphosis/probes.js';
import { DOMAINS } from '../sovereignty/catalog.js';
import { list as savedCreations, KINDS } from '../foundry/creations.js';
import { queueScenario } from '../catalyst/arenaScenario.js';
import { load as loadReaction } from '../catalyst/quality.js';
import { load as loadMutation } from '../metamorphosis/quality.js';
import { load as loadDomain } from '../sovereignty/quality.js';

function practice(kind, id, definition) {
  return {
    uid: kind + ':' + id, id, kind, label: definition.name,
    element: definition.element, accent: '#00d9b5',
    hint: [definition.delivery, definition.target, definition.family].filter(Boolean).join(' '),
  };
}

export const practiceEntries = [
  ...liveCatalog.map(d => practice('foundry', d.uid, d)),
  ...SIGNATURE_REACTIONS.map(d => practice('reaction', d.id, d)),
  ...Object.keys(PROBES).map(id => practice('mutation', id, MUTATION_GRAPH.lookup(id))),
  ...DOMAINS.map(d => practice('domain', d.id, { ...d, target: d.boundary?.kind })),
];

/** Everything saved from any lab. Read fresh: the list changes. */
export function creationEntries(store) {
  return savedCreations(store).map(r => ({
    uid: 'creation:' + r.uid, id: r.uid, kind: 'creation', creation: r.kind, label: r.name, element: r.element,
    accent: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#e9b75b', score: r.score,
    hint: [KINDS[r.kind]?.label, r.description, r.delivery, r.target, r.score.toFixed(1) + '/10'].filter(Boolean).join(' · '),
  }));
}

/** What an entry is, whether shipped or saved: spell, reaction, mutation or domain. */
export function entryKind(entry) {
  if (entry.kind === 'creation') return entry.creation ?? 'spell';
  return entry.kind === 'foundry' ? 'spell' : entry.kind;
}

/** Open an entry in the lab it belongs to, to study or remix it. */
export function selectPractice(app, entry) {
  const kind = entryKind(entry);
  if (kind === 'spell') return app.openFoundry(entry.id);
  if (kind === 'reaction') {
    app.reactionLab.open();
    return app.reactionLab.loadScenario(entry.id);
  }
  if (kind === 'domain') {
    app.domainLab?.open();
    return app.domainLab?.load(entry.id);
  }
  app.mutationLab.open();
  return entry.kind === 'creation' ? app.mutationLab.loadCreation(entry.id) : app.mutationLab.loadScenario('probe:' + entry.id);
}

/**
 * Cast an entry in the arena, whatever lab it came from. Saved creations are
 * re-scored on load and refused if they no longer meet the bar.
 * Resolves to { ok, reason }.
 */
export async function castPractice(app, entry) {
  const kind = entryKind(entry);
  const creation = entry.kind === 'creation';
  if (kind === 'spell') {
    await app.openFoundry();
    return app.foundryLive?.cast(entry.id) ?? { ok: false, reason: 'Live casts are unavailable' };
  }
  if (kind === 'reaction') {
    if (creation && !loadReaction(entry.id)) return { ok: false, reason: 'This reaction no longer meets the bar' };
    const result = queueScenario(app, entry.id);
    return result.accepted ? { ok: true } : { ok: false, reason: result.reason };
  }
  if (kind === 'mutation') {
    if (creation && !loadMutation(entry.id)) return { ok: false, reason: 'This mutation no longer meets the bar' };
    return app.mutationLab?.equip(entry.id) ?? { ok: false, reason: 'Mutations are unavailable' };
  }
  if (kind === 'domain') {
    const def = creation ? loadDomain(entry.id)?.definition : DOMAINS.find(d => d.id === entry.id);
    if (!def) return { ok: false, reason: 'This domain no longer meets the bar' };
    return app.territory?.deploy?.(def) ?? { ok: false, reason: 'Domains are unavailable' };
  }
  return { ok: false, reason: 'Unknown entry' };
}
