/**
 * Universal Ability Instance — the runtime record of one active cast.
 *
 * Six concerns are kept apart (brief §3):
 *   A. `genome`        immutable authored definition (shared, frozen; never written)
 *   B. instance        identity, lifecycle, position, deterministic random state
 *   C. `phenotype`     current mutable manifestation, by channel
 *   D. `lineage`       provenance (see LineageLedger for the graph itself)
 *   E. `presentation`  render-only binding; never read by simulation
 *   F. `control`       ownership, team, attribution
 *
 * Instances are plain JSON so snapshots, hashing and replay are exact.
 */
import { MICRO, MILLI } from './schema.js';
import { seedFrom, snap, normalize2 } from './determinism.js';
import { STATUS_OF } from '../combat/ucsm/ontology.js';

/** Element composition: integer micro-shares that always sum to MICRO. */
export function pureComposition(element) {
  return { [element]: MICRO };
}

export function dominantElement(composition) {
  let best = null, value = -1;
  for (const key of Object.keys(composition).sort()) {
    if (composition[key] > value) { best = key; value = composition[key]; }
  }
  return best;
}

/** Shift `share` (0..MICRO) of the composition toward `element`, preserving the sum exactly. */
export function blendComposition(composition, element, share) {
  const out = {};
  const keep = MICRO - share;
  let used = 0;
  for (const key of Object.keys(composition).sort()) {
    const v = Math.floor((composition[key] * keep) / MICRO);
    if (v > 0) out[key] = v;
    used += v;
  }
  out[element] = (out[element] ?? 0) + (MICRO - used);
  return out;
}

/**
 * Create an instance from a genome. `spawn` carries the cast context.
 * Child and fused instances are created by the engine through `deriveInstance`.
 */
export function createInstance(genome, spawn) {
  const {
    id, castId = id, casterId = 'caster', ownerId = casterId, teamId = 'player', tick = 0,
    position = [0, 0, 0], direction = [0, 1], targetId = null, state = 'active'
  } = spawn;
  const b = genome.base;
  const dir = normalize2(direction[0], direction[1]);
  return {
    id,
    castId,
    abilityUid: genome.uid,
    genomeUid: genome.uid,
    state,
    bornTick: tick,
    position: [snap(position[0]), 0, snap(position[2])],
    origin: [snap(position[0]), 0, snap(position[2])],
    travelled: 0,
    rng: seedFrom(id, castId, genome.uid),
    control: {
      casterId, ownerId, teamId, phase: 'material', reversed: false,
      suppressedUntil: -1, lockedUntil: -1, cooldownLockUntil: tick + b.cooldownTicks
    },
    phenotype: {
      elemental: { composition: { [genome.element]: MICRO }, original: genome.element },
      delivery: genome.delivery,
      spatial: { radius: b.radius, length: b.length, topology: topologyOf(genome.delivery), branches: 0 },
      kinetic: { speed: b.speed, accel: 0, dir, curve: 'straight', curveRate: 0 },
      targeting: { mode: genome.delivery === 'projectile' ? 'aimed' : genome.delivery === 'aura' ? 'self' : 'area', targetId, turnRate: 0, acquireRadius: 0, allegiance: 'hostile' },
      effect: { damage: b.damage, heal: 0, statuses: [STATUS_OF[genome.element]], pulseEvery: genome.delivery === 'field' ? 15 : 0, displacement: 0 },
      temporal: { lifeTicks: b.lifeTicks, ageTicks: 0, maxLifeTicks: b.lifeTicks * 2 + 30, renewals: 0 },
      energetic: { energy: b.energy, potency: b.potency, stability: b.stability, resistance: b.resistance, absorbed: 0 }
    },
    mutations: { count: 0, applied: {}, cooldowns: {}, history: [], pending: [] },
    accounting: { damageDealt: 0, healDealt: 0, hits: 0, kills: 0 },
    presentation: { form: genome.delivery, morph: null, palette: genome.element, residue: null }
  };
}

export function topologyOf(delivery) {
  return { projectile: 'point', beam: 'line', pulse: 'ring', field: 'disc', tether: 'line', construct: 'lattice', summon: 'point', aura: 'disc' }[delivery];
}

/** Deep copy for snapshots and isolation tests. */
export function cloneInstance(instance) {
  return structuredClone(instance);
}

/** Footprint used for overlap tests: disc or capsule on the floor. */
export function footprintOf(instance) {
  const p = instance.phenotype;
  const [x, , z] = instance.position;
  const r = Math.max(0.2, p.spatial.radius);
  if ((p.delivery === 'beam' || p.delivery === 'tether') && p.spatial.length > 0) {
    const [dx, dz] = p.kinetic.dir;
    const o = instance.origin;
    return { kind: 'capsule', ax: o[0], az: o[2], bx: snap(o[0] + dx * p.spatial.length), bz: snap(o[2] + dz * p.spatial.length), r };
  }
  if (p.spatial.topology === 'front') {
    const [dx, dz] = p.kinetic.dir;
    const half = p.spatial.length / 2;
    return { kind: 'capsule', ax: snap(x - dz * half), az: snap(z + dx * half), bx: snap(x + dz * half), bz: snap(z - dx * half), r };
  }
  return { kind: 'disc', x, z, r };
}

export function isLive(instance) {
  return instance.state !== 'terminated';
}

export const POTENCY_ONE = MILLI;
