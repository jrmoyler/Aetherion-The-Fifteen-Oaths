// The solid things an Oath throws and strikes with, and what tears out of the ground where a creature's blow lands.
// Geometry only: signature-fx.js moves and paints it. Everything is a lit, inked solid, never a glow, because a glow
// is invisible on snow and at noon, and a silhouette is not.
//
// Shots fly along +z with y up, about a metre long. Strikes stand at the striker's feet facing +z and are drawn for a
// reach of three metres. Eruptions are in metres around the middle (or the mouth, for a cone or a lane) of the blow.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { SCHOOL_FORMS } from './matrix-forms.js';

const TAU = Math.PI * 2, { sin, cos, abs, max, min, floor, hypot, PI } = Math;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const along = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const scatter = (seed) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const TURN = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/**
 * A pen that lays solids into one buffer. Options carried by every call (merged over `set`):
 *   tone  0 the element's colour, 1 its hot core, -1 its dark stone     born  seconds before it grows (or a function of t)
 *   drift metres it travels (strikes) or stands off at full spread (shots)   spin  turns about the flight axis, rad/s
 *   wag   how loosely the free end moves     sides  facets of a rod     flat  thickness of a rod against its width
 */
export function sculptor() {
  const position = [], foot = [], normal = [], data = [], drift = [], tone = [], index = [];
  let base = {}, at = [0, 0, 0], turn = TURN, size = 1;
  const place = (v) => { const x = v[0] * size, y = v[1] * size, z = v[2] * size; return [turn[0] * x + turn[1] * y + turn[2] * z + at[0], turn[3] * x + turn[4] * y + turn[5] * z + at[1], turn[6] * x + turn[7] * y + turn[8] * z + at[2]]; };
  const heading = (v) => [turn[0] * v[0] + turn[1] * v[1] + turn[2] * v[2], turn[3] * v[0] + turn[4] * v[1] + turn[5] * v[2], turn[6] * v[0] + turn[7] * v[1] + turn[8] * v[2]];
  const of = (v, t) => typeof v === 'function' ? v(t) : v ?? 0;
  function put(p, spine, n, o, t) {
    position.push(...place(p)); foot.push(...place(spine)); normal.push(...unit(heading(n)));
    data.push(of(o.born, t), of(o.spin, t), of(o.wag, t), t); tone.push(of(o.tone, t));
    drift.push(...(typeof o.drift === 'function' ? o.drift(t) : o.drift ?? [0, 0, 0]));
    return position.length / 3 - 1;
  }
  function rod(spine, width, opts = {}, closed = false) {
    const o = { ...base, ...opts }, sides = o.sides ?? 5, flat = o.flat ?? 1, n = spine.length, up = o.up ?? null; let last = null, first = null;
    for (let i = 0; i < n; i++) {
      const b = spine[closed ? (i + n - 1) % n : max(0, i - 1)], c = spine[closed ? (i + 1) % n : min(n - 1, i + 1)], t = n > 1 ? i / (n - 1) : 0;
      const d = unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]), ref = up ?? (abs(d[2]) > .9 ? [0, 1, 0] : [0, 0, 1]), s = unit(cross(d, ref)), q = cross(d, s), p = spine[i];
      const k = max(1e-4, typeof width === 'function' ? width(t) : Array.isArray(width) ? width[i] : width), root = o.root ? o.root(t) : p, ids = [];
      for (let j = 0; j < sides; j++) { const a = j / sides * TAU + PI / sides, u = cos(a), v = sin(a) * flat, e = [s[0] * u + q[0] * v, s[1] * u + q[1] * v, s[2] * u + q[2] * v]; ids.push(put([p[0] + e[0] * k, p[1] + e[1] * k, p[2] + e[2] * k], root, e, o, t)); }
      if (last) join(last, ids); else first = ids;
      last = ids;
    }
    if (closed) join(last, first); else { cap(first, false); cap(last, true); }
  }
  const join = (a, b) => { const n = a.length; for (let k = 0; k < n; k++) { const j = (k + 1) % n; index.push(a[k], a[j], b[k], a[j], b[j], b[k]); } };
  const cap = (ids, end) => { for (let i = 1; i < ids.length - 1; i++) end ? index.push(ids[0], ids[i], ids[i + 1]) : index.push(ids[0], ids[i + 1], ids[i]); };
  const pen = {
    /** Everything `draw` lays down is moved, turned (yaw about y, pitch about x, roll about z) and scaled. */
    group({ at: a = [0, 0, 0], yaw = 0, pitch = 0, roll = 0, size: k = 1, ...set }, draw) {
      const keep = [base, at, turn, size], cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch), cz = cos(roll), sz = sin(roll);
      const m = [cy * cz + sy * sx * sz, sy * sx * cz - cy * sz, sy * cx, cx * sz, cx * cz, -sx, cy * sx * sz - sy * cz, sy * sz + cy * sx * cz, cy * cx], next = place(a), T = turn, r = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(T[i * 3] * m[j] + T[i * 3 + 1] * m[j + 3] + T[i * 3 + 2] * m[j + 6]);
      base = { ...base, ...set }; at = next; turn = r; size *= k; draw(pen); [base, at, turn, size] = keep;
    },
    rod: (spine, width, o) => rod(spine, width, o),
    loop: (spine, width, o) => rod(spine, width, o, true),
    /** A cut stone (few sides) or a bead (many) around a point, long axis +y unless `axis` says otherwise. */
    gem([x, y, z], w, h = w, o = {}) {
      const a = unit(o.axis ?? [0, 1, 0]), sides = o.sides ?? 6, n = sides > 6 ? 6 : 3;
      rod(along(n, (t) => { const k = n === 3 ? [-1, -.38, .42, 1][Math.round(t * 3)] : -cos(t * PI); return [x + a[0] * k * h, y + a[1] * k * h, z + a[2] * k * h]; }), n === 3 ? [0, w, w * .86, 0] : (t) => sin(t * PI) * w, { root: () => [x, y, z], ...o, sides });
    },
    /** A flat plate of `points` (x, y), `thick` deep, standing in the xy plane at z. */
    plate(points, thick, z = 0, opts = {}) {
      const o = { ...base, ...opts }, m = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length], [0, 0]), c = [m[0], m[1], z];
      const face = (dz, n) => points.map(([x, y]) => put([x, y, z + dz], c, [(x - m[0]) * .6, (y - m[1]) * .6, n], o, 0)), a = face(-thick / 2, -1), b = face(thick / 2, 1);
      const ca = put([m[0], m[1], z - thick / 2], c, [0, 0, -1], o, 0), cb = put([m[0], m[1], z + thick / 2], c, [0, 0, 1], o, 0);
      for (let i = 0; i < points.length; i++) { const j = (i + 1) % points.length; index.push(ca, a[j], a[i], cb, b[i], b[j], a[i], a[j], b[i], a[j], b[j], b[i]); }
    },
    /** A swung edge: an arc about the striker, thick behind the leading edge, drawn by its own motion. */
    sweep({ r = 2.3, from = -1.2, to = 1.2, y = 1, rise = 0, wide = .34, time = .11, start = 0, n = 18, bite = 1, ...o }) {
      const s = (t) => { const a = from + (to - from) * t; return [sin(a) * r, y + rise * (t - .5), cos(a) * r]; };
      rod(along(n, s), (t) => wide * (sin(PI * min(1, t * .92 + .04)) ** .62) * (.45 + .55 * t ** bite) + .004, { sides: 4, flat: .2, up: [0, 1, 0], root: (t) => { const p = s(t), k = 1 + wide * .25; return [p[0] * k, p[1], p[2] * k]; }, born: (t) => start + t * time, tone: (t) => .15 + .6 * t, ...o });
    },
  };
  return { pen, get vertices() { return position.length / 3; }, build() {
    const g = new BufferGeometry(), set = (name, list, n) => g.setAttribute(name, new Float32BufferAttribute(list, n));
    set('position', position, 3); set('foot', foot, 3); set('normal', normal, 3); set('data', data, 4); set('drift', drift, 3); set('tone', tone, 1); g.setIndex(index); return g;
  } };
}

