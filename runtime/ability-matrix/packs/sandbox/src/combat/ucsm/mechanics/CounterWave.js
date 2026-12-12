import { finalCounters, finalReturnDamage } from './CounterFinale.js';
export function counterWave(counter) {
  return [
    counter('vacuum-riposte', 'Vacuum Riposte', 'wind', {
      detail: 'Slip a melee strike at close range and drive a pressure blade back along its contact plane.',
      damage: 1.15,
      meleeReach: 5,
      perfect: 0.15,
      cooldown: 1.8
    }),
    counter('dissonance-break', 'Dissonance Break', 'sound', {
      detail: 'A tuning fork cancels a pulse and extends its source’s mechanic recovery by 0.65 s.',
      damage: 0.75,
      disrupt: 0.65,
      perfect: 0.12,
      cooldown: 1.9
    }),
    counter('briar-retribution', 'Briar Retribution', 'nature', {
      detail: 'Thorns bind the attacker. Its next ordinary strike deals half damage while entangled.',
      damage: 0.7,
      bind: 0.5,
      cooldown: 2
    }),
    counter('antivenom-paradox', 'Antivenom Paradox', 'poison', {
      detail: 'Isolate a poison hit, shed your poison and return a dose proportional to the toxin’s intensity.',
      damage: 0.55,
      antidote: 0.32,
      partial: 0.24,
      cooldown: 2
    }),
    counter('flashpoint-riposte', 'Flashpoint Riposte', 'light', {
      detail:
        'A pinhole lens marks the attacker. Your team’s next hit while it is illuminated deals 35% more damage.',
      damage: 0.75,
      expose: 1.35,
      perfect: 0.1,
      cooldown: 1.55
    }),
    counter('divine-intercession', 'Divine Intercession', 'holy', {
      detail: 'Intercept a hit on yourself or an ally within six metres and shield the protected target.',
      damage: 0.55,
      allyShield: 0.32,
      aidRadius: 6,
      perfect: 0.16,
      cooldown: 2.3
    }),
    counter('stellar-return', 'Stellar Return', 'cosmic', {
      detail: 'Compress an incoming ranged hit into a star. The return banks up to 1.2 extra damage.',
      damage: 0.5,
      store: 0.7,
      rangedThreshold: 3,
      cooldown: 2.1
    }),
    ...finalCounters(counter)
  ];
}

const distance = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]);

export function eligibleThreat(p, defender, source, hit) {
  if (p.counterEffect === 'motion') return hit.tags.includes('rush') || hit.tags.includes('melee') || hit.element === 'motion';
  if (p.counterEffect === 'arcane') return !hit.tags.includes('melee');
  if (p.meleeReach) return !hit.tags.includes('projectile') && distance(defender, source) <= p.meleeReach;
  if (p.antidote) return hit.element === 'poison';
  if (p.store)
    return (
      !hit.tags.includes('melee') &&
      (hit.tags.includes('projectile') || distance(defender, source) >= p.rangedThreshold)
    );
  if (p.disrupt)
    return (
      !hit.tags.includes('melee') &&
      (hit.tags.includes('pulse') ||
        hit.tags.includes('projectile') ||
        ['sound', 'arcane', 'fire', 'storm', 'light', 'cosmic', 'force'].includes(hit.element))
    );
  return true;
}

export function counterDamage(p, target, event) {
  if (p.store) return p.damage + Math.min(1.2, (event.damageByTarget?.[target.id] ?? event.damage ?? 0) * p.store);
  if (p.antidote)
    return p.damage + p.antidote * Math.min(3, event.intensityByTarget?.[target.id] ?? event.intensity);
  return finalReturnDamage(p, target, event);
}

export function rewardCounter(p, defender, source, systems) {
  if (p.antidote) defender.statuses = defender.statuses.filter((s) => s.tag !== 'poisoned');
  if (p.allyShield) defender.shields = Math.max(defender.shields, Math.min(1, defender.shields + p.allyShield));
  if (p.disrupt && (systems.actors.has(source.id) || systems.actors.size < systems.b.maxActors)) {
    const actor = systems.actor(source.id);
    actor.recoveryUntil = Math.max(actor.recoveryUntil, systems.m.tick + systems.t(p.disrupt));
  }
}

