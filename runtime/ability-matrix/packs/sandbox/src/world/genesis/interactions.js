/**
 * Project Genesis — 69 Environmental Interaction Definitions (23 elements × 3 classes).
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Every one of the 23 canonical UCSM elements (`ELEMENT_IDS`) owns exactly 3
 * deterministic environmental interactions:
 *
 *   1. `imprint`    — baseline transformation of terrain state channels
 *                     (temperature, moisture, conductivity, contamination, etc.).
 *   2. `catalyst`   — conditional cross-state reaction when an arriving element
 *                     meets an existing environmental condition (wet, hot,
 *                     frozen, conductive, contaminated, brittle, obscured, etc.).
 *   3. `escalation` — saturation-threshold phenomenon triggered when repeated
 *                     exposure pushes a cell past its saturation threshold.
 *
 * 23 × 3 = 69 immutable, inspectable, deterministic interaction definitions.
 */
import { ELEMENT_IDS } from '../../combat/ucsm/ontology.js';
import { clamp } from './materials.js';

export const INTERACTION_CATEGORIES = Object.freeze(['imprint', 'catalyst', 'escalation']);
export const INTERACTION_COUNT = 69;

const addMod = (cell, type, tick, durationTicks, strength = 1) => {
  const expires = tick + Math.max(1, Math.round(durationTicks));
  const existing = cell.modifiers.find((m) => m.type === type);
  if (existing) {
    existing.expires = Math.max(existing.expires, expires);
    existing.strength = Math.min(3, Math.max(existing.strength ?? 1, strength));
    return;
  }
  if (cell.modifiers.length >= 8) cell.modifiers.shift();
  cell.modifiers.push({ type, expires, strength });
};

/** Helper to construct a frozen environmental interaction definition. */
const def = ({
  id,
  element,
  category,
  name,
  summary,
  condition,
  matches,
  apply,
  propagationHint = null,
  ucsmFeedback = null,
  visualCue = '#ffffff'
}) =>
  Object.freeze({
    id,
    element,
    category,
    name,
    summary,
    condition: Object.freeze(condition),
    matches,
    apply,
    propagationHint: propagationHint ? Object.freeze(propagationHint) : null,
    ucsmFeedback: ucsmFeedback ? Object.freeze(ucsmFeedback) : null,
    visualCue
  });

/**
 * The 69 canonical environmental interaction definitions, ordered by ELEMENT_IDS
 * and then [imprint, catalyst, escalation].
 */
