// A city's stone is cut away from the game: a worker walks the same seeded plan and sends back finished arrays, so that
// riding towards a town costs a few uploads instead of a second of sculpting. The game only names materials and hangs the
// parts that move. Without workers the plan is walked here, a step per frame, and the town is the same.
import { computeMetas, makeContext, cityGen } from './gen.js';
import { define, getProtos, matDef, proto } from './kit.js';
import { adoptProto, pack } from './builder.js';

let metas = null;
/** In the worker: every array of one city. */
export function shipCity(id, { coarse = false, qDensity = .85, lightBudget = 46 } = {}) {
  const m = (metas ??= computeMetas()).find((x) => x.id === id), S = makeContext(m, false, { ctx: {}, scene: null, collision: null, lightBudget, qDensity, coarse });
  for (const _ of cityGen(S)) { /* one go */ }
  const defs = new Map(), name = (mat) => { const d = matDef(mat); if (d?.key) defs.set(mat, [mat, d.key, d.opts]); };
  const crate = (builder) => [...builder.buckets].filter(([, b]) => b.i.length).map(([mat, b]) => { name(mat); return [mat, pack(b)]; });
  const main = crate(S.b), detail = crate(S.d), all = getProtos(), inst = [], protos = [];
  for (const [key, list] of S.inst.sets) { inst.push([key, Float32Array.from(list)]); protos.push([key, all[key].parts().map((p) => { name(p.mat); return { mat: p.mat, ...pack(p.geometry) }; })]); }
  return { main, detail, inst, protos, defs: [...defs.values()] };
}
export function crates({ main, detail, inst, protos }) {
  const out = [], put = (b) => out.push(b.p.buffer, b.n.buffer, b.u.buffer, b.e.buffer, b.i.buffer);
  for (const [, b] of [...main, ...detail]) put(b); for (const [, a] of inst) out.push(a.buffer); for (const [, parts] of protos) parts.forEach(put); return out;
}
/** In the game: put the delivered arrays where the builders of an undressed context would have left their own. */
export function unload(S, { main, detail, inst, protos, defs }) {
  for (const def of defs) define(...def);
  for (const [key, parts] of protos) { adoptProto(key, parts); proto(key, null); }
  S.b.buckets = new Map(main); S.d.buckets = new Map(detail); S.inst.sets = new Map(inst);
}

/** One worker for all cities; it is let go when nobody has asked for a while. */
export function createCityYard({ make = () => new Worker(new URL('./cityWorker.js', import.meta.url), { type: 'module', name: 'aetherion-cities' }), idle = 30000 } = {}) {
  const waiting = new Map(); let worker = null, broken = typeof Worker === 'undefined', timer = 0;
  const fail = () => { broken = true; worker?.terminate(); worker = null; for (const w of waiting.values()) w.reject(new Error('no city worker')); waiting.clear(); };
  return {
    get broken() { return broken; },
    order(id, options) {
      if (broken) return Promise.reject(new Error('no city worker'));
      clearTimeout(timer);
      try {
        worker ??= Object.assign(make(), { onerror: fail, onmessageerror: fail, onmessage: ({ data }) => {
          const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.reject(new Error(data.error)); else w?.resolve(data.city);
          if (!waiting.size) timer = setTimeout(() => { worker?.terminate(); worker = null; }, idle);
        } });
      } catch (error) { fail(); return Promise.reject(error); }
      return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, options }); });
    },
    dispose() { clearTimeout(timer); worker?.terminate(); worker = null; broken = true; waiting.clear(); },
  };
}
