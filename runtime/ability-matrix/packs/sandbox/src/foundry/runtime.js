/**
 * Isolated encounter runner. Same mutation engine, combat manager, Genesis
 * grid and Catalyst bridge as the mutation laboratory. No author callbacks
 * and no writes to the arena. Frames are observations, never replay inputs.
 */
import { createSimulation, observeWorld } from '../metamorphosis/simulation.js';
import { createGenomeRegistry } from '../metamorphosis/genome.js';
import { CASTABLES } from '../metamorphosis/data/castables.js';
import { dominantElement, isLive, blendComposition } from '../metamorphosis/instance.js';
import { pickCastable, PROBES } from '../metamorphosis/probes.js';
import { ELEMENT_IDS, MICRO, DELIVERIES } from '../metamorphosis/schema.js';
import { ELEMENT_OF_STATUS } from '../combat/ucsm/ontology.js';
import { MechanicSystems } from '../combat/ucsm/mechanics/MechanicSystems.js';
import { SIGNATURE_REACTIONS } from '../catalyst/signatures.js';
import { isCompiled } from './compiler.js';
import { CastAccount } from './runtimePolicy.js';

export const SCENARIOS = Object.freeze(['stationary','moving','multiple','allied','hostile','immune',
  'invulnerable','resistant','interrupted','cancelled','starved','incompatible','reaction-rich',
  'mutation-rich','concurrent','long','integrated','manual-arm']);
const registry = createGenomeRegistry(CASTABLES);
const families = ['weave','stance','counter','worldshape','convergence'];
const zero = [0,0,0];
const units = n => Math.round(n * MICRO);
const metric = n => Math.round(n * MICRO) / MICRO;
const dist = p => Math.hypot(p[0],p[2]);
const copyPosition = p => [...p];

function actors(d, scenario, aim) {
  const list = [{id:'caster', teamId:'player', position:zero, health:50}];
  const count = scenario === 'multiple' ? 8 : 1;
  for (let i = 0; i < count; i++) {
    const position = [Math.cos(i * 2.4) * i * 0.17,0,aim[2] + Math.sin(i * 2.4) * i * 0.17];
    const tags = scenario === 'immune' ? ['immune:'+d.element,'immune:heal'] :
      scenario === 'invulnerable' ? ['invulnerable'] : [];
    if (d.target === 'self') list[0].tags = tags;
    list.push({id:i ? 'ally-'+i : 'ally',teamId:'player',position:d.healing && !d.damage ? position : [position[0]-2,0,position[2]],health:50,tags});
    list.push({id:'dummy-'+i,teamId:'opponents',position:d.healing && !d.damage ? [position[0]+2,0,position[2]] : position,health:50,tags,
      shields:scenario === 'resistant' ? 0.5 : 0});
  }
  return list;
}

function snapshot(sim, tick) {
  const actors = [...sim.manager.entities.values()].map(({id,position,health,teamId}) =>
    ({id,position:copyPosition(position),health,teamId}));
  const instances = [...sim.engine.instances.values()].filter(isLive).map(i => ({
    id:i.id, position:copyPosition(i.position), delivery:i.phenotype.delivery,
    radius:i.phenotype.spatial.radius, element:dominantElement(i.phenotype.elemental.composition),
    uid:i.abilityUid, generation:i.lineage.generation
  }));
  return {tick,actors,instances};
}

export function shapeInstance(instance, d, supporting) {
  const p = instance.phenotype;
  p.effect.pulseEvery = d.interval;
  if (supporting) {
    p.targeting.allegiance = 'allied';
    p.effect.heal = units(d.healing);
  }
  if (d.secondary) p.elemental.composition = blendComposition(p.elemental.composition,d.secondary,MICRO / 4);
  if (d.homing) Object.assign(p.targeting,{mode:'homing',turnRate:0.24,acquireRadius:d.range});
  p.kinetic.accel = d.acceleration;
  if (d.orbit) Object.assign(p.kinetic,{curve:'orbit',curveRate:d.orbit / 30});
  if (d.shape === 'ring') p.spatial.topology = 'ring';
  // A travelling pulse uses the same trajectory as a projectile but survives
  // target contact. Lineage windows and the shared hit ledger remain in force.
  if (d.piercing && p.delivery === 'projectile') {
    p.delivery = 'pulse';
    p.effect.pulseEvery = 1;
  }
}

