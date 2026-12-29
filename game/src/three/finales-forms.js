// The fifteen finales, one per element: what stands over the ground when a technique is cast from the fifth slot.
// Each is one big solid thing with a motion of its own. `parts` names the pieces (geometry, how many, how finished);
// `pose` puts every piece where it belongs at one moment. Metres, for a footprint five metres in radius; +z is away from the caster.
//   s.t   seconds since the strike (below zero while it is still coming down)   s.g  0..1 how far the cast is charged
//   s.b   seconds since the last beat   s.n  which beat (0 the strike)          s.k  1..0 right after an answering beat
//   s.one there are no answering beats  s.last the last beat is done
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const { sin, cos, abs, min, max, PI } = Math, TAU = PI * 2;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v) => min(1, max(0, v));
/** 0 before, past 1 and back to it after `d` seconds: how a solid comes up out of the ground. */
const pop = (t, d) => { const k = clamp(t / d) - 1; return k <= -1 ? 0 : 1 + 2.4 * k * k * k + 1.4 * k * k; };
const out = (t, d) => 1 - (1 - clamp(t / d)) ** 3;
const fall = (t, d) => clamp((t + d) / d) ** 2.2;   // 0 when it starts to come down, 1 as it lands at t = 0
const hash = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lump = (x, y, z) => sin(x * 2.1 + y * 1.3) * cos(z * 2.4 - y * .7) * .5 + sin(x * 4.7 - z * 3.9 + y * 5.1) * .28;

// ---- drawing -------------------------------------------------------------------------------------
function join(...parts) {
  const flat = parts.flat().map((q) => { const n = q.index ? q.toNonIndexed() : q; if (n !== q) q.dispose(); for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  const g = mergeGeometries(flat); flat.forEach((q) => q.dispose()); return g;
}
/** A bent, tapering limb: `radii` along `points`. `flat` squashes it sideways. */
function limb(points, radii, seg = 10, sides = 7, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q))), g = new THREE.TubeGeometry(curve, seg, 1, sides), p = g.attributes.position, c = V(0, 0), v = V(0, 0);
  for (let i = 0; i <= seg; i++) { const t = i / seg, f = t * (radii.length - 1), k = min(radii.length - 2, Math.floor(f)), r = radii[k] + (radii[k + 1] - radii[k]) * (f - k); curve.getPointAt(t, c);
    for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(r); v.z *= flat; v.add(c); p.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
const lathe = (profile, seg) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
/** A plate with its edges eased, lying in x, y and as thick as `depth`. */
const plate = (shape, depth, bevel = .04, curve = 6) => new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curve }).translate(0, 0, bevel - depth / 2);
const outline = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
const circle = (r, n, a0 = 0, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + sin(a0 + i / n * TAU) * r, y + cos(a0 + i / n * TAU) * r]);
/** Hard faces: every triangle keeps its own normal. */
const cut = (g) => { const f = g.index ? g.toNonIndexed() : g; if (f !== g) g.dispose(); f.computeVertexNormals(); return f; };

const fang = () => { // a tooth of the ground: broken rock, thick at the root, bent forward at the tip
  const g = limb([[0, 0, 0], [0, .3, -.1], [0, .6, -.06], [0, .85, .08], [0, 1, .24]], [.3, .27, .2, .1, .006], 9, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .5 * lump(x * 3 + 2, y * 4, z * 3); p.setXYZ(i, x * k, y + .05 * lump(z * 5, x * 5, y * 6), z * k); } return cut(g);
};
const flame = () => { // tongues of fire twisted together, wide at the belly and torn at the tips
  const tongue = (h, lean, a, r) => limb([[0, 0, 0], [lean * .35, h * .22, lean * .2], [-lean * .3, h * .5, -lean * .25], [lean * .5, h * .78, lean * .1], [lean * .15, h, lean * .4]], [r * .62, r, r * .78, r * .36, .004], 13, 7, .72).rotateY(a);
  return join(tongue(1, .1, 0, .17), tongue(.78, .22, 2.1, .13).translate(.05, 0, .05), tongue(.7, .24, 4.2, .125).translate(-.06, 0, .02), tongue(.5, .3, 5.5, .1).translate(.02, 0, -.07), tongue(.42, .34, 1.1, .09));
};
const bolt = () => { // a stroke of lightning: hard elbows, thick at the sky and a point on the ground, with three forks
  const run = (pts, w0, w1) => pts.slice(1).map((b, i) => { const a = pts[i], d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = pts.length - 1, l = d.length(), g = new THREE.CylinderGeometry(w1 + (w0 - w1) * (i + 1) / n, w1 + (w0 - w1) * i / n + .002, l * 1.06, 4, 1); return cut(g).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); });
  return join(run([[0, 0, 0], [.06, .14, .02], [-.04, .27, -.03], [.1, .43, .03], [-.03, .56, .02], [.08, .74, -.04], [-.02, 1, 0]], .05, .012), run([[-.04, .27, -.03], [-.16, .2, .02], [-.15, .1, .06], [-.24, 0, .04]].reverse(), .02, .003), run([[.1, .43, .03], [.22, .33, -.03], [.2, .2, -.05], [.3, .06, -.09]].reverse(), .022, .003), run([[-.03, .56, .02], [-.15, .47, .08], [-.17, .36, .16]].reverse(), .02, .004));
};
const cloud = () => join([[0, 0, 0, 1], [.95, -.06, .2, .72], [-.9, .02, -.15, .78], [.35, .1, .85, .7], [-.4, .04, .8, .62], [.3, 0, -.85, .68], [-.55, .2, -.7, .5], [1.45, -.05, -.25, .42], [-1.4, -.04, .4, .44]].map(([x, y, z, r], i) => { const g = new THREE.IcosahedronGeometry(1, 2); for (const k of ['uv', 'normal']) g.deleteAttribute(k); const w = mergeVertices(g, 1e-3), p = w.attributes.position; g.dispose();
  for (let j = 0; j < p.count; j++) { const a = p.getX(j), b = p.getY(j), c = p.getZ(j), k = r * (1 + .2 * lump(a * 2 + i, b * 2, c * 2)); p.setXYZ(j, x + a * k, y + b * k * (b < 0 ? .42 : .8), z + c * k); } w.computeVertexNormals(); return w; }));
