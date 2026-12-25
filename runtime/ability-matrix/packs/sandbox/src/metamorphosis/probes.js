/**
 * One gameplay probe per signature modifier: the smallest arena set-up in
 * which the modifier's trigger occurs, run in the real UCSM + Genesis +
 * Catalyst simulation. Used by the tests (every signature must fire, and must
 * be stopped by universal suppression and by its own declared counterplay)
 * and by the Lab's "probe" button.
 *
 * Carriers are real shipped castables whenever one exists for the element and
 * delivery; otherwise a synthetic genome is registered and the result says so.
 */
import { createSimulation } from './simulation.js';
import { syntheticGenome } from './genome.js';
import { MUTATION_GRAPH } from './graph.js';
import { MICRO } from './schema.js';

const P = (x, z) => [x, 0, z];
const AHEAD = [0, 1];
const BACK = [0, -1];

/** World set-ups (Genesis deposits) reused by several probes. */
const WET = [{ element: 'water', position: P(0, 3), radius: 3 }, { element: 'water', position: P(0, 7), radius: 3 }];
const CONDUCTIVE = [...WET, { element: 'storm', position: P(0, 3), radius: 3 }, { element: 'storm', position: P(0, 7), radius: 3 }];
const SCORCHED = [{ element: 'fire', position: P(0, 3), radius: 3 }, { element: 'fire', position: P(0, 6), radius: 3 }];

/**
 * carrier: the instance that carries the modifier (owner 'caster').
 * other:   a second instance (owner 'ally' or 'rival') it meets.
 * reaction: a real Catalyst reaction [first, second] at a position on a tick.
 * counter: how the modifier's declared counterplay is enacted for the
 *          counterplay test: world (replacement Genesis set-up), reaction
 *          (replacement pair, or null for none), resistance (on the other
 *          cast), otherDelay (the casts never meet), interruptAt (cancel the
 *          cast), chargeSuppress (suppress during a delayed charge), blockSight,
 *          invulnerable (targets). Omitted for 'suppress' mechanisms.
 */
