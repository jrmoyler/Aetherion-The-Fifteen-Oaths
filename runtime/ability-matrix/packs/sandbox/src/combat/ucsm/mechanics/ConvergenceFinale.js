import { resolvePair } from '../reactions.js';
import { shapeContains, shapesOverlap } from '../CombatStateManager.js';

const disc = (x, z, r) => ({ kind: 'disc', x, z, r });
const rail = (ax, az, bx, bz, r) => ({ kind: 'capsule', ax, az, bx, bz, r });

function preset(name, element, ingredientExample, detail, anticipation, damage, localShapes, beats) {
  return Object.freeze({
    uid: 'mechanics/convergence/' + name.toLowerCase().replaceAll(' ', '-'),
    name,
    family: 'convergence',
    pattern: element,
    element,
    ingredientExample,
    detail,
    anticipation,
    damage,
    localShapes,
    beats,
    life: 2.15,
    range: 18,
    radius: 3.8,
    cost: 21,
    cooldown: 7,
    recovery: 0.55,
    maxIngredients: 3,
    castAnim: 'cast2'
  });
}

// An index addresses the exact same oriented footprint used by the preview,
// strike, animation and secondary effect. Times are seconds after impact.
const beat = (time, shape, action, power) => ({ time, shape, action, power });
export const CONVERGENCE_FINALE = [
  preset(
    'Singularity Infusion',
    'gravity',
    'water',
    'The gravity well glides along your aim. Its two contracting rings carry the consumed element and strike at the moving center.',
    0.62,
    0.74,
    [disc(0, 0, 3.15), disc(0, 0, 1.95), disc(0, 0, 0.94)],
    [beat(0.48, 1, 'echo', 0.43), beat(0.95, 2, 'echo', 0.82)]
  ),
  preset(
    'Umbra Convergence',
    'shadow',
    'illusion',
    'Hide the captured imprint behind the left wing. The right wing emerges after a delay and releases the element on contact.',
    0.47,
    0.65,
    [rail(-2.4, 1.9, 0, 0, 0.96), rail(0, 0, 2.2, 2.8, 1.02)],
    [beat(0.69, 1, 'emerge', 0.56)]
  ),
  preset(
    'Annihilation Interface',
    'void',
    'arcane',
    'Close opposing blades across a rune. Their intersection fragments one hostile deployed construct, shortening its remaining life.',
    0.57,
    0.64,
    [rail(-2.4, -1.6, 2.4, 1.6, 1.05), rail(2.4, -1.6, -2.4, 1.6, 1.05), disc(0, 0, 1.1)],
    [beat(0.56, 2, 'breach', 0.68)]
  ),
  preset(
    'Vital Covenant',
    'blood',
    'holy',
    'Invest up to 18% of your vitality without falling below 20%. An enemy hit at the heart recovers the deposit in two installments.',
    0.5,
    0.61,
    [disc(0, 0, 2.05), disc(-1.95, 1.5, 1.45), disc(1.95, 1.5, 1.45)],
    [beat(0.35, 0, 'draw', 0.46), beat(0.69, 1, 'heal', 0.55), beat(0.91, 2, 'heal', 0.55)]
  ),
  preset(
    'Universal Spellforge',
    'arcane',
    'crystal',
    'Compile each distinct ingredient into a typed spell signature. The output blade releases those elements at diminishing power.',
    0.66,
    0.75,
    [disc(0, 0, 1.95), rail(0, 0, 0, 4.9, 0.86)],
    [beat(0.52, 1, 'compile', 0.69), beat(0.82, 1, 'compile', 0.42), beat(1.13, 1, 'compile', 0.24)]
  ),
  preset(
    'Phantasmal Synthesis',
    'illusion',
    'shadow',
    'The center mask divides. Two doubles strike their own chambers in sequence, each capped at 35% of the parent hit.',
    0.52,
    0.57,
    [disc(0, 0, 1.6), disc(-2.15, 1.25, 1.3), disc(1.65, 2.1, 1.3)],
    [beat(0.37, 1, 'copy', 0.35), beat(0.79, 2, 'copy', 0.35)]
  ),
  preset(
    'Chrono Convergence',
    'time',
    'motion',
    'The pendulum records enemies inside its face on impact. Two ticks replay the strike on recorded enemies who stay inside.',
    0.53,
    0.62,
    [disc(0, 0, 2.75)],
    [beat(0.52, 0, 'recall', 0.44), beat(1.19, 0, 'recall', 0.76)]
  ),
  preset(
    'Vector Fusion',
    'motion',
    'time',
    'Impart velocity to the captured spell. It travels along an aimed switchback, striking only when its moving front reaches an enemy.',
    0.41,
    0.59,
    [rail(0, -1.3, 0, 1.65, 1.02), rail(0, 1.65, 2.15, 3.25, 0.84), rail(2.15, 3.25, 1.2, 5.45, 0.72)],
    [beat(0.25, 0, 'echo', 0.35), beat(0.5, 1, 'echo', 0.52), beat(0.75, 2, 'echo', 0.76)]
  ),
  preset(
    'Cybernetic Integration',
    'tech',
    'force',
    'Deploy a relay at the hub. Its two emitters discharge the bound element in order. Destroying the relay interrupts the sequence.',
    0.49,
    0.62,
    [disc(0, 0, 1.8), disc(-2.25, -0.8, 1.25), disc(2.25, 0.8, 1.25)],
    [beat(0.22, 0, 'deploy', 1.3), beat(0.49, 1, 'relay', 0.45), beat(0.79, 2, 'relay', 0.55)]
  ),
  preset(
    'Kinetic Convergence',
    'force',
    'tech',
    'Redirect the captured impulse along your aim. Each piledriver shoe pushes enemies toward the next without crossing cover.',
    0.6,
    0.69,
    [disc(0, 0, 1.75), disc(0, 2.25, 1.4), disc(0, 4.55, 1.85)],
    [beat(0.33, 0, 'push', 0.38), beat(0.64, 1, 'push', 0.55), beat(0.97, 2, 'push', 0.88)]
  )
];

