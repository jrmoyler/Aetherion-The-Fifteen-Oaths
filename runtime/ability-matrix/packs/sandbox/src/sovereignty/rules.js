import { deepFreeze, ELEMENT_IDS } from '../metamorphosis/schema.js';
import { compare } from '../metamorphosis/determinism.js';
import { validateBoundary } from './spatial.js';

export const FAMILIES = Object.freeze([
  'elemental', 'gravitational', 'kinetic', 'temporal', 'suppression', 'amplification',
  'sanctuary', 'entropy', 'resonance', 'refraction', 'environmental', 'mutation',
  'reaction', 'spatial-fold', 'sovereign'
]);
export const CONFLICTS = Object.freeze([
  'coexist', 'reinforce', 'contest', 'suppress', 'displace', 'fragment', 'fuse',
  'collapse', 'neutralize', 'reject'
]);
export const TARGETS = Object.freeze(['all','owner','ally','enemy','other']);
const overrides = ['priority', 'exclusive', 'cancel'];
const scalar = ['minimum', 'maximum', 'weighted', ...overrides];
function channel(consumer, min, max, policy = 'multiply', neutral = 1, unit = 'ratio') {
  const type = Array.isArray(neutral) ? 'vector3' : typeof neutral;
  const policies = type === 'boolean' ? overrides : type === 'vector3' ? ['add','weighted', ...overrides]
    : [...new Set([policy, neutral === 1 ? 'multiply' : 'add', ...scalar])];
  return {
    consumer, min, max, policy, policies, neutral, type, unit, targets: TARGETS,
    cost: 'domain upkeep per active tick', termination: 'exit or deactivation',
    counterplay: 'exit, contest or suppress source'
  };
}
const gate = (consumer, neutral) => channel(consumer, false, true, 'priority', neutral, 'predicate');
const specs = {
  elementalAmplification: channel('UCSM', 1, 2),
  elementalSuppression: channel('UCSM', .25, 1, 'minimum'),
  elementalResistance: channel('UCSM', .25, 1),
  elementalExposure: channel('UCSM', 1, 1.8),
  movementSpeed: channel('movement', .35, 1.7),
  acceleration: channel('movement', .3, 1.8),
  gravityVector: channel('movement', -12, 12, 'add', [0,0,0], 'm/s² offset'),
  projectileVelocity: channel('Metamorphosis', .4, 1.8),
  projectileSteering: channel('Metamorphosis', -3, 3, 'add', 0, 'rad/s'),
  targetAcquisition: channel('targeting', .45, 1.5),
  visibility: channel('targeting', .4, 1.5),
  resourceRegeneration: channel('UCSM', .3, 1.6),
  resourceConsumption: channel('UCSM', .6, 1.8),
  healingEligibility: gate('UCSM', true),
  damageMitigation: channel('UCSM', 0, .75, 'add', 0, 'fraction'),
  statusDuration: channel('UCSM', .5, 1.5),
  abilityEligibility: gate('UCSM', true),
  reactionThreshold: channel('Catalyst', .5, 2),
  reactionInhibition: gate('Catalyst', false),
  mutationEligibility: gate('Metamorphosis', true),
  mutationStability: channel('Metamorphosis', .5, 1.5),
  environmentalDeposition: channel('Genesis', 0, 1, 'add', 0, 'strength'),
  spatialTraversal: gate('traversal', false),
  localTime: channel('local progression', .5, 1.5, 'weighted')
};
export const CHANNELS = deepFreeze(Object.fromEntries(Object.entries(specs).map(([key, spec]) =>
  [key, { ...spec, channel:key, id:'spatial/v1/' + key }])));

