// Host engines own these values. Wire DTOs are copied and checked before use.
import { isElement } from '../combat/ucsm/ontology.js';
import { WORLD_STATE_SCHEMA } from '../world/genesis/SpatialStateGrid.js';

export const CONTRACTS = Object.freeze({
  biome: 'biome-triad/catalyst@1',
  character: 'character-forge/catalyst@1',
  equipment: 'arsenal-forge/catalyst@1',
  collision: 'combat-dynamics/catalyst@1',
  encounter: 'aetherion/catalyst@1'
});

const unit = value => Number.isFinite(value) && value >= 0 && value <= 1;
const label = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
const point = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const flag = value => typeof value === 'boolean';
const fields = {
  biome: { terrainMaterial:label, moisture:unit, conductivity:unit, precipitation:unit, traction:Number.isFinite },
  character: { entityId:label, anatomy:label, alive:flag, exposure:unit, resistance:unit, invulnerable:flag, absorption:unit },
  equipment: { entityId:label, material:label, coating:isElement, exposure:unit, resonance:unit },
  collision: { eventId:label, ownerId:label, castId:label, targetId:label, position:point, tick:x=>Number.isSafeInteger(x)&&x>=0, allowed:flag },
  encounter: { encounterId:label, regionId:label, tick:x=>Number.isSafeInteger(x)&&x>=0, productId:label, active:flag }
};

/** Strict projection rejects unknown versions, incomplete and ambiguous payloads. */
export function readContract(kind, message) {
  if (!Object.hasOwn(CONTRACTS,kind) || message?.schema !== CONTRACTS[kind]) throw new TypeError('Unsupported Catalyst contract');
  const value = { schema: CONTRACTS[kind] };
  for (const [key, valid] of Object.entries(fields[kind])) {
    if (!valid(message[key])) throw new TypeError('Invalid ' + kind + '.' + key);
    value[key] = Array.isArray(message[key]) ? [...message[key]] : message[key];
  }
  return value;
}

const bound = value => Math.min(1, Math.max(0, value));
export function sampleWorld(engine, x, z) {
  const cell = engine.sample(x,z);
  return {
    schema: WORLD_STATE_SCHEMA, regionId:cell.id, material:cell.material, element:cell.dominantElement,
    parameters:{
      temperature:bound((cell.temperature+120)/1320), moisture:cell.moisture,
      conductivity:cell.conductivity, saturation:cell.saturation, contamination:cell.contamination,
      stability:cell.integrity, volatility:cell.flammability
    },
    surface:readContract('biome', {schema:CONTRACTS.biome, terrainMaterial:cell.material,
      moisture:cell.moisture, conductivity:cell.conductivity, precipitation:engine.grid.weather.precipitation, traction:engine.tractionAt(x,z)})
  };
}

/** Applies only the element/body in this versioned Character Forge observation. */
export function applyCharacterObservation(manager, element, message) {
  const state = readContract('character',message);
  if (!isElement(element)) throw new TypeError('Unknown element');
  const body = manager.entities.get(state.entityId);
  if (!body) return false;
  body.resistances[element] = state.resistance;
  (body.absorption ??= {})[element] = state.absorption;
  body.invulnerable = state.invulnerable;
  manager.setAlive(body.id,state.alive);
  return true;
}

/** An equipment coating is an input on contact, never an independently simulated weapon. */
export function equipmentInputs(message, incoming) {
  const gear = readContract('equipment',message);
  if (!isElement(incoming)) throw new TypeError('Unknown incoming element');
  return {targetId:gear.entityId, elements:[{element:gear.coating,intensity:gear.exposure},incoming],
    context:{targetKind:'equipment',parameters:{resonance:gear.resonance,concentration:gear.exposure},material:gear.material}};
}

export function collisionInput(message, elements) {
  const hit = readContract('collision',message);
  if (!hit.allowed) return null;
  if (!Array.isArray(elements) || !elements.length || !elements.every(isElement)) throw new TypeError('Invalid collision elements');
  return {eventId:hit.eventId,sourceId:hit.ownerId,castId:hit.castId,targetId:hit.targetId,
    position:hit.position,elements:[...elements],context:{targetKind:'projectile'},scope:'direct-impact'};
}

export function encounterProduct(encounterId, record, productId, active=true) {
  return readContract('encounter',{schema:CONTRACTS.encounter,encounterId,regionId:record.regionId,
    tick:record.tick,productId,active});
}
