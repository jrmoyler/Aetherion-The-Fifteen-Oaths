// Pure Three.js migration of the canonical measured city kit.
// Reusable composite motifs (arcades, terraces with stairs, broken walls, gears, pylons, trees,
// sails...) composed from kit primitives. Shared by the per-oath city styles.
import { M as Mat, matDef } from './kit.js';
import { TAU, polar, rot2, stairs, terrace, colBox, banner, catenary, balustrade, arcPts, hangingLanternProto, proto, deckStrip } from './kit.js';
import { cragGeometry } from './crag.js';
import { sampleTerrain } from '@shared/terrain.js';
import { buildCamps } from '@shared/sim/world.js';
import { OATH_BY_ID, ROUTES } from '@shared/oaths.js';

/** Raised terrace spanning x0..x1, z0..z1 with a front staircase (from plaza level y0) at stairX. */
export function terraceStairs(S, o) {
  const { x0, x1, z0, z1, h, mat } = o; const y0 = o.y0 ?? 0.06;
  terrace(S, mat, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, { coping: o.coping, y0: o.base ?? -3 });
  const run = o.run ?? Math.max(3, (h - y0) / 0.22 * 0.36); const w = o.stairW ?? 12;
  (S.terraces ??= []).push({ x0, x1, z0, z1, h, w, coping: !!o.coping, stairXs: o.stairXs ?? [o.stairX ?? 0] });
  for (const sx of (o.stairXs ?? [o.stairX ?? 0])) stairs(S, o.stairMat ?? mat, sx, z0 - run / 2, 0, w, run, y0, h, { cheek: o.cheek });
  // The face of a terrace is the longest wall on the square: plinth, piers and a string course break it into bays.
  if (h - y0 > 1.8 && !S.d.dry) {
    const trim = o.coping ?? S.M.trim, stairXs = [...(o.stairXs ?? [o.stairX ?? 0])].sort((a, b) => a - b), runs = []; let from = x0;
    for (const sx of stairXs) { runs.push([from, sx - w / 2 - .5]); from = sx + w / 2 + .5; } runs.push([from, x1]);
    for (const [a, b] of runs) {
      const long = b - a, n = Math.round(long / 5.2); if (n < 1) continue;
      S.d.box(trim, (a + b) / 2, y0 - .3, z0 - .1, long, .75, .34); S.d.box(trim, (a + b) / 2, h - .62, z0 - .06, long, .18, .24);
      for (let i = 0; i <= n; i++) {
        const x = a + .35 + (long - .7) * i / n;
        S.d.box(mat, x, y0 - .3, z0 - .16, .8, h - y0 + .1, .36); S.d.box(trim, x, y0 - .3, z0 - .22, 1.05, .9, .5); S.d.box(trim, x, h - .5, z0 - .2, 1.05, .3, .5);
        // A sunk panel in every bay, framed.
        if (i < n) { const c = x + (long - .7) / n / 2, pw = (long - .7) / n - 2, ph = h - y0 - 1.75; if (pw > .8 && ph > .5) { S.d.box(trim, c, y0 + .75, z0 - .03, pw + .3, ph + .3, .1); S.d.box(S.M.found, c, y0 + .9, z0 - .06, pw, ph, .1); } }
      }
    }
  }
  if (o.rail) {
    const ys = h + (o.coping ? 0.2 : 0);
    const segs = [];
    let xa = x0 + 0.4;
    for (const sx of [...(o.stairXs ?? [o.stairX ?? 0])].sort((a, b) => a - b)) { segs.push([xa, sx - w / 2 - 0.3]); xa = sx + w / 2 + 0.3; }
    segs.push([xa, x1 - 0.4]);
    for (const [a, b] of segs) if (b - a > 1) balustrade(S, [[a, z0 + 0.3], [b, z0 + 0.3]], { ...o.rail, y: ys });
  }
  return h;
}

/** Straight arcade of arched bays between two points. */
export function arcade(S, mat, x0, z0, x1, z1, h, span, depth, oh, o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.max(1, Math.round(L / span)); const sp = L / n;
  const ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
  const y = o.y ?? 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    if (o.skip && o.skip(x, z)) continue;
    const g = o.follow ? S.gy(x, z) : 0;
    (o.builder || S.b).archWall(mat, x, y + g - (o.follow ? 3 : 0), z, sp + 0.02, h + (o.follow ? 3 : 0), depth, sp * (o.open ?? 0.62), oh + (o.follow ? 3 : 0) - (o.follow ? 0 : 0), { ry });
    const pierW = sp * (1 - (o.open ?? 0.62)) / 2;
    for (const s of [-0.5, 0.5]) { const [px, pz] = rot2(s * sp - Math.sign(s) * pierW / 2, 0, ry); S.col.box(x + px, z + pz, pierW / 2, depth / 2, ry, y + g - 3, y + g + h, false); }
  }
  return { ry, n, sp };
}

