/**
 * Project Genesis — Deterministic Elemental World State Engine.
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Advances persistent spatial elemental state at a fixed deterministic tick
 * (default 30 Hz, matching UCSM) with:
 *   1. Bounded impact ingestion (disc, capsule, point footprints)
 *   2. 69 environmental interaction evaluations (23 elements × 3 classes)
 *   3. Saturation accumulation & diminishing returns + threshold escalations
 *   4. Double-buffered propagation across 8 neighbors:
 *      - Thermal diffusion & wind-driven combustion spread
 *      - Moisture seepage, evaporation, freezing & melting
 *      - Electrical conductivity chain conduction
 *      - Contamination diffusion & moisture-accelerated runoff
 *   5. Smooth equilibrium decay & periodic cell pruning
 *   6. Bounded outbox & profiling telemetry
 */
import { isElement } from '../../combat/ucsm/ontology.js';
import {
  BIOME_PRESETS,
  DEVICE_PROFILES,
  canonicalStringify,
  clamp,
  fnv1a32,
  hashU,
  snap3
} from './materials.js';
import { SpatialStateGrid } from './SpatialStateGrid.js';
import { evaluateInteractions } from './interactions.js';

export const DEFAULT_WORLD_CONFIG = Object.freeze({
  biomeId: 'arena',
  cellSize: DEVICE_PROFILES.desktop.cellSize,
  tickRate: 30,
  maxCells: DEVICE_PROFILES.desktop.maxCells,
  maxMutationsPerTick: DEVICE_PROFILES.desktop.maxMutationsPerTick,
  pruneEveryTicks: DEVICE_PROFILES.desktop.pruneEveryTicks,
  seed: 1,
  propagate: true,
  spreadRate: 1.0,
  saturationDamping: 0.65,
  saturationGain: 0.24,
  saturationDecayRate: 0.045,
  prune: true
});

const NEIGHBORS = Object.freeze([
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2]
]);

function segmentDist(ax, az, bx, bz, px, pz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq > 1e-9 ? clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1) : 0;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

export class ElementalWorldEngine {
  constructor(options = {}) {
    const cfg = { ...DEFAULT_WORLD_CONFIG, ...options };
    if (!(Number.isFinite(cfg.tickRate) && cfg.tickRate > 0)) {
      throw new Error('tickRate must be > 0');
    }
    this.config = cfg;
    this.tickRate = cfg.tickRate;
    this.seed = cfg.seed >>> 0;
    this.propagate = Boolean(cfg.propagate);
    this.spreadRate = cfg.spreadRate;
    this.saturationDamping = cfg.saturationDamping;
    this.saturationGain = cfg.saturationGain;
    this.saturationDecayRate = cfg.saturationDecayRate;
    this.prune = Boolean(cfg.prune);
    this.pruneEveryTicks = Math.max(1, Math.floor(cfg.pruneEveryTicks));
    this.maxMutationsPerTick = Math.max(1, Math.floor(cfg.maxMutationsPerTick));

    this.grid = new SpatialStateGrid({
      biomeId: cfg.biomeId,
      cellSize: cfg.cellSize,
      maxCells: cfg.maxCells,
      materialAt: cfg.materialAt ?? null,
      weather: cfg.weather ?? null
    });

    this.tick = 0;
    this.sequence = 0;
    this._acc = 0;
    this.pending = [];
    this.outbox = [];
    this.recentInteractions = [];
    this._listeners = new Set();
    this._recorder = null;

    this.stats = {
      impacts: 0,
      interactions: 0,
      catalysts: 0,
      escalations: 0,
      propagations: 0,
      lastTickMs: 0,
      peakTickMs: 0,
      totalTickMs: 0,
      ticksExecuted: 0
    };
  }

  get biomeId() {
    return this.grid.biomeId;
  }

  get cellSize() {
    return this.grid.cellSize;
  }

  get cells() {
    return this.grid.cells;
  }

  get weather() {
    return this.grid.weather;
  }

