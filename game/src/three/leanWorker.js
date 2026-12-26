import { reduce, ready } from './leanMesh.js';
self.onmessage = async ({ data }) => {
  try { await ready; const r = reduce(data.job); self.postMessage({ id: data.id, r }, r.flatMap((p) => p.levels.map((l) => l.buffer))); } catch (error) { self.postMessage({ id: data.id, err: String(error?.message ?? error) }); }
};
