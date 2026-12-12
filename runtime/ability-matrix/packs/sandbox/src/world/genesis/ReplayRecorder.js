/**
 * Project Genesis — Deterministic Simulation Recorder & Replay Verifier.
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Captures every external input (`impact`, `weather`, `biome`) at its exact
 * simulation tick along with periodic canonical state hashes. Replaying a
 * recording into a fresh `ElementalWorldEngine` verifies bit-for-bit
 * determinism at every checkpoint and at `finalTick`.
 */
import { ElementalWorldEngine } from './ElementalWorldEngine.js';

export const REPLAY_SCHEMA = 'genesis-replay@1';

export class ReplayRecorder {
  constructor(engine, { checkpointInterval = 15 } = {}) {
    this.engine = engine;
    this.checkpointInterval = Math.max(1, Math.floor(checkpointInterval));
    this.recording = false;
    this._startTick = 0;
    this._seq = 0;
    this._inputs = [];
    this._checkpoints = [];
    this._initialSnapshot = null;
    this._config = null;
    this.lastRecording = null;
  }

  start() {
    const e = this.engine;
    this.recording = true;
    this._startTick = e.tick;
    this._seq = 0;
    this._inputs = [];
    this._checkpoints = [];
    this._initialSnapshot = e.snapshot();
    this._config = {
      biomeId: e.biomeId,
      cellSize: e.cellSize,
      tickRate: e.tickRate,
      maxCells: e.grid.maxCells,
      maxMutationsPerTick: e.maxMutationsPerTick,
      pruneEveryTicks: e.pruneEveryTicks,
      seed: e.seed,
      propagate: e.propagate,
      spreadRate: e.spreadRate,
      saturationDamping: e.saturationDamping,
      saturationGain: e.saturationGain,
      saturationDecayRate: e.saturationDecayRate,
      prune: e.prune
    };
    this._checkpoints.push({
      tick: e.tick,
      stateHash: e.stateHash(),
      activeCells: e.cells.size,
      interactions: e.stats.interactions
    });
    e.attachRecorder(this);
    return { startedAtTick: this._startTick, stateHash: e.stateHash() };
  }

  recordInput(tick, kind, payload) {
    if (!this.recording) return;
    this._inputs.push({
      tick,
      seq: this._seq++,
      kind,
      payload: structuredClone(payload)
    });
  }

  onTick(engine) {
    if (!this.recording) return;
    if ((engine.tick - this._startTick) % this.checkpointInterval === 0) {
      this._checkpoints.push({
        tick: engine.tick,
        stateHash: engine.stateHash(),
        activeCells: engine.cells.size,
        interactions: engine.stats.interactions
      });
    }
  }

  stop() {
    const e = this.engine;
    e.attachRecorder(null);
    this.recording = false;
    const finalHash = e.stateHash();
    const lastCp = this._checkpoints[this._checkpoints.length - 1];
    if (!lastCp || lastCp.tick !== e.tick) {
      this._checkpoints.push({
        tick: e.tick,
        stateHash: finalHash,
        activeCells: e.cells.size,
        interactions: e.stats.interactions
      });
    }
    const bundle = {
      schema: REPLAY_SCHEMA,
      config: structuredClone(this._config),
      initialSnapshot: structuredClone(this._initialSnapshot),
      startTick: this._startTick,
      finalTick: e.tick,
      finalHash,
      inputs: this._inputs.map((item) => structuredClone(item)),
      checkpoints: this._checkpoints.map((cp) => ({ ...cp }))
    };
    this.lastRecording = bundle;
    return bundle;
  }
}

function finalTickInputs(byTick, recording) {
  return byTick.get(recording.finalTick) ?? [];
}

function applyRecordedInput(engine, input) {
  switch (input.kind) {
    case 'impact':
      engine.enqueue(input.payload);
      break;
    case 'weather':
      engine.setWeather(input.payload);
      break;
    case 'biome':
      engine.setBiome(input.payload.biomeId, {
        preserveCells: input.payload.preserveCells,
        weather: input.payload.weather
      });
      break;
    default:
      throw new Error(`Unknown replay input kind: "${input.kind}"`);
  }
}

