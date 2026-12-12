/**
 * The fifteen mutation mechanic families as reusable transformation
 * primitives. A family never knows which element or castable it runs on:
 * signatures (signatures.js) supply parameters, the engine supplies `api`.
 *
 * apply(api, subject, params, ctx) → { status, detail, persistence?, children? }
 * `subject` is the instance being transformed (self, or the other ability for
 * hostile/cooperative families with `subject: 'other'`).
 *
 * Each family declares the channels it may write. The graph refuses a
 * definition whose declared channels exceed its family's, and the engine
 * refuses at runtime when the instance's genome does not expose a channel.
 */
import { DELIVERY_TRANSITIONS, MICRO, MILLI, REFUSALS, expect, expectNumber, expectOneOf, DELIVERIES, TOPOLOGIES, PHASES, ELEMENT_IDS } from './schema.js';
import { blendComposition, dominantElement, topologyOf } from './instance.js';
import { rotate, snap, splitInteger, normalize2, clampInt } from './determinism.js';
import { STATUS_OF } from '../combat/ucsm/ontology.js';

const ok = (detail, persistence = 'permanent') => ({ status: 'success', detail, persistence });
const partial = detail => ({ status: 'partial', detail, persistence: 'permanent' });
const refuse = (reason, detail = '') => ({ status: 'ineligible', reason, detail });
const scaleMicro = (v, f) => Math.max(0, Math.round(v * f));
const ensureStatus = (p, element) => { const tag = STATUS_OF[element]; if (tag && !p.effect.statuses.includes(tag)) p.effect.statuses.push(tag); };

function quantityFrom(source, params, ctx, subject, api) {
  if (source === 'world') return ctx.world ? (ctx.world.parameters[params.channel] ?? 0) : 0;
  if (source === 'reaction') return ctx.reaction ? Math.min(1, ctx.reaction.intensity ?? 1) : 0;
  if (source === 'other') return ctx.other ? Math.min(1, ctx.other.phenotype.energetic.energy / MICRO) : 0;
  if (source === 'hits') return Math.min(1, subject.accounting.hits / 3);
  return 0;
}

function elementFrom(spec, ctx, subject) {
  if (ELEMENT_IDS.includes(spec)) return spec;
  if (spec === 'reaction-product') return ctx.reaction?.products?.[0] ?? ctx.reaction?.element ?? null;
  if (spec === 'other') return ctx.other ? dominantElement(ctx.other.phenotype.elemental.composition) : null;
  if (spec === 'cell') return ctx.world?.element ?? null;
  if (spec === 'self') return dominantElement(subject.phenotype.elemental.composition);
  return null;
}

