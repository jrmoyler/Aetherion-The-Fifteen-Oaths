// Production Bible 352–358. Shape dimensions are shared by the combat and art.
import { WORLD_DOMAINS, domainPulse, domainGuard, conductSpell } from './WorldDomains.js';
import { shapesOverlap } from '../CombatStateManager.js';

const region = (slug, name, element, dimensions) =>
  Object.freeze({
    uid: 'mechanics/worldshape/' + slug,
    style: slug,
    family: 'worldshape',
    name,
    element,
    cost: 25,
    cooldown: 14,
    range: 18,
    life: 10,
    anticipation: 0.65,
    recovery: 0.55,
    castAnim: 'cast3',
    radius: 4.35,
    height: 0,
    damage: 0,
    ...dimensions,
  });

export const WORLDSHAPE_EXPANSION = Object.freeze([
  region('jetstream-province', 'Jetstream Province', 'wind', {
    ridges: [
      [-2.3, -0.9, 0.58],
      [2.3, 0.9, 0.58],
    ],
    current: 0.8,
    height: 1.22,
    detail: 'The wind terrace lifts your feet and carries movement downstream between two turbine vanes.',
  }),
  region('resonant-amphitheater', 'Resonant Amphitheater', 'sound', {
    ridges: [
      [-2.7, 0, 0.75],
      [2.7, 0, 0.75],
      [0, 2.8, 0.7],
    ],
    pulse: 1.25,
    damage: 0.32,
    detail:
      'The baffles halve sound damage in the center. The outer chamber pulses and reflects hostile sound back to its source.',
  }),
  region('primeval-reclamation', 'Primeval Reclamation', 'nature', {
    ridges: [
      [-2.45, -0.6, 0.78],
      [2.2, 1, 0.88],
    ],
    height: 0.64,
    pulse: 1.15,
    damage: 0.18,
    detail: 'A living terrace entangles invaders. Water doubles its reach to the rim; fire suppresses the vines.',
  }),
  region('blight-territory', 'Blight Territory', 'poison', {
    ridges: [
      [-2.4, 1.2, 0.73],
      [2.4, 1.2, 0.64],
    ],
    pulse: 1.35,
    damage: 0.21,
    detail: 'The central mycelium infects the ground. A poisoned host seeds nearby enemies within the field.',
  }),
  region('solar-meridian', 'Solar Meridian', 'light', {
    ridges: [
      [-2.6, -0.9, 0.57],
      [2.6, 0.9, 0.57],
    ],
    pulse: 0.4,
    damage: 0.12,
    detail: 'A rotating shaft of sunlight illuminates its narrow lane and strips obscured status on contact.',
  }),
  region('consecrated-ground', 'Consecrated Ground', 'holy', {
    ridges: [
      [-2.5, 1.5, 0.72],
      [2.5, 1.5, 0.72],
    ],
    pulse: 1.5,
    detail: 'Inside the sanctuary, allies gain a small shield and shed one hostile ailment each liturgy.',
  }),
  region('celestial-fracture', 'Celestial Fracture', 'cosmic', {
    ridges: [
      [-2.35, -0.7, 0.66],
      [2.05, 1.3, 0.62],
    ],
    pulse: 1.1,
    damage: 0.38,
    detail:
      'Two suspended meteor cores bend incoming drill projectiles sideways. Crossing the seam draws a cosmic strike.',
  }),
]);

export const expandedWorldshapes = new Set([...WORLDSHAPE_EXPANSION, ...WORLD_DOMAINS].map((p) => p.style));
export function solarBearing(region, tick, tickRate) {
  return Math.atan2(region.direction[0], region.direction[2]) + ((tick - region.formedTick) / tickRate) * 0.78;
}

