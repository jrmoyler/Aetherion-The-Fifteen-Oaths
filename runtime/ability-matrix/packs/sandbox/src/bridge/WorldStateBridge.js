/**
 * Project Genesis — Sandbox World State Bridge (JS, postMessage & URL).
 *
 *   window.matrix.worldState.state()
 *   window.matrix.worldState.sample(x, z)
 *   window.matrix.worldState.impact({ element: 'fire', position: [0,0,6], radius: 3 })
 *   window.matrix.worldState.setBiome('volcano')
 *   window.matrix.worldState.setWeather({ precipitation: 0.8, temperature: -4 })
 *   window.matrix.worldState.interactions()
 *   window.matrix.worldState.replay.start() / stop() / verify(rec)
 *   window.matrix.worldState.debug.setOverlay('temperature' | 'moisture' | 'conductivity' | 'contamination' | 'saturation' | 'composite' | 'off')
 *   window.matrix.worldState.adapter.exportSurfaceSnapshot() / importSurfaceSnapshot(snap)
 *
 *   URL flags: ?biome=volcano &worldOverlay=composite &worldDebug=1 &worldState=0
 */
import {
  BIOME_PRESETS,
  ENVIRONMENTAL_INTERACTIONS,
  INTERACTION_COUNT,
  allCastableWorldProfiles,
  verifyReplay,
  replayToTick
} from '../world/genesis/index.js';
import { OVERLAY_MODES } from '../world/genesis/WorldStateOverlay.js';

