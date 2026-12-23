// The forge exports the held prop and body as separate welded islands in a single
// indexed primitive. Cutting faces by distance to the palm also cuts out the grip.
export function heldWeaponIndices(geometry, names, mount) {
  const {position, skinIndex, skinWeight} = geometry.attributes;
  const source = geometry.index.array;
  const parent = new Int32Array(position.count);
  const weld = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map(x => Math.round(x * 1e5)).join(',');
    if (!weld.has(key)) weld.set(key, i);
    parent[i] = weld.get(key);
  }
  function root(i) {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  }
  for (let i = 0; i < source.length; i += 3) {
    const a = root(source[i]);
    parent[root(source[i + 1])] = a;
    parent[root(source[i + 2])] = a;
  }
  const reject = new Uint8Array(position.count);
  for (const i of source) {
    let slot = 0;
    for (let j = 1; j < 4; j++) {
      if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, slot)) slot = j;
    }
    const owner = names[skinIndex.getComponent(i, slot)];
    if (owner !== 'hand.R' && owner !== 'hand.L' && owner !== mount) reject[root(i)] = 1;
  }
  return source.filter(i => !reject[root(i)]);
}

/**
 * The forge left the heads of the staffs (orb, crystal, blossom, orrery, leaves) hanging two to five centimetres off
 * the end of the shaft. Slide each one down until it sits on it. Returns a corrected position attribute, or null.
 */
export function seatHeads(position, indices, { reach = .08, bite = .006, least = 12 } = {}) {
  const groups = new Map(), parent = new Map(), key = (i) => `${Math.round(position.getX(i) * 1e5)},${Math.round(position.getY(i) * 1e5)},${Math.round(position.getZ(i) * 1e5)}`;
  const root = (k) => { while (parent.get(k) !== k) k = parent.get(k); return k; };
  const used = [...new Set(indices)], keys = new Map(used.map((i) => [i, key(i)]));
  for (const k of keys.values()) parent.set(k, k);
  for (let i = 0; i < indices.length; i += 3) for (const j of [1, 2]) parent.set(root(keys.get(indices[i + j])), root(keys.get(indices[i])));
  for (const i of used) { const r = root(keys.get(i)); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const islands = [...groups.values()].filter((list) => list.length >= least).map((list) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const i of list) for (let a = 0; a < 3; a++) { const v = position.getComponent(i, a); lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
    return { list, lo, hi, long: Math.hypot(...hi.map((v, a) => v - lo[a])) };
  }).sort((a, b) => b.long - a.long);
  if (islands.length < 2) return null;
  // Pieces that enclose one another (a sphere in its rings) are one head and move together.
  const [shaft, ...rest] = islands, heads = [];
  for (const piece of rest) {
    const met = heads.find((h) => h.lo.every((v, a) => v <= piece.hi[a] && piece.lo[a] <= h.hi[a]));
    if (!met) { heads.push({ list: [...piece.list], lo: piece.lo, hi: piece.hi }); continue; }
    met.list.push(...piece.list); met.lo = met.lo.map((v, a) => Math.min(v, piece.lo[a])); met.hi = met.hi.map((v, a) => Math.max(v, piece.hi[a]));
  }
  let out = null;
  for (const head of heads) {
    let best = Infinity, from = 0, to = 0;
    for (const i of head.list) for (const j of shaft.list) {
      const d = Math.hypot(position.getX(i) - position.getX(j), position.getY(i) - position.getY(j), position.getZ(i) - position.getZ(j));
      if (d < best) { best = d; from = i; to = j; }
    }
    if (best < bite * 1.05 || best > reach) continue; // already on, or nothing to do with the shaft
    out ??= position.clone(); const move = 1 + bite / best;
    for (const i of head.list) for (let a = 0; a < 3; a++) out.setComponent(i, a, position.getComponent(i, a) + (position.getComponent(to, a) - position.getComponent(from, a)) * move);
  }
  return out;
}