export const PROBES = Object.freeze({
  'fire/ignition-front': { carrier: { element: 'fire', deliveries: ['projectile'] }, ticks: 20, counter: { world: WET } },
  'fire/fuel-draft': { carrier: { element: 'fire', deliveries: ['field', 'projectile'], position: P(0, 5) }, reaction: { pair: ['fire', 'nature'], position: P(0, 5), tick: 2 }, ticks: 12, counter: { reaction: ['frost', 'fire'] } },
  'frost/rime-dendrite': { carrier: { element: 'frost', deliveries: ['projectile', 'pulse'] }, ticks: 45 },
  'frost/hygroscopic-bloom': { carrier: { element: 'frost', deliveries: ['field', 'construct'], position: P(0, 5) }, world: WET, ticks: 20, counter: { world: SCORCHED } },
  'storm/arc-relay': { carrier: { element: 'storm', deliveries: ['projectile', 'beam'] }, ticks: 15 },
  'storm/leader-fork': { carrier: { element: 'storm', deliveries: ['projectile', 'pulse'] }, world: CONDUCTIVE, ticks: 15, counter: { world: [] } },
  'water/undertow-recall': { carrier: { element: 'water', deliveries: ['projectile', 'pulse'], direction: [1, 0] }, ticks: 60, counter: { interruptAt: 5 } },
  'water/confluence': { carrier: { element: 'water', deliveries: ['projectile'] }, other: { owner: 'ally', element: 'frost', deliveries: ['projectile'] }, ticks: 6, counter: { otherDelay: 40 } },
  'earth/ballast-roll': { carrier: { element: 'earth', deliveries: ['projectile', 'pulse'] }, ticks: 12 },
  'earth/mudslide': { carrier: { element: 'earth', deliveries: ['projectile', 'pulse'] }, world: WET, ticks: 15, counter: { world: [] } },
  'crystal/facet-split': { carrier: { element: 'crystal', deliveries: ['projectile'] }, ticks: 45 },
  'crystal/harmonic-lattice': { carrier: { element: 'crystal', deliveries: ['projectile', 'field'] }, other: { owner: 'ally', element: 'sound', deliveries: ['projectile', 'field', 'pulse'] }, ticks: 6 },
  'wind/shear-vortex': { carrier: { element: 'wind', deliveries: ['projectile', 'pulse'] }, ticks: 10 },
  'wind/carrier-current': { carrier: { element: 'wind', deliveries: ['projectile', 'beam'] }, world: SCORCHED, ticks: 15, counter: { world: [] } },
  'sound/standing-wave': { carrier: { element: 'sound', deliveries: ['projectile', 'beam'] }, ticks: 45 },
  'sound/echo-choir': { carrier: { element: 'sound', deliveries: ['projectile', 'field', 'beam'] }, ticks: 12, counter: { world: [{ element: 'earth', position: P(0, 2), radius: 4, adjustment: { channel: 'integrity', delta: -1 } }] } },
  'nature/rootbound-anchor': { carrier: { element: 'nature', deliveries: ['projectile', 'construct'] }, world: WET, ticks: 20, counter: { world: SCORCHED } },
  'nature/symbiosis': { carrier: { element: 'nature', deliveries: ['projectile', 'field'] }, other: { owner: 'ally', element: 'water', deliveries: ['projectile', 'field'] }, ticks: 6, counter: { otherDelay: 40 } },
  'poison/corrosive-decay': { carrier: { element: 'poison', deliveries: ['field', 'pulse', 'projectile'], position: P(0, 5) }, ticks: 30 },
  'poison/miasma': { carrier: { element: 'poison', deliveries: ['field', 'projectile'], position: P(0, 5) }, reaction: { pair: ['wind', 'poison'], position: P(0, 5), tick: 2 }, ticks: 12, counter: { reaction: null } },
  'light/sightline-lock': { carrier: { element: 'light', deliveries: ['projectile', 'pulse'], direction: [0.6, 0.8] }, ticks: 10, counter: { blockSight: true } },
  'light/lens-focus': { carrier: { element: 'light', deliveries: ['beam', 'projectile'], position: P(0, 4) }, reaction: { pair: ['water', 'light'], position: P(0, 5), tick: 2 }, ticks: 10, counter: { reaction: null } },
  'holy/consecration-chorus': { carrier: { element: 'holy', deliveries: ['field', 'construct', 'pulse'], position: P(0, 4) }, other: { owner: 'ally', element: 'light', deliveries: ['projectile'], position: P(0, 1) }, ticks: 12 },
  'holy/absolution': { carrier: { element: 'holy', deliveries: ['field', 'construct', 'beam'], position: P(0, 7) }, other: { owner: 'rival', element: 'shadow', deliveries: ['projectile', 'pulse'], position: P(0, 12), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'cosmic/orbital-capture': { carrier: { element: 'cosmic', deliveries: ['projectile', 'pulse'], direction: [1, 0] }, ticks: 50 },
  'cosmic/stellar-ignition': { carrier: { element: 'cosmic', deliveries: ['field', 'projectile', 'beam'], position: P(0, 5) }, reaction: { pair: ['cosmic', 'gravity'], position: P(0, 5), tick: 2 }, ticks: 32, counter: { chargeSuppress: true } },
  'gravity/lensing-topology': { carrier: { element: 'gravity', deliveries: ['field', 'construct', 'pulse'], position: P(0, 5) }, ticks: 16 },
  'gravity/accretion-merge': { carrier: { element: 'gravity', deliveries: ['projectile', 'field'] }, other: { owner: 'ally', element: 'fire', deliveries: ['projectile'] }, ticks: 6, counter: { otherDelay: 40 } },
  'shadow/umbral-slip': { carrier: { element: 'shadow', deliveries: ['projectile', 'pulse'] }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 20 },
  'shadow/umbral-siphon': { carrier: { element: 'shadow', deliveries: ['projectile', 'field'] }, other: { owner: 'rival', element: 'light', deliveries: ['projectile'], position: P(0, 6), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'void/hollow-conversion': { carrier: { element: 'void', deliveries: ['field', 'projectile'], position: P(0, 7) }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'void/entropic-sink': { carrier: { element: 'void', deliveries: ['field', 'construct'], position: P(0, 7) }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'blood/sanguine-apotheosis': { carrier: { element: 'blood', deliveries: ['field', 'pulse', 'beam'], position: P(0, 8) }, ticks: 50, counter: { chargeSuppress: true } },
  'blood/hemophage': { carrier: { element: 'blood', deliveries: ['projectile', 'field', 'pulse'] }, ticks: 30, counter: { invulnerable: true } },
  'arcane/rune-amplifier': { carrier: { element: 'arcane', deliveries: ['field', 'construct', 'aura'], position: P(0, 4) }, other: { owner: 'ally', element: 'fire', deliveries: ['projectile'], position: P(0, 1) }, ticks: 12 },
  'arcane/spell-weave': { carrier: { element: 'arcane', deliveries: ['field', 'projectile'], position: P(0, 5) }, reaction: { pair: ['water', 'nature'], position: P(0, 5), tick: 2 }, ticks: 10, counter: { reaction: null } },
  'illusion/mirror-decoys': { carrier: { element: 'illusion', deliveries: ['projectile', 'pulse'] }, ticks: 10 },
  'illusion/misdirection': { carrier: { element: 'illusion', deliveries: ['field', 'projectile'], position: P(0, 7) }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'time/rewind-loop': { carrier: { element: 'time', deliveries: ['projectile', 'pulse', 'field'] }, ticks: 60, counter: { interruptAt: 3 } },
  'time/temporal-decay': { carrier: { element: 'time', deliveries: ['field', 'construct'], position: P(0, 7) }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 20, counter: { resistance: 1000 } },
  'motion/terminal-velocity': { carrier: { element: 'motion', deliveries: ['projectile', 'pulse'], uid: 'codex/vectorlance', direction: [1, 0] }, ticks: 30 },
  'motion/ricochet': { carrier: { element: 'motion', deliveries: ['projectile', 'pulse'] }, other: { owner: 'ally', element: 'earth', deliveries: ['field'], position: P(0, 4) }, ticks: 15 },
  'tech/smart-seeker': { carrier: { element: 'tech', deliveries: ['projectile', 'pulse'], direction: [0.6, 0.8] }, ticks: 8, counter: { blockSight: true } },
  'tech/drone-fabrication': { carrier: { element: 'tech', deliveries: ['projectile', 'field', 'beam'] }, world: CONDUCTIVE, ticks: 15, counter: { world: [] } },
  'force/kinetic-bulwark': { carrier: { element: 'force', deliveries: ['projectile', 'pulse'], direction: [1, 0] }, ticks: 50 },
  'force/overpressure': { carrier: { element: 'force', deliveries: ['field', 'construct', 'projectile'], position: P(0, 7) }, other: { owner: 'rival', element: 'fire', deliveries: ['projectile'], position: P(0, 12), direction: BACK }, ticks: 30, counter: { chargeSuppress: true } }
});

/** The first live, non-cinematic shipped castable with this element and one of these deliveries. */
export function pickCastable(registry, element, deliveries) {
  for (const d of deliveries) {
    const g = [...registry.values()].filter(x => x.element === element && x.delivery === d && x.runtime === 'live').sort((a, b) => (a.uid < b.uid ? -1 : 1))[0];
    if (g) return g;
  }
  return null;
}

function carrierUid(sim, registry, element, deliveries, preferred = null) {
  const g = (preferred && registry.get(preferred)) || pickCastable(registry, element, deliveries);
  if (g) return { uid: g.uid, synthetic: false, delivery: g.delivery };
  const delivery = deliveries[0];
  const uid = sim.register(syntheticGenome({ uid: `lab/${element}-${delivery}`, element, delivery }));
  return { uid, synthetic: true, delivery };
}

/**
 * Run one probe.
 * @param {string} id signature id
 * @param {object} o
 * @param {'suppress'|'counterplay'|null} [o.mode] apply universal suppression or the declared counterplay
 */
export function runProbe(id, { registry, seed = 7, mode = null, graph = MUTATION_GRAPH, probe = PROBES[id] } = {}) {
  const def = graph.lookup(id);
  if (!probe || !def) throw new Error('No probe for ' + id);
  const sim = createSimulation({ genomes: registry, seed });
  // A private graph (e.g. a draft being scored) replaces the live one for this run.
  if (graph !== MUTATION_GRAPH) sim.engine.graph = graph;
  // Counterplay: the probe's `counter` enacts the modifier's declared counterplay
  // text; with no `counter`, a 'suppress' mechanism is enacted as suppression.
  const counter = mode === 'counterplay' ? (probe.counter ?? (def.counterplay.mechanism === 'suppress' ? { suppress: true } : null)) : {};
  if (counter === null) throw new Error(`${id} declares ${def.counterplay.mechanism} counterplay but its probe does not enact it`);
  for (const w of counter.world ?? probe.world ?? []) sim.seedWorld(w.element, w.position, { radius: w.radius ?? 2.5, intensity: w.intensity ?? 1.5, adjustment: w.adjustment ?? null });
  if (counter.blockSight) sim.engine.ports.lineOfSight = () => false;
  if (counter.invulnerable) for (const e of sim.manager.entities.values()) if (e.teamId !== 'player') e.invulnerable = true;
  sim.engine.arm('caster', [id]);
  const carrier = carrierUid(sim, registry, probe.carrier.element, probe.carrier.deliveries, probe.carrier.uid);
  const carrierId = sim.cast(carrier.uid, { castId: 'probe', position: probe.carrier.position, direction: probe.carrier.direction ?? AHEAD });
  let otherInfo = null;
  const castOther = () => {
    const o = probe.other;
    otherInfo = carrierUid(sim, registry, o.element, o.deliveries);
    const oid = sim.cast(otherInfo.uid, { castId: 'other', ownerId: o.owner, position: o.position ?? P(0.3, 0.4), direction: o.direction ?? AHEAD });
    if (counter.resistance && oid) sim.engine.instances.get(oid).phenotype.energetic.resistance = counter.resistance;
  };
  if (probe.other && !counter.otherDelay) castOther();
  if (mode === 'suppress' || counter.suppress) sim.engine.suppress(carrierId, 999);
  const reaction = counter.reaction === undefined ? probe.reaction?.pair : counter.reaction;
  for (let t = 1; t <= probe.ticks; t++) {
    if (reaction && t === probe.reaction.tick) sim.react(reaction[0], reaction[1], probe.reaction.position);
    if (probe.other && counter.otherDelay === t) castOther();
    if (counter.interruptAt === t) sim.engine.cancel('probe', 'interrupted');
    if (counter.chargeSuppress) for (const p of sim.engine.pending) if (p.defId === id) sim.engine.suppress(p.subjectId, 4);
    sim.tick();
  }
  const log = sim.engine.log.filter(l => l.mutationId === id);
  const successes = log.filter(l => l.status === 'success' || l.status === 'partial');
  return {
    id, mode, carrier, other: otherInfo, success: successes.length > 0, successes, log, stats: sim.engine.stats, sim,
    hashes: sim.hashes()
  };
}

// Keep the loadout shown by the arena picker identical to the probe's carrier.
export function probeCarrier(registry, carrier) {
  return registry.get(carrier.uid)?.uid ??
    pickCastable(registry, carrier.element, carrier.deliveries)?.uid;
}
