// Outbound data only. These projections do not grant hosts authority to commit
// an effect or to change actors, world state, equipment or turn economy.
import { deepFreeze, ELEMENT_IDS } from '../metamorphosis/schema.js';
import { hashOf } from '../metamorphosis/determinism.js';
import { validateDefinition } from './rules.js';
import { DomainEngine } from './engine.js';

const channels={
  biome:['environmentalDeposition','movementSpeed','acceleration','reactionThreshold','reactionInhibition'],
  character:['elementalResistance','elementalExposure','statusDuration','visibility','movementSpeed','abilityEligibility'],
  arsenal:['elementalAmplification','elementalSuppression','mutationEligibility','mutationStability'],
  combat:['movementSpeed','acceleration','gravityVector','projectileVelocity','projectileSteering','damageMitigation','healingEligibility','abilityEligibility'],
  aetherion:['environmentalDeposition','spatialTraversal','visibility','targetAcquisition','abilityEligibility'],
  soloforge:['movementSpeed','damageMitigation']
};
export const DOMAIN_TARGETS=Object.freeze(Object.keys(channels));
const hostWork={
  biome:['terrain height','material and weather sampling','traversability','Genesis deposit receipt'],
  character:['rig mapping','affinity and resistance checks','animation and capability authorization'],
  arsenal:['material and affinity lookup','equipment ownership','anchor socket lifetime'],
  combat:['collision sweep','trajectory and momentum integration','UCSM commit'],
  aetherion:['world and encounter ownership','boss immunity','server save policy'],
  soloforge:['legal field card','turn advance','VAL and board adjudication']
};

// Compatibility probes evaluate just the published fields we actually read.
export function checkDownstream(target,source){
  if(!DOMAIN_TARGETS.includes(target))throw Error('Unknown domain target');
  if(target==='character')return source?.units==='meters' && source.up==='Y' &&
    source.attachmentSockets?.includes('vfx.feet')===true && source.requiredAnimationEvents?.includes('cast-release')===true;
  if(target==='arsenal')return source?.schemaVersion==='arsenal-forge/1.0.0' &&
    source.authority==='host' && source.coordinateSystem?.units==='meters' &&
    source.coordinateSystem.upAxis==='Y' && source.coordinateSystem.handedness==='right';
  if(target==='soloforge')return source?.columns===5 && source.rows===5;
  return Array.isArray(source?.elements) && source.elements.length===ELEMENT_IDS.length &&
    ELEMENT_IDS.every(e=>source.elements.includes(e));
}

function boardProjection({column,row,radius,turns,controller}={},rules){
  if(![column,row,radius,turns].every(Number.isInteger) || column<0 || row<0 ||
    column>4 || row>4 || radius<0 || radius>2 || turns<1 || turns>3 ||
    typeof controller!=='string' || !controller.trim() || controller.length>96)throw Error('Invalid board policy');
  const cells=[];
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)
    if(Math.abs(x-column)+Math.abs(y-row)<=radius)cells.push([x,y]);
  return {cells,controller,turns,expiry:'end of controller turn',stacking:'one field per cell, host chooses',
    modifiers:rules.map(({channel,value,target,element})=>({
      target,element:element??null,...(channel==='movementSpeed'
        ? {movementCells:Math.sign(value-1)} : {mitigationBasisPoints:Math.min(2000,Math.round(value*10000))})
    }))};
}

export function projectDomain(def,target,{revision=1,board}={}){
  validateDefinition(def);
  if(!DOMAIN_TARGETS.includes(target) || revision!==1)throw Error('Unsupported domain contract');
  const selected=def.rules.filter(r=>channels[target].includes(r.channel));
  const payload=target==='soloforge'?boardProjection(board,selected):{
    boundary:def.boundary,formation:def.formation,duration:def.duration,tickRate:60,
    anchor:!!def.anchor,contestable:def.contestable??false,conflict:def.conflict,rules:selected
  };
  return deepFreeze(structuredClone({schema:'sovereignty/'+target+'@1',sourceHash:hashOf(def),
    id:def.id,element:def.element,payload,hostWork:hostWork[target],deployable:false,
    unsupported:def.rules.filter(r=>!selected.includes(r)).map(r=>r.channel)}));
}

// Expose observations from the engine itself. No strategic decisions and no
// inferred reflection or absorption license. The response host must validate
// the target again at commit time.
export function observeDefenses(engine,id){
  if(!(engine instanceof DomainEngine))throw Error('Expected territory host');
  const d=engine.instances.find(x=>x.id===id);
  if(!d)throw Error('Unknown territory');
  const def=d.definition;
  const live=['ACTIVE','CONTESTED','UNSTABLE','SUPPRESSED'].includes(d.state);
  const challenge=live && !!def.contestable && d.lockedUntil<=engine.tick && d.conflict?.type!=='fuse' && d.capture?.tick!==engine.tick;
  const responseTypes=['ownership','damage','damageAnchor','anchor-destroyed','capture','suppress','repair','state'];
  const responses=engine.history.filter(e=>e.id===id && responseTypes.includes(e.type)).slice(-24);
  const opportunities=[];
  if(d.state==='FORMING')opportunities.push('interrupt-source');
  if(live){
    opportunities.push('exit-boundary','damage-integrity');
    if(d.anchor)opportunities.push('challenge-anchor');
    if(challenge)opportunities.push('challenge-control');
    if(d.state!=='SUPPRESSED')opportunities.push('suppress');
  }
  return deepFreeze(structuredClone({schema:'sovereignty/aegis@1',id,tick:engine.tick,state:d.state,
    ownerId:d.ownerId,teamId:d.teamId,origin:d.origin,boundary:d.boundary,
    interruptBeforeTick:d.state==='FORMING'?d.activationTick:null,expires:d.expirationTick,
    weaknesses:def.counterplay??'Exit effective boundary',integrity:d.integrity,anchor:d.anchor,
    eligible:{challenge,suppress:opportunities.includes('suppress'),
      reflect:false,absorb:false,dispel:false},
    resistance:def.rules.filter(r=>['damageMitigation','elementalResistance'].includes(r.channel)),
    threat:{channels:def.rules.map(r=>r.channel),priority:def.priority,intensity:def.intensity,
      element:def.element,remainingBudget:d.budget},
    opportunities,responses}));
}
