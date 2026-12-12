/**
 * Ability Framework — Fusion Engine.
 *
 * Two AbilityDefs fuse into one validated AbilityDef when their elements
 * react (UCSM `resolvePair` tiers 1–2: AUTHORED or RULE). Same-element and
 * unrelated pairs (tier 3, GENERIC) fuse only on request (`allowGeneric`) as
 * an amplified stack; INCOMPATIBLE pairs (tier 4) never fuse.
 *
 * Everything here is pure and deterministic: fuse(a, b) and fuse(b, a)
 * return the same def (parents are put in a canonical order first), and no
 * randomness is used. Plain data, runs in node. Does not depend on the
 * compiler — results are checked with schema.validateDef.
 *
 * Reference: docs/framework/fusion-and-composition.md
 */
import {
  normalizeDef, validateDef, stableStringify, CASTER_KINDS
} from './schema.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';
import { ELEMENT_LABEL } from '../combat/ucsm/ontology.js';

/**
 * Explicit precedence tables. For each field, the value appearing EARLIER in
 * the list wins when the two parents disagree. Every enum value from schema
 * appears exactly once, so the merge is total.
 */
export const FUSION_PRECEDENCE = Object.freeze({
  /** Wider area beats narrower: a zone swallows a projectile, an aura beats a line. */
  delivery: Object.freeze(['global', 'zone', 'aura', 'chain', 'line', 'projectile', 'summon', 'self']),
  /** Broader / hostile coverage beats narrower; self-targeting loses to anything. */
  targeting: Object.freeze(['all-enemies', 'area', 'point', 'direction', 'enemy', 'unit', 'random', 'all-allies', 'ally', 'self']),
  /** Sustained behaviours beat one-shots; plain instant loses to anything. */
  behavior: Object.freeze(['channel', 'repeating', 'delayed', 'charge', 'homing', 'piercing', 'bouncing', 'toggle', 'instant']),
  /** Cost resource when both parents spend the same amount (otherwise the dearer parent's resource wins). */
  resource: Object.freeze(['health', 'influence', 'mana', 'energy', 'heat', 'stamina', 'ammo', 'none'])
});

/** Documented numeric formulas (see docs). */
export const FUSION_FORMULAS = Object.freeze({
  /** range = max(a, b) */
  radiusBonus: 1,          // radius = max(a, b) + radiusBonus
  cooldownFactor: 0.75,    // cooldown = (a + b) * cooldownFactor
  castTimeBonus: 0.1,      // castTime = max(a, b) + castTimeBonus
  costSurcharge: 0.25,     // cost.amount = max(a, b) * (1 + costSurcharge), +1 minimum when a resource is spent
  reactionDamageShare: 0.3,// a 'kill' reaction adds damage = share * parent damage * intensity
  genericAmplify: 1.15,    // GENERIC stacks multiply damage/heal/shield amounts by this
  budgetMultiplier: 1.6,   // fused power <= budgetMultiplier * max(parent power)
  powerCooldownFloor: 0.5  // power = (damage + heal) * max(1, radius) / max(cooldown, floor)
});

const TIER_NAME = Object.freeze({ [TIER.AUTHORED]: 'authored', [TIER.RULE]: 'rule', [TIER.GENERIC]: 'generic', [TIER.INCOMPATIBLE]: 'incompatible' });

const r3 = (n) => Math.round(n * 1000) / 1000;
const floor3 = (n) => Math.floor(n * 1000) / 1000;

function pick(table, x, y) {
  const ix = table.indexOf(x);
  const iy = table.indexOf(y);
  if (ix < 0) return y;
  if (iy < 0) return x;
  return ix <= iy ? x : y;
}

/** Simple, comparable power score used for the fusion budget. */
export function powerOf(def) {
  const d = normalizeDef(def);
  let sum = 0;
  for (const fx of d.effects ?? []) {
    if ((fx.op === 'damage' || fx.op === 'heal') && Number.isFinite(fx.amount)) sum += Math.max(0, fx.amount);
  }
  return sum * Math.max(1, d.radius) / Math.max(d.cooldown, FUSION_FORMULAS.powerCooldownFloor);
}

/** Canonical parent order: by id, then by stable content. */
function canonical(a, b) {
  if (a.id !== b.id) return a.id < b.id ? [a, b] : [b, a];
  const sa = stableStringify(a);
  const sb = stableStringify(b);
  return sa <= sb ? [a, b] : [b, a];
}

/**
 * Resolve the element pair independent of argument order. Elements are taken
 * in id order; for an authored pair the driver is placed second (its
 * stronger landing, intensity 1.25), because a fusion is a deliberate combo.
 */
