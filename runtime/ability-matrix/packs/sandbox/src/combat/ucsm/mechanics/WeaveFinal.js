import { shapeContains, shapesOverlap } from '../CombatStateManager.js';
// A completed covenant acquires a crossing on its first clear lane, signals the
// target, then discharges. The lock belongs to the three actual endpoints.
export const FINAL_WEAVES = Object.freeze([
  [
    'nullspace-topology',
    'Nullspace Topology',
    'void',
    'null-seam',
    'Close a triangle. A breach severs incoming hostile projectile constructs crossing a live seam.',
    { damage: 0, windup: 0.52, width: 0.54 }
  ],
  [
    'hemodynamic-conduit',
    'Hemodynamic Conduit',
    'blood',
    'transfusion',
    'Close a triangle to siphon a crossing foe. Life taken replenishes wounds first, then fills a bounded reserve of sovereignty.',
    { damage: 0.56, windup: 0.68, width: 0.59 }
  ],
  [
    'runic-compiler',
    'Runic Compiler',
    'arcane',
    'compiled-rune',
    'Complete three runes in sequence. Their placement order sets the element and strength of the compiled lane strike.',
    { damage: 0, windup: 0.47, width: 0.64 }
  ],
  [
    'impossible-geometry',
    'Impossible Geometry',
    'illusion',
    'folded-image',
    'Close a triangle. Stand on its edge: enemy aim follows the false corridor to the opposite support.',
    { damage: 0, windup: 0.72, width: 0.49 }
  ],
  [
    'chronometric-lattice',
    'Chronometric Lattice',
    'time',
    'delayed-coordinate',
    'The closed lattice records a crossing point. A moment later it pulls the recorded body back to that point.',
    { damage: 0, windup: 1.12, width: 0.61 }
  ],
  [
    'vector-rail',
    'Vector Rail',
    'motion',
    'rail-launch',
    'Seal the rail triangle. Entering a span accelerates its rider toward the far terminal, stopping at cover.',
    { damage: 0, windup: 0.44, travelTime: 0.32, width: 0.51 }
  ],
  [
    'distributed-combat-network',
    'Distributed Combat Network',
    'tech',
    'distributed-volley',
    'Trip a completed sensor circuit. One scout locks a crossing opponent and shares the coordinates so every linked emitter can focus fire.',
    { damage: 0.45, windup: 0.7, width: 0.57 }
  ],
  [
    'kinetic-truss',
    'Kinetic Truss',
    'force',
    'compression',
    'Close a triangular truss. An incoming blow on a friendly rider spreads between the braces, then the truss returns the stored impulse to its source.',
    { damage: 0, windup: 0.81, width: 0.67 }
  ]
]);

const HAS_FINAL = new Set(FINAL_WEAVES.map(([slug]) => 'mechanics/weave/' + slug));
const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const midpoint = (a, b) => a.map((x, i) => (x + b[i]) / 2);
const contains = (shape, p) => shapeContains(shape, p[0], p[2]);

function circuitCue(s, anchor, lock, phase, extra = {}) {
  if (phase === 'payoff') anchor.lastCircuitPayoff = s.m.tick;
  s.cue('weave-burst', {
    ...anchor,
    position: lock.point,
    id: lock.id + ':' + phase,
    weaveEffect: s.preset(anchor).behavior,
    circuitPhase: phase,
    targetId: lock.target,
    radius: 0.82,
    rays: lock.terminals,
    source: lock.origin,
    terminals: lock.terminals,
    ...extra
  });
}

function move(s, entity, desired) {
  const destination = s.worldshape.resolveAbilityMovement(entity.position, desired);
  s.m.setPosition(entity.id, ...destination);
  s.m.effects.push({ kind: 'weave-step', targetId: entity.id, position: destination });
  return destination;
}

// Placement order defines the program. Identical positions in a different
// order produce a different instruction, including the actual hit element.
const PROGRAMS = {
  '012': ['arcane', 0.81],
  '021': ['frost', 0.56],
  120: ['storm', 0.68],
  102: ['force', 0.74],
  201: ['fire', 0.78],
  210: ['time', 0.61]
};
function program(s, anchors) {
  const nodes = [...anchors].sort((a, b) => a.position[2] - b.position[2] || a.position[0] - b.position[0]);
  const order = [...s.weave.anchors.values()]
    .filter((a) => anchors.includes(a))
    .map((a) => nodes.indexOf(a))
    .join('');
  return PROGRAMS[order];
}

