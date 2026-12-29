// Pure Three.js migration of the canonical measured city kit.
// Shared architectural kit: measured, interoperable modules (plaza, inlays, balustrades,
// stairs, terraces, banners, braziers, towers, houses, stalls, city walls, shrine) that every
// sanctuary composes with its own materials and signature structures.
// All coordinates are sanctuary-local metres: origin = plaza centre at plaza height,
// +Z = toward the main hall (largest gap between roads), angles are compass (0 = +Z, +PI/2 = +X).
import { makeProto } from './builder.js';
import { emblemPolys } from './emblems.js';

export const TAU = Math.PI * 2;
export const polar = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];
export const angOf = (x, z) => Math.atan2(x, z);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

import { inlayRecorder } from './floors.js';
// ------------------------------------------------------------ material id registry
const MAT_DEFS = new Map();
/** Register a material reference: returns a string id usable as builder bucket key. */
export function M(key, opts) { const id = opts ? `${key}|${JSON.stringify(opts)}` : key; if (!MAT_DEFS.has(id)) MAT_DEFS.set(id, { key, opts: opts || {} }); return id; }
/** A definition made elsewhere (cityShip.js), under the id it has there. */
export function define(id, key, opts) { if (!MAT_DEFS.has(id)) MAT_DEFS.set(id, { key, opts }); }
/** Register a factory-backed material id (e.g. per-oath banner with a canvas texture). */
export function MF(id, factory) { if (!MAT_DEFS.has(id)) MAT_DEFS.set(id, { factory }); return id; }
export function matDef(id) { return MAT_DEFS.get(id); }
/**
 * Overlay variant of a material id for thin flat geometry that lies on another surface (inlays,
 * emblems, glow discs, pool rims, the plaza paving over the flat terrain plateau). The variant is
 * the same PBR recipe with a negative polygon offset, so it wins the depth test at every distance
 * instead of z-fighting once the 24-bit depth buffer can no longer resolve a 2–6 cm gap.
 * A negative strength pushes the surface away instead: broad floors that others are laid on step back,
 * they never step forward, or from far enough off they would swallow the plaza on top of them.
 * Factory-backed ids (banners) are returned unchanged.
 */
export function overlayOf(id, strength = 1, extra = null) {
  const def = MAT_DEFS.get(id);
  if (!def || !def.key) return id;
  return M(def.key, { ...def.opts, ...extra, zOffset: -strength, zOffsetUnits: -4 * strength });
}

// ------------------------------------------------------------ prototypes for thin instances
const PROTOS = {};
export function proto(name, fn) { if (!PROTOS[name]) PROTOS[name] = makeProto(name, fn); return name; }
export function getProtos() { return PROTOS; }

export function balusterProto(type, mat) {
  return proto(`baluster:${type}:${mat}`, (b) => {
    if (type === 'stone') b.lathe(mat, 0, 0, 0, [[0.07, 0], [0.07, 0.05], [0.05, 0.08], [0.075, 0.18], [0.09, 0.28], [0.05, 0.4], [0.04, 0.44], [0.065, 0.48], [0.065, 0.5], [0, 0.5]], 8);
    else if (type === 'iron') { b.cyl(mat, 0, 0, 0, 0.018, 0.018, 0.5, 5); b.sphere(mat, 0, 0.25, 0, 0.035, 6); }
    else if (type === 'wood') b.box(mat, 0, 0, 0, 0.09, 0.5, 0.05);
    else b.box(mat, 0, 0, 0, 0.12, 0.5, 0.12);
  });
}

export function brazierProto(metal, flame) {
  return proto(`brazier:${metal}:${flame}`, (b) => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.cyl(metal, Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32, 0.035, 0.03, 1.15, 5, { rx: Math.cos(a) * 0.22, rz: -Math.sin(a) * 0.22 }); }
    b.lathe(metal, 0, 0.95, 0, [[0.12, 0], [0.3, 0.08], [0.48, 0.28], [0.52, 0.38], [0.46, 0.36], [0.0, 0.3]], 14);
    b.torus(metal, 0, 1.33, 0, 0.5, 0.03, 18, 4);
    // Crossed curved flame cards rising from the brazier bowl (animated by emissive.flame shader).
    const rows = 3, h = 0.92, hw = 0.40;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      const P = [], N = [], U = [], I = [];
      for (let r = 0; r <= rows; r++) {
        const v = r / rows, y = 1.24 + v * h, w = hw * (1 - 0.12 * v);
        const bow = Math.sin(v * Math.PI) * 0.04 * (k % 2 ? 1 : -1);
        for (let c = 0; c <= 1; c++) {
          const sx = c ? w : -w;
          P.push(sx * ca - bow * sa, y, sx * sa + bow * ca);
          N.push(-sa, 0.15, ca);
          U.push(c, v);
        }
      }
      for (let r = 0; r < rows; r++) {
        const o = r * 2;
        I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      b.emit(flame, P, N, U, I, 0, 0, 0);
    }
  });
}

export function lanternPostProto(metal, glow, h = 3.4) {
  return proto(`lanternPost:${metal}:${glow}:${h}`, (b) => {
    b.cyl(metal, 0, 0, 0, 0.14, 0.12, 0.4, 8); b.cyl(metal, 0, 0.4, 0, 0.06, 0.05, h - 0.4, 6);
    b.box(metal, 0, h - 0.05, 0, 0.42, 0.06, 0.42); b.cyl(metal, 0, h + 0.62, 0, 0.26, 0.02, 0.26, 4, { ry: Math.PI / 4 });
    for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) b.box(metal, x, h, z, 0.04, 0.62, 0.04);
    b.box(glow, 0, h + .01, 0, .31, .61, .31);
    for (const y of [.12,.52,.61]) b.box(metal, 0, h + y, 0, .34, .022, .34);
    b.box(metal, 0, h + .62, 0, .49, .042, .49);
    b.lathe(metal, 0, h + .86, 0, [[.06,0],[.035,.04],[.053,.1],[0,.18]], 7);
  });
}

export function hangingLanternProto(metal, glow) {
  return proto(`hangLantern:${metal}:${glow}`, (b) => {
    b.cyl(metal, 0, 0.55, 0, 0.012, 0.012, 1.2, 4);
    b.cyl(metal, 0, 0.45, 0, 0.2, 0.05, 0.14, 8); b.cyl(metal, 0, -0.1, 0, 0.16, 0.2, 0.06, 8);
    b.lathe(glow, 0, 0, 0, [[.145,-.05],[.199,.034],[.212,.2],[.199,.366],[.145,.45]], 12);
    for (const y of [.04,.2,.36]) b.cyl(metal,0,y,0,y===.2?.218:.205,y===.2?.218:.205,.012,12,{caps:false});
  });
}

export function crenelProto(mat, w = 0.9, h = 0.9, d = 0.7) { return proto(`crenel:${mat}:${w}:${h}:${d}`, (b) => b.box(mat, 0, 0, 0, w, h, d)); }
export function boxProto(mat, w, h, d) { return proto(`box:${mat}:${w}:${h}:${d}`, (b) => b.box(mat, 0, 0, 0, w, h, d)); }

export function crateProto(wood, metal) {
  return proto(`crate:${wood}:${metal}`, (b) => {
    for (let i = -2; i <= 2; i++) b.box(wood, i*.18, 0, 0, .175, .9, .9);
    for (const s of [-1,1]) b.beam(wood, [-.37,.10,s*.465],[.37,.8,s*.465],.055,.085);
    for (const y of [0.02, 0.82]) { b.box(metal, 0, y, 0.455, 0.92, 0.06, 0.02); b.box(metal, 0, y, -0.455, 0.92, 0.06, 0.02); }
  });
}
export function barrelProto(wood, metal) {
  return proto(`barrel:${wood}:${metal}`, (b) => {
    b.lathe(wood, 0, 0, 0, [[0.28, 0], [0.34, 0.25], [0.36, 0.45], [0.34, 0.65], [0.28, 0.9], [0, 0.9]], 12);
    b.cyl(wood, .14, .9, .04, .046, .041, .028, 8);
    b.cyl(metal, 0, .413, 0, .365, .365, .055, 12, {caps:false});
    b.torus(metal, 0, 0.12, 0, 0.32, 0.015, 14, 3); b.torus(metal, 0, 0.78, 0, 0.32, 0.015, 14, 3);
  });
}