export function prepareFinale(s, c, ingredients, seen) {
  const owner = s.m.entities.get(c.ownerId);
  switch (s.preset(c).element) {
    case 'arcane':
      return {
        signatures: [...new Set(ingredients.map((r) => r.element))].map((element) => ({
          element,
          name: resolvePair(element, 'arcane').name
        }))
      };
    case 'blood': {
      const deposit = Math.min(owner.maxHealth * 0.18, Math.max(0, owner.health - owner.maxHealth * 0.2));
      const spent = deposit > 0 ? s.m.commitSpend({
        ownerId: owner.id, amount: deposit, abilityUid: s.preset(c).uid, element: 'blood',
        castId: c.id, mechanic: 'convergence', tags: ['blood-deposit']
      }) : { ok: true, amount: 0 };
      return { deposit: spent.ok ? spent.amount : 0 };
    }
    case 'time':
      return { recorded: seen };
    case 'motion':
      return { touched: new Set() };
    default:
      return {};
  }
}

export function gravityTravel(ageSeconds) {
  return Math.min(1.85, ageSeconds * 1.65);
}

function sampleTrajectory(s, cast, age) {
  const { command: c, preset: p, shapes, touched } = cast;
  const endTime = p.beats.at(-1).time;
  const seconds = age / s.m.budget.tickRate;
  const section = shapes[cast.next];
  const startTime = cast.next ? p.beats[cast.next - 1].time : 0;
  const duration = p.beats[cast.next].time - startTime;
  const fraction = Math.max(0, Math.min(1, (seconds - startTime) / duration));
  const previous = Math.max(0, Math.min(1, (seconds - 1 / s.m.budget.tickRate - startTime) / duration));
  const position = (f) => [
    section.ax + (section.bx - section.ax) * f,
    0,
    section.az + (section.bz - section.az) * f
  ];
  const from = position(previous),
    to = position(fraction);
  const front = rail(from[0], from[2], to[0], to[2], section.r);
  const targetIds = s.targets(c, front, false, { allowEgress: true, eligible: (id) => !touched.has(id) });
  if (targetIds.length && touched.size < s.b.maxTargets) {
    targetIds.splice(s.b.maxTargets - touched.size);
    if (
      s.emit(
        { ...c, id: c.id + ':response:' + age },
        {
          type: 'hit',
          targetIds,
          element: cast.ingredient,
          damage: p.beats[cast.next].power,
          castId: c.id,
          position: to,
          shape: front,
          depth: 1,
          tags: ['velocity-front']
        }
      )
    )
      targetIds.forEach((id) => touched.add(id));
  }
  if (fraction === 1 && cast.next < shapes.length - 1) cast.next++;
  return seconds < endTime;
}

export function isDeployedConstruct(region) {
  return ['bound-relay', 'construct', 'deployable'].includes(region.tag);
}

function redirect(s, c, ids, distance) {
  for (const id of ids) {
    const e = s.m.entities.get(id),
      from = e.position;
    const to = [from[0] + c.direction[0] * distance, from[1], from[2] + c.direction[2] * distance];
    if (Math.hypot(to[0], to[2]) >= s.b.arenaRadius || s.worldshape.blocked(from, to)) continue;
    s.m.setPosition(id, ...to);
    s.m.effects.push({ kind: 'convergence-step', targetId: id, position: to });
  }
}

