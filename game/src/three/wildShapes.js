// What stands about in the wilds, modelled as weather leaves it: split boulders, sheared ice, banded rock spires, fallen
// trunks with furrowed bark and torn ends, dead trees. realmLandmarks.js says where each goes; sizes keep to its plans.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, z, s) => { let v = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683) ^ Math.imul(s | 0, 1274126177); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
/** Value noise, -1 to 1. */
function noise(x, y, z, s) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = step(0, 1, x - i), g = step(0, 1, y - j), h = step(0, 1, z - k); let v = 0;
  for (let n = 0; n < 8; n++) { const a = n & 1, b = n >> 1 & 1, c = n >> 2; v += hash(i + a, j + b, k + c, s) * (a ? f : 1 - f) * (b ? g : 1 - g) * (c ? h : 1 - h); }
  return v * 2 - 1;
}
const crease = (x, y, z, s) => 1 - Math.abs(noise(x, y, z, s));
const dice = (seed) => { let n = 0; return () => hash(++n, 7, 13, seed); };
const paint = (g, fn) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), i), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };

/**
 * A mass split along joint planes, worn round at the breaks. size: half extents. split: how many planes; wear: how round.
 * sheet: how strongly it is laid in beds; flat: height above which it is broken off level.
 */
export function boulderGeometry(seed, { size = [1, .75, .9], detail = 14, split = 11, wear = .07, rough = .05, sheet = 0, flat = 9 } = {}) {
  const r = dice(seed), planes = []; for (let i = 0; i < split; i++) { const y = 1 - 2 * (i + .5) / split, a = i * 2.39996 + r() * 1.1, q = Math.sqrt(1 - y * y); planes.push([Math.cos(a) * q, y + (r() - .5) * .3, Math.sin(a) * q, .66 + .3 * r()]); }
  for (const p of planes) { const l = Math.hypot(p[0], p[1], p[2]); p[0] /= l; p[1] /= l; p[2] /= l; }
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let sum = Math.exp(-1.02 / wear);
    for (const q of planes) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > .08) sum += Math.exp(-q[3] / d / wear); }
    let k = -Math.log(sum) * wear; const X = x * k, Y = y * k, Z = z * k;
    k += rough * (noise(X * 2.3, Y * 2.3, Z * 2.3, seed) + .6 * noise(X * 5.7, Y * 5.7, Z * 5.7, seed + 1) + .3 * noise(X * 13, Y * 13, Z * 13, seed + 2)) - rough * 1.6 * step(.86, 1, crease(X * 1.7, Y * 1.7, Z * 1.7, seed + 3));
    if (sheet) k += sheet * (noise(3, Y * 9 + .8 * noise(X * 2, 0, Z * 2, seed + 4), 5, seed + 5)) * (1 - Math.abs(y));
    let h = y * k * size[1]; if (h > flat) h = flat + (h - flat) * .08; p.setXYZ(i, x * k * size[0], h, z * k * size[2]);
  }
  g.computeVertexNormals(); return g;
}

const DEEP = [.3, .62, .82], PALE = [.78, .93, 1], WHITE = [1.12, 1.16, 1.2];
/** Ice: blue where it is dense and freshly sheared, white where air and snow are in it. foot: the height its middle stands at. */
export function iceGeometry(seed, { size, flat = 9, foot = 0, sheet = .035 } = {}) {
  const g = boulderGeometry(seed, { size, detail: 18, split: 13, wear: .035, rough: .035, sheet, flat }); if (foot) g.translate(0, foot, 0);
  const reach = Math.max(...size);
  return paint(g, (x, y, z, _nx, ny) => {
    const u = x / reach * 2, v = (y - foot) / reach * 2, w = z / reach * 2, band = noise(2, v * 5 + noise(u, v, w, seed) * .7, 4, seed + 9), dense = clamp(.5 + .55 * noise(u * 1.4, v * 1.4, w * 1.4, seed + 8) + .3 * band - ny * .25), snow = step(.25, .8, ny + .25 * noise(u * 4, v * 4, w * 4, seed + 6));
    return [0, 1, 2].map((q) => mix(mix(PALE[q], DEEP[q], dense), WHITE[q], snow));
  });
}

