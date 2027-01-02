// The things a boss puts down to be broken: wardstone, seed pod, egg sac, pact anchor, sentry node, signal post. Each is a
// small built object with a lit core, never a shrunken creature, so what to hit reads at a glance. Two draw
// calls. actors.js skips the creature GLB for an actor whose public state carries `prop`; the runtime calls
// propFrame() instead of creatureFrame()'s body work.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, grained, throughPosition } from '../stuff.js';
import { weathered } from '../weathering.js';
import { bindFlash } from '../hit-flash.js';

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const around = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i));
const V = (x, y, z) => new Vector3(x, y, z);
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const soft = (t) => t * t * (3 - 2 * t);
function noise(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = soft(x - a), v = soft(y - b), w = soft(z - c), mix = (p, q, t) => p + (q - p) * t;
  return mix(mix(mix(hash(a, b, c), hash(a + 1, b, c), u), mix(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v), mix(mix(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), mix(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w);
}
/** One point per place, so a surface that is pushed about stays closed. */
function welded(g) {
  const p = g.attributes.position, seen = new Map(), to = new Uint32Array(p.count), P = [], Q = 4096;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = (Math.round(x * Q) + 32768) * 4294967296 + (Math.round(y * Q) + 32768) * 65536 + Math.round(z * Q) + 32768;
    let k = seen.get(key); if (k === undefined) { seen.set(key, k = P.length / 3); P.push(x, y, z); } to[i] = k;
  }
  const src = g.index, n = src ? src.count : p.count, I = [];
  for (let i = 0; i < n; i += 3) { const q = to[src ? src.getX(i) : i], r = to[src ? src.getX(i + 1) : i + 1], t = to[src ? src.getX(i + 2) : i + 2]; if (q !== r && r !== t && t !== q) I.push(q, r, t); }
  const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); out.setIndex(I); out.computeVertexNormals(); return out;
}
/** Worn by hand and weather: pushed in and out along its own surface, darker where it was pushed in. */
function worn(source, { amp = .05, size = 3, fine = .35, tint = 1, seed = 0, shape } = {}) {
  const g = welded(source);
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = V(0, 0, 0), push = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = noise(v.x * size + seed, v.y * size, v.z * size) - .5 + fine * (noise(v.x * size * 3.7, v.y * size * 3.7 + seed, v.z * size * 3.7) - .5);
    v.addScaledVector(push.fromBufferAttribute(n, i), k * amp * 2); shape?.(v); p.setXYZ(i, v.x, v.y, v.z);
    const shade = tint * Math.max(.45, Math.min(1.25, .92 + k * .9)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = shade;
  }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
/** A stem, root, strand or hook through `points`, thick by `radius(t)`. */
function limb(points, radius, { along = 24, sides = 8, tint = 1, ridge = 0 } = {}) {
  const curve = new CatmullRomCurve3(points.map((q) => V(...q))), frames = curve.computeFrenetFrames(along), P = [], C = [], I = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along, o = curve.getPoint(t), r = radius(t);
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2, k = r * (1 + ridge * Math.sin(a * 3 + t * 9)), d = frames.normals[i].clone().multiplyScalar(Math.cos(a) * k).addScaledVector(frames.binormals[i], Math.sin(a) * k).add(o);
      P.push(d.x, d.y, d.z); const s = tint * (.86 + .22 * noise(d.x * 14, d.y * 14, d.z * 14)); C.push(s, s, s);
      if (i < along) { const p = i * sides + j, q = i * sides + (j + 1) % sides; I.push(p, q, p + sides, q, q + sides, p + sides); }
    }
  }
  for (const end of [0, along]) { const o = curve.getPoint(end / along), k = P.length / 3; P.push(o.x, o.y, o.z); C.push(tint, tint, tint); for (let j = 0; j < sides; j++) { const p = end * sides + j, q = end * sides + (j + 1) % sides; end ? I.push(p, q, k) : I.push(q, p, k); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const turned = (profile, seg = 32) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), seg);
/** A thick leaf from a point low on the axis, bulging out and closing over the top; `open` parts it from the next. */
function sepal(turn, { height, bulge, width, open }) {
  const P = [], I = [], nu = 12, nv = 22;
  for (const inner of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = j / nv, u = i / nu * 2 - 1, half = width * Math.sin(Math.PI * Math.min(1, v * .94 + .06)) ** .6, a = turn + u * half + .35 * v;
    const r = bulge * Math.sin(Math.PI * (.08 + .86 * v)) ** .75 + open * v * v + .05 * (1 - u * u) - inner * .045 + .02 * Math.cos(u * 3.1) - .05 * Math.abs(u) ** 6;
    P.push(Math.cos(a) * r, .06 + v * height, Math.sin(a) * r);
  }
  const row = nu + 1, one = row * (nv + 1);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * row + i; I.push(p, p + row, p + 1, p + 1, p + row, p + row + 1, one + p, one + p + 1, one + p + row, one + p + 1, one + p + row + 1, one + p + row); }
  for (let j = 0; j < nv; j++) for (const i of [0, nu]) { const p = j * row + i, q = p + row; i ? I.push(p, q, one + p, q, one + q, one + p) : I.push(p, one + p, q, q, one + p, one + q); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const rubble = (n, ring, size, seed) => around(n, (a, i) => { const s = size * (.6 + .8 * hash(i, seed, 1)), r = ring * (.85 + .4 * hash(i, seed, 2)); return at(worn(new IcosahedronGeometry(s, 3).scale(1, .72, 1.2), { amp: s * .5, size: 2.2 / s, seed: i * 3.1 + seed, tint: .8 }), Math.cos(a + i) * r, s * .35, Math.sin(a + i) * r, .2 * i, a, 0); });

// The standing stone: a rough monolith, split at the shoulder. The runes are cut on both faces and lie on the stone.
const face = (y) => .235 - .035 * y;
const rune = (points, side) => limb(points.map(([x, y]) => [x * side, y, side * (face(y) + .012)]), (t) => .02 * Math.sin(Math.PI * (.12 + .76 * t)) + .006, { along: 14, sides: 6 });
const RUNES = [[[0, .5], [0, 1.2], [.01, 2.05]], [[-.2, .62], [0, .82], [.2, .62]], [[-.21, 1.02], [0, 1.22], [.2, 1.06], [0, .92]], [[-.18, 1.5], [0, 1.38], [.18, 1.54]], [[-.15, 1.92], [0, 1.76], [.15, 1.92]]];

/** Metres, standing on y = 0. `by`: the boss that puts it down. `solid` is the body, `lit` the part that glows and beats. `motion`: how the whole moves. */
const BUILD = {
  wardstone: { by: 'glacier-librarian', height: 2.7, body: '#7b818a', rough: .92, metal: 0, grain: [6, .02, .42], motion: 'still', make: () => ({
    solid: [worn(new CylinderGeometry(1, 1, 1, 48, 44, false).translate(0, .5, 0), { amp: .03, size: 3.4, fine: .5, shape: (v) => {
      const a = Math.atan2(v.z, v.x), y = v.y, k = Math.min(1, Math.hypot(v.x, v.z)), square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), box = 1 + (Math.min(square, 1.3) - 1) * .8;
      const half = (.47 - .1 * y) * (1 + .05 * Math.sin(y * 9)), top = 2.45 + .32 * v.x - .1 * v.z;
      v.set(Math.cos(a) * k * half * box, y * top, Math.sin(a) * k * (.25 - .085 * y) * box); } }),
      worn(new CylinderGeometry(.2, .3, .8, 20, 12).scale(1, 1, .7).rotateZ(.32).translate(-.82, .3, .12), { amp: .06, size: 4, seed: 4 }), worn(new CylinderGeometry(.13, .24, .55, 18, 9).rotateZ(-.4).rotateY(.8).translate(.78, .2, -.18), { amp: .05, size: 5, seed: 8 }), ...rubble(9, .72, .15, 3)],
    lit: [1, -1].flatMap((side) => RUNES.map((r) => rune(r, side))) }) },
  pod: { by: 'elder-graft-behemoth', height: 1.9, body: '#5f7239', rough: .6, metal: 0, grain: [11, .018, .4], fibre: 5, motion: 'breathe', make: () => ({
    solid: [...around(5, (a) => worn(sepal(a, { height: 1.72, bulge: .5, width: .56, open: .16 }), { amp: .018, size: 9 })), ...around(5, (a) => worn(sepal(a + .6, { height: .8, bulge: .58, width: .5, open: .3 }), { amp: .02, size: 8, tint: .72, seed: 5 })),
      ...around(8, (a, i) => { const r = 1 + .35 * hash(i, 1, 1), w = .35 * (hash(i, 2, 2) - .5); return limb([[Math.cos(a) * .2, .32, Math.sin(a) * .2], [Math.cos(a + w * .4) * .5, .2, Math.sin(a + w * .4) * .5], [Math.cos(a + w) * .75 * r, .06, Math.sin(a + w) * .75 * r], [Math.cos(a + w * 2.4) * r, -.08, Math.sin(a + w * 2.4) * r]], (t) => .085 * (1 - t * .86), { ridge: .16, tint: .62 }); })],
    lit: [worn(new SphereGeometry(.41, 32, 28).scale(1, 1.75, 1), { amp: .03, size: 5 }).translate(0, .93, 0)] }) },
  sac: { by: 'mother-of-vials', height: 1.5, body: '#d9d2bd', rough: .5, metal: 0, grain: [16, .006, .2], motion: 'breathe', make: () => ({
    solid: [...around(17, (a, i) => { const h = .5 + .55 * hash(i, 3, 3), r = .82 + .3 * hash(i, 4, 4), b = a + (hash(i, 5, 5) - .5) * 1.4; return limb([[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * .66, h * .55, Math.sin(a) * .66], [Math.cos((a + b) / 2) * .42, h + .22, Math.sin((a + b) / 2) * .42], [Math.cos(b + 2.4) * .28, h + .28, Math.sin(b + 2.4) * .28], [Math.cos(b + 3) * .72, h * .4, Math.sin(b + 3) * .72], [Math.cos(b + 3.1) * r, 0, Math.sin(b + 3.1) * r]], (t) => .008 + .014 * Math.abs(t * 2 - 1) ** 3, { along: 30, sides: 5 }); }),
      worn(turned([[0, .07], [.4, .1], [.72, .06], [.95, .012], [1.02, 0]], 40), { amp: .02, size: 7, tint: .86 })],
    lit: [[.45, 0, .6, 0], [.33, .39, .42, .1], [.31, -.34, .38, .22], [.3, .02, .34, -.42], [.27, .13, 1.06, .05], [.2, -.24, .92, -.16], [.19, .3, .84, -.24], [.17, -.1, .2, .56]].map(([r, x, y, z], i) => worn(new IcosahedronGeometry(r, 5).scale(1, 1.14, 1), { amp: r * .09, size: 2.4 / r, seed: i }).translate(x, y, z)) }) },
  anchor: { by: 'crimson-rite', height: 2.4, body: '#5b4348', rough: .5, metal: .85, grain: [17, .006, .45], motion: 'float', make: () => ({
    solid: [worn(turned([[0, .42], [.1, .46], [.135, .62], [.1, .86], [.078, 1.4], [.085, 1.84], [.13, 1.9], [.135, 2.02], [.08, 2.1], [0, 2.12]], 22), { amp: .008, size: 9 }), worn(new TorusGeometry(.17, .038, 14, 36), { amp: .008, size: 9 }).translate(0, 2.24, 0),
      limb([[-.56, 1.93, 0], [-.3, 1.97, 0], [.3, 1.97, 0], [.56, 1.93, 0]], (t) => .034 + .022 * Math.abs(t * 2 - 1) ** 6, { along: 28, sides: 12 }), ...[-1, 1].map((s) => new SphereGeometry(.072, 16, 12).translate(s * .58, 1.925, 0)).map((g) => worn(g, { amp: .006, size: 12 })),
      ...[-1, 1].flatMap((s) => [limb([[0, .5, 0], [s * .28, .5, 0], [s * .58, .68, 0], [s * .74, .98, 0], [s * .76, 1.28, 0]], (t) => .1 * (1 - t * .72), { along: 30, sides: 12 }),
        worn(new OctahedronGeometry(.2, 4).scale(.62, 1.35, .95), { amp: .012, size: 7, shape: (v) => { v.z *= 1 - .55 * Math.max(0, v.y / .27); } }).rotateZ(s * -.28).translate(s * .7, 1.06, 0)]),
      ...around(7, (a, i) => worn(new TorusGeometry(.066, .019, 10, 18).scale(1, 1.45, 1), { amp: .004, size: 12 }).rotateY(i % 2 * Math.PI / 2).rotateZ(.25 * Math.sin(i)).translate(.2 + .085 * i, 2.18 - .13 * i - .012 * i * i, .1 + .03 * i))],
    lit: [worn(new OctahedronGeometry(.17, 2).scale(.8, 1.7, .8), { amp: .01, size: 6 }).translate(0, 1.34, .05), ...[1, -1].map((s) => limb([[0, 1.74, s * .083], [.03, 1.62, s * .083], [-.02, 1.52, s * .084], [0, 1.04, s * .092], [.03, .92, s * .1], [0, .72, s * .13]], () => .011, { along: 26, sides: 5 })),
      limb(around(25, (a) => [Math.cos(a * 25 / 24) * .92, .05 + .006 * Math.sin(a * 5), Math.sin(a * 25 / 24) * .92]), () => .014, { along: 96, sides: 5 })] }) },
  sentry: { by: 'bulwark-prime', height: 1.9, body: '#7a7f86', rough: .4, metal: .85, grain: [19, .003, .28], motion: 'spin', make: () => ({
    solid: [...around(3, (a) => [limb([[Math.cos(a) * .2, 1.02, Math.sin(a) * .2], [Math.cos(a) * .5, .96, Math.sin(a) * .5], [Math.cos(a) * .58, .6, Math.sin(a) * .58]], (t) => .062 - .014 * t, { along: 16, sides: 12 }), limb([[Math.cos(a) * .57, .66, Math.sin(a) * .57], [Math.cos(a) * .62, .3, Math.sin(a) * .62], [Math.cos(a) * .74, .03, Math.sin(a) * .74]], (t) => .055 - .03 * t, { along: 14, sides: 12 }),
      worn(new SphereGeometry(.082, 18, 14), { amp: .004, size: 12 }).translate(Math.cos(a) * .575, .64, Math.sin(a) * .575), worn(turned([[0, 0], [.11, .004], [.12, .03], [.05, .075], [0, .08]], 20), { amp: .004, size: 12 }).translate(Math.cos(a) * .75, 0, Math.sin(a) * .75)]).flat(),
      worn(turned([[0, .86], [.12, .88], [.2, .94], [.235, 1.04], [.23, 1.1], [.17, 1.13], [.15, 1.18], [.26, 1.22], [.3, 1.27], [.31, 1.31], [.26, 1.33]], 40), { amp: .003, size: 10 }),
      worn(turned([[.27, 1.57], [.315, 1.59], [.32, 1.63], [.27, 1.7], [.16, 1.77], [.07, 1.8], [.045, 1.86], [.012, 1.95], [0, 1.96]], 40), { amp: .003, size: 10 }), ...around(6, (a) => limb([[Math.cos(a) * .28, 1.28, Math.sin(a) * .28], [Math.cos(a) * .33, 1.45, Math.sin(a) * .33], [Math.cos(a) * .28, 1.62, Math.sin(a) * .28]], () => .021, { along: 12, sides: 8 })),
      worn(turned([[.1, 0], [.13, .01], [.14, .16], [.115, .19], [.1, .16]], 28), { amp: .002, size: 10 }).rotateX(Math.PI / 2).translate(0, 1.45, .26)],
    lit: [worn(new SphereGeometry(.21, 32, 24), { amp: .012, size: 9 }).translate(0, 1.45, 0), worn(new SphereGeometry(.098, 24, 16).scale(1, 1, .5), { amp: .001, size: 9 }).translate(0, 1.45, .4), new TorusGeometry(.243, .009, 6, 48).rotateX(Math.PI / 2).translate(0, 1.07, 0)] }) },
  // A road signal with both arms jammed across each other: cast foot, iron post, two slotted arms, one lamp.
  signal: { by: 'final-schedule', height: 2.7, body: '#6f5a34', rough: .48, metal: .8, grain: [15, .005, .36], motion: 'still', make: () => ({
    solid: [worn(turned([[0, 0], [.46, .01], [.47, .07], [.34, .12], [.2, .2], [.12, .34], [.085, .5], [.07, 1.5], [.07, 2.12], [.11, 2.16], [.11, 2.24], [0, 2.26]], 28), { amp: .006, size: 9 }),
      ...[[.62, 1], [-.5, -1]].map(([tilt, s], i) => worn(new CylinderGeometry(.5, .5, 1, 24, 6).scale(.24, 1.05, .07).translate(0, .42, 0), { amp: .006, size: 8, seed: i * 5, tint: i ? .8 : 1.05, shape: (v) => { v.x *= .62 + .42 * Math.max(0, v.y); } }).rotateZ(-tilt * s * 1.5).translate(0, 1.86 - .06 * i, .1 * s)),
      ...around(3, (a) => limb([[Math.cos(a) * .1, .62, Math.sin(a) * .1], [Math.cos(a) * .3, .34, Math.sin(a) * .3], [Math.cos(a) * .58, .03, Math.sin(a) * .58]], (t) => .03 + .012 * t, { along: 16, sides: 10 })),
      worn(turned([[.15, 2.24], [.17, 2.27], [.15, 2.31], [.13, 2.33]], 26), { amp: .003, size: 10 }), worn(turned([[.19, 2.56], [.12, 2.62], [.04, 2.66], [.02, 2.72], [0, 2.73]], 26), { amp: .003, size: 10 }), ...around(4, (a) => limb([[Math.cos(a) * .14, 2.3, Math.sin(a) * .14], [Math.cos(a) * .16, 2.44, Math.sin(a) * .16], [Math.cos(a) * .15, 2.58, Math.sin(a) * .15]], () => .012, { along: 8, sides: 6 }))],
    lit: [worn(new SphereGeometry(.115, 24, 18).scale(1, 1.15, 1), { amp: .006, size: 9 }).translate(0, 2.44, 0), worn(new SphereGeometry(.05, 16, 12).scale(1, 1, .6), { amp: .001, size: 9 }).translate(0, 1.84, .2)] }) },
};
export const PROP_IDS = Object.freeze(Object.keys(BUILD));

const cache = new Map();   // the built geometry is tiny and shared for the life of the page
function geometry(kind) {
  let g = cache.get(kind);
  if (!g) {
    const merge = (list) => mergeGeometries(list.map((p) => {
      const n = p.index ? p.toNonIndexed() : p, out = new BufferGeometry(), count = n.attributes.position.count;
      for (const k of ['position', 'normal']) out.setAttribute(k, n.attributes[k]);
      out.setAttribute('color', n.attributes.color ?? new BufferAttribute(new Float32Array(count * 3).fill(1), 3)); return out;
    }));
    const parts = BUILD[kind].make();
    cache.set(kind, g = { solid: merge(parts.solid), lit: merge(parts.lit) });
  }
  return g;
}

/** Light held inside something: deep and veined where you look straight in, thin at the edge. */
function kindled(m) {
  m.onBeforeCompile = (shader) => {
    throughPosition(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float deep = saturate(dot(normalize(normal), normalize(vViewPosition))), vein = 1. - abs(pNoise(vPropP * 6.5) * 2. - 1.), cloud = pFbm(vPropP * 3.4 + 11.);
          totalEmissiveRadiance *= .16 + .95 * smoothstep(.74, .98, vein) + .85 * cloud * cloud * deep + .35 * pow(1. - deep, 3.); }`);
  };
  m.customProgramCacheKey = () => 'boss-prop-light'; return m;
}
/** Shape what a boss will put down while nothing is happening, so that the moment it does costs no frame. */
export async function propsAhead(bosses, idle) {
  for (const kind of PROP_IDS) if (bosses.includes(BUILD[kind].by) && !cache.has(kind)) { await new Promise((done) => idle(done)); geometry(kind); }
}
const live = new WeakMap();
/** Build the object an actor is. Unknown kinds become a wardstone, so a new one is never invisible. */
export function buildProp(kind, glow = '#ffffff', shadows = true) {
  const spec = BUILD[kind] ?? BUILD.wardstone, g = geometry(BUILD[kind] ? kind : 'wardstone'), group = new Group();
  const solid = new Mesh(g.solid, weathered(grained(new MeshStandardMaterial({ color: spec.body, vertexColors: true, roughness: spec.rough, metalness: spec.metal, transparent: true }), spec)));
  const lit = new Mesh(g.lit, kindled(new MeshStandardMaterial({ color: new Color(glow).multiplyScalar(.35), emissive: glow, vertexColors: true, emissiveIntensity: 1, roughness: .32, transparent: true })));
  solid.castShadow = solid.receiveShadow = shadows;
  // Nothing in the world is picked by ray through a creature; the sim owns targeting.
  solid.raycast = lit.raycast = () => {};
  group.add(solid, lit); group.name = `prop:${kind}`;
  return { group, solid, lit, spec, t: 0, k: 0, hurt: 0, hp: null, dispose() { group.removeFromParent(); solid.material.dispose(); lit.material.dispose(); } };
}
/** `glow`: the colour of its lit parts, asked for once. */
export function propFrame(actor, dt, env, glow) {
  let P = live.get(actor);
  if (!P) {
    P = buildProp(actor.prop, glow(), (env.quality?.name ?? 'high') !== 'low');
    // The object has its own size: the scale the actor carries belongs to the creature it stands in for.
    actor.root.scale.setScalar(1); actor.root.add(P.group); bindFlash(actor, P.group); actor.propHeight = P.spec.height; live.set(actor, P);
  }
  P.t += dt;
  const dead = actor.alive === false, fade = Math.max(0, actor.fade ?? 1);
  P.k = Math.max(0, Math.min(1, P.k + (dead ? -3.5 : 2.6) * dt));
  if (P.hp != null && actor.hp < P.hp) P.hurt = 1;
  P.hp = actor.hp; P.hurt = Math.max(0, P.hurt - dt * 4);
  const worn = 1 - Math.max(0, Math.min(1, actor.hp / (actor.mhp || 1))), beat = .5 + .5 * Math.sin(P.t * (2.4 + worn * 7));
  const rise = 1 - (1 - P.k) ** 3, over = dead ? 1 + (1 - P.k) * .25 : 1, breathe = P.spec.motion === 'breathe' ? 1 + (.03 + .05 * worn) * beat : 1;
  P.group.visible = actor.visible !== false && P.k > .01;
  P.group.scale.set(over * breathe * (1 + P.hurt * .07), Math.max(.02, rise) * (2 - breathe) * (1 - P.hurt * .05), over * breathe * (1 + P.hurt * .07));
  P.group.rotation.y = P.spec.motion === 'spin' ? P.t * .9 : P.spec.motion === 'float' ? P.t * .5 : 0;
  P.group.position.y = P.spec.motion === 'float' ? .16 + .1 * Math.sin(P.t * 1.7) : 0;
  P.lit.material.emissiveIntensity = .7 + .7 * beat + P.hurt * 1.4 + (dead ? 1.2 : 0);
  P.solid.material.opacity = P.lit.material.opacity = fade * Math.min(1, P.k * 2.5);
}
export function dropProp(actor) { const P = live.get(actor); if (P) { P.dispose(); live.delete(actor); } }
