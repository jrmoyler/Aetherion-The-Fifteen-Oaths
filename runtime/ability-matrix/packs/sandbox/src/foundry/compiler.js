import {normalizeTimeline} from './timeline.js';
import { NODES, DEFAULTS } from './nodes.js';
import { evaluate } from './balance.js';
import { compileFoundryDraft, FOUNDRY_DRAFT_SCHEMA } from '../metamorphosis/foundry.js';
import { validateGenome } from '../metamorphosis/genome.js';
import { CASTABLES } from '../metamorphosis/data/castables.js';
import { SIGNATURE_REACTIONS } from '../catalyst/signatures.js';
import { deepFreeze, MICRO } from '../metamorphosis/schema.js';
import { compare, fnv1a32 } from '../metamorphosis/determinism.js';

export const SCHEMA='ability-matrix/graph@1';
export const COMPILER='demiurge@1';
export const REQUIRED=['uid','name','element','delivery','damage','energy','cooldown','duration','output'];
const brand=new WeakSet();
export const isCompiled=value=>brand.has(value);
const validId=/^[a-zA-Z][a-zA-Z0-9_.-]{0,79}$/;
function check(ok,message,nodeId=null,stage='validate'){
  if(!ok) throw Object.assign(new Error((nodeId?nodeId+' · ':'')+message),{nodeId,stage});
}
// Reject excessive depth, exotic keys and non-JSON values before copying.
export function canonical(data,limit=65536) {
  let remaining=limit;
  function visit(x,depth) {
    check(depth<=24 && --remaining>=0,'Input exceeds structural budget');
    if(typeof x==='string') remaining-=x.length;
    if(x===null||typeof x!=='object'){
      check(remaining>=0&&(x===null||['string','boolean'].includes(typeof x)||Number.isFinite(x)),'Expected bounded JSON');
      return x;
    }
    if(Array.isArray(x)){
      check(x.length<=remaining && Object.keys(x).length===x.length,'Invalid or excessive array');
      return x.map(v=>visit(v,depth+1));
    }
    check(Object.getPrototypeOf(x)===Object.prototype,'Expected a JSON record');
    const keys=Object.keys(x).sort();
    check(keys.length<=remaining,'Excessive fields');
    return Object.fromEntries(keys.map(k=>{
      remaining-=k.length;
      check(!['prototype','constructor','__proto__'].includes(k),'Unsafe field');
      return [k,visit(x[k],depth+1)];
    }));
  }
  const result=JSON.stringify(visit(data,0));
  check(result.length<=limit,'Input exceeds size limit');
  return result;
}
function fields(obj,keys,id){
  check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>keys.includes(k)),'Unexpected fields',id);
}
export function makeGraph(config) {
  const keys=Object.keys({...Object.fromEntries(REQUIRED.map(k=>[k,true])),...config}).filter(k=>k!=='output');
  keys.push('output');
  return {schema:SCHEMA,nodes:keys.map(type=>({id:type,type,value:Object.hasOwn(config,type)?config[type]:DEFAULTS[type]})),
    edges:keys.slice(1).map((to,i)=>({from:keys[i],to,out:'next',in:'exec'}))};
}
function validate(type,value,id){
  if(type==='modifier' && typeof value==='string' && /^[a-z]+\/foundry-[a-z0-9-]+$/.test(value))return;
  const spec=NODES[type];
  check(Object.hasOwn(NODES,type),'Unknown node '+type,id);
  if(spec.options) check(spec.options.includes(value),'Invalid '+type+' reference or choice',id);
  else if(typeof spec.default==='number') check(Number.isFinite(value)&&(!spec.integer||Number.isInteger(value))&&value>=spec.min&&value<=spec.max,
    'Expected '+type+' in ['+spec.min+', '+spec.max+'] '+spec.unit,id);
  else if(typeof spec.default==='boolean') check(typeof value==='boolean','Expected boolean',id);
  else check(typeof value==='string'&&value.length<=512&&!/[\x00-\x08\x0b-\x1f]/.test(value),'Invalid text',id);
  if(type==='uid') check(/^foundry\/[a-z0-9][a-z0-9_-]{0,79}$/.test(value),'Use foundry/<lowercase-slug>',id);
  if(['name','author','license'].includes(type)) check(value.trim().length>0,'Empty '+type,id);
  if(type==='color') check(/^#[0-9a-f]{6}$/i.test(value),'Expected #rrggbb',id);
  if(type==='sourceUid'&&value) check(CASTABLES.some(c=>c.uid===value&&c.status!=='archived'),'Missing legacy dependency',id);
}
// A reusable fragment has a single execution entry/exit. Inline by scoped
// id, resolving scalar overrides only. Count expansions before recursion.
function expand(root){
  const nodes=[],edges=[],defs=root.fragments??{};
  let visits=0;
  function walk(g,prefix='',depth=0,args={}){
    check(depth<=4&&Array.isArray(g.nodes)&&Array.isArray(g.edges),'Invalid or recursive fragment');
    check((visits+=g.nodes.length)<=192 && edges.length+g.edges.length<=384,'Graph exceeds 192 nodes or 384 edges');
    const index=new Map();
    for(const n of g.nodes){
      check(typeof n?.id==='string'&&validId.test(n.id)&&!['constructor','prototype'].includes(n.id)&&!index.has(n.id),'Duplicate or invalid node id',n?.id);
      const id=prefix+n.id;
      if(n.type==='fragment'){
        fields(n,['type','id','ref','args'],id);
        check(typeof n.ref==='string'&&Object.hasOwn(defs,n.ref),'Unknown fragment',id);
        const f=defs[n.ref];
        fields(f,['nodes','edges','entry','exit'],id);
        const sub=walk(f,id+'.',depth+1,n.args);
        check(sub.has(f.entry)&&sub.has(f.exit),'Invalid fragment ports',id);
        index.set(n.id,[sub.get(f.entry)[0],sub.get(f.exit)[1]]);
      }else{
        fields(n,['type','id','value'],id);
        check(typeof n.type==='string','Invalid node type',id);
        const value=Object.hasOwn(args,n.id)?args[n.id]:n.value;
        validate(n.type,value,id);
        nodes.push({id,type:n.type,value});
        index.set(n.id,[id,id]);
      }
    }
    check(Object.keys(args).every(k=>index.has(k)),'Unknown parameter');
    for(const e of g.edges){
      fields(e,['from','to','out','in']);
      check(index.has(e.from)&&index.has(e.to),'Missing endpoint',e.to);
      edges.push({...e,from:index.get(e.from)[1],to:index.get(e.to)[0]});
    }
    return index;
  }
  walk(root);
  check(edges.length<=384,'Too many edges');
  return {nodes,edges};
}
function resolve(root){
  const {nodes,edges}=expand(root);
  const index=new Map(nodes.map(n=>[n.id,n]));
  check(index.size===nodes.length,'Ambiguous scoped id');
  const deps=new Map(nodes.map(n=>[n.id,[]])),data=new Map(),sinks=nodes.filter(n=>n.type==='output');
  check(sinks.length===1,'Expected one output');
  const seen=new Set();
  for(const {from,to,out,in:port} of edges){
    const a=NODES[index.get(from).type],b=NODES[index.get(to).type];
    check(index.get(from).type!=='output','Output must terminate',from);
    check((out==='next'&&port==='exec')||(out==='value'&&port==='value'&&a.unit===b.unit),'Incompatible ports or units',to,'type');
    const key=from+':'+out+':'+to;
    check(!seen.has(key),'Duplicate wire',to);seen.add(key);
    if(port==='value'){
      check(!data.has(to),'Multiple data sources',to);data.set(to,from);
    }
    deps.get(to).push(from);
  }
  const visiting=new Set(),done=new Set(),values=new Map();
  function visit(id){
    if(done.has(id))return;
    check(!visiting.has(id),'Cycle in graph',id);
    visiting.add(id);
    for(const dep of deps.get(id).sort(compare))visit(dep);
    const n=index.get(id),v=data.has(id)?values.get(data.get(id)):n.value;
    validate(n.type,v,id);values.set(id,v);done.add(id);visiting.delete(id);
  }
  visit(sinks[0].id);
  const active=new Set(done),warnings=[],source={},params={};
  for(const id of [...index.keys()].sort(compare)){
    visit(id);
    if(!active.has(id)){warnings.push('Unused node '+id);continue}
    const {type}=index.get(id);
    check(!Object.hasOwn(source,type),'Ambiguous assignment to '+type,id);
    params[type]=values.get(id);source[type]=id;
  }
  for(const k of REQUIRED)check(Object.hasOwn(params,k),'Missing connected '+k,k);
  check(params.output,'Output disabled',source.output);
  return {source,params,warnings};
}
function lower({params,source}){
  const d={...DEFAULTS,preset:params.element+'-crest',...params};
  const require=(condition,key,message)=>check(condition,message,source[key]??key,'budget');
  require(!(d.diameter&&d.coverage),'coverage','Choose either diameter or coverage');
  if(d.diameter)d.radius=d.diameter/2;
  if(d.coverage)d.radius=Math.sqrt(d.coverage/Math.PI);
  d.range+=d.reachBonus;
  d.speed=(d.travelTicks?30*d.range/d.travelTicks:d.speed)*d.velocityGain;
  if(d.brakeTicks)d.acceleration=-30*d.speed/d.brakeTicks;
  d.telegraph+=d.startup;
  d.duration+=d.afterglow;
  d.cooldown=Math.ceil(d.cooldown*(1-d.haste));
  d.energy=Math.ceil(d.energy*(1-d.discount));
  d.statusTicks=Math.ceil(d.statusTicks*(1-d.statusDecay));
  require(!(d.frequency&&d.sequenceEnd),'frequency','Choose one repeat clock');
  if(d.frequency)d.interval=Math.round(30/d.frequency);
  if(d.sequenceEnd){
    require(d.repeat>1&&d.sequenceEnd%(d.repeat-1)===0,'sequenceEnd','Hits must divide evenly across sequence');
    d.interval=d.sequenceEnd/(d.repeat-1);
  }
  d.damage*=d.amplification;
  d.deposit+=d.damage*d.infusion;
  d.damage*=1-d.infusion;
  d.healing+=d.damage*d.lifeshare;
  d.damage*=1-d.lifeshare;
  for(const [k,v] of Object.entries(d))validate(k,v,source[k]??k);
  const hits=d.targets*d.repeat;
  require(d.damage>0||d.healing>0,'damage','Specify a positive damage or healing profile');
  require((d.damage===0)===['ally','self'].includes(d.target),'target','Use self or ally for healing and hostile targeting for damage');
  require(hits*(d.damage+d.healing)<=d.budget,'budget','Excess combined contribution');
  require(hits*d.damage<=d.burstLimit,'burstLimit','Damage exceeds ceiling');
  require(hits*d.healing<=d.healLimit,'healLimit','Healing exceeds ceiling');
  require(hits*d.damage*30/d.duration<=d.maxSustain,'maxSustain','Sustain ceiling exceeded');
  require(!d.status||d.repeat*d.statusTicks<=d.maxControl,'maxControl','Status uptime exceeds policy');
  require(d.energy+d.reserve<=d.maxEnergy,'energy','Energy reservation exceeds capacity');
  require(d.selfRisk>=d.riskFloor,'riskFloor','Insufficient caster risk');
  require(d.telegraph>=d.minTelegraph&&d.telegraph+d.recovery>=d.counterWindow,'telegraph','Insufficient counterplay window');
  require(d.range<=d.maxRange&&Math.PI*d.radius**2<=d.maxCoverage,'radius','Footprint exceeds policy');
  require(d.children<=d.childLimit&&d.duration<=d.lifetimeLimit,'children','Manifestation or lifetime exceeds limit');
  require(d.particles<=d.particleLimit,'particles','Particle policy exceeded');
  require(hits+d.children<=d.eventLimit&&hits*6+d.children+Object.keys(params).length<=d.operationLimit,'operationLimit','Execution policy exceeded');
  const r=SIGNATURE_REACTIONS.find(r=>r.id===d.reaction);
  require(!r||(d.secondary!==d.element&&r.inputs.includes(d.element)&&r.inputs.includes(d.secondary)),'reaction','Reaction requires its exact elemental pair');
  require(!d.children||d.childDelay<d.duration,'childDelay','Manifestation scheduled beyond lifetime');
  require(d.predicate==='always'||d.children>0,'predicate','Conditional execution requires a child operation');
  require(d.otherwise==='stop'||(d.deposit>0&&d.predicate!=='always'),'otherwise','Fallback requires a branch and positive deposit');
  require(!d.inhibitor||!r?.inputs.includes(d.inhibitor),'inhibitor','Inhibited reaction input');
  require(!d.requireProduct||r?.product===d.requireProduct,'requireProduct','Product dependency not met');
  return d;
}
export function compile(input){
  if(typeof input==='string'){
    check(input.length<=65536,'Graph too large');input=JSON.parse(input);
  }
  const root=JSON.parse(canonical(input));
  fields(root,['schema','nodes','edges','fragments','mutations','dependencies','timeline']);
  check(root.schema===SCHEMA,'Unsupported graph schema');
  if(root.dependencies!==undefined)fields(root.dependencies,['genesis','catalyst','metamorphosis','ucsm']);
  if(root.dependencies) for(const [k,v] of Object.entries(root.dependencies))
    check(['genesis','catalyst','metamorphosis','ucsm'].includes(k)&&v===1,'Unsupported dependency '+k);
  const resolved=resolve(root),d=lower(resolved);
  const tracks=normalizeTimeline(root.timeline===undefined?{}:root.timeline);
  if(Object.keys(tracks).length)d.timeline=tracks;
  const mutations=root.mutations??[];
  check(Array.isArray(mutations)&&mutations.length<=8&&mutations.every(m=>m?.id?.startsWith(m.element+'/foundry-')),'Use <element>/foundry-<slug> for local modifiers');
  for(const m of mutations){
    fields(m,['id','name','element','kind','family','subject','priority','cost','elements','deliveries',
      'subjectDeliveries','when','params','aftermath','consequence','counterplay','visual','inherit','version','schema',
      'maxApplications','cooldownTicks','delayTicks'],m.id);
    const w=m.when;
    fields(w,['trigger','self','other','reaction','world','cellElement','impact','chance','material','combat'],m.id);
    const lists=(array,choices)=>check(Array.isArray(array)&&array.length>0&&array.every(v=>typeof v==='string'&&(!choices||choices.includes(v))),'Invalid condition list',m.id);
    for(const k of ['material','combat','cellElement'])if(Object.hasOwn(w,k))lists(w[k]);
    for(const [key,keys] of Object.entries({
      self:['deliveries','phases','dominant','minAge','minTravel','minEnergy','minSpeed','maxGeneration','minAbsorbed','minDamageDealt'],
      other:['allegiance','elements','deliveries','minEnergy'],
      reaction:['family','element','product','reactionId']
    })){
      if(!Object.hasOwn(w,key))continue;
      fields(w[key],keys,m.id);
      for(const [k,v] of Object.entries(w[key])){
        if(k==='allegiance')check(['ally','enemy','any'].includes(v),'Invalid team relation',m.id);
        else if(/^(min|max)/.test(k))check(Number.isFinite(v)&&v>=0,'Invalid threshold',m.id);
        else lists(v,k==='dominant'?NODES.element.options:k==='family'?SIGNATURE_REACTIONS.map(r=>r.family):k==='reactionId'?NODES.reaction.options:undefined);
      }
    }
    if(Object.hasOwn(w,'world')){
      fields(w.world,Object.keys(w.world),m.id);
      for(const range of Object.values(w.world)){
        fields(range,['min','max'],m.id);
        check((range.min??0)<=(range.max??1),'Inverted condition',m.id);
      }
    }
    if(m.aftermath?.every!==undefined)check(Number.isInteger(m.aftermath.every)&&m.aftermath.every>0,'Invalid cadence',m.id);
    const bounded=(v,min,max)=>v===undefined||Number.isInteger(v)&&v>=min&&v<=max;
    check(bounded(m.maxApplications,1,8)&&bounded(m.cooldownTicks,1,360)&&
      (m.inherit===undefined||typeof m.inherit==='boolean')&&
      (m.schema===undefined||m.schema==='metamorphosis/mutation@1')&&
      (m.version===undefined||m.version===1),'Invalid local modifier policy',m.id);
  }
  const session=compileFoundryDraft({schema:FOUNDRY_DRAFT_SCHEMA,castable:{uid:d.uid,element:d.element,delivery:d.delivery,
    damage:d.damage,speed:d.speed,range:d.range,radius:d.radius,lifetime:d.duration/30,cooldown:d.cooldown/30},
    mutations,modifiers:d.modifier?[d.modifier]:[]});
  const g=structuredClone(session.genome);
  g.label=d.name;
  Object.assign(g.base,{lifeTicks:d.duration,cooldownTicks:d.cooldown,resistance:d.resistance,damage:Math.round(d.damage*MICRO)});
  for(const [key,c] of Object.entries({Motion:'kinetic',Delivery:'delivery',Owner:'control',Target:'targeting',Effect:'effect',Time:'temporal',Elements:'elemental',Energy:'energetic',Space:'spatial',Visuals:'presentation'})){
    if(!d['lock'+key])continue;
    g.channels[c]=false;g.locked[c]='Foundry policy';
    if(c==='delivery')g.deliveries=[g.delivery];
  }
  const genome=validateGenome(g);
  if(d.modifier){
    const eligibility=session.graph.staticEligibility(session.graph.lookup(d.modifier),genome);
    check(eligibility.status!=='unsupported',eligibility.reasons.join(', '),resolved.source.modifier,'resolve');
  }
  check(genome.delivery===d.delivery&&genome.uid===d.uid,'Genome mismatch');
  const ir={schema:'foundry/ir@1',params:resolved.params,source:resolved.source};
  const balance=evaluate(d);
  const hash=fnv1a32(canonical({compiler:COMPILER,definition:d,mutations,genome},131072));
  const artifact=deepFreeze({...session,compiler:COMPILER,genome,ir,definition:d,hash,balance,warnings:[...resolved.warnings,...balance.warnings]});
  brand.add(artifact);
  return artifact;
}