/** A spire of bedded rock in a box of one metre by one: hard beds stand proud, soft ones are eaten back, a cap rock keeps the rain off. */
export function spireGeometry(seed) {
  const r = dice(seed), rows = 72, cols = 40, beds = [], P = [], I = [], C = [], tone = [[1.02, .98, .95], [1.18, 1.1, 1.02], [.8, .74, .72], [1.05, .9, .82]]; let at = 0; while (at < 1) { const t = .018 + .055 * r() ** 1.5; beds.push([at, at + t, r(), tone[Math.floor(r() * 4)]]); at += t; }
  const cap = .9 + .02 * r(), lean = (r() - .5) * .2, turn = r() * TAU, waist = [.3 + .3 * r(), .62 + .16 * r()];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const y = j / rows, a = (i % cols) / cols * TAU, X = Math.cos(a), Z = Math.sin(a), sag = clamp(y + .012 * noise(X * 1.3, 1, Z * 1.3, seed), 0, .9999); const bed = beds.find((b) => sag < b[1]) ?? beds.at(-1), into = (sag - bed[0]) / (bed[1] - bed[0]);
    let q = mix(.62, .33, y ** .75) + .16 * (1 - y) ** 6; for (const w of waist) q -= .055 * Math.exp(-(((y - w) / .045) ** 2)); q += (bed[2] - .5) * .1 * step(0, .16, into) * step(1, .84, into);
    q *= 1 + .16 * noise(X * 1.6, y * 4, Z * 1.6, seed + 1) + .07 * noise(X * 4, y * 13, Z * 4, seed + 2) + .035 * noise(X * 9, y * 34, Z * 9, seed + 3) - .13 * step(.8, 1, crease(X * 2.2, y * 1.1, Z * 2.2, seed + 4));
    if (y > cap) q = (.5 + .06 * noise(X * 1.5, 3, Z * 1.5, seed + 5) + .03 * noise(X * 5, y * 20, Z * 5, seed + 6)) * (1 - step(.965, 1.03, y) * .8);
    const s = y * y * lean; P.push(X * q + Math.cos(turn) * s, y + (y > .99 ? .012 * noise(X * 3, 0, Z * 3, seed) : 0), Z * q + Math.sin(turn) * s); const shade = .88 + .2 * noise(X * 3, y * 22, Z * 3, seed + 7); C.push(...(y > cap ? [1.2, 1.12, 1.04] : bed[3]).map((v) => v * shade));
  }
  const w = cols + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * w + i; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
  const top = P.length / 3, last = rows * w; let mx = 0, mz = 0; for (let i = 0; i < cols; i++) { mx += P[(last + i) * 3] / cols; mz += P[(last + i) * 3 + 2] / cols; } P.push(mx, 1.012, mz); C.push(1.2, 1.12, 1.04); for (let i = 0; i < cols; i++) I.push(last + i, top, last + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); seam(g, cols, rows); return g;
}
/** The first and last column of a turned grid are one edge: they share their normal. */
function seam(g, cols, rows, from = 0) { const n = g.attributes.normal, w = cols + 1, v = new THREE.Vector3(), u = new THREE.Vector3(); for (let j = 0; j <= rows; j++) { const a = from + j * w, b = a + cols; v.fromBufferAttribute(n, a).add(u.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }

/** One round of bark: rows of points along `line`, furrowed, its far end torn into splinters. */
function bark({ line, radius, cols, seed, flip = false, furrow = 1, torn = [0, 0], colour, tile = 1 }) {
  const rows = line.length - 1, P = [], C = [], U = [], I = [], up = new THREE.Vector3(), side = new THREE.Vector3(), other = new THREE.Vector3(), way = new THREE.Vector3(); let run = 0;
  for (let j = 0; j <= rows; j++) {
    way.copy(line[Math.min(rows, j + 1)]).sub(line[Math.max(0, j - 1)]).normalize(); up.set(Math.abs(way.y) > .8 ? 1 : 0, Math.abs(way.y) > .8 ? 0 : 1, 0); side.crossVectors(up, way).normalize(); other.crossVectors(way, side); if (j) run += line[j].distanceTo(line[j - 1]); const R = radius(j / rows);
    for (let i = 0; i <= cols; i++) {
      const u = (i % cols) / cols, a = u * TAU, X = Math.cos(a), Y = Math.sin(a), t = run / Math.max(R, .05);
      // Plates of bark: ridges run along the trunk, part and join, and break across now and then.
      const wander = .5 * noise(X * 1.4, t * .45, Y * 1.4, seed), plates = crease((u + wander * .09) * Math.max(8, Math.round(cols / 3.2)), t * .55, 1, seed + 1), ridge = step(.25, .8, plates) * (1 - .5 * step(.88, 1, crease(X * 3, t * 1.7, Y * 3, seed + 2)));
      const q = R * (1 + furrow * (.13 * ridge - .08) + .07 * noise(X * 1.2, t * .5, Y * 1.2, seed + 3)), end = j === 0 ? -torn[0] : j === rows ? torn[1] : 0, tear = end ? end * R * (.25 + .75 * hash(i % cols, 3, j, seed)) * (hash(i % cols, 5, j, seed) > .4 ? 1 : .35) : 0;
      const k = line[j]; P.push(k.x + (side.x * X + other.x * Y) * q + way.x * tear, k.y + (side.y * X + other.y * Y) * q + way.y * tear, k.z + (side.z * X + other.z * Y) * q + way.z * tear);
      U.push(run * .45 * tile, i / cols * Math.max(1, Math.round(R * 4 * tile))); C.push(...colour(ridge, side.y * X + other.y * Y, X, t, Y));
    }
  }
  const w = cols + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * w + i; if (flip) I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); else I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); seam(g, cols, rows); return g;
}
/** The broken face at an end of a trunk: rings of the year, checks running out from the heart. */
function face(bole, cols, row, out, seed, wood) {
  const p = bole.attributes.position, w = cols + 1, rim = Array.from({ length: cols }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, row * w + i)), mid = rim.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(cols), P = [], C = [], U = [], I = [], rings = 9, v = new THREE.Vector3(), R = rim[0].distanceTo(mid);
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= cols; i++) { const t = 1 - j / rings, a = i % cols; v.copy(mid).lerp(rim[a], t); const plane = v.clone().sub(mid).dot(out); v.addScaledVector(out, -plane * step(1, .8, t) * .8 - R * .1 * step(1, .9, t) + R * .05 * noise(a * .5, t * 6, 1, seed)); P.push(v.x, v.y, v.z); U.push(.5 + .02 * t, .5); const s = (.8 + .25 * Math.sin(t * 46) + .2 * noise(a * 1.7, t * 2, 2, seed)) * mix(.55, 1, step(.0, .25, t)) * mix(1, .5, step(.93, 1, t)); C.push(wood[0] * s, wood[1] * s, wood[2] * s); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < cols; i++) { const k = j * w + i; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const a = new THREE.Vector3(P[0], P[1], P[2]), b = new THREE.Vector3(P[3], P[4], P[5]).sub(a), c = new THREE.Vector3(...P.slice(w * 3, w * 3 + 3)).sub(a); if (c.cross(b).dot(out) < 0) { for (let k = 0; k < I.length; k += 3) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]]; g.setIndex(I); }
  g.computeVertexNormals(); return g;
}