// A pre-existing stack retains its original source. Record the counter separately
// so reapplying an ordinary status cannot grant or prolong a counter bonus.
export function attachCounterMark(systems, hit) {
  if (hit.type !== 'hit' || !hit.tags.includes('counter-return')) return;
  const p = systems.preset({ uid: hit.abilityUid, family: 'counter' });
  if (!p.bind && !p.expose) return;
  const tag = p.bind ? 'entangled' : 'illuminated';
  for (const id of hit.targetIds) {
    const status = systems.m.entities.get(id)?.statuses.find((s) => s.tag === tag);
    if (status)
      status.counterMark = {
        factor: p.bind ?? p.expose,
        team: hit.teamId,
        until: systems.m.tick + systems.t(systems.m.budget.exposure)
      };
  }
}

// Direct marks are consumed only by a surviving eligible hit after guard filtering.
export function resolveCounterMarks(systems, hit) {
  if (!hit.targetIds.length || hit.tags.includes('counter-return') || hit.tags.includes('uncounterable')) return;
  const source = systems.m.entities.get(hit.ownerId);
  if (!source) return;
  const bind = source.statuses.find((s) => s.tag === 'entangled' && s.counterMark?.until > systems.m.tick);
  let boundContact = false;
  for (const id of hit.targetIds) {
    const target = systems.m.entities.get(id);
    if (!target?.alive || target.teamId === source.teamId) continue;
    let amount = hit.damageByTarget?.[id] ?? hit.damage;
    if (!(amount > 0)) continue;
    if (bind) {
      amount *= bind.counterMark.factor;
      boundContact = true;
    }
    const exposure = target.statuses.find(
      (s) =>
        s.tag === 'illuminated' && s.counterMark?.team === source.teamId && s.counterMark.until > systems.m.tick
    );
    if (exposure) {
      amount *= exposure.counterMark.factor;
      delete exposure.counterMark;
    }
    if (bind || exposure) hit.damageByTarget = { ...hit.damageByTarget, [id]: Math.min(10, amount) };
  }
  if (boundContact) delete bind.counterMark;
}

export function alliedWindow(systems, windows, target) {
  if (!target?.alive) return;
  // First-opened eligible guard has priority when multiple allies intercede.
  for (const w of windows.values()) {
    const owner = systems.m.entities.get(w.ownerId);
    const radius = systems.preset(w).aidRadius;
    if (
      radius &&
      owner?.alive &&
      owner.teamId === target.teamId &&
      distance(owner, target) <= radius &&
      !systems.worldshape.blocked(owner.position, target.position)
    )
      return w;
  }
}

// Use the selected guard's authored threat in both practice controls. Keep
// ordinary drill projectiles at their existing strength and cadence.
export function counterPracticeHit(preset, drill = false) {
  if (preset?.practiceHit) return preset.practiceHit;
  const damage = drill ? 0.3 : 0.4;
  if (preset?.uid === 'mechanics/counter/faultline-retort') return {element:'earth',damage,tags:['heavy','melee']};
  if (preset?.uid === 'mechanics/counter/shatterpoint-reversal') return {element:'fire',damage,tags:['melee']};
  if (preset?.uid === 'mechanics/counter/undertow-reversal') return {element:'motion', damage, tags:['rush']};
  if (preset?.uid === 'mechanics/counter/facet-reprisal') return {element:'fire', damage, tags:['projectile']};
  const tag = preset?.meleeReach ? 'melee' : (drill || preset?.store) ? 'projectile' : 'pulse';
  return { element: preset?.antidote ? 'poison' : 'fire', damage, tags: [tag] };
}

// A crystal corner reflector returns a projectile along its incident line.
// Resolve its first live contact along that line, including actors which have
// moved between release and impact. The defender and allies cannot be struck.
export function reflectedContact(s, defender, source, hit, range) {
  const from=defender.position, origin=hit.sourcePosition ?? source.position;
  const dx=origin[0]-from[0], dz=origin[2]-from[2], length=Math.hypot(dx,dz);
  if(length<.001) return source;
  const x=dx/length,z=dz/length;
  let closest, near=Infinity;
  for(const actor of s.m.entities.values()){
    if(!actor.alive || actor.teamId===defender.teamId) continue;
    const ax=actor.position[0]-from[0], az=actor.position[2]-from[2], depth=ax*x+az*z;
    if(depth<0 || depth>range || depth>=near || Math.abs(ax*z-az*x)>.4) continue;
    if(s.worldshape.blocked(from,actor.position))continue;
    closest=actor; near=depth;
  }
  return closest;
}

// A two-contact drill exposes whether freezing the attacking limb actually
// stops its follow-through. Both contacts pass through normal hit filtering.
export function submitCounterPracticeStrike(manager,preset,event){
  manager.submit(event);
  if(preset?.uid === 'mechanics/counter/shatterpoint-reversal'){
    manager.submit({...event,eventId:(event.eventId??'practice:'+manager.tick)+':follow-through'});
  }
}
