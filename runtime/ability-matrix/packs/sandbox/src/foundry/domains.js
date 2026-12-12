// A separate typed output for Sovereignty. Never make a v1 combat genome
// responsible for authorizing a domain or interpreting domain dependencies.
import { canonical, compile } from './compiler.js';
import { MAX_PACKAGE } from './package.js';
import { deepFreeze } from '../metamorphosis/schema.js';
import { compare, fnv1a32 } from '../metamorphosis/determinism.js';
import { CHANNELS, validateDefinition, validateRule } from '../sovereignty/rules.js';

export const DOMAIN_SCHEMA = 'ability-matrix/graph@2';
export const DOMAIN_PACKAGE = 'ability-matrix/foundry-package@2';
export const DOMAIN_COMPILER = 'demiurge/territory@2';
export const DOMAIN_HOST = Object.freeze({ucsm:1, sovereignty:1, genesis:1, catalyst:1, metamorphosis:1});
const compiled = new WeakSet();
const required = ['priority','intensity','cost','maintenance','budget','duration','formation','integrity','conflict'];
const optional = ['anchor','contestable','presentation','counterplay'];
const identity = ['id','name','element','family'];
const motion = ['motion','rate','followId'];
const transforms = ['target','policy','element','priority','weight'];
const ruleLimit = 12;
const rulePorts = Array.from({length:ruleLimit},(_,i)=>'rule'+i);
const select = (obj,keys) => Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
const ownPorts = keys => Object.fromEntries(keys.map(k=>[k,k]));
const terminals = {
  ...ownPorts(['identity','boundary',...required,...optional,'ownership','cast']),
  ...Object.fromEntries(rulePorts.map(k=>[k,'rule']))
};

// Each input takes one wire. Shape and rule transforms are pure and can fan
// out to multiple consumers. Only a connected output can request creation.
export const DOMAIN_NODES = deepFreeze({
  domain:{inputs:terminals,output:null},
  identity:{inputs:{},output:'identity',fields:identity},
  geometry:{inputs:{},output:'boundary'},
  motion:{inputs:{shape:'boundary'},output:'boundary',fields:motion},
  orientation:{inputs:{shape:'boundary'},output:'boundary',unit:'radians'},
  ownership:{inputs:{},output:'ownership',fields:['ownerId','teamId','abilityId']},
  cast:{inputs:{},output:'cast',schema:'ability-matrix/graph@1'},
  ...Object.fromEntries([...required,...optional].map(k=>[k,{inputs:{},output:k}])),
  ...Object.fromEntries(transforms.map(k=>['rule.'+k,{inputs:{base:'rule'},output:'rule'}])),
  ...Object.fromEntries(Object.entries(CHANNELS).map(([channel,s])=>['channel.'+channel,
    {inputs:{},output:'rule',channel,min:s.min,max:s.max,unit:s.unit,policies:s.policies}]))
});

function check(ok,message,nodeId=null,stage='validate'){
  if(!ok) throw Object.assign(new Error((nodeId?nodeId+' · ':'')+message),{nodeId,stage});
}
function fields(obj,allowed,id) {
  check(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k=>allowed.includes(k)), 'Unknown field or invalid record',id);
}
function read(input,limit=65536){
  if(typeof input==='string'){
    check(input.length<=limit,'Input exceeds limit');
    input=JSON.parse(input);
  }
  return JSON.parse(canonical(input,limit));
}

// Builder is deliberately lossless. Reject unknown fields before projecting
// the definition to source nodes, even for a graph that has not been saved.
export function makeDomainGraph(input,{ownership,cast}={}){
  const def=read(input);
  fields(def,[...identity,...required,...optional,'boundary','rules']);
  validateDefinition(def);
  const nodes=[{id:'domain',type:'domain'}],edges=[];
  function node(id,type,value,source,port){
    nodes.push({id,type,value});
    if(source)wire(source,id,port);
    return id;
  }
  function wire(from,to,input){edges.push({from,out:'value',to,in:input});}
  function sink(id,port=id){wire(id,'domain',port);}
  sink(node('identity','identity',select(def,identity)));
  const {yaw,...shape}=def.boundary;
  const params=select(shape,motion);
  for(const key of motion)delete shape[key];
  let boundary=node('geometry','geometry',shape);
  if(yaw!==undefined)boundary=node('orientation','orientation',yaw,boundary,'shape');
  if(Object.keys(params).length)boundary=node('motion','motion',params,boundary,'shape');
  sink(boundary,'boundary');
  for(const k of [...required,...optional])if(Object.hasOwn(def,k))sink(node(k,k,def[k]));
  if(ownership!==undefined)sink(node('ownership','ownership',read(ownership)));
  if(cast!==undefined)sink(node('cast','cast',read(cast)));
  def.rules.forEach((rule,i)=>{
    fields(rule,['channel','value',...transforms]);
    const id=rulePorts[i];
    let source=node(id,'channel.'+rule.channel,rule.value);
    for(const k of transforms)if(Object.hasOwn(rule,k))source=node(id+'.'+k,'rule.'+k,rule[k],source,'base');
    sink(source,id);
  });
  return {schema:DOMAIN_SCHEMA,dependencies:dependencies(def,!!cast),nodes,edges};
}