const inRange = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const integer = (n, min, max) => Number.isInteger(n) && inRange(n, min, max);
const boundedText = (s, max) => typeof s === 'string' && s.length <= max && s.trim().length > 0;
function check(ok, field) {
  if (!ok) throw new TypeError('invalid domain ' + field);
}
function record(obj, allowed) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype, 'record');
  for (const k of Reflect.ownKeys(obj)) {
    const d = Object.getOwnPropertyDescriptor(obj,k);
    check(allowed.includes(k) && d.enumerable && 'value' in d, 'field ' + String(k));
  }
}
export function validateRule(rule) {
  record(rule, ['channel','value','target','policy','priority','weight','element']);
  check(typeof rule.channel === 'string' && Object.hasOwn(CHANNELS, rule.channel), 'channel');
  const { type, policies, min, max } = CHANNELS[rule.channel], value = rule.value;
  check(type === 'boolean' ? typeof value === 'boolean' : type === 'vector3' ?
    Array.isArray(value) && value.length === 3 && Array.from(value).every(v => inRange(v,min,max))
    : inRange(value,min,max), rule.channel + ' value');
  check(TARGETS.includes(rule.target), 'target');
  if ('policy' in rule) check(policies.includes(rule.policy), 'policy');
  if ('element' in rule) check(ELEMENT_IDS.includes(rule.element), 'element filter');
  if ('priority' in rule) check(integer(rule.priority,0,100), 'rule priority');
  if ('weight' in rule) check(inRange(rule.weight,.01,10) &&
    (rule.policy ?? CHANNELS[rule.channel].policy) === 'weighted', 'weight');
  return rule;
}

export function validateDefinition(def) {
  record(def, ['id','name','element','family','boundary','rules','priority','intensity','cost',
    'maintenance','budget','duration','formation','integrity','conflict','contestable','anchor',
    'presentation','counterplay']);
  check(typeof def.id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$/.test(def.id), 'id');
  check(boundedText(def.name,96), 'name');
  check(ELEMENT_IDS.includes(def.element), 'element');
  check(FAMILIES.includes(def.family), 'family');
  check(CONFLICTS.includes(def.conflict), 'conflict');
  validateBoundary(def.boundary);
  for (const [key,min,max] of [
    ['priority',0,100], ['cost',0,10000], ['maintenance',0,1000], ['budget',0,1e6],
    ['duration',1,3600], ['formation',0,300], ['integrity',1,10000]
  ]) check(integer(def[key],min,max), key);
  check(inRange(def.intensity,0,2), 'intensity');
  for (const key of ['contestable','anchor']) if (key in def) check(typeof def[key] === 'boolean', key);
  for (const key of ['presentation','counterplay']) if (key in def) check(boundedText(def[key],256), key);
  check(Array.isArray(def.rules) && integer(def.rules.length,1,12), 'rule count');
  const keys = new Set();
  for (const rule of def.rules) {
    validateRule(rule);
    const key = [rule.channel,rule.target,rule.element].join('/');
    check(!keys.has(key), 'duplicate rule ' + key);
    keys.add(key);
  }
  return def;
}

function eligible(rule, instance, subject) {
  if (rule.element && rule.element !== subject.element) return false;
  const own = instance.ownerId != null && instance.ownerId === subject.id;
  const ally = own || (instance.teamId != null && instance.teamId === subject.teamId);
  switch (rule.target) {
    case 'owner': return own;
    case 'ally': return ally;
    case 'other': return subject.id != null && !own;
    case 'enemy': return !ally && instance.teamId != null && subject.teamId != null;
    case 'all': return true;
    default: return false;
  }
}
const clamp = (x, spec) => Math.min(spec.max,Math.max(spec.min,x));
function aggregate(entries, spec, policy, index) {
  const read = x => index == null ? x : x[index];
  const first = read(entries[0].value);
  switch (policy) {
    case 'exclusive':
    case 'priority': return first;
    case 'add': return clamp(entries.reduce((v,e) => v + read(e.value),0), spec);
    case 'multiply': return clamp(entries.reduce((v,e) => v * read(e.value),1), spec);
    case 'minimum': return Math.min(...entries.map(e=>read(e.value)));
    case 'maximum': return Math.max(...entries.map(e=>read(e.value)));
    case 'weighted': return clamp(entries.reduce((v,e)=>v+read(e.value)*e.weight,0) /
      entries.reduce((v,e)=>v+e.weight,0),spec);
    default: throw new TypeError('unsupported spatial operation');
  }
}
const compareRows = (a,b) => b.priority - a.priority || compare(a.ruleId,b.ruleId) || compare(a.domainId,b.domainId);
// A reinforcement requires two separate friendly sources on the same side of neutral.
// A single boost per channel avoids escalating a stack by its pair count.
function reinforce(rows, spec, aggregateValue) {
  if (spec.type !== 'number' || rows.length < 2 || !rows.some(r=>r.conflict==='reinforce'))
    return aggregateValue;
  const side = Math.sign(aggregateValue-spec.neutral);
  if (!side) return aggregateValue;
  const teams = new Map();
  for (const row of rows) {
    if (row.teamId == null || Math.sign(row.value-spec.neutral) !== side) continue;
    const group = teams.get(row.teamId) ?? { sources:new Set(), enabled:false };
    group.sources.add(row.domainId);
    group.enabled ||= row.conflict === 'reinforce';
    teams.set(row.teamId,group);
  }
  const supports = row => {
    const g = teams.get(row.teamId);
    return g?.enabled && g.sources.size>1 && Math.sign(row.value-spec.neutral) === side;
  };
  if (!rows.some(supports)) return aggregateValue;
  for (const row of rows) if (supports(row)) row.reinforced=true;
  return clamp(spec.neutral+(aggregateValue-spec.neutral)*1.1,spec);
}