function dispatch(s, { anchor, anchors, links, profile: p }, lock) {
  const body = s.m.entities.get(lock.target);
  if (!body?.alive) return;
  const from = [...body.position];
  if (p.behavior === 'rail-launch') {
    if (!links.some((l) => contains(l.shape, from))) return;
    const [a, b] = lock.terminals;
    anchor.rail = { lock, start: s.m.tick, from, destination: distance(from, a) < distance(from, b) ? b : a };
    return;
  }
  if (p.behavior === 'delayed-coordinate') {
    const end = move(s, body, lock.point);
    circuitCue(s, anchor, lock, 'payoff', { position: end, rays: [from, end], travel: distance(from, end) });
    return;
  }
  if (p.behavior === 'null-seam' || p.behavior === 'folded-image') {
    circuitCue(s, anchor, lock, 'payoff', {
      position: lock.echo,
      rays: [lock.origin, lock.echo],
      prevented: lock.prevented
    });
    return;
  }
  const lane = links.find((l) => l.id === lock.link);
  if (
    !lane ||
    (p.behavior !== 'compression' && p.behavior !== 'distributed-volley' && !contains(lane.shape, from))
  )
    return;
  const [element, strength] = p.behavior === 'compiled-rune' ? program(s, anchors) : [p.element, p.damage];
  const rays =
    p.behavior === 'distributed-volley'
      ? lock.terminals.filter((source) => !s.worldshape.blocked(source, from))
      : [lock.terminals[0]];
  if (!rays.length || s.worldshape.blocked(lock.point, from)) return;
  const amount = p.behavior === 'compression' ? lock.prevented : strength * rays.length;
  const c = { ...anchor, position: from, id: lock.id + ':discharge' };
  if (
    !s.emit(c, {
      type: 'hit',
      targetIds: [body.id],
      damage: amount,
      element,
      sourcePosition: rays[0],
      tags: ['circuit-contact']
    })
  )
    return;
  for (const l of links) l.castIds.push(c.id);
  links[0].contacts ??= new Map();
  links[0].contacts.set(c.id, { anchor, lock, before: body.health, rays, element });
}

function acquire(s, network, lane, target, point, extra = {}) {
  const { anchor, anchors, profile } = network;
  const [a, b] = lane.anchorIds.map((id) => s.weave.anchors.get(id).position);
  const opposite = anchors.find((n) => !lane.anchorIds.includes(n.id)).position;
  if (Math.abs((b[0] - a[0]) * (opposite[2] - a[2]) - (b[2] - a[2]) * (opposite[0] - a[0])) < 0.1) return;
  const lock = {
    id: anchor.id + ':lock:' + s.m.tick,
    signature: JSON.stringify(anchors.map((v) => v.id)),
    link: lane.id,
    target,
    point: [...point],
    terminals: [a, b, opposite],
    release: s.m.tick + s.t(profile.windup),
    ...extra
  };
  anchor.circuitLock = lock;
  circuitCue(s, anchor, lock, 'trigger');
  return lock;
}

export function stepFinalWeave(s, network) {
  const { anchor, anchors, links, profile: p } = network;
  if (links.length !== 3) {
    delete anchor.circuitLock;
    delete anchor.rail;
    delete anchor.boarded;
    return;
  }
  const rider = ['delayed-coordinate', 'rail-launch'].includes(p.behavior);
  if (rider) {
    anchor.boarded ??= new Set();
    for (const id of anchor.boarded) {
      const body = s.m.entities.get(id);
      if (!body?.alive || !links.some(l => contains(l.shape, body.position))) anchor.boarded.delete(id);
    }
  }
  if (anchor.rail) {
    const { lock, start, from, destination } = anchor.rail;
    const body = s.m.entities.get(lock.target);
    if (!body?.alive || lock.signature !== JSON.stringify(anchors.map((a) => a.id))) {
      delete anchor.rail;
      return;
    }
    const t = Math.min(1, (s.m.tick - start) / s.t(p.travelTime));
    const desired = from.map((x, i) => x + t * t * (destination[i] - x));
    const end = move(s, body, desired);
    if (t >= 1 || distance(desired, end) > 0.015) {
      circuitCue(s, anchor, lock, 'payoff', {
        position: end,
        rays: [from, end],
        travel: distance(from, end)
      });
      delete anchor.rail;
    }
    return;
  }
  if (anchor.circuitLock?.signature !== JSON.stringify(anchors.map((a) => a.id))) delete anchor.circuitLock;
  const lock = anchor.circuitLock;
  if (lock) {
    if (s.m.tick >= lock.release) {
      dispatch(s, network, lock);
      delete anchor.circuitLock;
      anchor.nextBeat = s.m.tick + s.t(p.pulse);
    }
    return;
  }
  if (s.m.tick < (anchor.nextBeat ?? 0) || ['null-seam', 'folded-image', 'compression'].includes(p.behavior))
    return;
  // Every rider must leave the graph before it can board again.
  for (const lane of links) {
    const target = rider
      ? [...s.m.entities.values()].find(
          (e) => e.alive && !anchor.boarded.has(e.id) && contains(lane.shape, e.position)
        )?.id
      : s.targets(anchor, lane.shape, true)[0];
    if (target) {
      if (acquire(s, network, lane, target, s.m.entities.get(target).position) && rider) anchor.boarded.add(target);
      return;
    }
  }
}

