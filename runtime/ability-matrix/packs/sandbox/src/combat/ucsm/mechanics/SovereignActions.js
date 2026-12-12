// A click on the ground issues a directed stance attack. A close aim uses
// the short form, a distant aim the long form. Only one form can own the input.
const disc = (position, r) => ({ kind: 'disc', x: position[0], z: position[2], r });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const lane = (from, to, r) => ({ kind: 'capsule', ax: from[0], az: from[2], bx: to[0], bz: to[2], r });

function step(ctx, side, forward) {
  const { owner, origin, direction, systems } = ctx;
  const end = [
    origin[0] + side * direction[2] + forward * direction[0],
    origin[1],
    origin[2] - side * direction[0] + forward * direction[2]
  ];
  const length = Math.hypot(end[0], end[2]);
  if (length > systems.b.arenaRadius) {
    end[0] *= systems.b.arenaRadius / length;
    end[2] *= systems.b.arenaRadius / length;
  }
  owner.position = systems.worldshape.move(origin, end);
  return dist(owner.position, origin);
}

function conductionTarget(systems, owner, aim) {
  const marked = [...systems.m.entities.values()].filter(e => e.alive && e.teamId !== owner.teamId &&
    e.statuses.some(status => status.tag === 'charged' && status.expiresTick > systems.m.tick));
  const target = marked.filter(e => dist(e.position,aim) <= 1.3)
    .sort((a,b) => dist(a.position,aim)-dist(b.position,aim) || a.id.localeCompare(b.id))[0];
  if (!target || !marked.some(e=>e!==target && dist(e.position,owner.position)<=3 &&
    dist(e.position,target.position)<=4)) return null;
  return systems.worldshape.blocked(owner.position,target.position) ? null : target;
}

