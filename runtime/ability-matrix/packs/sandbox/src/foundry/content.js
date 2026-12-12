import { ELEMENT_IDS, STATUS_OF } from '../combat/ucsm/ontology.js';
import { SIGNATURE_REACTIONS } from '../catalyst/signatures.js';
import { SIGNATURE_MUTATIONS } from '../metamorphosis/signatures.js';
import { deepFreeze } from '../metamorphosis/schema.js';
import { makeGraph, compile } from './compiler.js';
import { seedFrom, nextRandom, hashOf } from '../metamorphosis/determinism.js';
import { inspectLegacy } from './legacy.js';
import { COLLECTION } from './contentCollection.js';

const shapeFor = {projectile:'sphere', beam:'line', pulse:'cone', field:'disc', tether:'line',
  construct:'ring', summon:'sphere', aura:'ring'};
const styles = ['tactical','systemic','signature'];
function appearance(element, tier) {
  const [color,material,texture] = COLLECTION[element];
  return {color, material, texture, preset:element + (tier === 1 ? '-wake' : '-crest'),
    audio:['strike','chime','rumble'][tier], curve:['linear','ease','pulse'][tier],
    particles:[40,84,148][tier], scale:[1,1.3,1.7][tier], trail:[.75,1.45,1][tier]};
}

function collectionEntry(element, tier) {
  const skill = COLLECTION[element][tier+3];
  const config = {
    uid:'foundry/'+skill.name.toLowerCase().replaceAll(' ','-'),
    element, role:styles[tier], author:'Ability Matrix', shape:shapeFor[skill.delivery],
    interruptible:true, status:skill.healing ? null : STATUS_OF[element],
    ...appearance(element,tier), ...skill, output:true
  };
  if (tier === 1) {
    const mutation = SIGNATURE_MUTATIONS.find(m=>m.element === element && m.kind === 'intrinsic');
    const reaction = SIGNATURE_REACTIONS.find(r=>r.element === element && r.inputs.includes(skill.secondary));
    if (!reaction || !mutation?.deliveries.includes(skill.delivery)) throw Error('Invalid dependencies for '+skill.name);
    config.modifier = mutation.id;
    config.reaction = reaction.id;
    config.description = reaction.name + ' contact. ' + mutation.name + ' eligible on ' + mutation.when.trigger + '.';
  }
  return makeGraph(config);
}

// An isolated collection. Importing this module does not register any ability.
export const BLUEPRINTS = deepFreeze(ELEMENT_IDS.flatMap(e=>styles.map((_,i)=>collectionEntry(e,i))));

// Delivery alternatives and role-specific sequences are intentional. Seed
// choice changes the release, targeting and causal dependencies together.
const recipes = {
  burst: [['projectile','beam'],{activation:'charge',charge:18,damage:1.2,targets:1,repeat:1,recovery:23}],
  sustained: [['tether','beam'],{activation:'channel',repeat:5,interval:13,damage:.21,channelCost:1}],
  denial: [['field','construct'],{radius:4,repeat:5,interval:20,damage:.19,targets:4,falloff:.4,deposit:.35}],
  control: [['pulse','tether'],{repeat:2,interval:28,damage:.16,statusTicks:72,targets:3}],
  mobility: [['projectile','pulse'],{speed:36,acceleration:9,damage:.31,repeat:1,charges:2,recovery:3,mobility:.7}],
  defense: [['aura','construct'],{target:'self',healing:.42,repeat:2,resistance:850,lockOwner:true}],
  healing: [['field','tether'],{target:'ally',healing:.32,repeat:3,targets:2,radius:3}],
  support: [['aura','pulse'],{target:'ally',healing:.18,repeat:4,targets:4,radius:5,deposit:.25}],
  summoning: [['summon','construct'],{children:2,childDelay:15,repeat:3,targets:3,damage:.28}],
  environmental: [['field','pulse'],{deposit:.65,repeat:3,interval:21,damage:.16,radius:4}],
  counterplay: [['beam','projectile'],{statusTicks:60,damage:.34,repeat:1,resistance:800,lockDelivery:true,telegraph:3}],
  cooperative: [['tether','construct'],{target:'ally',healing:.3,targets:3,repeat:2,deposit:.4}]
};
export const ROLES = Object.freeze(Object.keys(recipes));