/** Arcade following a circular arc (compass angles). Returns chord list. */
export function arcArcade(S, mat, r, a0, a1, h, span, depth, oh, o = {}) {
  const n = Math.max(1, Math.round(((a1 - a0) * r) / span)); const chords = [];
  for (let i = 0; i < n; i++) {
    const p = polar(r, a0 + (a1 - a0) * (i / n)), q = polar(r, a0 + (a1 - a0) * ((i + 1) / n));
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (o.skip && o.skip(mx, mz)) continue;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const ry = Math.atan2(q[0] - p[0], q[1] - p[1]) - Math.PI / 2;
    S.b.archWall(mat, mx, o.y ?? 0, mz, L + 0.05, h, depth, L * (o.open ?? 0.6), oh, { ry });
    const pierW = L * (1 - (o.open ?? 0.6)) / 2;
    for (const s of [-0.5, 0.5]) { const [px, pz] = rot2(s * L - Math.sign(s) * pierW / 2, 0, ry); S.col.box(mx + px, mz + pz, pierW / 2, depth / 2, ry, (o.y ?? 0) - 1, (o.y ?? 0) + h, false); }
    chords.push({ p, q, mx, mz, L, ry });
  }
  return chords;
}

/** Monumental wall of stacked blocks along a line with optional jagged breaks (holeFn(u,v)->bool). */
export function blockWall(S, mat, x0, z0, x1, z1, h, o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0); const ry = Math.atan2(x1 - x0, z1 - z0);
  const bw = o.bw ?? 2.4, bh = o.bh ?? 1.6, th = o.th ?? 2.2; const rand = S.rand;
  const nx = Math.max(1, Math.round(L / bw)), ny = Math.max(1, Math.round(h / bh));
  S.F.push(x0, o.y ?? 0, z0, ry);
  S.b.box(mat, 0, -3, L / 2, th + 0.2, 3.2, L);
  for (let j = 0; j < ny; j++) {
    const off = (j & 1) * 0.5;
    for (let i = 0; i < nx + (j & 1 ? 0 : 0); i++) {
      const u = (i + off + 0.5) / nx; const v = (j + 0.5) / ny;
      if (u > 1) continue;
      if (o.hole && o.hole(u, v, i, j)) continue;
      const jx = (rand() - 0.5) * 0.12, jy = rand() * 0.06;
      const sw = bw * (0.94 + rand() * 0.05);
      S.b.box(mat, jx * 0.5, j * bh + jy * 0, (i + off + 0.5) * (L / nx), th * (0.92 + rand() * 0.08), bh * 0.985, Math.min(sw, L / nx * 0.995));
    }
  }
  S.F.pop();
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  S.col.box(mx, mz, th / 2, L / 2, ry, (o.y ?? 0) - 3, (o.y ?? 0) + (o.colH ?? h), false);
}

/** Rotating gear (animated) facing local -Z, centred at (x,y,z). */
export function gear(S, x, y, z, ry, R, mat, speed = 0.2, o = {}) {
  const teeth = o.teeth ?? Math.max(10, Math.round(R * 5));
  S.animMesh(`gear${x.toFixed(0)}_${z.toFixed(0)}_${y.toFixed(0)}`, x, y, z, ry, (b) => {
    // A wheel you can see the sky through: rim, spokes, hub. A solid disc of brass only mirrors the sun.
    const hoop = (m, r0, r1, t) => b.lathe(m, 0, 0, 0, [[r0, -t], [r1, -t], [r1, -t], [r1, t], [r1, t], [r0, t], [r0, t], [r0, -t]], 26, { rx: Math.PI / 2 });
    const iron = o.hub ?? S.M.trim, spokes = R > 4.5 ? 8 : 6;
    hoop(iron, R * .72, R * .97, .2); hoop(mat, R * .8, R * .9, .27); hoop(mat, 0, R * .2, .3);
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TAU; b.box(iron, Math.sin(a) * (R + 0.18), Math.cos(a) * (R + 0.18) - 0.22, 0, 0.42, 0.44, 0.4, { rz: -a }); }
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU, s = Math.sin(a), c = Math.cos(a); b.beam(iron, [s * R * .15, c * R * .15, 0], [s * R * .76, c * R * .76, 0], .2 + R * .05, .26); b.cyl(mat, s * R * .435, c * R * .435, -.3, .09 * R ** .5, .09 * R ** .5, .6, 8, { rx: Math.PI / 2 }); }
  }, (node, t, dt) => { node.rotation.z += speed * dt; });
}

