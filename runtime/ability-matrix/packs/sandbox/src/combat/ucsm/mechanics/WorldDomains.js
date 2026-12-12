// Final ten Worldshaping regions. Local coordinates use +Z along the cast.
import { shapesOverlap } from '../CombatStateManager.js';

function domain(name, element, pulse, damage, ridges, detail, extra = {}) {
  const style = name.toLowerCase().replaceAll(' ', '-');
  return Object.freeze({
    family: 'worldshape',
    uid: 'mechanics/worldshape/' + style,
    name,
    style,
    element,
    domain: true,
    range: 18,
    life: 10,
    cost: 25,
    cooldown: 14,
    radius: 4.35,
    anticipation: 0.65,
    recovery: 0.55,
    castAnim: 'cast3',
    height: 0,
    pulse,
    damage,
    ridges,
    detail,
    ...extra
  });
}

export const WORLD_DOMAINS = Object.freeze([
  domain(
    'The Inverted Expanse',
    'gravity',
    1.0,
    0.12,
    [
      [-2.7, -1, 0.65],
      [2.7, 1, 0.65]
    ],
    'Inverted cairns expel opponents radially from their center on every gravity tide. Cover stops the displacement.'
  ),
  domain(
    'The Endless Dusk',
    'shadow',
    0.95,
    0.15,
    [
      [-2.65, 1.45, 0.68],
      [2.7, -1.5, 0.63]
    ],
    'Step into either dark pool to emerge at the other. The eclipse extinguishes illumination. Allies inside take half damage from strikes originating outside the dusk.'
  ),
  domain(
    'The Hollow Frontier',
    'void',
    1.1,
    0.19,
    [
      [-2.5, 0.4, 0.59],
      [2.5, -0.4, 0.59]
    ],
    'A hollow aperture scars the central seam. Hostile weave anchors crossing the gap cannot sustain links. When it consumes an overlapping hostile spell imprint the rupture reaches the entire field.'
  ),
  domain(
    'The Crimson Biome',
    'blood',
    0.95,
    0.17,
    [
      [-2.65, -0.65, 0.78],
      [2.35, 0.85, 0.72]
    ],
    'Blood-crystal thorns mark nearby opponents. A pulse touching a bleeding foe restores vitality to the most wounded ally inside the biome.'
  ),
  domain(
    'Leyline Dominion',
    'arcane',
    0.85,
    0.17,
    [
      [-2.4, -2.0, 0.6],
      [2.4, -2.0, 0.6],
      [0, 2.9, 0.56]
    ],
    'Casting a spell onto either rune channel relays its energy to opponents on both lanes. Standing where the leylines cross doubles the discharge.'
  ),
  domain(
    'Unreliable Reality',
    'illusion',
    0.95,
    0.13,
    [],
    'Walk through the phantom arches. Left and right mirages trade places each pulse, deceiving opponents on the illuminated side and weakening their outgoing hits.',
    {
      apparitions: [
        [-2.4, 0, 0.81],
        [2.4, 0, 0.81]
      ]
    }
  ),
  domain(
    'Epoch Overlap',
    'time',
    0.85,
    0.4,
    [
      [-2.65, -0.75, 0.66],
      [2.55, 0.85, 0.65]
    ],
    'Chronometers raise a causeway, then restore the originally open ground on alternating beats. A recorded position detonates one beat later, allowing its occupant to step clear.'
  ),
  domain(
    'Kinetic Landscape',
    'motion',
    0.9,
    0.15,
    [
      [-2.2, -0.8, 0.52],
      [2.2, 1.15, 0.52]
    ],
    'A moving platform shuttles down the runway. Walking across the accelerator carries you downstream. A pulse launches enemies along the central runway until a solid ridge intervenes.',
    { current: 0.48 }
  ),
  domain(
    'Nanoforge Territory',
    'tech',
    0.8,
    0.15,
    [
      [-2.5, 1, 0.64],
      [2.5, 1, 0.64]
    ],
    'Twin sensor towers flank a raised, modular deck and acquire the nearest intruder. A sustained lock forges a second, stronger projectile against that target.'
  ),
  domain(
    'Bastion Geometry',
    'force',
    1.05,
    0.24,
    [
      [-2.35, 0, 0.85],
      [2.35, 0, 0.85],
      [2.12, 2.65, 0.62]
    ],
    'Three buttresses provide cover around a walkable bridge with sloping approaches. The rear half of the bastion shields allies, while the forward half sends a shock through opponents.'
  )
]);

