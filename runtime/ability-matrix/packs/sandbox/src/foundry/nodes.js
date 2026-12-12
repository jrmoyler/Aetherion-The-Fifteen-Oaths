// A node specializes one typed parameter. Operators are reduced before the
// immutable genome is constructed. Policy nodes never modify simulation state.
import { ELEMENT_IDS, STATUS_OF } from '../combat/ucsm/ontology.js';
import { SIGNATURE_MUTATIONS } from '../metamorphosis/signatures.js';
import { SIGNATURE_REACTIONS } from '../catalyst/signatures.js';
import { DELIVERIES, deepFreeze } from '../metamorphosis/schema.js';

const number = (value, min, max, unit, integer = false) => ({ default:value,min,max,unit,integer });
const ticks = (value,max,min=0) => number(value,min,max,'ticks',true);
const fraction = (value=0) => number(value,0,1,'fraction');
const count = (value,max,min=0) => number(value,min,max,'count',true);
const choice = (value,...options) => ({default:value,options});
const element = choice(null,null,...ELEMENT_IDS);
const meters = (value,min,max) => number(value,min,max,'m');
const amount = () => number(0,0,3,'UCSM');
const families = {
  Identity: {uid:'foundry/new',name:'Untitled',author:'Local',description:'',version:count(1,65535,1),role:'custom',license:'All rights reserved'},
  Elements: {element:choice('fire',...ELEMENT_IDS),secondary:element,requireAffinity:element,materialAffinity:element,infusion:fraction()},
  Activation: {activation:choice('instant','instant','charge','channel','held','event'),charge:ticks(0,90),haste:fraction(),startup:ticks(0,90),telegraph:ticks(0,90),recovery:ticks(0,90)},
  Resources: {discount:fraction(),reserve:count(0,99),energy:count(10,100,1),stamina:count(0,100),charges:count(1,4,1),channelCost:count(0,10),cooldown:ticks(60,900,1)},
  Targeting: {target:choice('enemy','self','ally','enemy','point','nearest'),targets:count(1,8,1),range:meters(12,1,40)},
  Delivery: {delivery:choice('projectile',...DELIVERIES),travelTicks:ticks(0,180),reachBonus:meters(0,0,10)},
  Geometry: {shape:choice('sphere','sphere','ring','cone','line','disc'),radius:meters(1,.1,10),diameter:meters(0,0,20),coverage:number(0,0,314,'m²')},
  Motion: {speed:number(16,1,60,'m/s'),homing:false,velocityGain:number(1,.1,3,"ratio"),brakeTicks:ticks(0,90),acceleration:number(0,-10,10,'m/s²'),orbit:number(0,0,5,'rad/s')},
  Collision: {piercing:false,falloff:fraction(),accuracy:fraction(1)},
  Damage: {damage:amount(),amplification:number(1,.1,3,'ratio'),burstLimit:number(32,.1,32,'UCSM'),selfRisk:fraction()},
  Support: {healing:amount(),lifeshare:fraction(),healLimit:number(32,.1,32,'UCSM')},
  Status: {status:choice(null,null,...new Set(Object.values(STATUS_OF))),statusTicks:ticks(30,180,1),statusDecay:fraction(),statusIntensity:number(1,.1,1,'fraction')},
  Environment: {deposit:fraction(),requireElement:element,minMoisture:fraction(),threshold:fraction()},
  Reaction: {reaction:choice(null,null,...SIGNATURE_REACTIONS.map(r=>r.id)),inhibitor:element,requireProduct:choice(null,null,...new Set(SIGNATURE_REACTIONS.map(r=>r.product).filter(Boolean)))},
  Mutation: {modifier:choice(null,null,...SIGNATURE_MUTATIONS.map(m=>m.id)),resistance:count(250,1000),lockEffect:false,lockTime:false,lockElements:false,lockEnergy:false,lockSpace:false,lockVisuals:false,lockMotion:false,lockDelivery:false,lockOwner:false,lockTarget:false},
  Conditions: {
    predicate:choice('always','always','hits','mutations','reactions','energy','saturation','moisture','elapsed'),
    comparison:choice('gte','gte','lt','eq'),thresholdValue:number(0,0,900,'scalar'),
    maxSustain:number(960,0,960,"UCSM/s"),maxControl:ticks(1440,1440),maxEnergy:count(100,100,1),minTelegraph:ticks(0,90),maxCoverage:number(315,0,315,'m²'),maxRange:meters(40,1,40)},
  Timing: {delay:ticks(0,90),duration:ticks(60,360,1),interval:ticks(15,180,1),frequency:number(0,0,30,'Hz'),afterglow:ticks(0,90)},
  Control: {otherwise:choice('stop','stop','residue'),event:choice('release','release','impact','reaction','mutation'),repeat:count(1,8,1),sequenceEnd:ticks(0,360),budget:number(32,.1,32,'UCSM')},
  Manifestation: {children:count(0,4),childDelay:ticks(1,90,1),childLimit:count(4,4)},
  Counterplay: {interruptible:true,reliability:fraction(1),mobility:fraction(),counterWindow:ticks(0,90),riskFloor:fraction()},
  Presentation: {preset:choice('fire-crest',...ELEMENT_IDS.flatMap(e=>[e+'-crest',e+'-wake'])),color:'#d4a843',particles:count(64,256),scale:number(1,.25,3,'ratio'),
    glow:number(1,0,2,'ratio'),trail:number(1,0,2,'ratio'),curve:choice('ease','ease','pulse','linear'),audio:choice('chime','chime','rumble','strike','silent'),
    texture:choice('veins','veins','facets','bands'),material:choice('glass','glass','ember','metal')},
  Performance: {quality:choice('high','high','low'),particleLimit:count(256,256),eventLimit:count(96,96,1),operationLimit:count(512,512,1),lifetimeLimit:ticks(360,360,1)},
  Publication: {output:true,profile:choice('action','action','tactical','arena','survival','boss','cooperative'),engine:choice('aetherion','aetherion','biome','character','arsenal','combat','soloforge'),sourceUid:'',revisionNote:''}
};
const help = {
  materialAffinity:"Required equipment element for Arsenal Forge.",infusion:"Convert a fraction of damage into an environmental deposit.",haste:"Reduce cooldown by this fraction.",startup:"Extend the base telegraph by this many ticks.",discount:"Reduce initial energy by this fraction.",reserve:"Require this much energy remaining after activation.",velocityGain:"Multiply launch speed.",brakeTicks:"Decelerate to rest in this many ticks.",statusDecay:"Reduce status duration proportionally.",maxControl:"Limit repeated status uptime per target.",maxSustain:"Limit damage per second during the active window.",
  requireAffinity:'Require this elemental affinity in the Character Forge export.',
  accuracy:'Estimated hit probability for balance analysis.', reliability:'Estimated fraction of successful releases.',
  mobility:'Estimated movement advantage during casting.',lifeshare:'Convert a fraction of base damage into equal healing.',
  diameter:'Set footprint width in place of radius.',coverage:'Derive radius from circular area.',
  reachBonus:'Extend base range before travel calculation.',travelTicks:'Derive launch speed from final range and flight time.',
  amplification:'Multiply damage before redistribution.',frequency:'Derive repeat interval rounded to the nearest tick.',
  sequenceEnd:'Distribute repeated hits through this tick.',afterglow:'Extend lifetime in ticks.',
  inhibitor:'Reject a selected reaction that accepts this element as an input.',
  requireProduct:'Require a specific product from the selected reaction.',
  output:'A single enabled sink is required.',sourceUid:'Optional shipped castable provenance.',
  lockOwner:'Lock the control channel against runtime ownership mutations.',
  predicate:'Sample on the selected trigger before scheduling children.',comparison:'Compare the observed value to the branch threshold.',
  thresholdValue:'Right operand in the selected metric units.',otherwise:'On a failed branch, stop or deposit residue in place of spawning children.',
  threshold:'Minimum environmental saturation.',budget:'Combined damage and healing across targets and hits.',
  selfRisk:'Caster exposure.',counterWindow:'Required preparation plus recovery ticks.'
};
export const NODES = deepFreeze(Object.fromEntries(Object.entries(families).flatMap(([family, entries]) =>
  Object.entries(entries).map(([type, raw])=>{
    const spec = typeof raw === 'object' ? raw : {default:raw};
    const label = type.replace(/[A-Z]/g,c=>' '+c.toLowerCase()).replace(/^./,c=>c.toUpperCase());
    const unit = spec.unit ?? (spec.options ? (spec.options.includes('fire')?'element':type) : typeof raw==='boolean'?'boolean':type);
    return [type,{family,label,...spec,unit,description:help[type] ?? (label+' · '+family+' ('+unit+')'),
      inputs:{exec:'execution',value:unit},outputs:{next:'execution',value:unit}}];
  }))));
export const DEFAULTS = deepFreeze(Object.fromEntries(Object.entries(NODES).map(([key,s])=>[key,s.default])));