function dependencies(def,hasCast){
  const needs={ucsm:1,sovereignty:1};
  if(hasCast) return {...DOMAIN_HOST};
  for(const {channel} of def.rules){
    const consumer=CHANNELS[channel].consumer.toLowerCase();
    if(['localTime','visibility','targetAcquisition','gravityVector'].includes(channel)) needs.metamorphosis=1;
    if(Object.hasOwn(DOMAIN_HOST,consumer))needs[consumer]=1;
  }
  return needs;
}
function checkHost(required,host){
  for(const [key,version] of Object.entries(required))
    check(host && Object.hasOwn(host,key) && host[key]===version,'Incompatible host dependency '+key,null,'resolve');
}

function evaluate({type,value,id},inputs){
  const spec=DOMAIN_NODES[type];
  if(spec.fields)fields(value,spec.fields,id);
  if(type==='cast'){
    const {definition,hash}=compile(value);
    return {uid:definition.uid,element:definition.element,hash};
  }
  if(type==='ownership'){
    check(Object.keys(value).length>0 && Object.values(value).every(v=>typeof v==='string' &&
      /^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,95}$/.test(v)),'Expected a bounded owner, team or ability ID',id);
  }
  if(type==='geometry')check(value && typeof value==='object' && !Array.isArray(value) &&
    !['yaw',...motion].some(k=>Object.hasOwn(value,k)),'Separate geometry from orientation and motion',id);
  if(type==='orientation'){
    check(Number.isFinite(value) && !Object.hasOwn(inputs.shape,'yaw'),'Invalid or repeated orientation',id);
    return {...inputs.shape,yaw:value};
  }
  if(type==='motion'){
    check(Object.keys(value).length && !motion.some(k=>Object.hasOwn(inputs.shape,k)),'Missing or repeated motion',id);
    return {...inputs.shape,...value};
  }
  if(spec.channel)return {channel:spec.channel,value};
  if(type.startsWith('rule.')){
    const k=type.slice(5);
    check(!Object.hasOwn(inputs.base,k),'Repeated rule assignment '+k,id);
    return {...inputs.base,[k]:value};
  }
  return value;
}