/** Storm relay pylon: stone plinth, tapered dark body with copper bands, lantern-window cap, insulators. Returns top [x,y,z]. */
export function relayPylon(S, x, z, h, o = {}) {
  const y = o.y ?? 0.06; const body = S.M.wall, cu = S.M.metal, cer = S.M.ceramic ?? S.M.trim, glow = S.M.glow; const k0 = o.scale ?? 1;
  const B = 3.4 * k0, T = 1.7 * k0; const H0 = y + 3.2;
  S.b.box(S.M.trim, x, y - 2, z, B * 2.4, 5.2, B * 2.4);
  S.d.box(cu, x, y + 3.05, z, B * 2.5, 0.3, B * 2.5);
  const bodyH = h - 9;
  S.b.cyl(body, x, H0, z, B * Math.SQRT2, T * Math.SQRT2, bodyH, 4, { ry: Math.PI / 4 });
  for (let k = 1; k * 3.4 < bodyH; k++) { const yy = H0 + k * 3.4; const r = (B + (T - B) * (k * 3.4) / bodyH) * Math.SQRT2; S.d.cyl(cu, x, yy, z, r + 0.14, r + 0.12, 0.4, 4, { ry: Math.PI / 4 }); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; for (const yy of [0.25, 0.55]) { const r = B + (T - B) * yy; S.d.box(S.M.dark, x + Math.sin(a) * (r + 0.02), H0 + bodyH * yy, z + Math.cos(a) * (r + 0.02), 0.6, 1.5, 0.08, { ry: a }); } }
  const H = H0 + bodyH;
  // lantern chamber
  S.b.box(body, x, H, z, T * 2.8, 0.6, T * 2.8);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const r = T * 1.25; S.d.box(S.M.dark, x + Math.sin(a) * r, H + 0.6, z + Math.cos(a) * r, T * 1.7, 2.6, 0.1, { ry: a });
    // three lancets of leaded glass, not one white sheet
    for (const u of [-1, 0, 1]) { const [px, pz] = rot2(u * T * .5, r + .07, a); S.d.box(glow, x + px, H + .95, z + pz, T * .3, u ? 1.6 : 1.95, .06, { ry: a }); for (const v of [.55, 1.1]) S.d.box(cu, x + px * 1.004, H + .95 + v, z + pz * 1.004, T * .32, .07, .08, { ry: a }); } }
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.b.box(body, x + cx * T * 1.25, H + 0.6, z + cz * T * 1.25, 0.6, 2.6, 0.6);
  S.b.box(body, x, H + 0.6, z, T * 2.2, 2.4, T * 2.2);
  S.d.box(cu, x, H + 3.2, z, T * 3.1, 0.4, T * 3.1);
  S.b.cyl(cu, x, H + 3.6, z, T * 1.9, 0.4, 2.2, 4, { ry: Math.PI / 4 });
  for (let k = 0; k < 5; k++) S.d.cyl(cer, x, H + 5.8 + k * 0.42, z, 0.55, 0.55, 0.2, 12);
  S.d.cyl(cu, x, H + 5.8, z, 0.14, 0.12, 4.2, 8);
  S.d.sphere(cu, x, H + 10.2, z, 0.38, 10);
  for (const s of [-1, 1]) { const [ax, az] = rot2(s * (T * 1.9 + 1), 0, o.armRy ?? 0); S.d.beam(cu, [x, H + 3.3, z], [x + ax, H + 2.6, z + az], 0.22); S.d.cyl(cer, x + ax, H + 1.6, z + az, 0.24, 0.24, 1.0, 8); }
  S.col.box(x, z, B * 1.2, B * 1.2, 0, y - 2, H + 4, false);
  S.light(x, H + 1, z, S.style.glow, 16, 1.2);
  return [x, H + 2.4, z];
}

/** Cable (tube) along a catenary between two frame points. */
export function cable(S, mat, a, b, sag, r = 0.07) { S.d.tube(mat, catenary(a, b, sag, 16), r, 5); }

