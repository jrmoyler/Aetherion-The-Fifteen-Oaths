// Targeted casts use horizontal distances, just like shared/sim/combat.js.
// A rig's visual bounds change between LODs. Use the creature definition instead.
import { ARCHETYPES } from '../../../shared/creatures.js';

export function lockReach(ability, actor) {
  const range = ability.range ?? 10;
  const creature = actor.creature;
  const height = ARCHETYPES[creature?.archetype]?.height;
  const radius = actor.kind === 'player' ? .45
    : height ? .5 + height * .25 * (creature.scale ?? 1) : .5;
  switch (ability.shape) {
    case 'melee': return range + .8 + radius;
    case 'projectile': return range + 6;
    case 'line': return range + Math.max(.8, ability.radius ?? 1) + radius;
    case 'zone': return range + Math.max(1.5, ability.radius ?? 3) + radius;
    default: return range;
  }
}

export function assessLock(ctx, origin, actor, reach, forward, minFacing = -1) {
  const pos = actor.position;
  if (!pos || actor.visible === false || actor.alive === false || Math.abs(pos.y - origin.y) > 8) return null;
  const dx = pos.x - origin.x, dz = pos.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (!(distance <= reach)) return null;
  const facing = distance > .01 ? (dx * forward.x + dz * forward.z) / distance : 1;
  if (facing < minFacing || ctx.collision?.blocked?.(origin.x, origin.z, pos.x, pos.z, origin.y + 1)) return null;
  return { actor, score: distance * (1 + (1 - facing) * .65) };
}

// Deterministic tie breaks keep target cycling independent of network insertion order.
export function compareLocks(a, b) {
  return a.score - b.score || String(a.actor.id).localeCompare(String(b.actor.id));
}