function seedHash(value) {
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) throw TypeError('Expected text or an integer seed');
  const seed = String(value);
  if (seed.length > 256) throw RangeError('Maximum seed length is 256');
  return seedFrom('foundry@1',seed);
}
function pickFrom(seed) {
  let state = seedHash(seed);
  return choices => {
    let sample;
    [sample,state] = nextRandom(state);
    return choices[Math.floor(sample * choices.length)];
  };
}
function checked(graph) {
  compile(graph);
  return graph;
}
const preferences = ['simple','standard','advanced'];
export function generate({
  seed=1, element, role, delivery, budget=40, complexity='standard', profile='action',
  damage, healing, environment, reaction, mutation, visual={}, source
}={}) {
  const pick = pickFrom(seed);
  const reference = typeof source === 'string' && !source.trim().startsWith('{') ? inspectLegacy(source) : null;
  const original = reference ? {
    element:reference.element, delivery:reference.delivery, range:reference.base.range,
    radius:reference.base.radius, speed:reference.base.speed || undefined
  } : source && compile(source).definition;
  element ??= original?.element ?? pick(ELEMENT_IDS);
  role ??= pick(ROLES);
  if (!ELEMENT_IDS.includes(element) || !ROLES.includes(role)) throw RangeError('Unknown element or role');
  if (!Number.isInteger(budget) || budget<1 || budget>100) throw RangeError('Energy budget must be 1–100');
  const tier = preferences.indexOf(complexity);
  if (tier < 0) throw RangeError('Unknown complexity');
  for (const selection of [mutation,reaction]) {
    if (selection !== undefined && typeof selection !== 'boolean' && !(typeof selection === 'string' && selection.length)) {
      throw TypeError('Expected a dependency ID or boolean');
    }
  }
  const [forms,recipe] = recipes[role];
  delivery ??= original?.delivery ?? pick(forms);
  const config = {
    uid:'foundry/'+element+'-'+role+'-'+seedHash(seed).toString(36),
    name:element+' '+role+' '+seedHash(seed).toString(36), element, role, delivery,
    profile, shape:original?.shape ?? shapeFor[delivery], radius:original?.radius ?? 1.8,
    range:original?.range ?? 15, speed:original?.speed ?? 18, duration:original?.duration ?? 120,
    telegraph:10, cooldown:72, interval:16, energy:Math.min(budget,[12,21,34][tier]),
    interruptible:true, ...appearance(element,tier), ...recipe, output:true
  };
  if (reference) config.sourceUid = reference.uid;
  // Choose a way to engage rather than simply perturbing a damage number.
  if (!recipe.healing) {
    const approach = pick(['precision','pressure','exposure']);
    if (approach === 'precision') Object.assign(config,{target:'nearest',targets:1,accuracy:.95});
    if (approach === 'pressure') Object.assign(config,{delay:8,falloff:.27,targets:Math.max(2,recipe.targets ?? 1)});
    if (approach === 'exposure') Object.assign(config,{telegraph:18,charges:2,selfRisk:.45});
  } else if (role !== 'defense') {
    const cadence = pick(['relay','triage']);
    if (cadence === 'relay') Object.assign(config,{interval:12,childDelay:12,children:1});
    else Object.assign(config,{targets:1,recovery:8,charges:2});
  }
  if (config.channelCost) {
    const drains = Math.ceil(config.duration/config.interval);
    if (budget<=drains) throw RangeError('Insufficient budget for channel upkeep');
    config.energy = Math.min(config.energy,budget-drains);
  }
  config.damage = damage ?? config.damage ?? 0;
  config.healing = healing ?? config.healing ?? 0;
  if (config.healing && config.damage) throw Error('Select one allegiance for generated payloads');
  if (!config.healing && (tier>0 || config.statusTicks)) config.status = STATUS_OF[element];
  if (tier === 2 && !config.healing) {
    if (delivery==='projectile') config.homing = true;
    else if (delivery==='beam') config.piercing = true;
    else if (config.repeat>1) Object.assign(config,{children:1,childDelay:config.interval});
  }
  if (environment !== undefined) config.deposit = environment === true ? .45 : environment === false ? 0 : environment;
  if (reaction ?? (role === 'environmental' || (tier===2 && !config.healing))) {
    const candidates = SIGNATURE_REACTIONS.filter(r=>r.element===element);
    const selected = typeof reaction === 'string' ? candidates.find(r=>r.id===reaction) : pick(candidates);
    if (!selected) throw Error('Reaction not available for '+element);
    config.secondary = selected.inputs.find(e=>e!==element);
    config.reaction = selected.id;
  }
  if (mutation) {
    const candidates = SIGNATURE_MUTATIONS.filter(m=>m.elements.includes(element) && m.deliveries.includes(delivery));
    const selected = typeof mutation === 'string' ? candidates.find(m=>m.id===mutation) : pick(candidates);
    if (!selected) throw Error('No matching modifier for '+element+' '+delivery);
    config.modifier = selected.id;
  }
  for (const [key,value] of Object.entries(visual)) {
    if (!Object.hasOwn(appearance(element,tier),key)) throw Error('Invalid visual key '+key);
    config[key] = value;
  }
  const candidate = makeGraph(config);
  candidate.nodes.find(n=>n.type==='uid').value += '-'+hashOf(config);
  return checked(candidate);
}