export function treeProto(kind, bark, leaves) {
  return proto(`tree:${kind}:${bark}:${leaves}`, (b) => {
    // Keep the city's seeded layout independent of the number of sprays.
    const rand = mulberry(6752), turn = 2.399963;
    const radial = (a, r, y, w = 0) =>
      [Math.sin(a)*r + Math.cos(a)*w, y, Math.cos(a)*r - Math.sin(a)*w];
    if (kind === 'palm') {
      // Flared base rising along a gentle coastal lean into a ringed crownshaft.
      b.tube(bark, [[0, 0, 0], [0.18, 1.5, 0.04], [0.55, 3.6, 0.08], [0.95, 5.6, 0.06], [1.18, 6.6, 0]], t => 0.28 * (1 - 0.52 * t) + 0.06 * Math.exp(-t * 7), 10);
      // 16 lush fronds across inner upright shoots and wide outer arching plumes (256 leaf tris <= 600 budget).
      for (let i = 0; i < 16; i++) {
        const a = i * turn, age = i / 15;
        const len = 1.9 + age * 1.45;
        const liftPeak = 2.6 - age * 1.35;
        const droop = 1.55 + age * 1.75;
        function frond(t, side) {
          const w = side * (0.04 + 0.44 * Math.sin(Math.PI * Math.pow(t, 0.82)) * (1 - 0.2 * t));
          const vFold = -Math.abs(side) * (0.14 + 0.12 * t);
          const p = radial(a, t * len, 6.45 + t * liftPeak - t * t * droop + vFold, w);
          p[0] += 1.18;
          return p;
        }
        for (let j = 0; j < 4; j++) for (const s of [-1, 1]) {
          const t = j / 4, end = (j + 1) / 4;
          b.quad(leaves, [frond(t, 0), frond(t, s), frond(end, s), frond(end, 0)]);
        }
      }
    } else if (kind === 'cypress' || kind === 'pine') {
      const tall = kind === 'cypress';
      b.cyl(bark, 0, 0, 0, .21, .055, 7, 7);
      for (let i = 0; i < 72; i++) {
        const a = turn*i, t = i/72, y = 1 + t * 5.6;
        const r = (.86 + rand() * .28) * (tall ? .95 - 2*(t-.4)**2 : 1.87 - 1.62*t);
        const lift = tall ? 1.05 : -.38 + rand() * .48;
        const tip = radial(a, r, y + lift);
        for (const s of [-1,1]) b.quad(leaves, [radial(a, 0, y + 1.3),
          radial(a, r*.62, y + lift*.7 + .37, s*r*.52), tip, radial(a, .04, y)]);
      }
    } else {
      b.tube(bark, [[0,0,0],[.08,1.4,0],[-.12,2.4,.08],[0,4.6,0]], t => .32 - t*.23, 8);
      for (let i = 0; i < 12; i++) {
        const a = turn*i, r = 1.65 - i*.11, y = 3.45 + .22*i + rand()*.43;
        const crown = radial(a,r,y);
        b.tube(bark, [[0,1.7+i*.18,0],radial(a,r*.66,y-.78),crown], t => .126 - .097*t, 5);
        for (let j = 0; j < 22; j++) {
          const angle = j*turn + a, reach = .76 + rand()*.66, rise = rand()*1.42 - .6;
          function leaf(length, width, dy) {
            const v = radial(angle, reach*length, rise*length + dy, width);
            return v.map((x,k) => x + crown[k]);
          }
          b.quad(leaves, [crown,leaf(.5,-.39,.24),leaf(1,0,0),leaf(.55,.38,.29)]);
        }
      }
    }
  });
}

// ------------------------------------------------------------ collider helpers (frame-local)
/** Solid or walkable box collider at frame-local position. */
export function colBox(S, x, z, w, d, ry, y0, y1, walkable = false) { S.col.box(x, z, w / 2, d / 2, ry, y0, y1, walkable); }

// ------------------------------------------------------------ plaza
/** Laid-floor plans by material id: what `floors.js` needs to draw a sanctuary's paving and inlay. */
export const FLOOR_PLANS = new Map();
const INKS = { 'metal.brass': '#a8844a', 'metal.copper': '#a0603c', 'metal.iron': '#3a3634', 'metal.gold': '#c8a050', 'metal.steel': '#8a8c90' };
const inkOf = (id) => matDef(id)?.opts.tint ?? INKS[matDef(id)?.key] ?? '#8a7a5c';
export function plaza(S) {
  const { b, d, style } = S; const Mx = S.M;
  const R = 42;
  // inner city paving (covers the flat terrain disc; its top sits 6 cm over the terrain plateau and is
  // visible out to the 'main' LOD distance). Terrain, city paving, border and plaza each step back a little less
  // than the one below; the plaza itself sits at its true depth, so feet and walls on it are never covered.
  const border = overlayOf(Mx.border, -.5);
  const floor = S.floor = { id: S.meta.id, square: style.plaza === 'square', rings: [], strips: [], splats: S.meta.splats ?? [], lanes: [], inks: [inkOf(Mx.inlay), inkOf(Mx.trim)] };
  for (const a of S.roads) floor.lanes.push([0, 0, Math.sin(a) * 80, Math.cos(a) * 80, 3.4]);
  floor.lanes.push([0, -14, 0, 46, 2.6]);
  const laid = (id, part) => { const mat = M(matDef(id).key, { ...matDef(id).opts, floor: S.meta.id, part }); FLOOR_PLANS.set(mat, floor); return mat; };
  const pave = laid(Mx.pave, 'pave');
  b.cyl(laid(overlayOf(Mx.ground, -1), 'ground'), 0, -0.6, 0, 82, 82, 0.66, 72, { caps: true });
  S.col.circle(0, 0, 82, -2, 0.06, true);
  if (style.plaza === 'square') {
    const h = 38;
    b.box(border, 0, 0, 0, h * 2 + 4, 0.12, h * 2 + 4);
    b.box(pave, 0, 0, 0, h * 2, 0.16, h * 2);
    colBox(S, 0, 0, h * 2 + 4, h * 2 + 4, 0, -1, 0.16, true);
  } else {
    b.cyl(border, 0, 0, 0, R, R, 0.12, 96);
    b.cyl(pave, 0, 0, 0, R - 2.2, R - 2.2, 0.16, 96);
    S.col.circle(0, 0, R, -1, 0.16, true);
  }
  inlay(S);
}

export function inlay(S) {
  const { style } = S; const mat = overlayOf(S.M.inlay, 2, { trodden: true }); const y = 0.16;
  // Rings and strips are drawn by the floor itself (floors.js); only figures and solid pieces stay geometry.
  const plain = S.d, d = S.d = inlayRecorder(S.floor, plain, [mat, S.M.trim]);
  if (style.plaza === 'square') {
    const h = 36.6;
    for (const [hh, w] of [[h, 0.35], [h - 1.1, 0.14]]) {
      d.box(mat, 0, y, hh, hh * 2, 0.025, w); d.box(mat, 0, y, -hh, hh * 2, 0.025, w);
      d.box(mat, hh, y, 0, w, 0.025, hh * 2); d.box(mat, -hh, y, 0, w, 0.025, hh * 2);
    }
    d.ring(mat, 0, y, 0, 21.2, 21.7, 0.025, 96); d.ring(mat, 0, y, 0, 20.3, 20.5, 0.025, 96);
  } else {
    d.ring(mat, 0, y, 0, 38.0, 38.5, 0.025, 128); d.ring(mat, 0, y, 0, 37.1, 37.3, 0.025, 128);
  }
  if (style.centerRings !== false) { d.ring(mat, 0, y, 0, 14.4, 14.9, 0.025, 96); d.ring(mat, 0, y, 0, 13.5, 13.7, 0.025, 96); }
  // compact emblem medallion (the concept plazas use fine metal rings, not a plaza-sized logo)
  const es = style.emblemScale ?? 4.2;
  if (es > 0) {
    emblemFlat(S, d, mat, 0, y, 0, es);
    if (style.medallion !== false) { d.ring(mat, 0, y, 0, es * 1.38, es * 1.38 + 0.22, 0.025, 72); d.ring(mat, 0, y, 0, es * 1.58, es * 1.58 + 0.08, 0.025, 72); }
  }
  if (style.inlayExtra) style.inlayExtra(S, mat, y);
  S.d = plain;
}

/** Flat emblem inlay lying on the floor; emblem up = local +Z. */
export function emblemFlat(S, bld, mat, x, y, z, scale, ry = 0, th = 0.025) {
  for (const poly of emblemPolys(S.oath.id)) {
    const pts = poly.map(([px, py]) => [px * scale, py * scale]);
    bld.prism(mat, pts, x, y, z, th, { ry, bottom: false });
  }
}
/** Standing emblem plaque facing -Z (toward the plaza when placed on the north side). */
export function emblemStanding(S, bld, mat, x, y, z, scale, ry = 0, depth = 0.12) {
  for (const poly of emblemPolys(S.oath.id)) {
    const pts = poly.map(([px, py]) => [-px * scale, py * scale]);
    bld.prism(mat, pts, x, y, z, depth, { vertical: true, ry });
  }
}

// ------------------------------------------------------------ balustrade
/**
 * Balustrade along a polyline of [x,z] points at base y.
 * o: {type:'stone'|'iron'|'wood'|'solid', rail, post, h, postEvery, cap(proto fn), y}
 */
export function balustrade(S, pts, o = {}) {
  const { d } = S; const y = o.y ?? 0.06; const h = o.h ?? 1.05;
  const rail = o.rail ?? S.M.trim, post = o.post ?? rail, type = o.type ?? 'stone';
  const bal = type === 'solid' ? null : balusterProto(type, o.balMat ?? rail);
  const plinthH = type === 'iron' ? 0.12 : 0.28;
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue;
    const ry = Math.atan2(x1 - x0, z1 - z0); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (type === 'solid') d.box(rail, mx, y, mz, 0.42, h - 0.08, L + 0.02, { ry });
    else {
      d.box(rail, mx, y, mz, type === 'iron' ? 0.12 : 0.4, plinthH, L + 0.02, { ry });
      d.box(rail, mx, y + h - 0.12, mz, type === 'iron' ? 0.09 : 0.34, 0.12, L + 0.02, { ry });
      const n = Math.max(1, Math.floor(L / (type === 'iron' ? 0.16 : 0.3)));
      const sy = (h - 0.12 - plinthH) / 0.5;
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; S.inst.add(bal, x0 + (x1 - x0) * t, y + plinthH, z0 + (z1 - z0) * t, ry, 1, sy, 1); }
    }
    S.col.box(mx, mz, 0.3, L / 2, ry, y - 0.5, y + h + 0.05, false);
    acc += L;
  }
  const every = o.postEvery ?? 3.6; let since = every;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) since += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (since >= every || i === 0 || i === pts.length - 1) {
      since = 0; const [x, z] = pts[i];
      d.box(post, x, y, z, 0.52, h + 0.12, 0.52);
      d.box(post, x, y + h + 0.12, z, 0.62, 0.1, 0.62);
      if (o.cap) o.cap(x, y + h + 0.22, z);
    }
  }
}

