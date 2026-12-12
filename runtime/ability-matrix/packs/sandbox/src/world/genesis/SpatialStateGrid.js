/**
 * Project Genesis — Persistent Sparse Spatial Elemental State Grid.
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Holds persistent spatial elemental state across four primary physical channels
 * (`temperature`, `moisture`, `conductivity`, `contamination`) plus coupled
 * surface descriptors (`burn`, `scorch`, `ice`, `snow`, `charge`, `integrity`,
 * `growth`, `friction`, `brittleness`, `flammability`, `obscurity`, `luminance`,
 * `saturation`, `elementSaturation`, `dominantElement`, `modifiers`).
 *
 * Untouched ground reads from a shared `ambient` cell without allocating.
 * Recovered cells settle and are pruned deterministically back into `ambient`.
 */
import {
  BIOME_PRESETS,
  DEFAULT_BIOME_MATERIAL,
  canonicalStringify,
  clamp,
  fnv1a32,
  resolveMaterial,
  snap3
} from './materials.js';

/**
 * Every simulation-relevant field of a cell, at full precision. Derived fields
 * (conductivity/friction/flammability/dominantElement) are included even though
 * `derive()` recomputes them, so a stale or tampered derivation is also caught.
 * `lastTouched` is included because it orders deterministic eviction.
 */
function canonicalCell(c) {
  return {
    id: c.id,
    ix: c.ix,
    iz: c.iz,
    material: c.material,
    base: c.base,
    temperature: c.temperature,
    moisture: c.moisture,
    conductivity: c.conductivity,
    charge: c.charge,
    contamination: c.contamination,
    contaminationKind: c.contaminationKind,
    purity: c.purity,
    burn: c.burn,
    scorch: c.scorch,
    ice: c.ice,
    snow: c.snow,
    integrity: c.integrity,
    growth: c.growth,
    friction: c.friction,
    brittleness: c.brittleness,
    flammability: c.flammability,
    obscurity: c.obscurity,
    luminance: c.luminance,
    saturation: c.saturation,
    elementSaturation: c.elementSaturation,
    dominantElement: c.dominantElement,
    modifiers: c.modifiers,
    lastTouched: c.lastTouched
  };
}

export const WORLD_STATE_SCHEMA = 'genesis-world-state@1';

export const CONTAMINATION_KINDS = Object.freeze([
  'none', 'toxin', 'blight', 'void', 'blood', 'radiation', 'ash'
]);

export const VIEW_FIELDS = Object.freeze([
  'temperature',
  'moisture',
  'wetness',
  'conductivity',
  'charge',
  'contamination',
  'contaminationKind',
  'purity',
  'burn',
  'scorch',
  'ice',
  'snow',
  'integrity',
  'growth',
  'friction',
  'brittleness',
  'flammability',
  'obscurity',
  'luminance',
  'saturation',
  'dominantElement'
]);