const actions = {
  chain({ owner, origin, target, systems, flash }) {
    const length=dist(origin,target.position);
    if (length <= .8) return;
    const travel=(length-.8)/length;
    const end=[origin[0]+(target.position[0]-origin[0])*travel,origin[1],origin[2]+(target.position[2]-origin[2])*travel];
    owner.position=systems.worldshape.move(origin,end);
    flash('conduction-dash',owner.position);
  },
  tide(input) {
    const {active,origin,owner,systems,cast,flash}=input;
    if (!step(input,0,Math.min(3.35,dist(origin,input.aim)))) return;
    active.dodgeFrom=origin;
    active.dodgeTo=[...owner.position];
    const shape=lane(origin,owner.position,.55);
    systems.emit(cast,{type:'terrain-impact',shape,tags:['tidal-wake']});
    flash('liquid-dodge',owner.position);
  },
  orrery({ active, close, strike, aim }) {
    const order = (active.orbits ??= [0, 1, 2]);
    if (close) order.push(order.shift());
    else order.unshift(order.pop());
    const radius = [1.3, 2, 2.7][order[0]];
    strike(disc(aim, radius), [0.65, 0.52, 0.4][order[0]], 'orbit-' + order.join(''));
  },
  mass(input) {
    const { active, strike, aim, owner } = input;
    active.heavy = !active.heavy;
    if (!active.heavy) step(input, 1.2, 0.35);
    strike(
      disc(active.heavy ? aim : owner.position, active.heavy ? 2.4 : 1.45),
      active.heavy ? 0.88 : 0.34,
      active.heavy ? 'heavy-impact' : 'low-mass-step'
    );
  },
  umbral(input) {
    const { active, origin, aim, systems, cast, flash } = input;
    step(input, active.strokes % 2 ? 1.4 : -1.4, 0.35);
    active.echo = {
      position: origin,
      shape: lane(origin, aim, 0.82),
      due: systems.m.tick + systems.t(0.24),
      id: cast.id
    };
    flash('shadow-evade', origin, { double: true });
  },
  phase({ active, strike, origin, aim }) {
    const unstable = (active.instability ?? 0) >= 3;
    active.instability = unstable ? 0 : (active.instability ?? 0) + 1;
    strike(lane(origin, aim, 0.77), unstable ? 0.28 : 0.55, unstable ? 'vent-instability' : 'phase-cut');
  },
  sanguine({ active, close, owner, aim, origin, strike, systems, preset, cast }) {
    active.bloodMode = close ? 'sabre' : 'lance';
    const price = Math.min(0.12, Math.max(0, owner.health - 0.05));
    const spent = price > 0 ? systems.m.commitSpend({
      ownerId: owner.id, amount: price, abilityUid: preset.uid, element: preset.element,
      castId: cast.id, mechanic: 'stance', tags: ['blood-price']
    }) : { ok: true, amount: 0 };
    const paid = spent.ok ? spent.amount : 0;
    owner.shields += Math.min(paid, Math.max(0, 0.6 - owner.shields));
    const shape = close ? disc(aim, 1.6) : lane(origin, aim, 0.55);
    const ids = strike(shape, close ? 0.52 : 0.7, close ? 'blood-sabre' : 'blood-lance');
    if (ids.some((id) => dist(systems.m.entities.get(id).position, aim) <= 0.58)) {
      if (paid * 0.65 > 0) systems.m.commitHeal({
        ownerId: owner.id, targetId: owner.id, amount: paid * 0.65, abilityUid: preset.uid,
        element: preset.element, castId: cast.id, mechanic: 'stance', position: owner.position, tags: ['blood-refund']
      });
      active.precisionHits = (active.precisionHits ?? 0) + 1;
    }
  },
  rune({ active, close, strike, aim }) {
    active.runes ??= [];
    active.runes.push(close ? 'ward' : 'bolt');
    if (active.runes.length > 3) active.runes.shift();
    strike(disc(aim, 1.2), 0.32, active.runes.join('-'));
  },
  double(input) {
    const { active, systems, flash, origin, strike, owner, aim } = input;
    step(input, active.strokes % 2 ? -0.95 : 0.95, 0.25);
    active.decoyUntil = systems.m.tick + systems.t(1.4);
    flash('false-double', origin, { double: true });
    strike(lane(owner.position, aim, 0.85), 0.38, 'mirror-strike');
  },
  replay({ strike, aim, active }) {
    const ids = strike(disc(aim, 1.3), 0.4, 'record-strike');
    if (!ids.length) return;
    active.recording ??= [];
    active.recording.push([...aim]);
    if (active.recording.length > 2) active.recording.shift();
  },
  ricochet(input) {
    const { origin, aim, active, direction, systems, preset, strike } = input;
    const distance = step(input, 0, Math.min(1.5, dist(origin, aim)));
    const reversed =
      active.previousVector &&
      active.previousVector[0] * direction[0] + active.previousVector[2] * direction[2] < -0.25;
    active.chain = systems.m.tick <= (active.chainUntil ?? -1) ? Math.min(3, active.chain + 1) : 1;
    active.chainUntil = systems.m.tick + systems.t(1.6);
    active.previousVector = direction;
    active.bank = Math.min(preset.bankCap, active.bank + distance * (reversed ? 0.34 : 0.12) * active.chain);
    strike(
      lane(origin, aim, 0.65),
      0.26 + distance * 0.14 * active.chain + (reversed ? 0.34 : 0),
      reversed ? 'vector-rebound' : 'vector-dash'
    );
  },
  servos(input) {
    const { active, close, strike, aim, origin } = input;
    active.armMode = close ? 'piston' : 'rail';
    step(input, 0, close ? 0.65 : -0.42);
    strike(close ? disc(aim, 1.75) : lane(origin, aim, 0.52), close ? 0.66 : 0.49, 'servo-' + active.armMode);
  }
};