const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const lateral = (r, p) => (p[0] - r.position[0]) * r.direction[2] - (p[2] - r.position[2]) * r.direction[0];
const forward = (r, p) => (p[0] - r.position[0]) * r.direction[0] + (p[2] - r.position[2]) * r.direction[2];

function push(s, entity, dx, dz) {
  const p = entity.position,
    end = [p[0] + dx, p[1], p[2] + dz];
  if (Math.hypot(end[0], end[2]) > s.b.arenaRadius || s.worldshape.movementBlocked(p, end, 0.4)) return;
  s.m.setPosition(entity.id, ...end);
  s.m.effects.push({ kind: 'terrain-step', targetId: entity.id, position: end });
}

// Each pulse either commits the complete rule or retries on the next tick.
export function domainPulse(s, r, spec, c) {
  const m = s.m,
    team = m.entities.get(r.ownerId)?.teamId;
  const inside = [...m.entities.values()]
    .filter((e) => e.alive && distance(e.position, r.position) <= spec.radius)
    .sort((a, b) => a.id.localeCompare(b.id));
  const allies = inside.filter((e) => e.teamId === team),
    foes = inside.filter((e) => e.teamId !== team);
  const field = { kind: 'disc', x: r.position[0], z: r.position[2], r: spec.radius };
  const beat = r.pulseCount ?? 0;
  let targets = foes,
    scale = 1,
    consumed,
    echoes,
    locked;
  const extra = [];
  switch (spec.element) {
    case 'void':
      consumed = [...m.regions.values()].find(
        (other) =>
          other.teamId !== team &&
          other.expiresTick > m.tick &&
          // Mechanic regions can own collision or timed followups. Only ordinary imprints may be dissolved.
          other.sourceUid &&
          !other.sourceUid.startsWith('mechanics/') &&
          shapesOverlap(field, other.shape)
      );
      targets = consumed ? foes : foes.filter((e) => Math.abs(lateral(r, e.position)) <= 0.85);
      break;
    case 'arcane':
      targets = foes.filter(
        (e) => Math.min(Math.abs(forward(r, e.position)), Math.abs(lateral(r, e.position))) <= 0.65
      );
      break;
    case 'illusion':
      targets = foes.filter((e) => (beat % 2 ? -1 : 1) * lateral(r, e.position) >= -0.02);
      break;
    case 'time':
      echoes = beat % 2 ? (r.recorded ?? []) : foes.slice(0, s.b.maxTargets).map((e) => [...e.position]);
      targets = beat % 2 ? foes.filter((e) => echoes.some((p) => distance(p, e.position) <= 1.1)) : [];
      break;
    case 'motion':
      targets = foes.filter((e) => Math.abs(lateral(r, e.position)) <= 1.2);
      break;
    case 'tech':
      locked = [...foes].sort((a, b) => distance(a.position, r.position) - distance(b.position, r.position))[0];
      targets = locked ? [locked] : [];
      scale = locked && locked.id === r.lockId ? 2.1 : 1;
      break;
    case 'force':
      targets = foes.filter((e) => forward(r, e.position) >= 0);
      break;
  }
  targets = targets.slice(0, s.b.maxTargets);
  if (spec.element === 'arcane') {
    for (const e of targets)
      if (Math.max(Math.abs(forward(r, e.position)), Math.abs(lateral(r, e.position))) <= 0.65) extra.push(e.id);
  }
  const ordinary = targets.map((e) => e.id).filter((id) => !extra.includes(id));
  if (!s.canEmit(Number(ordinary.length > 0) + Number(extra.length > 0))) return false;
  for (const [ids, multiplier] of [
    [ordinary, scale],
    [extra, 2]
  ]) {
    if (ids.length)
      s.emit(
        { ...c, id: c.id + ':' + multiplier },
        {
          type: 'hit',
          shape: field,
          targetIds: ids,
          damage: spec.damage * multiplier,
          tags: ['domain-pulse']
        }
      );
  }
  const marked = targets.map((e) => e.id);
  let note = spec.element,
    focus = targets.map((e) => [...e.position]);
  switch (spec.element) {
    case 'gravity':
      for (const e of targets) {
        const d = distance(e.position, r.position);
        push(
          s,
          e,
          d ? (1.25 * (e.position[0] - r.position[0])) / d : r.direction[0] * 1.25,
          d ? (1.25 * (e.position[2] - r.position[2])) / d : r.direction[2] * 1.25
        );
      }
      break;
    case 'shadow':
      for (const ally of allies.slice(0, s.b.maxTargets)) {
        if ([-1, 1].some((sign) => distance(ally.position, domainPoint(r, sign * 1.8, 0)) <= 0.85)) {
          m._addStatus(
            ally,
            'obscured',
            { eventId: c.id, abilityUid: spec.uid, ownerId: r.ownerId, teamId: team },
            s.t(spec.pulse + 0.15)
          );
        }
      }
      for (const e of targets) e.statuses = e.statuses.filter((st) => st.tag !== 'illuminated');
      break;
    case 'void':
      if (consumed) {
        m.regions.delete(consumed.id);
        note = 'rupture';
      }
      break;
    case 'blood': {
      const bleeding = targets.some((e) =>
        e.statuses.some((st) => st.tag === 'bleeding' && st.expiresTick > m.tick)
      );
      const patient = allies
        .filter((e) => e.health < e.maxHealth)
        .sort((a, b) => a.health / a.maxHealth - b.health / b.maxHealth)[0];
      if (bleeding && patient) {
        const healed = m.commitHeal({
          ownerId: r.ownerId, targetId: patient.id, amount: 0.16, abilityUid: spec.uid,
          element: 'blood', castId: c.id, mechanic: 'worldshape', position: patient.position,
          tags: ['transfusion']
        });
        if (healed.ok) {
          marked.push(patient.id);
          focus.push([...patient.position]);
          note = 'transfusion';
        }
      }
      break;
    }
    case 'arcane':
      if (extra.length) note = 'nexus';
      break;
    case 'illusion':
      note = beat % 2 ? 'left' : 'right';
      break;
    case 'time':
      r.restored = beat % 2 === 1;
      r.recorded = beat % 2 ? [] : echoes;
      focus = echoes;
      note = beat % 2 ? 'replay' : 'record';
      break;
    case 'motion':
      for (const e of targets) push(s, e, r.direction[0] * 1.35, r.direction[2] * 1.35);
      break;
    case 'tech':
      r.lockId = locked?.id;
      note = scale > 1 ? 'locked' : 'acquire';
      break;
    case 'force':
      for (const e of allies.filter((a) => forward(r, a.position) < 0).slice(0, s.b.maxTargets)) {
        if (e.shields < 0.45) {
          e.shields = Math.min(0.45, e.shields + 0.15);
          marked.push(e.id);
          focus.push([...e.position]);
        }
      }
      break;
  }
  r.pulseCount = beat + 1;
  Object.assign(c, { domainBeat: note, domainTargets: marked, domainFocus: focus });
  return true;
}