/** Giant tree with buttress roots, branches and canopy blobs. Returns {top, branches}. */
export function giantTree(S, x, z, R, H, o = {}) {
  const bark = S.M.bark, leaves = S.M.leaves; const y = o.y ?? 0;
  const rand = S.rand;
  S.b.lathe(bark, x, y - 1, z, [[R * 1.6, 0], [R * 1.25, 1.2], [R, 3], [R * 0.9, H * 0.4], [R * 0.75, H * 0.75], [R * 0.6, H], [0, H + 0.2]], 14);
  // braided bark strands spiralling up the bole (gnarled, grafted look)
  for (let k = 0; k < 6; k++) { const a0 = (k / 6) * TAU; const pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8; const a = a0 + t * 1.6; const rr = R * (1.05 - t * 0.45); pts.push([x + Math.sin(a) * rr, y + t * H * 0.8, z + Math.cos(a) * rr]); } S.d.tube(bark, pts, (t) => R * (0.26 - t * 0.12), 5); }
  // buttress roots
  const nr = o.roots ?? 7;
  for (let i = 0; i < nr; i++) {
    const a = (i / nr) * TAU + rand() * 0.4; const L = R * (2.2 + rand() * 1.4);
    const p0 = [x + Math.sin(a) * R * 0.6, y + R * 1.8, z + Math.cos(a) * R * 0.6];
    const p1 = [x + Math.sin(a) * (R + L * 0.45), y + R * 0.6, z + Math.cos(a) * (R + L * 0.45)];
    const p2 = [x + Math.sin(a) * (R + L), y - 0.4, z + Math.cos(a) * (R + L)];
    S.b.tube(bark, [p0, p1, p2], (t) => R * (0.42 - t * 0.3), 7);
    // lower root (p1 -> p2) lies on the ground: walkable ramp along its crown if gentle, else a solid
    const top1 = p1[1] + R * 0.27, top2 = p2[1] + R * 0.12; const run = L * 0.55;
    if ((top1 - top2) / run < 0.78) deckStrip(S, [[p2[0], top2, p2[2]], [p1[0], top1, p1[2]]], R * 0.2, { overlap: 0 });
    else colBox(S, (p1[0] + p2[0]) / 2, (p1[2] + p2[2]) / 2, R * 0.4, run, a, y - 1, top1, false);
  }
  const branches = [];
  const nb = o.branches ?? 7;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + rand() * 0.8; const hy = H * (0.55 + rand() * 0.35); const L = H * (0.35 + rand() * 0.25);
    const p0 = [x, y + hy, z]; const p1 = [x + Math.sin(a) * L * 0.5, y + hy + L * 0.35, z + Math.cos(a) * L * 0.5];
    const p2 = [x + Math.sin(a) * L, y + hy + L * 0.45, z + Math.cos(a) * L];
    S.b.tube(bark, [p0, p1, p2], (t) => R * (0.4 - t * 0.28), 6);
    branches.push(p2);
    // twig forks off the bough, then a broken canopy of leaf clumps (no single ball silhouette)
    for (let k = 0; k < 3; k++) { const b = a + (k - 1) * 0.7 + (rand() - 0.5) * 0.3; const tl = L * (0.25 + rand() * 0.2); S.d.tube(bark, [p2, [p2[0] + Math.sin(b) * tl, p2[1] + tl * (0.25 + rand() * 0.35), p2[2] + Math.cos(b) * tl]], (t) => R * (0.14 - t * 0.1), 5); }
    leafClumps(S, leaves, p2[0], p2[1] + 1.4, p2[2], H * (0.22 + rand() * 0.08), 9 + Math.floor(rand() * 5), rand);
  }
  leafClumps(S, leaves, x, y + H + 1, z, H * 0.3, 9, rand);
  S.col.circle(x, z, R * 1.15, y - 1, y + H, false);
  return { top: [x, y + H, z], branches };
}

/** Broken canopy: flattened, irregular leaf clumps scattered in an oblate volume of radius r. */
export function leafClumps(S, mat, x, y, z, r, n, rand) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.8, h = (rand() - 0.3) * r * 0.9;
    const cr = r * (0.28 + rand() * 0.22);
    const sy = 0.72 + rand() * 0.25, sx = 0.9 + rand() * 0.3, turn = rand() * 3;
    foliage(S.b, mat, x + Math.sin(a) * d, y + h - cr * 0.3, z + Math.cos(a) * d, cr, sx, sy, turn);
  }
}

/** One bough's leaves: a small dark heart, and sprays that lift off it so the edge is broken and light comes through. */
function foliage(b, mat, x, y, z, r, sx, sy, turn) {
  if (b.dry) return;
  b.sphere(mat, x, y, z, r * .62, 6, { sy, sx, ry: turn });
  const n = 27;
  for (let i = 0; i < n; i++) {
    const up = 1 - 1.75 * (i + .5) / n, a = turn + i * 2.399963, q = Math.sqrt(1 - Math.min(1, up * up)), out = [Math.sin(a) * q * sx, up * sy, Math.cos(a) * q * sx];
    const long = r * (.68 + .22 * Math.sin(i * 7.3 + turn)), wide = r * .3, c = [x + out[0] * r * .52, y + out[1] * r * .52, z + out[2] * r * .52];
    const along = [out[0] + .25 * Math.cos(a), out[1] + .35, out[2] - .25 * Math.sin(a)], across = [Math.cos(a), .2 * Math.sin(i * 3.1), -Math.sin(a)];
    const at = (l, w, lift) => [0, 1, 2].map(k => c[k] + along[k] * long * l + across[k] * wide * w + (k === 1 ? lift * r : 0));
    b.quad(mat, [c, at(.55, 1, .02), at(1.15, 0, -.16), at(.6, -1, .05)]);
  }
}