export function royalStrike(systems, active, at) {
  if (!active || !Array.isArray(at) || at.length !== 3 || !at.every(Number.isFinite)) return false;
  const preset = systems.preset(active),
    action = actions[preset.passive],
    owner = systems.m.entities.get(active.ownerId);
  if (!action || !owner?.alive || systems.m.tick < (active.nextStroke ?? 0) || !systems.canEmit()) return false;
  const target = preset.passive === 'chain' ? conductionTarget(systems, owner, at) : null;
  if (preset.passive === 'chain' && !target) return false;
  const origin = [...owner.position],
    distance = dist(origin, at),
    direction =
      distance > 0.001
        ? [(at[0] - origin[0]) / distance, 0, (at[2] - origin[2]) / distance]
        : [...active.direction];
  const aim = [
    origin[0] + direction[0] * Math.min(distance, 8),
    origin[1],
    origin[2] + direction[2] * Math.min(distance, 8)
  ];
  active.nextStroke = systems.m.tick + systems.t(preset.passive === 'replay' ? 0.18 : 0.32);
  active.strokes = (active.strokes ?? 0) + 1;
  const cast = {
    family: 'stance',
    uid: preset.uid,
    ownerId: owner.id,
    id: active.id + ':stroke:' + active.strokes,
    position: origin,
    direction
  };
  const flash = (action, position, extra = {}) =>
    systems.cue('reversal', { ...cast, id:cast.id + ':' + action, position, from: origin, action, ...extra });
  const strike = (shape, damage, tag) => {
    const ids = systems.targets(cast, shape);
    if (ids.length) systems.emit(cast, { type: 'hit', targetIds: ids, shape, damage, tags: [tag] });
    flash(tag, aim);
    return ids;
  };
  action({ systems, active, preset, owner, origin, direction, aim, target, close: distance <= 3.35, cast, flash, strike });
  return true;
}

export function royalDefense(systems, active, event, target, blocked) {
  const preset = systems.preset(active);
  if (preset.passive === 'double' && (active.decoyUntil ?? 0) > systems.m.tick && event.mechanic === 'standard') {
    event.damageByTarget[target.id] = 0;
    active.decoyUntil = 0;
    systems.cue('reversal', {
      ...active,
      id: active.id + ':deceive:' + event.eventId,
      position: [...target.position],
      action: 'decoy-struck',
      double: true
    });
  }
  if (preset.passive === 'mass' && active.heavy)
    event.damageByTarget[target.id] = Math.max(0, event.damageByTarget[target.id] - blocked * 0.4);
}

export function stepRoyalEcho(systems, active) {
  const echo = active.echo;
  if (!echo || systems.m.tick < echo.due) return;
  const cast = { ...active, position: echo.position, id: echo.id + ':echo' };
  if (!systems.area(cast, echo.shape, 0.63)) return;
  systems.cue('reversal', { ...cast, action: 'echo-strike', double: true });
  active.echo = null;
}

export function royalFinish(systems, active, owner) {
  const preset = systems.preset(active),
    result = { bonus: 0, extra: [], radius: preset.finisherRadius, element: preset.element };
  if (preset.passive === 'tide' && active.dodgeFrom) {
    // Carry the finisher along the last player-made wake. A target inside the
    // ordinary release radius still takes the original radial hit exactly once.
    const cast={...active,id:active.id+':serpent',position:[...active.dodgeFrom]};
    const shape=lane(active.dodgeFrom,owner.position,.55);
    const ids=systems.targets(cast,shape).filter(id=>dist(systems.m.entities.get(id).position,owner.position)>result.radius);
    if (ids.length) result.extra.push({cast,event:{type:'hit',targetIds:ids,shape,damage:preset.damage+active.bank,tags:['tidal-serpent']}});
  }
  if (preset.passive === 'rune' && active.runes?.length) {
    const bolts = active.runes.filter((r) => r === 'bolt').length;
    result.radius += (active.runes.length - bolts) * 0.5;
    result.bonus = bolts * 0.24;
    result.element = active.runes.at(-1) === 'ward' ? 'holy' : 'storm';
  }
  if (preset.passive === 'replay')
    for (const [index, pos] of (active.recording ?? []).entries()) {
      const cast = { ...active, id: active.id + ':replay:' + index, position: [...pos] };
      if (systems.worldshape.blocked(owner.position, pos)) continue;
      const shape = disc(pos, 1.3),
        ids = systems.targets(cast, shape);
      if (ids.length)
        result.extra.push({
          cast,
          event: { type: 'hit', targetIds: ids, shape, damage: 0.38, tags: ['bounded-replay'] }
        });
    }
  return result;
}

export function hasRoyalAction(preset) {
  return !!actions[preset?.passive];
}
