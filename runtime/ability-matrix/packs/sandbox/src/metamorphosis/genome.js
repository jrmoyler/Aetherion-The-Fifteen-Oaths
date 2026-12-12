/**
 * Ability Genome — the authored, immutable capability description of a
 * castable, derived from its own preset (`presets/<group>/<id>.json`).
 *
 * A genome is never written by the runtime. It is computed once per uid from
 * the catalog entry the shell already ships, so every public uid, catalog
 * entry and preset stays exactly as it is.
 */
import { CHANNELS, DELIVERIES, DELIVERY_TRANSITIONS, GENOME_SCHEMA, MICRO, MILLI, deepFreeze, expect, expectElement, expectOneOf } from './schema.js';
import { isElement } from '../combat/ucsm/ontology.js';

const TICK_RATE = 30;

// Authored UCSM payload before potency, cadence and lineage limits. Legacy
// presets without an explicit combat profile use their delivery's payload.
export const DAMAGE_PROFILES = Object.freeze({
  projectile: 0.65, beam: 0.6, pulse: 0.55, field: 0.5,
  tether: 0.45, construct: 0.7, summon: 0.5, aura: 0.35
});
function payload(amount, uid) {
  expect(Number.isFinite(amount) && amount >= 0 && amount <= 3, uid + '.damage', 'expected 0–3 UCSM units');
  return Math.round(amount * MICRO);
}

/** Packs hosted as timed cinematic choreography on the WebGPU layer. */
const CINEMATIC_PACKS = new Set(['vfx-shots', 'vfx-shots-2']);

const ALL = Object.freeze(Object.fromEntries(CHANNELS.map(c => [c, true])));

/** Which channels each delivery can expose, and the reason the rest are locked. */
const DELIVERY_CHANNELS = {
  projectile: ALL,
  beam: ALL,
  pulse: ALL,
  field: { ...ALL, kinetic: false },
  tether: ALL,
  construct: { ...ALL },
  summon: { ...ALL, delivery: false, kinetic: false, control: false, spatial: false },
  aura: { ...ALL, kinetic: false, targeting: false, spatial: false, control: false }
};
const LOCK_REASON = {
  summon: 'player-driven summon owns its movement, body and ownership',
  aura: 'self buff is bound to the caster body',
  field: 'stationary zone has no authored movement'
};

/** Classify a preset's delivery from its cast shape, kind and authored settings. */
export function classifyDelivery(preset) {
  const cast = preset.cast;
  const s = preset.settings ?? {};
  if (preset.kind === 'buff' || cast === 'self') return 'aura';
  if (preset.kind === 'summon' || cast === 'summon') return 'summon';
  if (cast === 'path') return 'tether';
  if (cast === 'gate' || cast === 'ring' || cast === 'scribe') return 'construct';
  if (cast === 'line') return Number(s.speed) > 0 ? 'projectile' : 'beam';
  if (cast === 'zone') return Number(s.lifetime ?? s.duration ?? 0) >= 1.5 ? 'field' : 'pulse';
  return null;
}

function runtimeOf(preset) {
  if (preset.status === 'pack-only') return 'pack-only';
  if (preset.status === 'archived' || preset.kind === 'archived') return 'archived';
  if (CINEMATIC_PACKS.has(preset.pack)) return 'cinematic';
  return 'live';
}

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
const ticks = s => Math.max(1, Math.round(s * TICK_RATE));

/**
 * Build the genome of one castable. Returns null for entries that are not
 * castables (moves, archived code).
 */
