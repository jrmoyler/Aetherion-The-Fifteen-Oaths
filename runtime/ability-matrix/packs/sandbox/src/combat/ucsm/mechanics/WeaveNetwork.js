import { stepFinalWeave } from './WeaveFinal.js';
import { shapeContains, shapesOverlap } from '../CombatStateManager.js';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const disc = (p, r) => ({ kind: 'disc', x: p[0], z: p[2], r });
const pointOn = (link, t) => [link.ax + (link.bx - link.ax) * t, 0, link.az + (link.bz - link.az) * t];
const segment = (a, b) => ({ kind: 'capsule', ax: a[0], az: a[2], bx: b[0], bz: b[2], r: 0 });
const contains = (shape, position) => shapeContains(shape, position[0], position[2]);

function emitCue(s, network, position, extra = {}) {
  s.cue('weave-burst', {
    ...network.anchor,
    id: network.anchor.id + ':beat:' + s.m.tick + ':' + (extra.key ?? ''),
    position,
    weaveEffect: network.profile.behavior,
    radius: network.profile.radius ?? network.profile.width,
    ...extra
  });
}

function strike(s, network, shape, position, key, strength, targetIds, rays = []) {
  if (!targetIds.length) return false;
  const cast = { ...network.anchor, position, id: network.anchor.id + ':network:' + s.m.tick + ':' + key };
  if (!s.emit(cast, { type: 'hit', shape, damage: strength, targetIds })) return false;
  // Invalidate queued hits and their telegraphs if a preceding event destroys a contributing anchor.
  for (const link of network.links) link.castIds.push(cast.id);
  s.cue('weave-burst', {
    ...cast,
    weaveEffect: network.profile.behavior,
    radius: shape?.r ?? network.profile.width,
    rays
  });
  return true;
}

function closest(s, c, ids) {
  return [...new Set(ids)].sort(
    (a, b) =>
      distance(c, s.m.entities.get(a).position) - distance(c, s.m.entities.get(b).position) || a.localeCompare(b)
  );
}

function pulse(s, network) {
  const { anchor, anchors, links, profile: p } = network;
  const positions = anchors.map((a) => a.position);
  const c = { ...anchor };
  if (p.behavior === 'standing-wave') {
    if (links.length !== 3) return;
    const struck = new Set();
    for (const a of anchors) {
      const shape = disc(a.position, p.radius);
      const ids = s.targets({ ...c, position: a.position }, shape).filter((id) => !struck.has(id));
      strike(s, network, shape, a.position, a.id, p.damage, ids);
      ids.forEach((id) => struck.add(id));
    }
  } else if (p.behavior === 'stellar-strike') {
    if (links.length !== 3) return;
    const [a, b, d] = positions;
    if (Math.abs((b[0] - a[0]) * (d[2] - a[2]) - (d[0] - a[0]) * (b[2] - a[2])) < 0.1) return;
    const center = [(a[0] + b[0] + d[0]) / 3, 0, (a[2] + b[2] + d[2]) / 3];
    const shape = disc(center, p.radius);
    strike(s, network, shape, center, 'star', p.damage, s.targets({ ...c, position: center }, shape), positions);
  } else if (p.behavior === 'solar-focus' || p.behavior === 'root-conduit') {
    const ids = closest(
      s,
      anchor.position,
      links.flatMap((l) => s.targets(c, l.shape, true))
    );
    if (p.behavior === 'solar-focus' && ids.length) {
      const pos = s.m.entities.get(ids[0]).position;
      const rays = positions.filter((v) => !s.worldshape.blocked(v, pos));
      strike(s, network, disc(pos, 0.4), pos, 'focus', rays.length * p.damage, [ids[0]], rays);
    } else if (p.behavior === 'root-conduit') {
      for (const id of ids.slice(0, s.b.maxTargets)) {
        const pos = s.m.entities.get(id).position;
        strike(s, network, disc(pos, 0.5), pos, id, p.damage, [id]);
      }
      const team = s.m.entities.get(c.ownerId)?.teamId;
      for (const e of s.m.entities.values()) {
        if (
          !e.alive ||
          e.teamId !== team ||
          e.health >= e.maxHealth ||
          !links.some((l) => contains(l.shape, e.position))
        )
          continue;
        const healed = s.m.commitHeal({
          ownerId: c.ownerId, targetId: e.id, amount: p.heal, abilityUid: p.uid ?? c.uid,
          element: p.element, castId: c.id, mechanic: 'weave', position: e.position, tags: ['root-conduit']
        });
        if (healed.ok) emitCue(s, network, e.position, { key: e.id });
      }
    }
  }
}

function contamination(s, network, anchorAge) {
  const { anchor, profile: p } = network;
  const cycle = s.t(p.pulse),
    wave = Math.floor(anchorAge / cycle);
  if (anchor.waveIndex !== wave) {
    anchor.waveIndex = wave;
    anchor.waveTargets = new Set();
  }
  const t = (anchorAge % cycle) / cycle;
  for (const link of network.links) {
    const point = pointOn(link.shape, t);
    link.fieldPoint = point;
    const shape = disc(point, p.radius);
    const ids = s.targets({ ...anchor, position: point }, shape, true, {
      eligible: (id) => !anchor.waveTargets.has(id)
    });
    if (strike(s, network, shape, point, link.id, p.damage, ids)) {
      for (const id of ids) anchor.waveTargets.add(id);
    }
  }
}