export const FAMILY_DEFINITIONS = Object.freeze({
  /* 01 ---------------------------------------------------------------- */
  absorption: {
    channels: ['elemental', 'energetic', 'spatial', 'effect', 'presentation'],
    defaults: { cooldownTicks: 10, maxApplications: 3 },
    validate(p, path) {
      expectOneOf(p.source, ['world', 'reaction', 'other', 'hits'], `${path}.source`);
      expectNumber(p.amount, `${path}.amount`, { min: 0, max: 1 });
    },
    apply(api, subject, p, ctx) {
      const q = quantityFrom(p.source, p, ctx, subject, api);
      if (!(q > 0.05)) return refuse(REFUSALS.CONDITION, 'nothing to absorb');
      const e = subject.phenotype.energetic;
      let want = Math.round(p.amount * q * MICRO);
      // Absorbing another ability drains it: energy moves, it is not created.
      if (p.source === 'other') {
        // Resistant casts give up proportionally less; at 1.0 nothing is drained.
        want = Math.min(Math.floor(want * Math.max(0, 1 - ctx.other.phenotype.energetic.resistance / MILLI)), ctx.other.phenotype.energetic.energy);
        if (want <= 0) return refuse(REFUSALS.RESISTED, 'the other cast resists the drain');
      }
      const room = api.headroom(subject);
      const gain = Math.min(want, room);
      if (gain <= 0) return refuse(REFUSALS.LINEAGE_BUDGET, 'lineage energy ceiling reached');
      e.energy += gain; e.absorbed += gain;
      api.creditAbsorb(subject, gain);
      if (p.source === 'other') { ctx.other.phenotype.energetic.energy -= gain; api.creditConsumption(ctx.other, gain); }
      const element = elementFrom(p.element ?? (p.source === 'world' ? 'cell' : p.source === 'reaction' ? 'reaction-product' : 'other'), ctx, subject);
      if (element && p.shift) {
        subject.phenotype.elemental.composition = blendComposition(subject.phenotype.elemental.composition, element, Math.round(p.shift * q * MICRO));
        ensureStatus(subject.phenotype, element);
      }
      if (p.radiusScale) subject.phenotype.spatial.radius = snap(subject.phenotype.spatial.radius * (1 + p.radiusScale * q));
      if (p.potencyGain) e.potency = clampInt(e.potency + p.potencyGain * q * MILLI, 0, 4 * MILLI);
      if (p.drain && ctx.world) api.deposit(subject, { channel: p.drain, delta: -Math.min(0.5, p.amount * q) });
      api.morph(subject, 'absorb', { from: element, q });
      const detail = `absorbed ${(gain / MICRO).toFixed(3)} energy${element ? ' of ' + element : ''}`;
      return gain < want ? partial(detail + ' (capped by lineage ceiling)') : ok(detail);
    }
  },

  /* 02 ---------------------------------------------------------------- */
  transmutation: {
    channels: ['elemental', 'effect', 'presentation'],
    defaults: { cooldownTicks: 30, maxApplications: 2 },
    validate(p, path) {
      expect(typeof p.to === 'string', `${path}.to`, 'expected an element or reaction-product | other | cell');
      expectNumber(p.share, `${path}.share`, { min: 0.05, max: 1 });
    },
    apply(api, subject, p, ctx) {
      const to = elementFrom(p.to, ctx, subject);
      if (!to) return refuse(REFUSALS.CONDITION, 'no target element');
      const ph = subject.phenotype;
      const before = { composition: { ...ph.elemental.composition }, statuses: [...ph.effect.statuses] };
      if (dominantElement(ph.elemental.composition) === to && p.share >= 1) return { status: 'none', detail: 'already ' + to };
      ph.elemental.composition = blendComposition(ph.elemental.composition, to, Math.round(p.share * MICRO));
      if (p.statuses === 'replace') ph.effect.statuses = [STATUS_OF[dominantElement(ph.elemental.composition)]];
      else ensureStatus(ph, to);
      if (p.damageScale) ph.effect.damage = scaleMicro(ph.effect.damage, p.damageScale);
      api.morph(subject, 'transmute', { to, share: p.share });
      if (p.durationTicks) {
        api.scheduleRevert(subject, p.durationTicks, { elemental: { composition: before.composition }, effectStatuses: before.statuses });
        return ok(`transmuted ${Math.round(p.share * 100)}% toward ${to} for ${p.durationTicks} ticks`, 'reversible');
      }
      return p.share < 1 ? partial(`partially transmuted ${Math.round(p.share * 100)}% toward ${to}`) : ok(`transmuted to ${to}`);
    }
  },

  /* 03 ---------------------------------------------------------------- */
  bifurcation: {
    channels: ['delivery', 'kinetic', 'spatial', 'energetic', 'effect', 'targeting', 'temporal', 'presentation'],
    defaults: { cooldownTicks: 999, maxApplications: 1 },
    validate(p, path) {
      expectNumber(p.count, `${path}.count`, { min: 2, max: 4, integer: true });
      expectOneOf(p.mode ?? 'fan', ['fan', 'conductive', 'decoy'], `${path}.mode`);
    },
    apply(api, subject, p, ctx) {
      const e = subject.phenotype.energetic;
      const keepShare = p.keep ?? 0;
      const kept = Math.floor(e.energy * keepShare);
      const energies = splitInteger(e.energy - kept, Array(p.count).fill(1));
      let damages = splitInteger(Math.round(subject.phenotype.effect.damage * (p.damageShare ?? 1.15)), Array(p.count).fill(1));
      if (p.mode === 'decoy') damages = damages.map((_, i) => (i === 0 ? subject.phenotype.effect.damage : 0));
      let dirs;
      if (p.mode === 'conductive') {
        dirs = api.conductiveDirections(subject, p.count);
        if (!dirs.length) return refuse(REFUSALS.CONDITION, 'no conductive path');
      } else {
        const spread = p.spread ?? 0.5;
        dirs = Array.from({ length: p.count }, (_, i) => rotate(subject.phenotype.kinetic.dir, (i - (p.count - 1) / 2) * spread));
      }
      const children = [];
      for (let i = 0; i < dirs.length; i++) {
        const child = api.spawnChild([subject], c => {
          const cp = c.phenotype;
          cp.energetic.energy = energies[i];
          cp.effect.damage = damages[i];
          cp.kinetic.dir = dirs[i];
          cp.spatial.radius = snap(subject.phenotype.spatial.radius * (p.radiusScale ?? 0.7));
          if (p.childDelivery) { cp.delivery = p.childDelivery; cp.spatial.topology = topologyOf(p.childDelivery); }
          if (p.mode === 'decoy' && i > 0) { cp.effect.statuses = [STATUS_OF.illusion]; cp.targeting.mode = 'lure'; }
          cp.temporal.lifeTicks = p.childLifeTicks ?? Math.max(18, Math.round((subject.phenotype.temporal.lifeTicks - subject.phenotype.temporal.ageTicks) * (p.lifeScale ?? 1)));
          cp.temporal.ageTicks = 0;
        }, { morph: 'split', index: i });
        if (typeof child === 'string') { if (!children.length) return refuse(child); break; }
        children.push(child.id);
      }
      e.energy = kept;
      if (!kept) api.terminate(subject, 'bifurcated');
      api.morph(subject, 'split', { children });
      return children.length < dirs.length
        ? { ...partial(`divided into ${children.length} of ${dirs.length} (lineage limit)`), children }
        : { ...ok(`divided into ${children.length}`), children };
    }
  },

  /* 04 ---------------------------------------------------------------- */
  fusion: {
    channels: ['elemental', 'delivery', 'spatial', 'energetic', 'effect', 'presentation'],
    defaults: { cooldownTicks: 999, maxApplications: 1 },
    needsOther: true,
    validate(p, path) {
      if (p.resultDelivery) expectOneOf(p.resultDelivery, DELIVERIES, `${path}.resultDelivery`);
      expectNumber(p.loss ?? 0.1, `${path}.loss`, { min: 0, max: 0.9 });
    },
    apply(api, subject, p, ctx) {
      const other = ctx.other;
      if (!other || ctx.relation !== 'ally') return refuse(REFUSALS.ALLEGIANCE, 'fusion requires an allied ability');
      if (api.incompatible(subject, other)) return refuse(REFUSALS.INCOMPATIBLE, 'elements refuse to combine');
      const a = subject.phenotype, b = other.phenotype;
      const total = a.energetic.energy + b.energetic.energy;
      // Fusion loses energy, and the fused node may never hold more than the
      // tightest of its roots' remaining ceilings.
      const energy = Math.min(Math.floor(total * (1 - (p.loss ?? 0.1))), api.mergedCeiling([subject, other]));
      if (energy <= 0) return refuse(REFUSALS.LINEAGE_BUDGET, 'no energy ceiling left to fuse into');
      const child = api.spawnChild([subject, other], c => {
        const cp = c.phenotype;
        let comp = a.elemental.composition;
        const bShare = Math.round((b.energetic.energy / Math.max(1, total)) * MICRO);
        for (const [el, v] of Object.entries(b.elemental.composition).sort()) comp = blendComposition(comp, el, Math.round((v * bShare) / MICRO));
        cp.elemental.composition = comp;
        cp.energetic.energy = energy;
        // No stacking: the larger payload plus a third of the smaller.
        cp.effect.damage = Math.max(a.effect.damage, b.effect.damage) + Math.floor(Math.min(a.effect.damage, b.effect.damage) / 3);
        cp.effect.statuses = [...new Set([...a.effect.statuses, ...b.effect.statuses])].sort().slice(0, 3);
        const delivery = p.resultDelivery ?? (a.energetic.energy >= b.energetic.energy ? a.delivery : b.delivery);
        cp.delivery = delivery;
        cp.spatial.topology = topologyOf(delivery);
        cp.spatial.radius = snap(Math.max(a.spatial.radius, b.spatial.radius) * (p.radiusScale ?? 1.4));
        if (delivery === 'field') { cp.kinetic.speed = 0; cp.effect.pulseEvery = 12; }
        if (p.heal) cp.effect.heal = Math.round(p.heal * MICRO);
        cp.temporal.lifeTicks = Math.max(a.temporal.lifeTicks - a.temporal.ageTicks, b.temporal.lifeTicks - b.temporal.ageTicks, p.minLifeTicks ?? 30);
        cp.temporal.ageTicks = 0;
        c.position = [snap((subject.position[0] + other.position[0]) / 2), 0, snap((subject.position[2] + other.position[2]) / 2)];
      }, { morph: 'fuse', partner: other.id });
      if (typeof child === 'string') return refuse(child);
      api.creditConsumption(subject, a.energetic.energy);
      api.creditConsumption(other, b.energetic.energy);
      api.terminate(subject, 'fused');
      api.terminate(other, 'fused');
      return { ...ok(`fused with ${other.id} into ${child.id}`), children: [child.id], consumedOther: true };
    }
  },

  /* 05 ---------------------------------------------------------------- */
  morphogenesis: {
    channels: ['delivery', 'spatial', 'effect', 'kinetic', 'temporal', 'presentation'],
    defaults: { cooldownTicks: 30, maxApplications: 1 },
    validate(p, path) {
      if (p.to) expectOneOf(p.to, ['field'], path + '.to');
      expectOneOf(p.topology, TOPOLOGIES, `${path}.topology`);
      expectNumber(p.radiusScale ?? 1, `${path}.radiusScale`, { min: 0.2, max: 4 });
    },
    apply(api, subject, p) {
      const ph = subject.phenotype;
      const before = { spatial: { ...ph.spatial }, damage: ph.effect.damage, speed: ph.kinetic.speed };
      if (p.to) {
        if (!DELIVERY_TRANSITIONS[ph.delivery].includes(p.to)) return refuse(REFUSALS.UNSUPPORTED_DELIVERY_TRANSITION, 'incompatible persistent morphology');
        ph.delivery = p.to;
      }
      const area0 = Math.max(0.05, ph.spatial.radius * ph.spatial.radius);
      ph.spatial.topology = p.topology;
      ph.spatial.radius = snap(ph.spatial.radius * (p.radiusScale ?? 1));
      if (p.lengthScale) ph.spatial.length = snap(Math.max(ph.spatial.length, 1) * p.lengthScale);
      if (p.branches) ph.spatial.branches = p.branches;
      const area1 = Math.max(0.05, ph.spatial.radius * ph.spatial.radius);
      // Coverage costs density: damage scales with the inverse square root of the area change.
      if (p.trade !== false) ph.effect.damage = Math.round(ph.effect.damage * Math.min(2, Math.sqrt(area0 / area1)) * (p.damageScale ?? 1));
      if (p.speedScale !== undefined) ph.kinetic.speed = snap(ph.kinetic.speed * p.speedScale);
      if (p.lifeTicks) { ph.temporal.lifeTicks = ph.temporal.ageTicks + p.lifeTicks; }
      if (p.pulseEvery) ph.effect.pulseEvery = p.pulseEvery;
      if (p.slow) ensureStatus(ph, 'frost');
      if (p.displacement) ph.effect.displacement = p.displacement;
      api.morph(subject, 'reshape', { topology: p.topology, from: before.spatial.topology });
      if (p.durationTicks) {
        api.scheduleRevert(subject, p.durationTicks, { spatial: before.spatial, effectDamage: before.damage, kineticSpeed: before.speed });
        return ok(`reshaped to ${p.topology} for ${p.durationTicks} ticks`, 'reversible');
      }
      return ok(`reshaped ${before.spatial.topology} → ${p.topology}`);
    }
  },

  /* 06 ---------------------------------------------------------------- */
  'delivery-metamorphosis': {
    channels: ['delivery', 'spatial', 'kinetic', 'temporal', 'effect', 'presentation'],
    defaults: { cooldownTicks: 30, maxApplications: 1 },
    validate(p, path) { expectOneOf(p.to, DELIVERIES, `${path}.to`); },
    apply(api, subject, p) {
      const ph = subject.phenotype;
      const from = ph.delivery;
      if (from === p.to) return { status: 'none', detail: 'already ' + p.to };
      if (!DELIVERY_TRANSITIONS[from].includes(p.to)) return refuse(REFUSALS.UNSUPPORTED_DELIVERY_TRANSITION, `${from} → ${p.to} is not a supported transition`);
      ph.delivery = p.to;
      ph.spatial.topology = p.topology ?? topologyOf(p.to);
      if (p.radiusScale) ph.spatial.radius = snap(ph.spatial.radius * p.radiusScale);
      if (p.length !== undefined) ph.spatial.length = p.length;
      if (p.speedScale !== undefined) ph.kinetic.speed = snap(ph.kinetic.speed * p.speedScale);
      if (['field', 'construct'].includes(p.to) && p.speedScale === undefined) ph.kinetic.speed = 0;
      if (p.lifeTicks) ph.temporal.lifeTicks = ph.temporal.ageTicks + p.lifeTicks;
      ph.effect.pulseEvery = p.pulseEvery ?? (['field', 'construct', 'pulse'].includes(p.to) ? 12 : 0);
      if (p.damageScale) ph.effect.damage = Math.round(ph.effect.damage * p.damageScale);
      if (p.blocks) ph.effect.blocks = true;
      if (p.to === 'tether' || p.to === 'beam') subject.origin = [...subject.position];
      api.morph(subject, 'redeliver', { from, to: p.to });
      return ok(`${from} → ${p.to}`);
    }
  },

  /* 07 ---------------------------------------------------------------- */
  'kinetic-adaptation': {
    channels: ['kinetic', 'effect', 'temporal', 'presentation'],
    defaults: { cooldownTicks: 20, maxApplications: 2 },
    validate(p, path) {
      expectOneOf(p.curve ?? 'straight', ['straight', 'helix', 'orbit', 'arc', 'roll'], `${path}.curve`);
      expectNumber(p.speedScale ?? 1, `${path}.speedScale`, { min: 0, max: 3 });
    },
    apply(api, subject, p, ctx) {
      const k = subject.phenotype.kinetic;
      if (subject.phenotype.delivery === 'field' && !p.allowStationary) return refuse(REFUSALS.UNSUPPORTED_CHANNEL, 'stationary delivery');
      let scale = p.speedScale ?? 1;
      if (p.from === 'world' && ctx.world) scale *= 0.45 + (ctx.world.parameters.stability ?? 1) * 0.55;
      k.speed = snap(Math.min(60, k.speed * scale));
      if (p.accel !== undefined) k.accel = p.accel;
      if (p.curve) { k.curve = p.curve; k.curveRate = p.curveRate ?? 0.15; }
      if (p.orbitAround === 'owner') k.orbitAnchor = 'owner';
      if (p.displacement) subject.phenotype.effect.displacement = p.displacement;
      if (p.damagePerSpeed) subject.phenotype.effect.damagePerSpeed = p.damagePerSpeed;
      if (p.lifeTicks) subject.phenotype.temporal.lifeTicks = subject.phenotype.temporal.ageTicks + p.lifeTicks;
      api.morph(subject, 'retime', { curve: k.curve, speed: k.speed });
      return ok(`speed ×${scale.toFixed(2)}${p.curve ? ', ' + p.curve : ''}`);
    }
  },

  /* 08 ---------------------------------------------------------------- */
  'targeting-adaptation': {
    channels: ['targeting', 'kinetic', 'presentation'],
    defaults: { cooldownTicks: 15, maxApplications: 2 },
    validate(p, path) { expectOneOf(p.mode, ['homing', 'retarget', 'lure', 'deflect'], `${path}.mode`); },
    apply(api, subject, p, ctx) {
      const t = subject.phenotype.targeting;
      if (p.mode === 'homing') {
        const target = api.acquire(subject, p.acquireRadius ?? 8);
        if (!target) return refuse(REFUSALS.CONDITION, 'no hostile target in line of sight');
        t.mode = 'homing'; t.targetId = target.id; t.turnRate = p.turnRate ?? 0.18; t.acquireRadius = p.acquireRadius ?? 8;
        api.morph(subject, 'lock', { targetId: target.id });
        return ok(`locked ${target.id}`);
      }
      if (p.mode === 'retarget' || p.mode === 'deflect') {
        // The subject here is the hostile ability: it loses its lock and turns away.
        t.mode = 'aimed'; t.targetId = null; t.turnRate = 0;
        if (p.mode === 'deflect' || p.turn) subject.phenotype.kinetic.dir = rotate(subject.phenotype.kinetic.dir, p.turn ?? 1.2);
        api.morph(subject, 'misdirect', {});
        return ok('lock broken and redirected');
      }
      t.mode = 'lure';
      return ok('now draws enemy locks');
    }
  },

  /* 09 ---------------------------------------------------------------- */
  'resonant-evolution': {
    channels: ['effect', 'energetic', 'presentation'],
    defaults: { cooldownTicks: 15, maxApplications: 3 },
    validate(p, path) { expectNumber(p.potencyStep ?? 0.15, `${path}.potencyStep`, { min: 0, max: 0.5 }); },
    apply(api, subject, p, ctx) {
      const ph = subject.phenotype;
      const stacks = (subject.mutations.applied[ctx.mutationId] ?? 0) + 1;
      ph.energetic.potency = clampInt(ph.energetic.potency + (p.potencyStep ?? 0.15) * MILLI, 0, Math.round((1 + (p.maxBonus ?? 0.45)) * MILLI));
      if (p.addStatus) ensureStatus(ph, p.addStatus);
      if (p.pulseEvery) ph.effect.pulseEvery = p.pulseEvery;
      if (p.heal) ph.effect.heal = Math.max(ph.effect.heal, Math.round(p.heal * MICRO));
      api.morph(subject, 'resonate', { stacks });
      return ok(`resonance ${stacks}: potency ${(ph.energetic.potency / MILLI).toFixed(2)}`);
    }
  },

  /* 10 ---------------------------------------------------------------- */
  'phase-shift': {
    channels: ['control', 'kinetic', 'effect', 'presentation'],
    defaults: { cooldownTicks: 30, maxApplications: 2 },
    validate(p, path) { expectOneOf(p.to, PHASES, `${path}.to`); },
    apply(api, subject, p) {
      const c = subject.control;
      if (c.phase === p.to) return { status: 'none', detail: 'already ' + p.to };
      const from = c.phase;
      c.phase = p.to;
      if (p.to === 'grounded') { subject.phenotype.kinetic.curve = 'roll'; subject.phenotype.kinetic.speed = snap(subject.phenotype.kinetic.speed * (p.speedScale ?? 0.6)); subject.phenotype.effect.displacement = p.displacement ?? 0.6; }
      if (p.to === 'ethereal') subject.phenotype.effect.damage = Math.round(subject.phenotype.effect.damage * (p.damageScale ?? 0.75));
      api.morph(subject, 'phase', { from, to: p.to });
      if (p.durationTicks) {
        api.scheduleRevert(subject, p.durationTicks, { controlPhase: from });
        return ok(`${from} → ${p.to} for ${p.durationTicks} ticks`, 'reversible');
      }
      return ok(`${from} → ${p.to}`);
    }
  },

  /* 11 ---------------------------------------------------------------- */
  'recursive-manifestation': {
    channels: ['energetic', 'delivery', 'spatial', 'effect', 'presentation'],
    defaults: { cooldownTicks: 12, maxApplications: 3 },
    validate(p, path) {
      expectNumber(p.share, `${path}.share`, { min: 0.05, max: 0.5 });
      expectOneOf(p.childDelivery, DELIVERIES, `${path}.childDelivery`);
    },
    apply(api, subject, p, ctx) {
      const e = subject.phenotype.energetic;
      const give = Math.floor(e.energy * p.share);
      if (give < MICRO * 0.04) return refuse(REFUSALS.RESOURCES, 'too little energy to manifest');
      const child = api.spawnChild([subject], c => {
        const cp = c.phenotype;
        cp.energetic.energy = give;
        cp.effect.damage = Math.round(subject.phenotype.effect.damage * (p.damageScale ?? 0.35));
        cp.delivery = p.childDelivery;
        cp.spatial.topology = topologyOf(p.childDelivery);
        cp.spatial.radius = p.childRadius ?? 0.9;
        cp.kinetic.speed = p.childSpeed ?? 0;
        if (p.childDir === 'perpendicular') cp.kinetic.dir = rotate(subject.phenotype.kinetic.dir, (subject.mutations.applied[ctx.mutationId] ?? 0) % 2 ? 1.571 : -1.571);
        cp.temporal.lifeTicks = p.childLifeTicks ?? 24;
        cp.temporal.ageTicks = 0;
        cp.effect.pulseEvery = p.childPulse ?? (p.childDelivery === 'construct' ? 10 : 0);
        if (p.targeting) { cp.targeting.mode = p.targeting; cp.targeting.acquireRadius = 7; cp.targeting.turnRate = 0.2; }
      }, { morph: 'echo' });
      if (typeof child === 'string') return refuse(child);
      e.energy -= give;
      return { ...ok(`manifested ${child.id}`), children: [child.id] };
    }
  },

  /* 12 ---------------------------------------------------------------- */
  reversal: {
    channels: ['kinetic', 'effect', 'control', 'targeting', 'presentation'],
    defaults: { cooldownTicks: 30, maxApplications: 1 },
    validate(p, path) { expectOneOf(p.mode, ['direction', 'effect', 'ownership'], `${path}.mode`); },
    apply(api, subject, p, ctx) {
      const ph = subject.phenotype;
      if (p.mode === 'direction') {
        ph.kinetic.dir = [-ph.kinetic.dir[0], -ph.kinetic.dir[1]];
        // A recalled or rebounding cast starts a new leg of flight from here.
        subject.travelled = 0;
        subject.rangeEnded = false;
        subject.expiringFired = false;
        if (p.displacement) ph.effect.displacement = -Math.abs(p.displacement);
        if (p.speedScale) ph.kinetic.speed = snap(ph.kinetic.speed * p.speedScale);
        ph.temporal.lifeTicks = Math.max(ph.temporal.lifeTicks, ph.temporal.ageTicks + (p.extraTicks ?? 20));
        api.morph(subject, 'reverse', { mode: 'direction' });
        return ok('direction reversed');
      }
      if (p.mode === 'effect') {
        if (ph.effect.damage <= 0) return { status: 'none', detail: 'nothing to invert' };
        ph.effect.heal = Math.round(ph.effect.damage * (p.ratio ?? 0.6));
        ph.effect.damage = 0;
        ph.targeting.allegiance = 'allied';
        api.morph(subject, 'reverse', { mode: 'effect' });
        return ok('harm inverted into restoration', p.durationTicks ? 'reversible' : 'permanent');
      }
      // ownership: the subject is a hostile ability; its control passes to the reverser's owner.
      const reverser = ctx.self;
      if (!reverser || subject.control.ownerId === reverser.control.ownerId) return { status: 'none', detail: 'already owned' };
      if (subject.phenotype.energetic.resistance >= (p.power ?? 700)) return refuse(REFUSALS.RESISTED, 'too resistant to seize');
      const from = subject.control.ownerId;
      api.transferOwnership(subject, reverser.control.ownerId, reverser.control.teamId, reverser.id);
      ph.kinetic.dir = [-ph.kinetic.dir[0], -ph.kinetic.dir[1]];
      ph.targeting.targetId = null;
      api.morph(subject, 'reverse', { mode: 'ownership', from });
      return ok(`ownership ${from} → ${reverser.control.ownerId}`);
    }
  },

  /* 13 ---------------------------------------------------------------- */
  'adaptive-persistence': {
    channels: ['temporal', 'energetic', 'kinetic', 'spatial', 'presentation'],
    defaults: { cooldownTicks: 20, maxApplications: 4 },
    validate(p, path) {
      expectNumber(p.renewTicks, `${path}.renewTicks`, { min: 1, max: 120, integer: true });
      expectNumber(p.energyCost, `${path}.energyCost`, { min: 0.02, max: 0.5 });
    },
    apply(api, subject, p, ctx) {
      const ph = subject.phenotype;
      const cost = Math.round(p.energyCost * MICRO);
      if (ph.energetic.energy < cost) { api.morph(subject, 'starve', {}); return refuse(REFUSALS.RESOURCES, 'starved: cannot pay renewal'); }
      const cap = ph.temporal.maxLifeTicks;
      const room = cap - ph.temporal.lifeTicks;
      if (room <= 0) return refuse(REFUSALS.MAX_APPLICATIONS, 'absolute lifetime ceiling');
      const add = Math.min(p.renewTicks, room);
      ph.temporal.lifeTicks += add;
      ph.temporal.renewals++;
      ph.energetic.energy -= cost;
      api.creditConsumption(subject, cost);
      if (p.anchor) ph.kinetic.speed = 0;
      if (p.radiusGrowth && ctx.world) ph.spatial.radius = snap(Math.min(ph.spatial.radius * (1 + p.radiusGrowth * (ctx.world.parameters[p.channel ?? 'moisture'] ?? 0)), (p.maxRadius ?? 5)));
      if (p.drain && ctx.world) api.deposit(subject, { channel: p.drain, delta: -0.12 });
      if (p.rewind && subject.history?.length) { const back = subject.history[0]; subject.position = [...back]; }
      api.morph(subject, 'renew', { add });
      return add < p.renewTicks ? partial(`renewed ${add} ticks (ceiling)`) : ok(`renewed ${add} ticks`);
    }
  },

  /* 14 ---------------------------------------------------------------- */
  degradation: {
    channels: ['energetic', 'effect', 'spatial', 'temporal', 'presentation'],
    defaults: { cooldownTicks: 10, maxApplications: 4 },
    validate(p, path) { expectNumber(p.energyLoss, `${path}.energyLoss`, { min: 0, max: 1 }); },
    apply(api, subject, p) {
      const ph = subject.phenotype;
      const loss = Math.floor(ph.energetic.energy * p.energyLoss);
      ph.energetic.energy -= loss;
      api.creditConsumption(subject, loss);
      ph.energetic.stability = clampInt(ph.energetic.stability - (p.stabilityLoss ?? 0) * MILLI, 0, 4 * MILLI);
      if (p.damageScale !== undefined) ph.effect.damage = Math.round(ph.effect.damage * p.damageScale);
      if (p.dropStatuses) ph.effect.statuses = ph.effect.statuses.slice(0, 1);
      if (p.radiusScale) ph.spatial.radius = snap(ph.spatial.radius * p.radiusScale);
      if (p.lifeLoss) ph.temporal.lifeTicks = Math.max(ph.temporal.ageTicks + 1, ph.temporal.lifeTicks - p.lifeLoss);
      if (p.deposit) api.deposit(subject, p.deposit);
      if (p.suppressTicks) api.suppress(subject, p.suppressTicks);
      api.morph(subject, 'decay', { loss });
      if (ph.energetic.energy <= MICRO * (p.terminateBelow ?? 0.05) || ph.energetic.stability <= 0) {
        api.terminate(subject, ph.energetic.stability <= 0 ? 'destabilized' : 'degraded');
        return ok('degraded to collapse');
      }
      return ok(`lost ${(loss / MICRO).toFixed(3)} energy`);
    }
  },

  /* 15 ---------------------------------------------------------------- */
  ascension: {
    channels: ['energetic', 'spatial', 'effect', 'delivery', 'temporal', 'presentation'],
    defaults: { cooldownTicks: 999, maxApplications: 1 },
    validate(p, path) {
      expectNumber(p.chargeTicks, `${path}.chargeTicks`, { min: 0, max: 90, integer: true });
      expectNumber(p.energyCost, `${path}.energyCost`, { min: 0.05, max: 0.8 });
    },
    apply(api, subject, p) {
      const ph = subject.phenotype;
      // Ascension is paid for: a share of the instance's energy is burnt.
      const burn = Math.floor(ph.energetic.energy * p.energyCost);
      ph.energetic.energy -= burn;
      api.creditConsumption(subject, burn);
      ph.energetic.potency = clampInt(ph.energetic.potency * (p.potencyScale ?? 1.5), 0, 4 * MILLI);
      ph.spatial.radius = snap(ph.spatial.radius * (p.radiusScale ?? 1.6));
      if (p.topology) ph.spatial.topology = p.topology;
      if (p.to && DELIVERY_TRANSITIONS[ph.delivery].includes(p.to)) { ph.delivery = p.to; ph.kinetic.speed = ['field', 'construct'].includes(p.to) ? 0 : ph.kinetic.speed; ph.effect.pulseEvery = 10; }
      if (p.addStatus) ensureStatus(ph, p.addStatus);
      ph.temporal.lifeTicks = ph.temporal.ageTicks + (p.lifeTicks ?? 45);
      ph.energetic.stability = clampInt(ph.energetic.stability - 250, 0, 4 * MILLI);
      api.morph(subject, 'ascend', {});
      return ok('ascended');
    }
  }
});

