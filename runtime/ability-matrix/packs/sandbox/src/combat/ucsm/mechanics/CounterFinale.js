import { shapeContains } from '../CombatStateManager.js';

const projectile = { element: 'fire', damage: 0.8, tags: ['projectile'] };
const rush = { element: 'motion', damage: 0.8, tags: ['rush'] };

export function finalCounters(counter) {
  const move = (slug, name, element, detail, options = {}) =>
    counter(slug, name, element, {
      detail,
      counterEffect: element,
      practiceHit: projectile,
      ...options
    });
  return [
    move(
      'mass-reversal',
      'Mass Reversal',
      'gravity',
      'Drive forward momentum into a downward mass slam. The source becomes heavy and the landing shocks nearby enemies.',
      { damage: 0.78, splash: 2, splashDamage: 0.42, perfect: 0.16, cooldown: 2.1 }
    ),
    move(
      'nocturne-riposte',
      'Nocturne Riposte',
      'shadow',
      'Slip through the attacker’s shadow and strike from a metre behind them if the path is clear.',
      { damage: 0.86, perfect: 0.12 }
    ),
    move(
      'null-verdict',
      'Null Verdict',
      'void',
      'Sever one hostile construct touching your guard and send the verdict to its source. Allies and permanent terrain are protected.',
      { damage: 0.75, cooldown: 2.15 }
    ),
    move(
      'heartbeat-reversal',
      'Heartbeat Reversal',
      'blood',
      'Catch the pulse in its perfect window to briefly interrupt the attacker’s next two movement beats.',
      { damage: 0.7, perfect: 0.16, cooldown: 2.2 }
    ),
    move(
      'sigil-interception',
      'Sigil Interception',
      'arcane',
      'Pattern-match an incoming spell. Return its element at 60% of the incoming damage, capped at 1.2.',
      { perfect: 0.14, practiceHit: { element: 'storm', damage: 0.9, tags: ['spell'] } }
    ),
    move(
      'false-opening',
      'False Opening',
      'illusion',
      'Feint an opening, then exchange positions with the attacker if both routes are clear.',
      { damage: 0.68, perfect: 0.18 }
    ),
    move(
      'causality-riposte',
      'Causality Riposte',
      'time',
      'Intercept a blow and rewind to your recorded position from a third of a second before contact.',
      { damage: 0.78, cooldown: 1.95 }
    ),
    move(
      'trajectory-reversal',
      'Trajectory Reversal',
      'motion',
      'Catch a rush and turn its source onto a perpendicular vector. Clear ground on either side permits the diversion.',
      { damage: 0.84, perfect: 0.14, practiceHit: rush }
    ),
    move(
      'adaptive-countermeasure',
      'Adaptive Countermeasure',
      'tech',
      'Deploy a three-second interception module matched to the incoming element. It absorbs 75% of the next matching hostile hit.',
      { damage: 0.63, cooldown: 2.4 }
    ),
    move(
      'newtonian-judgment',
      'Newtonian Judgment',
      'force',
      'Return the incoming damage, capped at 1.8. The opposing impulse pushes the source away up to 2.6 metres.',
      { perfect: 0.1, cooldown: 2.1 }
    )
  ];
}

const incoming = (hit, id) => Math.max(0, hit.damageByTarget?.[id] ?? hit.damage ?? 0);

export function finalReturnDamage(p, defender, hit) {
  if (p.counterEffect === 'arcane') return Math.min(1.2, incoming(hit, defender.id) * 0.6);
  if (p.counterEffect === 'force') return Math.min(1.8, incoming(hit, defender.id));
  return p.damage;
}

const canMove = (s, entity, end) =>
  Math.hypot(end[0], end[2]) <= s.b.arenaRadius && !s.worldshape.movementBlocked(entity.position, end, 0.4);

function place(s, entity, end, preserveHome = false) {
  s.m.setPosition(entity.id, ...end);
  s.m.effects.push({ kind: 'terrain-step', targetId: entity.id, position: [...entity.position], preserveHome });
}

