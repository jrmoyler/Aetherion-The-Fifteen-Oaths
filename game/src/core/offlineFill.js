// Fills the offline copy while somebody is playing. The service worker installs only what the title needs; the build
// writes the names of everything else to offline.json, and this fetches them one at a time, at low priority, whenever
// the browser is idle. Each request passes through the service worker, whose own rules put it in the right cache.
// A player on a metered or slow line, or who asked to save data, keeps only what they visit.

/** 'all', 'code' (no pictures or models) or 'visited'. */
export function fillPolicy(nav = globalThis.navigator, handheld = false) {
  const line = nav?.connection;
  if (line?.saveData || line?.type === 'cellular' || /2g|3g/.test(line?.effectiveType ?? '')) return 'visited';
  // Safari and Firefox do not say what they are connected to. A telephone may be on its own data.
  return !line && handheld ? 'code' : 'all';
}

export function createOfflineFill({ base = './', handheld = false, nav = globalThis.navigator, store = globalThis.caches, load = (url) => fetch(url, { priority: 'low' }), idle, room = 1.25, timing = globalThis.performance } = {}) {
  // World entry asks for more files than the default log of 250 remembers.
  timing?.setResourceTimingBufferSize?.(2000);
  const rest = idle ?? (() => new Promise((done) => (globalThis.requestIdleCallback ? requestIdleCallback(done, { timeout: 4000 }) : setTimeout(done, 400))));
  let running = null, stopped = false, entered = false; const state = { policy: null, done: 0, total: 0, bytes: 0, finished: false };
  const held = async (url) => Boolean(await store.match(url, { ignoreSearch: true }));
  async function work({ policy = fillPolicy(nav, handheld), pause = 120 } = {}) {
    state.policy = policy; if (!store || !nav?.serviceWorker?.controller) return state;
    // What this visit fetched before the service worker took over is in the browser's cache only: ask for it again.
    const here = globalThis.location?.href, own = here ? new URL(base, here).href : base;
    const seen = (timing?.getEntriesByType?.('resource') ?? []).map((e) => e.name.split('#')[0]).filter((url) => url.startsWith(own) && /\.(js|css|glb|webp|png|jpe?g|bin|hdr|json|ktx2)$/.test(url));
    let files = [];
    if (policy !== 'visited') { const plan = await load(own + 'offline.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); files = (plan?.files ?? []).filter(([url]) => policy === 'all' || /\.js$/.test(url)).map(([url, size]) => [own + url, size]); }
    const queue = new Map(seen.map((url) => [url, 0])); for (const [url, size] of files) queue.set(url, size);
    for (const url of [...queue.keys()]) if (await held(url)) queue.delete(url);
    state.total = queue.size; let ahead = [...queue.values()].reduce((a, b) => a + b, 0);
    const space = await nav.storage?.estimate?.().catch(() => null); if (space?.quota && space.quota - space.usage < ahead * room) { state.policy = 'full'; for (const [url, size] of queue) if (size) queue.delete(url); }
    let misses = 0;
    for (const [url, size] of queue) {
      await rest(); if (stopped) return state; if (nav.onLine === false || misses > 3) break;
      try { const answer = await load(url); if (answer.ok) { await answer.arrayBuffer(); state.done++; state.bytes += size; misses = 0; } else misses++; } catch { misses++; }
      if (pause) await new Promise((done) => setTimeout(done, pause));
    }
    state.finished = state.done === queue.size; return state;
  }
  /** On the title: bring the code that pressing Play will ask for, so the wait is spent while the player reads. */
  async function ahead() {
    if (fillPolicy(nav, handheld) === 'visited') return 0; const plan = await load(`${base}offline.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null); let got = 0;
    for (const url of plan?.enter ?? []) { await rest(); if (stopped || entered) break; try { await (await load(base + url)).arrayBuffer(); got++; } catch { break; } }
    return got;
  }
  return { state, ahead, /** Play was pressed: the real imports take over. */ enter() { entered = true; }, /** Start, or join the run under way. */ run(options) { return running ??= work(options).finally(() => { running = null; }); }, dispose() { stopped = true; } };
}