/**
 * Tensile sail between 4 corner points (frame space, order a,b,c,d around the edge): a subdivided
 * patch that sags under its own weight and bellies slightly, with metric UVs for the weave.
 */
export function sail(S, mat, c, o = {}) {
  if (S.d.dry) return;
  const n = o.seg ?? 10, sag = o.sag ?? 0.12; const [A, B, C, Dd] = c;
  const span = Math.max(Math.hypot(B[0] - A[0], B[2] - A[2]), Math.hypot(Dd[0] - A[0], Dd[2] - A[2]));
  const P = [], N = [], U = [], I = [];
  const at = (u, v) => [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (Dd[k] * (1 - u) + C[k] * u) * v);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n; const p = at(u, v); p[1] -= Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * sag * span;
    P.push(...p); U.push(u * span / 1.2, v * span / 1.2);
    if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
  }
  // per-vertex normals from the grid
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const g = (ii, jj) => { const k = (Math.min(n, Math.max(0, jj)) * (n + 1) + Math.min(n, Math.max(0, ii))) * 3; return [P[k], P[k + 1], P[k + 2]]; };
    const du = g(i + 1, j).map((v, k) => v - g(i - 1, j)[k]), dv = g(i, j + 1).map((v, k) => v - g(i, j - 1)[k]);
    let nx = du[1] * dv[2] - du[2] * dv[1], ny = du[2] * dv[0] - du[0] * dv[2], nz = du[0] * dv[1] - du[1] * dv[0]; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
  }
  S.d.emit(mat, P, N, U, I, 0, 0, 0);
  S.d.emit(mat, P, N.map((v) => -v), U, I, 0, 0, 0);
}

/** Hanging lanterns along a list of points. */
export function hangLanterns(S, pts) { const p = hangingLanternProto(S.M.metal, S.M.glow); for (const q of pts) S.inst.add(p, q[0], q[1] - 1.2, q[2]); }

/** Cluster of crystals (hex prisms) around a point. */
export function crystalCluster(S, x, z, s = 1, y = 0) {
  const rand = S.rand; const mat = S.M.crystal;
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU, r = rand() * 0.9 * s; const h = (1.2 + rand() * 2.6) * s; const w = (0.25 + rand() * 0.25) * s;
    const tilt = 0.15 + rand() * 0.4;
    S.d.cyl(mat, x + Math.sin(a) * r, y - 0.2, z + Math.cos(a) * r, w, w * 0.85, h, 6, { rx: Math.cos(a) * tilt, rz: -Math.sin(a) * tilt });
    S.d.cyl(mat, x + Math.sin(a) * r + Math.sin(a) * Math.sin(tilt) * h, y - 0.2 + Math.cos(tilt) * h, z + Math.cos(a) * r + Math.cos(a) * Math.sin(tilt) * h, w * 0.85, 0.02, w * 1.4, 6, { rx: Math.cos(a) * tilt, rz: -Math.sin(a) * tilt });
  }
  S.col.circle(x, z, s * 1.1, y - 1, y + 3 * s, false);
}

/** Metres from a spot in the city's frame to the nearest road's edge line. */
function roadGap(S, x, z) { const [wx, wz] = S.world(x, z); return sampleTerrain(wx, wz, {}).road; }

// Creature camps stand where the simulation puts them, sometimes against a crag: those stay reachable.
let camps = null;
function campNear(S, x, z, r) { camps ??= buildCamps(15015); const [wx, wz] = S.world(x, z); return camps.some((c) => Math.hypot(c.x - wx, c.z - wz) < r); }