export function validateFamilyParams(family, params, path) {
  const def = FAMILY_DEFINITIONS[family];
  expect(def, `${path}.family`, `unknown family ${family}`);
  // Every parameter must be one the family reads: a misspelt or foreign key is
  // refused rather than silently ignored.
  const read = new Set();
  const p = params ?? {};
  def.validate(new Proxy(p, { get: (t, k) => { read.add(k); return t[k]; } }), `${path}.params`);
  for (const key of Object.keys(p)) {
    if (read.has(key)) continue;
    const kind = OPTIONAL_PARAMS[family]?.[key];
    expect(kind, `${path}.params.${key}`, `family ${family} has no parameter ${key}`);
    OPTIONAL_CHECKS[kind](p[key], `${path}.params.${key}`);
  }
}

const WORLD_CHANNELS = ['temperature', 'moisture', 'charge', 'integrity', 'contamination', 'saturation'];
const OPTIONAL_CHECKS = {
  scale: (v, path) => expectNumber(v, path, { min: -4, max: 8 }),
  ticks: (v, path) => expectNumber(v, path, { min: 0, max: 600, integer: true }),
  metres: (v, path) => expectNumber(v, path, { min: 0, max: 40 }),
  milli: (v, path) => expectNumber(v, path, { min: 0, max: MILLI, integer: true }),
  flag: (v, path) => expect(typeof v === 'boolean', path, 'expected a boolean'),
  count: (v, path) => expectNumber(v, path, { min: 1, max: 12, integer: true }),
  topology: (v, path) => expectOneOf(v, TOPOLOGIES, path),
  delivery: (v, path) => expectOneOf(v, DELIVERIES, path),
  element: (v, path) => expectOneOf(v, [...ELEMENT_IDS, 'reaction-product', 'other', 'cell', 'self'], path),
  channel: (v, path) => expectOneOf(v, WORLD_CHANNELS, path),
  source: (v, path) => expectOneOf(v, ['world', 'owner', 'target', 'self'], path),
  statusMode: (v, path) => expectOneOf(v, ['add', 'replace', 'keep'], path),
  deposit: (v, path) => { expectOneOf(v?.channel, WORLD_CHANNELS, `${path}.channel`); expectNumber(v.delta, `${path}.delta`, { min: -1, max: 1 }); }
};