export function compileDomain(input,host=DOMAIN_HOST){
  const g=read(input);
  fields(g,['schema','dependencies','nodes','edges']);
  check(g.schema===DOMAIN_SCHEMA,'Unsupported domain graph schema');
  fields(g.dependencies,Object.keys(DOMAIN_HOST));
  check(Array.isArray(g.nodes) && g.nodes.length<=128 && Array.isArray(g.edges) && g.edges.length<=192,'Domain graph exceeds budget');
  const nodes=new Map(),ports=new Map(),outputs=[];
  for(const n of g.nodes){
    fields(n,['type','id','value']);
    check(typeof n.id==='string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(n.id) && !nodes.has(n.id),'Invalid or duplicate node id',n.id);
    check(typeof n.type==='string' && Object.hasOwn(DOMAIN_NODES,n.type),'Unknown domain node',n.id);
    check(Object.hasOwn(n,'value')===(n.type!=='domain'),'Expected parameters on source and transform nodes only',n.id);
    nodes.set(n.id,n);
    ports.set(n.id,new Map());
    if(n.type==='domain')outputs.push(n.id);
  }
  check(outputs.length===1,'Expected one domain output');
  for(const e of g.edges){
    fields(e,['from','to','out','in']);
    check(nodes.has(e.from) && nodes.has(e.to),'Missing endpoint',e.to);
    const a=DOMAIN_NODES[nodes.get(e.from).type], b=DOMAIN_NODES[nodes.get(e.to).type];
    check(a.output && e.out==='value' && typeof e.in==='string' && Object.hasOwn(b.inputs,e.in) &&
      b.inputs[e.in]===a.output,'Incompatible domain ports',e.to,'type');
    check(!ports.get(e.to).has(e.in),'Duplicate input '+e.in,e.to);
    ports.get(e.to).set(e.in,e.from);
  }
  const sink=outputs[0],memo=new Map(),visiting=new Set();
  function visit(id){
    if(memo.has(id))return memo.get(id);
    check(!visiting.has(id),'Cycle in domain graph',id);
    visiting.add(id);
    const node=nodes.get(id);
    const requiredPorts=id===sink?['identity','boundary',...required,'rule0']:Object.keys(DOMAIN_NODES[node.type].inputs);
    for(const k of requiredPorts)check(ports.get(id).has(k),'Missing connected '+k,id);
    const args=Object.fromEntries([...ports.get(id)].sort(([a],[b])=>compare(a,b)).map(([k,from])=>[k,visit(from)]));
    const result=id===sink?args:evaluate(node,args);
    visiting.delete(id);memo.set(id,result);
    return result;
  }
  const args=visit(sink);
  check(memo.size===nodes.size,'Disconnected domain node');
  const rules=[];
  for(const k of rulePorts)if(Object.hasOwn(args,k)){
    check(k==='rule'+rules.length,'Sparse rule ports',sink);
    try { validateRule(args[k]); }
    catch(e){check(false,e.message,ports.get(sink).get(k),'rule');}
    rules.push(args[k]);
  }
  const definition={...args.identity,...select(args,[...required,...optional,'boundary']),rules};
  try { validateDefinition(definition); }
  catch(e){check(false,e.message,sink,'lower');}
  check(definition.budget>=definition.maintenance,'Insufficient first maintenance payment',ports.get(sink).get('budget'),'budget');
  const binding={...args.ownership};
  if(args.cast){
    check(args.cast.element===definition.element && (!binding.abilityId || binding.abilityId===args.cast.uid),
      'Incompatible source cast',ports.get(sink).get('cast'),'resolve');
    binding.abilityId=args.cast.uid;
  }
  const requires=dependencies(definition,!!args.cast);
  check(canonical(g.dependencies)===canonical(requires),'Missing or unsupported domain dependency',sink,'resolve');
  checkHost(requires,host);
  const {duration,cost,maintenance,budget}=definition;
  const budgets={nodes:nodes.size,edges:g.edges.length,rules:rules.length,creation:cost,
    maximumUpkeep:Math.min(duration*maintenance,budget)};
  const program={compiler:DOMAIN_COMPILER,definition,binding,requires,cast:args.cast??null};
  const hash=fnv1a32(canonical(program,131072));
  const artifact=deepFreeze({...program,budgets,hash});
  compiled.add(artifact);
  return artifact;
}

// The host supplies a previously authorized cast. Bindings only narrow that
// receipt. The engine decides geometry, current tick, expiry and affordability.
export function requestDomain(engine,artifact,request){
  check(compiled.has(artifact),'Expected a locally compiled domain');
  const receipt=read(request);
  fields(receipt,['ownerId','teamId','origin','castId','abilityId','parentId','anchorId','followId']);
  for(const [key,value] of Object.entries(artifact.binding)){
    if(receipt[key]!==value)return {ok:false,reason:'binding:'+key};
  }
  return engine.create(artifact.definition,receipt);
}

export function packDomains(graphs){
  check(Array.isArray(graphs) && graphs.length && graphs.length<=69,'Expected 1–69 domain graphs');
  const domains=read(graphs,MAX_PACKAGE).map(graph=>({graph,artifact:compileDomain(graph)}));
  check(new Set(domains.map(d=>d.artifact.definition.id)).size===domains.length,'Domain namespace collision');
  const body={schema:DOMAIN_PACKAGE,compiler:DOMAIN_COMPILER,domains};
  const id='foundry-domains/'+fnv1a32(canonical(body,MAX_PACKAGE-100));
  return read({...body,id},MAX_PACKAGE);
}

export function unpackDomains(input,host=DOMAIN_HOST){
  const p=read(input,MAX_PACKAGE);
  check(p?.schema===DOMAIN_PACKAGE && Array.isArray(p.domains),'Unsupported domain package');
  const graphs=p.domains.map(d=>d?.graph);
  const verified=packDomains(graphs);
  check(canonical(p,MAX_PACKAGE)===canonical(verified,MAX_PACKAGE),'Domain package integrity mismatch');
  for(const {artifact} of verified.domains)checkHost(artifact.requires,host);
  return graphs;
}
