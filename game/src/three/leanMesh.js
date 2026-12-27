// Fewer triangles for the same picture: levels of detail that only need another index buffer.
//
// A mesh is welded by position, simplified to a given error in metres, and every surviving facet then takes, at each of
// its corners, the original vertex whose normal suits it best. Nothing is added to the vertex buffers, so all levels
// share them. Runs in leanWorker.js; also directly, for the tests.
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

export const ready = MeshoptSimplifier.ready;

/**
 * { position, normal, index, errors, cell } -> [{ sphere: [x, y, z, r], levels: [Uint32Array, ...], errors: [0, ...] }]
 * With a cell, the mesh is first parted into neighbourhoods of that many metres, never through a connected piece.
 */
export function reduce({ position, normal, index, errors, cell = 0 }) {
  const weld = MeshoptSimplifier.generatePositionRemap(position, 3), count = position.length / 3;
  // Every vertex that stands on the same spot, as a chain.
  const head = new Int32Array(count).fill(-1), next = new Int32Array(count); for (let v = count - 1; v >= 0; v--) { next[v] = head[weld[v]]; head[weld[v]] = v; }
  return (cell ? neighbourhoods(position, index, weld, cell) : [index]).map((own) => {
    const slot = new Map(), spots = [], local = new Uint32Array(own.length);
    for (let i = 0; i < own.length; i++) { const w = weld[own[i]]; let s = slot.get(w); if (s === undefined) { slot.set(w, s = spots.length); spots.push(w); } local[i] = s; }
    const P = new Float32Array(spots.length * 3), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    spots.forEach((w, s) => { for (let a = 0; a < 3; a++) { const x = P[s * 3 + a] = position[w * 3 + a]; low[a] = Math.min(low[a], x); high[a] = Math.max(high[a], x); } });
    const centre = low.map((x, a) => (x + high[a]) / 2); let reach = 0; for (let s = 0; s < spots.length; s++) reach = Math.max(reach, Math.hypot(P[s * 3] - centre[0], P[s * 3 + 1] - centre[1], P[s * 3 + 2] - centre[2]));
    const levels = [Uint32Array.from(own)], kept = [0]; let last = local;
    for (const error of errors) {
      const [fewer] = MeshoptSimplifier.simplify(last, P, 3, 0, error, ['ErrorAbsolute', 'Prune']);
      if (fewer.length < 24) break;   // simplified out of existence
      if (fewer.length > levels.at(-1).length * .75) continue;
      last = fewer; levels.push(dress(fewer, P, spots, normal, head, next)); kept.push(error);
    }
    return { sphere: [...centre, reach], levels, errors: kept };
  });
}

function dress(index, P, spots, normal, head, next) {
  const out = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { let best = -1, most = -Infinity; for (let v = head[spots[index[i + k]]]; v >= 0; v = next[v]) { const fit = normal[v * 3] * nx + normal[v * 3 + 1] * ny + normal[v * 3 + 2] * nz; if (fit > most) { most = fit; best = v; } } out[i + k] = best; }
  }
  return out;
}

function neighbourhoods(position, index, weld, cell) {
  const parent = Int32Array.from(weld), find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = find(weld[index[i]]); parent[find(weld[index[i + 1]])] = a; parent[find(weld[index[i + 2]])] = a; }
  const pieces = new Map(); for (let i = 0; i < index.length; i += 3) { const r = find(weld[index[i]]); let b = pieces.get(r); if (!b) pieces.set(r, b = { x: 0, z: 0, n: 0 }); b.x += position[index[i] * 3]; b.z += position[index[i] * 3 + 2]; b.n++; }
  const cells = new Map(); for (const b of pieces.values()) { const key = `${Math.floor(b.x / b.n / cell)},${Math.floor(b.z / b.n / cell)}`; b.list = cells.get(key); if (!b.list) cells.set(key, b.list = []); }
  for (let i = 0; i < index.length; i += 3) pieces.get(find(weld[index[i]])).list.push(index[i], index[i + 1], index[i + 2]);
  return [...cells.values()];
}