/** Points on a circle arc (compass angles a0->a1), spacing ~step metres. */
export function arcPts(r, a0, a1, step = 3) {
  const n = Math.max(1, Math.ceil((Math.abs(a1 - a0) * r) / step)); const pts = [];
  for (let i = 0; i <= n; i++) pts.push(polar(r, a0 + (a1 - a0) * (i / n)));
  return pts;
}

/** Split a full circle into arcs that skip given gap angles (half-width in metres at radius r). */
export function circleArcs(r, gaps, halfW) {
  const g = gaps.map((a) => ((a % TAU) + TAU) % TAU).sort((a, b) => a - b);
  if (!g.length) return [[0, TAU]];
  const hw = halfW / r; const arcs = [];
  for (let i = 0; i < g.length; i++) {
    const a0 = g[i] + hw; let a1 = (i + 1 < g.length ? g[i + 1] : g[0] + TAU) - hw;
    if (a1 - a0 > 0.02) arcs.push([a0, a1]);
  }
  return arcs;
}

/** Plaza perimeter balustrade with entrances at gate angles. */
export function plazaRim(S, o = {}) {
  const gaps = [...S.roads, 0, ...(S.style.extraGaps || [])];
  if (S.style.plaza === 'square') {
    const h = 40.6;
    const sides = [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]];
    for (const [p, q] of sides) {
      // split side where road rays cross it
      const cuts = [];
      for (const a of gaps) {
        const dx = Math.sin(a), dz = Math.cos(a);
        const ex = q[0] - p[0], ez = q[1] - p[1];
        const den = ex * dz - ez * dx; if (Math.abs(den) < 1e-6) continue;
        const t = (p[1] * dx - p[0] * dz) / den;
        const s = Math.abs(dx) > Math.abs(dz) ? (p[0] + t * ex) / dx : (p[1] + t * ez) / dz;
        if (t > 0 && t < 1 && s > 0) cuts.push(t);
      }
      cuts.sort((a, b) => a - b);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const hw = (o.gap ?? 5.5) / L;
      let t0 = 0;
      for (const c of [...cuts, 1 + hw]) {
        const t1 = Math.min(1, c - hw);
        if (t1 - t0 > 0.02) balustrade(S, segPts(p, q, t0, t1, 3.2), o);
        t0 = c + hw;
      }
    }
  } else {
    for (const [a0, a1] of circleArcs(42.8, gaps, o.gap ?? 5.5)) balustrade(S, arcPts(42.8, a0, a1, 3.2), o);
  }
}
export function segPts(p, q, t0, t1, step) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) * (t1 - t0); const n = Math.max(1, Math.ceil(L / step)); const out = [];
  for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * (i / n); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  return out;
}

// ------------------------------------------------------------ stairs / terraces
/** Staircase rising toward local +Z of its own frame (ry). Adds walkable ramp collider. */
export function stairs(S, mat, x, z, ry, w, run, y0, y1, o = {}) {
  S.b.stairs(mat, x, y0, z, w, run, y1 - y0, { ry, cheek: o.cheek });
  S.col.ramp(x, z, w / 2, run / 2, ry, y0, y1);
  if (o.cheek) { for (const s of [-1, 1]) { const [cx, cz] = rot2(s * (w / 2 + 0.25), 0, ry); S.col.box(x + cx, z + cz, 0.25, run / 2, ry, y0 - 1, y1 + 0.5, false); } }
}
export function rot2(x, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); return [x * c + z * s, -x * s + z * c]; }

/** Rectangular raised terrace (walkable top) with coping. */
export function terrace(S, mat, x, z, w, d, h, o = {}) {
  S.b.box(mat, x, o.y0 ?? -3, z, w, h - (o.y0 ?? -3), d, { ry: o.ry || 0 });
  if (o.coping) S.d.box(o.coping, x, h - 0.02, z, w + 0.3, 0.22, d + 0.3, { ry: o.ry || 0 });
  colBox(S, x, z, w, d, o.ry || 0, (o.y0 ?? -3), h + (o.coping ? 0.2 : 0), true);
}

// ------------------------------------------------------------ walkway helpers
/**
 * Guard rail between frame points a=[x,y,z] -> b, where y is the walking surface at each end:
 * posts, top + mid rail, and solid colliders (split in <= 4 m chunks so sloped runs stay tight).
 */
export function guardRail(S, a, b, o = {}) {
  const h = o.h ?? 1.05, rail = o.rail ?? S.M.metal, post = o.post ?? rail;
  const dx = b[0] - a[0], dz = b[2] - a[2]; const L = Math.hypot(dx, dz); if (L < 0.05) return;
  const lerp = (t) => [a[0] + dx * t, a[1] + (b[1] - a[1]) * t, a[2] + dz * t];
  if (o.visual !== false) {
    const n = Math.max(1, Math.round(L / (o.postEvery ?? 1.8)));
    for (let i = 0; i <= n; i++) { const [x, y, z] = lerp(i / n); S.d.box(post, x, y, z, 0.11, h + 0.04, 0.11); }
    S.d.beam(rail, [a[0], a[1] + h + 0.04, a[2]], [b[0], b[1] + h + 0.04, b[2]], 0.09);
    S.d.beam(rail, [a[0], a[1] + h * 0.5, a[2]], [b[0], b[1] + h * 0.5, b[2]], 0.05);
  }
  const ry = Math.atan2(dx, dz); const k = Math.max(1, Math.ceil(L / (o.chunk ?? 4)));
  for (let j = 0; j < k; j++) {
    const p = lerp(j / k), q = lerp((j + 1) / k);
    colBox(S, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 0.25, L / k + 0.2, ry, Math.min(p[1], q[1]) - 0.5, Math.max(p[1], q[1]) + h, false);
  }
}

/**
 * Walkable collider strip following a polyline of deck-top points [[x,y,z],...] (frame space):
 * one tilted ramp per segment (flat segments become plain walkable boxes). hw = half width.
 * yMin of each piece sits `depth` below its lowest end so people can walk underneath.
 */
export function deckStrip(S, pts, hw, o = {}) {
  const depth = o.depth ?? 0.8; const over = o.overlap ?? 0.15;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1]; const dx = q[0] - p[0], dz = q[2] - p[2]; const L = Math.hypot(dx, dz); if (L < 1e-3) continue;
    const ry = Math.atan2(dx, dz); const mx = (p[0] + q[0]) / 2, mz = (p[2] + q[2]) / 2;
    if (Math.abs(q[1] - p[1]) < 0.02) { colBox(S, mx, mz, hw * 2, L + over * 2, ry, p[1] - depth, p[1], true); continue; }
    // extend the ramp by `over` at both ends along its own slope so neighbours overlap without steps
    const k = (q[1] - p[1]) / L; const hd = L / 2 + over;
    const y0 = (p[1] + q[1]) / 2 - k * hd, y1 = (p[1] + q[1]) / 2 + k * hd;
    S.col.ramp(mx, mz, hw, hd, ry, y0, y1);
  }
}

// ------------------------------------------------------------ banners, lamps
/** Hanging banner (per-oath emblem cloth, wind animated) from crossbar at top y. */
export function banner(S, x, ytop, z, ry, w = 1.6, h = 5, o = {}) {
  S.d.cloth(S.M.banner, x, ytop, z, w, h, ry, 8, Math.max(6, Math.round(h * 1.6)), { vcut: o.vcut ?? 0.45 });
  const bar = o.bar ?? S.M.metal;
  if (bar) { const [cx, cz] = rot2(w / 2 + 0.15, 0, ry); S.d.beam(bar, [x - cx, ytop + 0.05, z - cz], [x + cx, ytop + 0.05, z + cz], 0.08); }
}
export function bannerPole(S, x, z, h = 9, o = {}) {
  const y0 = o.y ?? 0.06; const pm = o.pole ?? S.M.metal; const ry = o.ry ?? 0;
  S.d.cyl(o.base ?? S.M.trim, x, y0, z, 0.55, 0.45, 0.7, 8);
  S.d.cyl(pm, x, y0 + 0.7, z, 0.1, 0.08, h, 8);
  S.d.sphere(pm, x, y0 + h + 0.8, z, 0.16, 8);
  const [ox, oz] = rot2(0, -0.14, ry);
  banner(S, x + ox, y0 + h - 0.2, z + oz, ry, o.w ?? 1.5, o.bh ?? h * 0.55, { bar: pm });
  S.col.circle(x, z, 0.5, y0 - 0.5, y0 + h, false);
}
export function brazier(S, x, z, y = 0.06, s = 1, light = false) {
  S.inst.add(brazierProto(S.M.metal, S.M.flame ?? S.M.glow), x, y, z, 0, s, s, s);
  S.col.circle(x, z, 0.45 * s, y - 0.5, y + 1.3 * s, false);
  if (light) S.light(x, y + 1.9 * s, z, S.style.glow, 14, 1.4);
}
export function lanternPost(S, x, z, y = 0.06, h = 3.4) {
  S.inst.add(lanternPostProto(S.M.metal, S.M.glow, h), x, y, z, 0);
  S.col.circle(x, z, 0.2, y - 0.5, y + h, false);
}

