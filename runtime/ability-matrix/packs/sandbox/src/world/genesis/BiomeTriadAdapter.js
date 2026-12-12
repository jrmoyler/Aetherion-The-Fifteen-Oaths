/**
 * Project Genesis — Versioned Biome Triad Adapter (`biome-triad-adapter@1`).
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Bridges Project Genesis (`ElementalWorldEngine` / `genesis-world-state@1`)
 * cleanly with `jrmoyler/biome-triad`'s `extensions/surface-state` contract
 * (`biome-surface-state@1`, `createBiomeSurfaceLayer`, `surfaceToUCSM`,
 * `ingestCombatImpact`) across all 17 Biome Triad worlds + Ability Matrix `arena`.
 */
import { BIOME_IDS, BIOME_PRESETS, DEFAULT_BIOME_MATERIAL, clamp, resolveMaterial } from './materials.js';
import { WORLD_STATE_SCHEMA } from './SpatialStateGrid.js';
import { ElementalWorldEngine } from './ElementalWorldEngine.js';

export const BIOME_TRIAD_ADAPTER_VERSION = '1.0.0';
export const BIOME_TRIAD_CONTRACT_SCHEMA = 'biome-triad-adapter@1';
export const BIOME_SURFACE_STATE_SCHEMA = 'biome-surface-state@1';
export const SUPPORTED_SURFACE_SCHEMAS = Object.freeze([
  BIOME_SURFACE_STATE_SCHEMA,
  WORLD_STATE_SCHEMA
]);

export class AdapterVersionError extends Error {
  constructor(message, { requested, supported } = {}) {
    super(message);
    this.name = 'AdapterVersionError';
    this.requested = requested ?? null;
    this.supported = supported ?? BIOME_TRIAD_ADAPTER_VERSION;
  }
}

function parseSemver(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version ?? '').trim());
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

/**
 * Semver contract negotiation: accepts same major version with requested minor <= adapter minor.
 */
export function negotiateBiomeTriadContract(requestedVersion = BIOME_TRIAD_ADAPTER_VERSION) {
  const req = parseSemver(requestedVersion);
  const cur = parseSemver(BIOME_TRIAD_ADAPTER_VERSION);
  if (!req) {
    throw new AdapterVersionError(`Invalid adapter contract version "${requestedVersion}"`, {
      requested: requestedVersion,
      supported: BIOME_TRIAD_ADAPTER_VERSION
    });
  }
  if (req.major !== cur.major || req.minor > cur.minor) {
    throw new AdapterVersionError(
      `Incompatible Biome Triad adapter version "${requestedVersion}" (supported: ^${cur.major}.0.0 <= ${BIOME_TRIAD_ADAPTER_VERSION})`,
      { requested: requestedVersion, supported: BIOME_TRIAD_ADAPTER_VERSION }
    );
  }
  return {
    ok: true,
    schema: BIOME_TRIAD_CONTRACT_SCHEMA,
    version: BIOME_TRIAD_ADAPTER_VERSION,
    negotiatedVersion: requestedVersion,
    supportedSchemas: SUPPORTED_SURFACE_SCHEMAS
  };
}

/**
 * Convert a Biome Triad `biome-surface-state@1` snapshot into a Project Genesis
 * `genesis-world-state@1` snapshot (pure, non-mutating).
 */