function liveNetwork(s, lane) {
  const links = s.weave.links.filter((l) => l.ownerId === lane.ownerId);
  if (links.length !== 3) return null;
  const anchors = [...s.weave.anchors.values()]
    .filter((a) => a.ownerId === lane.ownerId)
    .sort((a, b) => a.id.localeCompare(b.id));
  return { anchor: anchors[0], anchors, links, profile: s.preset(anchors[0]) };
}

// Used by both the duel AI and drill's aim selection. The returned point is on
// the false passage. Normal collision and the defender's position stay intact.
export function circuitAim(s, position, sourceId) {
  for (const lane of s?.weave?.links ?? []) {
    if (
      !lane.uid?.endsWith('/impossible-geometry') ||
      lane.ownerId !== 'caster' ||
      !shapeContains(lane.shape, position.x, position.z)
    )
      continue;
    const network = liveNetwork(s, lane);
    if (!network) continue;
    const opposite = network.anchors.find((a) => !lane.anchorIds.includes(a.id)).position;
    const source = s.m.entities.get(sourceId);
    if (source?.alive && !network.anchor.circuitLock && s.m.tick >= (network.anchor.nextBeat ?? 0))
      acquire(s, network, lane, sourceId, [position.x, 0, position.z], {
        origin: [...source.position],
        echo: opposite,
        prevented: 0
      });
    return { x: opposite[0], z: opposite[2] };
  }
  return position;
}

export function prepareFinalWeaveHit(s, event) {
  if (event.type !== 'hit') return;
  if (event.tags.includes('circuit-contact')) {
    const contact = findContact(s, event);
    if (contact) contact.before = s.m.entities.get(contact.lock.target).health;
    return;
  }
  if (event.tags.includes('uncounterable')) return;
  const source = s.m.entities.get(event.ownerId);
  if (!source?.alive) return;
  const origin = event.sourcePosition ?? source.position;
  for (const lane of s.weave.links) {
    if (!HAS_FINAL.has(lane.uid)) continue;
    const p = s.preset(lane);
    if (!['null-seam', 'folded-image', 'compression'].includes(p.behavior)) continue;
    const network = liveNetwork(s, lane);
    if (!network || network.anchor.circuitLock || s.m.tick < (network.anchor.nextBeat ?? 0)) continue;
    const team = s.m.entities.get(lane.ownerId)?.teamId;
    if (team === event.teamId) continue;
    for (const id of [...event.targetIds]) {
      const body = s.m.entities.get(id);
      if (!body?.alive || body.teamId !== team) continue;
      const at = body.position;
      const path = { kind: 'capsule', ax: origin[0], az: origin[2], bx: at[0], bz: at[2], r: 0 };
      const isShot = event.tags.some((t) => ['projectile', 'construct'].includes(t));
      if (
        p.behavior === 'null-seam'
          ? !isShot || !shapesOverlap(path, lane.shape)
          : !contains(lane.shape, at) || (p.behavior === 'folded-image' && !isShot)
      )
        continue;
      const amount = event.damageByTarget?.[id] ?? event.damage;
      const prevented = p.behavior === 'compression' ? Math.min(0.75, amount * 0.55) : amount;
      const lock = acquire(s, network, lane, source.id, at, { origin: [...origin], prevented });
      if (!lock) continue;
      lock.echo =
        p.behavior === 'folded-image' ? lock.terminals[2] : midpoint(lock.terminals[0], lock.terminals[1]);
      if (p.behavior === 'compression') {
        event.damageByTarget ??= {};
        event.damageByTarget[id] = amount - prevented;
      } else event.targetIds = event.targetIds.filter((v) => v !== id);
      break;
    }
  }
}