// ------------------------------------------------------------ catenary cable / swag
export function catenary(a, b, sag, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
  return pts;
}
/**
 * Draped cloth swag between two points: a gathered fabric sheet hanging along a catenary, deepest
 * and widest mid-span, with vertical gathers (folds) radiating from the two hang points, plus
 * optional hanging tails at both ends. One indexed mesh per swag.
 */
export function swag(S, mat, a, b, sag, width = 1.2, o = {}) {
  if (S.d.dry) return;
  const N = o.seg ?? 20, M = 5; const folds = o.folds ?? Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.2));
  const dx = b[0] - a[0], dz = b[2] - a[2]; const L = Math.hypot(dx, dz) || 1; const nx = dz / L, nz = -dx / L; // horizontal normal of the swag plane
  const P = [], Nn = [], U = [], I = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N; const s = Math.sin(t * Math.PI);
    const cx = a[0] + dx * t, cz = a[2] + dz * t, cy = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
    const w = width * (0.25 + 0.75 * s);
    for (let j = 0; j <= M; j++) {
      const v = j / M; const depth = v * w;
      // gathers: sinusoidal ripples across the span, stronger toward the hem
      const f = Math.sin(t * folds * Math.PI * 2) * (0.08 + 0.22 * v) * width * (0.3 + 0.7 * s);
      const belly = Math.sin(v * Math.PI * 0.5) * 0.25 * width * s;
      P.push(cx + nx * (f + belly), cy - depth - v * v * 0.25 * width * s, cz + nz * (f + belly));
      const df = Math.cos(t * folds * Math.PI * 2) * folds * Math.PI * 2 * (0.08 + 0.22 * v) * width / L;
      const tx = dx / L, tz = dz / L; let ex = nx - tx * df, ez = nz - tz * df; const el = Math.hypot(ex, ez) || 1;
      Nn.push(ex / el, 0.15, ez / el); U.push(t * L / (width * 2), 1 - v);
      if (i < N && j < M) { const k = i * (M + 1) + j; I.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
    }
  }
  S.d.emit(mat, P, Nn, U, I, 0, 0, 0);
  // reverse face so both sides shade correctly
  const P2 = P.slice(), N2 = Nn.map((v, k) => (k % 3 === 1 ? v : -v)); S.d.emit(mat, P2, N2, U, I.slice().reverse(), 0, 0, 0);
  if (o.tails !== false) for (const e of [a, b]) S.d.cloth(mat, e[0], e[1], e[2], width * 0.55, width * (o.tailLen ?? 2.2), Math.atan2(dx, dz) + Math.PI / 2, 2, 6, { vcut: 0.25 });
}

// ------------------------------------------------------------ water
export function pool(S, x, z, w, d, o = {}) {
  const rim = o.rim ?? S.M.trim; const wy = o.waterY ?? 0.35; const rh = o.rimH ?? 0.6; const ry = o.ry || 0;
  const water = o.water ?? S.M.water;
  S.b.box(o.floor ?? S.M.wall, x, -0.4, z, w, 0.4 + 0.05, d, { ry });
  S.d.box(water, x, wy - 0.02, z, w - 0.2, 0.02, d - 0.2, { ry, noBottom: true });
  for (const [ox, oz, ww, dd] of [[0, d / 2, w + 0.6, 0.6], [0, -d / 2, w + 0.6, 0.6], [w / 2, 0, 0.6, d], [-w / 2, 0, 0.6, d]]) {
    const [cx, cz] = rot2(ox, oz, ry); S.b.box(rim, x + cx, -0.2, z + cz, ww, rh + 0.2, dd, { ry });
  }
  colBox(S, x, z, w + 0.6, d + 0.6, ry, -1, rh, true); // whole basin incl. the rim can be stood on
}
export function roundPool(S, x, z, r, o = {}) {
  const rim = o.rim ?? S.M.trim; const wy = o.waterY ?? 0.35; const rh = o.rimH ?? 0.6;
  S.d.cyl(o.water ?? S.M.water, x, wy - 0.05, z, r - 0.2, r - 0.2, 0.05, 40, { caps: true });
  S.b.cyl(rim, x, -0.2, z, r + 0.35, r + 0.35, rh + 0.2, 40, { caps: false });
  S.b.cyl(rim, x, -0.2, z, r - 0.15, r - 0.15, rh + 0.2, 40, { caps: false });
  S.d.ring(overlayOf(rim), x, rh, z, r - 0.15, r + 0.35, 0.02, 40);
  S.col.circle(x, z, r + 0.35, -1, rh, true);
}
/** Parabolic gravity-curved falling water sheet with a foaming plunge-pool mist flare. */
export function waterfall(S, x, ytop, z, w, ybot, ry = 0) {
  if (S.d.dry) return;
  const drop = Math.max(0.5, ytop - ybot);
  const rows = 8, cols = 4;
  const reach = Math.min(1.05, drop * 0.11);
  const P = [], N = [], U = [], E = [], I = [];
  // Parabolic curtain: starts tucked at the weir lip (z = +0.22) and arcs outward (-Z) as gravity accelerates it.
  for (let r = 0; r <= rows; r++) {
    const t = r / rows; // 0 = top lip, 1 = plunge foot
    const v = 1 - t;    // 1 = lip, 0 = foot
    const y = ytop - drop * (t * t * 0.55 + t * 0.45);
    const arcZ = 0.22 - reach * Math.sqrt(t);
    const spread = 1 + 0.08 * t;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const lx = (u - 0.5) * w * spread;
      // Subtle 3D longitudinal ribs so sunlight models the falling sheet instead of a flat card.
      const rib = Math.sin(u * Math.PI) * (0.09 + 0.06 * Math.sin(u * Math.PI * 3 + t * 2.5));
      const lz = arcZ - rib;
      P.push(lx, y, lz);
      // Outward normal tilts upward near the parabolic lip and faces -Z along the vertical drop.
      const ny = (1 - t) * 0.45;
      const nl = Math.hypot(0, ny, -1);
      N.push(0, ny / nl, -1 / nl);
      U.push(u * w, v * drop);
      E.push(u, v, w, drop);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = r * stride + c, b = a + 1, d = a + stride, e = d + 1;
    I.push(a, d, b, b, d, e);
  }
  S.d.emit(S.M.fall, P, N, U, I, x, 0, z, 0, ry, 0, E);

  // Plunge-pool splash mist skirt rising softly where the cascade impacts ybot.
  const mRows = 3, mCols = 4, mH = Math.min(1.65, 0.45 + drop * 0.11), mW = w * 1.08;
  const MP = [], MN = [], MU = [], ME = [], MI = [];
  for (let r = 0; r <= mRows; r++) {
    const v = r / mRows;
    const y = ybot + 0.02 + v * mH;
    const bulge = Math.sin(v * Math.PI) * 0.32;
    const zBase = 0.22 - reach - 0.14 - bulge;
    for (let c = 0; c <= mCols; c++) {
      const u = c / mCols;
      const lx = (u - 0.5) * mW * (0.94 + 0.12 * v);
      const curve = Math.sin(u * Math.PI) * 0.24;
      MP.push(lx, y, zBase - curve);
      MN.push(0, 0.35, -0.936);
      MU.push(u * mW, v * mH);
      ME.push(u, v, mW, -drop); // negative w flags mist skirt in createWaterfallMaterial
    }
  }
  const mStride = mCols + 1;
  for (let r = 0; r < mRows; r++) for (let c = 0; c < mCols; c++) {
    const a = r * mStride + c, b = a + 1, d = a + mStride, e = d + 1;
    MI.push(a, b, d, b, e, d);
  }
  S.d.emit(S.M.fall, MP, MN, MU, MI, x, 0, z, 0, ry, 0, ME);
}

// ------------------------------------------------------------ finishing details
/** Stepped corbel cornice (three projecting mouldings) around a w x d footprint, top at y + 0.55. */
export function cornice(S, mat, x, y, z, w, d, ry = 0) {
  for (const [dy, o, hh] of [[0, 0.12, 0.16], [0.16, 0.26, 0.14], [0.3, 0.42, 0.25]]) S.d.box(mat, x, y + dy, z, w + o, hh, d + o, { ry });
}
/** Spire finial: collar, tapered spike and orb. */
export function finial(S, mat, x, y, z, s = 1) {
  S.d.cyl(mat, x, y - 0.1 * s, z, 0.22 * s, 0.18 * s, 0.3 * s, 8); S.d.cyl(mat, x, y + 0.2 * s, z, 0.12 * s, 0.02 * s, 1.5 * s, 8); S.d.sphere(mat, x, y + 0.55 * s, z, 0.16 * s, 8);
}

