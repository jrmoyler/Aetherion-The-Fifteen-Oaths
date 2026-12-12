/**
 * Headless Metamorphosis arena: the real UCSM CombatStateManager, the real
 * Genesis ElementalWorldEngine (+ CastableWorldBridge) and the real Catalyst
 * CombatWorldBridge, with a MutationEngine wired between them through ports.
 * Used by tests, the scenario runner, the performance probe and the Lab.
 *
 * Cross-system order for one 30 Hz tick (WORLD-REACTION-INTEGRATION.md):
 *   a. Metamorphosis consumes Catalyst records committed last tick (inbox).
 *   b. MutationEngine.step(): samples Genesis read-only, mutates, emits
 *      hits → UCSM queue, deposits → Genesis queue, reactions → Catalyst queue.
 *   c. UCSM advance(): commits hits; Catalyst bridge advances, which also
 *      advances Genesis (CombatWorldBridge.advance → genesisBridge.advance).
 *   d. Kills committed this tick are credited once per lineage.
 * Nothing written in (b) is visible to Metamorphosis before the next tick, so
 * no system can re-trigger itself inside a tick.
 */
import { CombatStateManager } from '../combat/ucsm/CombatStateManager.js';
import { ElementalWorldEngine, CastableWorldBridge } from '../world/genesis/index.js';
import { CombatWorldBridge } from '../catalyst/CombatWorldBridge.js';
import { WORLD_STATE_SCHEMA } from '../world/genesis/SpatialStateGrid.js';
import { MutationEngine } from './engine.js';
import { MICRO } from './schema.js';

const bound = v => Math.min(1, Math.max(0, v));

/**
 * Read-only world observation: same normalized parameters as Catalyst's
 * sampleWorld, but without touching `lastTouched`, so sampling never changes
 * the Genesis state hash.
 */
export function observeWorld(world, x, z) {
  const cell = world.grid.sample(x, z, null);
  return {
    schema: WORLD_STATE_SCHEMA, regionId: cell.id, material: cell.material, element: cell.dominantElement ?? null,
    parameters: {
      temperature: bound((cell.temperature + 120) / 1320), moisture: cell.moisture, conductivity: cell.conductivity,
      saturation: cell.saturation, contamination: cell.contamination, stability: cell.integrity, volatility: cell.flammability
    }
  };
}

/** Observe every Catalyst step without modifying the bridge (survives bridge.reset()). */
export function tapCatalyst(bridge, sink) {
  let tapped = null;
  const ensure = () => {
    if (tapped === bridge.engine) return;
    const engine = bridge.engine;
    const step = engine.step.bind(engine);
    engine.step = () => {
      const records = step();
      for (const r of records) sink(r);
      return records;
    };
    tapped = engine;
  };
  ensure();
  return ensure;
}

/** Combat ports over a CombatStateManager. Hits are loop-safe UCSM events. */
export function combatPorts(manager, pendingHits) {
  return {
    targets: () => [...manager.entities.values()].filter(e => e.kind !== 'prop').map(e => ({
      id: e.id, teamId: e.teamId, position: e.position, alive: e.alive && !e.pendingKill, invulnerable: !!e.invulnerable,
      tags: e.tags, radius: 0.45
    })),
    positionOf: id => manager.entities.get(id)?.position ?? null,
    hit(hit) {
      if (hit.damage <= 0 && hit.heal <= 0) return null;
      if (hit.heal > 0) {
        return manager.submit({
          type: 'heal', eventId: hit.eventId, castId: hit.castId, abilityUid: hit.abilityUid,
          ownerId: hit.ownerId, teamId: hit.teamId, element: hit.element,
          targetIds: [hit.targetId], position: hit.position, sourcePosition: hit.sourcePosition,
          heal: hit.heal / MICRO, tags: ['metamorphosis', 'world-state'],
          parentReactionId: 'metamorphosis/' + hit.rootId, depth: 1
        });
      }
      pendingHits.set(hit.eventId, { instanceId: hit.instanceId, targetId: hit.targetId, ownerId: hit.ownerId, tick: manager.tick });
      manager.submit({
        eventId: hit.eventId, type: 'hit', ownerId: hit.ownerId, teamId: hit.teamId, abilityUid: hit.abilityUid, castId: hit.castId,
        element: hit.element, targetIds: [hit.targetId], position: hit.position, sourcePosition: hit.sourcePosition,
        damage: hit.damage / MICRO, intensity: hit.intensity ?? 1, durationTicks: hit.durationTicks ?? 0,
        // Loop safety: Catalyst ignores parentReactionId events, Genesis ignores world-state ones.
        tags: ['metamorphosis', 'world-state', ...(hit.mutated ? ['mutated'] : [])], parentReactionId: 'metamorphosis/' + hit.rootId, depth: 1
      });
      return null;
    }
  };
}

