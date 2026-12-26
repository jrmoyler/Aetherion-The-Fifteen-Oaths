import { ReactionEngine } from './engine.js';
import { REACTION_GRAPH, productDefinition } from './graph.js';
import { ELEMENT_OF_STATUS } from '../combat/ucsm/ontology.js';
import { sampleWorld } from './contracts.js';

const unit = n => Math.max(0, Math.min(1,n));
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const channels = {temperature:'temperature',moisture:'moisture',conductivity:'charge',contamination:'contamination',saturation:'saturation',stability:'integrity'};
const productDefinitions = new Map(REACTION_GRAPH.definitions.flatMap(d=>d.products.map(p=>[p.id,d])));
const definitionOf = id => productDefinitions.get(id) ?? productDefinition(id);
const contactEvents = new Set(['hit','status','spawn','terrain-impact']);

/** Single writer between committed manager ticks, Genesis and the reaction graph. */
export class CombatWorldBridge {
  constructor({manager,world,genesisBridge,presentation=null,targetable=()=>true,generation=()=>0}) {
    this.manager=manager;
    this.world=world;
    this.genesisBridge=genesisBridge;
    this.presentation=presentation;
    this.targetable=targetable;
    this.generation=generation;
    this.engine=new ReactionEngine({tickRate:manager.budget.tickRate,seed:world.seed>>>0});
    this.enabled=true;
    this.arrivals=new Map();
    this.arrivalCount=0;
    this.refusedArrivals=0;
    manager.catalyst=this;
  }

  // Sample only the four face-adjacent cells. Branches never jump over a dry,
  // untouched cell. Bodies sharing the contact cell may carry a front onward.
  frontier(regionId,position) {
    const [x,,z]=position;
    const cs=this.world.cellSize;
    const regions=Object.create(null);
    const network=Object.create(null);
    const next=[];
    const ix=Math.floor(x/cs),iz=Math.floor(z/cs);
    for (const [dx,dz] of [[-1,0],[0,-1],[0,1],[1,0]]) {
      const cell=this.world.grid.peekIndex(ix+dx,iz+dz);
      if (!cell?.dominantElement) continue;
      const key='cell/'+cell.id;
      if (key===regionId) continue;
      next.push(key);
      regions[key]={position:[cell.x,0,cell.z],elements:[cell.dominantElement],context:{targetKind:'environment'}};
    }
    const bodies=[...this.manager.entities.values()].filter(e=>e.alive&&
      this.world.grid.idAt(e.position[0],e.position[2])===this.world.grid.idAt(x,z))
      .sort((a,b)=>compare(a.id,b.id)).slice(0,8);
    for (const e of bodies) {
      const key='body/'+e.id;
      const resident=ELEMENT_OF_STATUS[e.statuses.at(-1)?.tag];
      if (regionId===key||!resident) continue;
      next.push(key);
      regions[key]={targetId:e.id,position:e.position,elements:[resident],context:{targetKind:'character',generation:this.generation(e.id)}};
    }
    network[regionId]=next;
    // A wet boundary can reach a status-bearing occupant; the engine owns cycle detection.
    for (const id of next.filter(id=>id.startsWith('cell/'))) network[id]=[regionId,...next.filter(n=>n.startsWith('body/'))];
    return {network,regions};
  }

  observe(event,contacts) {
    if (!this.enabled) return;
    if (event.type==='interrupt') {
      if (event.castId) this.engine.cancel(event.castId);
      this.cancelMatching(item=>event.targetIds.includes(item.ownerId));
      return;
    }
    if (!contactEvents.has(event.type)||event.parentReactionId||event.depth>0||
      event.tags.some(t=>['world-state','biome-surface','cancelled','canceled'].includes(t))) return;
    const locations=new Map();
    if (event.type==='hit'||event.type==='status') {
      for (const id of event.targetIds) {
        const body=this.manager.entities.get(id);
        if (body?.alive&&this.targetable(id)&&!body.invulnerable) locations.set('body/'+id,{id,position:body.position});
      }
    } else {
      const [x,,z]=event.position;
      locations.set('cell/'+this.world.grid.idAt(x,z),{position:event.position});
    }
    for (const [regionId, location] of locations) {
      if (this.arrivalCount>=this.manager.budget.maxQueue) {
        this.refusedArrivals++;
        continue;
      }
      let entries=this.arrivals.get(regionId);
      if (!entries) this.arrivals.set(regionId,entries=[]);
      entries.push({event,contacts,...location});
      this.arrivalCount++;
    }
  }