const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function installWorldStateBridge(
  app,
  { engine, adapter, bridge, overlay, recorder, panel },
  { matrix = globalThis.window?.matrix } = {}
) {
  const post = (message) => {
    const w = globalThis.window;
    if (w?.parent && w.parent !== w) w.parent.postMessage({ ...message, pack: 'sandbox' }, '*');
  };

  const syncNow = () => {
    const p = app?.character?.position;
    overlay?.sync?.(p?.x ?? 0, p?.z ?? 0, true);
  };

  const api = {
    engine,
    adapter: {
      version: adapter.version,
      schema: adapter.schema,
      contract: adapter.contract,
      biomes: () => adapter.biomes(),
      exportSurfaceSnapshot: () => adapter.exportSurfaceSnapshot(),
      importSurfaceSnapshot: (snap) => {
        const res = adapter.importSurfaceSnapshot(snap);
        syncNow();
        return res;
      }
    },
    state: () => ({
      ...engine.metrics(),
      weather: { ...engine.weather, wind: [...engine.weather.wind] },
      overlay: overlay?.debugMode ?? 'off',
      bridge: bridge.summary(),
      interactionCount: INTERACTION_COUNT,
      adapterVersion: adapter.version
    }),
    sample: (x, z) => engine.sample(x, z),
    peek: (x, z) => {
      const c = engine.peek(x, z);
      return c ? engine.grid.viewOf(c) : null;
    },
    tractionAt: (x, z) => engine.tractionAt(x, z),
    impact: (event) => {
      const id = engine.enqueue(event);
      return id;
    },
    step: (dt = 1 / 30) => {
      const fb = bridge.step(dt);
      syncNow();
      return { tick: engine.tick, feedback: fb.length, activeCells: engine.cells.size };
    },
    setBiome: (biomeId, opts) => {
      const id = adapter.setBiome(biomeId, opts);
      syncNow();
      return id;
    },
    biomes: () => adapter.biomes(),
    setWeather: (patch) => {
      const w = engine.setWeather(patch);
      syncNow();
      return w;
    },
    interactions: () =>
      ENVIRONMENTAL_INTERACTIONS.map((i) => ({
        id: i.id,
        element: i.element,
        category: i.category,
        name: i.name,
        summary: i.summary,
        condition: i.condition,
        visualCue: i.visualCue
      })),
    castableProfiles: () => allCastableWorldProfiles(),
    snapshot: () => engine.snapshot(),
    restore: (snap) => {
      engine.restore(snap);
      syncNow();
      return engine.metrics();
    },
    reset: (biomeId) => {
      engine.reset(biomeId ?? engine.biomeId);
      syncNow();
      return engine.metrics();
    },
    replay: {
      start: () => recorder.start(),
      stop: () => recorder.stop(),
      last: () => recorder.lastRecording,
      verify: (rec = recorder.lastRecording) => {
        if (!rec) throw new Error('No replay recording available');
        const res = verifyReplay(rec);
        return {
          ok: res.ok,
          verified: res.verified,
          startTick: res.startTick,
          endTick: res.endTick,
          verifiedCheckpoints: res.verifiedCheckpoints,
          expectedHash: res.expectedHash,
          actualHash: res.actualHash,
          mismatch: res.mismatch
        };
      },
      seek: (targetTick, rec = recorder.lastRecording) => {
        if (!rec) throw new Error('No replay recording available');
        const res = replayToTick(rec, targetTick);
        engine.restore(res.engine.snapshot());
        syncNow();
        return { tick: engine.tick, stateHash: engine.stateHash(), ok: res.ok };
      }
    },
    debug: {
      modes: () => [...OVERLAY_MODES],
      getOverlay: () => overlay?.debugMode ?? 'off',
      setOverlay: (mode) => {
        const next = overlay.setMode(mode);
        syncNow();
        panel?._syncButtons?.();
        return next;
      },
      open: () => panel?.open?.(true),
      close: () => panel?.close?.(),
      toggle: () => panel?.toggle?.(),
      probe: (x, z) => {
        const px = Number.isFinite(x) ? x : app?.character?.position?.x ?? 0;
        const pz = Number.isFinite(z) ? z : app?.character?.position?.z ?? 0;
        return engine.sample(px, pz);
      },
      metrics: () => ({
        ...engine.metrics(),
        overlayUploads: overlay?.uploads ?? 0,
        lastUploadMs: overlay?.lastUploadMs ?? 0,
        deviceTier: overlay?.profile?.tier ?? 'desktop'
      })
    }
  };

  if (matrix) matrix.worldState = api;

  const OPS = {
    state: () => api.state(),
    sample: (d) => api.sample(d.x ?? 0, d.z ?? 0),
    impact: (d) => api.impact(d.event ?? d),
    setBiome: (d) => api.setBiome(d.biomeId, d.options),
    biomes: () => api.biomes(),
    setWeather: (d) => api.setWeather(d.patch ?? d.weather),
    interactions: () => api.interactions(),
    snapshot: () => api.snapshot(),
    restore: (d) => api.restore(d.snapshot),
    reset: (d) => api.reset(d.biomeId),
    'debug.setOverlay': (d) => api.debug.setOverlay(d.mode),
    'debug.metrics': () => api.debug.metrics(),
    'replay.start': () => api.replay.start(),
    'replay.stop': () => api.replay.stop(),
    'replay.verify': (d) => api.replay.verify(d.recording),
    'adapter.export': () => api.adapter.exportSurfaceSnapshot(),
    'adapter.import': (d) => api.adapter.importSurfaceSnapshot(d.snapshot)
  };

  globalThis.window?.addEventListener?.('message', async (event) => {
    const data = event.data;
    if (!data || data.matrix !== 'worldState') return;
    const op = OPS[data.op] ? data.op : 'state';
    try {
      const result = await OPS[op](data);
      post({ matrix: 'worldState', op, id: data.id, result: plain(result) });
    } catch (error) {
      post({ matrix: 'worldState', op, id: data.id, error: String(error?.message ?? error) });
    }
  });

  // URL query parameters.
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  if (params.get('worldState') === '0') bridge.enabled = false;
  const biome = params.get('biome');
  if (biome && BIOME_PRESETS[biome]) adapter.setBiome(biome);
  const overlayParam = params.get('worldOverlay');
  if (overlayParam && OVERLAY_MODES.includes(overlayParam)) overlay.setMode(overlayParam);
  if (params.get('worldDebug') === '1') panel?.open?.(true);

  syncNow();
  return api;
}
