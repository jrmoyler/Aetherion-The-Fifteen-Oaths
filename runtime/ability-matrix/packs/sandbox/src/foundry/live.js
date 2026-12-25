// One fixed-clock Foundry lane per arena. Only shipped, compiled UIDs enter here.
import { BLUEPRINTS } from './content.js';
import { compile } from './compiler.js';
import { shapeInstance, submitReaction } from './runtime.js';
import { MutationEngine } from '../metamorphosis/engine.js';
import { observeWorld, combatPorts } from '../metamorphosis/simulation.js';
import { MICRO } from '../metamorphosis/schema.js';
import { ELEMENT_OF_STATUS } from '../combat/ucsm/ontology.js';

export const fixtures = Object.freeze(
  [
    'copper-tap',
    'switchyard-rain',
    'lenticular-fault',
    'proof-mark',
    'sunken-clock',
    'vector-slip',
    'spindle-rush',
  ].map((id) => 'foundry/' + id),
);
const catalog = new Map(
  BLUEPRINTS.map((b) => {
    const c = compile(b);
    return [c.definition.uid, c];
  }),
);
// Public picker metadata is detached from the compiled combat definitions.
export const liveCatalog = Object.freeze([...catalog.values()].map(
  ({ definition: { uid, name, element, target, energy, range, delivery } }) =>
    Object.freeze({ uid, name, element, target, energy, range, delivery }),
).sort((a, b) => a.name.localeCompare(b.name, 'en')));
export const liveSlots = Object.freeze(liveCatalog.map(({ uid }) => uid));
// Spellbook creations (see creations.js) join the lane at runtime under their
// own foundry/my-* namespace. Only verified compiler output is accepted.
const CREATION = /^foundry\/my-[a-z0-9-]+$/;
export function registerCreation(compiled) {
  const uid = compiled?.definition?.uid;
  if (!CREATION.test(uid ?? '') || !compiled.genome || !compiled.hash) throw Error('Not a spellbook creation');
  catalog.set(uid, compiled);
  return { uid, name: compiled.definition.name, element: compiled.definition.element, target: compiled.definition.target,
    energy: compiled.definition.energy, range: compiled.definition.range, delivery: compiled.definition.delivery };
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const disabled = new Set(['frozen', 'stunned', 'interrupted', 'silenced']);
const alive = (a) => a?.alive && !a.pendingKill && a.health > 0 && a.kind !== 'prop';
const ownerId = 'caster';

export function attachFoundry(manager, { slots = liveSlots, available = () => true } = {}) {
  const { catalyst, mechanics } = manager;
  if (manager.foundry || !mechanics || !catalyst || !manager.territory || manager.budget.tickRate !== 30)
    throw Error('Expected one 30 Hz combat arena with mechanics, Catalyst and territory');
  if (slots.length > catalog.size || new Set(slots).size !== slots.length || slots.some((uid) => !catalog.has(uid)))
    throw Error('Invalid Foundry slots');
  const shipped = new Set(slots);
  const allowed = { has: (uid) => shipped.has(uid) || (CREATION.test(uid) && catalog.has(uid)) };
  const world = catalyst.world;
  const active = new Map(),
    charges = new Map(),
    pending = new Map(),
    commands = [],
    trace = [];
  const actor = () => manager.entities.get(ownerId);
  const pool = () => mechanics.actor(ownerId);
  const laws = (d) => manager.territory.values(ownerId, d.element);
  const clear = (a, b) => !mechanics.worldshape.blocked(a, b);
  let serial = 0,
    stamina = 100,
    closed = false;
  function record(type, c, detail = {}) {
    trace.push({ tick: manager.tick, type, id: c.id, uid: c.d.uid, ...detail });
    if (trace.length > 512) trace.shift();
  }
  const ports = combatPorts(manager, pending);
  // Only authorize the normalized event we just submitted, never a matching public ID.
  const authorized = new WeakSet();
  function submit(event) {
    const size = manager.queue.length;
    manager.submit(event);
    if (manager.queue.length > size) authorized.add(manager.queue.at(-1));
  }
  function accepts(event) {
    if (
      event.reaction ||
      !catalog.has(event.abilityUid) ||
      !['cast-start', 'hit', 'heal', 'status'].includes(event.type)
    )
      return true;
    if (!authorized.delete(event)) return false;
    const p = pending.get(event.eventId);
    if (!p) return event.type === 'cast-start' && active.has(event.castId);
    const { c, h, generation, target } = p;
    const source = manager.entities.get(h.ownerId);
    return (
      active.has(c.id) &&
      alive(source) &&
      source.teamId === h.teamId &&
      alive(target) &&
      manager.entities.get(h.targetId) === target &&
      catalyst.generation(h.targetId) === generation &&
      catalyst.targetable(h.targetId) &&
      clear(c.origin, target.position)
    );
  }
  const engine = new MutationEngine({
    genomeOf: (uid) => catalog.get(uid)?.genome,
    seed: world.seed >>> 0,
    limits: { lineageHitTicks: 1 },
    ports: {
      world: {
        sample: (x, z) => observeWorld(world, x, z),
        cellSize: world.cellSize,
        deposit: (dep) => catalyst.genesisBridge.enabled && world.enqueue(dep),
      },
      reactions: { submit: (input) => catalyst.engine.submit(input) },
      combat: { ...ports, targets: () => ports.targets().filter((t) => catalyst.targetable(t.id)), hit },
      lineOfSight: clear,
    },
  });
  engine.territory = manager.territory;
  function eligible(d, t) {
    const a = actor();
    return (
      alive(t) &&
      t !== a &&
      t.teamId !== 'neutral' &&
      (t.teamId === a.teamId) === (d.target === 'ally') &&
      !t.invulnerable &&
      !t.tags.includes('invulnerable') &&
      !t.tags.includes('immune:' + d.element) &&
      !t.tags.includes(d.healing ? 'immune:heal' : 'immune:hit') &&
      catalyst.targetable(t.id) &&
      distance(a.position, t.position) <= d.range &&
      clear(a.position, t.position)
    );
  }
  function unavailable(d) {
    if (
      closed ||
      !available() ||
      !catalyst.enabled ||
      !catalyst.genesisBridge.enabled ||
      manager.territory?.paused ||
      !manager.territory ||
      manager.territory.disabled
    )
      return 'offline';
    if (
      !alive(actor()) ||
      !catalyst.targetable(ownerId) ||
      actor().statuses.some((s) => disabled.has(s.tag))
    )
      return 'incapacitated';
    if (laws(d).abilityEligibility === false) return 'suppressed';
  }
  function denial(d) {
    const reason = unavailable(d);
    if (reason) return reason;
    if (pool().recoveryUntil > manager.tick) return 'recovery';
    if ((charges.get(d.uid) ?? []).filter((t) => t > manager.tick).length >= d.charges)
      return 'cooldown';
    if (pool().energy < d.energy * (laws(d).resourceConsumption ?? 1) + d.reserve || stamina < d.stamina)
      return 'resources';
  }
  function cast(uid, targetId) {
    if (!allowed.has(uid)) return { ok: false, reason: 'ineligible' };
    const compiled = catalog.get(uid),
      d = compiled.definition;
    const reason = denial(d);
    if (reason) return { ok: false, reason };
    if ([...active.values()].some((c) => !c.released)) return { ok: false, reason: 'winding up' };
    const origin = [...actor().position];
    const target =
      targetId === undefined
        ? [...manager.entities.values()]
            .filter((t) => eligible(d, t))
            .sort(
              (a, b) =>
                distance(origin, a.position) - distance(origin, b.position) || (a.id < b.id ? -1 : 1),
            )[0]
        : manager.entities.get(targetId);
    if (!eligible(d, target)) return { ok: false, reason: 'target' };
    const id = 'foundry:' + manager.tick + ':' + ++serial;
    const c = {
      id,
      d,
      compiled,
      target,
      team: actor().teamId,
      generation: catalyst.generation(target.id),
      aim: [...target.position],
      origin,
      release: manager.tick + d.telegraph + d.charge + d.delay,
      selected: new Map(),
      spent: 0,
      roots: [id],
    };
    active.set(id, c);
    commands.push({ tick: manager.tick, uid, targetId: target.id, hash: compiled.hash });
    record('telegraph', c, { targetId: target.id });
    return { ok: true, id };
  }
  function finish(c, reason) {
    active.delete(c.id);
    for (const root of c.roots) {
      engine.cancel(root, reason);
      if (reason !== 'expired') {
        manager.cancelEvents((e) => e.castId === root);
        catalyst.engine.cancel(root);
      }
    }
    record(reason === 'expired' ? 'end' : 'cancel', c, { reason });
  }
  function cancelAll(reason = 'manual') {
    if (reason === 'manual' && active.size) commands.push({ tick: manager.tick, cancel: true });
    for (const c of active.values()) finish(c, reason);
  }
  function spawn(c, n) {
    const { d, origin, aim } = c;
    const stationary = ['field', 'construct', 'summon'].includes(d.delivery);
    const angle =
      Math.atan2(aim[0] - origin[0], aim[2] - origin[2]) +
      Math.atan(0.2 * (n % 2 ? 1 : -1) * Math.ceil(n / 2));
    const castId = n ? c.id + '/' + n : c.id;
    const id = engine.spawn({
      uid: d.uid,
      castId,
      teamId: c.team,
      targetId: c.target.id,
      modifiers: c.compiled.modifiers,
      position: [...(stationary ? aim : origin)],
      direction: [Math.sin(angle), Math.cos(angle)],
    });
    const body = engine.instances.get(id);
    if (!body) return false;
    if (n) c.roots.push(castId);
    shapeInstance(body, d, !!d.healing);
    // Orbit movement reads the radial direction from the current position.
    // Starting exactly on its anchor would ignore aim and always begin east.
    if (d.orbit) {
      body.position[0] += Math.sin(angle) * 0.01;
      body.position[2] += Math.cos(angle) * 0.01;
    }
    if (d.delivery === 'pulse') body.phenotype.effect.pulseEvery = 1;
    return true;
  }
  function release(c) {
    const { d, aim } = c;
    const reason = denial(d);
    if (reason || !eligible(d, c.target)) return finish(c, reason ?? 'target');
    const cell = observeWorld(world, aim[0], aim[2]);
    if (
      cell.parameters.saturation < d.threshold ||
      cell.parameters.moisture < d.minMoisture ||
      (d.requireElement && d.requireElement !== cell.element)
    )
      return finish(c, 'environment');
    if (manager.queue.length >= manager.budget.maxQueue || !spawn(c, 0)) return finish(c, 'capacity');
    pool().energy -= d.energy * (laws(d).resourceConsumption ?? 1);
    stamina -= d.stamina;
    pool().recoveryUntil = manager.tick + d.recovery;
    charges.set(d.uid, [
      ...(charges.get(d.uid) ?? []).filter((t) => t > manager.tick),
      manager.tick + d.cooldown,
    ]);
    c.released = true;
    c.source = { ownerId, teamId: c.team, abilityUid: d.uid, castId: c.id, element: d.element };
    submit({ ...c.source, type: 'cast-start', position: c.origin });
    record('release', c, { energy: pool().energy, stamina });
  }
  function hit(h) {
    const c = active.get(h.castId.split('/')[0]);
    if (!c || !c.released || h.abilityUid !== c.d.uid) return;
    const { d, selected } = c;
    const t = manager.entities.get(h.targetId);
    if (
      !alive(t) ||
      !catalyst.targetable(t.id) ||
      !clear(c.origin, t.position) ||
      (d.healing && t.id !== c.target.id) ||
      t.tags.includes(d.healing ? 'immune:heal' : 'immune:hit')
    )
      return;
    const prior = selected.get(t.id);
    if (
      prior
        ? prior.count >= d.repeat || manager.tick - prior.tick < d.interval
        : selected.size >= d.targets
    )
      return;
    const factor = 1 - d.falloff * Math.min(1, distance(c.origin, t.position) / d.range);
    const amount = Math.min(
      Math.round((d.healing ? h.heal : h.damage) * factor),
      Math.round(Math.min(d.budget, d.healing ? d.healLimit : d.burstLimit) * MICRO) - c.spent,
    );
    if (amount <= 0 || manager.queue.length >= manager.budget.maxQueue) return;
    selected.set(t.id, { count: (prior?.count ?? 0) + 1, tick: manager.tick });
    c.spent += amount;
    // Primary contacts enter the normal counter, Genesis and Catalyst path once.
    pending.set(h.eventId, { c, h, target: t, generation: catalyst.generation(t.id) });
    submit({
      type: d.healing ? 'heal' : 'hit',
      ownerId: h.ownerId,
      teamId: h.teamId,
      abilityUid: d.uid,
      castId: h.castId,
      eventId: h.eventId,
      element: h.element,
      position: h.position,
      sourcePosition: h.sourcePosition,
      targetIds: [t.id],
      tags: ['metamorphosis', 'foundry', d.delivery],
      ...(d.healing ? { heal: amount / MICRO } : { damage: amount / MICRO }),
      ...(ELEMENT_OF_STATUS[d.status] === h.element
        ? { durationTicks: d.statusTicks, intensity: d.statusIntensity }
        : {}),
    });
  }
  const unsubscribe = manager.onEvent((e) => {
    if (e.type === 'interrupt' && e.targetIds.includes(ownerId))
      for (const c of active.values()) if (c.d.interruptible) finish(c, 'interrupt');
    const c = active.get(e.castId);
    if (c && e.type === 'cast-start' && !c.committed) {
      c.committed = true;
      const { d, aim, source } = c;
      if (d.deposit) world.enqueue({ ...source, position: aim, radius: d.radius, intensity: d.deposit });
      if (d.reaction) submitReaction({ world, catalyst }, d, aim, source, d.secondary);
    }
    const p = pending.get(e.eventId);
    if (!p) return;
    const { h } = p;
    const fx = manager.effects.find(
      (f) => f.effectId === e.type.replace('hit', 'damage') + ':' + e.eventId + ':' + h.targetId,
    );
    if (!fx) return;
    engine.confirmHit({ instanceId: h.instanceId, targetId: h.targetId, killed: fx.health === 0 });
    p.c.impact = { tick: manager.tick, position: h.position, targetId: h.targetId };
    record(fx.kind, p.c, {
      targetId: h.targetId,
      amount: fx.amount - (fx.absorbed ?? 0),
      health: fx.health,
    });
  });
  function beforeTick() {
    pending.clear();
    stamina = Math.min(
      100,
      stamina + (8 / 30) * (manager.territory?.values(ownerId).resourceRegeneration ?? 1),
    );
    for (const c of active.values()) {
      const { d, target } = c;
      const reason = unavailable(d);
      if (
        reason ||
        actor().teamId !== c.team ||
        manager.entities.get(target.id) !== target ||
        catalyst.generation(target.id) !== c.generation ||
        !catalyst.targetable(target.id)
      ) {
        finish(c, reason ?? 'stale target');
        continue;
      }
      const age = manager.tick - c.release;
      if (age < 0) continue;
      if (!c.released) {
        release(c);
        continue;
      }
      if (age >= d.duration) {
        finish(c, 'expired');
        continue;
      }
      if (d.activation === 'channel' && age % d.interval === 0) {
        const cost = d.channelCost * (laws(d).resourceConsumption ?? 1);
        if (pool().energy < cost + d.reserve) {
          finish(c, 'depleted');
          continue;
        }
        pool().energy -= cost;
      }
      if (age === d.childDelay) for (let n = 1; n <= d.children; n++) spawn(c, n);
    }
    engine.step();
    const out = engine.drain();
    for (const cue of out.presentation)
      if (cue.kind === 'mutate') {
        const i = engine.instances.get(cue.id),
          c = active.get(i?.castId.split('/')[0]);
        if (c) record('mutation', c, { modifier: cue.detail.mutationId });
      }
  }
  const host = {
    accepts,
    beforeTick,
    cancelAll,
    observeReactions(records) {
      for (const r of records) {
        engine.observeReaction(r);
        const c = active.get(r.castId);
        // Keep the source cell and event together. A later reaction can
        // reuse this cell before the current cast finishes.
        if (c && r.resolution.consequence?.activated && !r.parentId &&
            r.resolution.definition?.id === c.d.reaction)
          c.reactionSite = { key: r.regionId, eventId: r.eventId };
        if (c && r.resolution.definition)
          record('reaction', c, {
            reaction: r.resolution.definition.id,
            activated: !!r.resolution.consequence?.activated,
            contributors: r.attribution.contributors?.map((x) => x.abilityUid) ?? [c.d.uid],
          });
      }
    },
  };
  manager.foundry = host;
  // The host supplies the same initial arena and external inputs on playback.
  function replay(command) {
    if (command.tick !== manager.tick) throw Error('Replay clock mismatch');
    if (command.cancel === true) return cancelAll();
    if (!allowed.has(command.uid) || catalog.get(command.uid).hash !== command.hash)
      throw Error('Replay blueprint mismatch');
    const result = cast(command.uid, command.targetId);
    if (!result.ok) throw Error('Replay diverged: ' + result.reason);
    return result;
  }
  return {
    cast,
    replay,
    cancel: () => cancelAll(),
    commands: () => structuredClone(commands),
    trace: () => structuredClone(trace),
    view: () =>
      [...active.values()].map((c) => ({
        id: c.id,
        compiled: c.compiled,
        targetId: c.target.id,
        aim: [...c.aim],
        origin: [...c.origin],
        released: c.released,
        impact: structuredClone(c.impact),
        reactionSite: c.reactionSite && { ...c.reactionSite },
        tick: manager.tick,
        bodies: [...engine.instances.values()]
          .filter((i) => i.state !== 'terminated' && c.roots.includes(i.castId))
          .map((i) => [...i.position]),
      })),
    dispose() {
      if (closed) return;
      closed = true;
      cancelAll('disposed');
      unsubscribe();
      delete manager.foundry;
    },
  };
}