function findContact(s, event) {
  for (const link of s.weave.links) {
    const contact = link.contacts?.get(event.castId);
    if (contact) return contact;
  }
}
export function finishFinalWeaveHit(s, event) {
  if (!HAS_FINAL.has(event.abilityUid) || !event.tags.includes('circuit-contact')) return;
  const contact = findContact(s, event);
  if (!contact || !event.targetIds.includes(contact.lock.target)) return;
  const { anchor, lock, rays, element, before } = contact;
  const body = s.m.entities.get(lock.target),
    owner = s.m.entities.get(anchor.ownerId);
  const extra = {
    position: [...body.position],
    rays: [...rays],
    element,
    amount: event.damageByTarget?.[body.id] ?? event.damage
  };
  if (s.preset(anchor).behavior === 'transfusion' && owner.alive) {
    const vitality = Math.max(0, before - body.health) * 0.5;
    const room = Math.max(0, owner.maxHealth - owner.health);
    const recovered = Math.min(room, vitality);
    const healed = recovered > 0 ? s.m.commitHeal({
      ownerId: owner.id, targetId: owner.id, amount: recovered, abilityUid: s.preset(anchor).uid,
      element, castId: event.castId, mechanic: 'weave', position: owner.position, tags: ['transfusion']
    }) : { ok: true, amount: 0 };
    extra.recovered = healed.ok ? healed.amount : 0;
    const actor = s.actor(owner.id);
    extra.energy = Math.min(s.b.energy - actor.energy, 12 * (vitality - extra.recovered));
    actor.energy += extra.energy;
    extra.rays.push([...owner.position]);
  }
  circuitCue(s, anchor, lock, 'payoff', extra);
}

// Stage ordinary inputs to the sandbox's fixed-step simulation. Captures use
// the same practice bodies as Cast. Manual play submits its own movements/hits.
export function stageCircuitPractice(app, anchors, p) {
  if (anchors.length !== 3) return;
  const [a, b, c] = anchors.map((anchor) => anchor.position);
  const first = midpoint(a, b),
    m = app.combat.manager;
  const slot = app.dummies?.ownSlots?.find(
    ({ dummy }) => dummy.root?.visible && dummy.alive && m.entities.get(app.combat._dummyId(dummy))?.alive
  );
  const defense = ['null-seam', 'folded-image', 'compression'].includes(p.behavior);
  const shooter =
    p.behavior === 'null-seam'
      ? first.map((x, i) => x + 2.5 * (b[i] - a[i]) + 0.6 * (c[i] - x))
      : c.map((x, i) => x + 0.6 * (x - first[i]));
  const position = defense ? shooter : first;
  const id = slot ? app.combat._dummyId(slot.dummy) : 'practice-attacker';
  if (slot) slot.dummy.place(position[0], position[2], Math.atan2(a[0] - b[0], a[2] - b[2]));
  else m.upsertEntity({ id, teamId: 'targets', position, health: 1, alive: true });
  m.setPosition(id, ...position);
  if (defense) {
    app.character.position.set(...first);
    m.setPosition('caster', ...first);
    const aimed = circuitAim(app.combat.mechanics.systems, { x: first[0], z: first[2] }, id);
    // A deceived attacker commits to the false point and misses the player.
    if (distance([aimed.x, 0, aimed.z], first) <= 0.9)
      m.submit({
        type: 'hit',
        ownerId: id,
        teamId: 'targets',
        targetIds: ['caster'],
        damage: 0.4,
        abilityUid: 'practice/circuit-probe',
        element: 'force',
        tags: ['construct', 'projectile'],
        position: [aimed.x, 0, aimed.z],
        sourcePosition: shooter
      });
  } else if (p.behavior === 'transfusion') {
    m.submit({
      type: 'hit',
      abilityUid: 'practice/pinprick',
      ownerId: id,
      teamId: 'targets',
      element: 'blood',
      targetIds: ['caster'],
      damage: 0.08,
      sourcePosition: [...first]
    });
  }
  return !slot;
}

// Continue the same practice rider’s step after the clock records it. The
// subsequent rewind is performed by the production mechanic, on its own tick.
export function advanceClockRider(app, anchors) {
  const lock = anchors.find((a) => a.circuitLock)?.circuitLock;
  if (!lock) return false;
  const m = app.combat.manager;
  const body = m.entities.get(lock.target);
  if (!body?.alive) return false;
  const [a, b] = lock.terminals;
  const span = Math.max(0.01, distance(a, b));
  const point = [lock.point[0] + (1.1 * (b[0] - a[0])) / span, 0, lock.point[2] + (1.1 * (b[2] - a[2])) / span];
  const slot = app.dummies?.ownSlots?.find(({ dummy }) => app.combat._dummyId(dummy) === body.id);
  if (slot) slot.dummy.place(point[0], point[2], 0);
  else if (body.id === 'caster') app.character.position.set(...point);
  m.setPosition(body.id, ...point);
  return true;
}
