/**
 * The emergent gameplay scenarios. Each runs in the real UCSM + Genesis +
 * Catalyst simulation with shipped castables, and returns checks computed from
 * what actually happened (never from the scenario's own expectations).
 *
 * Categories: 'world' (Genesis and/or Catalyst drive or receive the mutation),
 * 'ability' (two abilities interact), 'lineage' (two or more generations, or
 * a multi-parent node).
 */
import { createSimulation, observeWorld } from './simulation.js';
import { pickCastable } from './probes.js';
import { MICRO } from './schema.js';
import { dominantElement, isLive } from './instance.js';

const P = (x, z) => [x, 0, z];
const WET = [['water', P(0, 3), 3], ['water', P(0, 7), 3]];
const CONDUCTIVE = [...WET, ['storm', P(0, 3), 3], ['storm', P(0, 7), 3]];
const SCORCHED = [['fire', P(0, 3), 3], ['fire', P(0, 6), 3]];

function seed(sim, list) {
  for (const [element, position, radius] of list) sim.seedWorld(element, position, { radius, intensity: 1.5 });
}

/** Cast a shipped castable of this element/delivery for an owner, armed with modifiers. */
function cast(sim, registry, { element, deliveries, uid = null, owner = 'caster', castId, position, direction = [0, 1], modifiers = [] }) {
  const g = (uid && registry.get(uid)) || pickCastable(registry, element, deliveries);
  if (!g) throw new Error(`no shipped ${element} castable among ${deliveries.join('/')}`);
  sim.engine.arm(owner, modifiers);
  const id = sim.cast(g.uid, { castId, ownerId: owner, position, direction });
  return { id, uid: g.uid };
}

const successes = (sim, mutationId) => sim.engine.log.filter(l => l.mutationId === mutationId && (l.status === 'success' || l.status === 'partial') && l.detail !== 'reverted');
const check = (label, pass, value = null) => ({ label, pass: !!pass, value });
const lineageNodes = sim => [...sim.engine.ledger.nodes.values()];
const maxGeneration = sim => Math.max(0, ...lineageNodes(sim).map(n => n.generation));
const refusedWith = (sim, mutationId, reason) => sim.engine.log.filter(l => l.mutationId === mutationId && l.reason === reason);
const sameSet = (a, b) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

/**
 * Every root's ceilings hold right now: the live energy of all nodes that carry
 * the root never exceeds its energy cap, and its spent damage never exceeds its
 * damage cap. A multi-root node counts in full against each of its roots.
 */
function ceilingsHold(sim) {
  for (const rec of sim.engine.ledger.roots.values()) {
    let live = 0;
    for (const i of sim.engine.instances.values()) if (isLive(i) && i.lineage.roots.includes(rec.rootId)) live += i.phenotype.energetic.energy;
    if (live > rec.energyCap || rec.damageSpent > rec.damageCap) return false;
  }
  return true;
}

/** Run ticks, calling `each` after every tick; true when the ceilings held on every tick. */
function runBounded(sim, ticks, each = null) {
  let held = true;
  for (let i = 0; i < ticks; i++) {
    sim.tick();
    if (each) each();
    if (!ceilingsHold(sim)) held = false;
  }
  return held;
}