// ------------------------------------------------------------ set dressing (instanced props)
export function urnProto(stone, metal) {
  return proto(`urn:${stone}:${metal}`, (b) => {
    b.box(stone, 0, 0, 0, 0.78, 0.18, 0.78); b.box(stone, 0, 0.18, 0, 0.62, 0.5, 0.62); b.box(stone, 0, 0.68, 0, 0.74, 0.1, 0.74);
    b.lathe(stone, 0, 0.78, 0, [[0.12, 0], [0.18, 0.06], [0.14, 0.14], [0.3, 0.3], [0.38, 0.55], [0.32, 0.78], [0.22, 0.88], [0.28, 0.96], [0.26, 1.0], [0, 1.0]], 14);
    b.torus(metal, 0, 1.72, 0, 0.27, 0.025, 16, 4); b.torus(metal, 0, 1.3, 0, 0.385, 0.02, 18, 4);
  });
}
// Successive leaves open out, overlap and droop around a higher central bud.
// The kit renders foliage double-sided, so each blade needs only two triangles.
export function rosette(b, mat, x, y, z, radius, count = 20, drop = 0) {
  if (b.dry) return;
  for (let i = 0; i < count; i++) {
    const t = i / count, angle = x + z + i * 2.399963;
    const r = radius * (.28 + t*.84);
    const rise = radius * (1.25 - t - drop);
    function point(length, width, curl) {
      return [x + r*Math.cos(angle)*length + radius*width*Math.sin(angle),
        y + length*rise + radius*curl,
        z + r*Math.sin(angle)*length - radius*width*Math.cos(angle)];
    }
    b.quad(mat, [[x,y,z], point(.45,-.24,.31), point(1,0,-.14), point(.58,.25,.26)]);
  }
}

export function planterProto(stone, leaves, bloom = leaves) {
  return proto(`planter:${stone}:${leaves}:${bloom}`, (b) => {
    b.box(stone, 0, 0, 0, 1.7, 0.7, 0.85); b.box(stone, 0, 0.7, 0, 1.86, 0.1, 1.0); b.box(stone, 0, -0.05, 0, 1.8, 0.12, 0.95);
    for (const [px, pz, r, m] of [[-0.5, 0.05, 0.42, leaves], [0.05, -0.1, 0.48, bloom], [0.55, 0.08, 0.4, leaves], [0.2, 0.18, 0.3, bloom], [-0.2, -0.15, 0.3, bloom]]) rosette(b, m, px, .78, pz, r);
  });
}
/** Robed guardian statue on a stepped pedestal (reads as carved figure at plaza distances). */
export function statueProto(stone, metal) {
  return proto(`statue:${stone}:${metal}`, (b) => {
    b.box(stone, 0, 0, 0, 1.7, 0.3, 1.7); b.box(stone, 0, 0.3, 0, 1.3, 1.25, 1.3); b.box(stone, 0, 1.55, 0, 1.5, 0.16, 1.5);
    const y0 = 1.71;
    b.lathe(stone, 0, y0, 0, [[0.5, 0], [0.52, 0.18], [0.42, 0.9], [0.32, 1.55], [0.4, 1.86], [0.36, 2.0], [0.15, 2.08], [0, 2.1]], 12);
    b.sphere(stone, 0, y0 + 2.28, 0, 0.17, 10); b.lathe(stone, 0, y0 + 2.1, 0, [[0.24, 0], [0.23, 0.2], [0.17, 0.38], [0, 0.46]], 10, {});
    b.tube(stone, [[0.36, y0 + 1.82, 0], [0.42, y0 + 1.35, -0.18], [0.12, y0 + 1.15, -0.34]], 0.1, 6); b.tube(stone, [[-0.36, y0 + 1.82, 0], [-0.42, y0 + 1.35, -0.18], [-0.12, y0 + 1.15, -0.34]], 0.1, 6);
    b.cyl(metal, 0, y0 - 0.1, -0.38, 0.04, 0.04, 3.2, 6); b.sphere(metal, 0, y0 + 3.15, -0.38, 0.1, 8);
  });
}
export function crateStackProto(wood, metal) {
  return proto(`crates:${wood}:${metal}`, (b) => {
    const crate = (x, y, z, s, ry) => { b.box(wood, x, y, z, 0.9 * s, 0.9 * s, 0.9 * s, { ry }); for (const yy of [0.04, 0.78]) b.box(metal, x, y + yy * s, z, 0.93 * s, 0.07 * s, 0.93 * s, { ry }); };
    crate(0, 0, 0, 1, 0.1); crate(1.0, 0, 0.15, 0.9, -0.2); crate(0.45, 0.9, 0.05, 0.85, 0.35);
    b.lathe(wood, -0.95, 0, 0.2, [[0.28, 0], [0.34, 0.25], [0.36, 0.45], [0.34, 0.65], [0.28, 0.9], [0, 0.9]], 10);
    b.torus(metal, -0.95, 0.15, 0.2, 0.33, 0.02, 12, 3); b.torus(metal, -0.95, 0.75, 0.2, 0.33, 0.02, 12, 3);
  });
}
export function benchProto(stone) { return proto(`bench:${stone}`, (b) => { b.box(stone, 0, 0.45, 0, 2.2, 0.14, 0.6); b.box(stone, 0, 0.55, 0.28, 2.2, 0.5, 0.1); for (const x of [-0.85, 0.85]) b.box(stone, x, 0, 0, 0.3, 0.45, 0.5); }); }
/** Hanging vine curtain (4 m drop) with leaf clusters; hang point at origin, falls down -Y. */
export function vineProto(stem, leaves) {
  return proto(`vine:${stem}:${leaves}`, (b) => {
    for (let k = 0; k < 5; k++) {
      const x0 = (k - 2) * 0.45, L = 2.2 + ((k * 7) % 5) * 0.45; const pts = [];
      for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push([x0 + Math.sin(t * 5 + k) * 0.15, -t * L, -0.08 - Math.sin(t * 3.1) * 0.1]); }
      b.tube(stem, pts, 0.025, 4);
      for (let j = 1; j <= 6; j++) rosette(b, leaves, ...pts[j], .24 + ((j + k) % 3)*.055, 6, 1.48);
    }
  });
}
const DRESS = {
  urn: (S) => urnProto(S.M.trim, S.M.metal),
  planter: (S) => planterProto(S.M.trim, S.M.leaves ?? M('foliage.leaves', { tint: '#4e6a34' }), S.M.bloom ?? S.M.leaves ?? M('foliage.leaves', { tint: '#4e6a34' })),
  statue: (S) => statueProto(S.M.statue ?? S.M.wall, S.M.metal),
  crates: (S) => crateStackProto(S.M.wood ?? M('wood.weathered', { tint: '#5a4632' }), S.M.metal),
  bench: (S) => benchProto(S.M.trim),
};
const DRESS_R = { urn: 0.6, planter: 1.0, statue: 1.0, crates: 1.4, bench: 1.2 };
/** Place one dressing item (instanced) facing angle `face`, with a solid collider and a reservation. */
export function dressItem(S, kind, x, z, face = 0, y = 0.06, s = 1) {
  if (kind === 'brazier') { brazier(S, x, z, y, s); return; }
  if (kind === 'lantern') { lanternPost(S, x, z, y, 3.4); return; }
  S.inst.add(DRESS[kind](S), x, y, z, face, s, s, s);
  S.col.circle(x, z, DRESS_R[kind] * s, y - 0.5, y + 2, false);
}
/**
 * Rim dressing: a rhythm of props just outside the plaza balustrade, skipping roads and reserved
 * areas. o: {items:[kind...], step metres, r (circle radius / square half-size), y}
 */
export function dressRim(S, o) {
  const items = o.items; const step = o.step ?? 7; let k = 0;
  if (S.style.plaza === 'square') {
    const h = o.r ?? 45.2;
    for (const [ax, az, nx, nz] of [[-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0], [-1, 1, 0, -1]]) {
      for (let t = 2; t < 2 * h - 1; t += step) {
        const x = ax * h + nx * t, z = az * h + nz * t; if (!S.clear(x, z, 1.6)) continue;
        dressItem(S, items[k++ % items.length], x, z, Math.atan2(-x, -z) + Math.PI, o.y ?? 0.06); S.reserve(x, z, 1.4);
      }
    }
  } else {
    const r = o.r ?? 47; const n = Math.round((Math.PI * 2 * r) / step);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (o.a0 ?? 0.11); const [x, z] = polar(r, a); if (!S.clear(x, z, 1.6) || (o.skip && o.skip(a))) continue;
      dressItem(S, items[k++ % items.length], x, z, a + Math.PI, o.y ?? 0.06); S.reserve(x, z, 1.4);
    }
  }
}
/** Terrace-edge dressing on every hall terrace recorded by terraceStairs (front edge, skipping stairs). */
export function dressTiers(S, o) {
  const items = o.items; const step = o.step ?? 6.5; let k = 0;
  for (const t of S.terraces ?? []) {
    const y = t.h + (t.coping ? 0.2 : 0); const z = t.z0 + (o.inset ?? 1.0);
    for (let x = t.x0 + 2; x <= t.x1 - 2; x += step) {
      if (t.stairXs.some((sx) => Math.abs(x - sx) < t.w / 2 + 1.6)) continue;
      dressItem(S, items[k++ % items.length], x, z, Math.PI, y);
      if (o.vines && S.M.leaves) S.inst.add(vineProto(S.M.bark ?? S.M.wood ?? S.M.trim, S.M.leaves), x + step / 2, y, t.z0 - 0.05, 0, 1, Math.min(1, (y + 0.5) / 4), 1);
    }
  }
}