export const BARKS = {
  mossy: { bark: [.25, .195, .14], moss: [.085, .17, .035], wood: [.62, .46, .29] }, bleached: { bark: [.62, .57, .49], moss: null, wood: [.74, .66, .54] },
  grey: { bark: [.4, .36, .31], moss: [.15, .22, .07], wood: [.56, .46, .33] }, burnt: { bark: [.085, .075, .07], moss: null, wood: [.2, .13, .085] },
};
const colourOf = (kind, seed, dark = 1) => (ridge, high, X, t, Y) => { const k = (.38 + .8 * ridge + .22 * noise(X * 2, t, Y * 2, seed + 11)) * dark, m = kind.moss ? step(.15, .75, high * .7 + .55 * noise(X * 1.6, t * .8, Y * 1.6, seed + 12)) * .85 : 0; return kind.bark.map((v, q) => mix(v * k, (kind.moss?.[q] ?? 0) * (.75 + .5 * noise(X * 7, t * 5, Y * 7, seed + 13)), m)); };

/**
 * A fallen trunk along X, `length` long, lying on y = 0, `radius` thick. hollow: open from end to end.
 * centred: its middle is at y = 0; else it has sunk in until its middle is `bed` radii up.
 */
export function trunkGeometry(seed, length, radius, { hollow = false, kind = 'mossy', centred = false, limbs = 5, furrow = 1, bed = .78 } = {}) {
  const K = BARKS[kind], r = dice(seed), cols = radius > 1 ? 72 : 48, rows = Math.min(90, Math.max(18, Math.round(length / radius * 2.2))), lift = centred ? 0 : radius * bed, bend = noise(seed, 1, 2, 5) * radius * .5;
  const line = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return new THREE.Vector3((t - .5) * length, lift + radius * .06 * Math.sin(t * 5 + seed), bend * Math.sin(t * Math.PI) + radius * .12 * noise(t * 4, seed, 1, 6)); });
  const thick = (t) => radius * (1.12 - .26 * t + .22 * (1 - t) ** 8 + .05 * noise(t * 7, seed, 3, 7)), parts = [bark({ line, radius: thick, cols, seed, torn: [.35, hollow ? .5 : .7], colour: colourOf(K, seed), furrow })];
  if (hollow) {
    parts.push(bark({ line, radius: (t) => thick(t) * .84, cols, seed: seed + 50, flip: true, furrow: .5, torn: [.1, .2], colour: colourOf({ bark: K.wood.map((v) => v * .45), moss: null }, seed + 50, .8) }));
    // The wall of the trunk seen end on, rotten wood between bark and bore.
    for (const [row, flip] of [[0, false], [rows, true]]) { const P = [], C = [], U = [], I = [], w = cols + 1, v = new THREE.Vector3(); for (let i = 0; i <= cols; i++) for (const part of parts.slice(0, 2)) { v.fromBufferAttribute(part.attributes.position, row * w + i); P.push(v.x, v.y, v.z); U.push(.5, .5); C.push(...K.wood.map((q) => q * (.45 + .4 * hash(i % cols, 1, row, seed)))); } for (let i = 0; i < cols; i++) { const k = i * 2; if (flip) I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); parts.push(g); }
  } else { const bole = parts[0]; parts.push(face(bole, cols, 0, new THREE.Vector3(-1, 0, 0), seed, K.wood), face(bole, cols, rows, new THREE.Vector3(1, 0, 0), seed + 1, K.wood)); }
  for (let n = 0; n < limbs; n++) {
    const t = .3 + .62 * (n + r() * .6) / limbs, a = (r() - .5) * 2.6, from = line[Math.round(t * rows)], R = thick(t), q = R * (.16 + .16 * r()), L = R * (1.1 + 1.6 * r()), way = new THREE.Vector3(.5 + .4 * r(), Math.cos(a), Math.sin(a)).normalize(), bent = [0, .25, .5, .75, 1].map((k) => from.clone().addScaledVector(way, R * .7 + L * k).add(new THREE.Vector3(L * .12 * k * k, L * .1 * k * k, 0)));
    const limb = bark({ line: bent, radius: (k) => q * (1.45 - .75 * Math.sqrt(k)), cols: 14, seed: seed + 70 + n, torn: [0, 1.1], colour: colourOf(K, seed + n), furrow: .7 }); parts.push(limb, face(limb, 14, 4, way.clone(), seed + 90 + n, K.wood));
  }
  return finish(parts);
}

