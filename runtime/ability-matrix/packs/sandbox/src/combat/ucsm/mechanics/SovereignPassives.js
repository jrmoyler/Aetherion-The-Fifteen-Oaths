import { royalDefense, stepRoyalEcho } from './SovereignActions.js';
// Each form keeps its small counters on the active stance. Ending the form
// discards all accumulated progress, including a partly completed cadence.
const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
function storePower(active, amount, preset) {
  active.bank = Math.min(preset.bankCap, active.bank + amount);
}

export function onSovereignBlock(systems, active, blocked, defender, event) {
  royalDefense(systems, active, event, defender, blocked);
  const preset = systems.preset(active);
  if (preset.passive === 'regrowth' && systems.m.tick >= (active.nextRootTick ?? 0)) {
    const c = { ...active, id: active.id + ':root:' + systems.m.tick, position: [...defender.position] };
    const shape = { kind: 'disc', x: c.position[0], z: c.position[2], r: 2.2 };
    if (systems.emit(c, { type: 'terrain-impact', shape, durationTicks: systems.t(2) })) {
      active.nextRootTick = systems.m.tick + systems.t(1.5);
      systems.cue('reversal', { ...c, visualRadius: shape.r });
    }
  }
  if (preset.passive === 'facet') {
    // A layer forms on every second block. Cap only our addition so an
    // existing, stronger shield can never be reduced.
    active.facetStage = Math.min(3, (active.facetStage ?? 0) + 1);
    active.facets = ((active.facets ?? 0) + 1) % 2;
    if (!active.facets) defender.shields += Math.min(0.35, Math.max(0, 1 - defender.shields));
  }
  if (preset.passive === 'intercession') {
    const allies = [...systems.m.entities.values()].filter(ally => ally.id !== defender.id && ally.alive &&
      ally.teamId === defender.teamId && distance(ally.position, defender.position) <= 6 &&
      ally.shields < 1 && !systems.worldshape.blocked(defender.position, ally.position));
    allies.sort((a, b) => a.health / a.maxHealth - b.health / b.maxHealth || a.id.localeCompare(b.id));
    const ally = allies[0];
    if (ally) ally.shields += Math.min(1 - ally.shields, blocked * 0.75);
  }
}

export function onSovereignContact(systems, active, event) {
  const preset = systems.preset(active);
  const owner = systems.m.entities.get(active.ownerId);
  if (!['cadence','venom','horizon','slipstream'].includes(preset.passive)) return;
  const enemies = event.targetIds.map(id => systems.m.entities.get(id))
    .filter(target => target?.alive && target.teamId !== owner.teamId && event.damageByTarget?.[target.id] !== 0);
  const contactId = event.castId ?? event.sourceCastId ?? event.eventId;
  if (!enemies.length || active.recentContactCasts?.includes(contactId)) return;
  active.recentContactCasts ??= [];
  active.recentContactCasts.push(contactId);
  if (active.recentContactCasts.length > 16) active.recentContactCasts.shift();
  if (preset.passive === 'cadence') {
    const gap = systems.m.tick - (active.lastBeat ?? -Infinity);
    active.lastBeat = systems.m.tick;
    active.beats = gap >= systems.t(0.3) && gap <= systems.t(1.25) ? (active.beats ?? 0) + 1 : 1;
    if (active.beats === 3) {
      storePower(active, 0.85, preset);
      active.beats = 0;
    }
  }
  if (preset.passive === 'slipstream' && (active.airStepUntil ?? 0) > systems.m.tick) {
    const c = { ...active, id: active.id + ':juggle:' + event.eventId, position: [...owner.position] };
    if (systems.emit(c, { type:'hit', targetIds:[enemies[0].id], damage:0.3, tags:['cyclone-juggle'] }))
      systems.cue('reversal', { ...c, from:[...enemies[0].position] });
  }
  if (preset.passive === 'venom') {
    const inSequence = systems.m.tick <= (active.venomUntil ?? -1);
    active.mutation = Math.min(3, inSequence ? (active.mutation ?? 0) + 1 : 1);
    active.venomUntil = systems.m.tick + systems.t(2);
    const strength = 0.11 * active.mutation;
    if (active.mutation === 3) {
      const c = { ...active, id: active.id + ':mutation:' + event.eventId, position: [...enemies[0].position] };
      systems.emit(c, { type:'hit', targetIds:[enemies[0].id], damage: strength });
    }
    // Only previously poisoned targets feed the regent. Apply the supplement
    // to those targets alone when a standard cast has an explicit damage value.
    for (const target of enemies) {
      if (!target.statuses.some(status => status.tag === 'poisoned')) continue;
      storePower(active, strength, preset);
      if (event.damage > 0) {
        event.damageByTarget ??= {};
        event.damageByTarget[target.id] = Math.min(10, (event.damageByTarget[target.id] ?? event.damage) + strength);
      }
    }
  }
  if (preset.passive === 'horizon') {
    const trail = { start:[...owner.position], end:[...enemies[0].position], tick:systems.m.tick };
    systems.cue('sun-trail', { family:'stance', uid:active.uid, ownerId:active.ownerId,
      id:active.id + ':trail:' + event.eventId, position:trail.start, end:trail.end });
    const previous = active.sunTrail;
    active.sunTrail = trail;
    if (!previous || trail.tick - previous.tick > systems.t(2.5)) return;
    const crossing = crossTrails(previous, trail);
    if (!crossing) return;
    const c = { ...active, id:active.id + ':cross:' + event.eventId, position:crossing };
    if (systems.area(c, { kind:'disc', x:crossing[0], z:crossing[2], r:1.35 }, 0.65)) {
      storePower(active, 0.45, preset);
      systems.cue('reversal', { ...c, visualRadius:1.35 });
    }
  }
}

// A shared endpoint at the caster's feet is not a crossing.
function crossTrails(first, second) {
  const [ax,,az] = first.start, [bx,,bz] = second.start;
  const dx=first.end[0]-ax, dz=first.end[2]-az, ex=second.end[0]-bx, ez=second.end[2]-bz;
  const determinant=dx*ez-dz*ex;
  if (Math.abs(determinant)<1e-6) return null;
  const t=((bx-ax)*ez-(bz-az)*ex)/determinant, u=((bx-ax)*dz-(bz-az)*dx)/determinant;
  if (t<=0.04 || t>=0.96 || u<=0.04 || u>=0.96) return null;
  return [ax+t*dx,0,az+t*dz];
}

export function stepSovereignForm(systems, active, owner) {
  const preset = systems.preset(active);
  if (active.echo) stepRoyalEcho(systems, active);
  if (preset.passive !== 'slipstream') return;
  const last = active.trailPosition ?? owner.position;
  const step = distance(owner.position, last);
  active.trailPosition = [...owner.position];
  // Teleports reset the trail instead of charging it across the entire arena.
  if (step > 2) { active.trailLength = 0; return; }
  active.trailLength = (active.trailLength ?? 0) + step;
  if (active.trailLength >= 3) {
    active.trailLength -= 3;
    active.airStepUntil = systems.m.tick + systems.t(.75);
    storePower(active, 0.3, preset);
  }
}
