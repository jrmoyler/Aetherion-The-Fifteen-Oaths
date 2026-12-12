// Inspection envelopes identify catalog snapshots, never replacement castables.
import { CASTABLES } from '../metamorphosis/data/castables.js';
import { genomeFromPreset } from '../metamorphosis/genome.js';
import { deepFreeze } from '../metamorphosis/schema.js';

function conversion(g) {
  if (g.runtime !== 'live') return ['E', 'The cinematic host owns choreography and hit timing. No safe conversion.'];
  if (g.kind !== 'ability') return ['D', g.kind === 'summon'
    ? 'Player control of the summoned body needs an input and ownership adapter.'
    : 'Caster-bound buff restoration needs a host lifecycle adapter.'];
  if (['gate','ring','scribe','path'].includes(g.cast)) return ['D', 'Placement requires a host adapter for ordered anchors and traversal.'];
  if (g.pack === 'matrix-atelier') return ['B', 'A reusable Atelier choreography interpreter is needed to preserve phase transitions.'];
  if (g.delivery === 'projectile') return ['C', 'Base speed and reach are known. Steering, pierce policy and resolved contacts are host-owned.'];
  if (g.delivery === 'beam') return ['C', 'Line extent is known. Occlusion, tick cadence and impact handling are host-owned.'];
  return ['C', 'Footprint and lifetime are known. Target filtering, pulse timing and cleanup are host-owned.'];
}

export const LEGACY = deepFreeze(CASTABLES.map(c => {
  const genome = genomeFromPreset(c);
  const [classification, reason] = conversion(genome);
  const {uid, label, element, delivery, base, channels, locked, cast, runtime} = genome;
  return {uid, label, element, delivery, base, channels, locked, cast, runtime,
    source:c.source, classification, reason, lossless:false};
}));
const byId = new Map(LEGACY.map(row => [row.uid, row]));

export function inspectLegacy(uid) {
  if (!byId.has(uid)) throw new RangeError('Unknown shipped ability');
  return byId.get(uid);
}

export function snapshotLegacy(uid) {
  return JSON.stringify({schema:'ability-matrix/inspection@1', record:inspectLegacy(uid)});
}

// A stale/tampered export cannot silently override metadata supplied by the catalog.
export function inspectSnapshot(json) {
  if (typeof json !== 'string' || json.length > 8192) throw new TypeError('Invalid inspection envelope');
  const {record} = JSON.parse(json);
  if (snapshotLegacy(record?.uid) !== json) throw new Error('Inspection differs from current catalog');
  return inspectLegacy(record.uid);
}