/** A dead tree still standing: roots spread at its foot, limbs broken short, the top snapped off. */
export function deadTreeGeometry(seed, height, radius, { kind = 'grey', limbs = 7, spread = 1.6 } = {}) {
  const K = BARKS[kind], r = dice(seed), rows = 40, cols = 36, lean = (r() - .5) * .16, turn = r() * TAU, sway = (t) => new THREE.Vector3(Math.cos(turn) * lean * height * t + radius * .9 * noise(t * 3, seed, 1, 4), height * t - .5, Math.sin(turn) * lean * height * t + radius * .9 * noise(t * 3, seed, 9, 4));
  const line = Array.from({ length: rows + 1 }, (_, i) => sway(i / rows)), thick = (t) => radius * (1 - .62 * t ** .8 + .08 * noise(t * 8, seed, 2, 7)), bole = bark({ line, radius: thick, cols, seed, torn: [0, 2.4], colour: colourOf(K, seed) }), p = bole.attributes.position, fins = 5 + Math.floor(r() * 3), phase = r() * TAU;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5, x = p.getX(i), z = p.getZ(i), foot = Math.exp(-y / (radius * 1.5)), a = Math.atan2(z, x), k = 1 + foot * (spread - 1) * (.35 + 1.5 * Math.max(0, Math.cos(a * fins + phase)) ** 1.6); p.setXYZ(i, x * k, p.getY(i), z * k); }
  bole.computeVertexNormals(); seam(bole, cols, rows); const parts = [bole, face(bole, cols, rows, new THREE.Vector3(0, 1, 0), seed, K.wood)];
  for (let n = 0; n < limbs; n++) {
    const t = .34 + .58 * (n + r() * .7) / limbs, a = n * 2.4 + r(), from = sway(t), R = thick(t), L = height * (.1 + .2 * r()) * (1.2 - t * .6), rise = .25 + .5 * r(), way = new THREE.Vector3(Math.cos(a), rise, Math.sin(a)).normalize(), bent = Array.from({ length: 9 }, (_, k) => { const s = k / 8; return from.clone().addScaledVector(way, R * .5 + L * s).add(new THREE.Vector3(noise(s * 3, n, 1, seed) * L * .12, noise(s * 3, n, 2, seed) * L * .12 + L * .1 * s * s, noise(s * 3, n, 3, seed) * L * .12)); });
    parts.push(bark({ line: bent, radius: (k) => R * (.42 - .3 * k) + .012, cols: 10, seed: seed + 30 + n, torn: [0, 2], colour: colourOf(K, seed + n), furrow: .6 }));
    if (r() > .35) { const s = bent[5], b2 = way.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), r() > .5 ? .8 : -.8), twig = [0, .33, .66, 1].map((k) => s.clone().addScaledVector(b2, L * .4 * k)); parts.push(bark({ line: twig, radius: (k) => R * (.17 - .13 * k) + .008, cols: 7, seed: seed + 60 + n, torn: [0, 1], colour: colourOf(K, seed + n), furrow: .4 })); }
  }
  return finish(parts);
}
function finish(parts) { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); g.computeBoundingSphere(); return g; }