/** Rough rock mass (stack of rotated boxes) e.g. outcrops, mesas. */
export function rockMass(S, mat, x, z, w, h, o = {}) {
  const rand = S.rand; const y = (o.y ?? S.gy(x, z)) - 2;
  mat = cliffOf(mat, S.meta?.id === 'oath-10' ? { cover: 'snow' } : undefined); // the forge city's crags stand in the snowfields
  const n = o.n ?? 4;
  for (let i = 0; i < n; i++) {
    const sw = w * (0.55 + rand() * 0.5), sd = w * (0.5 + rand() * 0.5), sh = h * (0.5 + rand() * 0.55);
    const bx = x + (rand() - 0.5) * w * 0.5, bz = z + (rand() - 0.5) * w * 0.5, ry = rand() * TAU;
    // crag: tapered, faceted frusta stacked with offsets and a slight lean (pyramidal, weathered silhouette)
    let yy = y, rr = Math.max(sw, sd) * 0.55, ox = 0, oz = 0; const tiers = [0.5, 0.32, 0.22]; const seg = 6 + Math.floor(rand() * 3);
    const envelope = [[0, rr]];
    for (let t = 0; t < tiers.length; t++) {
      const th = (sh + 2) * tiers[t]; const r1 = rr * (0.58 + rand() * 0.14);
      const lean = { ry: ry + t * 0.7, rx: (rand() - 0.5) * 0.08, rz: (rand() - 0.5) * 0.08 };
      if (S.b.dry) S.b.cyl(mat, bx + ox, yy, bz + oz, rr, r1, th + 0.3, seg, lean);
      yy += th; rr = r1 * (0.92 + rand() * 0.1); ox += (rand() - 0.5) * sw * 0.1; oz += (rand() - 0.5) * sd * 0.1;
      envelope.push([yy - y, (r1 + rr) / 2]);
    }
    if (!S.b.dry) {
      // The plan stands on the ground under its middle; on a slope or a shore the far side needs a deeper root.
      let root = 0; for (let k = 0; k < 8; k++) root = Math.max(root, y + 2 - S.gy(bx + Math.sin(k * TAU / 8) * envelope[0][1], bz + Math.cos(k * TAU / 8) * envelope[0][1]));
      root = Math.min(root, sh * 1.5); if (root > 1) { for (const at of envelope) at[0] += root; envelope.unshift([0, envelope[0][1] * (1 + Math.min(.16, root / sh * .3))]); } else root = 0;
      // Everything random is drawn by now, so the sculpting itself can wait: `cityGen` carves one rock per step.
      const { ox: fx, oy: fy, oz: fz, yaw } = S.F, id = Math.floor(ry * 1e5) + i;
      S.carving.push(() => {
        const g = cragGeometry(envelope, id, S.coarse ? 0.6 : 1), F = S.F; F.push(); Object.assign(F, { ox: fx, oy: fy, oz: fz, yaw, c: Math.cos(yaw), s: Math.sin(yaw) });
        S.b.emit(mat, g.P, g.N, new Array(g.P.length / 3 * 2).fill(0), g.I, bx, y - root, bz, 0, ry, 0); F.pop();
      });
    }
    // one oriented collider per block: sides block, the (near-flat) top can be stood on
    colBox(S, bx, bz, sw * 0.85, sd * 0.85, ry, y, y + (sh + 2) * 0.55, true);
    // The rock is rounder and wider than that block: a second, solid ring at its foot keeps walkers out of the stone,
    // unless a road or a creature camp is close enough for the ring to touch it.
    const foot = Math.max(sw, sd) * 0.55 * 0.92; if (roadGap(S, bx, bz) > foot + 7 && !campNear(S, bx, bz, foot + 6)) S.col.circle(bx, bz, foot, y - sh, y + (sh + 2) * 0.4, false);
  }
}

/** Pennant/banner pole set around a circle at given compass angles. */
export function ringBanners(S, r, angles, h = 9, o = {}) {
  for (const a of angles) { const [x, z] = polar(r, a); if (!S.clear(x, z, 1)) continue; S.F.push(x, 0, z, a); bannerPoleLocal(S, h, o); S.F.pop(); }
}
function bannerPoleLocal(S, h, o) {
  const pm = o.pole ?? S.M.metal; const y0 = o.y ?? 0.06;
  S.d.cyl(o.base ?? S.M.trim, 0, y0, 0, 0.55, 0.45, 0.7, 8);
  S.d.cyl(pm, 0, y0 + 0.7, 0, 0.1, 0.08, h, 8);
  S.d.sphere(pm, 0, y0 + h + 0.8, 0, 0.16, 8);
  banner(S, 0, y0 + h - 0.2, -0.14, 0, o.w ?? 1.5, o.bh ?? h * 0.55, { bar: pm });
  S.col.circle(0, 0, 0.5, y0 - 0.5, y0 + h, false);
}

