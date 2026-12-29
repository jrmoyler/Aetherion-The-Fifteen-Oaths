// The bodies of a realm's creatures, fetched before the first of them is met. Without this the first hound of an evening
// was a nameplate and a set of teeth marks for as long as two megabytes took to arrive.
import { CREATURES } from '../../../../shared/creatures.js';
import { OATHS } from '../../../../shared/oaths.js';

/** The realm a point stands in: the nearest Oath's. */
export function realmAt(x, z) {
  let best = null, least = Infinity;
  for (const o of OATHS) { const d = (o.center[0] - x) ** 2 + (o.center[1] - z) ** 2; if (d < least) { least = d; best = o.id; } }
  return best;
}
export const kindsOf = oath => [...new Set(CREATURES.filter(c => c.oath === oath).map(c => c.archetype))];

/** `follow(position)` as often as you like: one file at a time, a realm at a time, never on a metered line. */
export function forerunner(assets, { idle = fn => (globalThis.requestIdleCallback ?? setTimeout)(fn), thrifty = !!globalThis.navigator?.connection?.saveData } = {}) {
  const fetched = new Set(); let realm = null, busy = false, stopped = false;
  async function run(oath) {
    busy = true;
    try {
      import('./bosses.js').catch(() => {}); // its crown and wings are code: at hand before the intro plays
      const lord = CREATURES.find(c => c.role === 'boss' && c.oath === oath);
      for (const kind of [null, ...kindsOf(oath), lord]) {
        if (stopped || realm !== oath) break;
        const url = kind?.id ? await assets.creatureUrl(kind.archetype, oath, kind.id) : kind ? await assets.creatureUrl(kind, oath) : `${assets.base}denizens.glb`;
        if (!url || fetched.has(url)) continue;
        await new Promise(done => idle(done));
        if (stopped) break;
        if (await assets.load(url)) fetched.add(url);
      }
    } finally { busy = false; }
  }
  return {
    follow(at) { if (stopped || thrifty || busy || !at) return; const next = realmAt(at.x, at.z); if (next !== realm) { realm = next; run(next); } },
    fetched, stop() { stopped = true; },
  };
}