// ------------------------------------------------------------ generic modules
/** Generic square tower with crenellated top. */
export function squareTower(S, x, z, w, h, o = {}) {
  const y = o.y ?? 0; const mat = o.mat ?? S.M.wall; const trim = o.trim ?? S.M.trim; const ry = o.ry || 0;
  S.b.box(mat, x, y - 3, z, w, h + 3, w, { ry });
  // plinth course, string course and a stepped corbel cornice instead of a bare slab top
  S.d.box(trim, x, y - 0.2, z, w + 0.5, 1.0, w + 0.5, { ry }); S.d.box(trim, x, y + h * 0.58, z, w + 0.22, 0.28, w + 0.22, { ry });
  cornice(S, trim, x, y + h - 0.55, z, w, w, ry);
  S.b.box(trim, x, y + h, z, w + 0.6, 0.5, w + 0.6, { ry });
  if (o.roof === 'pyramid') { const rm = o.roofMat ?? S.M.roof; S.b.hip(rm, x, y + h + 0.5, z, w + 0.8, w + 0.8, w * 0.9, { ry }); finial(S, o.finial ?? S.M.metal, x, y + h + 0.5 + w * 0.9, z, 0.9); }
  else if (o.roof !== 'none') {
    S.F.push(x, y + h + 0.5, z, ry);
    const n = Math.max(2, Math.round(w / 1.5)); const step = (w + 0.4) / n;
    for (let i = 0; i < n; i++) for (const [px, pz, rr] of [[-w / 2 - 0.1 + step * (i + 0.5), w / 2, 0], [-w / 2 - 0.1 + step * (i + 0.5), -w / 2, 0], [w / 2, -w / 2 - 0.1 + step * (i + 0.5), 1], [-w / 2, -w / 2 - 0.1 + step * (i + 0.5), 1]]) {
      if (i % 2 === 0) S.inst.add(crenelProto(trim, 0.8, 0.9, 0.55), px, 0, pz, rr ? Math.PI / 2 : 0);
    }
    S.F.pop();
  }
  if (o.windows !== false) {
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + ry; const [wx, wz] = [Math.sin(a) * (w / 2 + 0.02), Math.cos(a) * (w / 2 + 0.02)]; S.d.box(o.winMat ?? S.M.dark, x + wx, y + h * 0.62, z + wz, 0.8, 1.6, 0.1, { ry: a });
      const lit = Math.sin(x * 3.1 + z * 1.7 + k * 5) > .45;       // someone is still up on some of the stairs
      if (lit) for (const s of [-.19, .19]) { const [px, pz] = rot2(s, w / 2 + .09, a); S.d.box(S.M.glow, x + px, y + h * .62 + .12, z + pz, .27, 1.34, .05, { ry: a }); }
      for (const [dy, wd, ht] of [[-.16, 1.25, .16], [1.6, 1.2, .2]]) { const [px, pz] = rot2(0, w / 2 + .12, a); S.d.box(trim, x + px, y + h * .62 + dy, z + pz, wd, ht, .24, { ry: a }); } }
  }
  colBox(S, x, z, w, w, ry, y - 3, y + h + 1, false);
}

/** Round tower (cylinder) with optional conical roof. */
export function roundTower(S, x, z, r, h, o = {}) {
  const y = o.y ?? 0; const mat = o.mat ?? S.M.wall;
  S.b.cyl(mat, x, y - 3, z, r, r * (o.taper ?? 0.92), h + 3, 16);
  const tr = o.trim ?? S.M.trim, rt = r * (o.taper ?? 0.92);
  S.d.cyl(tr, x, y - 0.2, z, r + 0.3, r + 0.25, 0.9, 16); S.d.cyl(tr, x, y + h * 0.6, z, r * (1 - (1 - (o.taper ?? 0.92)) * 0.6) + 0.12, r * (1 - (1 - (o.taper ?? 0.92)) * 0.6) + 0.12, 0.24, 16);
  for (const [dy, dr, hh] of [[-0.6, 0.1, 0.2], [-0.38, 0.22, 0.16], [-0.18, 0.3, 0.18]]) S.d.cyl(tr, x, y + h + dy, z, rt + dr, rt + dr, hh, 16);
  S.b.cyl(tr, x, y + h, z, rt + 0.35, rt + 0.35, 0.5, 16);
  if (o.roof === 'cone') { S.b.cyl(o.roofMat ?? S.M.roof, x, y + h + 0.5, z, r + 0.6, 0.05, r * 1.6, 16); finial(S, o.finial ?? S.M.metal, x, y + h + 0.5 + r * 1.6, z, 0.8); }
  else if (o.roof === 'dome') finial(S, o.finial ?? S.M.metal, x, y + h + 0.5 + r * 0.95, z, 0.7);
  else if (o.roof === 'dome') S.b.sphere(o.roofMat ?? S.M.roof, x, y + h + 0.5, z, r * 0.95, 14, { hemi: true });
  S.col.circle(x, z, r, y - 3, y + h + 1, false);
}

/** A stable small RNG for one building, drawn from where it stands, so the town's own dice are never disturbed. */
function houseLuck(S) { const [x, z] = S.world(0, 0); return mulberry((Math.round(x * 7) * 73856093) ^ (Math.round(z * 7) * 19349663)); }

/**
 * The side of a house that is not its front. The inner ring of every town turns its back on the square, so this is the
 * wall a player looks at most: rows of framed windows, a back door, a gallery or a chimney breast.
 */
export function rearFacade(S, w, d, h, o = {}) {
  // On the wall: neither the side that rests against it nor the underside is ever seen.
  const dd = { box: (mat, x, y, z, w, h, d, k) => S.d.box(mat, x, y, z, w, h, d, { against: -1, noBottom: true, ...k }), beam: (...k) => S.d.beam(...k), quad: (...k) => S.d.quad(...k), get dry() { return S.d.dry; } }, trim = o.trim ?? S.M.trim, win = o.win ?? S.M.dark, wood = S.M.wood ?? trim, luck = houseLuck(S);
  for (let k = 0; k < 3; k++) luck();
  const storeys = Math.max(1, Math.min(4, Math.round(h / 3.4))), sh = h / storeys, n = Math.max(1, Math.round(w / 2.5)), kind = luck(), door = Math.floor(luck() * n), z = d;
  const [wx, wz] = S.world(0, d), outer = Math.hypot(wx - S.meta.cx, wz - S.meta.cz) > (S.style.districts?.rings?.[0] ?? 96) + 6;   // seen from the streets only
  for (let st = 0; st < storeys; st++) {
    const y0 = st * sh + sh * .32, wh = Math.min(1.65, sh * .48);
    if (st) dd.box(trim, 0, st * sh - .1, z + .05, w + .1, .24, .2);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + .5) * w / n;
      if (!st && i === door) {
        dd.box(trim, x, 0, z + .06, 1.7, 2.55, .16); dd.box(o.door ?? wood, x, .05, z + .13, 1.2, 2.25, .08); dd.box(trim, x, 0, z + .4, 1.9, .15, .7);
        dd.box(o.roof ?? trim, x, 2.72, z + .55, 2.2, .1, 1.1, { rx: .3 }); continue;
      }
      if (luck() < (outer ? .34 : .12)) continue;
      const lit = luck() < .3, ww = 1.05;
      dd.box(trim, x, y0 - .12, z + .06, ww + .34, wh + .28, .14); dd.box(win, x, y0, z + .11, ww, wh, .08);
      if (lit) for (const u of [-.26, .26]) dd.box(S.M.glow, x + u, y0 + .05, z + .13, .43, wh - .1, .07);
      if (outer) continue;
      if (lit) dd.box(win, x, y0 + wh / 2 - .04, z + .17, ww, .07, .05);
      dd.box(trim, x, y0 - .2, z + .14, ww + .5, .13, .3); dd.box(trim, x, y0 + wh + .14, z + .12, ww + .5, .16, .24);
      if (kind > .5) for (const s of [-1, 1]) dd.box(o.door ?? wood, x + s * (ww / 2 + .36), y0, z + .09, .4, wh, .08);
      if (st && luck() < .3) { dd.box(wood, x, y0 - .46, z + .32, 1.2, .28, .4); if (S.M.leaves) rosette(dd, S.M.leaves, x, y0 - .2, z + .34, .4, 9); }
    }
  }
  if (kind < .34 && storeys > 1 && w > 4) {                 // a gallery along the upper floor
    const y = (storeys - 1) * sh - .05; dd.box(wood, 0, y, z + .65, w * .94, .14, 1.3); dd.box(wood, 0, y + .95, z + 1.24, w * .94, .1, .1);
    const posts = Math.max(3, Math.round(w / 1.1)); for (let i = 0; i <= posts; i++) dd.box(wood, w * .94 * (i / posts - .5), y, z + 1.24, .08, 1, .08);
    for (const s of [-1, 1]) dd.beam(wood, [s * w * .42, y - .9, z + .05], [s * w * .42, y, z + 1.1], .14);
  } else if (kind > .72) { const x = (luck() < .5 ? -1 : 1) * w * .5; dd.box(trim, x * .5, 0, z + .16, .16, h, .16); dd.box(o.wall ?? S.M.house ?? S.M.wall, x * .97, 0, z + .1, .9, h * .97, .5); }
}

