// This in-process host owns the references. Only frozen fact records reach consumers.
import { contains } from './spatial.js';
import { validateDefinition } from './rules.js';
import { DomainEngine, copyData } from './engine.js';
import { sampleWorld } from '../catalyst/contracts.js';
import { deepFreeze } from '../metamorphosis/schema.js';

const player = 'caster';
const empty = Object.freeze({});
const commands = new Set(['create','cancel','step','action','removeOwner','queue']);
const statuses = new Set(['frozen','stunned','immobilized','interrupted','silenced']);
const live = new Set(['ACTIVE','CONTESTED','UNSTABLE','SUPPRESSED']);
const validActor = e => e?.alive && !e.pendingKill && e.health>0 && e.teamId && e.teamId!=='neutral' &&
  Array.isArray(e.position) && e.position.length===3 && e.position.every(x=>Number.isFinite(x) && Math.abs(x)<=1e6);
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const cooldown = 24;
export class TerritoryHost {
  constructor(manager, world, seed=7) {
    if (manager.budget.tickRate !== 30) throw Error('territories require the 30 Hz UCSM adapter');
    this.manager=manager;
    this.world=world;
    this.reset(seed);
    manager.territory=this;
    this.unsubscribe=manager.onEvent(event=>this.commit(event));
  }
  reset(seed=7) {
    this.engine=new DomainEngine({seed});
    this.seed=seed;
    this.aimYaw=null;
    this.awaiting=new Map();
    this.serial=0;
    this.starts=new Set();
    this.registeredRival=this.manager.entities.has('rival');
    this.nextChallenge=0;
    this.nextCombatChallenge=0;
    this.lastFoldTick=null;
    this.pending=null;
    this.log=[];
    this.start=this.engine.snapshot();
    this.lastResult=null;
    this.metrics={deposits:0,refusals:0,steps:0};
  }
  dispose() {
    this.unsubscribe();
    this.disarm();
    this.disabled=true;
    if(this.manager.territory===this) delete this.manager.territory;
    if(this.manager.catalyst?.engine.territory===this) delete this.manager.catalyst.engine.territory;
    if(this.mutation?.territory===this) delete this.mutation.territory;
  }
  attachMutation(engine) {
    if(this.mutation && this.mutation!==engine) delete this.mutation.territory;
    this.mutation=engine;
    if(engine) engine.territory=this;
  }
  record(op,...args) {
    // Admission refusals may consume the per-tick command budget. Keep those in
    // the log too, but never run an arbitrary method or mutate before cloning.
    if(!commands.has(op)) return this.lastResult={ok:false,reason:'unsupported host command'};
    let copy;
    try { copy=copyData(args,2048); }
    catch { return this.lastResult={ok:false,reason:'invalid command data'}; }
    if(this.log.length>=1800) {
      this.start=this.engine.snapshot();
      this.log=[];
    }
    const result=this.engine[op](...copy);
    this.log.push(deepFreeze([op,...copy]));
    if(op!=='step') this.lastResult=result;
    return result;
  }
  // Re-simulate in isolation. Replaying may never deliver the same world deposit twice.
  replay() {
    const copy=new DomainEngine({seed:this.seed});
    copy.restore(this.start);
    for(const [op,...args] of this.log) {
      if(!commands.has(op)) return this.lastResult={ok:false,reason:'invalid replay operation'};
      copy[op](...args);
    }
    const hash=copy.hash();
    return this.lastResult={ok:hash===this.engine.hash(),hash,commands:this.log.length};
  }
  arm(definition) {
    if(this.disabled || this.paused || !validActor(this.manager.entities.get(player)))
      return this.lastResult={ok:false,reason:'inactive caster or paused'};
    this.aimYaw=null;
    this.pending=null;
    try {
      this.pending=deepFreeze(validateDefinition(copyData(definition)));
    } catch { return this.lastResult={ok:false,reason:'invalid definition'}; }
    return this.lastResult={ok:true,armed:definition.id};
  }
  aim(direction) {
    if(this.pending && Number.isFinite(direction?.x) && Number.isFinite(direction?.z) &&
        Math.hypot(direction.x,direction.z)>.001) this.aimYaw=Math.atan2(direction.x,direction.z);
  }
  disarm() { this.pending=null;this.aimYaw=null;this.awaiting.clear(); }