/**
 * Reconstruct an engine from a `genesis-replay@1` recording and advance to
 * `targetTick` (defaulting to `recording.finalTick`), checking every checkpoint hash.
 */
export function verifyReplay(recording, { targetTick = null, materialAt = null } = {}) {
  if (!recording || recording.schema !== REPLAY_SCHEMA) {
    throw new Error(`Invalid replay schema: "${recording?.schema}"`);
  }
  const endTick = targetTick === null ? recording.finalTick : Math.max(recording.startTick, Math.min(targetTick, recording.finalTick));
  const engine = new ElementalWorldEngine({ ...recording.config, materialAt });
  engine.restore(recording.initialSnapshot);

  const byTick = new Map();
  for (const input of recording.inputs) {
    if (!byTick.has(input.tick)) byTick.set(input.tick, []);
    byTick.get(input.tick).push(input);
  }
  for (const list of byTick.values()) list.sort((a, b) => a.seq - b.seq);

  const checkpointsByTick = new Map(recording.checkpoints.map((cp) => [cp.tick, cp]));
  let verifiedCheckpoints = 0;
  let mismatch = null;

  // Inputs recorded at `finalTick` were applied by the live engine *after* its
  // last advance and *before* `stop()` captured `finalHash` (weather and biome
  // changes mutate state immediately; impacts queue into `pending`). The final
  // checkpoint `stop()` appends for that tick therefore describes the
  // post-input state, so it must be checked after those inputs are applied —
  // not when the replay first arrives at `finalTick`.
  const finalInputs = finalTickInputs(byTick, recording);
  const deferFinalCheckpoint =
    endTick === recording.finalTick &&
    finalInputs.length > 0 &&
    checkpointsByTick.get(endTick)?.stateHash === recording.finalHash;

  const checkNow = () => {
    if (deferFinalCheckpoint && engine.tick === endTick) return;
    const cp = checkpointsByTick.get(engine.tick);
    if (!cp) return;
    const actualHash = engine.stateHash();
    if (actualHash !== cp.stateHash) {
      mismatch ??= { tick: engine.tick, expectedHash: cp.stateHash, actualHash };
    } else {
      verifiedCheckpoints++;
    }
  };

  checkNow();

  while (engine.tick < endTick) {
    const due = byTick.get(engine.tick);
    if (due) {
      for (const item of due) applyRecordedInput(engine, item);
    }
    engine.advance();
    checkNow();
  }

  if (endTick === recording.finalTick) {
    // Apply final-tick inputs in recorded order before any final comparison.
    // (Scrubbing to an intermediate tick deliberately does not do this: a
    // checkpoint at that tick describes the state before its inputs.)
    for (const item of finalInputs) applyRecordedInput(engine, item);
    if (deferFinalCheckpoint) {
      const cp = checkpointsByTick.get(engine.tick);
      const actualHash = engine.stateHash();
      if (cp && actualHash !== cp.stateHash) {
        mismatch ??= { tick: engine.tick, expectedHash: cp.stateHash, actualHash };
      } else if (cp) {
        verifiedCheckpoints++;
      }
    }
  }

  const actualFinalHash = engine.stateHash();
  const fullRun = endTick === recording.finalTick;
  if (fullRun && actualFinalHash !== recording.finalHash) {
    mismatch ??= { tick: engine.tick, expectedHash: recording.finalHash, actualHash: actualFinalHash };
  }

  return {
    ok: mismatch === null,
    verified: mismatch === null,
    fullRun,
    startTick: recording.startTick,
    endTick: engine.tick,
    verifiedCheckpoints,
    expectedHash: fullRun ? recording.finalHash : checkpointsByTick.get(engine.tick)?.stateHash ?? null,
    actualHash: actualFinalHash,
    mismatch,
    engine
  };
}

/** Deterministic scrubber: replay a recording to any intermediate tick. */
export function replayToTick(recording, targetTick, options = {}) {
  return verifyReplay(recording, { ...options, targetTick });
}