function resolveElements(ea, eb) {
  const [x, y] = ea <= eb ? [ea, eb] : [eb, ea];
  let r = resolvePair(x, y);
  if (r.tier === TIER.AUTHORED && r.driver === x) r = resolvePair(y, x);
  return r;
}

/** Primary element: authored → driver; rule → the emitted region element if it is a parent element; else id order. */
function primaryElement(r, ea, eb) {
  const [x] = ea <= eb ? [ea, eb] : [eb, ea];
  if (r.tier === TIER.AUTHORED && (r.driver === ea || r.driver === eb)) return r.driver;
  const regionEl = r.effect?.region?.element;
  if (r.tier === TIER.RULE && (regionEl === ea || regionEl === eb)) return regionEl;
  return x;
}

/** Merge two effect lists: same op (+status) collapses — amounts add, durations take the max. */
function mergeEffects(list) {
  const out = [];
  const index = new Map();
  for (const fx of list) {
    const key = `${fx.op}|${fx.status ?? ''}|${fx.target ?? ''}|${fx.source ?? ''}`;
    const prior = index.get(key);
    if (!prior) {
      const copy = structuredClone(fx);
      index.set(key, copy);
      out.push(copy);
      continue;
    }
    if (Number.isFinite(fx.amount)) prior.amount = r3((prior.amount ?? 0) + fx.amount);
    if (Number.isFinite(fx.duration)) prior.duration = Math.max(prior.duration ?? 0, fx.duration);
  }
  return out;
}

function sumOp(effects, op) {
  return effects.reduce((s, fx) => s + (fx.op === op && Number.isFinite(fx.amount) ? Math.max(0, fx.amount) : 0), 0);
}