  get ambient() {
    return this.grid.ambient;
  }

  get revision() {
    return this.grid.revision;
  }

  ticksFor(seconds) {
    return Math.max(1, Math.round(seconds * this.tickRate));
  }

  onInteraction(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  attachRecorder(recorder) {
    this._recorder = recorder ?? null;
  }

  /* ---- queries ---- */

  peek(x, z) {
    return this.grid.peek(x, z);
  }

  sample(x, z) {
    return this.grid.sample(x, z, this.tick);
  }

  /** Convenience query: surface movement traction multiplier (0.25..1.15) at world (x, z). */
  tractionAt(x, z) {
    const s = this.sample(x, z);
    const mirePenalty = s.modifiers.some((m) => m.type === 'mire' || m.type === 'heavy') ? 0.72 : 1;
    const kineticBonus = s.modifiers.some((m) => m.type === 'kinetic' || m.type === 'vector-lane') ? 1.12 : 1;
    return snap3(clamp((0.28 + s.friction * 0.72) * mirePenalty * kineticBonus, 0.25, 1.15));
  }

  /* ---- configuration mutations ---- */

  setWeather(patch) {
    if (!patch || typeof patch !== 'object') throw new Error('weather patch must be an object');
    const clean = {};
    for (const [k, v] of Object.entries(patch)) {
      if (!['temperature', 'precipitation', 'humidity', 'wind', 'light'].includes(k)) {
        throw new Error(`Invalid weather property: "${k}"`);
      }
      if (k === 'wind') {
        if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite)) {
          throw new Error('Invalid wind vector');
        }
        this.grid.weather.wind = [snap3(v[0]), snap3(v[1])];
        clean.wind = [...this.grid.weather.wind];
      } else {
        if (!Number.isFinite(v)) throw new Error(`Invalid weather value for "${k}"`);
        this.grid.weather[k] = k === 'temperature' ? clamp(v, -80, 120) : clamp(v, 0, 1);
        clean[k] = this.grid.weather[k];
      }
    }
    this._recorder?.recordInput(this.tick, 'weather', clean);
    return { ...this.grid.weather, wind: [...this.grid.weather.wind] };
  }

  setBiome(biomeId, { preserveCells = false, weather = null } = {}) {
    if (!BIOME_PRESETS[biomeId]) throw new Error(`Unknown biome: "${biomeId}"`);
    this._recorder?.recordInput(this.tick, 'biome', { biomeId, preserveCells, weather });
    if (!preserveCells) {
      this.grid.reset(biomeId, weather);
      return this.biomeId;
    }
    const preset = BIOME_PRESETS[biomeId];
    this.grid.biomeId = biomeId;
    this.setWeather({
      temperature: preset.climate.temperature,
      precipitation: preset.climate.precipitation,
      humidity: preset.climate.humidity,
      wind: [...preset.climate.wind],
      light: preset.climate.light,
      ...(weather ?? {})
    });
    return this.biomeId;
  }

  /* ---- impact ingestion ---- */

  enqueue({
    eventId = null,
    element,
    position = [0, 0, 0],
    shape = null,
    radius = 2.5,
    intensity = 1,
    ownerId = 'environment',
    abilityUid = null,
    castId = null,
    kind = 'terrain-impact',
    adjustment = null,
    tags = []
  }) {
    if (!isElement(element)) throw new Error(`Invalid element: "${element}"`);
    if (!Array.isArray(position) || position.length < 3 || !position.every(Number.isFinite)) {
      throw new Error('Invalid impact position');
    }
    if (!Number.isFinite(radius) || radius < 0 || radius > 250) {
      throw new Error('Invalid impact radius');
    }
    if (!Number.isFinite(intensity) || intensity < 0) {
      throw new Error('Invalid impact intensity');
    }

    if (adjustment && (!['temperature','moisture','charge','integrity','contamination','saturation'].includes(adjustment.channel)
      || !Number.isFinite(adjustment.delta) || Math.abs(adjustment.delta) > 1)) {
      throw new Error('Invalid normalized surface adjustment');
    }
    const pos = [snap3(position[0]), snap3(position[1]), snap3(position[2])];
    const normalizedShape = shape
      ? shape.kind === 'capsule'
        ? { kind: 'capsule', ax: snap3(shape.ax), az: snap3(shape.az), bx: snap3(shape.bx), bz: snap3(shape.bz), r: snap3(Math.max(0.4, shape.r ?? radius)) }
        : { kind: 'disc', x: snap3(shape.x ?? pos[0]), z: snap3(shape.z ?? pos[2]), r: snap3(Math.max(0.4, shape.r ?? radius)) }
      : { kind: 'disc', x: pos[0], z: pos[2], r: snap3(Math.max(0.4, radius)) };

    const seq = this.sequence++;
    const evt = {
      eventId: eventId ?? `genesis:${this.tick}:${seq}`,
      element,
      position: pos,
      shape: normalizedShape,
      radius: normalizedShape.r,
      intensity: snap3(clamp(intensity, 0, 3)),
      ownerId: ownerId ?? 'environment',
      abilityUid: abilityUid ?? null,
      castId: castId ?? null,
      kind,
      ...(adjustment ? {adjustment:{channel:adjustment.channel,delta:adjustment.delta}} : {}),
      tags: [...tags]
    };

    this.pending.push(evt);
    this._recorder?.recordInput(this.tick, 'impact', evt);
    return evt.eventId;
  }

  /* ---- simulation tick ---- */

  step(dt) {
    this._acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.25));
    const stepSize = 1 / this.tickRate;
    let guard = 0;
    while (this._acc >= stepSize && guard++ < 8) {
      this._acc -= stepSize;
      this.advance();
    }
    if (guard >= 8) this._acc = 0;
  }

  advance() {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.tick++;
    this.grid.revision++;

    const dt = 1 / this.tickRate;

    // 1. Ingest queued impacts in deterministic eventId order.
    const batch = this.pending
      .splice(0, this.maxMutationsPerTick)
      .sort((a, b) => (a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0));

    for (const evt of batch) {
      this._processImpact(evt);
    }

    // 2. Step ambient weather equilibrium.
    this._stepDecayAndWeather(this.grid.ambient, dt, true);
    this.grid.derive(this.grid.ambient);

    // 3. Double-buffered propagation across active cells.
    if (this.propagate && this.grid.cells.size > 0) {
      this._stepPropagation(dt);
    }

    // 4. Equilibrium decay, modifier expiration, saturation relaxation, re-derivation.
    for (const cell of this.grid.sortedCells()) {
      this._stepDecayAndWeather(cell, dt, false);
      cell.modifiers = cell.modifiers.filter((m) => m.expires > this.tick);
      this.grid.derive(cell);
    }

    // 5. Periodic deterministic pruning of settled cells.
    if (this.prune && this.tick % this.pruneEveryTicks === 0) {
      this.grid.pruneSettled();
    }

    // 6. Optional replay checkpoint.
    this._recorder?.onTick(this);

    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    this.stats.lastTickMs = Number(elapsed.toFixed(4));
    if (elapsed > this.stats.peakTickMs) this.stats.peakTickMs = this.stats.lastTickMs;
    this.stats.totalTickMs += elapsed;
    this.stats.ticksExecuted++;
  }

  _cellsInShape(shape) {
    const cs = this.grid.cellSize;
    let minX;
    let maxX;
    let minZ;
    let maxZ;
    const r = Math.max(shape.r, cs * 0.5);
    if (shape.kind === 'capsule') {
      minX = Math.min(shape.ax, shape.bx) - r;
      maxX = Math.max(shape.ax, shape.bx) + r;
      minZ = Math.min(shape.az, shape.bz) - r;
      maxZ = Math.max(shape.az, shape.bz) + r;
    } else {
      minX = shape.x - r;
      maxX = shape.x + r;
      minZ = shape.z - r;
      maxZ = shape.z + r;
    }

    const ix0 = Math.floor(minX / cs);
    const ix1 = Math.floor(maxX / cs);
    const iz0 = Math.floor(minZ / cs);
    const iz1 = Math.floor(maxZ / cs);
    const out = [];
    const pad = cs * Math.SQRT2 * 0.5;

    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iz = iz0; iz <= iz1; iz++) {
        const px = (ix + 0.5) * cs;
        const pz = (iz + 0.5) * cs;
        const d =
          shape.kind === 'capsule'
            ? segmentDist(shape.ax, shape.az, shape.bx, shape.bz, px, pz)
            : Math.hypot(px - shape.x, pz - shape.z);
        if (d > r + pad) continue;
        const falloff = r > cs ? clamp(1 - 0.5 * (d / r), 0.35, 1) : 1;
        out.push([ix, iz, falloff]);
      }
    }
    return out;
  }

  _processImpact(evt) {
    this.stats.impacts++;
    const touched = this._cellsInShape(evt.shape);
    const triggeredIds = new Set();
    const feedbackQueue = [];
    const ctx = {
      tick: this.tick,
      ticksFor: (s) => this.ticksFor(s),
      ambient: this.grid.ambient,
      weather: this.grid.weather
    };

    for (const [ix, iz, falloff] of touched) {
      const cell = this.grid.getIndex(ix, iz, this.tick);
      if (evt.adjustment) {
        const { channel, delta } = evt.adjustment;
        // Product deposition is a single recorded mutation. Re-running the
        // original elemental imprint here would double the energy at this site.
        cell[channel] += delta * falloff * (channel === 'temperature' ? 1320 : 1);
        cell.revision++;
        this.grid.derive(cell);
        continue;
      }
      // Saturation diminishing returns: repeated impacts on a saturated cell scale down smoothly.
      const prevElSat = cell.elementSaturation[evt.element] ?? 0;
      const damp = 1 / (1 + this.saturationDamping * (cell.saturation + prevElSat));
      const effectiveIntensity = evt.intensity * falloff * damp;

      // Evaluate matching environmental interactions (imprint -> catalyst -> escalation).
      const matches = evaluateInteractions(evt.element, cell, evt, this.grid.ambient);
      for (const interaction of matches) {
        interaction.apply(cell, effectiveIntensity, ctx);
        triggeredIds.add(interaction.id);
        this.stats.interactions++;
        if (interaction.category === 'catalyst') this.stats.catalysts++;
        if (interaction.category === 'escalation') this.stats.escalations++;
        if (interaction.ucsmFeedback && !feedbackQueue.some((f) => f.interactionId === interaction.id)) {
          feedbackQueue.push({
            interactionId: interaction.id,
            interactionName: interaction.name,
            category: interaction.category,
            feedback: interaction.ucsmFeedback,
            visualCue: interaction.visualCue
          });
        }
      }

      // Accumulate bounded cell & per-element saturation.
      const gain = this.saturationGain * evt.intensity * falloff;
      cell.elementSaturation[evt.element] = clamp(prevElSat + gain, 0, 1);
      cell.saturation = clamp(cell.saturation + gain * 0.85, 0, 1);
      cell.revision++;
      this.grid.derive(cell);
    }

    const record = {
      eventId: evt.eventId,
      tick: this.tick,
      element: evt.element,
      position: evt.position,
      radius: evt.radius,
      changedCells: touched.length,
      ownerId: evt.ownerId,
      abilityUid: evt.abilityUid,
      castId: evt.castId,
      interactions: [...triggeredIds].sort(),
      feedback: feedbackQueue
    };

    this.outbox.push(record);
    this.recentInteractions.push(record);
    if (this.recentInteractions.length > 64) this.recentInteractions.shift();

    for (const listener of this._listeners) {
      try {
        listener(record, this);
      } catch (err) {
        console.error('[genesis] interaction listener failed', err);
      }
    }
  }

  /**
   * Double-buffered propagation: computes all neighbor transfers from tick `t`
   * snapshot values first, then commits them in sorted cell-id order.
   */
  _stepPropagation(dt) {
    const cs = this.grid.cellSize;
    const [wx, wz] = this.grid.weather.wind;
    const windLen = Math.hypot(wx, wz);
    const active = this.grid.sortedCells();

    /** @type {Map<string, { ix:number, iz:number, dTemp:number, dMoist:number, dCharge:number, dContam:number, contamKind:string|null, ignite:number }>} */
    const deltas = new Map();
    const accFor = (ix, iz) => {
      const id = `${ix},${iz}`;
      let d = deltas.get(id);
      if (!d) {
        d = { ix, iz, dTemp: 0, dMoist: 0, dCharge: 0, dContam: 0, contamKind: null, ignite: 0 };
        deltas.set(id, d);
      }
      return d;
    };

    const amb = this.grid.ambient;

    for (const c of active) {
      const hasThermal = Math.abs(c.temperature - amb.temperature) > 8;
      const hasMoisture = c.moisture > amb.moisture + 0.14;
      const hasCharge = c.charge > 0.14 && c.conductivity >= 0.28;
      const hasContam = c.contamination > 0.16;
      const hasFire = c.burn >= 0.22 && c.flammability >= 0.02;

      if (!(hasThermal || hasMoisture || hasCharge || hasContam || hasFire)) continue;

      const srcAcc = accFor(c.ix, c.iz);

      for (let k = 0; k < NEIGHBORS.length; k++) {
        const [dx, dz, distScale] = NEIGHBORS[k];
        const nix = c.ix + dx;
        const niz = c.iz + dz;
        const n = this.grid.peekIndex(nix, niz);
        const alongWind = windLen > 1e-4 ? (dx * wx + dz * wz) / (windLen * distScale) : 0;
        const windFactor = Math.max(0.2, 1 + alongWind * Math.min(windLen, 14) * 0.16);
        const weight = (1 / distScale) * this.spreadRate;

        // 1. Thermal diffusion across temperature gradient.
        if (hasThermal) {
          const nTemp = n ? n.temperature : amb.temperature;
          const grad = c.temperature - nTemp;
          if (Math.abs(grad) > 6) {
            const kTherm = (c.base.thermalConductivity ?? 0.35) * 0.14 * weight * dt;
            const flow = grad * kTherm;
            if (n || Math.abs(flow) > 0.35) {
              const dst = accFor(nix, niz);
              dst.dTemp += flow;
              srcAcc.dTemp -= flow * 0.5;
            }
          }
        }

        // 2. Wind-driven combustion spread through flammable neighbors.
        if (hasFire) {
          const nx = (nix + 0.5) * cs;
          const nz = (niz + 0.5) * cs;
          let fuel;
          if (n) {
            fuel = n.burn > 0.25 ? 0 : n.flammability;
          } else {
            const m = this.grid._baseMaterial(nx, nz);
            fuel = m.flammability * (1 - amb.moisture * 0.82) * (1 - amb.ice * 0.65) * (1 - amb.snow * 0.72);
          }
          if (fuel >= 0.05) {
            const p = c.burn * fuel * 0.55 * this.spreadRate * windFactor * dt / distScale;
            if (hashU(this.seed, this.tick, c.ix * 7919 + dx, c.iz * 104729 + dz) < p) {
              const dst = accFor(nix, niz);
              dst.ignite = Math.max(dst.ignite, 0.42);
            }
          }
        }

        // 3. Moisture seepage across permeable ground.
        if (hasMoisture) {
          const nMoist = n ? n.moisture : amb.moisture;
          const grad = c.moisture - nMoist;
          if (grad > 0.12) {
            const perm = 0.25 + (c.base.permeability ?? 0.3) * 0.75;
            const flow = grad * 0.16 * perm * weight * dt;
            if (flow > 0.002) {
              const dst = accFor(nix, niz);
              dst.dMoist += flow;
              srcAcc.dMoist -= flow * 0.6;
            }
          }
        }

        // 4. Electrical conductivity chain propagation (fast along wet/metal paths).
        if (hasCharge) {
          const nCond = n ? n.conductivity : Math.max(amb.conductivity, 0.09);
          const nCharge = n ? n.charge : 0;
          const grad = c.charge - nCharge;
          if (grad > 0.1 && nCond >= 0.26) {
            const flow = grad * c.conductivity * nCond * 2.6 * weight * dt;
            if (flow > 0.004) {
              const dst = accFor(nix, niz);
              dst.dCharge += flow;
              srcAcc.dCharge -= flow * 0.35;
            }
          }
        }

        // 5. Contamination diffusion (accelerated by moisture & wind).
        if (hasContam) {
          const nContam = n ? n.contamination : 0;
          const nMoist = n ? n.moisture : amb.moisture;
          const grad = c.contamination - nContam;
          if (grad > 0.12) {
            const wetBoost = 1 + (c.moisture + nMoist) * 1.4;
            const flow = grad * 0.09 * wetBoost * windFactor * weight * dt;
            if (flow > 0.002) {
              const dst = accFor(nix, niz);
              dst.dContam += flow;
              dst.contamKind ??= c.contaminationKind;
              srcAcc.dContam -= flow * 0.45;
            }
          }
        }
      }
    }

    // Apply accumulated deltas in sorted key order for determinism.
    const keys = [...deltas.keys()].sort();
    for (const id of keys) {
      const d = deltas.get(id);
      const significant =
        Math.abs(d.dTemp) > 0.05 ||
        Math.abs(d.dMoist) > 0.001 ||
        Math.abs(d.dCharge) > 0.002 ||
        Math.abs(d.dContam) > 0.001 ||
        d.ignite > 0;
      if (!significant) continue;

      const cell = this.grid.getIndex(d.ix, d.iz, this.tick);
      cell.temperature += d.dTemp;
      cell.moisture = clamp(cell.moisture + d.dMoist);
      cell.charge = clamp(cell.charge + d.dCharge);
      if (d.dContam > 0) {
        cell.contamination = clamp(cell.contamination + d.dContam);
        if (cell.contaminationKind === 'none' && d.contamKind && d.contamKind !== 'none') {
          cell.contaminationKind = d.contamKind;
        }
      } else if (d.dContam < 0) {
        cell.contamination = clamp(cell.contamination + d.dContam);
      }
      if (d.ignite > 0 && cell.burn < 0.3) {
        cell.burn = clamp(cell.burn + d.ignite);
        cell.temperature = Math.max(cell.temperature, 130);
        this.outbox.push({
          eventId: `spread:${this.tick}:${cell.id}`,
          tick: this.tick,
          element: 'fire',
          position: [cell.x, 0, cell.z],
          radius: this.grid.cellSize * 0.75,
          changedCells: 1,
          ownerId: 'environment',
          abilityUid: 'environment/wildfire',
          castId: null,
          interactions: ['env:fire:ignition'],
          feedback: []
        });
      }
      cell.revision++;
      this.stats.propagations++;
    }
  }

  /** Weather forcing + natural equilibrium decay for one cell over `dt`. */
  _stepDecayAndWeather(c, dt, isAmbient) {
    const w = this.grid.weather;
    const stasis = !isAmbient && c.modifiers.some((m) => m.type === 'stasis-lock' || m.type === 'delayed');
    const decayScale = stasis ? 0.25 : 1;

    // Temperature relaxes toward weather equilibrium + active combustion heat.
    const fireHeat = c.burn * (c.flammability > 0.02 ? 1 : 0.35);
    const targetTemp = w.temperature + fireHeat * 620;
    const coolRate = (fireHeat > 0.05 ? 45 : 3.2) * decayScale;
    const heatRate = (fireHeat > 0.05 ? 120 : 3.2) * decayScale;
    c.temperature += clamp(targetTemp - c.temperature, -coolRate * dt, heatRate * dt);

    // Moisture: precipitation adds, dry air & elevated temperature evaporate, drainage reduces.
    const rainGain = w.precipitation * (w.temperature > 0 ? 0.032 : 0.005) * dt;
    const dryLoss = (1 - w.humidity) * 0.015 * dt * decayScale;
    const heatEvap = Math.max(c.temperature - 28, 0) * 0.00018 * dt * decayScale;
    const drainLoss = c.base.id === 'water' ? 0 : c.base.permeability * c.moisture * 0.008 * dt * decayScale;
    c.moisture = c.base.id === 'water' ? 1 : clamp(c.moisture + rainGain - dryLoss - heatEvap - drainLoss);

    // Snow & ice phase transitions coupled to temperature and moisture.
    const snowGain = w.precipitation > 0 && w.temperature < 0 ? 0.025 * w.precipitation * dt : 0;
    const snowMelt = c.temperature > 0 ? 0.008 * dt * (1 + c.temperature * 0.03) * decayScale : 0;
    c.snow = clamp(c.snow + snowGain - snowMelt);
    if (snowMelt > 0 && c.snow > 0) c.moisture = clamp(c.moisture + snowMelt * 0.45);

    const freezeGain = c.temperature < 0 ? c.moisture * 0.022 * dt : 0;
    const iceMelt = c.temperature > 2 ? 0.02 * dt * (1 + (c.temperature - 2) * 0.02) * decayScale : 0;
    c.ice = clamp(c.ice + freezeGain - iceMelt);
    if (iceMelt > 0 && c.ice > 0) c.moisture = clamp(c.moisture + iceMelt * 0.35);

    // Combustion & scorch lifecycle.
    if (c.burn > 0 && c.flammability > 0.02) {
      c.integrity = clamp(c.integrity - c.burn * c.flammability * 0.05 * dt);
      c.burn = clamp(c.burn + (0.11 * c.flammability - 0.035 - 0.22 * (1 - c.integrity) ** 2) * dt);
    } else {
      c.burn = clamp(c.burn - 0.09 * dt * decayScale);
    }
    c.burn = clamp(c.burn - (w.precipitation * 0.14 + c.moisture * 0.28) * dt);
    c.scorch = clamp(c.scorch + c.burn * 0.28 * dt - (0.001 + w.precipitation * 0.003) * dt * decayScale);

    // Regrowth of damaged organic/flammable surfaces once fire dies.
    if (c.burn < 0.02 && c.integrity < 1 && c.base.flammability > 0.3 && c.contamination < 0.4) {
      c.integrity = clamp(c.integrity + (0.001 + c.growth * 0.007) * dt);
    }

    // Electrical charge decays quickly unless sustained; purity suppresses contamination.
    c.charge = clamp(c.charge - (0.18 + (1 - c.conductivity) * 0.12) * dt * decayScale);
    const contamDecay = (0.012 + c.purity * 0.08 + w.precipitation * 0.012) * (1.2 - (c.base.contaminationRetention ?? 0.5) * 0.5);
    c.contamination = clamp(c.contamination - contamDecay * dt * decayScale);
    c.purity = clamp(c.purity - 0.025 * dt * decayScale);

    // Contamination slowly withers organic growth.
    if (c.contamination > 0.35 && c.growth > 0) {
      c.growth = clamp(c.growth - c.contamination * 0.015 * dt);
    }

    // Visual atmosphere, brittleness, and saturation decay.
    c.obscurity = clamp(c.obscurity - 0.055 * dt * decayScale);
    c.luminance += (w.light - c.luminance) * 0.04 * dt * decayScale;
    c.brittleness = clamp(c.brittleness - 0.025 * dt * decayScale);

    const baseGrowth = c.base.id === 'vegetation' ? 0.5 : c.base.id === 'organic' ? 0.3 : 0;
    if (c.growth > baseGrowth) c.growth = clamp(c.growth - 0.006 * dt * decayScale);

    c.saturation = clamp(c.saturation - this.saturationDecayRate * dt * decayScale);
    for (const el of Object.keys(c.elementSaturation)) {
      const next = c.elementSaturation[el] - this.saturationDecayRate * 1.15 * dt * decayScale;
      if (next <= 0.002) delete c.elementSaturation[el];
      else c.elementSaturation[el] = next;
    }
  }

  /* ---- outbox, snapshots & metrics ---- */

  drain() {
    const out = this.outbox;
    this.outbox = [];
    return out;
  }

  stateHash() {
    // Grid hash (weather, ambient, every cell) plus the engine-level state that
    // determines future ticks: seed/sequence drive deterministic event ids and
    // propagation rolls, pending impacts are already-committed future mutations,
    // and the propagation/saturation knobs change every subsequent step.
    return fnv1a32(
      `${this.grid.stateHash(this.tick)}|${canonicalStringify({
        seed: this.seed,
        sequence: this.sequence,
        tickRate: this.tickRate,
        propagate: this.propagate,
        spreadRate: this.spreadRate,
        saturationDamping: this.saturationDamping,
        saturationGain: this.saturationGain,
        saturationDecayRate: this.saturationDecayRate,
        prune: this.prune,
        pruneEveryTicks: this.pruneEveryTicks,
        maxMutationsPerTick: this.maxMutationsPerTick,
        pending: this.pending
      })}`
    );
  }

  snapshot() {
    return this.grid.snapshot({
      tick: this.tick,
      tickRate: this.tickRate,
      seed: this.seed,
      sequence: this.sequence,
      // Impacts queued but not yet applied are simulation state: without them a
      // snapshot taken (or a recording started) mid-combat silently drops them.
      pending: structuredClone(this.pending),
      stateHash: this.stateHash()
    });
  }

  restore(snap) {
    if (snap.tickRate && snap.tickRate !== this.tickRate) {
      throw new Error(`Tick rate mismatch: snapshot=${snap.tickRate}, engine=${this.tickRate}`);
    }
    this.grid.restore(snap);
    this.tick = snap.tick ?? 0;
    this.seed = (snap.seed ?? this.seed) >>> 0;
    this.sequence = snap.sequence ?? 0;
    this.pending = Array.isArray(snap.pending) ? structuredClone(snap.pending) : [];
    this.outbox = [];
    this._acc = 0;
  }

  reset(biomeId = this.biomeId, weather = null) {
    this.grid.reset(biomeId, weather);
    this.tick = 0;
    this.sequence = 0;
    this._acc = 0;
    this.pending = [];
    this.outbox = [];
    this.recentInteractions = [];
    this.stats = {
      impacts: 0,
      interactions: 0,
      catalysts: 0,
      escalations: 0,
      propagations: 0,
      lastTickMs: 0,
      peakTickMs: 0,
      totalTickMs: 0,
      ticksExecuted: 0
    };
  }

  metrics() {
    const meanTickMs = this.stats.ticksExecuted > 0 ? this.stats.totalTickMs / this.stats.ticksExecuted : 0;
    return {
      tick: this.tick,
      tickRate: this.tickRate,
      biomeId: this.biomeId,
      cellSize: this.cellSize,
      activeCells: this.grid.cells.size,
      maxCells: this.grid.maxCells,
      evictions: this.grid.evictions,
      pruned: this.grid.pruned,
      stateHash: this.stateHash(),
      impacts: this.stats.impacts,
      interactions: this.stats.interactions,
      catalysts: this.stats.catalysts,
      escalations: this.stats.escalations,
      propagations: this.stats.propagations,
      lastTickMs: this.stats.lastTickMs,
      meanTickMs: Number(meanTickMs.toFixed(4)),
      peakTickMs: this.stats.peakTickMs
    };
  }
}

export function createWorldStateEngine(options = {}) {
  return new ElementalWorldEngine(options);
}