const opposed = (a,b) => a.teamId != null && b.teamId != null && a.teamId !== b.teamId;

/** Resolve only the already sampled membership set. Never retain a reference to an actor. */
export function resolveRules(instances, subject = {}) {
  const values = {}, active = [], suppressed = [], groups = new Map();
  for (const instance of instances) {
    const def = instance.definition;
    if (!['ACTIVE','CONTESTED','UNSTABLE','SUPPRESSED'].includes(instance.state)) continue;
    for (const rule of def.rules) {
      if (!eligible(rule, instance, subject)) continue;
      const {channel, target} = rule;
      const spec = CHANNELS[channel];
      const scale = (n, base) => clamp(base + (n-base)*def.intensity,spec);
      const value = spec.type === 'boolean' ? rule.value : spec.type === 'vector3'
        ? rule.value.map(n=>scale(n,0)) : scale(rule.value,spec.neutral);
      const row = {
        domainId: instance.id, ruleId: [def.id,channel,target,rule.element ?? '*'].join('/'),
        teamId: instance.teamId ?? null, ownerId: instance.ownerId ?? null,
        priority: rule.priority ?? def.priority, policy: rule.policy ?? spec.policy,
        conflict: def.conflict, weight: rule.weight ?? 1, channel, value, target
      };
      if (instance.state === 'SUPPRESSED' || def.intensity === 0) {
        suppressed.push({...row,reason:'inactive'});
        continue;
      }
      if (!groups.has(channel)) groups.set(channel,[]);
      groups.get(channel).push(row);
    }
  }
  for (const channel of [...groups.keys()].sort()) {
    const rows = groups.get(channel).sort(compareRows);
    const spec = CHANNELS[channel], winner = rows[0];
    const rivals = rows.filter(row => opposed(winner,row));
    const cancel = winner.policy === 'cancel' || rivals.some(row =>
      winner.conflict === 'neutralize' || row.conflict === 'neutralize');
    const contest = spec.type !== 'boolean' && !overrides.includes(winner.policy) &&
      rivals.some(row => row.priority === winner.priority &&
        (winner.conflict === 'contest' || row.conflict === 'contest'));
    const policy = contest ? 'weighted' : winner.policy;
    const retained = [];
    for (const row of rows) {
      let reason;
      if (cancel) reason = 'neutralized';
      else if (winner !== row) {
        if (overrides.includes(policy)) reason = policy;
        else if (opposed(winner,row) && winner.conflict === 'suppress') reason = 'suppression';
        else if (row.policy !== winner.policy) reason = 'incompatible-policy';
      }
      if (reason) suppressed.push({...row,reason});
      else retained.push({...row, effectivePolicy:policy, contested:contest});
    }
    if (!retained.length) continue;
    active.push(...retained);
    values[channel] = spec.type === 'vector3'
      ? spec.neutral.map((_,i)=>aggregate(retained,spec,policy,i))
      : reinforce(retained,spec,aggregate(retained,spec,policy));
  }
  return deepFreeze({values,active,suppressed:suppressed.sort(compareRows)});
}