function shadowStep(s, network) {
  const { anchor, links, profile } = network;
  const owner = s.m.entities.get(anchor.ownerId);
  const position = owner.position,
    previous = s.m.positionAt(owner.id);
  const lane = links.find((l) => contains(l.shape, position));
  if (!lane || previous === null || links.some((l) => contains(l.shape, previous))) return;
  const choices = [pointOn(lane.shape, 0), pointOn(lane.shape, 1)];
  choices.sort((a, b) => distance(b, position) - distance(a, position));
  const destination = s.worldshape.resolveAbilityMovement(position, choices[0]);
  if (distance(destination, position) < profile.width) return;
  anchor.stealthUntil = s.m.tick + s.t(0.65);
  s.m.setPosition(owner.id, ...destination);
  s.m.effects.push({ kind: 'weave-step', targetId: owner.id, position: destination });
  s.m._addStatus(
    owner,
    'obscured',
    { eventId: anchor.id + ':step:' + s.m.tick, abilityUid: anchor.uid, ownerId: owner.id, teamId: owner.teamId },
    s.t(0.65)
  );
  emitCue(s, network, destination, { rays: [position] });
}

/** Uses the rebuilt, LOS-checked graph. All wave state expires with the root anchor. */
export function updateWeaveNetworks(s, anchors, links) {
  const byOwner = new Map();
  for (const anchor of anchors) {
    const profile = s.preset(anchor);
    if (!profile.wave) continue;
    if (!byOwner.has(anchor.ownerId)) byOwner.set(anchor.ownerId, { anchor, anchors: [], links: [], profile });
    byOwner.get(anchor.ownerId).anchors.push(anchor);
  }
  for (const link of links) byOwner.get(link.ownerId)?.links.push(link);
  for (const network of byOwner.values()) {
    if (network.profile.windup) { stepFinalWeave(s, network); continue; }
    if (!network.links.length) continue;
    const { anchor, profile } = network;
    const age = s.m.tick - (anchor.expiresTick - s.t(profile.life));
    if (profile.behavior === 'equilibrium') {
      const t = 0.5 + 0.27 * Math.sin((age / s.t(profile.orbitPeriod)) * Math.PI * 2);
      for (const link of network.links) link.fieldPoint = pointOn(link.shape, t);
    } else if (profile.behavior === 'shadow-step') shadowStep(s, network);
    else if (profile.behavior === 'contamination') contamination(s, network, age);
    else if (s.m.tick >= (anchor.nextBeat ?? 0)) {
      pulse(s, network);
      anchor.nextBeat = s.m.tick + s.t(profile.pulse);
    }
  }
}

/** Resolve protective paths and projectile diversion on actual incoming events. */
export function interceptWeavePaths(s, links, event) {
  if (event.type !== 'hit' || !event.targetIds.length || !event.damage) return;
  const diverted = new Set();
  const protectedIds = new Set();
  for (const link of links) {
    const anchor = s.weave.anchors.get(link.anchorIds[0]);
    if (!anchor) continue;
    const profile = s.preset(anchor);
    if (!['equilibrium', 'sanctuary', 'shadow-step'].includes(profile.behavior)) continue;
    const team = s.m.entities.get(anchor.ownerId)?.teamId;
    if (event.teamId === team) continue;
    const network = { anchor, profile };
    for (const id of event.targetIds) {
      const entity = s.m.entities.get(id);
      if (!entity?.alive || entity.teamId !== team || diverted.has(id)) continue;
      if (profile.behavior === 'shadow-step') {
        if (
          id === anchor.ownerId &&
          anchor.stealthUntil > s.m.tick &&
          event.tags.includes('projectile') &&
          !event.tags.includes('uncounterable')
        )
          diverted.add(id);
      } else if (profile.behavior === 'sanctuary') {
        if (protectedIds.has(id) || !contains(link.shape, entity.position)) continue;
        protectedIds.add(id);
        event.damageByTarget ??= {};
        event.damageByTarget[id] = (event.damageByTarget[id] ?? event.damage) * (1 - profile.reduction);
        emitCue(s, network, entity.position, {
          key: event.eventId + id,
          rays: [pointOn(link.shape, 0), pointOn(link.shape, 1)]
        });
      } else if (event.tags.includes('projectile') && !event.tags.includes('uncounterable')) {
        const origin = event.sourcePosition ?? s.m.entities.get(event.ownerId)?.position ?? event.position;
        const equilibrium = link.fieldPoint;
        if (!shapesOverlap(segment(origin, entity.position), disc(equilibrium, profile.radius))) continue;
        diverted.add(id);
        emitCue(s, network, equilibrium, { key: event.eventId + id, rays: [origin, pointOn(link.shape, 1)] });
      }
    }
  }
  if (diverted.size) event.targetIds = event.targetIds.filter((id) => !diverted.has(id));
}