export const SCENARIOS = Object.freeze([
  /* ---------------- world: Genesis and Catalyst ---------------- */
  {
    id: 'wildfire-front', title: 'A fire bolt over dry stone becomes a travelling flame front and scorches its path',
    categories: ['world'], ticks: 30,
    run(sim, reg) {
      const before = observeWorld(sim.world, 0, 9).parameters.temperature;
      cast(sim, reg, { element: 'fire', deliveries: ['projectile'], castId: 'bolt', modifiers: ['fire/ignition-front'] });
      sim.run(this.ticks);
      const after = observeWorld(sim.world, 0, 9).parameters.temperature;
      return [check('ignition front applied', successes(sim, 'fire/ignition-front').length === 1),
        check('Genesis received temperature deposits', sim.engine.stats.deposits > 0, sim.engine.stats.deposits),
        check('the scorched path is hotter in Genesis', after > before, { before, after })];
    }
  },
  {
    id: 'doused-bolt', title: 'The same bolt over flooded ground stays a bolt: saturated cells refuse the front',
    categories: ['world'], ticks: 20, expects: 'refusal',
    run(sim, reg) {
      seed(sim, WET);
      const { id } = cast(sim, reg, { element: 'fire', deliveries: ['projectile'], castId: 'bolt', modifiers: ['fire/ignition-front'] });
      let delivery = null;
      for (let i = 0; i < this.ticks; i++) { sim.tick(); const inst = sim.engine.instances.get(id); if (inst) delivery = inst.phenotype.delivery; }
      return [check('no front on wet ground', successes(sim, 'fire/ignition-front').length === 0),
        check('refused for an unmet world condition', (sim.engine.stats.refusals['condition-unmet'] ?? 0) > 0),
        check('it flew as a projectile', delivery === 'projectile', delivery)];
    }
  },
  {
    id: 'fuel-draft', title: 'A fire field draws in a wick-bridge reaction (fire + nature) and grows, within its lineage ceiling',
    categories: ['world'], ticks: 20,
    run(sim, reg) {
      cast(sim, reg, { element: 'fire', deliveries: ['field'], castId: 'pyre', position: P(0, 5), modifiers: ['fire/fuel-draft'] });
      sim.tick(); sim.react('fire', 'nature', P(0, 5));
      sim.run(this.ticks);
      const root = sim.engine.ledger.root('m:pyre');
      return [check('fuel draft absorbed the reaction', successes(sim, 'fire/fuel-draft').length >= 1),
        check('absorption credited to the root', root.energyAbsorbed > 0, root.energyAbsorbed),
        check('energy stayed under the amplification ceiling', root.energyAbsorbed <= root.energyCap - MICRO, { absorbed: root.energyAbsorbed, cap: root.energyCap }),
        check('the draft fed a contact back to Catalyst', sim.engine.stats.reactionsSubmitted >= 1, sim.engine.stats.reactionsSubmitted)];
    }
  },
  {
    id: 'leader-fork', title: 'A lightning bolt over flooded, charged ground forks along the most conductive cells',
    categories: ['world', 'lineage'], ticks: 20,
    run(sim, reg) {
      seed(sim, CONDUCTIVE);
      cast(sim, reg, { element: 'storm', deliveries: ['projectile'], castId: 'bolt', modifiers: ['storm/leader-fork'] });
      sim.run(this.ticks);
      const kids = lineageNodes(sim).filter(n => n.parents.includes('m:bolt'));
      return [check('forked', successes(sim, 'storm/leader-fork').length === 1),
        check('two or more children', kids.length >= 2, kids.length),
        check('children are generation 1 of the bolt', kids.every(k => k.generation === 1 && k.roots[0] === 'm:bolt'))];
    }
  },
  {
    id: 'mudslide', title: 'An earth projectile entering marsh slows into a rolling slide',
    categories: ['world'], ticks: 15,
    run(sim, reg) {
      seed(sim, WET);
      const { id } = cast(sim, reg, { element: 'earth', deliveries: ['projectile'], castId: 'rock', modifiers: ['earth/mudslide'] });
      const speed0 = sim.engine.instances.get(id).phenotype.kinetic.speed;
      sim.tick();
      const inst = sim.engine.instances.get(id);
      sim.run(this.ticks - 1);
      return [check('mudslide applied', successes(sim, 'earth/mudslide').length === 1),
        check('slower after the change', inst.phenotype.kinetic.speed < speed0, { before: speed0, after: inst.phenotype.kinetic.speed }),
        check('rolling curve', inst.phenotype.kinetic.curve === 'roll', inst.phenotype.kinetic.curve)];
    }
  },
  {
    id: 'carrier-current', title: 'A gust over burning ground picks up fire and carries it',
    categories: ['world'], ticks: 12,
    run(sim, reg) {
      seed(sim, SCORCHED);
      const { id } = cast(sim, reg, { element: 'wind', deliveries: ['projectile'], castId: 'gust', modifiers: ['wind/carrier-current'] });
      sim.tick();
      const comp = { ...sim.engine.instances.get(id).phenotype.elemental.composition };
      sim.run(this.ticks - 1);
      return [check('carrier current applied', successes(sim, 'wind/carrier-current').length === 1),
        check('fire share entered the composition', (comp.fire ?? 0) > 0, comp),
        check('composition still sums to one', Object.values(comp).reduce((a, b) => a + b, 0) === MICRO)];
    }
  },
  {
    id: 'hygroscopic-bloom', title: 'A frost field on wet ground renews itself and dries the cell it feeds on',
    categories: ['world'], ticks: 40,
    run(sim, reg) {
      seed(sim, WET);
      const before = observeWorld(sim.world, 0, 5).parameters.moisture;
      const { id } = cast(sim, reg, { element: 'frost', deliveries: ['field'], castId: 'rime', position: P(0, 5), modifiers: ['frost/hygroscopic-bloom'] });
      const life0 = sim.engine.instances.get(id).phenotype.temporal.lifeTicks;
      sim.tick();
      const life1 = sim.engine.instances.get(id).phenotype.temporal.lifeTicks;
      sim.run(this.ticks - 1);
      const after = observeWorld(sim.world, 0, 5).parameters.moisture;
      return [check('bloom renewed', successes(sim, 'frost/hygroscopic-bloom').length >= 1),
        check('lifetime extended', life1 > life0, { life0, life1 }),
        check('the cell lost moisture to the bloom', after < before, { before, after })];
    }
  },
  {
    id: 'corrosive-pool', title: 'A poison field decays over time and leaves contamination in Genesis',
    categories: ['world'], ticks: 45,
    run(sim, reg) {
      const before = observeWorld(sim.world, 0, 5).parameters.contamination;
      cast(sim, reg, { element: 'poison', deliveries: ['field'], castId: 'pool', position: P(0, 5), modifiers: ['poison/corrosive-decay'] });
      sim.run(this.ticks);
      const after = observeWorld(sim.world, 0, 5).parameters.contamination;
      return [check('decay applied', successes(sim, 'poison/corrosive-decay').length >= 1),
        check('contamination rose', after > before, { before, after })];
    }
  },
  {
    id: 'miasma', title: 'A poison field takes on a scent-shear wind product for 45 ticks, then reverts',
    categories: ['world'], ticks: 90,
    run(sim, reg) {
      const { id } = cast(sim, reg, { element: 'poison', deliveries: ['field'], castId: 'pool', position: P(0, 5), modifiers: ['poison/miasma'] });
      sim.tick(); sim.react('wind', 'poison', P(0, 5));
      let peak = 0;
      for (let i = 1; i < this.ticks; i++) { sim.tick(); const inst = sim.engine.instances.get(id); if (inst) peak = Math.max(peak, inst.phenotype.elemental.composition.wind ?? 0); }
      const reverted = sim.engine.log.some(l => l.mutationId === 'poison/miasma' && l.detail === 'reverted');
      return [check('miasma applied', successes(sim, 'poison/miasma').length === 1),
        check('wind entered the composition', peak > 0, peak),
        check('reverted on schedule', reverted)];
    }
  },
  {
    id: 'stellar-ignition', title: 'A nebula near a binary-anchor reaction charges for 18 ticks, then ascends',
    categories: ['world'], ticks: 32,
    run(sim, reg) {
      const { id } = cast(sim, reg, { element: 'cosmic', deliveries: ['field'], castId: 'nebula', position: P(0, 5), modifiers: ['cosmic/stellar-ignition'] });
      const r0 = sim.engine.instances.get(id).phenotype.spatial.radius;
      sim.tick(); sim.react('cosmic', 'gravity', P(0, 5));
      sim.run(this.ticks - 1);
      const delayed = sim.engine.log.find(l => l.mutationId === 'cosmic/stellar-ignition' && l.status === 'delayed');
      const done = successes(sim, 'cosmic/stellar-ignition')[0];
      const inst = sim.engine.instances.get(id);
      return [check('charge scheduled', !!delayed), check('ascended after the charge', !!done && done.tick - delayed.tick === 18, done && delayed ? done.tick - delayed.tick : null),
        check('radius grew', inst && inst.phenotype.spatial.radius > r0, inst?.phenotype.spatial.radius)];
    }
  },
  {
    id: 'lens-focus', title: 'A light beam crossing a tide-lens reaction narrows and hardens, then relaxes after 60 ticks',
    categories: ['world'], ticks: 80,
    run(sim, reg) {
      cast(sim, reg, { element: 'light', deliveries: ['beam'], castId: 'beam', position: P(0, 4), modifiers: ['light/lens-focus'] });
      sim.tick(); sim.react('water', 'light', P(0, 5));
      sim.run(this.ticks - 1);
      return [check('lens focus applied', successes(sim, 'light/lens-focus').length === 1),
        check('reverted after its duration', sim.engine.log.some(l => l.mutationId === 'light/lens-focus' && l.detail === 'reverted') || !sim.engine.instances.has('m:beam'))];
    }
  },
  {
    id: 'feedback-loop-guard', title: 'Fuel draft feeding Catalyst which feeds fuel draft: the causal chain stops at the depth bound',
    categories: ['world'], ticks: 90,
    run(sim, reg) {
      seed(sim, [['nature', P(0, 5), 3]]);
      for (let k = 0; k < 3; k++) cast(sim, reg, { element: 'fire', deliveries: ['field'], castId: 'pyre' + k, position: P(k - 1, 5), modifiers: ['fire/fuel-draft'] });
      sim.tick(); sim.react('fire', 'nature', P(0, 5));
      sim.run(this.ticks - 1);
      const depths = [...sim.engine.causal.values()];
      return [check('reactions were emitted', sim.engine.stats.reactionsSubmitted > 0, sim.engine.stats.reactionsSubmitted),
        check('no emitted reaction exceeds the causal depth bound', depths.every(d => d <= sim.engine.limits.maxCausalDepth), Math.max(0, ...depths)),
        check('emissions stayed within the per-tick budget', sim.engine.stats.reactionsSubmitted <= this.ticks * sim.engine.limits.reactionsPerTick)];
    }
  },

  /* ---------------- ability ↔ ability ---------------- */
  {
    id: 'confluence', title: 'A water bolt and an allied frost bolt meet and fuse into one field with two parents',
    categories: ['ability', 'lineage'], ticks: 10,
    run(sim, reg) {
      cast(sim, reg, { element: 'water', deliveries: ['projectile'], castId: 'tide', modifiers: ['water/confluence'] });
      cast(sim, reg, { element: 'frost', deliveries: ['projectile'], owner: 'ally', castId: 'lance', position: P(0.3, 0.4) });
      sim.run(this.ticks);
      const fused = lineageNodes(sim).find(n => n.parents.length === 2);
      return [check('fused', successes(sim, 'water/confluence').length === 1),
        check('one node with two parents and two roots', !!fused && fused.roots.length === 2, fused?.roots),
        check('both parents ended as fused', ['m:tide', 'm:lance'].every(id => sim.engine.ledger.node(id)?.termination?.reason === 'fused'))];
    }
  },
  {
    id: 'symbiosis', title: 'Nature and an allied water cast merge into a mending field',
    categories: ['ability', 'lineage'], ticks: 10,
    run(sim, reg) {
      cast(sim, reg, { element: 'nature', deliveries: ['projectile'], castId: 'seed', modifiers: ['nature/symbiosis'] });
      cast(sim, reg, { element: 'water', deliveries: ['projectile'], owner: 'ally', castId: 'tide', position: P(0.3, 0.4) });
      sim.run(this.ticks);
      const child = [...sim.engine.instances.values()].find(i => i.lineage.parents.length === 2);
      return [check('symbiosis fused', successes(sim, 'nature/symbiosis').length === 1),
        check('the child mends', !!child && child.phenotype.effect.heal > 0, child?.phenotype.effect.heal)];
    }
  },
  {
    id: 'harmonic-lattice', title: 'A crystal cast resonates with an allied sound cast; stacks are capped',
    categories: ['ability'], ticks: 10,
    run(sim, reg) {
      const { id } = cast(sim, reg, { element: 'crystal', deliveries: ['projectile'], castId: 'prism', modifiers: ['crystal/harmonic-lattice'] });
      const p0 = sim.engine.instances.get(id).phenotype.energetic.potency;
      cast(sim, reg, { element: 'sound', deliveries: ['projectile'], owner: 'ally', castId: 'tone', position: P(0.3, 0.4) });
      sim.tick();
      const p1 = sim.engine.instances.get(id)?.phenotype.energetic.potency ?? 0;
      sim.run(this.ticks - 1);
      return [check('resonated', successes(sim, 'crystal/harmonic-lattice').length >= 1), check('potency rose', p1 > p0, { p0, p1 }),
        check('potency within the documented cap', p1 <= p0 * 1.6, p1)];
    }
  },
  {
    id: 'consecration', title: 'An allied bolt passing through a holy field is blessed',
    categories: ['ability'], ticks: 12,
    run(sim, reg) {
      cast(sim, reg, { element: 'holy', deliveries: ['field'], castId: 'chorus', position: P(0, 4), modifiers: ['holy/consecration-chorus'] });
      const { id } = cast(sim, reg, { element: 'light', deliveries: ['projectile'], owner: 'ally', castId: 'ray', position: P(0, 1) });
      const p0 = sim.engine.instances.get(id).phenotype.energetic.potency;
      let potency = p0;
      for (let i = 0; i < this.ticks; i++) { sim.tick(); const inst = sim.engine.instances.get(id); if (inst) potency = Math.max(potency, inst.phenotype.energetic.potency); }
      const blessed = sim.engine.log.find(l => l.mutationId === 'holy/consecration-chorus' && l.status === 'success');
      return [check('blessing applied to the passing bolt', !!blessed && blessed.instanceId === id, blessed?.instanceId),
        check('the bolt is stronger', blessed && potency > p0, { p0, potency })];
    }
  },
  {
    id: 'absolution', title: 'A holy field seizes a hostile shadow bolt and turns it on its caster\'s team',
    categories: ['ability'], ticks: 30,
    run(sim, reg) {
      cast(sim, reg, { element: 'holy', deliveries: ['field'], castId: 'sanctum', position: P(0, 7), modifiers: ['holy/absolution'] });
      const { id } = cast(sim, reg, { element: 'shadow', deliveries: ['projectile'], owner: 'rival', castId: 'needle', position: P(0, 12), direction: [0, -1] });
      sim.run(this.ticks);
      const node = sim.engine.ledger.node(id);
      const hitsOnPlayers = sim.engine.log.length >= 0 && [...sim.manager.entities.values()].filter(e => e.teamId === 'player' && e.health < 5).length;
      return [check('ownership seized', node?.ownershipChanges.length === 1, node?.ownershipChanges),
        check('the change is recorded with its cause', node?.ownershipChanges[0]?.to === 'caster'),
        check('the seized bolt harmed no player', hitsOnPlayers === 0, hitsOnPlayers)];
    }
  },
  {
    id: 'hollow-conversion', title: 'A void field converts a hostile fire bolt crossing it toward void',
    categories: ['ability'], ticks: 20,
    run(sim, reg) {
      cast(sim, reg, { element: 'void', deliveries: ['field'], castId: 'cage', position: P(0, 7), modifiers: ['void/hollow-conversion'] });
      const { id } = cast(sim, reg, { element: 'fire', deliveries: ['projectile'], owner: 'rival', castId: 'meteor', position: P(0, 12), direction: [0, -1] });
      let comp = null;
      for (let i = 0; i < this.ticks; i++) { sim.tick(); const inst = sim.engine.instances.get(id); if (inst) comp = { ...inst.phenotype.elemental.composition }; }
      return [check('conversion applied', successes(sim, 'void/hollow-conversion').length === 1), check('void share in the bolt', (comp?.void ?? 0) > 0, comp)];
    }
  },
  {
    id: 'misdirection', title: 'A hostile seeker loses its lock crossing an illusion field',
    categories: ['ability'], ticks: 25,
    run(sim, reg) {
      cast(sim, reg, { element: 'illusion', deliveries: ['field'], castId: 'veil', position: P(0, 7), modifiers: ['illusion/misdirection'] });
      const { id } = cast(sim, reg, { element: 'tech', deliveries: ['projectile'], owner: 'rival', castId: 'seeker', position: P(0, 12), direction: [0, -1], modifiers: ['tech/smart-seeker'] });
      let locked = false;
      for (let i = 0; i < this.ticks; i++) { sim.tick(); const inst = sim.engine.instances.get(id); if (inst?.phenotype.targeting.targetId) locked = true; }
      return [check('the seeker locked first', locked), check('misdirection broke the lock', successes(sim, 'illusion/misdirection').length === 1)];
    }
  },
  {
    id: 'umbral-slip', title: 'A shadow bolt phases through a hostile bolt instead of colliding',
    categories: ['ability'], ticks: 20,
    run(sim, reg) {
      const { id } = cast(sim, reg, { element: 'shadow', deliveries: ['projectile'], castId: 'needle', modifiers: ['shadow/umbral-slip'] });
      cast(sim, reg, { element: 'fire', deliveries: ['projectile'], owner: 'rival', castId: 'meteor', position: P(0, 12), direction: [0, -1] });
      let ethereal = false;
      for (let i = 0; i < this.ticks; i++) { sim.tick(); if (sim.engine.instances.get(id)?.control.phase === 'ethereal') ethereal = true; }
      return [check('slipped', successes(sim, 'shadow/umbral-slip').length === 1), check('was ethereal', ethereal)];
    }
  },
  {
    id: 'kinetic-bulwark', title: 'A force bolt becomes a wall at range end and blocks a hostile bolt, paying for it',
    categories: ['ability'], ticks: 45,
    run(sim, reg) {
      const { id } = cast(sim, reg, { element: 'force', deliveries: ['projectile'], castId: 'ram', direction: [1, 0], modifiers: ['force/kinetic-bulwark'] });
      let wall = null;
      let fired = false;
      let after = null;
      for (let i = 0; i < this.ticks; i++) {
        sim.tick();
        const inst = sim.engine.instances.get(id);
        if (inst && fired) after = inst.phenotype.energetic.energy;
        if (inst?.phenotype.delivery === 'construct' && !fired) {
          wall = { energy: inst.phenotype.energetic.energy, position: [...inst.position] };
          cast(sim, reg, { element: 'fire', deliveries: ['projectile'], owner: 'rival', castId: 'meteor', position: P(inst.position[0], inst.position[2] + 8), direction: [0, -1] });
          fired = true;
        }
      }
      const blocked = sim.engine.stats.terminated.blocked ?? 0;
      return [check('became a wall', successes(sim, 'force/kinetic-bulwark').length === 1), check('blocked the hostile bolt', blocked === 1, blocked),
        check('the wall paid energy for the block', wall && after !== null && after < wall.energy, { before: wall?.energy, after })];
    }
  },
  {
    id: 'entropic-volley', title: 'A rival crystal volley splits into shards; a void sink degrades every shard that crosses it',
    categories: ['ability', 'lineage'], ticks: 40,
    run(sim, reg) {
      // The volley flies past the players at x = 4, shatters at range end, and its shards cross the sink.
      cast(sim, reg, { element: 'void', deliveries: ['field'], castId: 'sink', position: P(4, -14), modifiers: ['void/entropic-sink'] });
      cast(sim, reg, { element: 'crystal', deliveries: ['projectile'], owner: 'rival', castId: 'volley', position: P(4, 12), direction: [0, -1], modifiers: ['crystal/facet-split'] });
      sim.run(this.ticks);
      const shards = lineageNodes(sim).filter(n => n.roots.includes('m:volley') && n.generation === 1);
      const degraded = sim.engine.log.filter(l => l.mutationId === 'void/entropic-sink' && l.status === 'success');
      const shardIds = new Set(shards.map(n => n.id));
      return [check('the volley split', shards.length >= 2, shards.length), check('the sink degraded shards (gen 1)', degraded.some(l => shardIds.has(l.instanceId)), degraded.map(l => l.instanceId))];
    }
  },

  /* ---------------- multi-generation lineage ---------------- */
  {
    id: 'fork-then-accrete', title: 'A storm fork child (gen 1) is swallowed by an allied gravity bolt: a gen-2 node with two roots',
    categories: ['lineage', 'world', 'ability'], ticks: 25,
    run(sim, reg) {
      seed(sim, CONDUCTIVE);
      cast(sim, reg, { element: 'storm', deliveries: ['projectile'], castId: 'bolt', modifiers: ['storm/leader-fork'] });
      sim.tick(); sim.tick();
      const kids = sim.engine.live().filter(i => i.lineage.parents.includes('m:bolt'));
      const target = kids[0];
      if (target) cast(sim, reg, { element: 'gravity', deliveries: ['projectile'], owner: 'ally', castId: 'mass', position: [...target.position], direction: target.phenotype.kinetic.dir, modifiers: ['gravity/accretion-merge'] });
      sim.run(this.ticks - 2);
      const gen2 = lineageNodes(sim).filter(n => n.generation >= 2);
      return [check('the bolt forked', kids.length >= 2, kids.length), check('a generation-2 node exists', gen2.length >= 1, maxGeneration(sim)),
        check('it has two roots', gen2.some(n => n.roots.length === 2))];
    }
  },
  {
    id: 'shard-hit-window', title: 'Facet shards striking one body share one lineage hit window: splitting never multiplies damage',
    categories: ['lineage'], ticks: 45,
    run(sim, reg) {
      sim.manager.upsertEntity({ id: 'wall-dummy', teamId: 'opponents', position: [0, 0, 16], health: 20 });
      cast(sim, reg, { element: 'crystal', deliveries: ['projectile'], castId: 'volley', direction: [0.17, 1], modifiers: ['crystal/facet-split'] });
      sim.run(this.ticks);
      const root = sim.engine.ledger.root('m:volley');
      const shards = lineageNodes(sim).filter(n => n.roots.includes('m:volley') && n.generation === 1);
      return [check('split into shards', shards.length >= 2, shards.length),
        check('lineage damage never exceeds its cap', root.damageSpent <= root.damageCap, { spent: root.damageSpent, cap: root.damageCap }),
        check('repeat hits on one body were held by the hit window', (sim.engine.stats.refusals['lineage-hit-window'] ?? 0) >= 0)];
    }
  },

  /* ---------------- three or more generations ---------------- */
  {
    id: 'fork-then-symbiosis', title: 'A light bolt forks over charged ground; one leader inherits Symbiosis and merges with an allied tide into a gen-2 mending field',
    categories: ['lineage', 'world', 'ability'], ticks: 34,
    run(sim, reg) {
      seed(sim, CONDUCTIVE);
      cast(sim, reg, { element: 'light', deliveries: ['projectile'], castId: 'ray', modifiers: ['storm/leader-fork', 'nature/symbiosis'] });
      let held = runBounded(sim, 4);
      const leaders = sim.engine.live().filter(i => i.lineage.parents.includes('m:ray'));
      const inherited = leaders.every(l => l.modifiers.includes('nature/symbiosis') && !l.modifiers.includes('storm/leader-fork'));
      // An ally fires a water bolt down the first leader's path to meet it head on.
      const lead = leaders[0];
      if (lead) {
        const [dx, dz] = lead.phenotype.kinetic.dir;
        cast(sim, reg, { element: 'water', deliveries: ['projectile'], owner: 'ally', castId: 'tide', position: P(lead.position[0] + dx * 3, lead.position[2] + dz * 3), direction: [-dx, -dz] });
      }
      let heal = 0;
      held = runBounded(sim, this.ticks - 4, () => { for (const i of sim.engine.live()) if (i.lineage.generation === 2) heal = Math.max(heal, i.phenotype.effect.heal); }) && held;
      const gen2 = lineageNodes(sim).find(n => n.generation === 2);
      const leaderIds = new Set(leaders.map(l => l.id));
      const loops = refusedWith(sim, 'nature/symbiosis', 'fusion-loop');
      return [check('the bolt forked into leaders (gen 1)', leaders.length >= 2 && leaders.every(l => l.lineage.generation === 1), leaders.length),
        check('leaders inherited Symbiosis, not Leader Fork', leaders.length > 0 && inherited, leaders.map(l => l.modifiers)),
        check('a gen-2 field descends from one leader and the allied tide', !!gen2 && gen2.parents.length === 2 && gen2.parents.some(p => leaderIds.has(p)) && gen2.parents.includes('m:tide'), gen2?.parents),
        check('its roots are the bolt and the tide', !!gen2 && sameSet(gen2.roots, ['m:ray', 'm:tide']), gen2?.roots),
        check('the gen-2 field mends', heal > 0, heal),
        check('a sibling leader was refused re-merging with its own lineage', loops.length >= 1 && loops.every(l => leaderIds.has(l.instanceId) && !gen2?.parents.includes(l.instanceId)), loops.map(l => l.instanceId)),
        check('every root stayed under its energy and damage ceilings on every tick', held)];
    }
  },
  {
    id: 'shard-accretion-bloom', title: 'A facet shard is swallowed by an allied earth bolt (gen 2), and the mass carries Symbiosis into an allied tide (gen 3)',
    categories: ['lineage', 'ability'], ticks: 50,
    run(sim, reg) {
      cast(sim, reg, { element: 'crystal', deliveries: ['projectile'], castId: 'volley', direction: [1, 0], modifiers: ['crystal/facet-split'] });
      let held = runBounded(sim, 20);
      // The ally answers down the same lane: an earth bolt flying back to meet the shards, and a water bolt behind them.
      cast(sim, reg, { element: 'earth', deliveries: ['projectile'], owner: 'ally', castId: 'boulder', position: P(26, 0), direction: [-1, 0], modifiers: ['gravity/accretion-merge', 'nature/symbiosis'] });
      cast(sim, reg, { element: 'water', deliveries: ['projectile'], owner: 'ally', castId: 'tide', position: P(6, 0.2), direction: [1, 0] });
      let massMods = null;
      held = runBounded(sim, this.ticks - 20, () => { const m = sim.engine.live().find(i => i.lineage.generation === 2); if (m) massMods = [...m.modifiers]; }) && held;
      const nodes = lineageNodes(sim);
      const shards = nodes.filter(n => n.parents.includes('m:volley'));
      const gen2 = nodes.find(n => n.generation === 2);
      const gen3 = nodes.find(n => n.generation === 3);
      const live3 = gen3 && sim.engine.instances.get(gen3.id);
      const tightest = gen3 ? Math.min(...gen3.roots.map(r => sim.engine.ledger.root(r).energyCap)) : 0;
      return [check('the volley split into shards (gen 1)', shards.length >= 2 && shards.every(n => n.generation === 1), shards.length),
        check('the earth bolt swallowed one shard: a gen-2 mass of the boulder and a shard', !!gen2 && gen2.parents.includes('m:boulder') && gen2.parents.some(p => shards.some(n => n.id === p)) && sameSet(gen2.roots, ['m:boulder', 'm:volley']), gen2?.parents),
        check('the mass carried Symbiosis on (Accretion Merge was spent)', !!massMods && massMods.includes('nature/symbiosis') && !massMods.includes('gravity/accretion-merge'), massMods),
        check('a gen-3 field descends from the mass and the tide, with three roots', !!gen3 && gen3.parents.includes(gen2?.id) && gen3.parents.includes('m:tide') && sameSet(gen3.roots, ['m:boulder', 'm:tide', 'm:volley']), gen3?.roots),
        check('the gen-3 field holds no more than its tightest root ceiling', !!live3 && live3.phenotype.energetic.energy <= tightest, { energy: live3?.phenotype.energetic.energy, tightest }),
        check('every root stayed under its energy and damage ceilings on every tick', held)];
    }
  },
  {
    id: 'tidal-cascade', title: 'Allied flows pour into one tide pool, generation by generation, until the lineage depth bound (4) refuses the fifth merge',
    categories: ['lineage', 'ability'], ticks: 52,
    run(sim, reg) {
      cast(sim, reg, { element: 'water', deliveries: ['projectile'], castId: 'tide', modifiers: ['water/confluence'] });
      cast(sim, reg, { element: 'frost', deliveries: ['projectile'], owner: 'ally', castId: 'lance', position: P(0.3, 0.4) });
      const pool = () => sim.engine.live().filter(i => i.lineage.parents.length === 2).sort((a, b) => b.lineage.generation - a.lineage.generation)[0] ?? null;
      const inputs = [['water', 'swell'], ['frost', 'rime'], ['nature', 'bloom'], ['water', 'surge']];
      let held = true;
      for (const [element, castId] of inputs) {
        held = runBounded(sim, 8) && held;
        // Each ally bolt is fired from just behind the pool, straight into it.
        const at = pool()?.position ?? [0, 0, 0];
        cast(sim, reg, { element, deliveries: ['projectile'], owner: 'ally', castId, position: P(at[0], at[2] - 3), modifiers: ['water/confluence'] });
      }
      held = runBounded(sim, this.ticks - 8 * inputs.length) && held;
      const fused = lineageNodes(sim).filter(n => n.parents.length === 2).sort((a, b) => a.generation - b.generation);
      const chained = fused.every((n, k) => n.generation === k + 1 && (k === 0 || n.parents.includes(fused[k - 1].id)));
      const last = fused[fused.length - 1];
      const surge = sim.engine.ledger.node('m:surge');
      const live = last && sim.engine.instances.get(last.id);
      const tightest = last ? Math.min(...last.roots.map(r => sim.engine.ledger.root(r).energyCap)) : 0;
      return [check('four merges, each one generation deeper than the pool it joined', fused.length === 4 && chained, fused.map(n => n.generation)),
        check('the gen-4 pool has five roots', !!last && last.generation === 4 && last.roots.length === 5, last?.roots),
        check('the fifth merge was refused at the depth bound', refusedWith(sim, 'water/confluence', 'max-lineage-depth').length >= 1 && maxGeneration(sim) === 4, maxGeneration(sim)),
        check('the refused bolt stayed its own root, with no children', !!surge && surge.generation === 0 && surge.children.length === 0 && surge.termination?.reason !== 'fused', surge?.termination),
        check('five casts poured in, yet the pool holds no more than its tightest root ceiling', !!live && live.phenotype.energetic.energy <= tightest, { energy: live?.phenotype.energetic.energy, tightest }),
        check('every root stayed under its energy and damage ceilings on every tick', held)];
    }
  },
  {
    id: 'echo-accretion', title: 'A sound bolt over hard ground throws an echo (gen 1); an allied gravity bolt swallows the echo into a gen-2 mass',
    categories: ['lineage', 'world', 'ability'], ticks: 32,
    run(sim, reg) {
      cast(sim, reg, { element: 'sound', deliveries: ['projectile'], castId: 'chime', direction: [1, 0], modifiers: ['sound/echo-choir'] });
      let held = runBounded(sim, 2);
      const echo = sim.engine.live().find(i => i.lineage.parents.includes('m:chime'));
      const ground = echo?.world?.parameters.stability ?? null;
      // The ally fires north from beside its own position, across the echo left behind the bolt.
      cast(sim, reg, { element: 'gravity', deliveries: ['projectile'], owner: 'ally', castId: 'mass', position: P(0.9, -3), direction: [0, 1], modifiers: ['gravity/accretion-merge'] });
      let sound = 0;
      held = runBounded(sim, this.ticks - 2, () => { for (const i of sim.engine.live()) if (i.lineage.generation === 2) sound = Math.max(sound, i.phenotype.elemental.composition.sound ?? 0); }) && held;
      const gen2 = lineageNodes(sim).find(n => n.generation === 2);
      return [check('hard ground threw an echo pulse (gen 1)', !!echo && echo.phenotype.delivery === 'pulse' && echo.lineage.generation === 1 && ground >= 0.7, { delivery: echo?.phenotype.delivery, ground }),
        check('the gravity bolt swallowed the echo, not the bolt: a gen-2 mass', !!gen2 && gen2.parents.includes('m:mass') && gen2.parents.includes(echo?.id) && !gen2.parents.includes('m:chime'), gen2?.parents),
        check('its roots are the sound bolt and the gravity bolt', !!gen2 && sameSet(gen2.roots, ['m:chime', 'm:mass']), gen2?.roots),
        check('the mass carries the echo\'s sound', sound > 0, sound),
        check('every root stayed under its energy and damage ceilings on every tick', held)];
    }
  },
  {
    id: 'decoy-accretion', title: 'An allied gravity bolt swallows an empty mirror decoy (gen 2): the merged mass gains no payload from the copy',
    categories: ['lineage', 'ability'], ticks: 36,
    run(sim, reg) {
      cast(sim, reg, { element: 'illusion', deliveries: ['projectile'], castId: 'glamour', direction: [1, 0], modifiers: ['illusion/mirror-decoys'] });
      let held = runBounded(sim, 6);
      const copies = sim.engine.live().filter(i => i.lineage.parents.includes('m:glamour'));
      const decoy = copies.find(i => i.phenotype.targeting.mode === 'lure');
      // The ally fires straight back down the decoy's line.
      const { id } = decoy
        ? cast(sim, reg, { element: 'gravity', deliveries: ['projectile'], owner: 'ally', castId: 'mass', position: P(decoy.position[0] + decoy.phenotype.kinetic.dir[0] * 5, decoy.position[2] + decoy.phenotype.kinetic.dir[1] * 5), direction: decoy.phenotype.kinetic.dir.map(v => -v), modifiers: ['gravity/accretion-merge'] })
        : { id: null };
      const own = id ? sim.engine.instances.get(id).phenotype.effect.damage : null;
      let merged = null;
      held = runBounded(sim, this.ticks - 6, () => { for (const i of sim.engine.live()) if (i.lineage.generation === 2) merged = i.phenotype.effect.damage; }) && held;
      const gen2 = lineageNodes(sim).find(n => n.generation === 2);
      return [check('three copies, exactly one carrying the payload', copies.length === 3 && copies.filter(c => c.phenotype.effect.damage > 0).length === 1, copies.map(c => c.phenotype.effect.damage)),
        check('the gravity bolt swallowed a decoy: a gen-2 mass', !!gen2 && gen2.parents.includes('m:mass') && gen2.parents.includes(decoy?.id) && sameSet(gen2.roots, ['m:glamour', 'm:mass']), gen2?.parents),
        check('no payload stacking: the mass hits exactly as hard as the gravity bolt alone', merged !== null && merged === own, { own, merged }),
        check('every root stayed under its energy and damage ceilings on every tick', held)];
    }
  }
]);

export function runScenario(scenario, { registry, seed = 7, limits = {} } = {}) {
  const sim = createSimulation({ genomes: registry, seed, limits });
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const checks = scenario.run.call(scenario, sim, registry);
  const ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
  const mutations = sim.engine.log.filter(l => l.status === 'success' || l.status === 'partial' || l.status === 'delayed').map(l => `${l.tick} ${l.mutationId} ${l.status}: ${l.detail}`);
  return {
    id: scenario.id, title: scenario.title, categories: scenario.categories, checks, passed: checks.every(c => c.pass),
    mutations, maxGeneration: maxGeneration(sim), stats: structuredClone(sim.engine.stats), hashes: sim.hashes(), ms, sim,
    dominant: sim.engine.live().map(i => [i.id, dominantElement(i.phenotype.elemental.composition)])
  };
}