/** Circular water/lava channel ring (open where gaps). */
export function channelRing(S, r0, r1, gaps, halfW, o = {}) {
  const liquid = o.liquid ?? S.M.water; const curb = o.curb ?? S.M.trim; const ly = o.level ?? 0.25; const ch = o.curbH ?? 0.55;
  const arcs = circleArcsLocal(r1, gaps, halfW);
  for (const [a0, a1] of arcs) {
    S.d.ring(liquid, 0, ly, 0, r0, r1, 0.0, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0 });
    S.b.cyl(curb, 0, -0.3, 0, r1 + 0.6, r1 + 0.6, ch + 0.3, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0, caps: false });
    S.b.cyl(curb, 0, -0.3, 0, r0, r0, ch + 0.3, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0, caps: false });
    S.d.ring(curb, 0, ch, 0, r1, r1 + 0.6, 0.0, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0 });
    S.d.ring(curb, 0, ch, 0, r0 - 0.5, r0, 0.0, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0 });
    S.b.ring(o.bed ?? curb, 0, -0.1, 0, r0, r1, 0.0, Math.max(6, Math.round((a1 - a0) * r1 / 3)), { a0, arc: a1 - a0 });
    // collision: chunks
    const n = Math.max(1, Math.ceil(((a1 - a0) * r1) / 4));
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * ((i + 0.5) / n); const [x, z] = polar((r0 + r1) / 2, a); S.col.box(x, z, ((a1 - a0) * r1) / n / 2 + 0.2, (r1 - r0) / 2 + 0.5, a, -1, ch + 0.15, false); }
  }
  return arcs;
}
function circleArcsLocal(r, gaps, halfW) {
  const g = gaps.map((a) => ((a % TAU) + TAU) % TAU).sort((a, b) => a - b);
  if (!g.length) return [[0, TAU]];
  const hw = halfW / r; const arcs = [];
  for (let i = 0; i < g.length; i++) { const a0 = g[i] + hw; const a1 = (i + 1 < g.length ? g[i + 1] : g[0] + TAU) - hw; if (a1 - a0 > 0.02) arcs.push([a0, a1]); }
  return arcs;
}

/** Find n free compass angles at radius r (spread, avoiding roads/reserved), starting from preferred list. */
export function freeSpots(S, r, prefs, margin = 6) {
  const out = [];
  for (const a of prefs) { const [x, z] = polar(r, a); if (S.clear(x, z, margin)) out.push(a); }
  return out;
}

/** Natural-rock (stratified cliff) variant of a masonry material id, keeping its tint. */
export function cliffOf(mat, more) { const def = matDef(mat); if (!def || !def.key || !/^stone\./.test(def.key) || /marble/.test(def.key)) return mat; return Mat('rock.cliff', { tint: def.opts.tint ?? { 'stone.basalt': '#2e2b28', 'stone.sandstone': '#b8946a', 'stone.limestone': '#c8c0b0', 'stone.darkgranite': '#44464c', 'stone.slate': '#3e434b', 'stone.shale': '#5e5650' }[def.key] ?? '#777068', ...more }); }

/** Metres from a spot in the city's frame to the middle of the nearest road, however far. */
function routeGap(S, x, z) {
  const [wx, wz] = S.world(x, z); let near = Infinity;
  for (const [from, to] of ROUTES) { const [ax, az] = OATH_BY_ID[from].center, [bx, bz] = OATH_BY_ID[to].center, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz))); near = Math.min(near, Math.hypot(wx - ax - dx * t, wz - az - dz * t)); }
  return near;
}

