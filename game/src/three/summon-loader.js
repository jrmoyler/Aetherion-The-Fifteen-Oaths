// Deduplicate hotbar preparation and a simultaneous cast without parsing every
// summon's skeleton at world entry. A failed download can retry on re-equip.
export function summonLoader(limit) {
  const rigs = new Map(), queue = [];
  let loading = 0, disposed = false;
  function pump() {
    while (loading < limit && queue.length) {
      const { rig, done } = queue.shift();
      if (disposed) { done(false); continue; }
      loading++;
      Promise.resolve().then(rig.load).then(() => { rig.ready = true; }, error => {
        console.warn('[vfx] using elemental fallback for missing rig', rig.id, error);
      }).finally(() => {
        rig.pending = null;
        loading--;
        done(rig.ready);
        pump();
      });
    }
  }
  function prepare(id) {
    const rig = rigs.get(id);
    if (disposed || !rig || rig.ready) return;
    if (!rig.pending) {
      rig.pending = new Promise(done => queue.push({ rig, done }));
      pump();
    }
    return rig.pending;
  }
  return {
    register(id, load) { rigs.set(id, { id, load, ready: false }); },
    prepare,
    prepareAll() { return Promise.all([...rigs.keys()].map(prepare)); },
    ready(id) { return !rigs.has(id) || rigs.get(id).ready; },
    dispose() { disposed = true; pump(); rigs.clear(); },
  };
}