/** Parameters a family's apply() reads that its validate() leaves optional, with their type. */
const OPTIONAL_PARAMS = {
  'delivery-metamorphosis': { topology: 'topology', length: 'metres', radiusScale: 'scale', speedScale: 'scale', lifeTicks: 'ticks', pulseEvery: 'ticks', damageScale: 'scale', blocks: 'flag' },
  absorption: { element: 'element', shift: 'scale', radiusScale: 'scale', potencyGain: 'scale' },
  morphogenesis: { to: 'delivery', branches: 'count', lifeTicks: 'ticks', pulseEvery: 'ticks', slow: 'flag', speedScale: 'scale', trade: 'flag', lengthScale: 'scale', durationTicks: 'ticks', displacement: 'scale' },
  'adaptive-persistence': { radiusGrowth: 'scale', channel: 'channel', maxRadius: 'metres', drain: 'channel', anchor: 'flag', rewind: 'flag' },
  'recursive-manifestation': { childRadius: 'metres', childLifeTicks: 'ticks', childPulse: 'ticks', damageScale: 'scale', childSpeed: 'metres' },
  bifurcation: { radiusScale: 'scale', damageShare: 'scale', spread: 'scale', lifeScale: 'scale' },
  reversal: { displacement: 'scale', speedScale: 'scale', extraTicks: 'ticks', power: 'milli' },
  fusion: { radiusScale: 'scale', minLifeTicks: 'ticks', heal: 'scale' },
  'phase-shift': { speedScale: 'scale', displacement: 'scale', durationTicks: 'ticks', damageScale: 'scale' },
  'kinetic-adaptation': { displacement: 'scale', from: 'source', curveRate: 'scale', orbitAround: 'source', lifeTicks: 'ticks' },
  'resonant-evolution': { maxBonus: 'scale', addStatus: 'element', pulseEvery: 'ticks', heal: 'scale' },
  transmutation: { statuses: 'statusMode', durationTicks: 'ticks', damageScale: 'scale' },
  degradation: { damageScale: 'scale', radiusScale: 'scale', deposit: 'deposit', stabilityLoss: 'scale', suppressTicks: 'ticks', terminateBelow: 'scale', lifeLoss: 'ticks' },
  'targeting-adaptation': { acquireRadius: 'metres', turnRate: 'scale', turn: 'scale' },
  ascension: { potencyScale: 'scale', radiusScale: 'scale', to: 'delivery', addStatus: 'element', lifeTicks: 'ticks' }
};