function shift(s, entity, end, preserveHome = false) {
  if (!canMove(s, entity, end)) return false;
  place(s, entity, end, preserveHome);
  return true;
}

export function finalReward(p, defender, source, hit, s, direction) {
  // Early water and storm returns keep their catalog footprint/splash; a
  // rushing or charging opponent permits the additional signature response.
  const waterRush = p.uid === 'mechanics/counter/undertow-reversal' && hit.tags.includes('rush');
  if (p.uid === 'mechanics/counter/feedback-execution') {
    const charging = s.pending.filter(c => c.ownerId === source.id);
    if (charging.length) {
      s.pending = s.pending.filter(c => c.ownerId !== source.id);
      for (const cast of charging) s.result(cast, 'Interrupted by Feedback Execution');
      return { rule: 'feedback', recipient: source.id, interrupted: charging.map(c => c.id) };
    }
  }
  if (!p.counterEffect && !waterRush) return;
  const a = [...defender.position],
    b = [...source.position],
    dx = b[0] - a[0],
    dz = b[2] - a[2];
  // A rush can reach the defender's exact center before its hit is processed.
  // Use the guard's aim as the stable axis when the two roots coincide.
  const length = Math.hypot(dx, dz),
    x = length > 0.001 ? dx / length : direction[0],
    z = length > 0.001 ? dz / length : direction[2];
  const evidence = { rule: p.counterEffect, recipient: source.id, sourceBefore: b, defenderBefore: a };
  switch (waterRush ? 'motion' : p.counterEffect) {
    case 'gravity':
      // The ground-contact burst is the landing of the captured force. Actors
      // already grounded still receive the heavy status and radial impact.
      if (b[1] > 0) shift(s, source, [b[0], 0, b[2]]);
      evidence.slamRadius = p.splash;
      break;
    case 'shadow':
      evidence.stepped = shift(s, defender, [b[0] + x, b[1], b[2] + z]);
      break;
    case 'void': {
      const construct = [...s.m.regions.values()].find(
        (r) =>
          r.teamId !== defender.teamId &&
          r.tag === 'construct' &&
          r.expiresTick > s.m.tick &&
          shapeContains(r.shape, a[0], a[2])
      );
      if (construct) s.m.regions.delete(construct.id);
      const anchor =
        !construct &&
        [...s.weave.anchors.values()].find(
          (a) =>
            s.m.entities.get(a.ownerId)?.teamId !== defender.teamId &&
            a.expiresTick > s.m.tick &&
            Math.hypot(a.position[0] - defender.position[0], a.position[2] - defender.position[2]) <= 1.2
        );
      if (anchor) s.weave.breakAnchor(anchor, { shatter: false });
      evidence.severed = construct?.id ?? anchor?.id ?? null;
      break;
    }
    case 'blood': {
      const beat = s.t(0.25);
      s.counter.heartbeats.set(source.id, {
        start: s.m.tick,
        beat,
        until: s.m.tick + beat * 2,
        ownerId: defender.id,
        last: [...source.position],
        suppressed: 0
      });
      evidence.beatTicks = beat;
      break;
    }
    case 'arcane':
      evidence.matched = hit.element;
      break;
    case 'illusion':
      evidence.swapped = canMove(s, source, a) && canMove(s, defender, b);
      if (evidence.swapped) {
        place(s, source, a);
        place(s, defender, b);
      }
      break;
    case 'time': {
      const prior = s.m.positionAt(defender.id, s.t(1 / 3));
      evidence.rewound = !!prior && shift(s, defender, [...prior]);
      break;
    }
    case 'motion': {
      const impulse = Math.min(2.6, 0.85 + incoming(hit, defender.id));
      for (const side of [1, -1]) {
        if (shift(s, source, [b[0] - side * z * impulse, b[1], b[2] + side * x * impulse])) break;
      }
      break;
    }
    case 'tech':
      s.counter.adaptations.set(defender.id, { element: hit.element, until: s.m.tick + s.t(3) });
      evidence.sample = hit.element;
      break;
    case 'force': {
      const impulse = Math.min(2.6, incoming(hit, defender.id) * 1.8);
      shift(s, source, [b[0] + x * impulse, b[1], b[2] + z * impulse]);
      evidence.impulse = Math.hypot(source.position[0] - b[0], source.position[2] - b[2]);
      break;
    }
  }
  return { ...evidence, sourceAfter: [...source.position], defenderAfter: [...defender.position] };
}

