// Offline "LocalServer": the shared simulation running in the browser, preferably in a Web Worker,
// falling back to the main thread when workers are unavailable. Exposes a socket-like transport.


/**
 * @param {{seed:number, bots:number, onBatch:(msgs:object[])=>void, preferWorker?:boolean, frameDriven?:boolean,
 *   onHealth?:(alive:boolean)=>void}} o  onHealth(false) when a running worker stops answering, onHealth(true) if it comes back
 * @returns {Promise<{kind:'worker'|'inline', send(msg:object):void, close():void}>}
 */
export async function createLocalServer({ seed = 15015, bots = 30, onBatch, preferWorker = true, frameDriven = false, onHealth = () => {} }) {
  if (preferWorker && typeof Worker !== 'undefined') {
    try {
      const t = await startWorker(seed, bots, onBatch, frameDriven, onHealth);
      return t;
    } catch (e) {
      console.warn('[net] simulation worker unavailable, running in-thread:', e?.message ?? e);
    }
  }
  const { createHost } = await import('./simHost.js');
  const host = createHost({
    seed, bots, frameDriven,
    // clone so consumers can never mutate simulation-owned objects (matches worker semantics)
    emit: (batch) => onBatch(typeof structuredClone === 'function' ? structuredClone(batch) : JSON.parse(JSON.stringify(batch))),
  });
  return {
    kind: 'inline',
    send: (msg) => host.receive(typeof structuredClone === 'function' ? structuredClone(msg) : JSON.parse(JSON.stringify(msg))),
    close: () => host.stop(),
  };
}

const BEAT_MS = 3000, MISSES = 4; // a dozen seconds of silence, counted only while the page itself is running

function startWorker(seed, bots, onBatch, frameDriven, onHealth) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./simWorker.js', import.meta.url), { type: 'module', name: 'aetherion-sim' });
    } catch (e) { reject(e); return; }
    let ready = false, waiting = 0, dead = false, hurt = false, beat = null;
    // One message that throws does not stop a worker, and a worker the browser has killed throws nothing. So it is asked.
    const pulse = () => {
      if (globalThis.document?.hidden) return;
      if (!dead && waiting >= (hurt ? 2 : MISSES)) { dead = true; onHealth(false); }
      waiting++;
      worker.postMessage({ t: '__alive' });
    };
    const t0 = performance.now();
    // generous: the page's main thread may be busy building the world while the worker boots
    const timeout = setTimeout(() => { if (!ready) { worker.terminate(); reject(new Error('worker boot timeout')); } }, 30000);
    worker.onerror = (e) => {
      if (!ready) { clearTimeout(timeout); worker.terminate(); reject(new Error(e.message || 'worker error')); }
      else { console.error('[net] simulation worker error', e.message); hurt = true; }
    };
    worker.onmessage = (ev) => {
      const batch = ev.data;
      if (!ready) {
        if (Array.isArray(batch) && batch[0]?.t === '__ready') {
          ready = true; clearTimeout(timeout); beat = setInterval(pulse, BEAT_MS);
          console.info(`[net] offline world running in a Web Worker (ready in ${Math.round(performance.now() - t0)} ms)`);
          resolve({ kind: 'worker', send: (msg) => worker.postMessage(msg), close: () => { clearInterval(beat); worker.postMessage({ t: '__stop' }); setTimeout(() => worker.terminate(), 200); } });
        }
        return;
      }
      waiting = 0; hurt = false;
      if (dead) { dead = false; onHealth(true); }
      if (batch?.[0]?.t !== '__alive') onBatch(batch);
    };
    worker.postMessage({ t: '__boot', seed, bots, frameDriven });
  });
}