  flushArrivals() {
    for (const regionId of [...this.arrivals.keys()].sort()) {
      const arrivals=this.arrivals.get(regionId);
      arrivals.sort((a,b)=>compare(a.event.eventId,b.event.eventId));
      const seen=new Set();
      const distinct=arrivals.filter(({event})=>{
        // The physical cast and its footprint hook can report the same contact.
        // Unknown cast instances must remain distinct even for the same ability.
        if (event.castId==null) return true;
        const key=JSON.stringify([event.ownerId,event.castId,event.element]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      for (let i=0;i<distinct.length;i+=3) {
        const group=distinct.slice(i,i+3);
        this.resolveContact(regionId,group);
      }
    }
    this.arrivals.clear();
    this.arrivalCount=0;
  }

  resolveContact(regionId,group) {
      const [{event,contacts,id,position}]=group;
      const surface=sampleWorld(this.world,position[0],position[2]);
      const parameters={...surface.parameters};
      const resident=new Map();
      for (const c of contacts) {
        if (id&&c.entityId!==id) continue;
        if (!resident.has(c.element)) resident.set(c.element,{element:c.element});
      }
      if (this.genesisBridge.enabled && surface.element && !resident.has(surface.element)) resident.set(surface.element,{element:surface.element});
      // Recent products retain lineage. The most recent deposit of a given
      // element takes priority over a bare status with that same element.
      for (const p of this.engine.products(regionId)) {
        if (p.regionId!==regionId) continue;
        resident.set(p.element,{element:p.element,productId:p.id,productKey:p.productKey,intensity:p.intensity,quantity:p.quantity});
        const env=definitionOf(p.id)?.environment;
        if (env&&!channels[env.parameter]) parameters[env.parameter]=unit((parameters[env.parameter]??0)+env.delta*p.intensity);
      }

      const tags=event.tags;
      const targetKind=tags.includes('projectile')?'projectile':id?'character':
        event.mechanic==='worldshape'?'domain':event.type==='spawn'?'summon':'environment';
      const attribution={ownerId:event.ownerId,teamId:event.teamId,abilityUid:event.abilityUid,castId:event.castId,
        originEventId:event.eventId,mechanic:event.mechanic,type:event.type,targetIds:event.targetIds};
      const incoming=group.map(({event:e})=>({element:e.element,intensity:unit(e.intensity)}));
      if (group.length>1) attribution.contributors=group.map(({event:e})=>({
        ownerId:e.ownerId,teamId:e.teamId,abilityUid:e.abilityUid,castId:e.castId,originEventId:e.eventId,
        type:e.type,mechanic:e.mechanic,targetIds:e.targetIds
      }));
      const simultaneous=group.length>1;
      // One atomic packet claims each simultaneous contact. Its contributing
      // casts remain visible in the trace even when another source owns damage.
      const candidates=simultaneous?[incoming]:[...resident.values()].map(prior=>[prior,...incoming]);
      let winner;
      for (const elements of candidates) {
        const reagents=elements.map(i=>i.element);
        const context={mode:simultaneous?'simultaneous':'sequential',targetKind,parameters,generation:id?this.generation(id):0,
          inhibitors:[...resident.keys()].filter(k=>!reagents.includes(k))};
        const laws=this.manager.territory?.at(position,event.ownerId,event.teamId);
        const preview=REACTION_GRAPH.evaluateReaction(elements,{...context,domainThreshold:laws?.reactionThreshold??1});
        if (!preview.definition) continue;
        const rank=(preview.consequence ? 100000:0)+preview.definition.priority;
        if (!winner || rank>winner.rank || (rank===winner.rank && preview.definition.id<winner.definition.id)) {
          winner={definition:preview.definition,elements,context,rank};
        }
      }
      if (!winner) return;
      this.engine.submit({sourceId:event.ownerId,castId:event.castId,regionId,targetId:id??regionId,
        position,elements:winner.elements,context:winner.context,attribution,scope:id?'direct-impact':'environmental',
        ...(winner.definition.secondary?this.frontier(regionId,position):{})});
  }

  advance() {
    if (!this.enabled) return;
    this.flushArrivals();
    const records=this.engine.step();
    this.manager.foundry?.observeReactions(records);
    for (const record of records) {
      const {definition,consequence}=record.resolution;
      if (!consequence?.activated) continue;
      const {attribution,position}=record;
      const p=consequence.productIntensity;
      const env=definition.environment;
      if (this.genesisBridge.enabled&&channels[env.parameter]) this.world.enqueue({
        eventId:'catalyst/'+record.eventId,element:definition.element,position,radius:this.world.cellSize*0.35,
        ownerId:record.sourceId,castId:record.castId,abilityUid:attribution.abilityUid,
        intensity:p,kind:'reaction-product',adjustment:{channel:channels[env.parameter],delta:env.delta*p}
      });
      const shield=definition.combat.kind==='shield';
      const targetId=shield?attribution.ownerId:record.targetId;
      const body=this.manager.entities.get(targetId);
      if (body) {
        const reaction={...attribution,scope:record.scope==='propagated'?'propagated':'secondary',
          reactionId:definition.id,rootId:record.rootId,parentId:record.parentId,targetId,
          generation:shield?this.generation(targetId):record.context.generation,
          kind:definition.combat.kind,status:definition.combat.status,durationTicks:definition.durationTicks,
          magnitude:unit((definition.combat.magnitude??0)*p)};
        this.manager.submit({
          eventId:'catalyst/'+record.eventId+'/impact',castId:record.castId,ownerId:attribution.ownerId,
          teamId:attribution.teamId,abilityUid:'catalyst/'+definition.id,element:record.resolution.products[0]?.element??definition.element,
          type:shield?'status':'hit',position:[...position],sourcePosition:position,
          tags:['reaction-product','pulse'],intensity:p,damage:reaction.kind==='damage'?reaction.magnitude:null,
          targetIds:[targetId],parentReactionId:record.rootId
        },reaction);
      }
      this.presentation?.accept({key:record.regionId,eventId:record.eventId,parentId:record.parentId,id:definition.id,form:definition.presentation.form,role:definition.role,element:definition.element,
        x:position[0],y:position[1],z:position[2],intensity:p,tick:this.engine.tick,durationTicks:definition.durationTicks});
    }
    this.presentation?.advance(this.engine.tick, this.manager.entities);
    this.genesisBridge.advance();
  }

  filterTargets(event) {
    const r=event.reaction;
    event.targetIds=event.targetIds.filter(id=>{
      const e=this.manager.entities.get(id);
      if (!e?.alive||e.pendingKill||e.invulnerable||!this.targetable(id)||e.tags.includes('invulnerable')) return false;
      if (id===r.targetId&&r.generation!=null&&this.generation(id)!==r.generation) return false;
      if (r.kind==='shield') return e.teamId===event.teamId;
      return e.teamId!==event.teamId&&!(e.resistances[event.element]>=1)&&!e.tags.includes('immune:'+event.element);
    });
  }

  applyToTargets(event) {
    const m=this.manager,r=event.reaction;
    for (const id of event.targetIds) {
      const body=m.entities.get(id);
      const factor=1-unit(body.resistances[event.element]??0);
      const absorption=unit(body.absorption?.[event.element]??0);
      const defense=event.intensity>0?unit((event.intensityByTarget?.[id]??event.intensity)/event.intensity):0;
      let magnitude=r.magnitude*factor*(1-absorption)*defense;
      if (r.kind!=='damage'&&r.kind!=='shield') {
        const intercepted=Math.min(body.shields,magnitude);
        body.shields-=intercepted;
        magnitude-=intercepted;
      }
      if (r.kind==='damage') {
        const base=event.damageByTarget?.[id]??event.damage;
        event.damageByTarget={...event.damageByTarget,[id]:base*factor*(1-absorption)};

      } else if (r.kind==='shield') {
        body.shields=Math.min(body.maxHealth,body.shields+r.magnitude);
      } else if (magnitude>0) {
        if (r.kind==='status') m._addStatus(body,r.status,event,r.durationTicks,magnitude);
        if (r.kind==='interruption') m.mechanics?.cancel(id);
        if (r.kind==='displacement') {
          const source=m.entities.get(event.ownerId)?.position??event.position;
          const dx=body.position[0]-source[0],dz=body.position[2]-source[2];
          const distance=Math.hypot(dx,dz);
          if (!distance) continue;
          const step=2*magnitude;
          const next=[body.position[0]+step*dx/distance,body.position[1],body.position[2]+step*dz/distance];
          if (m.mechanics?.worldshape?.blocked(body.position,next)) continue;
          m.setPosition(id,...next);
          m.effects.push({kind:'terrain-step',targetId:id,position:next,reaction:r});
        }
      }
    }
  }

  cancelMatching(predicate) {
    for (const [key,entries] of this.arrivals) {
      const live=entries.filter(({event})=>!predicate(event));
      this.arrivalCount-=entries.length-live.length;
      if (live.length) this.arrivals.set(key,live);
      else this.arrivals.delete(key);
    }
    const cancelled=new Set();
    for (const event of [...this.engine.pending,...this.engine.active.values()]) {
      if (event.attribution&&(predicate(event.attribution)||event.attribution.contributors?.some(predicate))) cancelled.add(event.castId);
    }
    for (const id of cancelled) this.engine.cancel(id);
  }
  reset() {
    this.arrivals.clear();
    this.arrivalCount=0;
    this.manager.cancelEvents(e=>!!e.reaction);
    this.engine=new ReactionEngine({tickRate:this.manager.budget.tickRate,seed:this.world.seed>>>0});
    this.presentation?.reset();
  }
  dispose() {
    this.reset();
    this.presentation?.dispose();
    delete this.manager.catalyst;
  }
}