/** Effects derived from a reaction's UCSM effect descriptor. Tagged `source: 'reaction'`. */
export function reactionEffects(reaction, parentEffects = []) {
  const e = reaction?.effect;
  if (!e) return [];
  const intensity = reaction.intensity ?? 1;
  const out = [];
  if (e.kill) {
    const amount = r3(FUSION_FORMULAS.reactionDamageShare * sumOp(parentEffects, 'damage') * intensity);
    if (amount > 0) out.push({ op: 'damage', amount, source: 'reaction', maxTargets: e.maxTargets ?? 1 });
  }
  if (Number.isFinite(e.lift) && e.lift > 0) out.push({ op: 'knockback', amount: e.lift, source: 'reaction' });
  for (const tag of e.purge ?? []) out.push({ op: 'cleanse', status: tag, source: 'reaction' });
  if (e.status) {
    const fx = { op: 'status', status: e.status, duration: e.statusLife ?? 2, source: 'reaction' };
    if (e.ally) fx.target = 'ally';
    out.push(fx);
  }
  if (e.region) out.push({ op: 'terrain', status: e.region.tag, element: e.region.element, duration: e.region.life, scale: e.region.scale, source: 'reaction' });
  return out;
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Fuse two AbilityDefs.
 * @param {object} a AbilityDef (normalized here)
 * @param {object} b AbilityDef
 * @param {{seed?:number, allowGeneric?:boolean, budgetMultiplier?:number}} [opts]
 * @returns {{ok:boolean, def?:object, reaction:object|null, tier:number|null, tierName:string|null, reasons:string[]}}
 */
export function fuse(a, b, { seed, allowGeneric = false, budgetMultiplier = FUSION_FORMULAS.budgetMultiplier } = {}) {
  const reasons = [];
  const na = normalizeDef(a);
  const nb = normalizeDef(b);
  for (const [label, d] of [['a', na], ['b', nb]]) {
    for (const err of validateDef(d)) reasons.push(`${label} (${d.id || '?'}): ${err}`);
  }
  if (reasons.length) return { ok: false, reaction: null, tier: null, tierName: null, reasons };

  const [lo, hi] = canonical(na, nb);
  const reaction = resolveElements(lo.element, hi.element);
  const tier = reaction.tier;
  const base = { reaction, tier, tierName: TIER_NAME[tier] };

  if (tier === TIER.INCOMPATIBLE) return { ...base, ok: false, reasons: [`incompatible: ${reaction.reason}`] };
  if (tier === TIER.GENERIC && !allowGeneric) {
    return { ...base, ok: false, reasons: [`no reaction: ${reaction.reason} (pass allowGeneric to stack)`] };
  }

  const casters = CASTER_KINDS.filter((k) => lo.casters.includes(k) && hi.casters.includes(k));
  if (casters.length === 0) return { ...base, ok: false, reasons: ['no caster can cast both'] };

  const generic = tier === TIER.GENERIC;
  const element = primaryElement(reaction, lo.element, hi.element);
  const secondary = lo.element === element ? hi.element : lo.element;
  const elements = element === secondary ? [element] : [element, secondary];

  const name = generic
    ? (lo.element === hi.element ? `Amplified ${reaction.name}` : `${ELEMENT_LABEL[lo.element]}–${ELEMENT_LABEL[hi.element]} Stack`)
    : reaction.name;

  // Effects: parent effects merged, then the reaction's own.
  let effects = mergeEffects([...lo.effects, ...hi.effects]);
  if (generic) {
    for (const fx of effects) {
      if (['damage', 'heal', 'shield'].includes(fx.op) && Number.isFinite(fx.amount)) fx.amount = r3(fx.amount * FUSION_FORMULAS.genericAmplify);
    }
  } else {
    effects = mergeEffects([...effects, ...reactionEffects(reaction, effects)]);
  }

  // Cost: dearer parent's resource, amount + surcharge.
  let resource;
  if (lo.cost.amount !== hi.cost.amount) resource = lo.cost.amount > hi.cost.amount ? lo.cost.resource : hi.cost.resource;
  else resource = pick(FUSION_PRECEDENCE.resource, lo.cost.resource, hi.cost.resource);
  const maxCost = Math.max(lo.cost.amount, hi.cost.amount);
  const costAmount = resource === 'none' ? 0 : r3(Math.max(maxCost * (1 + FUSION_FORMULAS.costSurcharge), maxCost + 1));

  const regionLife = reaction.effect?.region?.life ?? 0;
  const modifiers = [];
  const seenMods = new Set();
  for (const m of [...lo.modifiers, ...hi.modifiers]) {
    const k = stableStringify(m);
    if (!seenMods.has(k)) { seenMods.add(k); modifiers.push(structuredClone(m)); }
  }

  const def = normalizeDef({
    id: `fusion/${lo.id}+${hi.id}`,
    name,
    element,
    elements,
    delivery: pick(FUSION_PRECEDENCE.delivery, lo.delivery, hi.delivery),
    targeting: pick(FUSION_PRECEDENCE.targeting, lo.targeting, hi.targeting),
    behavior: pick(FUSION_PRECEDENCE.behavior, lo.behavior, hi.behavior),
    casters,
    range: Math.max(lo.range, hi.range),
    radius: r3(Math.max(lo.radius, hi.radius) + FUSION_FORMULAS.radiusBonus),
    duration: Math.max(lo.duration, hi.duration, regionLife),
    cooldown: r3((lo.cooldown + hi.cooldown) * FUSION_FORMULAS.cooldownFactor),
    castTime: r3(Math.max(lo.castTime, hi.castTime) + FUSION_FORMULAS.castTimeBonus),
    cost: { resource, amount: costAmount },
    effects,
    tags: [...new Set([...lo.tags, ...hi.tags, 'fusion', `reaction:${slug(reaction.name)}`])].sort(),
    modifiers
  });

  // Power budget.
  const parentPower = Math.max(powerOf(lo), powerOf(hi));
  const budget = parentPower * budgetMultiplier;
  let power = powerOf(def);
  const outReasons = [];
  if (parentPower > 0 && power > budget) {
    const factor = budget / power;
    for (const fx of def.effects) {
      if ((fx.op === 'damage' || fx.op === 'heal') && Number.isFinite(fx.amount)) fx.amount = floor3(fx.amount * factor);
    }
    power = powerOf(def);
    outReasons.push('scaled to budget');
  }

  def.extra = {
    ...def.extra,
    fusion: {
      parents: [lo.id, hi.id],
      reaction: reaction.name,
      key: reaction.key,
      tier,
      tierName: TIER_NAME[tier],
      rule: reaction.rule ?? null,
      intensity: reaction.intensity ?? 1,
      power: r3(power),
      budget: r3(budget),
      ...(seed !== undefined ? { seed } : {})
    }
  };

  const errs = validateDef(def);
  if (errs.length) return { ...base, ok: false, reasons: errs.map((e) => `fused def invalid: ${e}`) };
  return { ...base, ok: true, def, reasons: outReasons };
}

/** Would these two fuse? `{ ok, reasons }` (same options as fuse). */
export function canFuse(a, b, opts = {}) {
  const r = fuse(a, b, opts);
  return { ok: r.ok, reasons: r.reasons, tier: r.tier };
}

/**
 * Every unordered pair of distinct defs, fused. Stable order: defs sorted by
 * id, then pairs (i < j) row-major.
 */
export function fusionTable(defs, opts = {}) {
  const sorted = defs.map((d) => normalizeDef(d)).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      out.push({ a: sorted[i].id, b: sorted[j].id, ...fuse(sorted[i], sorted[j], opts) });
    }
  }
  return out;
}