// Defensive terrain is evaluated on the incoming event, after counter filtering.
export function domainGuard(s, event) {
  if (event.type !== 'hit' || !event.damage) return;
  const source = s.m.entities.get(event.ownerId);
  for (const r of s.worldshape.regions.values()) {
    const p = s.preset(r),
      team = s.m.entities.get(r.ownerId)?.teamId;
    if (!p.domain || (p.element !== 'shadow' && p.element !== 'illusion') || team === event.teamId) continue;
    const sourcePosition = event.sourcePosition ?? source?.position ?? event.position;
    const fromOutside = distance(sourcePosition, r.position) > p.radius;
    const deceived =
      !fromOutside &&
      source?.statuses.some((st) => st.tag === 'deceived' && st.sourceUid === r.uid && st.expiresTick > s.m.tick);
    if (!(p.element === 'shadow' ? fromOutside : deceived)) continue;
    for (const id of event.targetIds) {
      const e = s.m.entities.get(id);
      if (
        !e?.alive ||
        e.teamId !== team ||
        (p.element === 'shadow' && distance(e.position, r.position) > p.radius)
      )
        continue;
      event.damageByTarget ??= {};
      event.damageByTarget[id] =
        (event.damageByTarget[id] ?? event.damage) * (p.element === 'shadow' ? 0.5 : 0.65);
    }
  }
}