export function createSimulation({ genomes, seed = 7, limits = {}, biome = undefined, worldOptions = {}, entities = null, authority = 'all' } = {}) {
  const manager = new CombatStateManager();
  const world = new ElementalWorldEngine({ seed, ...(biome ? { biomeId: biome } : {}), ...worldOptions });
  const genesis = new CastableWorldBridge({ manager, engine: world, emitFeedback: false });
  const catalyst = new CombatWorldBridge({ manager, world, genesisBridge: genesis });
  const pendingHits = new Map();
  const records = [];
  const extra = new Map();
  const base = typeof genomes === 'function' ? genomes : uid => genomes.get(uid) ?? null;
  const genomeOf = uid => extra.get(uid) ?? base(uid);
  const engine = new MutationEngine({
    genomeOf, seed, limits, authority,
    ports: {
      world: { sample: (x, z) => observeWorld(world, x, z), deposit: dep => world.enqueue(dep), cellSize: world.cellSize },
      reactions: { submit: input => { try { return catalyst.engine.submit(input); } catch (error) { return { accepted: false, reason: error.message }; } } },
      combat: combatPorts(manager, pendingHits),
      lineOfSight: (a, b) => !manager.mechanics?.worldshape?.blocked?.(a, b)
    }
  });
  const retap = tapCatalyst(catalyst, record => records.push(record));
  for (const e of entities ?? [
    { id: 'caster', teamId: 'player', position: [0, 0, 0], health: 5 },
    { id: 'ally', teamId: 'player', position: [0, 0, -3], health: 5 },
    { id: 'dummy-a', teamId: 'opponents', position: [0, 0, 8], health: 5 },
    { id: 'dummy-b', teamId: 'opponents', position: [3, 0, 6], health: 5 },
    { id: 'dummy-c', teamId: 'opponents', position: [-3, 0, 6], health: 5 }
  ]) manager.upsertEntity(e);
  // The opposing caster casts as team 'opponents'.
  manager.upsertEntity({ id: 'rival', teamId: 'opponents', position: [0, 0, 14], health: 50 });

  const sim = {
    manager, world, genesis, catalyst, engine, records,
    /** Register a synthetic genome (Lab probes, Foundry drafts) for this arena only. */
    register(genome) { extra.set(genome.uid, genome); return genome.uid; },
    tick() {
      retap();
      const inbox = records.splice(0);
      for (const r of inbox) engine.observeReaction(r);
      engine.step();
      sim.lastOutbox = engine.drain();
      manager.advance();
      for (const fx of manager.effects) {
        if (fx.kind !== 'damage') continue;
        const id = fx.effectId.slice('damage:'.length, fx.effectId.length - fx.targetId.length - 1);
        const hit = pendingHits.get(id);
        if (!hit) continue;
        engine.confirmHit({ instanceId: hit.instanceId, targetId: hit.targetId, killed: fx.health === 0 });
      }
      manager.effects.length = 0;
      pendingHits.clear();
    },
    run(ticks) { for (let i = 0; i < ticks; i++) sim.tick(); return sim; },
    cast(uid, opts = {}) {
      const owner = manager.entities.get(opts.ownerId ?? 'caster');
      return engine.spawn({ uid, castId: opts.castId, ownerId: owner.id, teamId: owner.teamId,
        position: opts.position ?? owner.position, direction: opts.direction ?? [0, 1], targetId: opts.targetId ?? null, modifiers: opts.modifiers ?? [] });
    },
    /**
     * A real Catalyst reaction through the live path: two UCSM terrain impacts
     * on consecutive ticks, which the CombatWorldBridge resolves.
     */
    react(first, second, position, { ownerId = 'caster', radius = 0.8 } = {}) {
      const owner = manager.entities.get(ownerId);
      [first, second].forEach((element, i) => manager.submit({ type: 'terrain-impact', tick: manager.tick + i, ownerId, teamId: owner.teamId,
        abilityUid: 'scenario/' + element, castId: `scenario-${manager.tick}-${element}`, element, position, shape: { kind: 'disc', x: position[0], z: position[2], r: radius } }));
    },
    /** Deposit element and channels into Genesis directly (scenario set-up), then settle. */
    seedWorld(element, position, { radius = 2.5, intensity = 1.5, adjustment = null, ticks = 2 } = {}) {
      world.enqueue({ element, position, radius, intensity, ...(adjustment ? { kind: 'reaction-product', adjustment } : {}) });
      for (let i = 0; i < ticks; i++) world.advance();
    },
    hashes() {
      return { metamorphosis: engine.stateHash(), genesis: world.stateHash(), catalyst: catalyst.engine.stateHash() };
    }
  };
  return sim;
}