export function submitReaction(sim, d, at, attribution, reagent) {
  const def = SIGNATURE_REACTIONS.find(s => s.id === d.reaction);
  if (!def || def.inputs[0] !== d.element || def.inputs[1] !== reagent) return;
  const cell = observeWorld(sim.world,at[0],at[2]);
  const inhibitors = [...new Set([d.inhibitor,cell.element].filter(el => el && !def.inputs.includes(el)))];
  const regionId = 'cell/'+cell.regionId;
  sim.catalyst.engine.submit({
    sourceId:attribution.ownerId, castId:attribution.castId, regionId, targetId:regionId,
    position:at, elements:def.inputs, attribution, scope:'environmental',
    context:{ mode:'sequential',targetKind:'environment',parameters:cell.parameters,inhibitors },
    ...(def.secondary ? sim.catalyst.frontier(regionId,at) : {})
  });
}

/** Run a fresh encounter. Invalid requests never reach the manager. */
export function simulate(compiled, options) {
  const run = stepEncounter(compiled, options);
  let result;
  do { result = run.next(); } while (!result.done);
  return result.value;
}

// Training uses the same tick loop, with a read-only receiver in local cast space.
export function* stepEncounter(compiled, {scenario='stationary', seed=7} = {}, receiver) {
  if (!isCompiled(compiled)) throw Error('Only verified compiler output may run');
  if (!SCENARIOS.includes(scenario) || !Number.isSafeInteger(seed)) throw Error('Invalid encounter');
  const d = compiled.definition;
  const supporting = d.healing > 0 && !d.damage;
  const integrated = scenario === 'integrated';
  const trigger = compiled.graph.lookup(d.modifier)?.when;
  const flyThrough = trigger?.trigger === 'expiring' || trigger?.impact === 'range-end';
  const distance = receiver ? receiver.distance : integrated && d.delivery === 'projectile' ?
    flyThrough ? d.range+d.radius+1 : Math.min(10, d.range*0.88) : Math.min(3,d.range*0.85);
  const aim = [0,0,distance];
  const sim = createSimulation({genomes:registry, seed, entities:actors(d,scenario,aim),
    limits:{maxInstances:32,maxDepth:4,maxDescendantsPerRoot:Math.floor((d.childLimit-d.children)/(d.children+1)),maxLineageNodes:128,
      lineageHitTicks:d.interval, maxMutationEventsPerTick:Math.min(24,d.eventLimit)}});
  const {engine,manager,world} = sim;
  const mechanics = new MechanicSystems(manager);
  engine.graph = compiled.graph;
  sim.register(compiled.genome);
  const attribution = {ownerId:'caster',teamId:'player',abilityUid:d.uid,castId:'draft',element:d.element};
  const probe = (integrated || scenario === 'mutation-rich') && PROBES[d.modifier];
  if (probe) for (const w of probe.world ?? []) sim.seedWorld(w.element,w.position,w);
  if (scenario === 'incompatible') sim.seedWorld(d.requireElement === 'fire' ? 'water' : 'fire',aim);
  if (scenario === 'reaction-rich') sim.react('fire','earth',aim);
  // Wounds are ordinary opponent hits. A health edit would bypass UCSM.
  if (d.healing) {
    for (const {id,teamId} of manager.entities.values()) {
      if (teamId === 'player') manager.submit({type:'hit',ownerId:'rival',teamId:'opponents',
        abilityUid:'lab/wound',castId:'setup',element:'force',targetIds:[id],damage:10,tags:['world-state']});
    }
    sim.tick();
  }
  const events = [], frames = [];
  const initial = scenario === 'starved' ? 0 : d.maxEnergy;
  const account = new CastAccount(initial, scenario==='starved'?0:100);
  const position = id => manager.entities.get(id)?.position ?? zero;
  const target = d.target === 'self' ? 'caster' : supporting ? 'ally' : 'dummy-0';
  const report = {scenario, seed, hash:compiled.hash, activated:false, cancelled:false, terminated:false,
    hits:0, misses:0, damage:0, healing:0, statuses:0, reactions:0, mutations:0, deposits:0,
    peakChildren:0, peakInstances:0, peakOperations:0, events, frames};
  let tick = 0, childDue = null, triggered = false, stopped = false, operations = 0;
  let contact = false, partner, activeId;
  const emit = (type, at=zero, extra={}) => events.push({tick,type,position:copyPosition(at),...extra});
  function deposit() {
    world.enqueue({...attribution,position:aim,radius:d.radius,intensity:d.deposit});
    report.deposits++;
    emit('deposit',aim,{intensity:d.deposit,element:d.element});
  }
  const schedule = (trigger) => {
    if (!triggered && trigger === d.event && d.children) {
      triggered = true;
      if (d.predicate !== 'always') {
        const cell = observeWorld(world,aim[0],aim[2]);
        const value = {hits:report.hits, mutations:report.mutations, reactions:report.reactions,
          energy:account.remaining.energy, elapsed:tick-release, saturation:cell.parameters.saturation,
          moisture:cell.parameters.moisture}[d.predicate];
        const pass = d.comparison === 'gte' ? value >= d.thresholdValue :
          d.comparison === 'lt' ? value < d.thresholdValue : value === d.thresholdValue;
        emit('branch',aim,{node:compiled.ir.source.predicate,value,pass});
        if (!pass) {
          if (d.otherwise === 'residue') deposit();
          return;
        }
      }
      childDue = tick + d.childDelay;
    }
  };
  manager.onEvent(event => {
    if (!event.castId?.startsWith('draft') || event.abilityUid !== d.uid) return;
    if (event.type === 'status' || event.type === 'hit') report.statuses += event.targetIds.length;
    for (const fx of manager.effects) {
      if (fx.kind !== 'damage' && fx.kind !== 'heal') continue;
      if (fx.effectId !== fx.kind+':'+event.eventId+':'+fx.targetId) continue;
      const amount = fx.amount - (fx.absorbed ?? 0);
      report[fx.kind === 'heal' ? 'healing' : 'damage'] += amount;
      emit(fx.kind,position(fx.targetId),{amount,targetId:fx.targetId,ownerId:event.ownerId});
    }
  });

  const selected = new Map();
  let total = 0, dealt = 0, restored = 0;
  const ports = engine.ports.combat;
  const forward = ports.hit;
  const originalReaction = engine.ports.reactions.submit;
  let submitted = 0;
  engine.ports.reactions.submit = input => {
    if (stopped || submitted >= Math.min(32,d.eventLimit)) return {accepted:false, reason:'action-budget'};
    submitted++;
    return originalReaction(input);
  };
  const targets = ports.targets;
  ports.targets = () => {
    const candidates = targets().filter(t => {
      if (integrated || partner) return true;
      if (t.id === 'rival') return false; // wound fixture, not a target
      if (scenario === 'allied' && t.teamId !== 'player' || scenario === 'hostile' && t.teamId === 'player') return false;
      if (d.target === 'self') return t.id === 'caster';
      if (d.target === 'ally') return t.teamId === 'player' && t.id !== 'caster';
      return true;
    });
    if (d.target !== 'nearest') return candidates;
    const nearest = candidates.filter(t => t.alive && t.teamId !== 'player' && !t.invulnerable &&
      !t.tags.includes('immune:'+d.element) && !t.tags.includes('invulnerable') && dist(t.position)<=d.range)
      .sort((a,b) => dist(a.position)-dist(b.position));
    return nearest.slice(0,1);
  };
  ports.hit = hit => {
    if (hit.abilityUid !== d.uid) return forward(hit);
    if (stopped || ++operations > d.operationLimit || report.hits >= d.eventLimit) return;
    if (scenario === 'allied' && hit.damage || scenario === 'hostile' && hit.heal) return;
    if (d.target === 'self' && hit.targetId !== 'caster' || d.target === 'ally' && hit.targetId === 'caster') return;
    const prior = selected.get(hit.targetId);
    if (!prior && selected.size >= d.targets || prior && (prior.count >= d.repeat || tick-prior.tick < d.interval)) return;
    const factor = 1 - d.falloff * Math.min(1,dist(hit.position) / d.range);
    const damage = Math.min(Math.round(hit.damage * factor),units(d.burstLimit)-dealt,units(d.budget)-total);
    const support = d.damage && d.healing && damage ? units(d.healing * damage / units(d.damage)) : 0;
    const heal = Math.min(Math.round((hit.heal || support) * factor),units(d.healLimit)-restored,units(d.budget)-total-damage);
    if (!damage && !heal) return;
    selected.set(hit.targetId,{tick,count:(prior?.count ?? 0)+1});
    total += damage+heal; dealt += damage; restored += heal;
    report.hits++;
    emit('impact',hit.position,{targetId:hit.targetId,id:hit.instanceId});
    schedule('impact');
    const sameStatus = damage && d.status && ELEMENT_OF_STATUS[d.status] === hit.element;
    if (damage) forward({...hit,damage,heal:0,...(sameStatus ?
      {durationTicks:d.statusTicks,intensity:d.statusIntensity} : {})});
    if (heal) forward({...hit,eventId:hit.eventId+'/heal',targetId:support ? hit.ownerId : hit.targetId,damage:0,heal});
    const statusElement = ELEMENT_OF_STATUS[d.status];
    if (d.status && !sameStatus && !manager.entities.get(hit.targetId)?.tags.includes('immune:'+statusElement))
      manager.submit({...attribution,castId:hit.castId,ownerId:hit.ownerId,teamId:hit.teamId,type:'status',
      element:statusElement,durationTicks:d.statusTicks,intensity:d.statusIntensity,
      targetIds:[hit.targetId],position:hit.position,tags:['world-state'],parentReactionId:hit.rootId});
  };

  function spawn(index, at) {
    const child = index > 0;
    const castId = child ? 'draft/'+index : 'draft';
    const id = engine.spawn({uid:d.uid,castId,position:at,targetId:target,modifiers:compiled.modifiers,
      direction:[child ? 0.2 * (index%2 ? 1 : -1) * Math.ceil(index/2) : 0,1]});
    const body = engine.instances.get(id);
    if (!body) throw Error('Manifestation refused');
    shapeInstance(body,d,supporting);
    if (d.delivery === 'pulse') body.phenotype.effect.pulseEvery = 1;
    // Scheduled branches are sibling roots in the mutation ledger, all debited
    // against one action-wide ledger in the combat port above.
    if (child) emit('child',at,{id,parentId:activeId});
    return id;
  }

  function encounter(origin) {
    const element = d.secondary ?? probe?.other?.element ?? 'earth';
    const g = pickCastable(registry,element,['field','beam','construct',...DELIVERIES]);
    if (!g) return;
    const position = [...origin];
    partner = sim.cast(g.uid,{ownerId:probe?.other?.owner ?? 'ally',castId:'partner',position});
    report.partnerUid = g.uid;
    emit('partner',position,{uid:g.uid});
    if (scenario === 'concurrent') {
      for (let k=1; k<8; k++) sim.cast(g.uid,{ownerId:'ally',castId:'load-'+k,position:[k,0,origin[2]]});
    }
    const family = families[ELEMENT_IDS.indexOf(d.element)%families.length];
    if (integrated) {
      if (family === 'convergence') {
        // A charged floor is an ingredient. The convergence manager chooses
        // whether it remains available and consumes it at impact.
        manager.submit({type:'terrain-impact',element:'water',ownerId:'ally',teamId:'player',
          castId:'primer',abilityUid:'lab/water',position:aim,shape:{kind:'disc',x:0,z:aim[2],r:2}});
      }
      const command = mechanics.command({family,ownerId:'ally',
        position:family === 'worldshape' ? [5,0,aim[2]] : aim,direction:[0,0,-1]});
      report.mechanic = {family, accepted:command.ok};
    }
  }

  function cancel(reason) {
    if (stopped) return;
    stopped = true;
    childDue = null;
    report.cancelled = true;
    for (let n=0; n<=d.children; n++) {
      const castId = n ? 'draft/'+n : 'draft';
      engine.cancel(castId,reason);
      manager.cancelEvents(e => e.castId === castId);
      sim.catalyst.engine.cancel(castId);
    }
    manager.submit({...attribution,type:'interrupt',targetIds:['caster']});
    emit('cancel',zero,{reason});
  }

  const arm = scenario === 'manual-arm' ? 5 : 0;
  const hold = d.activation === 'held' ? Math.max(1,d.charge) : d.activation === 'charge' ? d.charge : 0;
  const release = arm + d.telegraph + hold + d.delay + (d.activation === 'event' ? 3 : 0);
  const expiry = release + d.duration;
  const end = expiry + d.recovery;
  const stopAt = scenario === 'long' ? end + 300 : end;
  const origin = d.target === 'self' ? zero : ['field','construct','summon'].includes(d.delivery) ? aim : zero;
  if (arm) emit('arm');
  let observed = false;

  for (tick=0; tick<=stopAt; tick++) {
    const eventStart = events.length;
    operations = 0;
    if (receiver) manager.upsertEntity({id:target,position:receiver.position()});
    if (tick === arm) emit('telegraph',aim);
    if (hold && tick === arm + d.telegraph) emit(d.activation);
    if (scenario === 'moving' && target !== 'caster') manager.upsertEntity({id:target,position:[Math.sin((tick + seed%30)*0.09)*2,0,aim[2]]});
    if (scenario === 'interrupted' && d.interruptible && tick === Math.floor(release/2)) cancel('interrupted');
    if (scenario === 'cancelled' && tick === release + Math.floor(d.duration/2)) cancel('cancelled');

    if (!stopped && tick === release) {
      const cell = observeWorld(world,aim[0],aim[2]);
      report.sample = cell;
      const blocked = cell.parameters.saturation < d.threshold || cell.parameters.moisture < d.minMoisture ||
        (d.requireElement && d.requireElement !== cell.element);
      const denial = blocked ? 'environment' : d.activation === 'event' && !observed ? 'missing-event' :
        account.authorize(compiled,tick);
      if (denial) {
        stopped = true;
        report.refusal = denial;
        emit('refused',zero,{reason:denial});
      } else {
        report.activated = true;
        manager.submit({...attribution,type:'cast-start'});
        activeId = spawn(0,origin);
        emit('release',origin,{id:activeId});
        schedule('release');
        if (integrated || scenario === 'concurrent' || scenario === 'mutation-rich') encounter(origin);
        if (d.deposit && d.otherwise !== 'residue') deposit();
        if (!integrated) submitReaction(sim,d,aim,attribution,d.secondary);
      }
    }
    if (!stopped && tick >= release && tick < expiry) {
      const age = tick-release;
      if (d.activation === 'channel' && age && age % d.interval === 0 && !account.sustain(compiled)) cancel('channel-depleted');
      if (!stopped && tick === childDue) {
        for (let i=1; i<=d.children; i++) spawn(i,origin);
      }
      if (!stopped && probe?.reaction && age === probe.reaction.tick) sim.react(...probe.reaction.pair,probe.reaction.position);
    }
    if (tick === expiry && !stopped) {
      stopped = true;
      for (let n=0; n<=d.children; n++) engine.cancel(n ? 'draft/'+n : 'draft','expired');
      manager.submit({...attribution,type:'expire'});
      emit('recovery');
    }
    sim.tick();
    if (partner && !contact && (engine.contacts.has(activeId+'|'+partner) || engine.contacts.has(partner+'|'+activeId))) {
      contact = true;
      report.contact = true;
      const other = registry.get(report.partnerUid);
      emit('contact',origin,{uid:other.uid});
      if (integrated && !stopped) submitReaction(sim,d,origin,attribution,other.element);
    }
    for (const record of sim.records) {
      const {definition,consequence} = record.resolution;
      emit('reaction',record.position ?? aim,{id:definition?.id ?? null,active:!!consequence?.activated});
      if (consequence?.activated) {
        report.reactions++;
        if (!d.requireProduct || definition.product === d.requireProduct) observed = true;
        if (!stopped && report.activated && (!d.requireProduct || definition.product === d.requireProduct)) schedule('reaction');
      }
    }
    for (const cue of sim.lastOutbox.presentation) {
      const body = engine.instances.get(cue.id);
      if (body?.abilityUid !== d.uid) continue;
      if (cue.kind === 'mutate') {
        emit('mutation',body.position,{id:cue.detail.mutationId});
        report.mutations++;
        if (!stopped) schedule('mutation');
      } else if (cue.kind === 'spawn' && body.lineage.generation) {
        emit('child',body.position,{id:body.id,parentId:body.lineage.parents[0]});
      }
    }
    const frame = snapshot(sim,tick);
    frames.push(frame);
    const active = frame.instances.filter(i => i.uid === d.uid);
    const children = active.filter(i => i.id !== activeId).length;
    report.peakChildren = Math.max(report.peakChildren,children);
    report.peakInstances = Math.max(report.peakInstances,frame.instances.length);
    report.peakOperations = Math.max(report.peakOperations,operations);
    if (!stopped && operations>d.operationLimit) cancel('operation-budget');
    if (tick === end) {
      report.terminated = !active.length;
      emit('termination');
    }
    if (receiver) yield {frame, events:events.slice(eventStart)};
  }
  report.ticks = frames.length-1;
  report.misses = report.activated && !report.hits ? 1 : 0;
  report.energy = initial-account.remaining.energy;
  report.stamina = (scenario==='starved'?0:100)-account.remaining.stamina;
  report.damage = metric(report.damage);
  report.healing = metric(report.healing);
  report.hashes = sim.hashes();
  report.finalSample = observeWorld(world,aim[0],aim[2]);
  report.activeDescendants = frames.at(-1).instances.filter(i => i.uid === d.uid && i.id !== activeId).length;
  report.reactionSubmissions = submitted;
  report.reactionsPerSecond = metric(30*report.reactions/report.ticks);
  report.mutationsPerSecond = metric(30*report.mutations/report.ticks);
  report.hitRate = report.hits / (d.duration/30);
  report.simulatedSeconds = report.ticks/30;
  if (report.mechanic) report.mechanic.resolutions = mechanics.results.map(r => ({ok:r.ok,reason:r.reason ?? null}));
  return report;
}

/** Time is deliberately outside the replay record. */
export function measure(compiled, options) {
  const start = performance.now();
  const report = simulate(compiled,options);
  return {report,elapsedMs:performance.now()-start};
}