export function importBiomeSurfaceSnapshot(surfaceSnap) {
  if (!surfaceSnap || surfaceSnap.schema !== BIOME_SURFACE_STATE_SCHEMA) {
    throw new AdapterVersionError(`Unsupported Biome Triad snapshot schema: "${surfaceSnap?.schema}"`, {
      requested: surfaceSnap?.schema,
      supported: BIOME_SURFACE_STATE_SCHEMA
    });
  }
  const biomeId = BIOME_PRESETS[surfaceSnap.biomeId] ? surfaceSnap.biomeId : 'arena';
  const cellSize = surfaceSnap.cellSize ?? 3;
  const convertCell = (c) => {
    const wetness = clamp(c.wetness ?? c.moisture ?? 0);
    const ix = Number.isFinite(c.ix) ? c.ix : Math.floor((c.x ?? 0) / cellSize);
    const iz = Number.isFinite(c.iz) ? c.iz : Math.floor((c.z ?? 0) / cellSize);
    return {
      id: c.id ?? `${ix},${iz}`,
      ix,
      iz,
      x: c.x ?? (ix + 0.5) * cellSize,
      z: c.z ?? (iz + 0.5) * cellSize,
      material: c.material ?? DEFAULT_BIOME_MATERIAL[biomeId] ?? 'soil',
      temperature: c.temperature ?? surfaceSnap.weather?.temperature ?? 18,
      moisture: wetness,
      conductivity: c.conductivity ?? 0.12,
      charge: c.charge ?? 0,
      contamination: c.contamination ?? 0,
      contaminationKind: (c.contamination ?? 0) > 0.005 ? 'toxin' : 'none',
      purity: 0,
      burn: c.burn ?? 0,
      scorch: c.scorch ?? 0,
      ice: c.ice ?? 0,
      snow: c.snow ?? 0,
      integrity: c.integrity ?? 1,
      growth: c.growth ?? 0,
      friction: c.friction ?? 0.8,
      brittleness: c.brittleness ?? 0,
      flammability: c.flammability ?? 0,
      obscurity: c.obscurity ?? 0,
      luminance: c.light ?? c.luminance ?? surfaceSnap.weather?.light ?? 1,
      saturation: clamp((c.burn ?? 0) * 0.4 + wetness * 0.3 + (c.charge ?? 0) * 0.3 + (c.contamination ?? 0) * 0.3),
      elementSaturation: {},
      dominantElement: null,
      modifiers: Array.isArray(c.modifiers) ? c.modifiers.map((m) => ({ ...m })) : [],
      revision: c.revision ?? 0,
      lastTouched: c.lastTouched ?? 0
    };
  };

  return {
    schema: WORLD_STATE_SCHEMA,
    biomeId,
    cellSize,
    tickRate: surfaceSnap.tickRate ?? 30,
    tick: surfaceSnap.tick ?? 0,
    revision: surfaceSnap.tick ?? 0,
    weather: {
      temperature: surfaceSnap.weather?.temperature ?? 18,
      precipitation: surfaceSnap.weather?.precipitation ?? 0,
      humidity: surfaceSnap.weather?.humidity ?? 0.5,
      wind: Array.isArray(surfaceSnap.weather?.wind) ? [...surfaceSnap.weather.wind] : [0, 0],
      light: surfaceSnap.weather?.light ?? 1
    },
    ambient: surfaceSnap.ambient ? convertCell(surfaceSnap.ambient) : null,
    cells: (surfaceSnap.cells ?? []).map(convertCell)
  };
}

/**
 * Export a Project Genesis `ElementalWorldEngine` directly into Biome Triad's
 * `biome-surface-state@1` snapshot format (accepted by `SurfaceStateManager.restore()`).
 */
export function exportBiomeSurfaceSnapshot(engine) {
  const snap = engine.snapshot();
  const toSurfaceCell = (c) => {
    const base = resolveMaterial(c.material);
    return {
      id: c.id,
      x: c.x,
      z: c.z,
      material: c.material,
      base: {
        porosity: base.porosity,
        permeability: base.permeability,
        flammability: base.flammability,
        conductivity: base.conductivity,
        hardness: base.hardness,
        friction: base.friction,
        thermalCapacity: base.thermalCapacity,
        id: base.id
      },
      temperature: c.temperature,
      wetness: c.moisture,
      snow: c.snow,
      ice: c.ice,
      burn: c.burn,
      scorch: c.scorch,
      contamination: c.contamination,
      charge: c.charge,
      integrity: c.integrity,
      growth: c.growth,
      light: c.luminance,
      obscurity: c.obscurity,
      conductivity: c.conductivity,
      flammability: c.flammability,
      friction: c.friction,
      brittleness: c.brittleness,
      modifiers: c.modifiers.map((m) => ({ type: m.type, expires: m.expires })),
      revision: c.revision,
      lastTouched: c.lastTouched
    };
  };

  return {
    schema: BIOME_SURFACE_STATE_SCHEMA,
    adapterVersion: BIOME_TRIAD_ADAPTER_VERSION,
    biomeId: snap.biomeId,
    cellSize: snap.cellSize,
    tickRate: snap.tickRate,
    tick: snap.tick,
    weather: { ...snap.weather, wind: [...snap.weather.wind] },
    ambient: toSurfaceCell(snap.ambient),
    cells: snap.cells.map(toSurfaceCell)
  };
}

/**
 * Translate Biome Triad's environment descriptor (both legacy `{ weather: 'rain'|'clear'|'snow'|'fog' }`
 * and numeric `{ rain, humidity, light, wind, temperature }`) into an engine weather patch.
 */
export function normalizeBiomeEnvironment(environment = {}) {
  if (!environment || typeof environment !== 'object') return {};
  const patch = {};
  const wx = environment.weather ?? environment.wx;
  if (wx === 'rain') patch.precipitation = 0.8;
  else if (wx === 'storm') {
    patch.precipitation = 0.95;
    patch.wind = [8, 2];
  } else if (wx === 'snow') {
    patch.precipitation = 0.7;
    patch.temperature = -6;
  } else if (wx === 'clear') {
    patch.precipitation = 0;
  } else if (wx === 'fog') {
    patch.humidity = 0.95;
    patch.light = 0.55;
  }
  if (Number.isFinite(environment.rain)) patch.precipitation = clamp(environment.rain);
  if (Number.isFinite(environment.precipitation)) patch.precipitation = clamp(environment.precipitation);
  if (Number.isFinite(environment.humidity)) patch.humidity = clamp(environment.humidity);
  if (Number.isFinite(environment.light)) patch.light = clamp(environment.light);
  if (Array.isArray(environment.wind) && environment.wind.length === 2 && environment.wind.every(Number.isFinite)) {
    patch.wind = [environment.wind[0], environment.wind[1]];
  }
  if (Number.isFinite(environment.temperature)) patch.temperature = environment.temperature;
  return patch;
}