export function expansionTerrainPulse(s, region, spec, command) {
  if (spec.domain) return domainPulse(s, region, spec, command);
  const { position, ownerId } = region,
    m = s.m;
  const allies = m.entities.get(ownerId)?.teamId;
  const distance = (e) => Math.hypot(e.position[0] - position[0], e.position[2] - position[2]);
  const inside = [...m.entities.values()]
    .filter((e) => e.alive && distance(e) <= spec.radius)
    .sort((a, b) => a.id.localeCompare(b.id));
  const opponents = inside.filter((e) => e.teamId !== allies);
  let targets;
  switch (spec.element) {
    case 'holy':
      for (const ally of inside.filter((e) => e.teamId === allies).slice(0, s.b.maxTargets)) {
        const ailment = ally.statuses.findIndex(
          (status) =>
            status.teamId !== allies &&
            ['poisoned', 'burning', 'obscured', 'bleeding', 'entangled', 'chilled'].includes(status.tag),
        );
        if (ailment >= 0) ally.statuses.splice(ailment, 1);
        if (ally.shields < 0.42) ally.shields = Math.min(0.42, ally.shields + 0.14);
      }
      return true;
    case 'sound':
      targets = opponents.filter((e) => distance(e) >= spec.radius * 0.44);
      break;
    case 'nature': {
      const field = { kind: 'disc', x: position[0], z: position[2], r: spec.radius };
      const elements = new Set(
        [...m.regions.values()]
          .filter((r) => r.expiresTick > m.tick && shapesOverlap(r.shape, field))
          .map((r) => r.element),
      );
      targets = elements.has('fire')
        ? []
        : opponents.filter((e) => distance(e) < spec.radius * (elements.has('water') ? 1 : 0.53));
      break;
    }
    case 'poison': {
      const hosts = opponents.filter((e) => e.statuses.some((st) => st.tag === 'poisoned'));
      targets = opponents.filter(
        (e) =>
          distance(e) <= 1.7 ||
          hosts.some(
            (host) => Math.hypot(host.position[0] - e.position[0], host.position[2] - e.position[2]) <= 1.8,
          ),
      );
      break;
    }
    case 'light': {
      const bearing = solarBearing(region, m.tick, m.budget.tickRate);
      targets = opponents.filter(
        (e) =>
          Math.abs(
            Math.cos(bearing) * (e.position[0] - position[0]) - Math.sin(bearing) * (e.position[2] - position[2]),
          ) <= 0.55,
      );
      break;
    }
    case 'cosmic':
      targets = opponents.filter(
        (e) =>
          Math.abs(
            region.direction[2] * (e.position[0] - position[0]) -
              region.direction[0] * (e.position[2] - position[2]),
          ) <= 0.85,
      );
      break;
    default:
      return false;
  }
  targets = targets.slice(0, s.b.maxTargets);
  if (
    targets.length &&
    !s.emit(command, {
      type: 'hit',
      targetIds: targets.map((e) => e.id),
      damage: spec.damage,
      shape: { kind: 'disc', x: position[0], z: position[2], r: spec.radius },
    })
  )
    return false;
  if (spec.element === 'light')
    for (const e of targets) e.statuses = e.statuses.filter((st) => st.tag !== 'obscured');
  return true;
}

/** Interior baffles damp incoming sound. At the outer shell the same wave
 * returns to its hostile source once, irrespective of the number of listeners. */
export function chamberEcho(s, event) {
  conductSpell(s, event);
  domainGuard(s, event);
  if (
    event.type !== 'hit' ||
    event.element !== 'sound' ||
    !event.damage ||
    event.tags.includes('chamber-echo') ||
    event.abilityUid === 'mechanics/worldshape/resonant-amphitheater'
  )
    return;
  for (const region of s.worldshape.regions.values()) {
    const spec = s.preset(region);
    if (spec.style !== 'resonant-amphitheater') continue;
    let reflect = false;
    for (const id of event.targetIds) {
      const listener = s.m.entities.get(id);
      if (!listener?.alive) continue;
      const radius = Math.hypot(
        listener.position[0] - region.position[0],
        listener.position[2] - region.position[2],
      );
      if (radius > spec.radius) continue;
      if (radius < spec.radius * 0.44) {
        event.damageByTarget = {
          ...event.damageByTarget,
          [id]: (event.damageByTarget?.[id] ?? event.damage) * 0.5,
        };
      } else reflect = true;
    }
    const source = s.m.entities.get(event.ownerId);
    if (
      reflect &&
      source?.alive &&
      source.teamId !== s.m.entities.get(region.ownerId)?.teamId &&
      Math.hypot(source.position[0] - region.position[0], source.position[2] - region.position[2]) <= spec.range &&
      !s.worldshape.blocked(region.position, source.position)
    ) {
      s.emit(
        { ...region, id: JSON.stringify([region.id, event.eventId, 'echo']) },
        {
          type: 'hit',
          targetIds: [source.id],
          damage: Math.min(0.65, event.damage * 0.42),
          tags: ['chamber-echo'],
        },
      );
    }
  }
}