// Replacing literals preserves all data connections, branch wiring and node IDs.
// Reject incompatible combinations instead of dropping the creator's constraints.
export function regenerate(graph,{types, ...options}={}) {
  const original = compile(graph).definition;
  const keys = new Set(types);
  if (!keys.size || [...keys].some(key=>!graph.nodes.some(n=>n.type===key))) throw Error('Select existing node types');
  const roles = ROLES.filter(r=>Boolean(recipes[r][1].healing)===Boolean(original.healing));
  const role = pickFrom(options.seed ?? 1)(roles);
  const fresh = compile(generate({element:original.element, role, ...options})).definition;
  const result = structuredClone(graph);
  for (const node of result.nodes) {
    if (!keys.has(node.type)) continue;
    if (node.type === 'fragment') throw Error('Regenerate scalar parameters inside a reusable component');
    node.value = fresh[node.type];
  }
  return checked(result);
}
export function variant(graph,{preserve=['element'],...options}={}) {
  const original = compile(graph).definition;
  const keys = new Set(preserve);
  if ([...keys].some(key=>!graph.nodes.some(n=>n.type===key))) throw Error('Select existing node types');
  const roles = ROLES.filter(r=>Boolean(recipes[r][1].healing)===Boolean(original.healing));
  const role = pickFrom(options.seed ?? 1)(roles);
  const params = {element:original.element,role,...options};
  for (const key of ['element','role','delivery']) {
    if (keys.has(key) && (key!=='role' || ROLES.includes(original.role))) params[key]=original[key];
  }
  const generated = generate(params);
  const fresh = compile(generated).definition;
  const result = structuredClone(graph);
  const index = new Set(result.nodes.map(n=>n.type));
  const ids = new Set(result.nodes.map(n=>n.id));
  const output = result.nodes.find(n=>n.type==='output');
  if (!output) throw Error('Expose the publication node before generating a variant');
  for (const node of result.nodes) {
    if (keys.has(node.type) || node.type==='fragment') continue;
    node.value = fresh[node.type];
  }
  // Preserve explicit execution/data edges. Add missing recipe controls as
  // independent dependencies so a support variant includes its allegiance.
  for (const node of generated.nodes) {
    if (index.has(node.type)) continue;
    let id = node.id;
    while (ids.has(id)) id = 'v-'+id;
    ids.add(id);
    result.nodes.push({...node,id});
    result.edges.push({from:id,out:'next',in:'exec',to:output.id});
  }
  return checked(result);
}
export function compareCandidates(graphs) {
  if (!Array.isArray(graphs) || graphs.length > 16) throw RangeError('Compare up to 16 candidates');
  return graphs.map(graph=>{
    const {definition, balance, hash, warnings} = compile(graph);
    return {uid:definition.uid,hash,balance,warnings};
  });
}

// Named starting points. Conditional releases rely on actual world and
// Catalyst service outcomes. A dry or inhibited cast can therefore miss.
const templates = [
  ['Cinder Intake','fire','projectile',{modifier:'fire/fuel-draft',secondary:'nature',reaction:'catalyst:fire:wick-bridge'}],
  ['Relay Split','storm','beam',{secondary:'tech',reaction:'catalyst:storm:coil-heart',event:'reaction',children:2,childDelay:6}],
  ['High Water','water','field',{threshold:.35,radius:4,repeat:5,interval:22,deposit:.31}],
  ['Service Tower','tech','construct',{children:3,childDelay:19,childLimit:3}],
  ['Measured Current','light','tether',{activation:'channel',channelCost:2,repeat:6,interval:16}],
  ['Null Shelter','void','field',{modifier:'void/entropic-sink',resistance:750,radius:4}],
  ['Triage Floor','holy','field',{target:'ally',damage:0,healing:.24,targets:4,repeat:5,radius:5}],
  ['Cradle Ice','frost','projectile',{modifier:'frost/rime-dendrite',event:'impact',children:1,childDelay:16}],
  ['Weave Primer','arcane','pulse',{modifier:'arcane/spell-weave',secondary:'crystal',reaction:'catalyst:arcane:rune-doubler'}],
  ['Three Movements','sound','pulse',{telegraph:29,activation:'charge',charge:14,event:'impact',children:2,childDelay:22,deposit:.44,recovery:34}]
];
export const PRESETS = deepFreeze(templates.map(([name,element,delivery,options])=>makeGraph({
  uid:'foundry/study-'+name.toLowerCase().replaceAll(' ','-'), name, element, delivery,
  damage:.31, energy:20, cooldown:90, repeat:3, interval:16, duration:120, targets:2,
  range:14, speed:17, shape:shapeFor[delivery], telegraph:12, recovery:15,
  ...appearance(element,1), ...options, output:true
})));
