// The bodies of a realm's creatures, fetched before the first of them is met. Without this the first hound of an evening
// was a nameplate and a set of teeth marks for as long as two megabytes took to arrive.
import { CREATURES, CREATURE_BY_ID } from '../../../../shared/creatures.js';
import { OWN_BODIES, enrol } from '../../../../shared/own-bodies.js';
import { OATHS } from '../../../../shared/oaths.js';
enrol(CREATURE_BY_ID);

/** The realm a point stands in: the nearest Oath's. */
export function realmAt(x, z) {
  let best = null, least = Infinity;
  for (const o of OATHS) { const d = (o.center[0] - x) ** 2 + (o.center[1] - z) ** 2; if (d < least) { least = d; best = o.id; } }
  return best;
}
export const kindsOf = oath => [...CREATURES, ...OWN_BODIES].filter(c => c.oath === oath).sort((a, b) => (a.role === 'boss') - (b.role === 'boss'));

/** `follow(position)` as often as you like: one file at a time, a realm at a time, never on a metered line.
 *  Without `bodies` (phones, which keep only what they show) it readies what costs nothing to keep. */
export function forerunner(assets, { bodies = true, idle = fn => (globalThis.requestIdleCallback ?? setTimeout)(fn), thrifty = !bodies || !!globalThis.navigator?.connection?.saveData } = {}) {
  const fetched = new Set(); let realm = null, busy = false, stopped = false;
  async function run(oath) {
    busy = true;
    try {
      const kinds = kindsOf(oath);
      import('./props.js').then(m => m.propsAhead(kinds.filter(k => k.role === 'boss').map(k => k.id), idle)).catch(() => {});
      if (thrifty) return;
      import('./bosses.js').catch(() => {}); // its crown and wings are code: at hand before the intro plays
      for (const kind of [null, ...kinds]) {
        if (stopped || realm !== oath) break;
        const url = kind ? await assets.creatureUrl(kind.archetype, oath, kind.id) : `${assets.base}denizens.glb`;
        if (!url || fetched.has(url)) continue;
        await new Promise(done => idle(done));
        if (stopped) break;
        if (await assets.load(url)) fetched.add(url);
      }
    } finally { busy = false; }
  }
  return {
    follow(at) { if (stopped || busy || !at) return; const next = realmAt(at.x, at.z); if (next !== realm) { realm = next; run(next); } },
    fetched, stop() { stopped = true; },
  };
}