/** Everything the landmarks need, by name (tools/world/wild-shapes.mjs bakes it; the game reads wildKit.js). */
export const SHAPES = {
  serac: () => [1, 2, 3].map((n) => iceGeometry(90 + n, { size: [.56, .56, .54], foot: .36 })), iceblock: () => [1, 2].map((n) => iceGeometry(60 + n, { size: [.95, .95, 1.05] })),
  berg: () => [iceGeometry(21, { size: [.95, 1.1, 1.2] }), iceGeometry(22, { size: [1.15, .8, 1.25], flat: .3 }), iceGeometry(23, { size: [1.05, 1, .95] })],
  spires: () => [1, 2, 3].map(spireGeometry), logs: () => [trunkGeometry(11, 16, .75), trunkGeometry(12, 12, .6), trunkGeometry(13, 20, .95)],
  drift: () => [trunkGeometry(5, 4.2, .34, { kind: 'bleached', centred: true, limbs: 3, furrow: .7 })], dead: () => [deadTreeGeometry(6622, 11.5, .62), deadTreeGeometry(17, 9.5, .55)],
  burnt: () => [5, 6, 7].map((n) => deadTreeGeometry(n, 8 + n % 3 * 1.6, .36, { kind: 'burnt', limbs: 6, spread: 1.35 })),
  boulders: () => [boulderGeometry(1311, { size: [1, .7, .85], detail: 12 }), boulderGeometry(1312, { size: [1.15, .6, .92], detail: 12, split: 9 }), boulderGeometry(1313, { size: [1, .75, .9], detail: 7 })],
  hollow: () => [trunkGeometry(90, 14, 1.75, { hollow: true, limbs: 3 })], bridge: () => [trunkGeometry(77, 16, .9, { limbs: 0, bed: .92 })],
};

/** Shapes to bytes: a header, then for each shape positions (16 bit), normals (8), colours (8, square root), UVs and indices. */
export function packShapes(all) {
  const head = {}, blocks = []; let at = 0; const put = (view) => { const from = at; blocks.push([from, view]); at += Math.ceil(view.byteLength / 4) * 4; return from; };
  for (const [name, list] of Object.entries(all)) head[name] = list.map((g) => {
    const { position: p, normal: n, color: c, uv } = g.attributes; g.computeBoundingBox(); const lo = g.boundingBox.min.toArray(), span = g.boundingBox.getSize(new THREE.Vector3()).toArray();
    const P = Uint16Array.from(p.array, (v, i) => Math.round((v - lo[i % 3]) / span[i % 3] * 65535)), N = Int8Array.from(n.array, (v) => Math.round(clamp(v, -1, 1) * 127)), C = c && Uint8Array.from(c.array, (v) => Math.round(Math.sqrt(clamp(v / 1.5)) * 255));
    return { n: p.count, lo, span, p: put(P), N: put(N), c: C ? put(C) : -1, uv: uv ? put(Float32Array.from(uv.array, (v) => Math.round(v * 512) / 512)) : -1, i: put(new Uint16Array(g.index.array)), t: g.index.count };
  });
  const text = new TextEncoder().encode(JSON.stringify(head)), start = 4 + Math.ceil(text.length / 4) * 4, out = new Uint8Array(start + at).fill(32, 4, start); new DataView(out.buffer).setUint32(0, start - 4, true); out.set(text, 4);
  for (const [from, view] of blocks) out.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength), start + from); return out;
}