export function applyAdaptiveModule(s, hit) {
  if (!hit.targetIds.length || hit.tags.includes('counter-return') || hit.tags.includes('uncounterable')) return;
  const source = s.m.entities.get(hit.ownerId);
  if (!source?.alive) return;
  for (const id of hit.targetIds) {
    const target = s.m.entities.get(id);
    if (!target?.alive || source.teamId === target.teamId) continue;
    const amount = incoming(hit, id);
    const adaptation = s.counter.adaptations.get(id);
    if (amount && adaptation?.element === hit.element && adaptation.until > s.m.tick) {
      hit.damageByTarget = { ...hit.damageByTarget, [id]: amount * 0.25 };
      s.counter.adaptations.delete(id);
    }
  }
}

// Apply to the actual movement supplied by any host, including a strafing
// dummy. Merely returning a player movement multiplier leaves AI unimpeded.
export function advanceHeartbeats(s) {
  for (const [id, pulse] of s.counter.heartbeats) {
    const entity = s.m.entities.get(id);
    if (pulse.until <= s.m.tick || !entity?.alive) {
      s.counter.heartbeats.delete(id);
      continue;
    }
    const [x, , z] = pulse.last,
      [nx, ny, nz] = entity.position;
    const travel = Math.hypot(nx - x, nz - z);
    if (travel > 0.001 && travel <= 3) {
      const factor = (s.m.tick - pulse.start) % pulse.beat < Math.ceil(pulse.beat / 2) ? 0.18 : 0.72;
      const end = [x + (nx - x) * factor, ny, z + (nz - z) * factor];
      if (shift(s, entity, end, true)) pulse.suppressed += travel * (1 - factor);
    }
    pulse.last = [...entity.position];
  }
}

// Only opt-in practice owns this setup. Live guards always read the actual
// incoming hit, the manager's real position history and existing constructs.
export function prepareCounterPractice(s, p, source, defender, eventId) {
  if (p.uid === 'mechanics/counter/feedback-execution') {
    // A real, costed hostile wind-up is capable of finishing when the
    // player misses. A perfect return interrupts only this attacker's charge.
    for(const [dx,dz] of [[4,0],[-4,0],[0,-4],[0,4]]){
      const position=[source.position[0]+dx,0,source.position[2]+dz];
      const cast={family:'worldshape',ownerId:source.id,position,direction:[dx/4,0,dz/4]};
      if (!s.worldshape.placement(cast).reason){s.command(cast);break;}
    }
  }
  if (p.counterEffect === 'void') {
    const at = defender.position;
    s.m.submit({
      type: 'spawn',
      ownerId: source.id,
      teamId: source.teamId,
      eventId: eventId + ':construct',
      abilityUid: 'practice/hostile-construct',
      element: 'tech',
      tags: ['construct'],
      position: at,
      shape: { kind: 'disc', x: at[0], z: at[2], r: 1.2 },
      durationTicks: s.t(1)
    });
  }
  if (p.counterEffect === 'time') {
    const at = defender.position;
    const dx = source.position[0] - at[0],
      dz = source.position[2] - at[2],
      len = Math.hypot(dx, dz) || 1;
    shift(s, defender, [at[0] - (0.85 * dz) / len, at[1], at[2] + (0.85 * dx) / len]);
  }
}