export function cellKey(x, z, cellSize) {
  return `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
}

export function cellCoords(x, z, cellSize) {
  return [Math.floor(x / cellSize), Math.floor(z / cellSize)];
}

export function cellCenter(ix, iz, cellSize) {
  return [snap3((ix + 0.5) * cellSize), snap3((iz + 0.5) * cellSize)];
}

export function thermalPhaseOf(temperature) {
  if (temperature <= 0) return 'frozen';
  if (temperature >= 350) return 'molten';
  if (temperature >= 65) return 'heated';
  return 'ambient';
}

export class SpatialStateGrid {
  constructor({
    biomeId = 'arena',
    cellSize = 2.0,
    maxCells = 8192,
    materialAt = null,
    weather = null
  } = {}) {
    if (!(Number.isFinite(cellSize) && cellSize > 0)) throw new Error('cellSize must be > 0');
    if (!(Number.isFinite(maxCells) && maxCells >= 16)) throw new Error('maxCells must be >= 16');

    this.biomeId = BIOME_PRESETS[biomeId] ? biomeId : 'arena';
    this.cellSize = cellSize;
    this.maxCells = Math.floor(maxCells);
    this.materialAt = typeof materialAt === 'function' ? materialAt : null;

    const preset = BIOME_PRESETS[this.biomeId];
    this.weather = {
      temperature: preset.climate.temperature,
      precipitation: preset.climate.precipitation,
      humidity: preset.climate.humidity,
      wind: [...preset.climate.wind],
      light: preset.climate.light,
      ...(weather ? { ...weather, ...(Array.isArray(weather.wind) ? { wind: [...weather.wind] } : {}) } : {})
    };

    /** @type {Map<string, object>} */
    this.cells = new Map();
    this.revision = 0;
    this.evictions = 0;
    this.pruned = 0;

    this.ambient = this._makeBlankCell('ambient', 0, 0, 0, 0, this._baseMaterial(0, 0));
    this.derive(this.ambient);
  }

  idAt(x, z) {
    return cellKey(x, z, this.cellSize);
  }

  _baseMaterial(x, z) {
    const fallback = DEFAULT_BIOME_MATERIAL[this.biomeId] ?? 'stone';
    const mat = this.materialAt ? this.materialAt(x, z, this.biomeId) : fallback;
    if (!mat) return resolveMaterial(fallback);
    if (typeof mat === 'string') return resolveMaterial(mat);
    return resolveMaterial(mat.id ?? fallback, mat);
  }

  _makeBlankCell(id, ix, iz, cx, cz, mat) {
    const initialMoisture = mat.id === 'water' ? 1 : clamp(this.weather.precipitation * 0.35 + (this.weather.humidity - 0.5) * 0.15);
    const initialSnow = mat.id === 'snow' ? 0.65 : (this.weather.temperature < 0 && this.weather.precipitation > 0 ? 0.15 : 0);
    const initialIce = mat.id === 'ice' ? 0.85 : 0;
    return {
      id,
      ix,
      iz,
      x: cx,
      z: cz,
      material: mat.id,
      base: mat,
      // Four primary world state channels:
      temperature: this.weather.temperature,
      moisture: initialMoisture,
      wetness: initialMoisture,
      conductivity: mat.conductivity,
      charge: 0,
      contamination: 0,
      contaminationKind: 'none',
      purity: 0,
      // Coupled secondary physical / elemental channels:
      burn: 0,
      scorch: 0,
      ice: initialIce,
      snow: initialSnow,
      integrity: 1,
      growth: mat.id === 'vegetation' ? 0.5 : mat.id === 'organic' ? 0.3 : 0,
      friction: mat.friction,
      brittleness: 0,
      flammability: mat.flammability,
      obscurity: 0,
      luminance: this.weather.light,
      // Saturation & imprint tracking:
      saturation: 0,
      elementSaturation: {},
      dominantElement: null,
      modifiers: [],
      revision: 0,
      lastTouched: 0
    };
  }

  _createAtIndex(ix, iz, tick = 0) {
    const id = `${ix},${iz}`;
    const [cx, cz] = cellCenter(ix, iz, this.cellSize);
    const mat = this._baseMaterial(cx, cz);
    const c = this._makeBlankCell(id, ix, iz, cx, cz, mat);
    const a = this.ambient;
    c.temperature = a.temperature;
    c.moisture = mat.id === 'water' ? 1 : a.moisture;
    c.wetness = c.moisture;
    c.snow = mat.id === 'snow' ? Math.max(0.65, a.snow) : a.snow;
    c.ice = mat.id === 'ice' ? Math.max(0.85, a.ice) : a.ice;
    c.luminance = a.luminance;
    c.lastTouched = tick;
    this.derive(c);
    return c;
  }

  /** Read-only lookup: returns the live cell if allocated, else null. Never allocates. */
  peek(x, z) {
    return this.cells.get(this.idAt(x, z)) ?? null;
  }

  /** Read-only lookup by integer cell indices. */
  peekIndex(ix, iz) {
    return this.cells.get(`${ix},${iz}`) ?? null;
  }

  /** Allocates (if needed) and returns the mutable cell at world (x, z). */
  get(x, z, tick = 0) {
    const [ix, iz] = cellCoords(x, z, this.cellSize);
    return this.getIndex(ix, iz, tick);
  }

  /** Allocates (if needed) and returns the mutable cell at integer grid index (ix, iz). */
  getIndex(ix, iz, tick = 0) {
    const id = `${ix},${iz}`;
    let c = this.cells.get(id);
    if (!c) {
      if (this.cells.size >= this.maxCells) this._evict();
      c = this._createAtIndex(ix, iz, tick);
      this.cells.set(id, c);
    }
    c.lastTouched = tick;
    return c;
  }

  /**
   * Read-only immutable snapshot view of the state at world (x, z).
   * Never allocates into `this.cells` when sampling untouched ground.
   */
  sample(x, z, tick = null) {
    const existing = this.peek(x, z);
    if (existing) {
      if (tick !== null) existing.lastTouched = tick;
      return this.viewOf(existing);
    }
    const [ix, iz] = cellCoords(x, z, this.cellSize);
    const ephemeral = this._createAtIndex(ix, iz, tick ?? 0);
    return this.viewOf(ephemeral);
  }

  /** Produce a plain, serializable read view of a cell. */
  viewOf(c) {
    return {
      id: c.id,
      ix: c.ix,
      iz: c.iz,
      x: c.x,
      z: c.z,
      material: c.material,
      revision: c.revision,
      thermalPhase: thermalPhaseOf(c.temperature),
      temperature: snap3(c.temperature),
      moisture: snap3(c.moisture),
      wetness: snap3(c.moisture),
      conductivity: snap3(c.conductivity),
      charge: snap3(c.charge),
      contamination: snap3(c.contamination),
      contaminationKind: c.contaminationKind,
      purity: snap3(c.purity),
      burn: snap3(c.burn),
      scorch: snap3(c.scorch),
      ice: snap3(c.ice),
      snow: snap3(c.snow),
      integrity: snap3(c.integrity),
      growth: snap3(c.growth),
      friction: snap3(c.friction),
      brittleness: snap3(c.brittleness),
      flammability: snap3(c.flammability),
      obscurity: snap3(c.obscurity),
      luminance: snap3(c.luminance),
      light: snap3(c.luminance),
      saturation: snap3(c.saturation),
      dominantElement: c.dominantElement,
      modifiers: c.modifiers.map((m) => ({ ...m }))
    };
  }

  /**
   * Recompute coupled physical derivatives from primary channels.
   * Keeps wetness === moisture and bounds every scalar to lawful physical ranges.
   */
  derive(c) {
    c.temperature = clamp(c.temperature, -120, 1200);
    c.moisture = clamp(c.moisture, 0, 1);
    c.wetness = c.moisture;
    c.charge = clamp(c.charge, 0, 1);
    c.contamination = clamp(c.contamination, 0, 1);
    c.purity = clamp(c.purity, 0, 1);
    if (c.contamination < 0.005) {
      c.contamination = 0;
      c.contaminationKind = 'none';
    }
    c.burn = clamp(c.burn, 0, 1);
    c.scorch = clamp(c.scorch, 0, 1);
    c.ice = clamp(c.ice, 0, 1);
    c.snow = clamp(c.snow, 0, 1);
    c.integrity = clamp(c.integrity, 0, 1);
    c.growth = clamp(c.growth, 0, 1);
    c.obscurity = clamp(c.obscurity, 0, 1);
    c.luminance = clamp(c.luminance, 0, 1);
    c.saturation = clamp(c.saturation, 0, 1);

    // Conductivity rises sharply with moisture, electrical charge, and metal/ionized modifiers,
    // and drops slightly when frozen solid (pure dry ice insulates more than liquid water).
    const ionizedBonus = c.modifiers.some((m) => m.type === 'ionized' || m.type === 'device') ? 0.18 : 0;
    const superconductBonus = c.temperature <= -25 && c.charge > 0.1 ? 0.25 : 0;
    const freezeDamp = c.ice * 0.14;
    c.conductivity = clamp(
      c.base.conductivity + c.moisture * 0.42 + c.charge * 0.24 + ionizedBonus + superconductBonus - freezeDamp,
      0.02,
      1
    );

    // Flammability depends on remaining fuel integrity and dryness.
    c.flammability = clamp(
      c.base.flammability * (1 - c.moisture * 0.82) * (1 - c.ice * 0.65) * (1 - c.snow * 0.72) * (0.08 + 0.92 * c.integrity),
      0,
      1
    );

    // Surface friction drops dramatically on ice and mildly on standing water / mire.
    const mudDrag = c.moisture > 0.5 && (c.material === 'soil' || c.material === 'organic') ? 0.12 : 0;
    c.friction = clamp(c.base.friction - c.ice * 0.68 - c.moisture * 0.12 + c.snow * 0.1 + mudDrag, 0.04, 1);

    // Brittleness rises under severe cold or thermal shock / crystal fracture.
    const coldBrittle = c.temperature < -10 ? Math.min(0.25, (-10 - c.temperature) * 0.004) : 0;
    c.brittleness = clamp(Math.max(c.brittleness, coldBrittle) + c.ice * 0.02, 0, 1);

    // Update dominant element from elementSaturation map.
    let bestEl = null;
    let bestVal = 0.05;
    const keys = Object.keys(c.elementSaturation).sort();
    for (const el of keys) {
      const v = c.elementSaturation[el];
      if (v > bestVal) {
        bestVal = v;
        bestEl = el;
      }
    }
    c.dominantElement = bestEl;
  }

  /** Whether a cell has relaxed back to ambient equilibrium and can be pruned. */
  isSettled(c) {
    const a = this.ambient;
    const baseGrowth = c.base.id === 'vegetation' ? 0.5 : c.base.id === 'organic' ? 0.3 : 0;
    const baseMoisture = c.base.id === 'water' ? 1 : a.moisture;
    const baseSnow = c.base.id === 'snow' ? Math.max(0.65, a.snow) : a.snow;
    const baseIce = c.base.id === 'ice' ? Math.max(0.85, a.ice) : a.ice;
    return (
      c.burn < 0.005 &&
      c.scorch < 0.01 &&
      c.charge < 0.01 &&
      c.contamination < 0.01 &&
      c.purity < 0.01 &&
      c.obscurity < 0.01 &&
      c.saturation < 0.01 &&
      c.integrity > 0.995 &&
      c.brittleness < 0.01 &&
      c.modifiers.length === 0 &&
      Math.abs(c.temperature - a.temperature) < 0.5 &&
      Math.abs(c.moisture - baseMoisture) < 0.01 &&
      Math.abs(c.snow - baseSnow) < 0.01 &&
      Math.abs(c.ice - baseIce) < 0.01 &&
      Math.abs(c.growth - baseGrowth) < 0.01
    );
  }

  /** Deterministic batch eviction (10% of grid): settled cells first, active fires last. */
  _evict() {
    const rank = (c) => (c.burn > 0.05 || c.charge > 0.25 || c.contamination > 0.3 ? 2 : c.integrity < 0.95 || c.scorch > 0.1 ? 1 : 0);
    const ordered = [...this.cells.values()].sort(
      (a, b) => rank(a) - rank(b) || a.lastTouched - b.lastTouched || (a.id < b.id ? -1 : 1)
    );
    const drop = Math.max(1, Math.floor(ordered.length * 0.1));
    for (let i = 0; i < drop; i++) {
      this.cells.delete(ordered[i].id);
      this.evictions++;
    }
  }

  /** Prune settled cells back into the ambient field. */
  pruneSettled() {
    let removed = 0;
    for (const [id, c] of this.cells) {
      if (this.isSettled(c)) {
        this.cells.delete(id);
        removed++;
      }
    }
    this.pruned += removed;
    return removed;
  }

  /** Return all allocated cells in deterministic sorted id order. */
  sortedCells() {
    return [...this.cells.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  /**
   * Canonical deterministic hash of the complete simulation state (for replay
   * verification & desync checks). Covers the tick, biome, geometry, the full
   * weather vector, the full ambient cell, and every simulation-relevant field
   * of every allocated cell at full double precision — no 1e-3 quantisation, so
   * materially different environmental states cannot collide by rounding.
   */
  stateHash(tick = 0) {
    return fnv1a32(
      canonicalStringify({
        genesisHash: 2,
        tick,
        biomeId: this.biomeId,
        cellSize: this.cellSize,
        maxCells: this.maxCells,
        weather: this.weather,
        ambient: canonicalCell(this.ambient),
        cells: this.sortedCells().map((c) => canonicalCell(c))
      })
    );
  }

  /**
   * Full portable, resumable snapshot (schema: `genesis-world-state@1`).
   * Values are stored at full double precision — rounding here would make a
   * restored simulation diverge from the one that was saved. (The 1e-3
   * quantisation remains only in the read-only display `viewOf`.)
   */
  snapshot(meta = {}) {
    const serializeCell = (c) => ({
      id: c.id,
      ix: c.ix,
      iz: c.iz,
      x: c.x,
      z: c.z,
      material: c.material,
      base: { ...c.base },
      temperature: c.temperature,
      moisture: c.moisture,
      conductivity: c.conductivity,
      charge: c.charge,
      contamination: c.contamination,
      contaminationKind: c.contaminationKind,
      purity: c.purity,
      burn: c.burn,
      scorch: c.scorch,
      ice: c.ice,
      snow: c.snow,
      integrity: c.integrity,
      growth: c.growth,
      friction: c.friction,
      brittleness: c.brittleness,
      flammability: c.flammability,
      obscurity: c.obscurity,
      luminance: c.luminance,
      saturation: c.saturation,
      elementSaturation: Object.fromEntries(
        Object.entries(c.elementSaturation)
          .filter(([, v]) => v !== 0)
          .sort(([a], [b]) => (a < b ? -1 : 1))
      ),
      dominantElement: c.dominantElement,
      modifiers: c.modifiers.map((m) => ({ ...m })),
      revision: c.revision,
      lastTouched: c.lastTouched
    });

    return {
      schema: WORLD_STATE_SCHEMA,
      biomeId: this.biomeId,
      cellSize: this.cellSize,
      maxCells: this.maxCells,
      revision: this.revision,
      weather: { ...this.weather, wind: [...this.weather.wind] },
      ambient: serializeCell(this.ambient),
      cells: this.sortedCells().map(serializeCell),
      ...meta
    };
  }

  /** Restore grid state from a `genesis-world-state@1` snapshot. */
  restore(snap) {
    if (!snap || snap.schema !== WORLD_STATE_SCHEMA) {
      throw new Error(`Incompatible world state snapshot schema: "${snap?.schema}"`);
    }
    if (snap.cellSize !== this.cellSize) {
      throw new Error(`Cell size mismatch: snapshot=${snap.cellSize}, grid=${this.cellSize}`);
    }
    this.biomeId = BIOME_PRESETS[snap.biomeId] ? snap.biomeId : 'arena';
    this.revision = snap.revision ?? 0;
    this.weather = {
      ...this.weather,
      ...snap.weather,
      wind: Array.isArray(snap.weather?.wind) ? [...snap.weather.wind] : [0, 0]
    };

    const hydrate = (raw) => {
      const mat = resolveMaterial(
        raw.material ?? DEFAULT_BIOME_MATERIAL[this.biomeId] ?? 'stone',
        raw.base && typeof raw.base === 'object' ? { ...raw.base } : {}
      );
      const c = this._makeBlankCell(raw.id, raw.ix ?? 0, raw.iz ?? 0, raw.x ?? 0, raw.z ?? 0, mat);
      c.temperature = raw.temperature ?? c.temperature;
      c.moisture = raw.moisture ?? raw.wetness ?? c.moisture;
      c.wetness = c.moisture;
      c.charge = raw.charge ?? 0;
      c.contamination = raw.contamination ?? 0;
      c.contaminationKind = CONTAMINATION_KINDS.includes(raw.contaminationKind) ? raw.contaminationKind : 'none';
      c.purity = raw.purity ?? 0;
      c.burn = raw.burn ?? 0;
      c.scorch = raw.scorch ?? 0;
      c.ice = raw.ice ?? 0;
      c.snow = raw.snow ?? 0;
      c.integrity = raw.integrity ?? 1;
      c.growth = raw.growth ?? 0;
      c.brittleness = raw.brittleness ?? 0;
      c.obscurity = raw.obscurity ?? 0;
      c.luminance = raw.luminance ?? raw.light ?? this.weather.light;
      c.saturation = raw.saturation ?? 0;
      c.elementSaturation = raw.elementSaturation ? { ...raw.elementSaturation } : {};
      c.modifiers = Array.isArray(raw.modifiers) ? raw.modifiers.map((m) => ({ ...m })) : [];
      c.revision = raw.revision ?? 0;
      c.lastTouched = raw.lastTouched ?? 0;
      this.derive(c);
      // The snapshot is authoritative: derive() fills in derived channels for
      // imported snapshots that lack them, but it is not idempotent
      // (brittleness accumulates an ice term per call), so re-applying it to an
      // already-derived Genesis cell would drift the restored state. Put back
      // every serialized channel exactly as saved.
      for (const field of [
        'temperature', 'moisture', 'conductivity', 'charge', 'contamination',
        'contaminationKind', 'purity', 'burn', 'scorch', 'ice', 'snow',
        'integrity', 'growth', 'friction', 'brittleness', 'flammability',
        'obscurity', 'luminance', 'saturation', 'dominantElement'
      ]) {
        const v = field === 'luminance' ? raw.luminance ?? raw.light : raw[field];
        if (v !== undefined) c[field] = v;
      }
      c.wetness = c.moisture;
      return c;
    };

    if (snap.ambient) this.ambient = hydrate(snap.ambient);
    this.cells.clear();
    for (const raw of snap.cells ?? []) {
      this.cells.set(raw.id, hydrate(raw));
    }
  }

  reset(biomeId = this.biomeId, weather = null) {
    this.biomeId = BIOME_PRESETS[biomeId] ? biomeId : 'arena';
    const preset = BIOME_PRESETS[this.biomeId];
    this.weather = {
      temperature: preset.climate.temperature,
      precipitation: preset.climate.precipitation,
      humidity: preset.climate.humidity,
      wind: [...preset.climate.wind],
      light: preset.climate.light,
      ...(weather ? { ...weather, ...(Array.isArray(weather.wind) ? { wind: [...weather.wind] } : {}) } : {})
    };
    this.cells.clear();
    this.revision = 0;
    this.evictions = 0;
    this.pruned = 0;
    this.ambient = this._makeBlankCell('ambient', 0, 0, 0, 0, this._baseMaterial(0, 0));
    this.derive(this.ambient);
  }
}

/** Persist a world state snapshot into a Storage-like target (e.g. localStorage). */
export function saveWorldStateToStorage(storage, key, snapshot) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  storage.setItem(key, JSON.stringify(snapshot));
  return true;
}

/** Load and parse a persisted world state snapshot from a Storage-like target. */
export function loadWorldStateFromStorage(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  const raw = storage.getItem(key);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (parsed?.schema !== WORLD_STATE_SCHEMA) return null;
  return parsed;
}
