// Which model packs are in memory. A pack is asked for when a live community needs one of its animals. The small
// distant file (150-500 KB) comes first and is enough to draw the animal; the large full-detail file (1.5-13 MB)
// is fetched only when one of its animals is close on a tier that allows it. Packs nobody has asked for lately
// are dropped. Loading and disposal are handed in, so this file runs (and is tested) without a GPU.
import { PACK_LINGER, NEAR_LINGER } from './budget.js';

export const RETRY_AFTER = 30;   // seconds before a failed distant file is tried again

/**
 * @param load     (pack, level: 'far'|'pair') → Promise<Map<key, model>>
 * @param release  (library, pack) → void; called only after every draw layer has let go of the models
 * @param sizes    (pack) → { near, far } bytes
 * @param tier     caps: packs, bytes, nearPacks
 */
export function createPackStore({ load, release, sizes, tier, linger = PACK_LINGER, nearLinger = NEAR_LINGER, concurrent = 2 }) {
  const packs = new Map(), models = new Map(), retired = [];
  let version = 0, inflight = 0, disposed = false, clock = 0;
  const cost = (pack, level) => { const s = sizes(pack); return level === 'pair' ? s.near + s.far : level === 'far' ? s.far : 0; };
  const held = (entry) => cost(entry.pack, entry.loading ?? entry.level);
  const bytes = () => { let sum = 0; for (const entry of packs.values()) sum += Math.max(held(entry), cost(entry.pack, entry.level)); return sum; };
  const nearCount = () => { let n = 0; for (const entry of packs.values()) if (entry.level === 'pair' || entry.loading === 'pair') n++; return n; };

  function adopt(entry, library, level) {
    const old = entry.library;
    entry.library = library; entry.level = level;
    for (const [key, model] of library) models.set(key, model);
    version++;
    if (old) retired.push({ library: old, pack: entry.pack, version });
  }
  function begin(entry, level) {
    entry.loading = level; inflight++;
    load(entry.pack, level).then((library) => {
      inflight--; entry.loading = null;
      if (disposed || entry.dropped) { release(library, entry.pack); return; }
      adopt(entry, library, level);
    }, (error) => {
      inflight--; entry.loading = null;
      if (level === 'pair') entry.noNear = true; else entry.failedAt = clock;
      entry.error = String(error?.message ?? error);
    });
  }
  function drop(entry) {
    packs.delete(entry.pack); entry.dropped = true;
    if (!entry.library) return;
    for (const [key, model] of entry.library) if (models.get(key) === model) models.delete(key);
    version++;
    retired.push({ library: entry.library, pack: entry.pack, version });
    entry.library = null; entry.level = null;
  }

  /**
   * Once a frame (or less often). `wanted`: packs live communities need, most important first; `nearWanted`:
   * packs with an animal close enough for full detail.
   */
  function update(time, wanted, nearWanted = []) {
    if (disposed) return;
    clock = time;
    for (const pack of wanted) {
      let entry = packs.get(pack);
      if (!entry) { entry = { pack, library: null, level: null, loading: null, wantedAt: time, nearAt: -Infinity, failedAt: -Infinity, noNear: false, dropped: false }; packs.set(pack, entry); }
      entry.wantedAt = time;
    }
    for (const pack of nearWanted) { const entry = packs.get(pack); if (entry) entry.nearAt = time; }
    for (const entry of [...packs.values()]) if (time - entry.wantedAt > linger && !entry.loading) drop(entry);
    for (const pack of wanted) {
      const entry = packs.get(pack);
      if (!entry || entry.library || entry.loading || time - entry.failedAt < RETRY_AFTER) continue;
      if (inflight >= concurrent) break;
      let loaded = 0; for (const other of packs.values()) if (other.library || other.loading) loaded++;
      if (loaded >= tier.packs || bytes() + cost(pack, 'far') > tier.bytes) {
        // Make room by dropping the pack that has gone unwanted longest; a pack wanted this frame is never evicted.
        let oldest = null;
        for (const other of packs.values()) if (other.library && !other.loading && other.wantedAt < time && (!oldest || other.wantedAt < oldest.wantedAt)) oldest = other;
        if (!oldest) continue;
        drop(oldest);
        if (bytes() + cost(pack, 'far') > tier.bytes) continue;
      }
      begin(entry, 'far');
    }
    for (const pack of nearWanted) {
      const entry = packs.get(pack);
      if (!entry || entry.level !== 'far' || entry.loading || entry.noNear || inflight >= concurrent) continue;
      if (nearCount() >= tier.nearPacks || bytes() + sizes(pack).near > tier.bytes) continue;
      begin(entry, 'pair');
    }
    for (const entry of packs.values()) {
      if (entry.level === 'pair' && !entry.loading && time - entry.nearAt > nearLinger && inflight < concurrent) begin(entry, 'far');
    }
  }

  /** Release libraries every layer has stopped using. `seen` is the lowest store version any live layer has drawn with. */
  function settle(seen = version) {
    for (let i = retired.length - 1; i >= 0; i--) if (retired[i].version <= seen) { release(retired[i].library, retired[i].pack); retired.splice(i, 1); }
  }

  function stats() {
    const list = [...packs.values()];
    return {
      packs: list.filter((e) => e.library).length, near: list.filter((e) => e.level === 'pair').length, loading: inflight,
      bytes: list.reduce((sum, e) => sum + cost(e.pack, e.level), 0), retired: retired.length, version,
      names: list.filter((e) => e.library).map((e) => (e.level === 'pair' ? `${e.pack}+` : e.pack)),
      failed: list.filter((e) => e.error && !e.library).map((e) => e.pack),
    };
  }

  function dispose() {
    disposed = true;
    for (const entry of [...packs.values()]) drop(entry);
    settle(Infinity);
    models.clear();
  }

  return { models, update, settle, stats, dispose, has: (pack) => !!packs.get(pack)?.library, level: (pack) => packs.get(pack)?.level ?? null, get version() { return version; } };
}