  // Unlike lab authoring commands the actor, target, amount and coordinates
  // are never supplied by the caller. Every success spends a single cooldown.
  challenge() {
    const {manager,engine}=this;
    const actor=manager.entities.get(player), systems=manager.mechanics;
    const fail=reason=>this.lastResult={ok:false,reason};
    if(this.disabled || this.paused || manager.territory!==this || !validActor(actor) ||
       actor.statuses.some(s=>statuses.has(s.tag)) || systems?.actors.get(player)?.recoveryUntil>manager.tick ||
       systems?.pending.some(c=>c.ownerId===player) || this.values(player).abilityEligibility===false)
      return fail('challenge unavailable');
    // A manual lab step must never eliminate the combat-side cooldown.
    if(engine.tick<this.nextChallenge || manager.tick<this.nextCombatChallenge) return fail('challenge cooldown');
    const position=actor.position;
    let selected;
    for(const d of engine.instances) {
      if(!live.has(d.state) || !d.ownerId || d.ownerId===player || !d.teamId ||
         d.teamId===actor.teamId || d.teamId==='neutral' || d.conflict?.type==='fuse') continue;
      const anchor=d.anchor && distance(position,d.anchor.position)<=3;
      const point=anchor?d.anchor.position:d.origin;
      if(!anchor && (!d.definition.contestable || d.lockedUntil>engine.tick ||
         d.capture?.tick===engine.tick || !contains(d,position))) continue;
      if(systems?.worldshape.blocked(position,point)) continue;
      const range=distance(position,point);
      if(!Number.isFinite(range) || (selected && (range>selected.range ||
         (range===selected.range && d.id>=selected.id)))) continue;
      selected={id:d.id,range,type:anchor?'damageAnchor':'capture'};
    }
    if(!selected) return fail('no reachable rival anchor or occupied territory');
    const {id,type}=selected;
    const result=this.action(id,type==='damageAnchor' ? {type,actorId:player,amount:35}
      : {type,actorId:player,teamId:actor.teamId,position,amount:25});
    if(!result.ok) return result;
    this.nextChallenge=engine.tick+cooldown;
    this.nextCombatChallenge=manager.tick+cooldown/2;
    const after=engine.instances.find(d=>d.id===id);
    return this.lastResult={ok:true,id,type,nextTick:this.nextChallenge,...(type==='damageAnchor'
      ? {remaining:after.anchor.integrity} : {progress:after.ownerId===player?100:after.capture.progress})};
  }
  action(id,action) {return this.record('action',id,action);}
  cancel(id) {return this.record('cancel',id);}
  interrupt(id) {
    if(id===player) this.disarm();
    if(this.engine.instances.some(d=>(live.has(d.state) || d.state==='FORMING') &&
        (d.anchor?.id===id || d.ownerId===id ||
         (d.boundary.motion==='follow' && (d.boundary.followIds??[d.followId]).includes(id)))))
      this.record('removeOwner',id);
  }
  place(definition,hostile=false) {
    const actor=this.manager.entities.get(player);
    if(!validActor(actor) || this.paused || this.disabled) return this.lastResult={ok:false,reason:'inactive caster or paused'};
    return this.record('create',definition,{ownerId:hostile?'rival':player,teamId:hostile?'opponents':actor.teamId,
      castId:'lab-'+(++this.serial),origin:[...actor.position]});
  }
  commit(event) {
    if(event.type==='interrupt') for(const id of event.targetIds) this.interrupt(id);
    if(event.type==='hit') for(const id of event.targetIds) {
      const target=this.manager.entities.get(id);
      if(!target?.alive || target.pendingKill || target.health<=0) this.interrupt(id);
    }
    if(event.type!=='cast-start' || event.ownerId!==player || this.disabled) return;
    const actor=this.manager.entities.get(player);
    if(!validActor(actor) || actor.teamId!==event.teamId || typeof event.castId!=='string' ||
       !event.castId.trim() || event.castId.length>128 || event.depth>0 || event.reaction) {
      if(this.pending) this.lastResult={ok:false,reason:'unauthorized cast'};
      return;
    }
    // UCSM deduplicates event IDs. A repeated cast with a different event ID
    // still must not consume a later arm or mint a different domain.
    if(this.starts.has(event.castId)) {
      if(this.pending) this.lastResult={ok:false,reason:'duplicate cast'};
      return;
    }
    this.starts.add(event.castId);
    if(this.starts.size>4096) this.starts.delete(this.starts.values().next().value);
    if(!this.pending || this.paused) return;
    let def=this.pending;
    if(this.aimYaw!=null && ['cone','corridor'].includes(def.boundary.kind)) {
      def={...def,boundary:{...def.boundary,yaw:(def.boundary.yaw??0)+this.aimYaw}};
    }
    this.pending=null;
    this.aimYaw=null;
    if(event.mechanic!=='standard') {
      // Cast-start records anticipation. Capture the actual activation receipt too.
      if(!this.manager.mechanics?.pending.some(c=>c.id===event.castId && c.ownerId===player &&
          c.family===event.mechanic && c.uid===event.abilityUid))
        return this.lastResult={ok:false,reason:'unmatched anticipation'};
      const {castId,teamId,abilityUid,element}=event;
      this.awaiting.set(castId,{event:{castId,teamId,abilityUid,element},def});
      return;
    }
    this.admit(event,def,actor);
  }
  activation(id,reason) {
    const request=this.awaiting.get(id);
    if(!request) return;
    this.awaiting.delete(id);
    if(reason) return this.lastResult={ok:false,reason};
    this.admit(request.event,request.def,this.manager.entities.get(player));
  }
  admit(event,def,actor) {
    if(this.disabled || this.paused || !event.castId || !event.abilityUid || !validActor(actor) || actor.teamId!==event.teamId ||
      this.values(player,event.element).abilityEligibility===false) {
      this.lastResult={ok:false,reason:'unauthorized cast'};
      return;
    }
    this.record('create',def,{ownerId:player,teamId:actor.teamId,castId:event.castId,abilityId:event.abilityUid,origin:[...actor.position]});
  }
  values(id,element) {
    const e=this.manager.entities.get(id);
    return e && !this.paused && !this.disabled && this.engine.instances.length ?
      this.engine.facts(e.position,{id,teamId:e.teamId,element}).values : empty;
  }
  damage(event,id,amount) {
    const attack=this.values(event.ownerId,event.element);
    const guard=this.values(id,event.element);
    const factor=(attack.elementalAmplification??1)*(attack.elementalSuppression??1)*
      (guard.elementalResistance??1)*(guard.elementalExposure??1)*(1-(guard.damageMitigation??0));
    return factor===1 ? amount : Math.min(10,amount*Math.min(2,Math.max(.1,factor)));
  }
  at(position,id,teamId,element,from) {
    if(!position || this.paused || this.disabled || !this.engine.instances.length) return empty;
    return this.engine.facts(position,{id,teamId,element},from).values;
  }
  advance() {
    if(this.paused || this.disabled) return;
    if(this.manager.catalyst) this.manager.catalyst.engine.territory=this;
    for(let i=0;i<2;i++) this.step(i===1);
  }
  step(continueSweep=false) {
    const positions={};
    this.registeredRival ||= this.manager.entities.has('rival');
    if((this.pending || this.awaiting.size) && !validActor(this.manager.entities.get(player))) this.disarm();
    for(const d of this.engine.instances) {
      if(!live.has(d.state) && d.state!=='FORMING') continue;
      const owner=this.manager.entities.get(d.ownerId);
      // The lab's synthetic rival may be absent. Every other named controller
      // and every external anchor must remain registered with UCSM.
      if((d.ownerId && (d.ownerId!=='rival' || this.registeredRival) && !owner) || (owner && !validActor(owner))) {
        this.interrupt(d.ownerId);
        continue;
      }
      if(d.anchor) {
        const anchor=this.manager.entities.get(d.anchor.id);
        if(anchor?.alive && !anchor.pendingKill && anchor.health>0) positions[d.anchor.id]=[...anchor.position];
        else if(anchor || d.anchor.id!==d.id+'@anchor') { this.cancel(d.id); continue; }
      }
      if(d.boundary.motion==='follow') for(const id of d.boundary.followIds??[d.followId]) {
        const entity=this.manager.entities.get(id);
        if(entity?.alive && !entity.pendingKill && entity.health>0) positions[id]=[...entity.position];
        else if(id==='rival' && !entity && !this.registeredRival) positions.rival=d.origin;
        else if(id) this.cancel(d.id);
      }
    }
    this.record('step',positions,continueSweep);
    this.metrics.steps++;
    if(this.paused || this.disabled) return;
    // One pulse per second per territory. Only contributors to the resolved deposit
    // may emit. Never resubmit contacts as domain creations.
    const tick=this.engine.tick;
    let emitted=0;
    for(const d of this.engine.instances) {
      if((tick-Math.max(d.activationTick,d.createdTick+1))%60 || !d.definition.rules.some(r=>r.channel==='environmentalDeposition')) continue;
      const f=this.engine.facts(d.origin,{id:d.ownerId,teamId:d.teamId,element:d.definition.element});
      const sources=f.active.filter(r=>r.channel==='environmentalDeposition');
      if(!sources.some(r=>r.domainId===d.id) || !(f.values.environmentalDeposition>0)) continue;
      if(emitted++>=16 || !this.world || this.manager.catalyst?.genesisBridge?.enabled===false) {
        this.metrics.refusals++;
        this.lastResult={ok:false,reason:'deposit capacity or Genesis unavailable',id:d.id};
        continue;
      }
      this.world.enqueue({eventId:'territory/'+d.id+'/'+tick,element:d.definition.element,position:d.origin,
        radius:Math.min(2,d.boundary.r),intensity:f.values.environmentalDeposition/sources.length,
        ownerId:d.ownerId,castId:d.castId,abilityUid:d.abilityId});
      this.metrics.deposits++;
    }
  }
  inspect() {
    const [x,,z]=this.manager.entities.get(player)?.position??[0,0,0];
    const unsupported=this.mutation?[]:[...new Set(this.engine.instances.flatMap(d=>
      d.definition.rules.map(r=>r.channel).filter(c=>['localTime','projectileVelocity','projectileSteering',
        'visibility','targetAcquisition','mutationEligibility','mutationStability'].includes(c))))];
    return {genesis:this.world?sampleWorld(this.world,x,z):null,catalyst:{...this.manager.catalyst?.engine.counts},
      metamorphosis:this.mutation?{enabled:true,mutations:this.mutation.stats.mutations}:{enabled:false,reason:'opt-in required',unsupported},
      entities:[...this.manager.entities.values()].slice(0,128).map(({id,teamId,position})=>({id,teamId,position:[...position]})),
      lastResult:this.lastResult,metrics:{...this.metrics}};
  }
}