export function stepFinale(s, cast, age) {
  const { command, preset, shapes, ingredient } = cast;
  if (preset.element === 'motion') return sampleTrajectory(s, cast, age);
  const stage = preset.beats[cast.next];
  if (!stage) return false;
  if (age < s.t(stage.time)) return true;
  const shape = { ...shapes[stage.shape] };
  if (preset.element === 'gravity') {
    const travel = gravityTravel(age / s.m.budget.tickRate);
    shape.x += command.direction[0] * travel;
    shape.z += command.direction[2] * travel;
  }
  const c = { ...command, id: command.id + ':response:' + cast.next };
  const area =
    shape.kind === 'disc' ? [shape.x, 0, shape.z] : [(shape.ax + shape.bx) / 2, 0, (shape.az + shape.bz) / 2];
  const base = { castId: command.id, shape, position: area, depth: 1 };
  const owner = s.m.entities.get(c.ownerId);
  if (stage.action === 'deploy') {
    if (
      !s.emit(c, {
        ...base,
        type: 'spawn',
        element: 'tech',
        tags: ['bound-relay'],
        durationTicks: s.t(stage.power)
      })
    )
      return false;
    cast.deviceId = 'rg:' + c.id + ':spawn';
  } else if (stage.action === 'heal') {
    if (cast.drewBlood && cast.deposit > 0 && owner?.alive) {
      s.m.commitHeal({
        ownerId: owner.id, targetId: owner.id, amount: cast.deposit / 2, abilityUid: preset.uid,
        element: preset.element, castId: command.id, mechanic: 'convergence', position: owner.position,
        tags: ['blood-return']
      });
    }
  } else {
    if (stage.action === 'relay' && !s.m.regions.has(cast.deviceId)) return false;
    const signature = cast.signatures?.[cast.next];
    if (stage.action === 'compile' && !signature) return false;
    const targetIds = s.targets(command, shape, false, {
      allowEgress: true,
      eligible: stage.action === 'recall' ? (id) => cast.recorded.has(id) : undefined
    });
    const element =
      signature?.element ??
      (['emerge', 'copy', 'relay', 'echo'].includes(stage.action) ? ingredient : preset.element);
    const damage = stage.action === 'copy' ? preset.damage * stage.power : stage.power;
    if (stage.action === 'breach') {
      // Only explicitly constructed, hostile regions qualify. Natural imprints
      // and friendly devices keep their lifetime and attribution.
      const construct = [...s.m.regions.values()]
        .filter((r) => r.teamId !== owner.teamId && isDeployedConstruct(r) && shapesOverlap(shape, r.shape))
        .sort((a, b) => a.id.localeCompare(b.id))[0];
      if (construct)
        construct.expiresTick = s.m.tick + Math.max(1, Math.floor((construct.expiresTick - s.m.tick) / 2));
    }
    if (['relay', 'compile', 'copy', 'emerge'].includes(stage.action)) {
      // A released signature also has a visible spatial payoff on an empty lane.
      const count = targetIds.length ? 2 : 1;
      if (!s.canEmit(count)) return false;
      s.emit(c, {
        ...base,
        type: 'terrain-impact',
        element,
        durationTicks: s.t(0.5),
        tags: [signature?.name ?? stage.action]
      });
    }
    if (targetIds.length) s.emit(c, { ...base, type: 'hit', targetIds, damage, element, tags: [stage.action] });
  }
  cast.next++;
  // Keep the last push's direction available through event ingestion this tick.
  return cast.next < preset.beats.length || stage.action === 'push';
}

/** Perfect counter filtering and damage resolution precede contact-only effects. */
export function commitFinaleContact(s, event) {
  if (event.type !== 'hit' || event.mechanic !== 'convergence' || event.depth !== 1 || !event.targetIds.length) return;
  const cast = s.convergence.responses.get(event.ownerId);
  if (!cast || cast.command.id !== event.castId) return;
  if (cast.preset.element === 'blood' && event.tags.includes('draw')) cast.drewBlood = true;
  if (cast.preset.element === 'force' && event.tags.includes('push'))
    redirect(s, cast.command, event.targetIds.filter(id => s.alive(id)), event.damage * 1.8);
}

/** A hostile contact with a deployed relay interrupts its bound payload. */
export function breakConvergenceRelay(s, event) {
  // The void interface fragments the selected construct on its closing beat.
  if (event.abilityUid === 'mechanics/convergence/annihilation-interface') return;
  if (!event.shape || !['hit', 'terrain-impact'].includes(event.type)) return;
  for (const cast of s.convergence.responses.values()) {
    if (!cast.deviceId) continue;
    const region = s.m.regions.get(cast.deviceId);
    if (!region || region.teamId === event.teamId || !shapesOverlap(region.shape, event.shape)) continue;
    s.m.regions.delete(region.id);
    s.m.cancelEvents((e) => e.castId === cast.command.id && e.depth === 1 && e.tags.includes('relay'));
  }
}
