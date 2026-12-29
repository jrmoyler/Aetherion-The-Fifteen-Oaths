// Fills the offline copy while somebody is playing. The service worker installs only what the title needs; the build
// writes the name, size and fingerprint of everything else the game can ask for to offline.json. This fetches the files
// one at a time, at low priority, whenever the browser is idle and nobody is fighting. Each request passes through the
// service worker, whose own rules put it on the right shelf (offlineCaches.js). A file that a new release has changed is
// replaced; one that has not is never fetched twice.
// A player on a metered or slow line, or who asked to save data, keeps only what they visit, until they press
// "Download the whole game" in the settings: then everything comes, several at a time.

const RECORD = 'aetherion-fill-v1';

/** 'all', 'code' (no pictures or models) or 'visited'. */
export function fillPolicy(nav = globalThis.navigator, handheld = false) {
  const line = nav?.connection;
  if (line?.saveData || line?.type === 'cellular' || /2g|3g/.test(line?.effectiveType ?? '')) return 'visited';
  // Safari and Firefox do not say what they are connected to. A telephone may be on its own data.
  return !line && handheld ? 'code' : 'all';
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** Take the answer off the line without ever holding a whole model in memory. */
async function drain(answer) { const reader = answer.body?.getReader?.(); if (!reader) return void await answer.arrayBuffer(); while (!(await reader.read()).done); }

export function createOfflineFill({ base = './', handheld = false, nav = globalThis.navigator, store = globalThis.caches, load = (url) => fetch(url, { priority: 'low' }), idle, busy = () => false, reserve = 60e6, settle = 600, retired = [], timing = globalThis.performance } = {}) {
  // World entry asks for more files than the default log of 250 remembers.
  timing?.setResourceTimingBufferSize?.(4000);
  const rest = idle ?? (() => new Promise((done) => (globalThis.requestIdleCallback ? requestIdleCallback(done, { timeout: 4000 }) : setTimeout(done, 400))));
  let running = null, stopped = false, entered = false, turn = 0; const listeners = new Set();
  /** `files`/`size`: the whole plan. `held`/`heldSize`: what of it is on this device. `short`: bytes there was no room for. */
  const state = { policy: null, active: false, done: 0, total: 0, bytes: 0, files: 0, size: 0, held: 0, heldSize: 0, short: 0, finished: false, complete: false };
  const tell = () => { for (const f of listeners) f(state); };
  const own = () => { const here = globalThis.location?.href; return here ? new URL(base, here).href : base; };
  /** What the whole game is made of: this release's list, or without a connection the last one seen. */
  async function plan(root) {
    const key = own() + 'offline-plan.json';
    try { const answer = await load(root + 'offline.json'); if (answer.ok) { const list = await answer.json(); await store?.open(RECORD).then((shelf) => shelf.put(key, new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } }))).catch(() => {}); return list; } } catch { /* no connection */ }
    try { return await (await (await store.open(RECORD)).match(key))?.json() ?? null; } catch { return null; }
  }

  // What stands on every shelf, by address, and which release's version it is.
  async function inventory() { const shelves = new Map(); for (const name of await store.keys()) { if (name === RECORD || retired.includes(name)) continue; const shelf = await store.open(name); for (const request of await shelf.keys()) shelves.set((request.url ?? request).split('?')[0], shelf); } return shelves; }
  async function clearRetired() { for (const name of retired) await store.delete(name).catch(() => {}); }
  async function record() { try { const kept = await (await store.open(RECORD)).match(own() + 'offline-record.json'); return kept ? await kept.json() : {}; } catch { return {}; } }
  async function remember(marks) { try { await (await store.open(RECORD)).put(own() + 'offline-record.json', new Response(JSON.stringify(marks), { headers: { 'content-type': 'application/json' } })); } catch { /* it is only looked at again next time */ } }
  /** Is the copy on the shelf the one this release means? A copy from before the record is known by its length. */
  async function current(shelf, url, size, mark, marks) {
    if (!mark || marks[url] === mark) return true; if (marks[url]) return false;
    const kept = await shelf.match(url, { ignoreSearch: true }).catch(() => null); if (!kept) return false;
    if ((await kept.blob()).size !== size) return false; marks[url] = mark; return true;
  }

  async function work({ policy = fillPolicy(nav, handheld), pause = 120, lanes = 1 }, mine) {
    Object.assign(state, { policy, done: 0, total: 0, bytes: 0, short: 0, finished: false }); if (!store || !nav?.serviceWorker?.controller) return state;
    state.active = true; const root = own(), eager = lanes > 1, patience = eager ? 12 : 3, over = () => stopped || mine !== turn; if (retired.length) await clearRetired();
    // What this visit fetched before the service worker took over is in the browser's cache only: ask for it again.
    const seen = (timing?.getEntriesByType?.('resource') ?? []).map((e) => e.name.split(/[?#]/)[0]).filter((url) => url.startsWith(root) && /\.(js|css|glb|webp|png|jpe?g|bin|hdr|json|ktx2)$/.test(url) && !url.endsWith('/offline.json'));
    const all = policy === 'visited' ? [] : ((await plan(root))?.files ?? []).map(([url, size, mark]) => [root + url, size, mark]), sizes = new Map(all.map(([url, size, mark]) => [url, [size, mark]]));
    const shelves = await inventory(), marks = await record(), queue = new Map(), stale = new Map();
    for (const url of seen) if (!shelves.has(url) && !sizes.has(url)) queue.set(url, [0]);
    state.files = all.length; state.size = all.reduce((sum, [, size]) => sum + size, 0); state.held = state.heldSize = 0; let looked = 0;
    const wanted = policy === 'all' ? all : all.filter(([url]) => /\.js$/.test(url) || seen.includes(url)), want = new Set(wanted.map(([url]) => url));
    // Of the pictures and models, what this visit has shown comes first.
    const first = new Set(seen); wanted.sort((a, b) => first.has(b[0]) - first.has(a[0]));
    for (const [url, size, mark] of [...wanted, ...all.filter(([url]) => !want.has(url))]) {
      if (over()) return state; if (++looked % 40 === 0 && !eager) await rest();
      const shelf = shelves.get(url);
      if (shelf && await current(shelf, url, size, mark, marks)) { state.held++; state.heldSize += size; } else if (want.has(url)) { queue.set(url, [size, mark]); if (shelf) stale.set(url, shelf); }
    }
    state.total = queue.size; tell();
    // Room on the disk goes to the files in the order of the plan: a big one that does not fit does not stop a small one.
    const space = await nav.storage?.estimate?.().catch(() => null); let room = space?.quota ? space.quota - space.usage - Math.min(reserve, space.quota * .1) : Infinity, misses = 0, since = 0;
    const list = [...queue];
    async function lane() {
      while (list.length) {
        if (!eager) { await rest(); while (busy() && !over()) await wait(1500); }
        if (over() || nav.onLine === false || misses > patience) return;
        const next = list.shift(); if (!next) return; const [url, [size, mark, tries = 0]] = next; if (size > room) { state.short += size; continue; } room -= size;
        // A superseded copy is taken down only while its successor is on the way, and put back if that never comes.
        const shelf = stale.get(url), old = shelf && await shelf.match(url, { ignoreSearch: true }); let good = false; if (old) await shelf.delete(url, { ignoreSearch: true });
        try { const answer = await load(url); if (answer.ok) { await drain(answer); good = true; } } catch { /* counted below */ }
        if (good) { misses = 0; state.done++; state.bytes += size; if (sizes.has(url)) { state.held++; state.heldSize += size; } if (mark) marks[url] = mark; } else { misses++; room += size; if (old) await shelf.put(url, old).catch(() => {}); if (eager && tries < 3) { list.push([url, [size, mark, tries + 1]]); await wait(pause * 2 * (tries + 1)); } }
        tell(); if (++since % 25 === 0) await remember(marks);
        if (pause && !eager) await wait(pause);
      }
    }
    await Promise.all(Array.from({ length: lanes }, lane)); // The worker puts a file away after it has handed it over, and a full disk can refuse it: count what really stands there.
    if (state.done && all.length) { await wait(settle); const now = await inventory(); let held = 0, heldSize = 0; for (const [url, size, mark] of all) { const there = now.has(url) && (!mark || marks[url] === mark); if (there) { held++; heldSize += size; } else delete marks[url]; } state.held = held; state.heldSize = heldSize; }
    await remember(marks); state.finished = !over() && state.done === queue.size; state.complete = state.files > 0 && state.held === state.files;
    return state;
  }
  /** On the title: bring the code that pressing Play will ask for, so the wait is spent while the player reads. */
  async function ahead() {
    if (fillPolicy(nav, handheld) === 'visited') return 0; const list = await plan(base); let got = 0;
    for (const url of list?.enter ?? []) { await rest(); if (stopped || entered) break; try { await drain(await load(base + url)); got++; } catch { break; } }
    return got;
  }
  function run(options = {}) {
    // Asked for outright, it takes the place of the quiet run behind the game.
    if (running && !options.lanes) return running;
    const mine = ++turn, before = running, job = (async () => { await before?.catch(() => {}); return work(options, mine); })().finally(() => { if (running === job) { running = null; state.active = false; tell(); } });
    return running = job;
  }
  /** What of the whole game is on this device, without fetching any of it. */
  async function survey() {
    const list = await plan(own()); if (!list || !store) return null; const shelves = await inventory(), root = own(), size = (files) => files.reduce((sum, f) => sum + f[1], 0), held = list.files.filter(([url]) => shelves.has(root + url));
    if (!running) { Object.assign(state, { files: list.files.length, size: size(list.files), held: held.length, heldSize: size(held), complete: held.length === list.files.length }); tell(); } return state;
  }
  return {
    state, ahead, run, survey, /** Play was pressed: the real imports take over. */ enter() { entered = true; },
    /** The player's own wish: all of it, on any line, and the browser is asked not to clear it away. */
    async download() { const kept = await nav.storage?.persist?.().catch(() => false); const end = await run({ policy: 'all', lanes: 4, pause: 500 }); return Object.assign(end, { kept: !!kept }); },
    pause() { turn++; }, get available() { return !!(store && nav?.serviceWorker?.controller); },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); }, dispose() { stopped = true; listeners.clear(); },
  };
}