/** Horizon crag range: tall stratified rock masses on an arc beyond the city (skyline framing). */
export function horizonCrags(S, mat, a0, a1, r0, r1, n, w = [30, 60], h = [40, 90], o = {}) {
  const rand = S.rand;
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * ((i + rand() * 0.8) / n); const r = r0 + rand() * (r1 - r0); const [x, z] = polar(r, a);
    if (!S.clear(x, z, 8)) continue; const g = S.gy(x, z); if (o.minGround != null && g > o.minGround) continue; if (o.maxGround != null && g < o.maxGround) continue;
    const wide = w[0] + rand() * (w[1] - w[0]), tall = h[0] + rand() * (h[1] - h[0]), blocks = 3 + Math.floor(rand() * 2);
    // A crag as wide as a street is long must not stand in the road: it moves along the arc until the way is open.
    let at = [x, z, g]; for (let k = 0; k < 24 && routeGap(S, at[0], at[1]) < wide * .85 + 8; k++) { const [px, pz] = polar(r, a + (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2) * .06); at = [px, pz, S.gy(px, pz)]; }
    rockMass(S, mat, at[0], at[1], wide, tall, { n: blocks, y: o.y ?? at[2] });
  }
}
/** One tower of a skyline: battered foot, three stages stepping in behind corner buttresses, lancets, corbelled parapet, spire. */
function tower(S, m, x, g, z, ry, w, d, H, spired) {
  const slit = Mat('stone.basalt', { tint: '#16181d' }), trim = S.M.trim, B = S.b, marks = [0, .44, .78, 1], turned = (dx, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
  B.box(m, x, g - 6, z, w + 1.6, 8.4, d + 1.6, { ry }); B.box(trim, x, g + 2.4, z, w + 1.2, .5, d + 1.2, { ry });
  let W = w, D = d;
  for (let k = 0; k < 3; k++) {
    const y0 = g + H * marks[k] + (k ? 0 : 2), h = g + H * marks[k + 1] - y0; W = w * (1 - k * .1); D = d * (1 - k * .1);
    B.box(m, x, y0, z, W, h, D, { ry });
    if (k < 2) for (const sx of [1, -1]) for (const sz of [1, -1]) { const [bx, bz] = turned(sx * W * .47, sz * D * .47), t = w * (.2 - k * .05); B.box(m, bx, y0, bz, t, h * .86, t, { ry }); B.box(trim, bx, y0 + h * .86, bz, t * .7, .8, t * .7, { ry }); }
    B.box(trim, x, y0 + h - .35, z, W + .7, .55, D + .7, { ry });
    // Lancets in pairs, tall in the belfry stage, their sills proud of the wall.
    const rows = k === 2 ? 1 : Math.max(1, Math.round(h / 9)), tall = k === 2 ? h * .5 : 2.6, wide = w * .085;
    for (let r = 0; r < rows; r++) for (let side = 0; side < 4; side++) for (const off of [-1, 1]) {
      const deep = side % 2 ? W / 2 : D / 2, span = (side % 2 ? D : W) * .15 * off, y = y0 + h * (r + .5) / rows - tall / 2, out = side < 2 ? 1 : -1, [wx, wz] = side % 2 ? turned(out * deep, span) : turned(span, out * deep), yaw = ry + (side % 2 ? Math.PI / 2 : 0);
      B.box(slit, wx, y, wz, wide, tall, .16, { ry: yaw }); B.box(trim, wx, y - .28, wz, wide * 1.7, .28, .42, { ry: yaw });
    }
  }
  const top = g + H; B.box(trim, x, top, z, W + 1.5, .7, D + 1.5, { ry });
  for (let side = 0; side < 4; side++) for (let k = -1; k <= 1; k++) { const out = side < 2 ? 1 : -1, [mx, mz] = side % 2 ? turned(out * (W / 2 + .5), k * D * .42) : turned(k * W * .42, out * (D / 2 + .5)); B.box(m, mx, top + .7, mz, w * .13, 1.3, w * .13, { ry }); }
  if (spired) { B.cyl(S.M.roof ?? trim, x, top + .7, z, Math.min(W, D) * .56, .08, w * 1.9, 8, { ry: ry + Math.PI / 8 }); for (const sx of [1, -1]) for (const sz of [1, -1]) { const [px, pz] = turned(sx * W * .42, sz * D * .42); B.cyl(S.M.roof ?? trim, px, top + 1.8, pz, w * .09, .04, w * .5, 6); } }
  else { B.box(m, x, top + .7, z, W * .62, H * .12, D * .62, { ry }); B.box(trim, x, top + .7 + H * .12, z, W * .7, .5, D * .7, { ry }); }
}
/** Distant skyline of towers / spires / stacks (simple massing, cornice + crown) on an arc. */
export function skyline(S, mats, a0, a1, r0, r1, n, hRange, kind = 'spire') {
  const rand = S.rand;
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * ((i + rand()) / n); const r = r0 + rand() * (r1 - r0); const [x, z] = polar(r, a);
    if (!S.clear(x, z, 6)) continue; const g = S.gy(x, z); const H = hRange[0] + rand() * (hRange[1] - hRange[0]); const w = 6 + rand() * 7;
    const m = mats[i % mats.length];
    if (kind === 'stack') { S.b.cyl(m, x, g - 2, z, w * 0.35, w * 0.28, H + 2, 12); S.b.cyl(S.M.trim, x, g + H - 1, z, w * 0.33, w * 0.33, 1.2, 12); }
    else {
      tower(S, m, x, g, z, a, w, w * (0.7 + rand() * 0.5), H, kind === 'spire');
    }
  }
}

/** Big rock masses scattered in a ring beyond the city (skyline framing). */
export function outerRocks(S, mat, n, r0, r1, w = [10, 22], h = [8, 20]) {
  const rand = S.rand;
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU, r = r0 + rand() * (r1 - r0); const [x, z] = polar(r, a);
    if (!S.clear(x, z, 4)) continue;
    rockMass(S, mat, x, z, w[0] + rand() * (w[1] - w[0]), h[0] + rand() * (h[1] - h[0]), { n: 3 + Math.floor(rand() * 3) });
  }
}

export { arcPts, proto };