/**
 * Create a versioned Biome Triad adapter wrapping an `ElementalWorldEngine`
 * (or constructing one when `engine` is omitted).
 *
 * Implements Biome Triad's `createBiomeSurfaceLayer` convention plus version
 * negotiation, bidirectional snapshot interchange, and loop-safe UCSM bridging.
 */
export function createBiomeTriadAdapter(engineOrBiome = null, options = {}) {
  const contract = negotiateBiomeTriadContract(options.contractVersion ?? BIOME_TRIAD_ADAPTER_VERSION);
  const engine =
    engineOrBiome instanceof ElementalWorldEngine
      ? engineOrBiome
      : new ElementalWorldEngine({
          biomeId: typeof engineOrBiome === 'string' ? engineOrBiome : options.biomeId ?? 'arena',
          ...options
        });

  return {
    version: BIOME_TRIAD_ADAPTER_VERSION,
    schema: BIOME_TRIAD_CONTRACT_SCHEMA,
    contract,
    surface: engine,
    engine,

    biomes() {
      return BIOME_IDS.map((id) => ({
        id,
        label: BIOME_PRESETS[id].label,
        defaultMaterial: BIOME_PRESETS[id].defaultMaterial,
        climate: { ...BIOME_PRESETS[id].climate, wind: [...BIOME_PRESETS[id].climate.wind] }
      }));
    },

    setBiome(biomeId, opts = {}) {
      return engine.setBiome(biomeId, opts);
    },

    update(dt, environment = {}) {
      const patch = normalizeBiomeEnvironment(environment);
      if (Object.keys(patch).length > 0) engine.setWeather(patch);
      engine.step(dt);
    },

    impact(event) {
      return engine.enqueue(event);
    },

    sample(x, z) {
      return engine.sample(x, z);
    },

    peek(x, z) {
      return engine.peek(x, z);
    },

    reset(biomeId = engine.biomeId) {
      engine.reset(biomeId);
    },

    exportSurfaceSnapshot() {
      return exportBiomeSurfaceSnapshot(engine);
    },

    importSurfaceSnapshot(surfaceSnap) {
      const genesisSnap =
        surfaceSnap?.schema === WORLD_STATE_SCHEMA ? surfaceSnap : importBiomeSurfaceSnapshot(surfaceSnap);
      engine.restore(genesisSnap);
      return engine.metrics();
    },

    /** Loop-safe UCSM bridge: emit environmental escalations/impacts to UCSM. */
    surfaceToUCSM(
      combat,
      {
        actorId = 'environment',
        ownerId = 'environment',
        teamId = 'neutral',
        abilityUid = 'environment/surface-reaction',
        maxPerDrain = 64
      } = {}
    ) {
      if (typeof combat?.submit !== 'function') {
        throw new Error('UCSM instance must implement submit(event)');
      }
      const emitted = [];
      for (const item of engine.drain().slice(0, maxPerDrain)) {
        const event = {
          eventId: `biome:${item.eventId}`,
          type: 'terrain-impact',
          actorId,
          ownerId: item.ownerId ?? ownerId,
          teamId,
          abilityUid: item.abilityUid ?? abilityUid,
          castId: item.eventId,
          element: item.element,
          mechanic: 'worldshape',
          position: item.position,
          intensity: 1,
          shape: { kind: 'disc', x: item.position[0], z: item.position[2], r: Math.max(engine.cellSize, item.radius ?? engine.cellSize) },
          targetIds: [],
          tags: ['biome-surface', 'world-state']
        };
        combat.submit(event);
        emitted.push(event);
      }
      return emitted;
    },

    /** Loop-safe UCSM ingestion: consumes raw cast impacts, skips loopback reaction events. */
    ingestCombatImpact(event, { radius = 3 } = {}) {
      if (
        !event ||
        event.type !== 'terrain-impact' ||
        !event.element ||
        event.parentReactionId ||
        event.tags?.includes('biome-surface') ||
        event.tags?.includes('world-state')
      ) {
        return false;
      }
      engine.enqueue({
        eventId: `impact:${event.eventId}`,
        element: event.element,
        position: event.position ?? [0, 0, 0],
        shape: event.shape ?? null,
        radius: event.shape?.r ?? radius,
        intensity: event.intensity ?? 1,
        ownerId: event.ownerId,
        abilityUid: event.abilityUid,
        castId: event.castId
      });
      return true;
    }
  };
}
