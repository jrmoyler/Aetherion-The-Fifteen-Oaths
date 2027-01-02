// Small co-op worlds. One process runs several isolated simulations: the open world, where a client
// that names no world arrives, and hosted worlds reached by join code. A hosted world with nobody in
// it is saved and put to sleep (its simulation is dropped) and wakes when somebody uses the code.
import { randomBytes, randomInt } from 'node:crypto';
import { createSim } from '../../shared/sim/index.js';
import { createWorldStore } from './persistence.js';

// Nothing that can be misread aloud or on paper: no 0/O, 1/I/L, 2/Z, 5/S, 8/B, U/V, and no A or E to spell with.
const ALPHABET = 'CDFGHJKMNPQRTVWXY34679';
export const CODE_LENGTH = 8; // 22^8, about 5.5e10
const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

export function newCode() {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}
/** Codes are typed by people: case, spaces and dashes do not matter. */
export function normalizeCode(v) {
  const s = typeof v === 'string' ? v.toUpperCase().replace(/[\s\-–—]/g, '') : '';
  return CODE_RE.test(s) ? s : null;
}
export const showCode = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;

/** Token bucket per key (an address). `take` spends one and returns false when none is left. */
export function createLimiter({ burst, refillMs }) {
  const m = new Map();
  const level = (k, t) => { const b = m.get(k); return b ? Math.min(burst, b.n + (t - b.t) / refillMs) : burst; };
  return {
    ok: (k, t = Date.now()) => level(k, t) >= 1,
    take(k, t = Date.now()) {
      const n = level(k, t);
      if (n < 1) return false;
      m.set(k, { n: n - 1, t });
      if (m.size > 5000) for (const key of m.keys()) if (level(key, t) >= burst) m.delete(key);
      return true;
    },
  };
}

/**
 * cfg: {dataDir, seed, bots, worldPlayers, maxWorlds, maxSavedWorlds, simOpts}
 * A world: {id, code|null, name, meta, sim|null, store|null, conns, outBufs, sessions}
 */
export function createWorlds(cfg, log) {
  const disk = createWorldStore(cfg.dataDir);
  const worlds = new Map(); // id -> world
  const byCode = new Map(); // code -> world

  function register(meta) {
    const w = { id: meta.id, code: meta.code ?? null, name: meta.name, meta, sim: null, store: null, conns: new Map(), outBufs: new Map(), sessions: new Map() };
    worlds.set(w.id, w);
    if (w.code) byCode.set(w.code, w);
    return w;
  }
  const saved = disk.loadAll();
  const open = register({ ...saved.find((m) => m.id === 'open'), v: 1, id: 'open', code: null, name: 'The Open Road' });
  for (const m of saved) {
    if (m.id === 'open') continue;
    const code = normalizeCode(m.code);
    if (!code || byCode.has(code)) { console.error('[aetherion] world without a usable code left on disk:', m.id); continue; }
    register({ ...m, code, name: typeof m.name === 'string' ? m.name.slice(0, 48) : 'A hosted world' });
  }

  const storeOf = (w) => disk.characters(w.id);
  const awake = () => [...worlds.values()].filter((w) => w.sim);

  /** Start (or return) a world's simulation. Null when the process already runs as many as it may. */
  function wake(w) {
    if (w.sim) return w;
    if (w !== open && awake().length >= cfg.maxWorlds) return null;
    w.store ??= storeOf(w);
    const hour = Number(w.meta.hour);
    w.sim = createSim({
      seed: cfg.seed, bots: cfg.bots, campaign: 'shared', bonds: w.meta.parties ?? [], wars: w.meta.wars ?? null, onWars: () => saveMeta(w), halls: w.meta.halls ?? null, onHalls: () => saveMeta(w), regional: w.meta.regional ?? null, onRegional: () => saveMeta(w), clock: () => Date.now(),
      ...(hour >= 0 && hour < 24 && { startHour: hour }),
      ...(w.meta.lands && { lands: { of: w.meta.lands, away: Math.max(0, Date.now() - (Number(w.meta.lastUsed) || Date.now())) } }),
      persistence: w.store, log, ...cfg.simOpts,
    });
    return w;
  }
  function saveMeta(w) {
    if (w.sim) Object.assign(w.meta, { hour: w.sim.timeOfDay(), parties: w.sim.bonds(), lands: w.sim.lands(), wars: w.sim.wars(), regional: w.sim.regional(), halls: w.sim.halls() });
    w.meta.lastUsed = Date.now();
    return disk.save(w.meta);
  }
  /** Save and drop an empty hosted world. The open world stays up: it is where strangers to the code land. */
  function sleep(w) {
    if (w === open || !w.sim || w.sessions.size) return false;
    w.sim.saveAll();
    saveMeta(w);
    w.sim = null;
    w.outBufs.clear();
    const store = w.store;
    // Keep the store until its writes land, so an immediate rejoin never reads a stale file.
    store.flush().then(ok => {
      if (ok && !w.sim && w.store === store && !store.stats().inFlight) w.store = null;
    });
    log(`world ${w.id} asleep`);
    return true;
  }
  function create(name) {
    if (awake().length >= cfg.maxWorlds || worlds.size > cfg.maxSavedWorlds) return null;
    let code;
    do code = newCode(); while (byCode.has(code));
    const w = register({ v: 1, id: randomBytes(8).toString('hex'), code, name, createdAt: Date.now() });
    wake(w);
    saveMeta(w);
    return w;
  }
  async function close() {
    for (const w of awake()) { w.sim.saveAll(); saveMeta(w); }
    const results = await Promise.all([...worlds.values()].map((w) => w.store?.flush()));
    await disk.flush();
    if (results.includes(false)) throw new Error('Character saves remain unwritten after retry');
  }

  wake(open);
  return { open, worlds, awake, find: (code) => byCode.get(code) ?? null, storeOf, wake, sleep, create, saveMeta, close };
}
