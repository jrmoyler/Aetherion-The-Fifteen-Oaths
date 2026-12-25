// Persistence. Characters: one JSON file per character token under <dir>/characters/. Hosted worlds:
// <dataDir>/worlds/<id>/world.json (name, join code, parties, hour) beside that world's own characters/.
// The open world keeps its characters in <dataDir>/characters/, where every save made before hosted
// worlds existed already lives: those files are read in place and never moved or rewritten in bulk.
// Reads are synchronous (small files, only on join) and cached; writes are asynchronous and
// atomic (write temp file, fsync, rename), serialized per token, and flushable on shutdown.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const TOKEN_RE = /^[a-f0-9]{16,64}$/;

async function writeAtomic(f, data) {
  const tmp = `${f}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  const fh = await fsp.open(tmp, 'wx');
  try {
    try {
      await fh.writeFile(data);
      await fh.sync();
    } finally { await fh.close(); }
    await fsp.rename(tmp, f);
  } catch (error) {
    await fsp.unlink(tmp).catch(() => {});
    throw error;
  }
}

export function createStore(dataDir) {
  const dir = path.join(dataDir, 'characters');
  fs.mkdirSync(dir, { recursive: true });
  const cache = new Map(); // token -> JSON string (snapshot, detached from live sim objects)
  const writing = new Map(); // token -> Promise
  const pending = new Map(); // token -> latest data waiting behind an in-flight write
  const failed = new Set();
  let writes = 0, errors = 0;

  const file = (token) => path.join(dir, `${token}.json`);

  function load(token) {
    if (!TOKEN_RE.test(token)) return null;
    try {
      let json = cache.get(token);
      if (json === undefined) { json = fs.readFileSync(file(token), 'utf8'); cache.set(token, json); }
      return JSON.parse(json);
    } catch { return null; }
  }

  async function writeFile(token, data) {
    await writeAtomic(file(token), data);
    failed.delete(token);
    writes++;
  }

  function save(token, data) {
    if (!TOKEN_RE.test(token)) return;
    data = JSON.stringify(data);
    cache.set(token, data);
    if (writing.has(token)) { pending.set(token, data); return; }
    const run = (d) => {
      const p = writeFile(token, d).catch((e) => { failed.add(token); errors++; console.error('[persist] character write failed', e.code); })
        .finally(() => {
          writing.delete(token);
          if (pending.has(token)) { const next = pending.get(token); pending.delete(token); writing.set(token, run(next)); }
        });
      return p;
    };
    writing.set(token, run(data));
  }

  async function flush() {
    while (writing.size) await Promise.all([...writing.values()]);
    // Retry the newest snapshot once. A disk outage must neither spin forever
    // nor let the sleeping world evict a save that exists only in memory.
    for (const token of failed) save(token, JSON.parse(cache.get(token)));
    while (writing.size) await Promise.all([...writing.values()]);
    return failed.size === 0;
  }

  return { load, save, flush, stats: () => ({ cached: cache.size, writes, errors, unsaved: failed.size, inFlight: writing.size }) };
}

const ID_RE = /^[a-f0-9]{16}$/;

/** Index of hosted worlds on disk. Unreadable entries are left alone and reported, never deleted. */
export function createWorldStore(dataDir, { onError = (...a) => console.error(...a) } = {}) {
  const root = path.join(dataDir, 'worlds');
  fs.mkdirSync(root, { recursive: true });
  const metaFile = (id) => path.join(root, id, 'world.json');
  const unsaved = new Map(); // id -> latest failed metadata snapshot
  const chains = new Map(); // id -> tail of its write queue

  function loadAll() {
    const out = [];
    for (const id of fs.readdirSync(root)) {
      if (id !== 'open' && !ID_RE.test(id)) continue;
      try {
        const m = JSON.parse(fs.readFileSync(metaFile(id), 'utf8'));
        if (m && typeof m === 'object') out.push({ ...m, id });
      } catch (e) { onError('[persist] skipped unreadable world', id, e.message); }
    }
    return out;
  }
  function save(meta) {
    const json = JSON.stringify(meta);
    const run = (chains.get(meta.id) ?? Promise.resolve()).then(async () => {
      await fsp.mkdir(path.join(root, meta.id), { recursive: true });
      await writeAtomic(metaFile(meta.id), json);
      unsaved.delete(meta.id);
    }).catch((e) => {
      unsaved.set(meta.id, json);
      onError('[persist] world write failed', meta.id, e.message);
    })
      .finally(() => { if (chains.get(meta.id) === run) chains.delete(meta.id); });
    chains.set(meta.id, run);
    return run;
  }
  async function flush() {
    while (chains.size) await Promise.all([...chains.values()]);
    for (const json of unsaved.values()) save(JSON.parse(json));
    while (chains.size) await Promise.all([...chains.values()]);
    if (unsaved.size) throw new Error('World metadata remains unwritten after retry');
  }
  /** Character store of one world. */
  const characters = (id) => createStore(id === 'open' ? dataDir : path.join(root, id));
  return { loadAll, save, flush, characters };
}
