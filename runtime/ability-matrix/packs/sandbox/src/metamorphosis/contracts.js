/**
 * Versioned, strict contracts for engines outside this repository. Each one
 * is a pure projection: the message is copied and checked, unknown versions
 * and incomplete or ambiguous payloads are refused, and the result is a value
 * the MutationEngine already understands (a world observation, a loadout, a
 * contact, a policy). No external engine is imported or required; none of
 * these integrations has been exercised against the real external engine (see
 * ENGINE-CONTRACTS.md), only against these contract tests.
 */
import { ELEMENT_IDS, FAMILIES, isElement } from './schema.js';
import { DEFAULT_LIMITS } from './lineage.js';
import { MUTATION_GRAPH } from './graph.js';

export const METAMORPHOSIS_CONTRACTS = Object.freeze({
  biome: 'biome-triad/metamorphosis@1',
  character: 'character-forge/metamorphosis@1',
  equipment: 'arsenal-forge/metamorphosis@1',
  collision: 'combat-dynamics/metamorphosis@1',
  encounter: 'aetherion/metamorphosis@1'
});

const unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
const label = v => typeof v === 'string' && v.length > 0 && v.length <= 128;
const point = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const tick = v => Number.isSafeInteger(v) && v >= 0;
const flag = v => typeof v === 'boolean';
const modifierList = v => Array.isArray(v) && v.length <= 12 && v.every(id => typeof id === 'string' && !!MUTATION_GRAPH.lookup(id));
const familyList = v => Array.isArray(v) && v.length <= FAMILIES.length && v.every(f => FAMILIES.includes(f));
const elementList = v => Array.isArray(v) && v.length <= ELEMENT_IDS.length && v.every(isElement);

const FIELDS = {
  biome: { regionId: label, material: label, element: v => v === null || isElement(v), temperature: unit, moisture: unit, conductivity: unit, saturation: unit, contamination: unit, stability: unit, volatility: unit },
  character: { entityId: label, mutationResistance: unit, modifiers: modifierList, immuneElements: elementList },
  equipment: { entityId: label, itemId: label, grantsModifiers: modifierList, resistanceBonus: unit },
  collision: { eventId: label, instanceId: label, otherInstanceId: label, position: point, tick, allowed: flag },
  encounter: { encounterId: label, tick, enabled: flag, allowedFamilies: familyList, maxGeneration: v => Number.isSafeInteger(v) && v >= 0 && v <= DEFAULT_LIMITS.maxDepth }
};

/** Strict projection: exact schema string, every field present and valid, no extra fields. */
export function readMetamorphosisContract(kind, message) {
  if (!Object.hasOwn(METAMORPHOSIS_CONTRACTS, kind)) throw new TypeError('Unknown Metamorphosis contract ' + kind);
  if (message?.schema !== METAMORPHOSIS_CONTRACTS[kind]) throw new TypeError(`Unsupported ${kind} contract version`);
  const fields = FIELDS[kind];
  for (const key of Object.keys(message)) if (key !== 'schema' && !Object.hasOwn(fields, key)) throw new TypeError(`Ambiguous ${kind} field ${key}`);
  const value = { schema: METAMORPHOSIS_CONTRACTS[kind] };
  for (const [key, valid] of Object.entries(fields)) {
    if (!valid(message[key])) throw new TypeError(`Invalid ${kind}.${key}`);
    value[key] = structuredClone(message[key]);
  }
  return Object.freeze(value);
}

/** Biome Triad → a world observation in the shape the engine's world port returns. */
export function biomeObservation(message) {
  const m = readMetamorphosisContract('biome', message);
  return { schema: m.schema, regionId: m.regionId, material: m.material, element: m.element,
    parameters: { temperature: m.temperature, moisture: m.moisture, conductivity: m.conductivity, saturation: m.saturation,
      contamination: m.contamination, stability: m.stability, volatility: m.volatility } };
}

/** Character Forge + Arsenal Forge → the loadout and resistance a caster brings. Equipment adds, never removes. */
export function casterProfile(characterMessage, equipmentMessages = []) {
  const c = readMetamorphosisContract('character', characterMessage);
  const items = equipmentMessages.map(m => readMetamorphosisContract('equipment', m));
  for (const it of items) if (it.entityId !== c.entityId) throw new TypeError(`equipment ${it.itemId} belongs to ${it.entityId}`);
  const modifiers = [...new Set([...c.modifiers, ...items.flatMap(i => i.grantsModifiers)])].sort();
  const resistance = Math.min(1, c.mutationResistance + items.reduce((a, i) => a + i.resistanceBonus, 0));
  return { entityId: c.entityId, modifiers, mutationResistance: resistance, immuneElements: [...c.immuneElements].sort() };
}

/** Apply a caster profile to an engine: arms the loadout; resistance applies to the caster's new instances. */
export function applyCasterProfile(engine, profile) {
  engine.arm(profile.entityId, profile.modifiers);
  (engine.casterResistance ??= new Map()).set(profile.entityId, Math.round(profile.mutationResistance * 1000));
  return engine.loadouts.get(profile.entityId);
}

/** Combat Dynamics → an authoritative external contact between two live instances (or a refusal). */
export function collisionContact(engine, message) {
  const m = readMetamorphosisContract('collision', message);
  const a = engine.instances.get(m.instanceId);
  const b = engine.instances.get(m.otherInstanceId);
  if (!m.allowed) return { accepted: false, reason: 'refused by Combat Dynamics' };
  if (!a || !b || a.state === 'terminated' || b.state === 'terminated') return { accepted: false, reason: 'unknown or ended instance' };
  return { accepted: true, eventId: m.eventId, a: a.id, b: b.id, relation: a.control.teamId === b.control.teamId ? 'ally' : 'enemy', position: m.position, tick: m.tick };
}

/** Aetherion → an encounter mutation policy (a narrower graph and generation limit; never wider). */
export function encounterPolicy(message, graph = MUTATION_GRAPH) {
  const m = readMetamorphosisContract('encounter', message);
  const allowed = new Set(m.allowedFamilies);
  return {
    encounterId: m.encounterId, enabled: m.enabled,
    modifiers: graph.definitions.filter(d => allowed.has(d.family)).map(d => d.id),
    limits: { maxDepth: Math.min(DEFAULT_LIMITS.maxDepth, m.maxGeneration) }
  };
}
