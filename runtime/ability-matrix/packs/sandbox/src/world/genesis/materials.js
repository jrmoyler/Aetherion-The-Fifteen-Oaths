/**
 * Project Genesis — Surface Materials, Biome Climate Catalog & Deterministic Primitives.
 *
 * Pure JS, zero Three.js/DOM dependencies. Base materials and biome defaults
 * maintain 1:1 field compatibility with Biome Triad's `biome-surface-state@1`
 * while adding physical thermal conductivity, moisture retention and arena defaults.
 */

export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));

/** Quantise to the millimetre / 1e-3 for deterministic cross-platform math. */
export const snap3 = (n) => Math.round(n * 1000) / 1000;

/** Deterministic 0..1 PRNG hash of four 32-bit integers (no Math.random). */
export function hashU(a, b, c, d) {
  let h =
    Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^
    Math.imul((b + 0x632be5ab) | 0, 0xc2b2ae35) ^
    Math.imul((c + 0x7f4a7c15) | 0, 0x27d4eb2f) ^
    Math.imul((d + 0x165667b1) | 0, 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Canonical full-precision rendering of a number (never rounded; -0 normalises to 0). */
export function canonicalNumber(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return String(n);
  return Object.is(n, -0) ? '0' : String(n);
}

/**
 * Deterministic canonical serialization: object keys sorted, array order
 * preserved, numbers at full double precision. Two states serialize identically
 * only when every serialized value is bit-identical.
 */
export function canonicalStringify(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') return canonicalNumber(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return `[${value.map((v) => canonicalStringify(v)).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(String(value));
}

/** Deterministic FNV-1a 32-bit hash returning an 8-char hex digest. */
export function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * 15 base surface materials aligned with Biome Triad (`extensions/surface-state/src/materials.mjs`).
 * Additional `thermalConductivity` and `contaminationRetention` govern Genesis propagation.
 */
export const BASE_MATERIALS = Object.freeze({
  soil: Object.freeze({ porosity: 0.7, permeability: 0.65, flammability: 0.12, conductivity: 0.16, hardness: 0.3, friction: 0.85, thermalCapacity: 0.65, thermalConductivity: 0.32, contaminationRetention: 0.72 }),
  sand: Object.freeze({ porosity: 0.85, permeability: 0.8, flammability: 0, conductivity: 0.07, hardness: 0.3, friction: 0.68, thermalCapacity: 0.43, thermalConductivity: 0.25, contaminationRetention: 0.45 }),
  stone: Object.freeze({ porosity: 0.12, permeability: 0.05, flammability: 0, conductivity: 0.09, hardness: 0.95, friction: 0.86, thermalCapacity: 0.74, thermalConductivity: 0.48, contaminationRetention: 0.3 }),
  basalt: Object.freeze({ porosity: 0.08, permeability: 0.03, flammability: 0, conductivity: 0.11, hardness: 0.95, friction: 0.88, thermalCapacity: 0.8, thermalConductivity: 0.52, contaminationRetention: 0.28 }),
  crystal: Object.freeze({ porosity: 0, permeability: 0, flammability: 0, conductivity: 0.21, hardness: 0.83, friction: 0.6, thermalCapacity: 0.41, thermalConductivity: 0.65, contaminationRetention: 0.18 }),
  wood: Object.freeze({ porosity: 0.65, permeability: 0.35, flammability: 0.9, conductivity: 0.03, hardness: 0.48, friction: 0.76, thermalCapacity: 0.42, thermalConductivity: 0.16, contaminationRetention: 0.68 }),
  vegetation: Object.freeze({ porosity: 0.55, permeability: 0.6, flammability: 0.76, conductivity: 0.13, hardness: 0.13, friction: 0.8, thermalCapacity: 0.5, thermalConductivity: 0.22, contaminationRetention: 0.85 }),
  water: Object.freeze({ porosity: 0, permeability: 1, flammability: 0, conductivity: 0.56, hardness: 0, friction: 0.24, thermalCapacity: 1, thermalConductivity: 0.62, contaminationRetention: 0.9 }),
  ice: Object.freeze({ porosity: 0.03, permeability: 0.02, flammability: 0, conductivity: 0.09, hardness: 0.7, friction: 0.09, thermalCapacity: 0.52, thermalConductivity: 0.58, contaminationRetention: 0.25 }),
  snow: Object.freeze({ porosity: 0.85, permeability: 0.62, flammability: 0, conductivity: 0.06, hardness: 0.1, friction: 0.46, thermalCapacity: 0.45, thermalConductivity: 0.18, contaminationRetention: 0.4 }),
  metal: Object.freeze({ porosity: 0, permeability: 0, flammability: 0, conductivity: 0.97, hardness: 0.88, friction: 0.57, thermalCapacity: 0.65, thermalConductivity: 0.95, contaminationRetention: 0.15 }),
  marble: Object.freeze({ porosity: 0.13, permeability: 0.05, flammability: 0, conductivity: 0.1, hardness: 0.8, friction: 0.76, thermalCapacity: 0.68, thermalConductivity: 0.5, contaminationRetention: 0.22 }),
  masonry: Object.freeze({ porosity: 0.32, permeability: 0.18, flammability: 0, conductivity: 0.09, hardness: 0.7, friction: 0.82, thermalCapacity: 0.72, thermalConductivity: 0.42, contaminationRetention: 0.36 }),
  ash: Object.freeze({ porosity: 0.85, permeability: 0.7, flammability: 0, conductivity: 0.06, hardness: 0.12, friction: 0.66, thermalCapacity: 0.36, thermalConductivity: 0.14, contaminationRetention: 0.78 }),
  organic: Object.freeze({ porosity: 0.68, permeability: 0.5, flammability: 0.55, conductivity: 0.19, hardness: 0.17, friction: 0.76, thermalCapacity: 0.7, thermalConductivity: 0.28, contaminationRetention: 0.88 })
});

export const MATERIAL_IDS = Object.freeze(Object.keys(BASE_MATERIALS));

export function resolveMaterial(name, overrides = {}) {
  const base = BASE_MATERIALS[name];
  if (!base) throw new Error(`Unknown surface material: "${name}"`);
  return { ...base, ...overrides, id: name };
}

/**
 * All 17 Biome Triad worlds + Ability Matrix's native `arena` stage.
 * Climate scalars govern ambient equilibrium temperature (°C), precipitation,
 * humidity, prevailing wind [wx, wz] (m/s) and light (0..1).
 */
export const BIOME_PRESETS = Object.freeze({
  arena: Object.freeze({
    id: 'arena',
    label: 'Cathedral Arena',
    defaultMaterial: 'stone',
    climate: Object.freeze({ temperature: 18, precipitation: 0, humidity: 0.45, wind: [0.5, 0], light: 0.85 })
  }),
  amazon: Object.freeze({
    id: 'amazon',
    label: 'Amazon Rainforest',
    defaultMaterial: 'soil',
    climate: Object.freeze({ temperature: 29, precipitation: 0.35, humidity: 0.88, wind: [1.5, 0.8], light: 0.78 })
  }),
  sea: Object.freeze({
    id: 'sea',
    label: 'Tropical Sea Islands',
    defaultMaterial: 'sand',
    climate: Object.freeze({ temperature: 27, precipitation: 0.1, humidity: 0.78, wind: [4.2, -1.5], light: 0.95 })
  }),
  egypt: Object.freeze({
    id: 'egypt',
    label: 'Ancient Egypt',
    defaultMaterial: 'sand',
    climate: Object.freeze({ temperature: 39, precipitation: 0, humidity: 0.14, wind: [3.4, 1.2], light: 1.0 })
  }),
  arctic: Object.freeze({
    id: 'arctic',
    label: 'Arctic Archipelago',
    defaultMaterial: 'snow',
    climate: Object.freeze({ temperature: -16, precipitation: 0.25, humidity: 0.55, wind: [5.0, -2.0], light: 0.72 })
  }),
  volcano: Object.freeze({
    id: 'volcano',
    label: 'Volcanic Valley',
    defaultMaterial: 'basalt',
    climate: Object.freeze({ temperature: 58, precipitation: 0, humidity: 0.12, wind: [2.8, 2.2], light: 0.65 })
  }),
  haven: Object.freeze({
    id: 'haven',
    label: 'Divine Haven',
    defaultMaterial: 'marble',
    climate: Object.freeze({ temperature: 21, precipitation: 0, humidity: 0.52, wind: [2.2, 0.4], light: 1.0 })
  }),
  forest: Object.freeze({
    id: 'forest',
    label: 'Ancient Forest',
    defaultMaterial: 'organic',
    climate: Object.freeze({ temperature: 16, precipitation: 0.12, humidity: 0.68, wind: [1.8, -0.6], light: 0.74 })
  }),
  taiga: Object.freeze({
    id: 'taiga',
    label: 'Boreal Taiga',
    defaultMaterial: 'snow',
    climate: Object.freeze({ temperature: -7, precipitation: 0.2, humidity: 0.6, wind: [3.2, 1.1], light: 0.68 })
  }),
  savanna: Object.freeze({
    id: 'savanna',
    label: 'Savanna Grasslands',
    defaultMaterial: 'vegetation',
    climate: Object.freeze({ temperature: 34, precipitation: 0, humidity: 0.22, wind: [4.6, 0.9], light: 0.96 })
  }),
  canyon: Object.freeze({
    id: 'canyon',
    label: 'Canyon & Badlands',
    defaultMaterial: 'sand',
    climate: Object.freeze({ temperature: 36, precipitation: 0, humidity: 0.16, wind: [5.4, -1.8], light: 0.94 })
  }),
  alpine: Object.freeze({
    id: 'alpine',
    label: 'Alpine Highlands',
    defaultMaterial: 'stone',
    climate: Object.freeze({ temperature: 2, precipitation: 0.18, humidity: 0.58, wind: [6.0, 1.4], light: 0.88 })
  }),
  marsh: Object.freeze({
    id: 'marsh',
    label: 'Fog-Bound Marsh',
    defaultMaterial: 'organic',
    climate: Object.freeze({ temperature: 19, precipitation: 0.42, humidity: 0.94, wind: [0.9, 0.5], light: 0.52 })
  }),
  underwater: Object.freeze({
    id: 'underwater',
    label: 'Underwater Kingdom',
    defaultMaterial: 'water',
    climate: Object.freeze({ temperature: 12, precipitation: 1.0, humidity: 1.0, wind: [1.4, -0.8], light: 0.42 })
  }),
  caverns: Object.freeze({
    id: 'caverns',
    label: 'Subterranean Caverns',
    defaultMaterial: 'stone',
    climate: Object.freeze({ temperature: 11, precipitation: 0.08, humidity: 0.82, wind: [0.3, 0.1], light: 0.24 })
  }),
  village: Object.freeze({
    id: 'village',
    label: 'Walled Village',
    defaultMaterial: 'masonry',
    climate: Object.freeze({ temperature: 20, precipitation: 0.05, humidity: 0.54, wind: [2.0, 0.6], light: 0.88 })
  }),
  ruins: Object.freeze({
    id: 'ruins',
    label: 'Lost Civilization Ruins',
    defaultMaterial: 'masonry',
    climate: Object.freeze({ temperature: 24, precipitation: 0.06, humidity: 0.62, wind: [2.4, -0.9], light: 0.82 })
  }),
  urban: Object.freeze({
    id: 'urban',
    label: 'Urban Industrial District',
    defaultMaterial: 'metal',
    climate: Object.freeze({ temperature: 21, precipitation: 0.15, humidity: 0.56, wind: [2.6, 1.6], light: 0.72 })
  })
});

export const BIOME_IDS = Object.freeze(Object.keys(BIOME_PRESETS));

export const DEFAULT_BIOME_MATERIAL = Object.freeze(
  Object.fromEntries(BIOME_IDS.map((id) => [id, BIOME_PRESETS[id].defaultMaterial]))
);

/** Device tiers for memory/CPU budgeting (matches AtelierCache low-memory heuristics). */
export const DEVICE_PROFILES = Object.freeze({
  desktop: Object.freeze({ tier: 'desktop', cellSize: 2.0, maxCells: 8192, maxMutationsPerTick: 256, textureSize: 128, worldExtent: 32, pruneEveryTicks: 30 }),
  tablet: Object.freeze({ tier: 'tablet', cellSize: 2.0, maxCells: 4096, maxMutationsPerTick: 160, textureSize: 96, worldExtent: 28, pruneEveryTicks: 20 }),
  mobile: Object.freeze({ tier: 'mobile', cellSize: 2.5, maxCells: 1500, maxMutationsPerTick: 96, textureSize: 64, worldExtent: 24, pruneEveryTicks: 15 })
});

export function resolveDeviceProfile(device = null) {
  if (!device || typeof device !== 'object') return DEVICE_PROFILES.desktop;
  const mem = device.deviceMemory;
  const touch = device.maxTouchPoints ?? 0;
  const cores = device.hardwareConcurrency ?? 8;
  if ((mem != null && mem <= 2) || (mem == null && touch > 0 && cores <= 4)) return DEVICE_PROFILES.mobile;
  if ((mem != null && mem <= 4) || touch > 0) return DEVICE_PROFILES.tablet;
  return DEVICE_PROFILES.desktop;
}
