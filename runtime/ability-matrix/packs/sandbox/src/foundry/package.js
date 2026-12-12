import {compile,canonical,makeGraph,COMPILER,isCompiled} from './compiler.js';
import {compileFoundryDraft,FOUNDRY_DRAFT_SCHEMA} from '../metamorphosis/foundry.js';
import {fnv1a32} from '../metamorphosis/determinism.js';
import {NODES} from './nodes.js';
import {deepFreeze,MICRO} from '../metamorphosis/schema.js';

export const PACKAGE='ability-matrix/foundry-package@1';
export const MAX_PACKAGE=2097152;
export const ENGINES=['aetherion','biome','character','arsenal','combat','soloforge'];
const contracts={
  aetherion:['activation','delivery','target','energy','charge','range','cooldown','recovery'],
  biome:['element','secondary','deposit','requireElement','minMoisture','threshold'],
  character:['requireAffinity','activation','charge','telegraph','stamina','element'],
  arsenal:['materialAffinity','element','channelCost','modifier'],
  combat:['shape','radius','speed','acceleration','piercing','damage','healing','falloff','duration','repeat','interval','status'],
  soloforge:['name','role','element','target','description']
};
export function adapt(artifact,engine){
  if(!isCompiled(artifact)||!ENGINES.includes(engine))throw Error('Expected compiled ability and known target');
  const d=artifact.definition,keys=contracts[engine];
  const unsupported=Object.keys(artifact.ir.params).filter(k=>!keys.includes(k)&&!['uid','output','version'].includes(k));
  return {schema:'foundry/'+engine+'@1',uid:d.uid,sourceHash:artifact.hash,
    policy:engine==='soloforge'?'metadata only, requires manual VAL, turn and board design':'30 Hz, UCSM authority, host adapter required',
    payload:Object.fromEntries(keys.map(k=>[k,d[k]])),unsupported,deployable:false};
}
function record(graph){
  const c=compile(graph),d=c.definition;
  const presentation=Object.fromEntries(Object.entries(d).filter(([k])=>k==='timeline'||NODES[k].family==='Presentation'||k==='quality'));
  return {id:d.uid,version:d.version,author:d.author,license:d.license,graph,definition:d,genome:c.genome,
    mutations:c.modifiers,reactions:d.reaction?[d.reaction]:[],presentation,assets:[d.preset,d.texture,d.material],
    budgets:{contribution:d.budget,children:d.childLimit,events:d.eventLimit,operations:d.operationLimit},
    balance:c.balance,compatibility:adapt(c,d.engine),hash:c.hash,validation:{compiled:true,warnings:c.warnings},state:'compiled'};
}
export function pack(graphs){
  if(!Array.isArray(graphs)||!graphs.length||graphs.length>69)throw Error('Expected 1–69 graphs');
  const abilities=JSON.parse(canonical(graphs,MAX_PACKAGE)).map(record);
  if(new Set(abilities.map(a=>a.id)).size!==abilities.length)throw Error('Namespace collision');
  const body={schema:PACKAGE,compiler:COMPILER,requires:{ucsm:1,genesis:1,catalyst:1,metamorphosis:1},abilities};
  const id='foundry-bundle/'+fnv1a32(canonical(body,MAX_PACKAGE-100));
  return JSON.parse(canonical({...body,id},MAX_PACKAGE));
}
export function unpack(input){
  if(typeof input==='string'){
    if(input.length>MAX_PACKAGE)throw Error('Oversized package');
    input=JSON.parse(input);
  }
  const raw=canonical(input,MAX_PACKAGE),p=JSON.parse(raw);
  if(p.schema!==PACKAGE||!Array.isArray(p.abilities))throw Error('Unknown package format');
  const graphs=p.abilities.map(a=>a.graph);
  if(raw!==canonical(pack(graphs),MAX_PACKAGE))throw Error('Integrity, dependency or compiled result mismatch');
  return graphs;
}
// Old sessions lack resource authorization and a published effect plan.
// Retain the original draft and require explicit policy before conversion.
export function migrate(draft,policy){
  const copy=JSON.parse(canonical(draft));
  if(copy.schema!==FOUNDRY_DRAFT_SCHEMA)throw Error('Unknown draft version');
  const {genome:g,modifiers}=compileFoundryDraft(copy);
  if(!policy||!Number.isFinite(policy.energy)||!Number.isFinite(policy.damage))throw Error('Supply energy and damage');
  if(modifiers.length>1||copy.mutations?.length)throw Error('Keep original session. Multi-modifier conversion requires review.');
  const graph=makeGraph({uid:g.uid,name:policy.name??g.uid,element:g.element,delivery:g.delivery,
    speed:g.base.speed||16,range:g.base.range,radius:g.base.radius,duration:g.base.lifeTicks,
    cooldown:g.base.cooldownTicks,energy:policy.energy,damage:policy.damage,modifier:modifiers[0]??null});
  compile(graph);
  return {graph,original:copy,previousDamage:g.base.damage/MICRO};
}
export const STATES=Object.freeze(['draft','compiled','mechanically validated','visually reviewed','performance reviewed','approved','published','deprecated','archived']);
const gates=[[],[],['replay','gameplay','balance','compatibility'],['visual','accessibility'],['performance','resourceAudit'],['approval'],['release'],['deprecation'],['archive']];
export function submitReview(graph){
  const {hash}=compile(graph);
  return deepFreeze({hash,state:'compiled',required:gates[2],evidence:[],package:pack([graph])});
}
// A trusted repository host supplies the evidence verifier. Nothing imported
// can call this function or install an ability in a catalog.
const sessions=new WeakSet();
export function beginReview(graph){
  const request=submitReview(graph);
  sessions.add(request);
  return request;
}
export function advance(review,receipts,verify){
  if(!sessions.has(review))throw Error('Start a local review first');
  const next=STATES.indexOf(review.state)+1;
  if(!gates[next]||!Array.isArray(receipts))throw Error('Invalid review step');
  const accepted=gates[next].map(kind=>{
    const item=receipts.find(r=>r.kind===kind&&r.hash===review.hash);
    if(!item?.reviewer||!item.reference||kind==='visual'&&!(Number.isFinite(item.score)&&item.score>=9&&item.score<=10)||
       verify(item,review.package)!==true)throw Error('Missing verified '+kind);
    return JSON.parse(canonical(item));
  });
  const result=deepFreeze({...review,state:STATES[next],required:gates[next+1]??[],evidence:[...review.evidence,...accepted]});
  sessions.delete(review);sessions.add(result);return result;
}