export const ENVIRONMENTAL_INTERACTIONS = Object.freeze([
  /* ---- 1. FIRE (3) ---- */
  def({
    id: 'env:fire:ignition',
    element: 'fire',
    category: 'imprint',
    name: 'Surface Ignition',
    summary: 'Heats terrain, evaporates moisture, melts frost/snow and ignites combustible surfaces.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.temperature += 55 * a;
      c.moisture = clamp(c.moisture - 0.32 * a);
      c.snow = clamp(c.snow - 0.45 * a);
      c.ice = clamp(c.ice - 0.38 * a);
      c.burn = clamp(c.burn + (c.flammability > 0.02 ? 0.5 : 0.22) * a);
      c.scorch = clamp(c.scorch + 0.18 * a);
    },
    propagationHint: { heatBoost: 1.35, windBias: 1.2 },
    visualCue: '#ff7a3d'
  }),
  def({
    id: 'env:fire:steam-flash',
    element: 'fire',
    category: 'catalyst',
    name: 'Flash Steam Veil',
    summary: 'Fire striking wet ground flash-boils moisture into scalding steam obscurity.',
    condition: { channel: 'moisture', min: 0.3 },
    matches: (c) => c.moisture >= 0.3,
    apply: (c, a, ctx) => {
      const boiled = Math.min(c.moisture, 0.45 * a);
      c.moisture = clamp(c.moisture - boiled);
      c.temperature += 28 * a;
      c.obscurity = clamp(c.obscurity + 0.55 * boiled + 0.25 * a);
      addMod(c, 'steam-veil', ctx.tick, ctx.ticksFor(4), a);
    },
    propagationHint: { radiusScale: 1.35 },
    ucsmFeedback: { element: 'water', tag: 'steam', radiusScale: 1.25, intensityScale: 0.8 },
    visualCue: '#ffe0c4'
  }),
  def({
    id: 'env:fire:vitrification',
    element: 'fire',
    category: 'escalation',
    name: 'Molten Vitrification',
    summary: 'Superheated saturated ground vitrifies into brittle glowing slag with persistent ember heat.',
    condition: { channel: 'saturation', min: 0.72, temperatureMin: 160 },
    matches: (c) => c.saturation >= 0.72 || c.temperature >= 160,
    apply: (c, a, ctx) => {
      c.temperature = Math.max(c.temperature, 380);
      c.scorch = clamp(c.scorch + 0.45 * a);
      c.brittleness = clamp(c.brittleness + 0.35 * a);
      c.luminance = clamp(c.luminance + 0.35 * a);
      addMod(c, 'vitrified', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'fire', tag: 'magma', radiusScale: 0.9, intensityScale: 1.0 },
    visualCue: '#ff4818'
  }),

  /* ---- 2. FROST (3) ---- */
  def({
    id: 'env:frost:rime-deposit',
    element: 'frost',
    category: 'imprint',
    name: 'Rime Deposit',
    summary: 'Drops surface temperature, lays frost and snow, and damps active flames.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.temperature -= 38 * a;
      c.burn = clamp(c.burn - 0.65 * a);
      c.snow = clamp(c.snow + 0.22 * a);
      c.ice = clamp(c.ice + 0.2 * a);
    },
    propagationHint: { heatBoost: 1.15 },
    visualCue: '#9fe0ff'
  }),
  def({
    id: 'env:frost:black-ice-glaze',
    element: 'frost',
    category: 'catalyst',
    name: 'Black Ice Glaze',
    summary: 'Frost over wet surfaces freezes standing water into slick low-friction ice sheets.',
    condition: { channel: 'moisture', min: 0.22 },
    matches: (c) => c.moisture >= 0.22,
    apply: (c, a, ctx) => {
      const frozen = Math.min(c.moisture, 0.55 * a);
      c.ice = clamp(c.ice + 0.48 * a + frozen * 0.65);
      c.moisture = clamp(c.moisture - frozen * 0.5);
      c.temperature = Math.min(c.temperature, -12);
      c.brittleness = clamp(c.brittleness + 0.22 * a);
      addMod(c, 'black-ice', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'frost', tag: 'ice', radiusScale: 1.1, intensityScale: 0.85 },
    visualCue: '#ccf2ff'
  }),
  def({
    id: 'env:frost:permafrost-lock',
    element: 'frost',
    category: 'escalation',
    name: 'Permafrost Lock',
    summary: 'Deeply saturated cryo cells enter permafrost lock, spiking brittleness and halting regrowth.',
    condition: { channel: 'saturation', min: 0.7, temperatureMax: -15 },
    matches: (c) => c.saturation >= 0.7 || c.temperature <= -15,
    apply: (c, a, ctx) => {
      c.temperature = Math.min(c.temperature, -45);
      c.ice = clamp(c.ice + 0.5 * a);
      c.brittleness = clamp(c.brittleness + 0.45 * a);
      c.growth = clamp(c.growth - 0.3 * a);
      addMod(c, 'permafrost', ctx.tick, ctx.ticksFor(7), a);
    },
    ucsmFeedback: { element: 'frost', tag: 'permafrost', radiusScale: 1.0, intensityScale: 0.9 },
    visualCue: '#70cfff'
  }),

  /* ---- 3. STORM (3) ---- */
  def({
    id: 'env:storm:ground-charge',
    element: 'storm',
    category: 'imprint',
    name: 'Ground Charge',
    summary: 'Injects electrical potential into terrain, ionizing surface conductivity and sparking dry tinder.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.62 * a);
      c.temperature += 8 * a;
      c.luminance = clamp(c.luminance + 0.2 * a);
      if (c.flammability > 0.3 && c.charge > 0.45) c.burn = clamp(c.burn + 0.3 * a * c.flammability);
      addMod(c, 'ionized', ctx.tick, ctx.ticksFor(3), a);
    },
    propagationHint: { conductivityBoost: 1.4 },
    visualCue: '#8fb8ff'
  }),
  def({
    id: 'env:storm:conductive-arc-mesh',
    element: 'storm',
    category: 'catalyst',
    name: 'Conductive Arc Mesh',
    summary: 'Lightning hitting wet or metallic terrain amplifies electrical potential across connected conductive cells.',
    condition: { channel: 'conductivity', min: 0.36 },
    matches: (c) => c.conductivity >= 0.36 || c.moisture >= 0.3,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.55 * a + c.conductivity * 0.35);
      c.luminance = clamp(c.luminance + 0.35 * a);
      addMod(c, 'arc-mesh', ctx.tick, ctx.ticksFor(3.5), a);
    },
    propagationHint: { conductivityBoost: 2.0, radiusScale: 1.4 },
    ucsmFeedback: { element: 'storm', tag: 'static', radiusScale: 1.3, intensityScale: 1.0 },
    visualCue: '#58d0ff'
  }),
  def({
    id: 'env:storm:fulgurite-surge',
    element: 'storm',
    category: 'escalation',
    name: 'Fulgurite Surge',
    summary: 'Overcharged terrain discharges a high-voltage fulgurite surge that chars and magnetizes the ground.',
    condition: { channel: 'saturation', min: 0.72, chargeMin: 0.75 },
    matches: (c) => c.saturation >= 0.72 || c.charge >= 0.75,
    apply: (c, a, ctx) => {
      c.charge = 1;
      c.temperature += 75 * a;
      c.scorch = clamp(c.scorch + 0.32 * a);
      c.brittleness = clamp(c.brittleness + 0.25 * a);
      addMod(c, 'fulgurite', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'storm', tag: 'fulgurite', radiusScale: 1.2, intensityScale: 1.1 },
    visualCue: '#a6e4ff'
  }),

  /* ---- 4. WATER (3) ---- */
  def({
    id: 'env:water:drench',
    element: 'water',
    category: 'imprint',
    name: 'Surface Drench',
    summary: 'Saturates surface moisture, quenches flames, washes ash/scorch and raises electrical conductivity.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.moisture = clamp(c.moisture + 0.62 * a);
      c.burn = clamp(c.burn - 0.78 * a);
      c.scorch = clamp(c.scorch - 0.14 * a);
      c.temperature += (14 - c.temperature) * clamp(0.18 * a, 0, 0.5);
    },
    propagationHint: { moistureBoost: 1.3 },
    visualCue: '#3fa9ff'
  }),
  def({
    id: 'env:water:scalding-vapor',
    element: 'water',
    category: 'catalyst',
    name: 'Scalding Vapor Quench',
    summary: 'Water poured onto superheated or burning surfaces erupts into dense vapor and thermal shock.',
    condition: { channel: 'temperature', min: 80 },
    matches: (c) => c.temperature >= 80 || c.burn >= 0.25,
    apply: (c, a, ctx) => {
      c.burn = clamp(c.burn - 0.9 * a);
      c.temperature = Math.max(30, c.temperature - 95 * a);
      c.obscurity = clamp(c.obscurity + 0.55 * a);
      c.brittleness = clamp(c.brittleness + 0.2 * a);
      addMod(c, 'steam-veil', ctx.tick, ctx.ticksFor(4), a);
    },
    ucsmFeedback: { element: 'water', tag: 'steam', radiusScale: 1.3, intensityScale: 0.85 },
    visualCue: '#b5e3ff'
  }),
  def({
    id: 'env:water:flood-basin',
    element: 'water',
    category: 'escalation',
    name: 'Flood Basin',
    summary: 'Supersaturated moisture pools into a persistent conductive flood basin that dilutes toxins.',
    condition: { channel: 'saturation', min: 0.7, moistureMin: 0.82 },
    matches: (c) => c.saturation >= 0.7 || c.moisture >= 0.82,
    apply: (c, a, ctx) => {
      c.moisture = 1;
      c.contamination = clamp(c.contamination - 0.28 * a);
      c.snow = clamp(c.snow - 0.4 * a);
      addMod(c, 'flooded', ctx.tick, ctx.ticksFor(6), a);
    },
    propagationHint: { moistureBoost: 1.65 },
    ucsmFeedback: { element: 'water', tag: 'flood', radiusScale: 1.2, intensityScale: 0.9 },
    visualCue: '#1b85e5'
  }),

  /* ---- 5. EARTH (3) ---- */
  def({
    id: 'env:earth:compaction',
    element: 'earth',
    category: 'imprint',
    name: 'Lithic Compaction',
    summary: 'Reinforces terrain integrity, smothers embers and grounds loose electrical charge.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.integrity = clamp(c.integrity + 0.24 * a);
      c.charge = clamp(c.charge - 0.45 * a);
      c.burn = clamp(c.burn - 0.22 * a);
      c.snow = clamp(c.snow - 0.22 * a);
    },
    visualCue: '#d7a062'
  }),
  def({
    id: 'env:earth:quagmire',
    element: 'earth',
    category: 'catalyst',
    name: 'Saturated Quagmire',
    summary: 'Earth churned through drenched soil turns into clinging mud that slows movement and traps moisture.',
    condition: { channel: 'moisture', min: 0.35 },
    matches: (c) => c.moisture >= 0.35,
    apply: (c, a, ctx) => {
      c.moisture = clamp(c.moisture + 0.12 * a);
      c.obscurity = clamp(c.obscurity + 0.14 * a);
      addMod(c, 'mire', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'earth', tag: 'mire', radiusScale: 1.1, intensityScale: 0.8 },
    visualCue: '#8f6942'
  }),
  def({
    id: 'env:earth:tectonic-upheaval',
    element: 'earth',
    category: 'escalation',
    name: 'Tectonic Upheaval',
    summary: 'Saturated earth fractures and heaves bedrock, shattering brittle crust and burying contamination.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.25 * a);
      c.contamination = clamp(c.contamination - 0.3 * a);
      c.brittleness = clamp(c.brittleness + 0.25 * a);
      addMod(c, 'upheaval', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'earth', tag: 'tremor', radiusScale: 1.25, intensityScale: 0.95 },
    visualCue: '#b57b42'
  }),

  /* ---- 6. CRYSTAL (3) ---- */
  def({
    id: 'env:crystal:mineral-lattice',
    element: 'crystal',
    category: 'imprint',
    name: 'Mineral Lattice',
    summary: 'Seeds crystalline facets across the floor, raising brittleness and optical luminance.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.brittleness = clamp(c.brittleness + 0.38 * a);
      c.luminance = clamp(c.luminance + 0.16 * a);
      addMod(c, 'crystalline', ctx.tick, ctx.ticksFor(5), a);
    },
    visualCue: '#e7d4ff'
  }),
  def({
    id: 'env:crystal:prismatic-focus',
    element: 'crystal',
    category: 'catalyst',
    name: 'Prismatic Focus',
    summary: 'Crystal facets under bright light or high heat focus energy into radiant reflective hotspots.',
    condition: { channel: 'luminance', min: 0.65 },
    matches: (c) => c.luminance >= 0.65 || c.temperature >= 75,
    apply: (c, a, ctx) => {
      c.luminance = clamp(c.luminance + 0.42 * a);
      c.temperature += 18 * a;
      c.obscurity = clamp(c.obscurity - 0.35 * a);
      addMod(c, 'prismatic', ctx.tick, ctx.ticksFor(4.5), a);
    },
    ucsmFeedback: { element: 'crystal', tag: 'prism', radiusScale: 1.15, intensityScale: 0.85 },
    visualCue: '#f4e8ff'
  }),
  def({
    id: 'env:crystal:shatter-field',
    element: 'crystal',
    category: 'escalation',
    name: 'Shatter Field',
    summary: 'Over-crystallized ground fragments into jagged razor shards with maximal brittleness.',
    condition: { channel: 'saturation', min: 0.72, brittlenessMin: 0.6 },
    matches: (c) => c.saturation >= 0.72 || c.brittleness >= 0.6,
    apply: (c, a, ctx) => {
      c.brittleness = 1;
      c.integrity = clamp(c.integrity - 0.22 * a);
      addMod(c, 'shatter-bed', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'crystal', tag: 'shards', radiusScale: 1.1, intensityScale: 0.95 },
    visualCue: '#d4b3ff'
  }),

  /* ---- 7. WIND (3) ---- */
  def({
    id: 'env:wind:scour-draft',
    element: 'wind',
    category: 'imprint',
    name: 'Scour Draft',
    summary: 'Clears fog/obscurity, sweeps light snow, and accelerates moisture evaporation.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.obscurity = clamp(c.obscurity - 0.42 * a);
      c.snow = clamp(c.snow - 0.25 * a);
      c.moisture = clamp(c.moisture - 0.14 * a);
    },
    propagationHint: { windBias: 1.75 },
    visualCue: '#cfeee6'
  }),
  def({
    id: 'env:wind:firestorm-fan',
    element: 'wind',
    category: 'catalyst',
    name: 'Firestorm Fan',
    summary: 'High wind over burning ground super-oxygenates flames and whips heat downwind.',
    condition: { channel: 'burn', min: 0.15 },
    matches: (c) => c.burn >= 0.15 || c.contamination >= 0.3,
    apply: (c, a, ctx) => {
      if (c.burn >= 0.15) {
        c.burn = clamp(c.burn + 0.4 * a);
        c.temperature += 65 * a;
        addMod(c, 'firestorm-draft', ctx.tick, ctx.ticksFor(3.5), a);
      } else {
        c.obscurity = clamp(c.obscurity + 0.32 * a);
        addMod(c, 'miasma-draft', ctx.tick, ctx.ticksFor(4), a);
      }
    },
    propagationHint: { windBias: 2.2, radiusScale: 1.45 },
    ucsmFeedback: { element: 'wind', tag: 'firestorm', radiusScale: 1.35, intensityScale: 0.9 },
    visualCue: '#b6f7e4'
  }),
  def({
    id: 'env:wind:cyclone-scour',
    element: 'wind',
    category: 'escalation',
    name: 'Cyclone Scour',
    summary: 'Saturated vortex currents strip loose debris, snow, and standing moisture across the zone.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.snow = 0;
      c.moisture = clamp(c.moisture - 0.45 * a);
      c.obscurity = clamp(c.obscurity + 0.28 * a);
      addMod(c, 'cyclone-eye', ctx.tick, ctx.ticksFor(4), a);
    },
    ucsmFeedback: { element: 'wind', tag: 'squall', radiusScale: 1.35, intensityScale: 0.95 },
    visualCue: '#e0fff7'
  }),

  /* ---- 8. SOUND (3) ---- */
  def({
    id: 'env:sound:acoustic-tremor',
    element: 'sound',
    category: 'imprint',
    name: 'Acoustic Tremor',
    summary: 'Vibrates surface grains, increasing brittleness and loosening settled snow.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.brittleness = clamp(c.brittleness + 0.24 * a);
      c.snow = clamp(c.snow - 0.2 * a);
      c.obscurity = clamp(c.obscurity + 0.08 * a);
    },
    visualCue: '#f3ffe0'
  }),
  def({
    id: 'env:sound:harmonic-shatter',
    element: 'sound',
    category: 'catalyst',
    name: 'Harmonic Shatter',
    summary: 'Standing acoustic waves hitting brittle or icy terrain fracture integrity violently.',
    condition: { channel: 'brittleness', min: 0.28 },
    matches: (c) => c.brittleness >= 0.28 || c.ice >= 0.35,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.4 * a);
      c.ice = clamp(c.ice - 0.45 * a);
      c.brittleness = clamp(c.brittleness + 0.25 * a);
      addMod(c, 'fractured', ctx.tick, ctx.ticksFor(4), a);
    },
    ucsmFeedback: { element: 'sound', tag: 'fracture', radiusScale: 1.2, intensityScale: 0.95 },
    visualCue: '#e4ffad'
  }),
  def({
    id: 'env:sound:standing-resonance',
    element: 'sound',
    category: 'escalation',
    name: 'Standing Resonance',
    summary: 'Saturated acoustic cells sustain harmonic shock nodes that disrupt moisture and dust.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.brittleness = clamp(c.brittleness + 0.35 * a);
      c.integrity = clamp(c.integrity - 0.2 * a);
      addMod(c, 'resonance-node', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'sound', tag: 'tremor', radiusScale: 1.25, intensityScale: 0.9 },
    visualCue: '#ffffff'
  }),

  /* ---- 9. NATURE (3) ---- */
  def({
    id: 'env:nature:verdant-seeding',
    element: 'nature',
    category: 'imprint',
    name: 'Verdant Seeding',
    summary: 'Stimulates organic growth, restores surface integrity and increases combustible biomass.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.growth = clamp(c.growth + 0.45 * a);
      c.integrity = clamp(c.integrity + 0.16 * a);
      c.scorch = clamp(c.scorch - 0.2 * a);
    },
    visualCue: '#7fdc6a'
  }),
  def({
    id: 'env:nature:overgrowth-surge',
    element: 'nature',
    category: 'catalyst',
    name: 'Overgrowth Surge',
    summary: 'Nature meeting hydrated ground erupts into dense root cover that draws moisture and shields terrain.',
    condition: { channel: 'moisture', min: 0.28 },
    matches: (c) => c.moisture >= 0.28,
    apply: (c, a, ctx) => {
      c.growth = clamp(c.growth + 0.55 * a);
      c.moisture = clamp(c.moisture - 0.18 * a);
      c.integrity = clamp(c.integrity + 0.3 * a);
      addMod(c, 'overgrowth', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'nature', tag: 'overgrowth', radiusScale: 1.15, intensityScale: 0.85 },
    visualCue: '#4ad657'
  }),
  def({
    id: 'env:nature:primeval-canopy',
    element: 'nature',
    category: 'escalation',
    name: 'Primeval Canopy',
    summary: 'Saturated growth weaves a resilient primeval mat that gradually cleanses soil contamination.',
    condition: { channel: 'saturation', min: 0.72, growthMin: 0.75 },
    matches: (c) => c.saturation >= 0.72 || c.growth >= 0.75,
    apply: (c, a, ctx) => {
      c.growth = 1;
      c.contamination = clamp(c.contamination - 0.25 * a);
      c.obscurity = clamp(c.obscurity + 0.22 * a);
      addMod(c, 'canopy', ctx.tick, ctx.ticksFor(7), a);
    },
    ucsmFeedback: { element: 'nature', tag: 'bastion', radiusScale: 1.1, intensityScale: 0.9 },
    visualCue: '#2fb844'
  }),

  /* ---- 10. POISON (3) ---- */
  def({
    id: 'env:poison:toxic-seep',
    element: 'poison',
    category: 'imprint',
    name: 'Toxic Seep',
    summary: 'Deposits persistent toxin contamination into terrain pores and withers organic growth.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.contamination = clamp(c.contamination + 0.52 * a);
      c.contaminationKind = 'toxin';
      c.growth = clamp(c.growth - 0.24 * a);
      c.purity = clamp(c.purity - 0.35 * a);
    },
    propagationHint: { contaminationBoost: 1.35 },
    visualCue: '#a8f04a'
  }),
  def({
    id: 'env:poison:contaminated-runoff',
    element: 'poison',
    category: 'catalyst',
    name: 'Contaminated Runoff',
    summary: 'Toxins meeting wet ground dissolve into fast-spreading contaminated runoff.',
    condition: { channel: 'moisture', min: 0.25 },
    matches: (c) => c.moisture >= 0.25,
    apply: (c, a, ctx) => {
      c.contamination = clamp(c.contamination + 0.45 * a + c.moisture * 0.25);
      c.contaminationKind = 'toxin';
      c.obscurity = clamp(c.obscurity + 0.2 * a);
      addMod(c, 'toxic-runoff', ctx.tick, ctx.ticksFor(5.5), a);
    },
    propagationHint: { contaminationBoost: 1.9, radiusScale: 1.35 },
    ucsmFeedback: { element: 'poison', tag: 'tide', radiusScale: 1.25, intensityScale: 0.9 },
    visualCue: '#88db2c'
  }),
  def({
    id: 'env:poison:blight-bloom',
    element: 'poison',
    category: 'escalation',
    name: 'Blight Spore Bloom',
    summary: 'Saturated toxic ground mutates into self-seeding blight that corrodes terrain integrity.',
    condition: { channel: 'saturation', min: 0.72, contaminationMin: 0.7 },
    matches: (c) => c.saturation >= 0.72 || c.contamination >= 0.7,
    apply: (c, a, ctx) => {
      c.contamination = 1;
      c.contaminationKind = 'blight';
      c.integrity = clamp(c.integrity - 0.25 * a);
      c.obscurity = clamp(c.obscurity + 0.3 * a);
      addMod(c, 'blight-bloom', ctx.tick, ctx.ticksFor(7), a);
    },
    ucsmFeedback: { element: 'poison', tag: 'blight', radiusScale: 1.2, intensityScale: 1.0 },
    visualCue: '#6bbf1d'
  }),

  /* ---- 11. LIGHT (3) ---- */
  def({
    id: 'env:light:solar-illumination',
    element: 'light',
    category: 'imprint',
    name: 'Solar Illumination',
    summary: 'Floods ground with radiance, dispelling obscurity and gently warming chilled stone.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.luminance = clamp(c.luminance + 0.5 * a);
      c.obscurity = clamp(c.obscurity - 0.45 * a);
      c.temperature += 10 * a;
    },
    visualCue: '#ffe39a'
  }),
  def({
    id: 'env:light:photonic-bloom',
    element: 'light',
    category: 'catalyst',
    name: 'Photonic Bloom',
    summary: 'Intense radiance hitting obscured or growing terrain burns away haze and stimulates flora.',
    condition: { channel: 'obscurity', min: 0.25 },
    matches: (c) => c.obscurity >= 0.25 || c.growth >= 0.35,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity - 0.65 * a);
      c.growth = clamp(c.growth + 0.28 * a);
      c.luminance = 1;
      addMod(c, 'radiant', ctx.tick, ctx.ticksFor(4), a);
    },
    ucsmFeedback: { element: 'light', tag: 'dazzled', radiusScale: 1.1, intensityScale: 0.8 },
    visualCue: '#fff2c2'
  }),
  def({
    id: 'env:light:solar-scorch',
    element: 'light',
    category: 'escalation',
    name: 'Solar Meridian Scorch',
    summary: 'Saturated light concentrates into blinding solar heat that dries moisture and bleaches scorch.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.temperature += 55 * a;
      c.moisture = clamp(c.moisture - 0.38 * a);
      c.luminance = 1;
      addMod(c, 'solar-meridian', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'light', tag: 'solar', radiusScale: 1.15, intensityScale: 0.9 },
    visualCue: '#ffda66'
  }),

  /* ---- 12. HOLY (3) ---- */
  def({
    id: 'env:holy:consecration',
    element: 'holy',
    category: 'imprint',
    name: 'Ground Consecration',
    summary: 'Raises sanctity/purity, neutralizes contamination and calms uncontrolled flames.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.purity = clamp(c.purity + 0.55 * a);
      c.contamination = clamp(c.contamination - 0.55 * a);
      c.burn = clamp(c.burn - 0.18 * a);
      c.luminance = clamp(c.luminance + 0.24 * a);
    },
    visualCue: '#fff6d0'
  }),
  def({
    id: 'env:holy:purifying-wave',
    element: 'holy',
    category: 'catalyst',
    name: 'Purifying Wave',
    summary: 'Holy power contacting contaminated or darkened ground triggers a cleansing purge wave.',
    condition: { channel: 'contamination', min: 0.2 },
    matches: (c) => c.contamination >= 0.2 || c.obscurity >= 0.35,
    apply: (c, a, ctx) => {
      c.contamination = 0;
      c.contaminationKind = 'none';
      c.obscurity = clamp(c.obscurity - 0.6 * a);
      c.purity = 1;
      addMod(c, 'sanctified', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'holy', tag: 'sanctuary', radiusScale: 1.2, intensityScale: 0.9 },
    visualCue: '#fffbe6'
  }),
  def({
    id: 'env:holy:sanctuary-seal',
    element: 'holy',
    category: 'escalation',
    name: 'Sanctuary Seal',
    summary: 'Saturated consecrated terrain stabilizes temperature and integrity into an incorruptible sanctuary.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.purity = 1;
      c.contamination = 0;
      c.contaminationKind = 'none';
      c.integrity = clamp(c.integrity + 0.35 * a);
      addMod(c, 'sanctuary-seal', ctx.tick, ctx.ticksFor(7), a);
    },
    ucsmFeedback: { element: 'holy', tag: 'sanctuary', radiusScale: 1.25, intensityScale: 1.0 },
    visualCue: '#ffe999'
  }),

  /* ---- 13. COSMIC (3) ---- */
  def({
    id: 'env:cosmic:astral-fallout',
    element: 'cosmic',
    category: 'imprint',
    name: 'Astral Fallout',
    summary: 'Imprints faint astral radiation and elevated surface conductivity across the impact zone.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.luminance = clamp(c.luminance + 0.22 * a);
      c.charge = clamp(c.charge + 0.16 * a);
      c.contamination = clamp(c.contamination + 0.12 * a);
      if (c.contaminationKind === 'none' && c.contamination > 0.05) c.contaminationKind = 'radiation';
      addMod(c, 'astral', ctx.tick, ctx.ticksFor(4.5), a);
    },
    visualCue: '#b48cff'
  }),
  def({
    id: 'env:cosmic:stellar-ionization',
    element: 'cosmic',
    category: 'catalyst',
    name: 'Stellar Ionization',
    summary: 'Cosmic fallout meeting energized or chilled surfaces ionizes the zone into glowing plasma trails.',
    condition: { channel: 'charge', min: 0.2 },
    matches: (c) => c.charge >= 0.2 || c.temperature <= 0,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.35 * a);
      c.luminance = clamp(c.luminance + 0.38 * a);
      addMod(c, 'ionized', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'cosmic', tag: 'starmarked', radiusScale: 1.15, intensityScale: 0.85 },
    visualCue: '#cdaeff'
  }),
  def({
    id: 'env:cosmic:constellation-scar',
    element: 'cosmic',
    category: 'escalation',
    name: 'Constellation Scar',
    summary: 'Saturated cosmic cells etch luminous stellar lines that couple temperature extremes and charge.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.luminance = 1;
      c.charge = clamp(c.charge + 0.4 * a);
      addMod(c, 'constellation', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'cosmic', tag: 'orbit', radiusScale: 1.2, intensityScale: 0.95 },
    visualCue: '#9b6dff'
  }),

  /* ---- 14. GRAVITY (3) ---- */
  def({
    id: 'env:gravity:mass-compression',
    element: 'gravity',
    category: 'imprint',
    name: 'Mass Compression',
    summary: 'Compresses snow/ground, increases friction drag and leaves a heavy gravitic well.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.snow = clamp(c.snow - 0.3 * a);
      c.integrity = clamp(c.integrity - 0.12 * a);
      addMod(c, 'heavy', ctx.tick, ctx.ticksFor(4.5), a);
    },
    visualCue: '#d9cfc2'
  }),
  def({
    id: 'env:gravity:crush-collapse',
    element: 'gravity',
    category: 'catalyst',
    name: 'Crush Collapse',
    summary: 'Gravity pressing brittle or flooded ground shatters crust and pulls moisture inward.',
    condition: { channel: 'brittleness', min: 0.25 },
    matches: (c) => c.brittleness >= 0.25 || c.moisture >= 0.45,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.38 * a);
      c.brittleness = clamp(c.brittleness + 0.2 * a);
      addMod(c, 'gravitic-crater', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'gravity', tag: 'undertow', radiusScale: 1.15, intensityScale: 0.9 },
    visualCue: '#bfb2a0'
  }),
  def({
    id: 'env:gravity:singularity-well',
    element: 'gravity',
    category: 'escalation',
    name: 'Singularity Well',
    summary: 'Saturated gravitic terrain forms a dense depression that locks moisture, debris, and charge.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.3 * a);
      c.obscurity = clamp(c.obscurity + 0.24 * a);
      addMod(c, 'singularity', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'gravity', tag: 'heavy', radiusScale: 1.2, intensityScale: 1.0 },
    visualCue: '#9e8f7c'
  }),

  /* ---- 15. SHADOW (3) ---- */
  def({
    id: 'env:shadow:umbral-shroud',
    element: 'shadow',
    category: 'imprint',
    name: 'Umbral Shroud',
    summary: 'Drains local luminance, cools the surface slightly and raises visual obscurity.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a) => {
      c.obscurity = clamp(c.obscurity + 0.52 * a);
      c.luminance = clamp(c.luminance - 0.38 * a);
      c.temperature -= 6 * a;
    },
    visualCue: '#8a6cff'
  }),
  def({
    id: 'env:shadow:eclipse-chill',
    element: 'shadow',
    category: 'catalyst',
    name: 'Eclipse Chill',
    summary: 'Shadow engulfing wet or chilled terrain chills condensation into clinging dark mist.',
    condition: { channel: 'moisture', min: 0.25 },
    matches: (c) => c.moisture >= 0.25 || c.temperature <= 5,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity + 0.42 * a);
      c.temperature -= 14 * a;
      c.luminance = clamp(c.luminance - 0.3 * a);
      addMod(c, 'umbral-mist', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'shadow', tag: 'theatre', radiusScale: 1.2, intensityScale: 0.85 },
    visualCue: '#6649d6'
  }),
  def({
    id: 'env:shadow:endless-dusk',
    element: 'shadow',
    category: 'escalation',
    name: 'Endless Dusk',
    summary: 'Saturated shadow blankets the area in deep darkness that sustains chilling gloom.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.obscurity = 1;
      c.luminance = 0;
      addMod(c, 'endless-dusk', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'shadow', tag: 'obscured', radiusScale: 1.25, intensityScale: 0.9 },
    visualCue: '#472eb0'
  }),

  /* ---- 16. VOID (3) ---- */
  def({
    id: 'env:void:null-imprint',
    element: 'void',
    category: 'imprint',
    name: 'Null Imprint',
    summary: 'Strips charge, flames and growth while seeding void contamination and suppression.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge - 0.5 * a);
      c.burn = clamp(c.burn - 0.45 * a);
      c.contamination = clamp(c.contamination + 0.24 * a);
      c.contaminationKind = 'void';
      addMod(c, 'suppression', ctx.tick, ctx.ticksFor(4), a);
    },
    visualCue: '#6a5cff'
  }),
  def({
    id: 'env:void:entropic-drain',
    element: 'void',
    category: 'catalyst',
    name: 'Entropic Drain',
    summary: 'Void colliding with high-energy channels siphons heat, charge, and active modifiers.',
    condition: { channel: 'saturation', min: 0.35 },
    matches: (c) => c.saturation >= 0.35 || c.charge >= 0.3 || c.burn >= 0.25,
    apply: (c, a, ctx) => {
      c.charge = 0;
      c.burn = 0;
      c.temperature += (10 - c.temperature) * clamp(0.45 * a, 0, 0.8);
      c.contamination = clamp(c.contamination + 0.35 * a);
      c.contaminationKind = 'void';
      addMod(c, 'entropic-drain', ctx.tick, ctx.ticksFor(4.5), a);
    },
    ucsmFeedback: { element: 'void', tag: 'abyss', radiusScale: 1.1, intensityScale: 0.9 },
    visualCue: '#4c38e8'
  }),
  def({
    id: 'env:void:hollow-excision',
    element: 'void',
    category: 'escalation',
    name: 'Hollow Excision',
    summary: 'Saturated void hollows out terrain saturation and leaves a lingering null scar.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.luminance = 0;
      c.obscurity = clamp(c.obscurity + 0.5 * a);
      c.contamination = clamp(c.contamination + 0.5 * a);
      c.contaminationKind = 'void';
      addMod(c, 'null-scar', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'void', tag: 'abyss', radiusScale: 1.15, intensityScale: 1.0 },
    visualCue: '#321fb8'
  }),

  /* ---- 17. BLOOD (3) ---- */
  def({
    id: 'env:blood:crimson-stain',
    element: 'blood',
    category: 'imprint',
    name: 'Crimson Stain',
    summary: 'Wets terrain with conductive vital fluid, raising moisture, conductivity and blood contamination.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.moisture = clamp(c.moisture + 0.28 * a);
      c.contamination = clamp(c.contamination + 0.26 * a);
      c.contaminationKind = 'blood';
      addMod(c, 'vital', ctx.tick, ctx.ticksFor(4), a);
    },
    visualCue: '#ff3a55'
  }),
  def({
    id: 'env:blood:sanguine-conduit',
    element: 'blood',
    category: 'catalyst',
    name: 'Sanguine Conduit',
    summary: 'Blood over hydrated or overgrown terrain bonds into a conductive organic crimson network.',
    condition: { channel: 'moisture', min: 0.3 },
    matches: (c) => c.moisture >= 0.3 || c.growth >= 0.35,
    apply: (c, a, ctx) => {
      c.growth = clamp(c.growth + 0.22 * a);
      c.contamination = clamp(c.contamination + 0.32 * a);
      c.contaminationKind = 'blood';
      addMod(c, 'sanguine-conduit', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'blood', tag: 'vital', radiusScale: 1.15, intensityScale: 0.85 },
    visualCue: '#d91e3a'
  }),
  def({
    id: 'env:blood:crimson-biome',
    element: 'blood',
    category: 'escalation',
    name: 'Crimson Saturation',
    summary: 'Saturated blood terrain warms and pulses with vital contamination that resists natural decay.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.temperature += 14 * a;
      c.moisture = clamp(c.moisture + 0.3 * a);
      c.contamination = clamp(c.contamination + 0.45 * a);
      c.contaminationKind = 'blood';
      addMod(c, 'crimson-biome', ctx.tick, ctx.ticksFor(6.5), a);
    },
    ucsmFeedback: { element: 'blood', tag: 'bleeding', radiusScale: 1.2, intensityScale: 0.95 },
    visualCue: '#a60d26'
  }),

  /* ---- 18. ARCANE (3) ---- */
  def({
    id: 'env:arcane:leyline-inscription',
    element: 'arcane',
    category: 'imprint',
    name: 'Leyline Inscription',
    summary: 'Inscribes conductive arcane runes onto the floor, lifting luminance and amplifying state coupling.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.luminance = clamp(c.luminance + 0.25 * a);
      c.charge = clamp(c.charge + 0.14 * a);
      addMod(c, 'inscribed', ctx.tick, ctx.ticksFor(5), a);
    },
    visualCue: '#7c8cff'
  }),
  def({
    id: 'env:arcane:resonant-amplifier',
    element: 'arcane',
    category: 'catalyst',
    name: 'Resonant Amplifier',
    summary: 'Arcane runes laid onto any already-imprinted cell amplify its dominant channel.',
    condition: { channel: 'saturation', min: 0.25 },
    matches: (c) => c.saturation >= 0.25 || c.dominantElement !== null,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.22 * a);
      c.luminance = clamp(c.luminance + 0.3 * a);
      if (c.burn > 0.1) c.burn = clamp(c.burn + 0.2 * a);
      if (c.ice > 0.1) c.ice = clamp(c.ice + 0.2 * a);
      addMod(c, 'amplified', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'arcane', tag: 'amplified', radiusScale: 1.15, intensityScale: 0.9 },
    visualCue: '#a0adff'
  }),
  def({
    id: 'env:arcane:leyline-dominion',
    element: 'arcane',
    category: 'escalation',
    name: 'Leyline Dominion',
    summary: 'Saturated arcane inscriptions stabilize an energized leyline node across neighboring cells.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.35 * a);
      c.luminance = 1;
      addMod(c, 'leyline-node', ctx.tick, ctx.ticksFor(7), a);
    },
    propagationHint: { conductivityBoost: 1.5 },
    ucsmFeedback: { element: 'arcane', tag: 'inscribed', radiusScale: 1.25, intensityScale: 0.95 },
    visualCue: '#596eff'
  }),

  /* ---- 19. ILLUSION (3) ---- */
  def({
    id: 'env:illusion:mirage-film',
    element: 'illusion',
    category: 'imprint',
    name: 'Mirage Film',
    summary: 'Wraps terrain in refractive optical distortion without altering solid physical integrity.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity + 0.24 * a);
      c.luminance = clamp(c.luminance + 0.12 * a);
      addMod(c, 'perception', ctx.tick, ctx.ticksFor(4), a);
    },
    visualCue: '#ff9ad8'
  }),
  def({
    id: 'env:illusion:heat-mirage',
    element: 'illusion',
    category: 'catalyst',
    name: 'Heat Shimmer Mirage',
    summary: 'Illusion cast over hot or misted ground bends light into disorienting mirage corridors.',
    condition: { channel: 'temperature', min: 40 },
    matches: (c) => c.temperature >= 40 || c.obscurity >= 0.3,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity + 0.4 * a);
      addMod(c, 'mirage', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'illusion', tag: 'mirage', radiusScale: 1.2, intensityScale: 0.8 },
    visualCue: '#ffc2e8'
  }),
  def({
    id: 'env:illusion:unreliable-terrain',
    element: 'illusion',
    category: 'escalation',
    name: 'Unreliable Terrain',
    summary: 'Saturated illusion masks underlying hazard readouts with prismatic false silhouettes.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity + 0.55 * a);
      addMod(c, 'phantasm', ctx.tick, ctx.ticksFor(5.5), a);
    },
    ucsmFeedback: { element: 'illusion', tag: 'deceived', radiusScale: 1.2, intensityScale: 0.85 },
    visualCue: '#f06ec2'
  }),

  /* ---- 20. TIME (3) ---- */
  def({
    id: 'env:time:stasis-imprint',
    element: 'time',
    category: 'imprint',
    name: 'Temporal Stasis',
    summary: 'Slows local state decay and holds active environmental modifiers in temporal suspension.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      addMod(c, 'delayed', ctx.tick, ctx.ticksFor(5), a);
      // Extend existing modifiers slightly to express temporal dilation.
      for (const m of c.modifiers) m.expires += Math.round(ctx.ticksFor(1.5 * a));
    },
    visualCue: '#ffd38a'
  }),
  def({
    id: 'env:time:chronal-freeze',
    element: 'time',
    category: 'catalyst',
    name: 'Chronal Suspension',
    summary: 'Time striking active burning, charged, or icy ground locks its peak state against decay.',
    condition: { channel: 'burn', min: 0.2 },
    matches: (c) => c.burn >= 0.2 || c.charge >= 0.35 || c.ice >= 0.35,
    apply: (c, a, ctx) => {
      addMod(c, 'stasis-lock', ctx.tick, ctx.ticksFor(6), a);
      c.luminance = clamp(c.luminance + 0.18 * a);
    },
    ucsmFeedback: { element: 'time', tag: 'delayed', radiusScale: 1.15, intensityScale: 0.85 },
    visualCue: '#ffe5b8'
  }),
  def({
    id: 'env:time:epoch-hysteresis',
    element: 'time',
    category: 'escalation',
    name: 'Epoch Hysteresis',
    summary: 'Saturated temporal ground echoes prior state transitions and resists rapid thermal drift.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      addMod(c, 'hysteresis', ctx.tick, ctx.ticksFor(7), a);
      c.integrity = clamp(c.integrity + 0.2 * a);
    },
    ucsmFeedback: { element: 'time', tag: 'echoing', radiusScale: 1.2, intensityScale: 0.9 },
    visualCue: '#ffb94d'
  }),

  /* ---- 21. MOTION (3) ---- */
  def({
    id: 'env:motion:kinetic-track',
    element: 'motion',
    category: 'imprint',
    name: 'Kinetic Track',
    summary: 'Polishes a high-velocity slipstream over terrain, lowering friction drag and clearing dust.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.snow = clamp(c.snow - 0.22 * a);
      c.obscurity = clamp(c.obscurity - 0.2 * a);
      addMod(c, 'kinetic', ctx.tick, ctx.ticksFor(4), a);
    },
    visualCue: '#ffb088'
  }),
  def({
    id: 'env:motion:slipstream-surge',
    element: 'motion',
    category: 'catalyst',
    name: 'Slipstream Surge',
    summary: 'Motion across slick ice or wet floors amplifies momentum and kicks up directional spray.',
    condition: { channel: 'ice', min: 0.2 },
    matches: (c) => c.ice >= 0.2 || c.moisture >= 0.4,
    apply: (c, a, ctx) => {
      c.obscurity = clamp(c.obscurity + 0.18 * a);
      addMod(c, 'slipstream', ctx.tick, ctx.ticksFor(4.5), a);
    },
    ucsmFeedback: { element: 'motion', tag: 'momentum', radiusScale: 1.2, intensityScale: 0.85 },
    visualCue: '#ffc9ad'
  }),
  def({
    id: 'env:motion:vector-corridor',
    element: 'motion',
    category: 'escalation',
    name: 'Vector Corridor',
    summary: 'Saturated kinetic cells create a sustained momentum lane that sweeps debris downwind.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.snow = 0;
      addMod(c, 'vector-lane', ctx.tick, ctx.ticksFor(5.5), a);
    },
    propagationHint: { windBias: 1.6 },
    ucsmFeedback: { element: 'motion', tag: 'momentum', radiusScale: 1.25, intensityScale: 0.9 },
    visualCue: '#ff8a52'
  }),

  /* ---- 22. TECH (3) ---- */
  def({
    id: 'env:tech:sensor-grid',
    element: 'tech',
    category: 'imprint',
    name: 'Sensor Grid Deployment',
    summary: 'Seeds conductive micro-relays into the ground, elevating electrical conductivity and charge.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.24 * a);
      c.luminance = clamp(c.luminance + 0.14 * a);
      addMod(c, 'device', ctx.tick, ctx.ticksFor(5.5), a);
    },
    propagationHint: { conductivityBoost: 1.35 },
    visualCue: '#7ff0ff'
  }),
  def({
    id: 'env:tech:grid-overload',
    element: 'tech',
    category: 'catalyst',
    name: 'Grid Overload',
    summary: 'Tech relays hitting charged or drenched surfaces short-circuit into a wide electrostatic pulse.',
    condition: { channel: 'charge', min: 0.25 },
    matches: (c) => c.charge >= 0.25 || c.moisture >= 0.45,
    apply: (c, a, ctx) => {
      c.charge = clamp(c.charge + 0.48 * a);
      c.temperature += 28 * a;
      c.scorch = clamp(c.scorch + 0.18 * a);
      addMod(c, 'overload', ctx.tick, ctx.ticksFor(4.5), a);
    },
    propagationHint: { conductivityBoost: 1.85 },
    ucsmFeedback: { element: 'tech', tag: 'shorted', radiusScale: 1.25, intensityScale: 0.95 },
    visualCue: '#4ce6ff'
  }),
  def({
    id: 'env:tech:nanoforge-mesh',
    element: 'tech',
    category: 'escalation',
    name: 'Nanoforge Mesh',
    summary: 'Saturated tech nodes knit a self-repairing conductive lattice that purges organic blight.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity + 0.35 * a);
      c.contamination = clamp(c.contamination - 0.3 * a);
      c.charge = clamp(c.charge + 0.3 * a);
      addMod(c, 'nanoforge', ctx.tick, ctx.ticksFor(6.5), a);
    },
    ucsmFeedback: { element: 'tech', tag: 'tagged', radiusScale: 1.2, intensityScale: 0.95 },
    visualCue: '#00d9ff'
  }),

  /* ---- 23. FORCE (3) ---- */
  def({
    id: 'env:force:kinetic-impact',
    element: 'force',
    category: 'imprint',
    name: 'Concussive Imprint',
    summary: 'Deforms surface integrity, compacts snow and leaves a reactive barrier field.',
    condition: { kind: 'always' },
    matches: () => true,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.32 * a);
      c.snow = clamp(c.snow - 0.35 * a);
      addMod(c, 'barrier', ctx.tick, ctx.ticksFor(4), a);
    },
    visualCue: '#ffd1a3'
  }),
  def({
    id: 'env:force:splinter-shock',
    element: 'force',
    category: 'catalyst',
    name: 'Splinter Shockwave',
    summary: 'Force striking brittle, frozen or vitrified ground shatters the surface and clears ice.',
    condition: { channel: 'brittleness', min: 0.22 },
    matches: (c) => c.brittleness >= 0.22 || c.ice >= 0.3,
    apply: (c, a, ctx) => {
      c.integrity = clamp(c.integrity - 0.45 * a);
      c.ice = clamp(c.ice - 0.55 * a);
      c.obscurity = clamp(c.obscurity + 0.22 * a);
      addMod(c, 'cratered', ctx.tick, ctx.ticksFor(5), a);
    },
    ucsmFeedback: { element: 'force', tag: 'fractured', radiusScale: 1.2, intensityScale: 0.95 },
    visualCue: '#ffbe7d'
  }),
  def({
    id: 'env:force:bastion-crater',
    element: 'force',
    category: 'escalation',
    name: 'Bastion Shock Crater',
    summary: 'Saturated concussive impacts carve a reinforced shock ring that dissipates flames and mists.',
    condition: { channel: 'saturation', min: 0.72 },
    matches: (c) => c.saturation >= 0.72,
    apply: (c, a, ctx) => {
      c.burn = clamp(c.burn - 0.5 * a);
      c.obscurity = clamp(c.obscurity - 0.4 * a);
      c.integrity = clamp(c.integrity - 0.35 * a);
      addMod(c, 'bastion-crater', ctx.tick, ctx.ticksFor(6), a);
    },
    ucsmFeedback: { element: 'force', tag: 'barrier', radiusScale: 1.25, intensityScale: 1.0 },
    visualCue: '#ffa954'
  })
]);

if (ENVIRONMENTAL_INTERACTIONS.length !== INTERACTION_COUNT) {
  throw new Error(`Expected ${INTERACTION_COUNT} environmental interactions, got ${ENVIRONMENTAL_INTERACTIONS.length}`);
}

export const INTERACTION_BY_ID = Object.freeze(
  Object.fromEntries(ENVIRONMENTAL_INTERACTIONS.map((item) => [item.id, item]))
);

export const INTERACTIONS_BY_ELEMENT = Object.freeze(
  Object.fromEntries(
    ELEMENT_IDS.map((el) => [
      el,
      Object.freeze(ENVIRONMENTAL_INTERACTIONS.filter((item) => item.element === el))
    ])
  )
);

/**
 * Evaluate which of an element's 3 environmental interactions trigger on `cell`.
 * Deterministic order: [imprint, catalyst, escalation].
 */
export function evaluateInteractions(element, cell, impact = null, ambient = null) {
  const defs = INTERACTIONS_BY_ELEMENT[element];
  if (!defs) return [];
  const triggered = [];
  for (const item of defs) {
    if (item.matches(cell, impact, ambient)) triggered.push(item);
  }
  return triggered;
}
