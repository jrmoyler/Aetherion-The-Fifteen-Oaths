// Small repairs to hero meshes that arrive finished in their GLB and wear no code-built costume.
// Each edits the shared geometry once, on first use; every later actor of that hero gets the repaired one.

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/**
 * Relax a creased band of a skinned surface. The Rime Sorcerer's robe was cut with folds of cloth doubled over just
 * under the belt; they stood out of the skirt as torn shards with black edges. Averaging each point with its
 * neighbours lays them flat, and the painted pleats and stripes on the texture stay where they are.
 */
export function relaxBand(geometry, { y0, y1, x, feather = .03, passes = 44 }) {
  const P = geometry.attributes.position, N = geometry.attributes.normal, index = geometry.index, weld = new Map(), id = new Int32Array(P.count), at = [], hold = [];
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)], key = p.map((v) => Math.round(v * 1e4)).join();
    if (!weld.has(key)) { weld.set(key, at.length); at.push(p); hold.push(Math.abs(p[0]) < x ? smooth(y0 - feather, y0, p[1]) * smooth(y1 + feather, y1, p[1]) * smooth(x, x - feather, Math.abs(p[0])) : 0); }
    id[i] = weld.get(key);
  }
  const near = at.map(() => null), faces = [];
  for (let t = 0; t < index.count; t += 3) {
    const f = [id[index.getX(t)], id[index.getX(t + 1)], id[index.getX(t + 2)]]; if (!f.some((v) => hold[v] > 0)) continue;
    faces.push(f); for (let k = 0; k < 3; k++) { const a = f[k]; (near[a] ??= new Set()).add(f[(k + 1) % 3]).add(f[(k + 2) % 3]); }
  }
  for (let pass = 0; pass < passes; pass++) {
    const next = [];
    for (let i = 0; i < at.length; i++) if (hold[i] > 0) {
      const sum = [0, 0, 0]; for (const j of near[i]) for (let a = 0; a < 3; a++) sum[a] += at[j][a] / near[i].size;
      next.push([i, at[i].map((v, a) => v + (sum[a] - v) * .7 * hold[i])]);
    }
    for (const [i, p] of next) at[i] = p;
  }
  const normal = new Map();
  for (const [a, b, c] of faces) {
    const [p, q, r] = [at[a], at[b], at[c]], u = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of [a, b, c]) { const s = normal.get(v) ?? [0, 0, 0]; for (let k = 0; k < 3; k++) s[k] += n[k]; normal.set(v, s); }
  }
  for (let i = 0; i < P.count; i++) {
    const h = hold[id[i]]; if (!(h > 0)) continue;
    P.setXYZ(i, ...at[id[i]]); const n = normal.get(id[i]), l = Math.hypot(...n) || 1, m = [N.getX(i), N.getY(i), N.getZ(i)].map((v, k) => v + (n[k] / l - v) * smooth(0, .4, h)), L = Math.hypot(...m) || 1;
    N.setXYZ(i, m[0] / L, m[1] / L, m[2] / L);
  }
  P.needsUpdate = N.needsUpdate = true;
}

/**
 * Keep one ribbon in `every`, with half its segments, and widen those that stay to cover the same chin. The beard came
 * as 2,020 ribbons of ten segments: 40,400 triangles, more than a whole hero is allowed.
 */
export function thinStrands(geometry, { every = 4, rings = 11, wider = 2.1 } = {}) {
  const P = geometry.attributes.position, index = geometry.index, ribbon = (rings - 1) * 6, kept = [];
  for (let s = 0; s * ribbon < index.count; s += every) {
    const a = index.getX(s * ribbon);
    for (let r = 0; r < rings; r++) {
      const i = a + r, j = i + rings, m = [P.getX(i) + P.getX(j), P.getY(i) + P.getY(j), P.getZ(i) + P.getZ(j)].map((v) => v / 2);
      for (const v of [i, j]) P.setXYZ(v, ...[P.getX(v), P.getY(v), P.getZ(v)].map((c, k) => m[k] + (c - m[k]) * wider));
    }
    for (let r = 0; r + 2 < rings; r += 2) kept.push(a + r, a + r + rings, a + r + rings + 2, a + r, a + r + rings + 2, a + r + 2);
  }
  geometry.setIndex(kept); P.needsUpdate = true;
}