/** House with style hooks. House frame: origin at front-centre ground, faces -Z (toward plaza). */
export function genericHouse(S, w, d, h, o = {}) {
  const wall = o.wall ?? S.M.house ?? S.M.wall, roof = o.roof ?? S.M.roof, trim = o.trim ?? S.M.trim;
  const b = S.b, dd = S.d; const rand = S.rand;
  b.box(wall, 0, 0, d / 2, w, h, d);
  dd.box(trim, 0, 0, d / 2, w + 0.3, 0.55, d + 0.3);
  // eave cornice (two stepped mouldings) so the roof sits on a crafted edge, not a bare box
  dd.box(trim, 0, h - 0.32, d / 2, w + 0.34, 0.2, d + 0.34); dd.box(trim, 0, h - 0.12, d / 2, w + 0.6, 0.14, d + 0.6);
  for (const sx of [-1, 1]) { dd.box(trim, sx * (w / 2 - 0.12), 0, -0.04, 0.42, h, 0.16); dd.box(trim, sx * (w / 2 + 0.02), 0, d - 0.25, 0.16, h, 0.42); }
  const storeys = h > 6.2 ? 2 : 1; const sh = h / storeys;
  if (storeys > 1) dd.box(trim, 0, sh - 0.1, d / 2, w + 0.18, 0.22, d + 0.18);
  const rt = o.roofType ?? 'gable';
  // Small differences between neighbours: drawn from where the house stands, so the town's own dice are not disturbed.
  const on = { against: 1, noBottom: true };
  const luck = houseLuck(S), metal = S.M.metal, kind = luck();
  rearFacade(S, w, d, h, { trim, wall, win: o.win, door: o.door, roof });
  if (rt === 'flat') { dd.box(trim, 0, h, d / 2, w + 0.4, 0.35, d + 0.4); dd.box(wall, 0, h + 0.35, d / 2, w - 0.6, 0.45, d - 0.6); b.box(wall, 0, h + 0.35, d / 2, w - 1.4, 0.06, d - 1.4); }
  else if (rt === 'hip') b.hip(roof, 0, h, d / 2, w + 1, d + 1, Math.min(w, d) * 0.45);
  else if (rt === 'dome') { dd.box(trim, 0, h, d / 2, w + 0.3, 0.3, d + 0.3); b.sphere(roof, 0, h + 0.3, d / 2, Math.min(w, d) * 0.38, 12, { hemi: true }); }
  else { const rise = Math.min(w, d) * (o.pitch ?? 0.42); b.gable(roof, 0, h, d / 2, w + 1.0, d + 1.4, rise, { gableMat: wall, inset: 0.5 }); dd.beam(trim, [-w / 2 - 0.55, h + rise + 0.04, d / 2], [w / 2 + 0.55, h + rise + 0.04, d / 2], 0.24, 0.2); }
  // door
  const door = o.door ?? S.M.wood ?? trim;
  dd.box(trim, 0, 0, -0.06, 1.8, 2.6, 0.14); dd.box(door, 0, 0.05, -0.1, 1.25, 2.3, 0.1);
  dd.box(trim, 0, 0, -.42, 2.1, .16, .75); dd.box(metal, .42, 1.05, -.18, .07, .24, .06);
  for (const u of [-.31, .31]) for (const v of [.3, 1.3]) dd.box(trim, u, v, -.165, .42, .78, .04, on);
  if (kind < .4) { dd.box(roof, 0, 2.78, -.62, 2.5, .1, 1.25, { rx: -.32 }); for (const u of [-.95, .95]) dd.beam(trim, [u, 2.1, -.1], [u, 2.72, -.95], .1); }   // a porch roof on brackets
  else if (kind < .7) { dd.box(trim, 0, 2.6, -.14, 2.2, .3, .3); dd.box(metal, 1.25, 2.05, -.42, .05, .05, .7); dd.box(S.M.glow, 1.25, 1.62, -.72, .2, .34, .2); dd.box(metal, 1.25, 1.96, -.72, .27, .07, .27); }
  // Something on the roof line: a dormer, a loft with its own roof, or a railed terrace.
  if (rt === 'flat' && o.loft !== false) {
    if (kind > .35) { const lw = w * (.42 + .2 * luck()), lh = 2 + 1.5 * luck(), lx = (w - lw) * .5 * (luck() < .5 ? -1 : 1) * .8, lz = d * .62, ld = d * .5;
      b.box(wall, lx, h + .3, lz, lw, lh, ld); dd.box(trim, lx, h + .3 + lh, lz, lw + .5, .26, ld + .5); dd.box(trim, lx, h + .3, lz, lw + .16, .3, ld + .16);
      for (const u of lw > 3 ? [-.25, .25] : [0]) { dd.box(trim, lx + u * lw, h + .95, lz - ld / 2 - .03, 1, 1.25, .1); dd.box(luck() < .4 ? S.M.glow : S.M.dark, lx + u * lw, h + 1.05, lz - ld / 2 - .07, .72, 1.02, .06); }
    } else for (let i = 0, n = Math.max(3, Math.round(w / 1.6)); i <= n; i++) dd.box(trim, -w / 2 + .1 + (w - .2) * i / n, h + .35, .05, .26, .75, .26);
  } else if (rt === 'gable' && w > 5 && kind > .3) {
    const rise = Math.min(w, d) * (o.pitch ?? .42), y = h + rise * .16, z = d * .16;
    for (const u of w > 8 ? [-.26, .26] : [.05]) { b.box(wall, u * w, y, z, 1.5, 1.35, d * .3); b.gable(roof, u * w, y + 1.35, z, 1.9, d * .3 + .5, .62, { gableMat: wall, inset: .1 }); dd.box(trim, u * w, y + .1, z - d * .15 - .03, 1.1, 1.1, .08); dd.box(luck() < .45 ? S.M.glow : S.M.dark, u * w, y + .2, z - d * .15 - .07, .8, .85, .06); }
  }
  // windows per storey with sills / lintels; a few warmly lit
  const win = o.win ?? S.M.dark; const nW = Math.max(1, Math.floor(w / 2.8));
  for (let st = 0; st < storeys; st++) {
    const y0 = st * sh + sh * 0.42;
    for (let i = 0; i < nW; i++) {
      const x = -w / 2 + (i + 0.5) * (w / nW); if (st === 0 && Math.abs(x) < 1.4) continue;
      const lit = rand() < 0.08;
      const warm = lit || luck() < .2;
      if (warm) for (const u of [-.2, .2]) dd.box(S.M.glow, x + u, y0, -.03, .35, 1.15, .06, on);
      if (kind > .55) for (const u of [-.82, .82]) dd.box(door, x + u, y0 - .02, -.08, .44, 1.2, .07, on);        // shutters thrown back
      if (st === 1 && kind < .5) { dd.box(S.M.wood ?? trim, x, y0 - .42, -.3, 1.05, .26, .36); if (S.M.leaves) rosette(dd, S.M.leaves, x, y0 - .2, -.3, .34, 9); }
      dd.box(warm ? S.M.dark : win, x, y0, warm ? -.012 : -0.03, 0.85, 1.15, 0.06, on);
      dd.box(trim, x, y0 - 0.14, -0.1, 1.1, 0.14, 0.2, on); dd.box(trim, x, y0 + 1.15, -0.08, 1.05, 0.16, 0.16, on);
    }
    for (const sx of [-1, 1]) if (d > 5) dd.box(win, sx * (w / 2 + 0.02), y0, d * 0.5, 0.06, 1.1, 0.8);
  }
  if (rt !== 'flat' && rand() < 0.45) { const cx = (rand() - 0.5) * w * 0.5; b.box(trim, cx, h - 0.5, d * 0.68, 0.9, Math.min(w, d) * 0.42 + 1.6, 0.9); }
}

/** Market stall: counter, posts and striped cloth canopy. Frame faces -Z. */
export function stall(S, o = {}) {
  const wood = S.M.wood ?? S.M.trim; const cloth = o.cloth ?? S.M.canopy ?? M('cloth.banner', { tint: S.style.banner.color });
  const d = S.d;
  d.box(wood, 0, 0, 0, 3.2, 0.95, 1.1);
  d.box(S.M.trim, 0, 0.95, 0, 3.4, 0.08, 1.25);
  for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, 1.4], [1.6, 1.4]]) d.box(wood, x, 0, z, 0.12, z < 0 ? 2.5 : 2.9, 0.12);
  // The fabric hangs between the rails. Reuse the town's trade colours.
  const style = (S.oath.index + S.market.length) % 3;
  d.box(wood, 0, 2.46, -.6, 3.48,.08,.09);
  d.box(wood, 0, 2.86, 1.4, 3.48,.08,.09);
  const edge = (x, t) => [x, 2.5 + t*.45 - .11*Math.sin(Math.PI*t), -.6 + 2*t];
  for (let j = 0; j < 6; j++) {
    const a = j/6, b = (j+1)/6;
    d.quad(cloth,[edge(-1.8,a),edge(1.8,a),edge(1.8,b),edge(-1.8,b)],{uv:[0,a,3.6,b]});
  }
  for (let j = 0; j < 9; j++) {
    const x = -1.8 + j*.4, y = 2.24 + .035*Math.sin(j*2+style);
    d.quad(cloth,[edge(x,0),edge(x+.4,0),[x+.39,y,-.68],[x+.01,y,-.68]]);
  }
  if (!S.dry && !S.coarse) {
    const ceramic = style === 0 ? S.M.trim : S.M.metal;
    for (let i = 0; i < 3 + style; i++) {
      const h = .3 + .09*((i + style) % 3);
      d.lathe(ceramic, -.55 + i*.42, 1.03, i%2 ? -.23 : .14,
        [[.11,0],[.17,h*.36],[.14,h*.7],[.07,h*.83],[.084,h],[.063,h],[.056,h*.78],[0,h*.72]], 9);
    }
  }
  // goods
  S.inst.add(crateProto(wood, S.M.metal), -1.1, 1.03, 0.1, 0.2, 0.45, 0.4, 0.45);
  S.inst.add(barrelProto(wood, S.M.metal), 1.0, 0, 1.0, 0, 0.9, 0.9, 0.9);
  S.inst.add(crateProto(wood, S.M.metal), 2.1, 0, 0.9, 0.5, 0.8, 0.8, 0.8);
  S.col.box(0, 0.2, 1.8, 1.0, 0, -0.5, 1.0, false);
}