export function genomeFromPreset(preset) {
  if (!preset || !['ability', 'buff', 'summon'].includes(preset.kind)) return null;
  if (preset.status === 'archived') return null;
  const element = preset.element;
  expectElement(element, `${preset.uid}.element`);
  const delivery = classifyDelivery(preset);
  expect(delivery, `${preset.uid}.cast`, `no delivery for cast shape ${preset.cast}`);
  const runtime = runtimeOf(preset);
  const s = preset.settings ?? {};
  const range = num(preset.range ?? s.range, 12);
  const speed = delivery === 'projectile' ? num(s.speed, 18) : delivery === 'pulse' ? num(s.speed, 10) : 0;
  const radius = num(preset.zoneRadius ?? s.zoneRadius ?? s.hitRadius ?? s.width, delivery === 'beam' ? 0.5 : 0.7);
  const lifetime = num(s.lifetime ?? s.duration, delivery === 'projectile' ? range / Math.max(speed, 1) : 2);
  const cooldown = num(preset.cooldown ?? s.cooldown, 2);

  const channels = {};
  const locked = {};
  const exposed = DELIVERY_CHANNELS[delivery];
  for (const c of CHANNELS) {
    let open = exposed[c] !== false;
    let reason = open ? null : LOCK_REASON[delivery] ?? 'delivery does not expose this channel';
    if (runtime === 'cinematic' && ['delivery', 'spatial', 'kinetic', 'targeting', 'control'].includes(c)) {
      open = false;
      reason = 'cinematic shot owns its authored choreography';
    }
    if (runtime === 'pack-only') {
      open = false;
      reason = 'pack-only feature is not hosted in the sandbox runtime';
    }
    channels[c] = open;
    if (!open) locked[c] = reason;
  }

  const genome = {
    schema: GENOME_SCHEMA,
    uid: preset.uid,
    pack: preset.pack,
    kind: preset.kind,
    label: preset.label ?? preset.uid,
    element,
    cast: preset.cast,
    delivery,
    runtime,
    deliveries: channels.delivery ? [delivery, ...DELIVERY_TRANSITIONS[delivery]] : [delivery],
    channels,
    locked,
    base: {
      speed, range, radius,
      length: delivery === 'beam' || delivery === 'tether' ? range : 0,
      lifeTicks: ticks(Math.min(lifetime, 12)),
      cooldownTicks: ticks(cooldown),
      damage: payload(preset.damage === undefined ? DAMAGE_PROFILES[delivery] : preset.damage, preset.uid),
      energy: MICRO,
      potency: MILLI,
      stability: MILLI,
      resistance: runtime === 'cinematic' ? 600 : delivery === 'summon' ? 500 : 250
    }
  };
  return deepFreeze(genome);
}

/** Validate a genome produced elsewhere (e.g. a Spell Foundry draft). */
export function validateGenome(g) {
  expect(g?.schema === GENOME_SCHEMA, 'genome.schema', `expected ${GENOME_SCHEMA}`);
  expect(typeof g.uid === 'string' && g.uid.includes('/'), 'genome.uid', 'expected <pack>/<id>');
  expectElement(g.element, 'genome.element');
  expectOneOf(g.delivery, DELIVERIES, 'genome.delivery');
  for (const c of CHANNELS) expect(typeof g.channels?.[c] === 'boolean', `genome.channels.${c}`, 'expected boolean');
  for (const d of g.deliveries) expectOneOf(d, DELIVERIES, 'genome.deliveries');
  for (const key of ['speed', 'range', 'radius', 'length', 'lifeTicks', 'damage', 'energy', 'potency', 'stability', 'resistance']) {
    expect(Number.isFinite(g.base?.[key]) && g.base[key] >= 0, `genome.base.${key}`, 'expected a non-negative number');
  }
  expect(Number.isSafeInteger(g.base.damage) && g.base.damage <= 3 * MICRO, 'genome.base.damage', 'payload beyond budget');
  return g;
}

/** Index genomes by uid; rejects duplicates. */
export function createGenomeRegistry(presets) {
  const map = new Map();
  for (const p of presets) {
    const g = genomeFromPreset(p);
    if (!g) continue;
    expect(!map.has(g.uid), g.uid, 'duplicate castable uid');
    map.set(g.uid, g);
  }
  return map;
}

/** A synthetic genome for tests and Foundry drafts. */
export function syntheticGenome({ uid = 'lab/probe', element = 'fire', delivery = 'projectile', speed = 16, range = 16, radius = 0.7, lifetime = 1.5, cooldown = 2, damage, pack = 'lab' } = {}) {
  expect(isElement(element), 'element', 'unknown element');
  const cast = { projectile: 'line', beam: 'line', pulse: 'zone', field: 'zone', tether: 'path', construct: 'gate', summon: 'summon', aura: 'self' }[delivery];
  return genomeFromPreset({
    uid, pack, kind: delivery === 'aura' ? 'buff' : delivery === 'summon' ? 'summon' : 'ability', element, cast, status: 'live',
    range, cooldown, damage, zoneRadius: ['field', 'pulse'].includes(delivery) ? radius : null,
    settings: { speed: delivery === 'beam' ? 0 : speed, lifetime: delivery === 'pulse' ? Math.min(lifetime, 1) : delivery === 'field' ? Math.max(lifetime, 2) : lifetime, hitRadius: radius }
  });
}

export const GENOME_TICK_RATE = TICK_RATE;
export const ensureMicro = n => Math.max(0, Math.round(n));
export { MICRO };