/** Comb a beard of separate strands loose: uneven lengths, strands straying and waving more toward their ends. */
export function loosenStrands(geometry) {
  const P = geometry.attributes.position, index = geometry.index, parent = Int32Array.from({ length: P.count }, (_, i) => i);
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let t = 0; t < index.count; t += 3) { const a = root(index.getX(t)); parent[root(index.getX(t + 1))] = a; parent[root(index.getX(t + 2))] = a; }
  const span = new Map();
  for (let i = 0; i < P.count; i++) { const r = root(i), y = P.getY(i), s = span.get(r); if (s) { s[0] = Math.max(s[0], y); s[1] = Math.min(s[1], y); } else span.set(r, [y, y]); }
  for (let i = 0; i < P.count; i++) {
    const r = root(i), [top, end] = span.get(r), length = top - end; if (length < .02) continue;
    const a = hash(r), b = hash(r + .37), c = hash(r + .71), s = (top - P.getY(i)) / length, stray = s ** 1.7, reach = length / .4;
    P.setXYZ(i, P.getX(i) * (1 - .3 * s) + ((a - .5) * .05 * stray + Math.sin(s * 8 + b * 6) * .003 * s) * reach,
      top - s * length * (.66 + .42 * c), P.getZ(i) + ((b - .35) * .026 * stray + Math.cos(s * 7 + a * 6) * .002 * s) * reach);
  }
  P.needsUpdate = true;
}

/** Draw the solid filling behind the strands in to a tapering core, so it never shows as the edge of the beard. */
export function slimCore(geometry) {
  const P = geometry.attributes.position; let top = -Infinity, end = Infinity;
  for (let i = 0; i < P.count; i++) { top = Math.max(top, P.getY(i)); end = Math.min(end, P.getY(i)); }
  for (let i = 0; i < P.count; i++) { const s = (top - P.getY(i)) / (top - end); P.setXYZ(i, P.getX(i) * (.74 - .5 * s), top - .012 - s * (top - end) * .74, P.getZ(i) - .006); }
  P.needsUpdate = true;
}

/** Copy one patch of a painted atlas over another (all in 0..1 of the image). The picture is edited once, in place. */
export function patchTexture(texture, patches) {
  const image = texture?.image; if (!image?.width || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas'), W = canvas.width = image.width, H = canvas.height = image.height, g = canvas.getContext('2d'); g.drawImage(image, 0, 0);
  // Laid on in thin rows of falling strength at both ends, so the patch has no edge.
  for (const { from: [x, y], to: [u, v], size: [w, h] } of patches) for (let r = 0, n = Math.round(h * H); r < n; r++) {
    g.globalAlpha = Math.min(1, (r + 1) / 6, (n - r) / 6); g.drawImage(canvas, Math.round(x * W), Math.round(y * H) + r, Math.round(w * W), 1, Math.round(u * W), Math.round(v * H) + r, Math.round(w * W), 1);
  }
  texture.image = canvas; texture.needsUpdate = true;
}

const REPAIRS = {
  'oath-02-sorcerer': { 
    // Lay the doubled cloth flat, and paint out the black that was baked between the folds, in every map.
    art: (g, mesh) => {
      relaxBand(g, { y0: .98, y1: 1.125, x: .36 }); const m = mesh.material;
      for (const t of new Set([m.map, m.normalMap, m.aoMap, m.roughnessMap, m.metalnessMap])) patchTexture(t, [{ from: [.185, .625], to: [.185, .598], size: [.14, .027] }]);
    },
    beard: (g) => { thinStrands(g, { every: 3, wider: 1.8 }); loosenStrands(g); }, beard_core: slimCore,
  },
};

/** Repair an authored hero in place. `key` is the hero id ('oath-02-sorcerer'); others are left as they are. */
export function repairAuthored(root, key) {
  const repairs = REPAIRS[key]; if (!repairs) return;
  root.traverse((mesh) => {
    const repair = mesh.isMesh && repairs[mesh.material?.name], g = mesh.geometry;
    if (!repair || g.userData.repaired) return;
    g.userData.repaired = true; repair(g, mesh);
  });
}