// ------------------------------------------------------------ shrine (waypoint)
export function shrine(S, x, z, o = {}) {
  const b = S.b, d = S.d; const base = o.base ?? S.M.trim, pillar = o.pillar ?? S.M.wall, metal = o.metal ?? S.M.metal;
  const y = o.y ?? 0.16;
  b.cyl(base, x, y, z, 3.3, 3.3, 0.3, 24); b.cyl(base, x, y + 0.3, z, 2.6, 2.6, 0.3, 24); b.cyl(base, x, y + 0.6, z, 1.9, 1.9, 0.3, 24);
  S.col.circle(x, z, 3.3, y - 1, y + 0.3, true); S.col.circle(x, z, 2.6, y - 1, y + 0.6, true); S.col.circle(x, z, 1.9, y - 1, y + 0.9, true);
  b.cyl(pillar, x, y + 0.9, z, 0.85, 0.62, 5.2, 4, { ry: Math.PI / 4 });
  d.cyl(metal, x, y + 0.9, z, 0.92, 0.9, 0.25, 4, { ry: Math.PI / 4 });
  d.cyl(metal, x, y + 6.0, z, 0.72, 0.72, 0.22, 4, { ry: Math.PI / 4 });
  S.col.circle(x, z, 0.9, y, y + 9, false);
  // emblem ring + plaque
  const ey = y + 8.0;
  d.torus(metal, x, ey, z, 1.55, 0.09, 40, 6, { rx: Math.PI / 2 });
  d.torus(metal, x, ey, z, 1.75, 0.04, 40, 4, { rx: Math.PI / 2 });
  d.box(metal, x, y + 6.2, z, 0.18, 0.4, 0.18);
  emblemStanding(S, d, S.M.shrineGlow, x, ey, z, 1.25, 0, 0.16);
  d.disc(overlayOf(S.M.shrineGlow), x, y + 0.92, z, 1.5, 24);
  S.light(x, ey, z - 1.5, S.style.glow, 18, 2.2, true);
  S.shrine = { x, y: y + 0.9, z };
}

// ------------------------------------------------------------ outer districts
/**
 * Place houses on rings between r0..r1, avoiding road corridors and reserved areas.
 * builder(S, w, d, h, rand) builds a house in a frame facing -Z (plaza).
 */
export function districts(S, houseFn, o = {}) {
  const rand = S.rand; const rings = o.rings ?? [96, 113, 130]; const dens = (o.density ?? 1) * S.qDensity;
  for (const r of rings) {
    let a = rand() * 0.2;
    while (a < TAU) {
      // dense, continuous street frontage (townhouse rows) instead of scattered cottages
      const w = (o.w ?? [8, 13])[0] + rand() * ((o.w ?? [8, 13])[1] - (o.w ?? [8, 13])[0]);
      const dd = (o.d ?? [8, 11])[0] + rand() * ((o.d ?? [8, 11])[1] - (o.d ?? [8, 11])[0]);
      const step = (w + (o.gapM ?? 1.4)) / r;
      const rr = r + (rand() - 0.5) * 3;
      const [x, z] = polar(rr, a);
      if (rand() <= dens && S.clear(x, z, w * 0.6) && !(o.skip && o.skip(a, rr))) {
        const ry = a + Math.PI + (rand() - 0.5) * 0.16; // front faces the centre
        const corners = [[-w / 2, 0], [w / 2, 0], [-w / 2, dd], [w / 2, dd]].map(([lx, lz]) => { const [cx, cz] = rot2(lx, lz, ry); return S.gy(x + cx, z + cz); });
        const gmin = Math.min(...corners), gmax = Math.max(...corners);
        if (gmax - gmin < 6) {
          const h = (o.h ?? [6.5, 10.5])[0] + rand() * ((o.h ?? [6.5, 10.5])[1] - (o.h ?? [6.5, 10.5])[0]);
          const fy = gmax + 0.25;
          S.F.push(x, fy, z, ry);
          S.b.box(S.M.found ?? S.M.trim, 0, gmin - fy - 1.5, dd / 2, w + 0.5, fy - gmin + 1.5 + 0.02, dd + 0.5);
          houseFn(S, w, dd, h, rand);
          S.F.pop();
          const [cx, cz] = rot2(0, dd / 2, ry);
          S.col.box(x + cx, z + cz, (w + 0.5) / 2, (dd + 0.5) / 2, ry, gmin - 2, fy + h, false);
          S.reserve(x + cx, z + cz, Math.max(w, dd) * 0.6);
        }
      }
      a += step;
    }
  }
}

// ------------------------------------------------------------ city wall
/** Outer wall ring following terrain, gates at road angles. */
export function cityWall(S, o = {}) {
  const r = o.r ?? 146; const h = o.h ?? 7; const th = o.th ?? 2.6; const mat = o.mat ?? S.M.wall; const trim = o.trim ?? S.M.trim;
  const arcs = circleArcs(r, S.roads, 8.5);
  const pts = [];
  for (const [a0, a1] of arcs) {
    const n = Math.max(1, Math.ceil(((a1 - a0) * r) / (o.seg ?? 22)));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n); const [x, z] = polar(r, a); const g = S.gy(x, z);
      const p = { x, z, g, a };
      if (prev) {
        const L = Math.hypot(x - prev.x, z - prev.z); const ry = Math.atan2(x - prev.x, z - prev.z);
        const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2; const gl = Math.min(g, prev.g), gh = Math.max(g, prev.g);
        if (o.type === 'palisade') {
          const k = Math.max(2, Math.floor(L / 0.45));
          for (let j = 0; j < k; j++) { const t = (j + 0.5) / k; const px = prev.x + (x - prev.x) * t, pz = prev.z + (z - prev.z) * t; S.inst.add(o.stakeProto, px, S.gy(px, pz) - 1, pz, j * 1.7, 1, (h + 1) / 6, 1); }
          S.d.beam(trim, [prev.x, prev.g + h * 0.6, prev.z], [x, g + h * 0.6, z], 0.18);
        } else {
          S.b.box(mat, mx, gl - 3, mz, th, gh - gl + h + 3, L + 0.4, { ry });
          S.d.box(trim, mx, gh + h, mz, th + 0.5, 0.35, L + 0.4, { ry });
          if (o.crenels !== false) {
            const k = Math.floor(L / 1.6);
            for (let j = 0; j < k; j++) { const t = (j + 0.5) / k; const px = prev.x + (x - prev.x) * t, pz = prev.z + (z - prev.z) * t; for (const s of [-1, 1]) { const [ox, oz] = rot2(s * (th / 2 - 0.25), 0, ry); S.inst.add(o.crenel ?? crenelProto(trim, 0.85, 0.85, 0.5), px + ox, gh + h + 0.35, pz + oz, ry + Math.PI / 2); } }
          }
        }
        S.col.box(mx, mz, th / 2, L / 2 + 0.2, ry, gl - 3, gh + h, false);
      }
      if (i > 0 && i < n && i % (o.towerEvery ?? 3) === 0 && o.towers !== false) (o.tower || defaultWallTower)(S, x, z, g, a);
      prev = p; pts.push(p);
    }
  }
  // gates
  for (const a of S.roads) (o.gate || defaultGate)(S, a, r, h, th);
}

export function defaultWallTower(S, x, z, g, a) { squareTower(S, x, z, 5.2, 11, { y: g, ry: a, windows: false }); }
export function defaultGate(S, a, r, h, th) {
  const [x, z] = polar(r, a); const g = S.gy(x, z);
  const gw = 17; // total gap
  for (const s of [-1, 1]) { const [tx, tz] = rot2(s * (gw / 2 + 2.6), 0, a); const gx = x + tx, gz = z + tz; squareTower(S, gx, gz, 5.4, h + 6, { y: S.gy(gx, gz), ry: a, roof: S.style.gateRoof }); }
  S.b.archWall(S.M.wall, x, g + 0.0, z, gw, h + 4.5, th + 1, gw - 4, h + 1.8, { ry: a + Math.PI / 2 * 0, seg: 12 });
  // arch jambs between the gate towers (the towers carry their own colliders)
  for (const s of [-1, 1]) { const [jx, jz] = rot2(s * (gw / 2 - 1), 0, a); colBox(S, x + jx, z + jz, 2, th + 1, a, g - 1, g + h + 4.5, false); }
  // banners on gate
  for (const s of [-1, 1]) { const [bx, bz] = rot2(s * 4.5, -(th / 2 + 0.6), a); banner(S, x + bx, g + h + 3.6, z + bz, a, 1.6, 4.5); }
  const [ix, iz] = polar(r - 6, a);
  S.gates.push({ x: ix, z: iz, a });
}