const breaker = () => { // a wave as it breaks: long back, thin lip thrown forward, hollow face
  const prof = [[-1.2, 0], [-.8, .3], [-.42, .68], [-.02, .95], [.36, 1], [.68, .86], [.82, .62], [.74, .6], [.56, .74], [.28, .78], [.1, .62], [.03, .38], [.16, .12], [.46, 0]], n = 22, m = prof.length, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, h = max(.04, (1 - u ** 4) * (.9 + .1 * sin(u * 9 + 1))), curl = .55 + .45 * (1 - u * u) + .12 * sin(u * 13);
    for (let j = 0; j < m; j++) { const [z, y] = prof[j], lip = y > .5 && z > 0 ? curl : 1; pos.push(u * 1.55, y * h, z * lip * (.45 + .55 * h) - .55 * u * u + (j > 4 && j < 8 ? .05 * sin(u * 31 + j) : 0)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const foam = () => { // the white along the lip and what is torn off it
  const N = 40, at = (i) => { const u = i / N * 2 - 1, h = max(.05, (1 - u ** 4) * (.9 + .1 * sin(u * 9 + 1))), curl = .55 + .45 * (1 - u * u) + .12 * sin(u * 13); return [u * 1.55, h * .93, .6 * curl * (.45 + .55 * h) - .55 * u * u]; };
  const g = limb(Array.from({ length: N + 1 }, (_, i) => at(i)), Array.from({ length: N + 1 }, (_, i) => .035 + .05 * hash(i) + .035 * sin(i / N * PI)), 80, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = lump(x * 9, y * 9, z * 9); p.setXYZ(i, x, y + .055 * k, z + .06 * lump(z * 8, x * 11, y * 7) + (y < .8 ? .05 : 0)); } g.computeVertexNormals();
  return join(g, Array.from({ length: 16 }, (_, i) => { const [x, y, z] = at(2 + i * 2.4), l = .1 + .16 * hash(i); return limb([[x, y, z], [x + .02, y + l * .5, z + l * .6], [x + .05 * (hash(i + 2) - .5), y + l * .35, z + l * 1.3]], [.03, .022, .001], 4, 4); }));
};
const funnel = () => { // three broad ribbons of air wound into a funnel; each is a strip with two faces and a rolled edge
  const pos = [], idx = [], N = 54;
  for (let r = 0; r < 3; r++) { const base = pos.length / 3;
    for (let i = 0; i <= N; i++) { const t = i / N, a = r / 3 * TAU + t * TAU * (1.5 + .25 * r), R = (.1 + .9 * t ** 1.5) * (1 - .1 * r), w = (.03 + .1 * sin(t * PI) ** .7) * (1 + .5 * lump(t * 9 + r * 3, r, t * 4)) * min(1, (1 - t) * 7 + .05), th = .004 + .016 * R;
      for (const [q, e] of [[-1, 0], [0, .9], [1, 0], [0, -.9]]) pos.push(sin(a) * (R + e * th), t + q * w, cos(a) * (R + e * th)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = base + i * 4 + j, b = base + i * 4 + (j + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const cap = () => { // a toadstool's cap: warted above, gilled below
  const top = lathe([[.05, .3], [.42, .24], [.5, .2], [.555, .23], [.55, .33], [.47, .5], [.33, .64], [.17, .72], [0, .745]], 18), warts = Array.from({ length: 10 }, (_, i) => { const a = i * 2.4, k = .16 + .32 * hash(i * 1.7), y = .24 + .5 * Math.sqrt(1 - (k / .56) ** 2), r = .035 + .035 * hash(i); return new THREE.IcosahedronGeometry(r * 1.1, 0).scale(1.2, .7, 1.2).translate(sin(a) * k, y, cos(a) * k); });
  return join(top, warts, Array.from({ length: 16 }, (_, i) => new THREE.BoxGeometry(.012, .09, .36).translate(0, .235, .27).rotateY(i / 16 * TAU)));
};
const stalk = () => join(limb([[0, 0, 0], [.03, .3, .01], [-.02, .65, 0], [0, 1, 0]], [.17, .1, .085, .1], 6, 8), lathe([[.1, .66], [.2, .58], [.24, .52], [.21, .53], [.09, .62]], 14));
const spear = () => { // a winged spear, point at 0 and butt at 1
  const head = plate(outline([[0, 0], [.055, .13], [.075, .26], [.03, .34], [.03, .4], [-.03, .4], [-.03, .34], [-.075, .26], [-.055, .13]]), .045, .018), wing = (s) => plate(outline([[0, .33], [s * .1, .38], [s * .24, .52], [s * .17, .47], [s * .19, .56], [s * .11, .48], [s * .1, .55], [s * .04, .45]]), .03, .008);
  return join(cut(head), cut(plate(outline([[0, .05], [.03, .16], [.03, .3], [-.03, .3], [-.03, .16]]), .03, .012).rotateY(PI / 2).scale(1, 1, 1.9)), cut(wing(1)), cut(wing(-1)), lathe([[0, .34], [.04, .35], [.05, .4], [.028, .43], [.022, .5], [.03, .52], [.022, .54], [.02, .9], [.036, .92], [.036, .95], [.012, 1], [0, 1.01]], 10));
};
const halo = () => { // a sunburst: a ring with twelve long and twelve short rays, lying flat
  const rim = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? .86 : 1.18; rim.push([sin(a) * r, cos(a) * r], [sin(a + TAU / 48) * .74, cos(a + TAU / 48) * .74]); }
  return cut(join(plate(outline(rim, [circle(.62, 30)]), .06, .018), plate(outline(circle(.52, 30), [circle(.46, 30)]), .05, .012))).rotateX(-PI / 2);
};
const orbit = () => { // the band of a broken world: three concentric courses, each with a piece missing
  const arc = (r0, r1, a0, a1, y, h) => { const n = 26, pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([sin(a) * (r1 + .02 * sin(i * 2.7)), cos(a) * (r1 + .02 * sin(i * 2.7))]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; pts.push([sin(a) * r0, cos(a) * r0]); } return plate(outline(pts), h, .012).translate(0, 0, y); };
  return cut(join(arc(.62, .74, .2, 5.9, .02, .05), arc(.78, .9, 1.7, 7.5, 0, .06), arc(.94, 1, 3.1, 8.4, -.01, .04))).rotateX(-PI / 2);
};
const finger = () => join(limb([[0, 0, 0], [0, .2, -.07], [0, .42, -.05], [0, .62, .06], [0, .8, .2], [0, 1, .42]], [.105, .075, .094, .06, .07, .004], 18, 8), [[.2, -.07, .088], [.44, -.05, .108], [.66, .085, .082]].map(([y, z, r], i) => new THREE.IcosahedronGeometry(r, 1).scale(1.05, .8, 1).translate(0, y, z + .01 * i)), Array.from({ length: 3 }, (_, i) => limb([[0, .28 + i * .19, -.1 + i * .06], [0, .33 + i * .19, -.2 + i * .06], [0, .42 + i * .19, -.24 + i * .06]], [.035, .02, .001], 3, 4)));
const rib = () => join(limb([[0, 0, 0], [-.1, .26, .03], [-.05, .58, .04], [.16, .86, 0], [.43, 1, -.04], [.6, .95, -.05]], [.08, .062, .066, .05, .034, .003], 18, 7, .7), limb([[-.1, .3, 0], [-.2, .36, -.03], [-.27, .47, -.05]], [.036, .022, .001], 4, 5), limb([[-.02, .62, 0], [-.11, .72, -.03], [-.13, .84, -.06]], [.03, .018, .001], 4, 5));
const RUNES = [[[0, .3], [.09, .42], [0, .54], [-.09, .42]], [[-.08, .3], [.08, .38], [-.08, .5], [.03, .56], [.09, .5], [-.02, .42], [.09, .32]].reverse()];
const stele = () => { // a tablet with an arched head and its sign cut clean through
  const arch = [[-.2, 0], [.2, 0], [.215, .1], [.2, .16], [.21, .74]]; for (let i = 0; i <= 8; i++) { const a = PI / 2 - i / 8 * PI; arch.push([sin(a) * .21, .76 + cos(a) * .24]); } arch.push([-.21, .74], [-.2, .16], [-.215, .1]);
  const bar = (y, w) => [[-w, y], [w, y], [w, y + .03], [-w, y + .03]];
  return cut(join(plate(outline(arch, [RUNES[0], circle(.045, 10, 0, 0, .76), bar(.2, .11), bar(.64, .08)]), .11, .016), plate(outline([[-.26, 0], [.26, 0], [.24, .07], [-.24, .07]]), .2, .015)));
};
const prism = () => cut(join(new THREE.CylinderGeometry(.3, .02, .72, 6, 1).translate(0, .36, 0), new THREE.CylinderGeometry(.03, .3, .28, 6, 1).translate(0, .86, 0), new THREE.TorusGeometry(.42, .018, 4, 30).rotateX(PI / 2).translate(0, .7, 0)));
const gear = () => { // a wheel of a clock, radius 1, facing +z: teeth, five spokes that curve, a hub
  const T = 20, rim = [], holes = []; for (let i = 0; i < T; i++) { const a = i / T * TAU, d = TAU / T; for (const [f, r] of [[.02, .86], [.2, 1], [.42, 1], [.6, .86]]) rim.push([sin(a + f * d) * r, cos(a + f * d) * r]); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, h = []; for (let j = 0; j <= 6; j++) { const q = a + .13 + j / 6 * (TAU / 5 - .26); h.push([sin(q) * .7, cos(q) * .7]); } for (let j = 5; j >= 0; j--) { const q = a + .42 + j / 5 * (TAU / 5 - .66); h.push([sin(q) * .27, cos(q) * .27]); } holes.push(h); }
  const hub = lathe([[0, -.16], [.1, -.15], [.13, -.1], [.2, -.09], [.2, .09], [.13, .1], [.1, .15], [0, .16]], 16).rotateX(PI / 2);
  return join(cut(plate(outline(rim, holes), .13, .022)), hub, new THREE.TorusGeometry(.76, .028, 4, 30).translate(0, 0, .065), new THREE.TorusGeometry(.76, .028, 4, 30).translate(0, 0, -.065));
};
const hexed = (profile) => cut(lathe(profile, 6));
const ram = () => join(hexed([[0, 0], [.42, 0], [.5, .06], [.5, .2], [.44, .24], [.44, .3], [.52, .34], [.52, .62], [.46, .68], [.3, .74], [.3, 1], [0, 1]]), Array.from({ length: 6 }, (_, i) => cut(plate(outline([[-.06, .1], [.06, .1], [.07, .56], [.03, .8], [-.03, .8], [-.07, .56]]), .12, .02)).translate(0, 0, .47).rotateY((i + .5) / 6 * TAU)));
const shaft = () => join(hexed([[.24, 0], [.24, .4], [.3, .43], [.3, .5], [.24, .53], [.24, .92], [.31, .94], [.31, 1], [0, 1]]), Array.from({ length: 3 }, (_, i) => new THREE.CylinderGeometry(.045, .045, 1, 6).translate(0, .5, .3).rotateY(i / 3 * TAU)));
const claw = () => join(cut(plate(outline([[0, 0], [.34, 0], [.3, .3], [.16, .62], [-.12, 1], [-.2, .97], [-.02, .62], [.05, .3]]), .2, .03)).rotateY(-PI / 2), new THREE.CylinderGeometry(.05, .05, .3, 8).rotateZ(PI / 2).translate(0, .3, .16));
const drop = () => lathe([[0, 0], [.16, .05], [.24, .17], [.22, .32], [.1, .58], [.03, .82], [0, 1]], 9);

const DRAWN = { flame, bolt, cloud, breaker, foam, funnel, cap, stalk, spear, halo, orbit, finger, rib, stele, prism, gear, ram, shaft, claw, drop, fang };
/** Geometry by name, drawn when first asked for: ours, or one of the ultimates' solids. */
export const drawn = (name) => DRAWN[name]?.();

// ---- the fifteen ---------------------------------------------------------------------------------
// parts: name -> [geometry, count, finish]. `litter` is thrown up by the strike and lies there afterwards. `scar`: the mark it leaves.
// p(part, i, x, y, z, turn, width, height, depth, tip, roll)
export const FINALES = {
  /** A furnace mouth breaks open and the fire stands up out of it, twisting. */
  fire: { scar: 'molten', parts: { flame: ['flame', 8, { stuff: 'glass', color: '#e23c06', light: '#ff9d1e', glowAmt: 1.15, rough: .5 }], lip: ['wedge', 9, { color: '#241611', light: '#ff5a10', glowAmt: 1.1, rough: .95 }] }, litter: ['rock', 10, .2, { color: '#2a1a14', light: '#ff6a18', glowAmt: 1.2 }],
    pose(p, s) {
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2, u = pop(s.t + .12, .2), r = 3.1 + .5 * hash(i); p('lip', i, sin(a) * r, -.3, cos(a) * r, a, 2.2, (2.2 + 1.3 * hash(i + 3)) * u, 1.8, .5); }
      for (let i = 0; i < 8; i++) { const a = i * TAU / 7 + s.t * 1.3, up = s.t < 0 ? .14 * s.g : pop(s.t - (i ? .05 : 0), .2), lick = 1 + .07 * sin(s.t * 12 + i * 2) + .32 * s.k; p('flame', i, i ? sin(a) * 1.75 : 0, -.2, i ? cos(a) * 1.75 : 0, a + s.t * 1.7, i ? 3.6 : 5.4, (i ? 4.4 + hash(i) : 7.8) * up * lick, i ? 3.6 : 5.4, i ? .16 : 0); }
    } },
  /** Ice runs in from the rim and closes in a crown, the last spire in the middle. */
  frost: { scar: 'frost', parts: { spire: ['spike', 19, { color: '#3f93d6', light: '#9fdcff', glowAmt: .5, rough: .12 }] }, litter: ['pane', 10, .34, { color: '#7fc4ec', light: '#cfefff', glowAmt: .4 }],
    pose(p, s) {
      p('spire', 0, 0, -.3, 0, .5, 4.6, 7.6 * pop(s.t, .16), 4.6);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4; p('spire', 1 + i, sin(a) * 1.9, -.3, cos(a) * 1.9, a, 3.6, (4.4 + 1.2 * hash(i)) * pop(s.t + .1 - i * .012, .17), 3.6, .2); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, born = i % 3 < 1 ? s.t + .24 : s.t - (i % 3) * (s.one ? .1 : 1), u = pop(born, .2); p('spire', 7 + i, sin(a) * 4, -.3, cos(a) * 4, a, 2.9, (2.9 + 1.2 * hash(i + 7)) * u, 2.9, .55); }
    } },
  /** A thunderhead gathers over the place and a bolt as thick as a tree comes out of it, again and again. */
  storm: { scar: 'crack', air: { cloud: true }, parts: { cloud: ['cloud', 3, { stuff: 'stone', color: '#4b4870', light: '#b9b0ff', glowAmt: .9, rough: 1 }], bolt: ['bolt', 5, { stuff: 'ice', color: '#6a4cff', light: '#b6aaff', glowAmt: 1.1, rough: .3 }], glass: ['blade', 7, { color: '#2b2650', light: '#8f86ff', glowAmt: .8, rough: .15 }] }, litter: ['blade', 10, .7, { color: '#2b2650', light: '#8f86ff', glowAmt: 1 }],
    pose(p, s) {
      const up = s.t < 0 ? out(s.g, 1) : 1; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + s.t * .25; p('cloud', i, sin(a) * 1.7, 7.6 + .4 * sin(i * 2 + s.t), cos(a) * 1.7, a * 1.3, 2.2 * up, 2.1 * up, 2.2 * up); }
      for (let i = 0; i < 5; i++) { const live = i < 2 ? s.t : s.b - (i - 2) * .06, held = i < 2 ? .42 : s.n ? .26 : 0, on = live >= 0 && live < held ? 1 - (live / held) ** 3 : 0, a = s.n * 2.1 + i * 2.4, r = i ? 1.4 + 1.9 * hash(i + s.n) : 0, step = Math.floor(live * 15); p('bolt', i, sin(a) * r, 0, cos(a) * r, step * 1.9 + i, (i ? 5 : 9) * on, on ? 7.6 : 0, (i ? 5 : 9) * on); }
      for (let i = 0; i < 7; i++) { const a = i * 2.4 + 1; p('glass', i, sin(a) * (1 + i * .42), -.2, cos(a) * (1 + i * .42), a, 2.4, (1.5 + 1.5 * hash(i)) * pop(s.t - .04 - i * .02, .14), 4, .3); }
    } },
  /** The sea stands up behind the foe's back and breaks across them; smaller seas answer from the sides. */
  water: { scar: 'ripple', parts: { wave: ['breaker', 2, { stuff: 'glass', color: '#0f7f9e', light: '#4fe0e6', glowAmt: .55, rough: .12 }], foam: ['foam', 2, { stuff: 'flesh', color: '#d9f6f4', light: '#c8fffa', glowAmt: .35, rough: .8 }] }, litter: ['drop', 12, .34, { stuff: 'glass', color: '#1a92ac', light: '#8ff4f0', glowAmt: .6 }],
    pose(p, s) {
      const wave = (i, t, turn, S) => { const run = clamp((t + .32) / 1.05), h = t < -.32 ? .1 * s.g : sin(min(1, run * 1.55 + .1) * PI * .5) * (1 - clamp((run - .72) / .28) ** 2), z = 4.6 - 8.4 * run, c = cos(turn), n = sin(turn);
        for (const part of ['wave', 'foam']) p(part, i, n * z, -.15, c * z, turn + PI, 3.5 * S, 7 * S * max(.001, h), 3.4 * S, .12 * run); };
      wave(0, s.t, 0, 1); wave(1, s.n ? s.b - .05 : -1, s.n * 2.1, s.n ? .66 : .001);
    } },
  /** The ground opens like a jaw and shuts. It chews. */
  earth: { scar: 'crack', parts: { fang: ['fang', 12, { stuff: 'stone', color: '#7d5d3c', light: '#ffb45a', glowAmt: .5, rough: .95 }], lip: ['wedge', 10, { color: '#5f4730', light: '#ffc070', glowAmt: .3, rough: .95 }] }, litter: ['rock', 14, .34, { color: '#5d4630', light: '#ffb45a', glowAmt: .3 }],
    pose(p, s) {
      const chew = s.k * sin(PI * s.k), open = s.t < 0 ? 1 : 1 - out(s.t, .12) + .55 * chew, up = s.t < -.25 ? .1 * s.g : out(s.t + .25, .2);
      for (let i = 0; i < 12; i++) { const side = i < 6 ? 1 : -1, k = i % 6 - 2.5 + (side > 0 ? .25 : -.25), h = 7.4 - .62 * k * k + .9 * hash(i), turn = (side > 0 ? PI : 0) + side * k * .16; p('fang', i, k * 1.45, -.5, side * (3.5 - .2 * k * k), turn, 3.1, h * up, 4.6, .4 - 1.05 * open); }
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3; p('lip', i, sin(a) * 4.4, -.3, cos(a) * 4, a, 2.2, (1 + 1.1 * hash(i + 2)) * pop(s.t + .28 - .01 * i, .2), 1.8, .6); }
    } },
  /** A funnel comes down and walks about inside the circle. */
  wind: { scar: 'vortex', air: { funnel: 'up' }, parts: { funnel: ['funnel', 2, { stuff: 'glass', color: '#2f9c86', light: '#c8fff0', glowAmt: .4, rough: .4 }] }, litter: ['petal', 14, .55, { color: '#4c8a6a', light: '#d0ffe6', glowAmt: .3 }], whirl: true,
    pose(p, s) {
      const f = s.t < 0 ? .3 * s.g : 1, down = fall(s.t, .28), x = .7 * sin(s.t * 1.7), z = .7 * cos(s.t * 1.3) - .7, w = 1 + .3 * s.k;
      p('funnel', 0, x, 7.4 * (1 - down), z, -s.t * 8, 4 * f * w, 7.8 * f, 4 * f * w, .06 * sin(s.t * 3)); p('funnel', 1, x, 7.4 * (1 - down), z, -s.t * 12 + 1, 2.3 * f * w, 6.2 * f, 2.3 * f * w, -.05);
    } },
  /** A bud as tall as a house shoves up through the ground and bursts open, whorl by whorl. */
  nature: { scar: 'growth', parts: { sepal: ['petal', 7, { color: '#3f7d2c', light: '#a8e070', glowAmt: .3, rough: .7 }], petal: ['petal', 14, { color: '#d44a86', light: '#ffb0d0', glowAmt: .4, rough: .6 }], heart: ['seed', 1, { color: '#f0c23a', light: '#fff0a0', glowAmt: .8, rough: .6 }], root: ['thorn', 6, { color: '#4c3a22', light: '#9fd060', glowAmt: .3, rough: .9 }] }, litter: ['petal', 14, .7, { color: '#d44a86', light: '#ffb0d0', glowAmt: .35 }],
    pose(p, s) {
      const up = s.t < 0 ? .1 * s.g : pop(s.t, .2), whorl = (part, i0, n, r, h, w, lean, a0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + a0; p(part, i0 + i, sin(a) * r, -.2, cos(a) * r, a, w, h * up, w, lean); } };
      const o = out(s.t - .18, .4), o1 = out(s.t - (s.one ? .4 : 1), .3), o2 = out(s.t - (s.one ? .5 : 2), .3);
      whorl('sepal', 0, 7, .5, 4.4, 3.6, .15 + 1.05 * o, 0); whorl('petal', 0, 8, .4, 6.6, 4.8, .06 + .74 * o + .3 * o1, .3); whorl('petal', 8, 6, .25, 5.6, 4, .02 + .12 * o + .34 * o1 + .12 * o2, .1);
      const b = 1 + .3 * s.k; p('heart', 0, 0, 1.5 * up, 0, s.t, .75 * o * b, 1.1 * o * b, .75 * o * b);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; p('root', i, sin(a) * 1.1, -.35, cos(a) * 1.1, a, 3.6, 4.6 * pop(s.t - .05 - i * .03, .3), 3.6, 1.12); }
    } },
  /** A ring of toadstools swells, the great one last, and every beat they breathe out. */
  poison: { scar: 'growth', parts: { cap: ['cap', 8, { stuff: 'flesh', color: '#7b9a12', light: '#d8ff4a', glowAmt: .5, rough: .35 }], stalk: ['stalk', 8, { stuff: 'bark', color: '#8d8a5a', light: '#c8e85a', glowAmt: .35, rough: .8 }] }, litter: ['seed', 12, .24, { color: '#5e7a10', light: '#d0ff40', glowAmt: .9 }],
    pose(p, s) {
      for (let i = 0; i < 8; i++) { const a = i * TAU / 7 + .3, big = i ? .34 + .2 * hash(i) : 1, r = i ? 3 + .9 * hash(i + 2) : 0, t = s.t + (i ? .16 - .02 * i : 0), u = s.t < 0 && !i ? .1 * s.g : pop(t, .24), puff = 1 + (i % 2 ? .16 : .24) * s.k + .03 * sin(s.t * 3 + i), h = 5.6 * big * u, tip = i ? .16 : 0;
        p('stalk', i, sin(a) * r, -.2, cos(a) * r, a, 6 * big * min(1, u * 1.3), h, 6 * big * min(1, u * 1.3), tip); const w = 7.4 * big * out(t - .06, .24) * puff; p('cap', i, sin(a) * (r + sin(tip) * h * .7), -.2 + h * .72, cos(a) * (r + sin(tip) * h * .7), a, w, w * .72 / puff, w, tip); }
    } },
  /** A spear of light falls out of the noon sky and stands there; its halo drops round it at every beat. */
  light: { scar: 'sigil', air: { halo: 'up' }, parts: { lance: ['spear', 1, { stuff: 'metal', color: '#e8b03a', light: '#fff0b0', glowAmt: .16, rough: .22, metal: .55 }], halo: ['halo', 2, { stuff: 'metal', color: '#f0b840', light: '#fff4c4', glowAmt: .22, rough: .25, metal: .4 }] }, litter: ['blade', 12, .6, { stuff: 'metal', color: '#e0a934', light: '#fff0b0', glowAmt: .8 }],
    pose(p, s) {
      const d = fall(s.t, .3), up = s.t < -.3 ? s.g : 1; p('lance', 0, 0, 13 * (1 - d) - .8, 0, .35 + (1 - d) * 3, 8.4 * up, 9.6 * up, 8.4 * up, .05 * out(s.t, .05));
      const o = out(s.t, .22), hit = s.n ? s.k : 0; p('halo', 0, 0, .35 + 4.6 * out(s.t - .1, .4) * (1 - hit * hit), 0, s.t * .8, 4.4 * max(.3 * s.g, o), 5, 4.4 * max(.3 * s.g, o)); p('halo', 1, 0, 6.6 * d + (1 - d) * 9, 0, -s.t * 1.2, 2.1 * o, 4, 2.1 * o);
    } },
  /** A small broken world hangs overhead with its ring, drops, and flings the ring out along the ground. */
  cosmic: { scar: 'vortex', air: { core: true, ring: true, moon: true }, parts: { core: ['rock', 1, { stuff: 'stone', color: '#4a2f9c', light: '#d0b0ff', glowAmt: 1.2, rough: .6 }], ring: ['orbit', 2, { stuff: 'metal', color: '#8a66f0', light: '#e2ccff', glowAmt: .15, rough: .35, metal: .3 }], moon: ['rock', 7, { color: '#4a3a86', light: '#b48cff', glowAmt: .8, rough: .8 }] }, litter: ['rock', 12, .26, { color: '#3a2a70', light: '#b48cff', glowAmt: 1.1 }],
    pose(p, s) {
      const g = s.t < 0 ? .15 + .85 * s.g : 1, d = fall(s.t, .24), rise = out(s.t - .35, .7), y = s.t < 0 ? 6.4 - 4.6 * d : 1.8 + 3.9 * rise, sq = 1 + .28 * s.k, R = 1.9 * g * sq;
      p('core', 0, 0, y - .4 * s.k, 0, s.t * .7, R, R, R);
      const fling = s.t < 0 ? 0 : sin(clamp(s.t / .9) * PI), w = (3.6 + 2.6 * fling + .9 * s.k) * g; p('ring', 0, 0, y - fling * (y - .5), 0, s.t * 2.2, w, 4.4, w, .42 * (1 - fling)); p('ring', 1, 0, y, 0, -s.t * 1.6, 2.7 * g, 3.4, 2.7 * g, -.6, .5);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + s.t * 1.9, r = (4.4 - 1.7 * s.k) * g, S = (.34 + .34 * hash(i)) * g; p('moon', i, sin(a) * r, y + 1.3 * sin(a * 2 + i), cos(a) * r, a, S, S, S, s.t * 2); }
    } },
  /** A hand comes up under the foe and closes. */
  shadow: { scar: 'vortex', parts: { finger: ['finger', 5, { stuff: 'stone', color: '#2c1a42', light: '#a86cff', glowAmt: 1.2, rough: .5 }], cuff: ['wedge', 8, { color: '#170d22', light: '#7a3fd0', glowAmt: .9, rough: .9 }] }, litter: ['blade', 12, .6, { stuff: 'stone', color: '#1c0f2c', light: '#a86cff', glowAmt: 1.1 }],
    pose(p, s) {
      const u = s.t < -.12 ? .12 * s.g : out(s.t + .12, .2), shut = out(s.t - .16, .22), grip = shut + .16 * s.k - .1 * sin(PI * clamp((s.b - .55) / .4)) * (s.t > .5);
      for (let i = 0; i < 5; i++) { const thumb = i === 4, a = thumb ? PI : (i - 1.5) * .62, r = 2.7, S = thumb ? 5.6 : 7.8 - .5 * abs(i - 1.4); p('finger', i, sin(a) * r, -.4, cos(a) * r, a + PI, 5.4, S * u, 5.4, -.34 + .62 * grip); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .3; p('cuff', i, sin(a) * 3.4, -.3, cos(a) * 3.4, a, 1.9, (1.4 + 1.1 * hash(i)) * pop(s.t + .1 - i * .01, .2), 1.6, .6); }
    } },
  /** A cage of ribs swings up out of the ground, pair after pair, and locks over them. */
  blood: { scar: 'growth', parts: { rib: ['rib', 12, { stuff: 'ice', color: '#a3142c', light: '#ff5a62', glowAmt: .5, rough: .16 }], spur: ['thorn', 6, { color: '#6e0e1e', light: '#ff4a58', glowAmt: .5, rough: .4 }] }, litter: ['drop', 14, .3, { stuff: 'ice', color: '#a3142c', light: '#ff6a70', glowAmt: .5 }],
    pose(p, s) {
      for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) - 2.5, t = s.t + .14 - (k + 2.5) * .045, u = out(t, .16), arch = 6.6 - .34 * k * k, shut = pop(t - .06, .2), S = arch * max(.1 * s.g, u); p('rib', i, side * (2.9 - .12 * k * k), -.35, k * 1.5, side > 0 ? PI : 0, 5.2, S, 6, 0, .95 * (1 - shut) - .1 * s.k); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; p('spur', i, sin(a) * 1.2, -.3, cos(a) * 1.2, a, 3, (2.1 + .9 * hash(i)) * pop(s.b - .02 * i, .22), 3, .5); }
    } },
  /** Eight tablets fall into a ring one after another, and the prism in the middle comes down on its point. */
  arcane: { scar: 'sigil', air: { prism: 'up' }, parts: { stele: ['stele', 8, { stuff: 'stone', color: '#6b3a94', light: '#f0a8ff', glowAmt: .8, rough: .6 }], prism: ['prism', 1, { stuff: 'ice', color: '#a03fd0', light: '#ffd0ff', glowAmt: .8, rough: .1 }] }, litter: ['stele', 8, .8, { stuff: 'stone', color: '#6b3a94', light: '#f0a8ff', glowAmt: .9 }],
    pose(p, s) {
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, d = fall(s.t - .28 + i * .045, .26), nod = .34 * s.k * (i % 2 ? 1 : .5), seen = s.t > -.3 ? 1 : 0; p('stele', i, sin(a) * 3.7, 9 * (1 - d) - .15, cos(a) * 3.7, a, 4.6 * seen, 4.8 * seen, 4.6 * seen, .1 + nod); }
      const g = s.t < 0 ? s.g : 1, hit = s.n ? s.k : s.t < 0 ? 0 : clamp(1 - s.t / .5), y = s.t < 0 ? 5.6 - 5.5 * fall(s.t, .16) : .1 + 3 * (1 - hit) ** 2; p('prism', 0, 0, y, 0, s.t * 2.4 + 6 * hit, 4.6 * g, 5 * g, 4.6 * g);
    } },
  /** The wheels under the world come up through the floor, turning by the tick. */
  time: { scar: 'clock', parts: { gear: ['gear', 3, { stuff: 'metal', color: '#c08a30', light: '#ffe6a0', glowAmt: .1, rough: .3, metal: .6 }], hour: ['stele', 12, { stuff: 'metal', color: '#9a6e2a', light: '#ffe6a0', glowAmt: .15, rough: .4, metal: .4 }] }, litter: ['stele', 9, .75, { stuff: 'metal', color: '#b3802c', light: '#ffe6a0', glowAmt: .5, metal: .5 }],
    pose(p, s) {
      const u = s.t < 0 ? .08 * s.g : pop(s.t, .22), q = s.t * 4, tick = (Math.floor(q) + out(q % 1, .35)) * .157 + (s.n ? s.n * .6 - .6 * s.k : 0);
      p('gear', 0, 0, -4 + 5.9 * u, 0, .5, 4.3, 4.3, 4.6, 0, tick); p('gear', 1, 3.3, -2.6 + 3.6 * out(s.t - .06, .24), 1.5, -.5, 2.3, 2.3, 3.4, 0, -tick * 1.87 + .1); p('gear', 2, -3.2, -2.4 + 3.1 * out(s.t - .1, .24), -1.7, 1.3, 2, 2, 3, 0, -tick * 2.15);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, on = i % 3 ? s.t - .04 * i : s.t + .1; p('hour', i, sin(a) * 4.7, -.1, cos(a) * 4.7, a, i % 3 ? 1.6 : 2.5, (i % 3 ? 1.1 : 1.9) * pop(on, .14), i % 3 ? 1.6 : 2.5); }
    } },
  /** A ram on a jointed shaft is driven down from far above, lifts, and is driven down again. */
  tech: { scar: 'grid', air: { ram: 'up', shaft: 'up' }, parts: { ram: ['ram', 1, { stuff: 'metal', color: '#4a606c', light: '#4ff0f0', glowAmt: .08, rough: .35, metal: .55 }], shaft: ['shaft', 2, { stuff: 'metal', color: '#6d838c', light: '#4ff0f0', glowAmt: .12, rough: .3, metal: .6 }], claw: ['claw', 6, { stuff: 'metal', color: '#1f8fa0', light: '#58ffff', glowAmt: .3, rough: .4, metal: .5 }] }, litter: ['claw', 10, .5, { stuff: 'metal', color: '#1f8fa0', light: '#58ffff', glowAmt: .4 }],
    pose(p, s) {
      const lift = (b) => 2.6 * sin(PI * clamp((b - .3) / 1.4)), up = s.t < 0 ? 15 * (1 - fall(s.t, .2)) : s.last ? 0 : s.b < .3 ? 0 : lift(s.b), on = s.t < -.2 ? 0 : 1;
      p('ram', 0, 0, up, 0, 0, 4.4 * on, 4.6 * on, 4.4 * on); for (let i = 0; i < 2; i++) p('shaft', i, 0, up + 4.4 + i * (3.1 - .5 * min(1, up / 2.6)), 0, i * .52, (3.4 + i * .5) * on, 3.4 * on, (3.4 + i * .5) * on);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26, u = s.t < 0 ? .22 * s.g : pop(s.t - .02, .16); p('claw', i, sin(a) * 4.1, -.2, cos(a) * 4.1, a + PI, 3.4, 3.6 * u, 3.4, -.25 + .3 * out(s.t, .2) + .2 * s.k); }
    } },
};
/** What is thrown up and lies about afterwards, as a part of its own. */
export const litterOf = (f) => { const [geo, n, size, finish] = f.litter; return { geo, n, size, finish }; };
export { hash, clamp, out };
