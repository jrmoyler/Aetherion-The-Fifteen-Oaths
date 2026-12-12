/**
 * Declarative activation conditions. Pure: (definition.when, instance, context) → refusal | null.
 *
 * context = {
 *   tick, trigger,
 *   world:    { material, element, parameters: { temperature, moisture, conductivity, saturation, contamination, stability, volatility } } | null,
 *   reaction: { reactionId, family, element, products: [element], causalDepth } | null,
 *   other:    instance | null, relation: 'ally' | 'enemy' | null,
 *   impact:   { targetId, kind: 'target' | 'range-end' } | null,
 *   combat:   { type, tags } | null
 * }
 */
import { REFUSALS, TRIGGERS, expect, expectOneOf, expectNumber, expectElement, DELIVERIES, PHASES } from './schema.js';
import { dominantElement } from './instance.js';

const WORLD_PARAMETERS = ['temperature', 'moisture', 'conductivity', 'saturation', 'contamination', 'stability', 'volatility'];

function range(value, spec) {
  if (spec.min !== undefined && !(value >= spec.min)) return false;
  if (spec.max !== undefined && !(value <= spec.max)) return false;
  return true;
}

export function validateWhen(when, path) {
  expect(when && typeof when === 'object', path, 'expected a condition object');
  expectOneOf(when.trigger, TRIGGERS, `${path}.trigger`);
  for (const [k, spec] of Object.entries(when.world ?? {})) {
    expectOneOf(k, WORLD_PARAMETERS, `${path}.world`);
    if (spec.min !== undefined) expectNumber(spec.min, `${path}.world.${k}.min`, { min: 0, max: 1 });
    if (spec.max !== undefined) expectNumber(spec.max, `${path}.world.${k}.max`, { min: 0, max: 1 });
  }
  for (const e of when.cellElement ?? []) expectElement(e, `${path}.cellElement`);
  for (const e of when.reaction?.element ?? []) expectElement(e, `${path}.reaction.element`);
  for (const e of when.reaction?.product ?? []) expectElement(e, `${path}.reaction.product`);
  for (const e of when.other?.elements ?? []) expectElement(e, `${path}.other.elements`);
  for (const d of when.other?.deliveries ?? []) expectOneOf(d, DELIVERIES, `${path}.other.deliveries`);
  if (when.other?.allegiance) expectOneOf(when.other.allegiance, ['ally', 'enemy', 'any'], `${path}.other.allegiance`);
  for (const d of when.self?.deliveries ?? []) expectOneOf(d, DELIVERIES, `${path}.self.deliveries`);
  for (const p of when.self?.phases ?? []) expectOneOf(p, PHASES, `${path}.self.phases`);
  if (when.chance !== undefined) expectNumber(when.chance, `${path}.chance`, { min: 0, max: 1 });
  if (when.impact) expectOneOf(when.impact, ['target', 'range-end', 'any'], `${path}.impact`);
  if (['contact'].includes(when.trigger)) expect(when.other, path, 'a contact trigger must describe the other ability');
}

/** Static check against the instance only (used by the compatibility matrix as well). */
export function selfRefusal(when, instance) {
  const s = when.self;
  if (!s) return null;
  const p = instance.phenotype;
  if (s.deliveries && !s.deliveries.includes(p.delivery)) return REFUSALS.CONDITION;
  if (s.phases && !s.phases.includes(instance.control.phase)) return REFUSALS.CONDITION;
  if (s.minAge !== undefined && p.temporal.ageTicks < s.minAge) return REFUSALS.CONDITION;
  if (s.minEnergy !== undefined && p.energetic.energy < s.minEnergy) return REFUSALS.RESOURCES;
  if (s.minTravel !== undefined && instance.travelled < s.minTravel) return REFUSALS.CONDITION;
  if (s.minSpeed !== undefined && p.kinetic.speed < s.minSpeed) return REFUSALS.CONDITION;
  if (s.maxGeneration !== undefined && (instance.lineage?.generation ?? 0) > s.maxGeneration) return REFUSALS.MAX_DEPTH;
  if (s.minAbsorbed !== undefined && p.energetic.absorbed < s.minAbsorbed) return REFUSALS.CONDITION;
  if (s.minDamageDealt !== undefined && instance.accounting.damageDealt < s.minDamageDealt) return REFUSALS.CONDITION;
  if (s.dominant && !s.dominant.includes(dominantElement(p.elemental.composition))) return REFUSALS.ELEMENT_MISMATCH;
  return null;
}

export function conditionRefusal(when, instance, ctx, other = ctx.other) {
  if (when.trigger !== ctx.trigger) return REFUSALS.CONDITION;
  const own = selfRefusal(when, instance);
  if (own) return own;
  if (when.world || when.material || when.cellElement) {
    const w = ctx.world;
    if (!w) return REFUSALS.CONDITION;
    for (const [k, spec] of Object.entries(when.world ?? {})) if (!range(w.parameters[k] ?? 0, spec)) return REFUSALS.CONDITION;
    if (when.material && !when.material.includes(w.material)) return REFUSALS.CONDITION;
    if (when.cellElement && !when.cellElement.includes(w.element)) return REFUSALS.CONDITION;
  }
  if (when.reaction) {
    const r = ctx.reaction;
    if (!r) return REFUSALS.CONDITION;
    if (when.reaction.family && !when.reaction.family.includes(r.family)) return REFUSALS.CONDITION;
    if (when.reaction.element && !when.reaction.element.includes(r.element)) return REFUSALS.CONDITION;
    if (when.reaction.product && !r.products.some(p => when.reaction.product.includes(p))) return REFUSALS.CONDITION;
    if (when.reaction.reactionId && !when.reaction.reactionId.includes(r.reactionId)) return REFUSALS.CONDITION;
  }
  if (when.other) {
    const o = other;
    if (!o) return REFUSALS.CONDITION;
    const want = when.other.allegiance ?? 'any';
    if (want !== 'any' && ctx.relation !== want) return REFUSALS.ALLEGIANCE;
    if (when.other.elements && !when.other.elements.includes(dominantElement(o.phenotype.elemental.composition))) return REFUSALS.ELEMENT_MISMATCH;
    if (when.other.deliveries && !when.other.deliveries.includes(o.phenotype.delivery)) return REFUSALS.CONDITION;
    if (when.other.minEnergy !== undefined && o.phenotype.energetic.energy < when.other.minEnergy) return REFUSALS.CONDITION;
  }
  if (when.impact && when.impact !== 'any' && ctx.impact?.kind !== when.impact) return REFUSALS.CONDITION;
  if (when.combat && !(ctx.combat && when.combat.includes(ctx.combat.type))) return REFUSALS.CONDITION;
  return null;
}