export function domainPoint(r, side, ahead) {
  return [
    r.position[0] + r.direction[2] * side + r.direction[0] * ahead,
    0,
    r.position[2] - r.direction[0] * side + r.direction[2] * ahead
  ];
}
export const platformAt = (age) => 2.42 * Math.sin(age * 1.18);
export function domainHeight(r, p, point, age) {
  const side = Math.abs(lateral(r, point)),
    z = forward(r, point);
  if (p.element === 'force' && side < 1.06)
    return Math.max(0, Math.min(0.75, ((3.65 - Math.abs(z)) * 0.75) / 1.45));
  if (p.element === 'motion' && side <= 1.04 && Math.abs(z - platformAt(age)) <= 0.72) return 0.4;
  if (p.element === 'tech' && side <= 1.35 && Math.abs(z) <= 1.02) return 0.27;
  if (p.element === 'time' && !r.restored && side <= 1.15 && Math.abs(z) <= 2.2) return 0.52;
  return 0;
}

export function crossedDuskGate(r, from, to) {
  for (const sign of [-1, 1]) {
    const gate = domainPoint(r, sign * 1.8, 0);
    if (distance(from, gate) <= 0.62 || distance(to, gate) > 0.62) continue;
    return domainPoint(r, -sign * 1.8, 0);
  }
  return null;
}

export function domainSuppressesAnchor(s, anchor) {
  for (const r of s.worldshape.regions.values()) {
    if (r.expiresTick <= s.m.tick || !s.alive(r.ownerId) || s.preset(r).style !== 'the-hollow-frontier') continue;
    if (
      s.m.entities.get(r.ownerId)?.teamId !== s.m.entities.get(anchor.ownerId)?.teamId &&
      distance(r.position, anchor.position) <= s.preset(r).radius &&
      Math.abs(lateral(r, anchor.position)) <= 0.85
    )
      return true;
  }
  return false;
}

export function conductSpell(s, event) {
  if (event.mechanic !== 'standard' || !['cast-start', 'terrain-impact'].includes(event.type)) return;
  for (const r of s.worldshape.regions.values()) {
    const p = s.preset(r);
    if (p.style !== 'leyline-dominion' || s.m.entities.get(r.ownerId)?.teamId !== event.teamId) continue;
    const at = event.position,
      key = event.castId ?? event.eventId;
    if (
      r.conductedSpells?.has(key) ||
      distance(r.position, at) > p.radius ||
      Math.min(Math.abs(forward(r, at)), Math.abs(lateral(r, at))) > 0.65
    )
      continue;
    const ids = [...s.m.entities.values()]
      .filter(
        (e) =>
          e.alive &&
          e.teamId !== event.teamId &&
          distance(r.position, e.position) <= p.radius &&
          Math.min(Math.abs(forward(r, e.position)), Math.abs(lateral(r, e.position))) <= 0.65
      )
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, s.b.maxTargets)
      .map((e) => e.id);
    const c = {
      ...r,
      id: r.id + ':relay:' + event.eventId,
      domainBeat: 'conduct',
      domainTargets: ids,
      domainFocus: ids.map((id) => [...s.m.entities.get(id).position])
    };
    if (
      ids.length &&
      s.emit(c, { type: 'hit', targetIds: ids, damage: p.damage * 2, tags: ['conducted-spell'] })
    ) {
      r.conductedSpells ??= new Set();
      r.conductedSpells.add(key);
      s.cue('terrain-pulse', c);
    }
  }
}