const circle = (r, n = 20, z = 0) => along(n, (t) => [cos(t * TAU) * r, sin(t * TAU) * r, z]).slice(0, -1);
const flat = (r, y = 0, n = 24) => along(n, (t) => [cos(t * TAU) * r, y, sin(t * TAU) * r]).slice(0, -1);

/** What each Oath throws. `grain` seeds small irregularities so two boulders in a row are not one boulder twice. */
export const SHOTS = {
  // A clinker core with the kiln's fire torn back off it.
  fire(p) {
    p.gem([0, 0, .2], .25, .3, { axis: [0, .2, 1], sides: 7, tone: -.55 }); p.gem([.02, .03, .28], .17, .22, { axis: [0, 0, 1], sides: 5, tone: 1 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, l = .85 + (i * 3 % 4) * .2; p.rod(along(6, (t) => [cos(a + t) * (.2 - t * .12), sin(a + t) * (.2 - t * .1) + t * t * .12, .2 - t * l]), (t) => .12 * (t < .2 ? .6 + t * 2 : (1 - t) ** .8 * 1.2), { flat: .5, tone: (t) => .75 - t * .75, wag: (t) => t * .16 }); }
  },
  // Three lances abreast that close on the mark.
  frost(p) {
    for (const [x, y, k] of [[0, .13, 1.15], [-.2, -.1, .85], [.2, -.1, .85]]) p.group({ at: [x * .55, y * .55, 0], size: k, drift: [x * 4, y * 3, -abs(x)] }, () => {
      p.rod([[0, 0, -.72], [0, 0, -.5], [0, 0, .28], [0, 0, .92]], [.02, .085, .1, 0], { sides: 6, tone: (t) => .1 + t * .9 });
      p.rod([[0, 0, -.5], [.1, .05, -.66], [.17, .09, -.86]], [.05, .045, 0], { sides: 4, tone: .4 }); p.rod([[0, 0, -.46], [-.1, .03, -.6], [-.16, .05, -.76]], [.05, .04, 0], { sides: 4, tone: .4 });
    });
  },
  // A forked discharge, thrown by the kink.
  storm(p) {
    p.rod([[0, 0, .85], [.17, .1, .5], [-.14, -.05, .34], [.12, -.1, -.05], [-.16, .08, -.22], [.06, 0, -.85]], [0, .09, .1, .1, .08, 0], { sides: 4, flat: .6, tone: (t) => 1 - t * .6 });
    p.rod([[-.14, -.05, .34], [-.38, .1, .2], [-.3, .16, .06], [-.56, .24, -.2]], [.06, .05, .05, 0], { sides: 4, tone: .5 }); p.rod([[.12, -.1, -.05], [.36, -.2, -.14], [.3, -.26, -.3], [.5, -.3, -.6]], [.06, .05, .045, 0], { sides: 4, tone: .4 });
  },
  // A sea-serpent of standing water: a crested head and a body that swims.
  water(p) {
    p.rod(along(16, (t) => [0, .02 * sin(t * 9), .55 - t * 1.75]), (t) => t < .12 ? .1 + t * 1.1 : .22 * (1 - (t - .12) / .88) ** .7 + .01, { sides: 8, tone: (t) => .25 + .3 * sin(t * 30), wag: (t) => t * .5 });
    p.rod([[0, .05, .5], [0, .09, .74], [0, .04, .95]], [.13, .1, 0], { sides: 6, flat: .6, tone: .55 }); p.rod([[0, -.05, .5], [0, -.12, .7], [0, -.1, .84]], [.11, .06, 0], { sides: 6, flat: .5, tone: .1 });
    for (const s of [-1, 1]) { p.rod([[s * .1, .06, .42], [s * .3, .2, .2], [s * .4, .3, -.12]], [.09, .08, 0], { flat: .25, tone: .9 }); p.gem([s * .09, .13, .66], .035, .04, { tone: 1 }); }
    for (let i = 0; i < 5; i++) { const z = .3 - i * .24; p.rod([[0, .14, z], [0, .32 - i * .04, z - .14]], [.07, 0], { flat: .3, tone: .95, wag: i * .08 }); }
  },
  // One great stone and the chips that sing round it.
  earth(p) {
    p.gem([0, 0, 0], .4, .42, { sides: 6, tone: -.1, axis: [.3, 1, .2] }); p.gem([.1, .06, .1], .34, .34, { sides: 5, tone: -.7, axis: [1, .3, -.4] });
    for (let i = 0; i < 3; i++) { const a = i * 2.1; p.rod([[cos(a) * .32, sin(a) * .32, -.2], [cos(a + .4) * .42, sin(a + .4) * .42, .06], [cos(a + .9) * .34, sin(a + .9) * .34, .26]], .035, { sides: 4, tone: 1 }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.gem([cos(a) * .66, sin(a) * .66, sin(a * 2) * .18], .09, .12, { sides: 4, tone: -.3, spin: 5, axis: [sin(a), cos(a), .4] }); }
  },
  // A three-winged ring of cut reed, thrown flat.
  wind(p) {
    p.loop(flat(.2, 0, 18), .035, { sides: 5, tone: .9 });
    for (let i = 0; i < 3; i++) { const o = i / 3 * TAU; p.rod(along(10, (t) => { const a = o + t * 1.9, r = .2 + t * .52; return [cos(a) * r, 0, sin(a) * r]; }), (t) => .17 * sin(PI * min(1, t * .86 + .1)) + .004, { sides: 4, flat: .22, up: [0, 1, 0], tone: (t) => t * .9 }); }
  },
  // A thorned pod trailing its own new leaves.
  nature(p) {
    p.rod([[0, 0, .62], [0, 0, .34], [0, 0, 0], [0, 0, -.34]], [0, .17, .23, .04], { sides: 7, tone: (t) => .1 - t * .5 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, z = .34 - i * .07; p.rod([[cos(a) * .17, sin(a) * .17, z], [cos(a) * .36, sin(a) * .36, z + .1]], [.045, 0], { sides: 4, tone: .95 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; p.rod(along(7, (t) => [cos(a + t * .7) * (.05 + t * .42), sin(a + t * .7) * (.05 + t * .42), -.26 - t * .66]), (t) => .15 * sin(PI * t ** .7) + .02 * (1 - t), { flat: .16, sides: 4, tone: (t) => .2 + t * .4, wag: (t) => t * .14 }); }
  },
  // A stoppered flask, half full.
  poison(p) {
    p.rod([[0, -.36, 0], [0, -.3, 0], [0, -.06, 0], [0, .12, 0], [0, .2, 0], [0, .42, 0], [0, .46, 0]], [.16, .29, .31, .14, .075, .075, .11], { sides: 8, tone: (t) => t < .4 ? .55 : -.25 });
    p.rod([[0, .44, 0], [0, .56, 0]], [.07, .085], { sides: 6, tone: -.9 });
    for (let i = 0; i < 6; i++) { const a = i * 2.4; p.gem([cos(a) * (.24 + i * .03), -.1 + i * .1, sin(a) * .26 - .22 - i * .06], .05 + i % 3 * .018, undefined, { sides: 7, tone: 1, wag: .2 }); }
  },
  // A long lance of first light through an open lotus.
  light(p) {
    p.rod([[0, 0, -1.15], [0, 0, -.2], [0, 0, .62], [0, 0, .74], [0, 0, 1.25]], [.012, .04, .045, .13, 0], { sides: 4, tone: (t) => .45 + t * .55 });
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = (i + k * .5) / 6 * TAU, r = .34 - k * .1; p.rod(along(5, (t) => [cos(a) * r * sin(t * 1.7), sin(a) * r * sin(t * 1.7), .5 - k * .16 - t * .34]), (t) => .1 * sin(PI * min(1, t * .8 + .12)) + .003, { flat: .25, sides: 4, tone: k ? .9 : .1, spin: k ? -2 : 2 }); }
  },
  // A moon on a lead: banded, ringed, with its own two moons.
  cosmic(p) {
    p.gem([0, 0, 0], .33, .33, { sides: 10, tone: (t) => sin(t * 17) > .1 ? .15 : -.75 });
    p.group({ pitch: 1.15, roll: .4 }, () => { p.loop(circle(.56, 28), .045, { sides: 4, flat: .3, tone: .9 }); p.loop(circle(.68, 28), .022, { sides: 4, tone: .35 }); });
    p.gem([.86, 0, .1], .11, undefined, { sides: 8, tone: .8, spin: 5 }); p.gem([-.5, .62, -.12], .075, undefined, { sides: 8, tone: 1, spin: 5 }); p.gem([-.2, -.78, .1], .055, undefined, { sides: 8, tone: -.4, spin: 5 });
  },
  // A bird cut out of the dark.
  shadow(p) {
    p.rod([[0, .02, .72], [0, .05, .5], [0, .04, .34], [0, 0, 0], [0, .02, -.42]], [0, .05, .12, .15, .03], { sides: 6, tone: (t) => t < .2 ? .9 : -.75 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) { const l = .95 - i * .13; p.rod([[s * .08, .04, .2 - i * .08], [s * l * .5, .16, .22 - i * .13], [s * l, .02, -.02 - i * .16]], [.07, .1, 0], { flat: .2, up: [0, 1, 0], sides: 4, tone: i ? -.7 + i * .12 : .2, wag: (t) => t * 1.0 }); }
      p.rod([[s * .03, 0, -.3], [s * .13, 0, -.58], [s * .22, .02, -.8]], [.05, .08, 0], { flat: .2, up: [0, 1, 0], sides: 4, tone: -.5 }); p.gem([s * .06, .1, .47], .025, undefined, { tone: 1 });
    }
  },
  // A barbed head, still wet, on its cord.
  blood(p) {
    p.rod([[0, 0, .82], [0, 0, .42], [0, 0, .28], [0, 0, -.6]], [0, .13, .06, .045], { sides: 4, tone: (t) => t < .4 ? .85 : -.35 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; p.rod([[cos(a) * .05, sin(a) * .05, .42], [cos(a) * .22, sin(a) * .22, .2], [cos(a) * .32, sin(a) * .32, -.12]], [.05, .055, 0], { sides: 4, tone: .15 }); }
    for (let i = 0; i < 6; i++) p.rod([[sin(i * 2) * .13, cos(i * 2) * .13, -.3 - i * .16], [sin(i * 2) * .14, cos(i * 2) * .14, -.42 - i * .16], [sin(i * 2) * .1, cos(i * 2) * .1, -.62 - i * .16]], [.05, .055, 0], { sides: 6, tone: 0, wag: .16 });
  },
  // Five cards of one hand, dealt wide and gathered at the mark.
  arcane(p) {
    for (let i = 0; i < 5; i++) { const k = i - 2; p.group({ at: [k * .1, abs(k) * -.03, -abs(k) * .1], pitch: 1.25, yaw: k * -.16, roll: k * .2, drift: [k * .4, (2 - abs(k)) * .22 - .15, -abs(k) * .2] }, () => {
      p.plate([[-.17, -.27], [.17, -.27], [.17, .27], [-.17, .27]], .03, 0, { tone: k % 2 ? .1 : -.6 });
      p.loop([[-.13, -.22, .03], [.13, -.22, .03], [.13, .22, .03], [-.13, .22, .03]], .018, { sides: 4, tone: 1 }); p.gem([0, 0, .03], .06, .11, { sides: 4, tone: 1 }); }); }
  },
  // The wheel out of the clock, still counting.
  time(p) {
    p.group({ yaw: PI / 2 }, () => {
      p.loop(circle(.42, 24), .06, { sides: 4, tone: .1 }); p.loop(circle(.12, 10), .045, { sides: 4, tone: -.6 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; p.rod([[cos(a) * .44, sin(a) * .44, 0], [cos(a) * .6, sin(a) * .6, 0]], [.075, .045], { sides: 4, tone: -.35 }); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.rod([[cos(a) * .12, sin(a) * .12, 0], [cos(a) * .4, sin(a) * .4, 0]], .035, { sides: 4, tone: -.2 }); }
      p.rod([[0, 0, .1], [0, .36, .1]], [.04, 0], { tone: 1, sides: 4 }); p.rod([[0, 0, -.1], [.24, .06, -.1]], [.04, 0], { tone: 1, sides: 4 });
    });
  },
  // A finned slug in its driving bands.
  tech(p) {
    p.rod([[0, 0, .86], [0, 0, .5], [0, 0, -.3], [0, 0, -.42]], [.02, .15, .15, .1], { sides: 6, tone: (t) => t < .2 ? 1 : -.65 });
    for (const [z, r] of [[.3, .24], [-.02, .27], [-.3, .3]]) p.loop(circle(r, 6, z), .035, { sides: 4, tone: .75, spin: 9 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; p.rod([[cos(a) * .12, sin(a) * .12, -.12], [cos(a) * .32, sin(a) * .32, -.5], [cos(a) * .34, sin(a) * .34, -.72]], [.09, .08, .02], { sides: 4, flat: .3, tone: .1 }); }
    p.rod([[0, 0, -.44], [0, 0, -.66], [0, 0, -1.2]], [.08, .1, 0], { sides: 6, tone: 1, wag: (t) => t * .06 });
  },
};

/** How long each strike stands: seconds to grow, to hold, to go. */
export const STRIKE_TIME = { fire: { rise: .08, hold: .12, fall: .2 }, frost: { rise: .06, hold: .3, fall: .22 }, storm: { rise: .02, hold: .1, fall: .07 }, water: { rise: .1, hold: .12, fall: .24 }, earth: { rise: .06, hold: .26, fall: .2 }, wind: { rise: .05, hold: .1, fall: .16 },
  nature: { rise: .06, hold: .2, fall: .2 }, poison: { rise: .05, hold: .17, fall: .16 }, light: { rise: .05, hold: .16, fall: .2 }, cosmic: { rise: .07, hold: .14, fall: .2 }, shadow: { rise: .04, hold: .11, fall: .2 }, blood: { rise: .05, hold: .12, fall: .2 },
  beast: { rise: .04, hold: .1, fall: .16 }, arcane: { rise: .05, hold: .15, fall: .12 }, time: { rise: .04, hold: .28, fall: .1 }, tech: { rise: .03, hold: .14, fall: .13 } };

/** How each Oath strikes. `s` is the hand (1 or -1), `end` true for the blow that closes the chain. */
export const STRIKES = {
  // No Oath's: four ragged gashes hung in the air where a creature's claws went through it.
  beast(p, s) {
    for (let k = 0; k < 4; k++) { const o = (k - 1.5) * .34, n = 9; p.rod(along(n, (t) => [(-1.25 + 2.5 * t) * s, 1.5 + o - (t - .5) * .9 + (Math.round(t * n) % 2 ? .05 : -.05), 1.35 + sin(t * PI) * (1.05 - abs(o) * .3)]), (t) => .13 * sin(PI * min(1, t * .86 + .07)) * (Math.round(t * n) % 2 ? 1.15 : .8) + .004, { sides: 4, flat: .5, born: (t) => k * .008 + t * .06, tone: (t) => t * 1.2 - .5 }); }
  },
  // Low, wide and burning along its whole length; the closer lets the kiln door fall.
  fire(p, s, end) {
    p.sweep({ from: -1.35 * s, to: 1.35 * s, r: 2.35, y: .85, rise: .35 * s, wide: end ? .5 : .38, wag: .05 });
    for (let i = 0; i < (end ? 13 : 9); i++) { const t = i / (end ? 12 : 8), a = (-1.25 + 2.5 * t) * s, r = 2.45 + sin(i * 5) * .15, h = (end ? 1.5 : .85) * (.6 + .4 * sin(i * 4 + 1) ** 2); p.rod(along(6, (k) => [sin(a) * (r + k * .35), .55 + k * h, cos(a) * (r + k * .35)]), (k) => .2 * (k < .2 ? .5 + k * 2.4 : (1 - k) ** .8 * 1.15), { flat: .45, born: .02 + t * .11, drift: [sin(a) * .5, .7, cos(a) * .5], tone: (k) => .95 - k * .9, wag: (k) => k * .22 }); }
  },
  // Nothing swings: the ground answers in a file of ice, taller as it goes.
  frost(p, s, end) {
    const rows = end ? 6 : 5;
    for (let i = 0; i < rows; i++) for (let j = 0; j < (end ? 3 : 2); j++) {
      const z = .8 + i * .46, x = (j - (end ? 1 : .5)) * (.28 + i * .13) * 1.5 * s + sin(i * 7 + j * 3) * .1, h = (.55 + i * .27) * (end ? 1.3 : 1) * (.75 + .25 * sin(i * 3 + j * 5) ** 2), lean = .14 + .05 * j;
      p.rod([[x, -.1, z], [x * 1.05, h * .3, z + lean * .4], [x * 1.15, h * .72, z + lean], [x * 1.22, h, z + lean * 1.5]], [.17, .19, .13, 0], { sides: 5, born: i * .024 + j * .012, root: () => [x, -.1, z], tone: (t) => t * 1.05 - .1 });
    }
  },
  // The relay closes: bolts come down on the mark and one runs across it.
  storm(p, s, end) {
    for (let i = 0; i < (end ? 5 : 3); i++) {
      const x = (i - (end ? 2 : 1)) * .62 * s, z = 2.25 - abs(i - 1) * .3, k = (n) => sin(i * 13 + n * 29) * .3;
      p.rod([[x * 1.8, 4.1, z - .9], [x + k(1), 3.1, z - .5], [x + k(2) + .2, 2.95, z - .3], [x + k(3) - .1, 1.8, z], [x + k(4) + .24, 1.65, z], [x, 0, z]], [.02, .09, .1, .1, .12, .02], { sides: 4, flat: .6, born: i * .035, root: undefined, tone: .85 });
      p.rod([[x + k(3) - .1, 1.8, z], [x + k(3) - .55, 1.35, z + .2], [x + k(3) - .45, 1.2, z + .2], [x + k(3) - .9, .7, z + .35]], [.07, .055, .05, 0], { sides: 4, born: i * .035 + .015, tone: .3 });
    }
    p.rod(along(9, (t) => { const a = (-1.15 + 2.3 * t) * s, j = (Math.round(t * 9) % 2 ? .26 : -.26); return [sin(a) * 2.2, 1.1 + j, cos(a) * 2.2]; }), (t) => .12 * sin(PI * min(1, t + .06)) + .01, { sides: 4, flat: .5, born: (t) => t * .06, tone: .6 });
  },
  // Three curling lips of one wave, rolling over as they pass.
  water(p, s, end) {
    for (let k = 0; k < 3; k++) p.sweep({ from: (-1.5 + k * .1) * s, to: (1.4 - k * .1) * s, r: 2.5 - k * .36, y: .45 + k * .42 * (end ? 1.35 : 1), rise: .5 * s, wide: .42 - k * .07, start: k * .025, time: .15, bite: .4, flat: .42, sides: 7, drift: (t) => { const a = (-1.5 + 2.9 * t) * s; return [sin(a) * .5 * (1 - k * .5), .12 - .3 * k, cos(a) * .5 * (1 - k * .5)]; }, tone: () => k * .42 - .05 });
    for (let i = 0; i < 9; i++) { const a = (-1.2 + i * .3) * s; p.gem([sin(a) * 2.7, 1.1 + sin(i * 5) * .4, cos(a) * 2.7], .07 + i % 3 * .025, undefined, { sides: 7, born: .05 + i * .014, drift: [sin(a) * .7, .3, cos(a) * .7], tone: .95 }); }
  },
  // A maul of bedrock comes down and the street breaks round it.
  earth(p, s, end) {
    const z = 2.05, k = end ? 1.35 : 1;
    p.group({ at: [.35 * s, 0, z], roll: -.22 * s, size: k }, () => { p.rod([[0, .12, 0], [0, .26, 0], [0, 1.0, 0], [0, 1.12, 0]], [.42, .52, .47, .36], { sides: 6, tone: -.15, root: () => [0, .7, 0] }); p.loop(flat(.51, .55, 12), .05, { sides: 4, tone: 1, root: () => [0, .7, 0] }); p.rod([[0, 1.1, 0], [-.2 * s, 2.0, -.7]], [.1, .07], { sides: 5, tone: -.8, root: () => [0, .7, 0] }); });
    for (let i = 0; i < (end ? 11 : 8); i++) { const a = i / (end ? 11 : 8) * TAU + .2, r = (.72 + (i % 3) * .16) * k, h = .38 + (i * 5 % 4) * .14; p.group({ at: [cos(a) * r + .3 * s, 0, z + sin(a) * r], yaw: -a + PI / 2, pitch: .55 }, () => p.plate([[-.25, -.1], [.23, -.12], [.2, h], [-.1, h + .16], [-.27, h * .7]], .15, 0, { born: .05 + (i % 2) * .02, drift: [0, .22, .34], tone: i % 3 ? -.35 : .35 })); }
  },
  // Four edges thinner than a reed, one above the other, that keep going.
  wind(p, s, end) {
    for (let k = 0; k < (end ? 6 : 4); k++) p.sweep({ from: (-.95 + (k % 2) * .15) * s * (k % 2 ? -1 : 1), to: (.95 - (k % 2) * .1) * s * (k % 2 ? -1 : 1), r: 1.95 + (k % 3) * .22, y: .45 + k * (end ? .32 : .36), rise: (k % 2 ? .3 : -.3), wide: .19, time: .07, start: k * .028, n: 14, flat: .16, drift: [0, 0, 1.7], tone: (t) => .3 + t * .7 });
  },
  // A bramble uncoils like a whip and flowers where it stops.
  nature(p, s, end) {
    const path = (t) => { const a = (-1.5 + 1.62 * t) * s, r = .8 + 1.75 * t; return [sin(a) * r + sin(t * 9) * .15, 1.2 + sin(t * 7) * .32 * (1 - t * .4), cos(a) * r]; };
    p.rod(along(22, path), (t) => .115 * (1 - t * .55), { sides: 6, born: (t) => t * .12, tone: -.35 });
    for (let i = 1; i < 12; i++) { const t = i / 12, q = path(t), d = i % 2 ? 1 : -1; p.rod([q, [q[0] + .05 * d, q[1] + .28 * d, q[2] + .12]], [.055, 0], { sides: 4, born: t * .12 + .02, tone: 1 }); if (i % 3 === 0) p.rod(along(5, (k) => [q[0] + k * .3 * s, q[1] - d * k * .34, q[2] + k * .2]), (k) => .13 * sin(PI * k ** .7) + .01, { sides: 4, flat: .2, born: t * .12 + .04, tone: .25 }); }
    const e = path(1), n = end ? 9 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.rod(along(5, (k) => [e[0] + cos(a) * k * (end ? .85 : .55), e[1] + sin(a) * k * (end ? .85 : .55), e[2] + .1 + k * .22]), (k) => .16 * sin(PI * min(1, k * .85 + .1)) + .004, { sides: 4, flat: .25, born: .12 + i * .008, tone: (k) => .3 + k * .6 }); }
    p.gem([e[0], e[1], e[2] + .12], .13, undefined, { sides: 7, born: .12, tone: 1 });
  },
  // Two pairs of fangs close on the mark.
  poison(p, s, end) {
    const z = 2.15, k = end ? 1.35 : 1;
    for (const u of [1, -1]) for (const x of end ? [-.62, -.22, .22, .62] : [-.34, .34]) p.rod(along(8, (t) => [x * k * (1 - t * .25), 1.15 + u * k * (1.25 - t * 1.2), z - .35 + sin(t * 2.1) * .55 * k]), (t) => .2 * k * (1 - t) ** .7 + .004, { sides: 6, born: u > 0 ? .0 : .025, root: () => [x * k, 1.15 + u * k * 1.3, z - .35], drift: [0, -u * .24, 0], tone: (t) => t * 1.1 - .15 });
    for (const u of [1, -1]) p.rod(along(9, (t) => [(t - .5) * 2.1 * k, 1.15 + u * k * (1.12 + sin(t * PI) * .22), z - .42 + sin(t * PI) * .3]), (t) => .17 * sin(PI * min(1, t + .03)) + .02, { sides: 6, tone: -.45, drift: [0, -u * .24, 0] });
    for (let i = 0; i < 7; i++) p.gem([sin(i * 4) * .5, 1.2 + cos(i * 3) * .3, z + .1 + i % 2 * .2], .06 + i % 3 * .02, .1, { sides: 7, born: .07 + i * .016, drift: [sin(i * 4) * .4, -.9, .2], tone: .9 });
  },
  // A pillar and a bar of daylight, and the ring they stand in.
  light(p, s, end) {
    const z = 2.1, h = end ? 2.2 : 1.6;
    p.rod([[0, 1.15 + h, z], [0, 1.75, z], [0, 1.15, z], [0, .0, z]], [0, .15, .2, 0], { sides: 4, tone: 1, born: (t) => t * .05 }); p.rod([[-1.35 * s, 1.35, z], [-.4 * s, 1.35, z], [.4 * s, 1.35, z], [1.35 * s, 1.35, z]], [0, .13, .13, 0], { sides: 4, tone: .75, born: (t) => .03 + t * .05 });
    p.loop(circle(end ? .95 : .68, 28).map(([x, y]) => [x, y + 1.35, z]), .045, { sides: 4, tone: .25, born: .05, root: () => [0, 1.35, z] });
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, r = end ? 1.1 : .82; if (abs(sin(a * 2)) < .1) continue; p.rod([[cos(a) * r, 1.35 + sin(a) * r, z], [cos(a) * (r + .42), 1.35 + sin(a) * (r + .42), z]], [.06, 0], { sides: 4, born: .06 + (i % 3) * .012, drift: [cos(a) * .45, sin(a) * .45, 0], tone: .15 }); }
  },
  // A whole orbit, not an arc: the striker is the sun.
  cosmic(p, s, end) {
    p.group({ roll: .24 * s, pitch: -.1 }, () => {
      for (const [r, w, k] of end ? [[2.4, .12, 0], [1.75, .09, .03], [2.75, .07, .05]] : [[2.4, .115, 0], [1.75, .08, .03]]) p.rod(along(30, (t) => { const a = PI + (.2 + t * .56) * TAU * s; return [sin(a) * r, 1.05, cos(a) * r]; }), (t) => w * (.25 + .75 * sin(t * PI)), { sides: 5, born: (t) => k + t * .14, tone: .5 });
      for (const [t, r, w, tone] of [[.5, 2.4, end ? .46 : .36, .1], [.36, 1.75, .19, .9], [.66, 1.75, .14, -.5], [.3, 2.4, .12, 1]]) { const a = PI + t * TAU * s, q = [sin(a) * r, 1.05, cos(a) * r]; p.gem(q, w, w, { sides: 9, born: t * .14, tone: (k) => sin(k * 16) > 0 ? tone : tone - .7 }); if (w > .3) p.group({ at: q, pitch: 1.2 }, () => p.loop(circle(w * 1.65, 20), .035, { sides: 4, born: .08, tone: 1, root: () => [0, 0, 0] })); }
    });
  },
  // Three talons, torn downward and across.
  shadow(p, s, end) {
    for (let k = 0; k < (end ? 5 : 3); k++) { const o = (k - (end ? 2 : 1)) * .46; const at = (t) => [(-1.15 + 2.1 * t + o * .55) * s, 2.35 - t * 2.0 + o * .75 + sin(t * PI) * .18, 1.75 + sin(t * PI) * .75]; p.rod(along(14, at), (t) => .17 * sin(PI * min(1, t * .9 + .05)) ** .8 * (.4 + .6 * t) + .004, { sides: 4, flat: .4, born: (t) => k * .018 + t * .06, drift: [.35 * s, -.3, .1], tone: (t) => k % 2 ? -.7 : -.35 + t * .5 }); p.rod(along(5, (t) => { const q = at(1), w = at(.93); return [q[0] + (q[0] - w[0]) * t * 2 , q[1] - t * .3, q[2] - t * .28]; }), (t) => .1 * (1 - t), { sides: 4, born: k * .018 + .06, drift: [.35 * s, -.3, .1], tone: .95 }); }
  },
  // Two sickles that meet at the mark and pull it home.
  blood(p, s, end) {
    for (const u of end ? [1, -1, .4] : [s, -s * .55]) p.rod(along(16, (t) => { const a = -.5 + t * 3.5; return [u * (1.25 - .95 * sin(a) * .9), 1.25 + u * s * .3 + cos(a) * .95, 1.35 + t * 1.15]; }), (t) => .24 * sin(PI * min(1, t * .8 + .06)) ** .8 * (1 - t * .5) + .004, { sides: 4, flat: .3, born: (t) => (u > 0 ? 0 : .03) + t * .08, drift: [-u * .3, 0, -.85], tone: (t) => .75 - t * .7 });
    for (let i = 0; i < 9; i++) p.rod([[sin(i * 5) * .7, 1.3 + cos(i * 4) * .6, 2.3], [sin(i * 5) * .72, 1.3 + cos(i * 4) * .6, 2.12], [sin(i * 5) * .74, 1.3 + cos(i * 4) * .6, 1.85]], [.02, .065, 0], { sides: 6, born: .06 + i * .01, drift: [0, -.35, -1.2], tone: .1 });
  },
  // Blades step out of a turned mirror and go in together.
  arcane(p, s, end) {
    const n = end ? 9 : 6;
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, r = .95, x = cos(a) * r, y = 1.3 + sin(a) * r * .95; p.group({ at: [x, y, 1.05], yaw: -cos(a) * .42, pitch: sin(a) * .42, born: .008 * (i % 3), drift: [-x * .72, (1.2 - y) * .72, .95] }, () => { p.rod([[0, 0, -.42], [0, 0, -.12], [0, 0, .5], [0, 0, .85]], [.02, .1, .085, 0], { sides: 4, flat: .3, tone: i % 2 ? .95 : .2 }); p.rod([[-.17, 0, -.16], [.17, 0, -.16]], .035, { sides: 4, tone: -.7 }); }); }
    p.loop(circle(1.28, 6, .95).map(([x, y, z]) => [x, y + 1.3, z]), .045, { sides: 4, tone: .6, root: () => [0, 1.3, .95] }); p.loop(circle(1.08, 4, .95).map(([x, y, z]) => [x, y + 1.3, z]), .03, { sides: 4, tone: -.2, root: () => [0, 1.3, .95], born: .02 });
  },
  // The hour stands at the mark; the hand goes round it in five hard ticks.
  time(p, s, end) {
    const z = 2.0, r = end ? 1.3 : 1.05, dial = () => [0, 1.3, z];
    p.loop(circle(r, 36).map(([x, y]) => [x, y + 1.3, z]), .07, { sides: 4, tone: -.35, root: dial });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, k = i % 3 ? .1 : .22; p.rod([[cos(a) * (r - k), 1.3 + sin(a) * (r - k), z], [cos(a) * (r + .1), 1.3 + sin(a) * (r + .1), z]], i % 3 ? .035 : .06, { sides: 4, tone: .4, root: dial }); }
    for (let i = 0; i < 5; i++) { const a = PI / 2 - s * i * .42, q = i / 4; p.rod([[0, 1.3, z - .08 - i * .02], [cos(a) * r * .55, 1.3 + sin(a) * r * .55, z - .08 - i * .02], [cos(a) * r * 1.35, 1.3 + sin(a) * r * 1.35, z - .08 - i * .02]], [.05, .13 * (.45 + q * .55), 0], { sides: 4, flat: .4, born: i * .038, tone: q * 1.6 - .6 }); }
    p.gem([0, 1.3, z - .1], .12, .12, { sides: 6, tone: 1 });
  },
  // A ram: a rod through three driving plates.
  tech(p, s, end) {
    p.rod([[.2 * s, 1.15, .5], [.1 * s, 1.18, 1.6], [0, 1.2, 2.5], [0, 1.2, 2.95]], [.09, .13, .17, .02], { sides: 6, tone: (t) => t > .6 ? 1 : -.6, born: (t) => t * .035 });
    for (let k = 0; k < (end ? 4 : 3); k++) { const z = 1.45 + k * .46, r = .42 + k * (end ? .3 : .24); p.loop(circle(r, 6, z).map(([x, y, q]) => [x, y + 1.2, q]), .085 - k * .012, { sides: 4, tone: k % 2 ? -.4 : .55, born: .02 + k * .025, drift: [0, 0, .55], root: () => [0, 1.2, z] }); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; p.gem([cos(a) * r * 1.12, 1.2 + sin(a) * r * 1.12, z], .055, .09, { sides: 4, born: .03 + k * .025, drift: [cos(a) * .3, sin(a) * .3, .75], tone: 1 }); } }
  },
};

/** A creature's own bolt: the shape of its element made solid, crowned with four smaller ones that wheel about it. */
export function creatureShot(p, school) {
  const draw = (SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane).draw, solid = pieces(p, { tone: .35 });
  p.group({ at: [0, 0, -.5], pitch: PI / 2, size: .95 }, () => draw(solid));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; p.group({ at: [cos(a) * .4, sin(a) * .4, -.62], pitch: PI / 2, size: .5, spin: 6 }, () => draw(pieces(p, { tone: i % 2 ? .8 : -.4 }))); }
  p.gem([0, 0, 0], .2, .26, { axis: [0, 0, 1], sides: 7, tone: 1 });
}
/** A pen that takes the strokes of matrix-forms.js and lays them down as solids. */
function pieces(p, o) {
  const tone = (t) => o.tone + t * .5;
  return { blade: (spine, width, f = .5) => p.rod(spine, typeof width === 'number' ? width * 1.35 : typeof width === 'function' ? (t) => width(t) * 1.35 : width.map((w) => w * 1.35), { ...o, flat: max(.35, f), tone }), loop: (spine, width) => p.loop(spine, width * 1.5, { ...o, sides: 4, tone: .8 }),
    gem: (at, w, h) => p.gem(at, w * 1.2, h * 1.1, { ...o, tone: .9 }), pane: (points) => { for (let i = 0; i < points.length; i += 2) p.rod([points[i], points[(i + 1) % points.length]], .03, { ...o, sides: 4, tone }); } };
}

/**
 * What stands up out of the ground where a creature's blow lands: the element's own pieces, thrown outward from the
 * middle of a circle, down a lane, or fanned in front of a mouth, over broken plates of the floor itself.
 */
export function eruption(p, school, { kind = 'circle', reach = 4, half = PI, width = 2, inner = 0, detail = 1 }) {
  const rnd = scatter(1 + floor(reach * 97) + school.length * 13), spots = [], big = min(2.2, 1 + reach * .13), step = 1.25 / max(.5, detail);
  if (kind === 'line') { const n = min(16, floor(reach / step)); for (let i = 0; i < n; i++) { const z = (i + .7) / n * reach, side = i % 2 ? 1 : -1; spots.push({ x: side * width * .3 * (.5 + rnd() * .6), z, a: side * .5, k: big * (.6 + rnd() * .35), t: z / reach * .22 }); } }
  else {
    const rings = reach > 5 ? 3 : reach > 2.6 ? 2 : 1;
    for (let q = 0; q < rings; q++) { const r = inner + (reach - inner) * (rings === 1 ? .55 : .28 + q / (rings - 1) * .6), arc = 2 * min(PI, half), n = min(13, max(3, Math.round(arc * r / (step * 1.35)))); for (let i = 0; i < n; i++) { const a = half >= PI ? (i + q * .5) / n * TAU : ((i + .5) / n - .5) * arc * .9; spots.push({ x: sin(a) * r, z: cos(a) * r, a, k: big * (.95 - q * .17) * (.75 + rnd() * .4), t: r / reach * .16 }); } }
    if (!inner && half >= PI) spots.push({ x: 0, z: 0, a: 0, k: big * 1.35, t: 0 });
  }
  const draw = (SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane).draw;
  for (const { x, z, a, k, t } of spots) {
    p.group({ at: [x, -.12, z], yaw: a, pitch: x || z ? .32 : 0, size: k * 1.15, born: t, drift: [sin(a) * .5, .1, cos(a) * .5] }, () => draw(pieces(p, { tone: rnd() * .5 - .2 })));
    for (let i = 0; i < 2; i++) { const b = a + (i ? 1.1 : -1.1), w = .22 + rnd() * .2; p.group({ at: [x + sin(b) * .5 * k, -.05, z + cos(b) * .5 * k], yaw: b, pitch: .7 }, () => p.plate([[-w, -.1], [w, -.1], [w * .8, w * 1.3], [-w * .5, w * 1.7]], .11, 0, { born: t + .015, drift: [sin(b) * .55, .32, cos(b) * .55], tone: -.85 })); }
  }
}
