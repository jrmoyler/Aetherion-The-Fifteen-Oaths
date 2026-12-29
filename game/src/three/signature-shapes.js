// The solid things an Oath throws and strikes with, and what tears out of the ground where a creature's blow lands.
// Geometry only: signature-fx.js moves it and signature-surface.js finishes it. Two buffers: the solid half, which is
// what reads on snow and at noon, and `air`, the thin half (wake, swept sheet, spray) that gives it body and motion.
//
// Shots fly along +z with y up, about a metre long. Strikes stand at the striker's feet facing +z and are drawn for a
// reach of three metres. Bursts open around the point a shot dies at, flying +z. Eruptions are in metres around the
// middle (or the mouth, for a cone or a lane) of the blow.
import { BufferGeometry, Float32BufferAttribute, InstancedBufferGeometry } from 'three';
import { SCHOOL_FORMS } from './matrix-forms.js';
import { STUFF } from './signature-surface.js';

const TAU = Math.PI * 2, { sin, cos, abs, max, min, floor, hypot, round, PI } = Math;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const along = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const scatter = (seed) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const jot = (n) => { const v = sin(n * 127.1 + 3.7) * 43758.5453; return v - floor(v); };
const TURN = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const S = STUFF;

/** Twenty faces, split once or twice: the rough block every boulder is cut from. */
const BLOCKS = [];
function block(level) {
  if (BLOCKS[level]) return BLOCKS[level];
  const g = (1 + 5 ** .5) / 2, v = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  let f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let l = 0; l < level; l++) { const seen = new Map(), mid = (a, b) => { const k = a < b ? a * 9999 + b : b * 9999 + a; if (!seen.has(k)) { seen.set(k, v.length); v.push(unit([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); } return seen.get(k); }, out = []; for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i], f[i + 1], f[i + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push(a, x, z, b, y, x, c, z, y, x, y, z); } f = out; }
  return BLOCKS[level] = { v, f };
}

/** One buffer of vertices. */
function heap() {
  const position = [], foot = [], data = [], drift = [], tone = [], skin = [], index = [];
  return { position, foot, data, drift, tone, skin, index,
    build(copies) {
      // Normals are averaged over whatever shares a place, so round things shade round; hard ones are cut in the shader.
      const n = position.length / 3, sum = new Float32Array(n * 3), at = new Map(), who = new Int32Array(n);
      for (let i = 0; i < n; i++) { const k = round(position[i * 3] * 900) * 4e6 + round(position[i * 3 + 1] * 900) * 2e3 + round(position[i * 3 + 2] * 900) + skin[i * 4 + 3] * .37; if (!at.has(k)) at.set(k, i); who[i] = at.get(k); }
      for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3], u = [0, 1, 2].map((k) => position[b + k] - position[a + k]), v = [0, 1, 2].map((k) => position[c + k] - position[a + k]), m = cross(u, v); for (const j of [a, b, c]) for (let k = 0; k < 3; k++) sum[who[j / 3] * 3 + k] += m[k]; }
      const normal = new Float32Array(n * 3); for (let i = 0; i < n; i++) normal.set(unit([sum[who[i] * 3], sum[who[i] * 3 + 1], sum[who[i] * 3 + 2]]), i * 3);
      const g = copies > 1 ? new InstancedBufferGeometry() : new BufferGeometry(), set = (name, list, k) => g.setAttribute(name, new Float32BufferAttribute(list, k)); if (copies > 1) g.instanceCount = copies;
      set('position', position, 3); set('foot', foot, 3); set('normal', normal, 3); set('data', data, 4); set('drift', drift, 3); set('tone', tone, 1); set('skin', skin, 4); g.setIndex(index); return g;
    } };
}

/**
 * A pen that lays solids into one buffer. Options carried by every call (merged over `set`):
 *   stuff what it is made of (STUFF), the element's own when left out
 *   tone  0 the element's colour, 1 its hot core, -1 its dark stone     born  seconds before it grows (or a function of t)
 *   drift metres it travels (strikes) or stands off at full spread (shots)   spin  turns about the flight axis, rad/s
 *   wheel the same about its own upright     wag   how loosely the free end moves     phase  where in the wave, t when left out
 *   sides facets of a rod     flat  thickness of a rod against its width     curve  points to round a coarse spine into
 *   vary  how uneven the sides are, 0..1
 * `fine` 0..1 is the tier's share of detail.
 */
export function sculptor(fine = 1) {
  const solid = heap(), air = heap();
  let base = {}, at = [0, 0, 0], turn = TURN, size = 1, part = 0, out = solid;
  const place = (v) => { const x = v[0] * size, y = v[1] * size, z = v[2] * size; return [turn[0] * x + turn[1] * y + turn[2] * z + at[0], turn[3] * x + turn[4] * y + turn[5] * z + at[1], turn[6] * x + turn[7] * y + turn[8] * z + at[2]]; };
  const of = (v, t) => typeof v === 'function' ? v(t) : v ?? 0;
  const less = (n, least) => max(least, round(n * (.5 + .5 * fine)));
  function put(p, spine, o, t, across = 0) {
    out.position.push(...place(p)); out.foot.push(...place(spine)); out.skin.push(o.stuff ?? S.own, across, of(o.phase ?? t, t), o.seed ?? jot(part));
    out.data.push(of(o.born, t), o.wheel ? 1000 + o.wheel : of(o.spin, t), of(o.wag, t), t); out.tone.push(typeof o.tone === 'function' ? o.tone(t, across) : o.tone ?? 0);
    out.drift.push(...(typeof o.drift === 'function' ? o.drift(t) : o.drift ?? [0, 0, 0]));
    return out.position.length / 3 - 1;
  }
  /** Round a coarse line, and its widths, into a smooth one. */
  function rounded(points, width, n) {
    const last = points.length - 1, w = typeof width === 'function' ? null : Array.isArray(width) ? width : points.map(() => width), get = (i) => points[max(0, min(last, i))];
    const mix = (a, b, c, d, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    const spine = along(n, (t) => { const f = min(last - 1e-6, t * last), i = floor(f), u = f - i; return [0, 1, 2].map((k) => mix(get(i - 1)[k], get(i)[k], get(i + 1)[k], get(i + 2)[k], u)); });
    return [spine, w ? along(n, (t) => { const f = min(last - 1e-6, t * last), i = floor(f), u = f - i; return max(0, mix(w[max(0, i - 1)], w[i], w[i + 1], w[min(last, i + 2)], u)); }) : width];
  }
  function rod(line, wide, opts = {}, closed = false) {
    const o = { ...base, ...opts }, flat = o.flat ?? 1, sides = fine < .6 && flat < .7 ? 4 : (o.sides ?? 5) > 5 ? less(o.sides, 5) : o.sides ?? 5, up = o.up ?? null, [spine, width] = o.curve ? rounded(line, wide, less(o.curve, 5)) : [line, wide], n = spine.length; let last = null, first = null; part++;
    for (let i = 0; i < n; i++) {
      const b = spine[closed ? (i + n - 1) % n : max(0, i - 1)], c = spine[closed ? (i + 1) % n : min(n - 1, i + 1)], t = n > 1 ? i / (n - 1) : 0;
      const d = unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]), ref = up ?? (abs(d[2]) > .9 ? [0, 1, 0] : [0, 0, 1]), s = unit(cross(d, ref)), q = cross(d, s), p = spine[i];
      const k = max(1e-4, typeof width === 'function' ? width(t) : Array.isArray(width) ? width[i] : width), root = o.root ? o.root(t) : p, ids = [];
      for (let j = 0; j < sides; j++) { const a = j / sides * TAU + PI / sides, h = o.vary ? 1 + (jot(part * 7 + j) - .5) * 2 * o.vary : 1, u = cos(a) * h, v = sin(a) * flat * h, lean = o.vary && i > 0 && i < n - 1 ? (jot(part * 5 + j * 3) - .5) * o.vary * 2.4 * k : 0; ids.push(put([p[0] + (s[0] * u + q[0] * v) * k + d[0] * lean, p[1] + (s[1] * u + q[1] * v) * k + d[1] * lean, p[2] + (s[2] * u + q[2] * v) * k + d[2] * lean], root, o, t, cos(a))); }
      if (last) join(last, ids); else first = ids;
      last = ids;
    }
    if (closed) join(last, first); else { cap(first, false); cap(last, true); }
  }
  const join = (a, b) => { const n = a.length; for (let k = 0; k < n; k++) { const j = (k + 1) % n; out.index.push(a[k], a[j], b[k], a[j], b[j], b[k]); } };
  const cap = (ids, end) => { for (let i = 1; i < ids.length - 1; i++) end ? out.index.push(ids[0], ids[i], ids[i + 1]) : out.index.push(ids[0], ids[i + 1], ids[i]); };
  const pen = {
    fine, /** Fewer of the lesser pieces on a slow device. */ few: (n) => fine < .6 ? Math.ceil(n * .55) : n,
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
      const a = unit(o.axis ?? [0, 1, 0]), sides = fine < .6 && w < .16 ? min(5, o.sides ?? 5) : o.sides ?? 6, n = sides > 6 ? less(sides * .6, 4) : 3;
      rod(along(n, (t) => { const k = n === 3 ? [-1, -.38, .42, 1][round(t * 3)] : -cos(t * PI); return [x + a[0] * k * h, y + a[1] * k * h, z + a[2] * k * h]; }), n === 3 ? [0, w, w * .86, 0] : (t) => sin(t * PI) * w, { root: () => [x, y, z], phase: 0, ...o, sides });
    },
    /** A grown crystal from a to b: six uneven faces, a waist, a point cut off at a slant. */
    crystal(a, b, w, o = {}) {
      const m = (t, k = 0) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t + (i !== 2 ? (jot(part * 3 + i + k) - .5) * w * .5 : 0));
      rod([a, m(.12), m(.68, 4), m(.86, 9), b], [w * .55, w * .86, w, w * .6, 0], { sides: 6, vary: .2, root: () => a, tone: (t) => t * 1.05 - .35, ...o });
    },
    /** A rock: a block with its corners struck off flat. `w` is one radius, or three. */
    boulder(p, w, o = {}) {
      o = { ...base, ...o }; part++; const seed = part * 11, r = Array.isArray(w) ? w : [w, w, w], { v, f } = block(max(0, (o.level ?? 1) - (fine < .6 ? 1 : 0))), cuts = Array.from({ length: 9 }, (_, i) => [unit([jot(seed + i) - .5, jot(seed + i + 20) - .5, jot(seed + i + 40) - .5]), .6 + jot(seed + i + 60) * .25]);
      const ids = v.map((q) => { let u = [...q]; for (const [d, k] of cuts) { const over = u[0] * d[0] + u[1] * d[1] + u[2] * d[2] - k; if (over > 0) u = [u[0] - d[0] * over, u[1] - d[1] * over, u[2] - d[2] * over]; } return put([p[0] + u[0] * r[0], p[1] + u[1] * r[1], p[2] + u[2] * r[2]], p, o, .5 + q[1] * .5, q[0]); });
      for (const i of f) out.index.push(ids[i]);
    },
    /** A flat plate of `points` (x, y) with its edges taken off, `thick` deep, standing in the xy plane at z. */
    plate(points, thick, z = 0, opts = {}) {
      const o = { ...base, ...opts }, m = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length], [0, 0]), c = [m[0], m[1], z], wide = max(...points.map(([x]) => abs(x - m[0]))), low = min(...points.map(([, y]) => y)), tall = max(...points.map(([, y]) => y)) - low; part++;
      const ring = (dz, k) => points.map(([x, y]) => { const px = m[0] + (x - m[0]) * k, py = m[1] + (y - m[1]) * k; return put([px, py, z + dz], c, o, (py - low) / tall, (px - m[0]) / wide); });
      const bevel = 1 - min(.22, thick * .5 / max(.05, min(wide, tall * .5))), a = ring(-thick / 2, bevel), b = ring(-thick * .18, 1), d = ring(thick * .18, 1), e = ring(thick / 2, bevel), n = points.length;
      for (const [p, q] of [[a, b], [b, d], [d, e]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.index.push(p[i], p[j], q[i], p[j], q[j], q[i]); }
      for (let i = 1; i < n - 1; i++) out.index.push(a[0], a[i + 1], a[i], e[0], e[i], e[i + 1]);
    },
    /** The thin half: a sheet `f(u, v)`, u 0..1 along and v -1..1 across, `tone` how much of it is there. */
    sheet(f, o = {}) {
      o = { ...base, ...o }; part++; out = air; const nu = less(o.n ?? 12, 5), nv = o.across ?? 2, rows = [];
      for (let i = 0; i <= nu; i++) { const u = i / nu, row = []; for (let j = 0; j <= nv; j++) { const v = j / nv * 2 - 1; row.push(put(f(u, v), o.root ? o.root(u) : f(u, 0), o, u, v)); } rows.push(row); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) out.index.push(rows[i][j], rows[i + 1][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      out = solid;
    },
    /** What streams back off a thing in flight: `n` crossed sheets, from z, `long` metres, `wide` at the shoulder. */
    wake({ n = 3, z = .1, long = 1.5, wide = .3, end = .35, twist = .6, wag = .12, ...o } = {}) {
      const k = fine < .6 ? 2 : n; for (let i = 0; i < k; i++) { const a = i / k * PI + .3; pen.sheet((u, v) => { const b = a + u * twist, w = wide * (sin(PI * min(1, u * 1.6 + .18)) * (1 - u) + end * u); return [cos(b) * v * w, sin(b) * v * w, z - u * long]; }, { n: 9, wag: (t) => t * t * wag, tone: (t) => min(1, t * 9 + .35) * (1 - t) ** .75, ...o }); }
    },
    /** A swung edge: an arc about the striker, thick behind the leading edge, drawn by its own motion, and the sheet it leaves. */
    sweep({ r = 2.3, from = -1.2, to = 1.2, y = 1, rise = 0, wide = .34, time = .11, start = 0, n = 18, bite = 1, deep = 1.1, thin = .95, ...o }) {
      const s = (t, k = 0) => { const a = from + (to - from) * t; return [sin(a) * (r - k), y + rise * (t - .5), cos(a) * (r - k)]; };
      rod(along(less(n, 8), s), (t) => wide * (sin(PI * min(1, t * .92 + .04)) ** .62) * (.45 + .55 * t ** bite) * min(1, (1 - t) * 7) ** .6 + .004, { sides: 6, flat: .2, up: [0, 1, 0], root: (t) => s(t, -wide * .25), born: (t) => start + t * time, tone: (t) => .15 + .6 * t, ...o });
      if (deep) pen.sheet((u, v) => { const w = deep * (.2 + .8 * sin(PI * min(1, u * .8 + .12))), p = s(u, (1 - v) * .5 * w - .04); p[1] -= (1 - v) * .12; return p; }, { n, across: 3, root: (t) => s(t, 0), born: (t) => start + t * time, drift: o.drift, wag: o.wag, tone: (t, v) => thin * (.25 + .75 * t) * ends(t) * (.55 + .45 * v) });
    },
    /** A ring of thin stuff thrown out from a place: dust, spray, light. */
    skirt([x, y, z], r0, r1, h, o = {}) { pen.sheet((u, v) => { const a = u * TAU, k = v * .5 + .5, r = r0 + (r1 - r0) * k; const w = .62 + .38 * sin(a * 3 + x * 7 + z * 5) * sin(a * 2 + z * 3); return [x + cos(a) * r * (1.1 - w * .15), y + h * w * sin(k * PI * .62), z + sin(a) * r * (1.1 - w * .15)]; }, { n: 18, across: 3, root: (u) => [x + cos(u * TAU) * r0, y, z + sin(u * TAU) * r0], ...o, tone: (t, v) => (o.tone ?? .8) * (.8 - .2 * v) * (.75 + .25 * sin(t * TAU * 5)) }); },
    /** A disc of thin stuff facing the striker. */
    disc([x, y, z], r0, r1, o = {}) { pen.sheet((u, v) => { const a = u * TAU, r = r0 + (r1 - r0) * (v * .5 + .5); return [x + cos(a) * r, y + sin(a) * r, z]; }, { n: 24, across: 2, root: () => [x, y, z], tone: .7, ...o }); },
  };
  return { pen, get vertices() { return solid.position.length / 3; }, /** { body, air }: `body` draws itself twice, once as its own dark edge. */ build() { return { body: solid.build(2), air: air.index.length ? air.build(1) : null }; } };
}

const circle = (r, n = 20, z = 0) => along(n, (t) => [cos(t * TAU) * r, sin(t * TAU) * r, z]).slice(0, -1);
const flat = (r, y = 0, n = 24) => along(n, (t) => [cos(t * TAU) * r, y, sin(t * TAU) * r]).slice(0, -1);
const ends = (t) => min(1, t * 6 + .1) * min(1, (1 - t) * 7);
const lens = (k = .8, a = .12) => (t) => sin(PI * min(1, t * k + a));

/** A tongue of flame from a, leaning by b, `h` long. */
const tongue = (p, [x, y, z], [dx, dy, dz], w, o = {}) => p.rod([[x, y, z], [x + dx * .22, y + dy * .34, z + dz * .22], [x + dx * .72 + dz * .1, y + dy * .68, z + dz * .72 - dx * .1], [x + dx, y + dy, z + dz]], [w * .7, w, w * .55, 0], { curve: 8, sides: 6, flat: .5, stuff: S.flame, wag: (t) => t * t * .2, ...o });
/** A leaf that grows out of a along b, cupped and pointed. */
const leaf = (p, a, b, w, o = {}) => p.rod([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + w * .5, (a[2] + b[2]) / 2], b], (t) => w * sin(PI * t ** .72) + .008, { curve: 8, sides: 6, flat: .14, stuff: S.leaf, ...o });
/** A toothed wheel facing +z. */
const gear = (p, r, teeth, o = {}) => {
  teeth = p.fine < .6 ? round(teeth * .7) : teeth;
  p.loop(circle(r, teeth * 2), r * .15, { sides: 6, flat: .75, stuff: S.brass, tone: .1, ...o }); p.loop(circle(r * .27, 12), r * .11, { sides: 6, stuff: S.brass, tone: -.4, ...o });
  for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU; p.rod([[cos(a) * r * 1.05, sin(a) * r * 1.05, 0], [cos(a) * r * 1.2, sin(a) * r * 1.2, 0], [cos(a) * r * 1.38, sin(a) * r * 1.38, 0]], [r * .15, r * .13, r * .06], { sides: 4, flat: .8, stuff: S.brass, tone: .3, ...o }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.rod([[cos(a) * r * .28, sin(a) * r * .28, 0], [cos(a + .16) * r * .62, sin(a + .16) * r * .62, 0], [cos(a) * r * .95, sin(a) * r * .95, 0]], [r * .1, r * .06, r * .09], { curve: 5, sides: 6, flat: .6, stuff: S.brass, tone: -.1, ...o }); }
};

/** What each Oath throws. */
export const SHOTS = {
  // A clinker of black crust, split by the fire inside it, with the kiln's flame torn back off it.
  fire(p) {
    p.boulder([0, 0, .22], [.25, .24, .33], { stuff: S.crust, level: 2 });
    const n = p.few(9); for (let i = 0; i < n; i++) { const a = i / n * TAU, l = .7 + jot(i) * .7, r = .19; tongue(p, [cos(a) * r, sin(a) * r, .3 - jot(i + 4) * .15], [cos(a + .7) * .12, sin(a + .7) * .12 + .06, -l], .12 + jot(i + 9) * .05, { flat: .6, tone: jot(i + 2) * .5 }); }
    for (let i = 0; i < 6; i++) { const a = i * 2.4; p.boulder([cos(a) * .38, sin(a) * .38, .1 - i * .16], .035 + jot(i) * .035, { stuff: S.crust, level: 0, spin: 5 + i % 3 }); }
    p.wake({ z: .35, long: 1.9, wide: .42, end: .5 });
  },
  // Three lances abreast that close on the mark, each grown from a collar of smaller ones.
  frost(p) {
    for (const [x, y, k] of [[0, .13, 1.15], [-.2, -.1, .85], [.2, -.1, .85]]) p.group({ at: [x * .55, y * .55, 0], size: k, drift: [x * 4, y * 3, -abs(x)] }, () => {
      p.crystal([0, 0, -.5], [0, 0, 1.0], .115); p.crystal([0, 0, -.42], [.02, .02, -.86], .08);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + x * 9; p.crystal([cos(a) * .05, sin(a) * .05, -.36 + jot(i) * .14], [cos(a) * .2, sin(a) * .2, -.72 - jot(i + 3) * .22], .05); }
      for (let i = 0; i < 3; i++) p.boulder([sin(i * 4) * .16, cos(i * 4) * .16, -.7 - i * .22], .03, { level: 0, stuff: S.ice, tone: .6, spin: 4 });
      p.wake({ n: 2, z: -.2, long: 1.3, wide: .16, end: .8, wag: .03 });
    });
  },
  // A discharge in three strands that will not lie still, forked where it kinks.
  storm(p) {
    const main = [[0, 0, .95], [.16, .1, .55], [-.15, -.05, .36], [.13, -.1, -.05], [-.17, .08, -.24], [.08, 0, -.62], [-.05, .05, -1.0]];
    p.rod(main, [0, .075, .09, .095, .08, .055, 0], { sides: 6, tone: .5 });
    for (const s of [1, -1]) p.rod(main.map(([x, y, z], i) => [x + sin(i * 2.4) * .13 * s, y + cos(i * 2.4) * .13 * s, z - .04]), [0, .035, .04, .04, .04, .03, 0], { sides: 4, tone: .5, wag: .06 });
    for (const [a, b, c, d] of [[[-.15, -.05, .36], [-.4, .1, .22], [-.31, .17, .04], [-.62, .28, -.22]], [[.13, -.1, -.05], [.38, -.22, -.12], [.31, -.28, -.32], [.56, -.34, -.62]], [[.16, .1, .55], [.34, .3, .4], [.28, .36, .22], [.42, .56, .02]]]) p.rod([a, b, c, d], [.06, .055, .05, 0], { sides: 5, wag: (t) => t * .08 });
    for (const [q, r] of [[[.16, .1, .55], .26], [[-.15, -.05, .36], .3], [[.13, -.1, -.05], .34], [[-.17, .08, -.24], .3]]) for (let i = 0; i < 3; i++) { const a = i * 2.1 + q[2] * 9, d = [cos(a), sin(a)]; p.rod([q, [q[0] + d[0] * r * .5 + .05, q[1] + d[1] * r * .4, q[2] + .06], [q[0] + d[0] * r * .7, q[1] + d[1] * r * .8, q[2] - .06], [q[0] + d[0] * r * 1.4, q[1] + d[1] * r * 1.2, q[2] - .16]], [.03, .026, .02, 0], { sides: 3, tone: .4, wag: (t) => t * .1 }); }
    p.wake({ z: .8, long: 2.1, wide: .5, end: .3, twist: .2 });
  },
  // A sea-serpent of standing water: crested, jawed, and it swims.
  water(p) {
    const y = (t) => .05 * sin(t * 8);
    p.rod(along(p.fine < .6 ? 14 : 22, (t) => [0, y(t), .55 - t * 1.95]), (t) => t < .12 ? .11 + t * 1.1 : .235 * (1 - (t - .12) / .88) ** .75 + .008, { sides: 10, tone: (t) => .1 + .15 * sin(t * 30), wag: (t) => t * .5 });
    p.rod([[0, .03, .48], [0, .1, .68], [0, .08, .84], [0, .02, 1.0]], [.15, .14, .1, .015], { curve: 7, sides: 8, flat: .62, tone: .2 }); p.rod([[0, -.05, .48], [0, -.13, .68], [0, -.13, .9]], [.12, .08, .01], { curve: 6, sides: 8, flat: .5, tone: -.2 });
    for (const s of [-1, 1]) { p.rod([[s * .1, .1, .5], [s * .2, .26, .28], [s * .24, .36, -.06]], [.06, .05, 0], { curve: 7, sides: 6, tone: .6 }); p.rod([[s * .12, -.02, .3], [s * .36, .1, .08], [s * .46, .16, -.3]], [.05, .15, 0], { curve: 8, sides: 6, flat: .16, up: [0, 1, 0], tone: (t) => t, wag: (t) => .1 + t * .12, phase: .2 }); p.gem([s * .1, .15, .7], .038, .038, { stuff: S.hot, sides: 8, tone: 1 }); }
    for (let i = 0; i < 7; i++) { const z = .36 - i * .2, h = .26 * (1 - i * .09); p.rod([[0, .1, z], [0, .14 + h * .7, z - .1], [0, .12 + h, z - .24]], [.1, .065, 0], { curve: 5, flat: .3, sides: 6, tone: (t) => .2 + t * .8, wag: (.55 - z) / 3.9, phase: (.55 - z) / 1.95 }); }
    for (let i = 0; i < 6; i++) p.gem([sin(i * 2.4) * .34, cos(i * 2.4) * .3, .1 - i * .24], .03 + jot(i) * .035, undefined, { sides: 7, tone: .3, wag: .2, phase: i });
    p.wake({ z: .35, long: 2, wide: .42, end: .6, twist: 1.4, wag: .4 });
  },
  // One great stone struck square, banded with a seam of ore, and the chips that sing round it.
  earth(p) {
    p.boulder([0, 0, 0], [.43, .4, .42], { level: 2 }); p.boulder([.16, .2, .1], [.26, .24, .28], { tone: -.35 }); p.boulder([-.2, -.16, -.12], [.27, .24, .24], { tone: -.2 });
    p.loop(circle(.415, 18).map(([x, y], i) => [x, y * .96, sin(i * 1.7) * .035]), .024, { stuff: S.hot, sides: 5, tone: .55 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; p.boulder([cos(a) * (.6 + jot(i) * .14), sin(a) * (.6 + jot(i) * .14), sin(a * 2) * .24], .05 + jot(i + 5) * .06, { level: 0, tone: -.2, spin: i % 2 ? 5 : 3.4 }); }
    p.group({ pitch: PI / 2 }, () => p.disc([0, 0, 0], .34, .78, { tone: .8, spin: 2 })); p.disc([0, 0, 0], .34, .8, { tone: .7, spin: 2 });
  },
  // A chakram of three feathered blades about a woven ring; it never stops turning.
  wind(p) {
    p.group({ wheel: 15 }, () => {
      p.loop(flat(.2, 0, 20), .045, { sides: 6, stuff: S.brass, tone: .2 }); p.loop(flat(.13, 0, 14), .02, { sides: 5, tone: 1 });
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const o = i / 3 * TAU - k * .26, m = 1 - k * .17; p.rod(along(p.fine < .6 ? 7 : 11, (t) => { const a = o + t * 1.75, r = .2 + t * .56 * m; return [cos(a) * r, .035 - k * .035 + t * t * .05, sin(a) * r]; }), (t) => .15 * lens(.86, .1)(t) + .004, { sides: 6, flat: .12, up: [0, 1, 0], tone: (t) => (k ? -.3 : .1) + t * .5 }); }
      for (let i = 0; i < 3; i++) p.sheet((u, v) => { const a = i / 3 * TAU - u * 1.9, r = .62 + v * .2; return [cos(a) * r, .02, sin(a) * r]; }, { n: 12, tone: (t) => 1 - t });
    });
    p.wake({ n: 2, z: .1, long: 1.4, wide: .55, end: .8, twist: 0 });
  },
  // A thorned seed that is already opening, with its first leaves and tendrils behind it.
  nature(p) {
    p.rod([[0, 0, .66], [0, 0, .42], [0, 0, .12], [0, 0, -.2], [0, 0, -.38]], [0, .15, .23, .17, .04], { curve: 9, sides: 9, stuff: S.bark });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.rod([[cos(a) * .19, sin(a) * .19, -.22], [cos(a) * .27, sin(a) * .27, .08], [cos(a + .25) * .17, sin(a + .25) * .17, .4], [cos(a + .4) * .02, sin(a + .4) * .02, .72]], [.05, .11, .08, 0], { curve: 7, sides: 6, flat: .3, up: [cos(a), sin(a), 0], stuff: S.leaf, tone: .1 }); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, z = .36 - i * .06; p.rod([[cos(a) * .19, sin(a) * .19, z], [cos(a) * .3, sin(a) * .3, z + .03], [cos(a) * .38, sin(a) * .38, z + .14]], [.04, .024, 0], { sides: 5, stuff: S.hot, tone: .7 }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; leaf(p, [cos(a) * .08, sin(a) * .08, -.26], [cos(a + .8) * .5, sin(a + .8) * .5, -.86 - jot(i) * .24], .16, { tone: jot(i) * .3, wag: (t) => t * .14 }); }
    for (let i = 0; i < 2; i++) p.rod(along(p.fine < .6 ? 9 : 16, (t) => { const a = i * PI + t * 9, r = .14 + t * .2; return [cos(a) * r, sin(a) * r, -.3 - t * 1.0]; }), (t) => .035 * (1 - t * .85), { sides: 5, stuff: S.leaf, tone: .2, wag: (t) => t * .1 });
    p.wake({ z: -.1, long: 1.7, wide: .5, end: 1, twist: 1.2 });
  },
  // A blown flask of bitterglass, bound at the neck, half full and swinging.
  poison(p) {
    p.rod([[0, -.36, 0], [0, -.34, 0], [0, -.24, 0], [0, -.08, 0], [0, .07, 0], [0, .15, 0], [0, .24, 0], [0, .42, 0], [0, .46, 0], [0, .48, 0]], [.1, .2, .3, .335, .25, .12, .085, .08, .125, .1], { sides: 14, stuff: S.glass });
    p.loop(flat(.095, .2, 14), .03, { sides: 6, stuff: S.brass, tone: 0 }); p.loop(flat(.092, .27, 14), .018, { sides: 5, stuff: S.brass, tone: .2 }); p.rod([[0, .43, 0], [0, .54, 0], [0, .6, 0]], [.075, .085, .06], { sides: 9, stuff: S.bark });
    p.rod([[.09, .22, 0], [.24, .2, .05], [.28, .04, .1]], [.018, .02, .03], { curve: 6, stuff: S.bark }); p.plate([[.21, -.1], [.36, -.1], [.36, .06], [.21, .06]], .03, .11, { stuff: S.script, tone: .2 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4; p.gem([cos(a) * (.3 + i * .02), -.1 + i * .08, sin(a) * .3 - .15 - i * .07], .035 + jot(i) * .045, undefined, { sides: 8, stuff: S.venom, tone: .3, wag: .2, phase: i }); }
    p.wake({ z: .1, long: 1.3, wide: .4, end: .5, wag: .2 });
  },
  // A long lance of cut light through an open lotus.
  light(p) {
    p.rod([[0, 0, -1.25], [0, 0, -.3], [0, 0, .55], [0, 0, .76], [0, 0, 1.4]], [0, .05, .06, .15, 0], { sides: 6, tone: .35 }); p.rod([[0, 0, .3], [0, 0, .52], [0, 0, .7]], [.05, .11, .05], { sides: 8, stuff: S.brass, tone: .5 });
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const a = (i + k * .5) / 6 * TAU, r = .42 - k * .09, z = .52 - k * .15; p.rod(along(p.fine < .6 ? 4 : 6, (t) => [cos(a) * r * sin(t * 1.9), sin(a) * r * sin(t * 1.9), z + sin(t * 2.4) * .1 - t * .32]), (t) => .115 * lens(.86, .1)(t) + .003, { flat: .22, sides: 6, up: [cos(a), sin(a), .001], tone: k * .35, spin: k % 2 ? -2 : 2 }); }
    p.loop(circle(.54, 28, .1), .016, { sides: 4, stuff: S.brass, tone: 1, spin: -3 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.rod([[cos(a) * .54, sin(a) * .54, .16], [cos(a) * .6, sin(a) * .6, .1], [cos(a) * .72, sin(a) * .72, -.06]], [0, .032, 0], { sides: 4, tone: .8, spin: -3 }); }
    p.wake({ n: 4, z: .5, long: 2.1, wide: .55, end: .15, twist: 0, wag: 0 });
  },
  // A small world with its rings and its two moons; night can be seen inside it.
  cosmic(p) {
    p.gem([0, 0, 0], .36, .36, { sides: 18 });
    p.group({ pitch: 1.15, roll: .4 }, () => { p.loop(circle(.6, 34), .05, { sides: 6, flat: .22, up: [0, 0, 1], stuff: S.brass, tone: -.2 }); p.loop(circle(.73, 34), .018, { sides: 5, stuff: S.hot, tone: .6 }); p.disc([0, 0, .01], .42, .95, { tone: .95 }); for (let i = 0; i < 10; i++) { const a = i * .628 + jot(i); p.boulder([cos(a) * .83, sin(a) * .83, 0], .022 + jot(i) * .03, { level: 0, stuff: S.stone, tone: -.3 }); } });
    p.gem([.92, 0, .1], .12, undefined, { sides: 12, stuff: S.stone, tone: .5, spin: 5 }); p.gem([-.5, .66, -.12], .08, undefined, { sides: 10, stuff: S.hot, tone: .8, spin: 5 }); p.gem([-.2, -.82, .1], .06, undefined, { sides: 8, stuff: S.stone, tone: -.4, spin: 5 });
    p.wake({ z: .1, long: 1.7, wide: .48, end: .4, twist: 1.6 });
  },
  // A raven cut out of the dark: every flight feather its own, and smoke where the wings end.
  shadow(p) {
    p.rod([[0, .02, .52], [0, .07, .42], [0, .06, .28], [0, .01, 0], [0, 0, -.25], [0, .02, -.46]], [.05, .105, .11, .155, .11, .03], { curve: 10, sides: 8, stuff: S.feather, tone: -.6 }); p.rod([[0, .06, .48], [0, .055, .62], [0, 0, .78]], [.055, .04, 0], { curve: 5, sides: 6, stuff: S.brass, tone: -.8 });
    for (const s of [-1, 1]) {
      p.rod([[s * .06, .06, .2], [s * .42, .22, .3], [s * .8, .14, .12]], [.08, .065, .02], { curve: 7, sides: 6, stuff: S.feather, tone: -.7, wag: (t) => t * .4, phase: (t) => t * .12 });
      const n = p.fine < .6 ? 6 : 9; for (let i = 0; i < n; i++) { const k = i / (n - 1), x = .12 + k * .66, l = .42 + k * .34; p.rod([[s * x, .08 + sin(k * 3) * .13, .2 + sin(k * 3) * .08], [s * (x + l * .32 * k), .1 + sin(k * 3) * .1, -.02 - l * .42], [s * (x + l * .72 * k), .02 + k * .08, .1 - l * (1.15 - k * .35)]], [.05, .075, .006], { curve: 6, flat: .14, up: [0, 1, 0], sides: 6, stuff: S.feather, tone: (t) => t * .5 - .7 + (i % 2) * .15, wag: (t) => (x + t * k * .3) * .5, phase: x * .15 }); }
      p.gem([s * .075, .11, .47], .024, undefined, { stuff: S.hot, sides: 7, tone: 1 });
      p.sheet((u, v) => [s * (.75 + u * .3 + v * .14), .1 + v * .05, .1 - u * 1.3], { n: 8, wag: (t) => .38 + t * .2, phase: (t) => .1 + t * .5, tone: (t) => 1 - t });
    }
    for (let i = -2; i <= 2; i++) p.rod([[i * .03, 0, -.36], [i * .08, .01, -.62], [i * .14, .03, -.94 + abs(i) * .06]], [.03, .07, .01], { curve: 5, flat: .14, up: [0, 1, 0], sides: 6, stuff: S.feather, tone: -.5, wag: (t) => t * .1 });
    p.wake({ n: 2, z: -.1, long: 1.4, wide: .3, end: .7 });
  },
  // A barbed head, still wet, on two strands of its own cord.
  blood(p) {
    p.rod([[0, 0, .95], [0, 0, .6], [0, 0, .4], [0, 0, .24]], [0, .1, .165, .05], { sides: 6, flat: .55, tone: .2 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.rod([[cos(a) * .06, sin(a) * .06, .44], [cos(a) * .25, sin(a) * .25, .3], [cos(a) * .34, sin(a) * .34, .02], [cos(a) * .27, sin(a) * .27, -.2]], [.05, .068, .045, 0], { curve: 8, sides: 6, flat: .7 }); }
    for (const s of [0, PI]) p.rod(along(p.fine < .6 ? 12 : 22, (t) => { const a = s + t * 13, r = .055 * (1 - t * .3); return [cos(a) * r, sin(a) * r, .34 - t * 1.55]; }), (t) => .05 * (1 - t * .8), { sides: 6, tone: -.2, wag: (t) => t * .16 });
    for (let i = 0; i < p.few(9); i++) { const z = -.1 - i * .17, x = sin(i * 2) * (.13 + jot(i) * .1), y = cos(i * 2) * (.13 + jot(i) * .1), w = .028 + jot(i + 3) * .035; p.rod([[x, y, z + w * 1.6], [x, y, z + w * .6], [x, y, z - w * .4], [x * .9, y * .9, z - w * 4]], [0, w, w * .8, 0], { curve: 6, sides: 7, tone: .1, wag: .12, phase: i * .2 }); }
    p.wake({ z: .3, long: 1.9, wide: .26, end: .5, twist: 2.4, wag: .16 });
  },
  // Five lacquered cards of one hand, dealt wide and gathered at the mark.
  arcane(p) {
    for (let i = 0; i < 5; i++) { const k = i - 2; p.group({ at: [k * .1, abs(k) * -.03, -abs(k) * .1], pitch: .85, yaw: k * -.16, roll: k * .2, drift: [k * .4, (2 - abs(k)) * .22 - .15, -abs(k) * .2] }, () => {
      const c = .04; p.plate([[-.19 + c, -.3], [.19 - c, -.3], [.19, -.3 + c], [.19, .3 - c], [.19 - c, .3], [-.19 + c, .3], [-.19, .3 - c], [-.19, -.3 + c]], .036, 0, { tone: k % 2 ? 0 : -.5 });
      for (const z of [.024, -.024]) p.loop([[-.16, -.26, z], [.16, -.26, z], [.16, .26, z], [-.16, .26, z]], .013, { sides: 4, stuff: S.brass, tone: .9 }); p.gem([0, 0, .03], .06, .1, { sides: 4, stuff: S.hot, tone: .8, flat: .5 });
      p.sheet((u, v) => [v * .16, -.28 - u * 1.1, 0], { n: 7, tone: (t) => (1 - t) * .95 }); }); }
    p.loop(circle(.3, 6, -.25), .016, { sides: 4, stuff: S.hot, tone: .5, spin: 4 }); p.disc([0, 0, -.25], .16, .46, { spin: -3, tone: .8 });
  },
  // The escape wheel out of the clock, toothed, pinned, still counting, with the pinion it drives.
  time(p) {
    p.group({ yaw: PI / 2 }, () => {
      gear(p, .42, 14); p.gem([0, 0, 0], .07, .1, { sides: 10, axis: [0, 0, 1], stuff: S.hot, tone: .9 });
      p.group({ at: [.5, -.44, .08], size: .42 }, () => gear(p, .42, 8, { tone: -.2 }));
      p.rod([[0, -.08, .1], [0, .2, .11], [0, .42, .1]], [.02, .05, 0], { sides: 4, flat: .4, stuff: S.hot, tone: .9 }); p.rod([[-.06, -.02, -.1], [.16, .04, -.11], [.3, .08, -.1]], [.02, .045, 0], { sides: 4, flat: .4, stuff: S.hot, tone: .9 });
      p.disc([0, 0, 0], .58, .84, { tone: .6 });
    });
  },
  // A slug turned on a lathe, in its driving bands, on the light that threw it.
  tech(p) {
    p.rod([[0, 0, .98], [0, 0, .72], [0, 0, .5], [0, 0, .47], [0, 0, .1], [0, 0, .07], [0, 0, -.26], [0, 0, -.3], [0, 0, -.46]], [.015, .1, .155, .13, .13, .16, .16, .12, .1], { sides: 8, tone: (t) => t < .2 ? .9 : 0 });
    for (const [z, r] of [[.32, .24], [-.02, .28], [-.34, .31]]) { p.loop(circle(r, 8, z), .042, { sides: 4, flat: .7, tone: .2, spin: 9 }); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; p.gem([cos(a) * r, sin(a) * r, z + .045], .035, .05, { sides: 6, stuff: S.hot, tone: .7, axis: [0, 0, 1], spin: 9 }); } }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; p.rod([[cos(a) * .13, sin(a) * .13, -.05], [cos(a) * .3, sin(a) * .3, -.42], [cos(a) * .37, sin(a) * .37, -.62], [cos(a) * .37, sin(a) * .37, -.84]], [.07, .1, .075, .02], { sides: 6, flat: .22, tone: .1 }); }
    p.rod([[0, 0, -.46], [0, 0, -.6], [0, 0, -.9], [0, 0, -1.35]], [.07, .11, .06, 0], { curve: 7, sides: 8, stuff: S.plasma, wag: (t) => t * .05 }); p.wake({ z: -.2, long: 1.9, wide: .4, end: .3, twist: 0, wag: 0 });
  },
};

/** How long each strike stands: seconds to grow, to hold, to go. */
export const STRIKE_TIME = { fire: { rise: .08, hold: .12, fall: .26 }, frost: { rise: .06, hold: .3, fall: .26 }, storm: { rise: .02, hold: .1, fall: .11 }, water: { rise: .1, hold: .12, fall: .3 }, earth: { rise: .06, hold: .26, fall: .28 }, wind: { rise: .05, hold: .1, fall: .22 },
  nature: { rise: .06, hold: .2, fall: .26 }, poison: { rise: .05, hold: .17, fall: .24 }, light: { rise: .05, hold: .16, fall: .24 }, cosmic: { rise: .07, hold: .14, fall: .26 }, shadow: { rise: .04, hold: .11, fall: .26 }, blood: { rise: .05, hold: .12, fall: .28 },
  beast: { rise: .04, hold: .1, fall: .16 }, arcane: { rise: .05, hold: .15, fall: .2 }, time: { rise: .04, hold: .28, fall: .2 }, tech: { rise: .03, hold: .14, fall: .2 } };

/** How each Oath strikes. `s` is the hand (1 or -1), `end` true for the blow that closes the chain. */
export const STRIKES = {
  // No Oath's: four ragged gashes hung in the air where a creature's claws went through it.
  beast(p, s) {
    for (let k = 0; k < 4; k++) { const o = (k - 1.5) * .34, n = 9, at = (t) => [(-1.25 + 2.5 * t) * s, 1.5 + o - (t - .5) * .9 + (round(t * n) % 2 ? .05 : -.05), 1.35 + sin(t * PI) * (1.05 - abs(o) * .3)]; p.rod(along(n, at), (t) => .13 * lens(.86, .07)(t) * (round(t * n) % 2 ? 1.15 : .8) + .004, { sides: 6, flat: .5, born: (t) => k * .008 + t * .06, tone: (t) => t * 1.2 - .5 }); p.sheet((u, v) => { const q = at(u); q[1] += v * .16; q[2] -= .05; return q; }, { born: (t) => k * .008 + t * .06, tone: (t) => .3 + t * .6 }); }
  },
  // A bar of clinker swung low with the fire standing up off it; the closer lets the kiln door fall.
  fire(p, s, end) {
    p.sweep({ from: -1.35 * s, to: 1.35 * s, r: 2.35, y: .85, rise: .35 * s, wide: end ? .34 : .26, flat: .42, stuff: S.crust, sides: 6, deep: end ? 1.7 : 1.35 });
    const n = p.few(end ? 20 : 15);
    for (let i = 0; i < n; i++) { const t = (i + jot(i) * .8) / n, a = (-1.3 + 2.55 * t) * s, r = 2.42 + (jot(i + 3) - .5) * .3, h = (end ? 1.75 : 1.05) * (.35 + .65 * jot(i + 7)) * (.55 + .45 * sin(PI * min(1, t + .1))), y = .72 + (t - .5) * .35; tongue(p, [sin(a) * r, y, cos(a) * r], [-cos(a) * s * h * .5, h, sin(a) * s * h * .5], (.13 + jot(i + 5) * .1) * (end ? 1.25 : 1), { born: .02 + t * .11, drift: [sin(a) * .35, .55, cos(a) * .35], tone: jot(i + 1) * .4 }); }
    for (let i = 0; i < 9; i++) { const a = (-1.1 + i * .27) * s; p.boulder([sin(a) * 2.6, .9 + jot(i) * .5, cos(a) * 2.6], .04 + jot(i + 2) * .05, { stuff: S.crust, level: 0, born: .04 + i * .012, drift: [sin(a) * .9, .5 + jot(i) * .6, cos(a) * .9] }); }
    p.sheet((u, v) => { const a = (-1.3 + 2.6 * u) * s; return [sin(a) * 2.5, .8 + (v * .5 + .5) * (end ? 1.5 : 1), cos(a) * 2.5]; }, { n: 18, across: 3, root: (u) => { const a = (-1.3 + 2.6 * u) * s; return [sin(a) * 2.45, .7, cos(a) * 2.45]; }, born: (t) => .02 + t * .11, wag: .05, tone: (t, v) => ends(t) * (.95 - .75 * (v * .5 + .5) ** .8) });
  },
  // Nothing swings: the ground answers in a file of ice, taller as it goes, over a sheet of rime.
  frost(p, s, end) {
    const rows = end ? 6 : 5;
    for (let i = 0; i < rows; i++) for (let j = 0; j < (end ? 3 : 2); j++) {
      const k = i * 7 + j * 3, z = .8 + i * .46 + (jot(k) - .5) * .2, x = (j - (end ? 1 : .5)) * (.26 + i * .12) * 1.5 * s + (jot(k + 1) - .5) * .25, h = (.6 + i * .3) * (end ? 1.3 : 1) * (.6 + .5 * jot(k + 2)), o = { born: i * .024 + j * .012 };
      p.crystal([x, -.1, z], [x * 1.25 + (jot(k + 5) - .5) * .3, h, z + .2 + jot(k + 4) * .2], .15 + h * .055, o); for (let q = 0; q < p.few(2) - (p.fine < .6 ? 1 : 0); q++) { const a = jot(k + q * 9) * TAU, l = h * (.3 + jot(k + q) * .25); p.crystal([x + cos(a) * .12, -.08, z + sin(a) * .12], [x + cos(a) * .42, l, z + sin(a) * .42], .08 + l * .05, o); }
      if (i % 2) p.boulder([x, h * .8, z], .045 + jot(k) * .04, { level: 0, tone: .5, born: i * .024 + .03, drift: [(jot(k + 6) - .5) * 1.4, .5, .5] });
    }
    p.sheet((u, v) => [v * (.35 + u * .75), .04 + (1 - v * v) * .05, .5 + u * 2.8], { n: 10, across: 4, born: (t) => t * .12, root: (u) => [0, 0, .5 + u * 2.8], tone: .95 }); p.sheet((u, v) => [v * (.4 + u * .8) + .1, .1 + u * .9 * (1 - v * v), .8 + u * 2.6], { n: 9, across: 4, born: (t) => t * .12, tone: (t) => .75 * (1 - t * .4), drift: [0, .25, .3] });
  },
  // The relay closes: bolts come down on the mark and one runs across it, and the ground stays lit where they stood.
  storm(p, s, end) {
    for (let i = 0; i < (end ? 5 : 3); i++) {
      const x = (i - (end ? 2 : 1)) * .62 * s, z = 2.25 - abs(i - 1) * .3, k = (n) => (jot(i * 13 + n * 29) - .5) * .62, b = i * .03, n = 9, w = i === (end ? 2 : 1) ? 1.35 : .9;
      const line = along(n, (t) => [x * (1.8 - t * .8) + (t > 0 && t < 1 ? k(round(t * n)) : 0), 4.1 * (1 - t), z - .9 * (1 - t) + (t < 1 ? k(round(t * n) + 40) * .5 : 0)]);
      p.rod(line, (t) => (.05 + .07 * sin(PI * min(1, t * .8 + .15))) * w, { sides: 6, born: b }); p.rod(line.map(([a, c, d], j) => [a + sin(j * 2.1) * .13, c, d + cos(j * 2.1) * .13]), .028, { sides: 4, tone: .6, born: b + .01, wag: .08 });
      for (const j of [3, 6]) { const [a, c, d] = line[j], q = (j === 3 ? -1 : 1) * (i % 2 ? 1 : -1); p.rod([line[j], [a + q * .3, c - .25, d + .1], [a + q * .24, c - .45, d + .15], [a + q * .62, c - .85, d + .3]], [.06 * w, .05, .045, 0], { sides: 5, born: b + .012 }); }
      for (let j = 0; j < p.few(5); j++) { const a = j / p.few(5) * TAU + i; p.rod([[x, .06, z], [x + cos(a + .4) * .3, .1, z + sin(a + .4) * .3], [x + cos(a) * .5, .05, z + sin(a) * .5], [x + cos(a + .2) * .85, .04, z + sin(a + .2) * .85]], [.06, .045, .04, 0], { sides: 4, born: b + .015, tone: .1 }); }
      p.sheet((u, v) => [x * (1.8 - u * .8) + v * .42, 4.1 * (1 - u), z - .9 * (1 - u) - .05], { n: 9, born: b, tone: (t, v) => .8 * (1 - v * v) * ends(t) });
    }
    const arc = (t) => { const a = (-1.15 + 2.3 * t) * s; return [sin(a) * 2.2, 1.1 + (round(t * 11) % 2 ? 1 : -1) * (.12 + jot(round(t * 11)) * .22), cos(a) * 2.2]; }; p.rod(along(11, arc), (t) => .1 * lens(1, .06)(t) + .01, { sides: 5, born: (t) => t * .06, tone: .2 }); p.sheet((u, v) => { const a = (-1.15 + 2.3 * u) * s; return [sin(a) * 2.2, 1.1 + v * .5, cos(a) * 2.2]; }, { n: 14, across: 4, born: (t) => t * .06, tone: (t, v) => .9 * ends(t) * (1 - v * v) });
    p.skirt([0, .05, 2.2], .2, end ? 1.6 : 1.15, .12, { tone: .8, born: .02 });
  },
  // One wave stood up, hollow, curling over and breaking as it passes.
  water(p, s, end) {
    const h = end ? 1.3 : 1, at = (t) => (-1.5 + 2.95 * t) * s;
    p.sweep({ from: -1.5 * s, to: 1.4 * s, r: 2.42, y: .5, rise: .35 * s, wide: .34, time: .14, bite: .4, flat: .6, sides: 8, tone: -.2, deep: 1.2, drift: [0, -.05, 0] });
    p.rod(along(p.fine < .6 ? 14 : 22, (t) => { const a = at(t), r = 2.55 + sin(t * 9) * .06; return [sin(a) * r, (.62 + sin(t * PI) ** .7 * .95) * h, cos(a) * r]; }), (t) => .22 * h * lens(.94, .04)(t) + .004, { sides: 8, flat: .55, up: [0, 1, 0], born: (t) => .03 + t * .14, root: (t) => { const a = at(t); return [sin(a) * 2.35, .5, cos(a) * 2.35]; }, drift: (t) => [sin(at(t)) * .5, -.35, cos(at(t)) * .5], tone: (t) => .55 + .3 * sin(t * 23) });
    p.sheet((u, v) => { const a = at(u), k = v * .5 + .5, r = 2.42 - sin(k * PI) * .34 + k * .22; return [sin(a) * r, .45 + k * (.2 + sin(u * PI) ** .7 * .95) * h, cos(a) * r]; }, { n: 20, across: 4, born: (t) => .015 + t * .14, root: (u) => { const a = at(u); return [sin(a) * 2.35, .4, cos(a) * 2.35]; }, drift: (t) => [sin(at(t)) * .28, -.18, cos(at(t)) * .28], tone: ends });
    for (let i = 0; i < p.few(18); i++) { const t = (i + jot(i * 3)) / p.few(18), a = at(t), r = 2.6 + jot(i) * .7, w = .03 + jot(i + 5) ** 2 * .09; p.gem([sin(a) * r, (.7 + sin(t * PI) ** .7 * .95 + (jot(i * 7 + 9) - .4) * .9) * h, cos(a) * r], w, w * 1.25, { sides: 7, born: .05 + t * .12, drift: [sin(a) * .8, .35 + jot(i) * .3, cos(a) * .8], tone: .35 }); }
  },
  // A maul of dressed bedrock, iron-bound, and the street breaking round it.
  earth(p, s, end) {
    const z = 2.05, k = end ? 1.35 : 1, root = () => [0, .7, 0];
    p.group({ at: [.3 * s, 0, z], roll: -.22 * s, size: k }, () => {
      const sq = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]];
      p.rod([[0, .02, 0], [0, .12, 0], [0, .34, 0], [0, .38, 0], [0, .86, 0], [0, .9, 0], [0, 1.12, 0], [0, 1.22, 0]], [.5, .6, .6, .5, .5, .6, .6, .5], { sides: 4, vary: .05, root, seed: .3, tone: -.1 });
      for (const y of [.26, .98]) p.loop(sq(.43, y), .06, { sides: 4, flat: .8, stuff: S.brass, tone: -.55, root }); for (const y of [.26, .98]) for (const [x, , q] of sq(.44, y)) p.gem([x, y, q], .075, .09, { sides: 6, stuff: S.brass, tone: .1, root });
      p.loop(sq(.365, .62), .03, { sides: 4, stuff: S.hot, tone: .4, root }); p.rod([[0, .62, -.1], [-.05 * s, .85, -.6], [-.2 * s, 1.5, -1.5]], [.095, .075, .085], { curve: 6, sides: 8, stuff: S.bark, root }); for (const k of [.3, .9]) p.gem([-.2 * s * k, .62 + .86 * k, -.1 - 1.36 * k], .11, .06, { sides: 8, axis: [-.1 * s, .5, -1], stuff: S.brass, tone: -.2, root });
    });
    const n = end ? 13 : 10; for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, r = (.78 + jot(i) * .35) * k, h = .34 + jot(i + 3) * .5, w = .2 + jot(i + 6) * .14; p.group({ at: [cos(a) * r + .3 * s, 0, z + sin(a) * r], yaw: -a + PI / 2, pitch: .45 + jot(i + 9) * .3 }, () => p.plate([[-w, -.12], [w * .9, -.12], [w, h * .6], [w * .5, h], [-w * .4, h * 1.15], [-w * 1.1, h * .7]], .17, 0, { born: .05 + (i % 2) * .02, drift: [0, .22, .34], tone: i % 3 ? -.35 : .1 })); }
    for (let i = 0; i < 12; i++) { const a = i * 2.4; p.boulder([cos(a) * .8 * k + .3 * s, .25, z + sin(a) * .8 * k], .05 + jot(i) * .09, { level: 0, born: .05 + jot(i) * .03, drift: [cos(a) * .9, .5 + jot(i + 1) * 1, sin(a) * .9], tone: -.2 }); }
    p.skirt([.3 * s, -.05, z], .55 * k, 1.7 * k, .6, { across: 3, born: .05, drift: [0, .25, 0], tone: 1 });
  },
  // Four cuts of wind, feathered, one above the other, that keep going.
  wind(p, s, end) {
    for (let k = 0; k < (end ? 6 : 4); k++) { const f = (k % 2 ? -1 : 1) * s, r = 1.95 + (k % 3) * .22, y = .45 + k * (end ? .32 : .36), o = { from: (-1.05 + (k % 2) * .15) * f, to: (1.05 - (k % 2) * .1) * f, rise: (k % 2 ? .3 : -.3), time: .07, start: k * .028, drift: [0, 0, 1.7] };
      p.sweep({ ...o, r, y, wide: .27, n: 15, flat: .1, up: [0, .72, -.7], deep: 1.15, tone: (t) => t * .75 }); p.sweep({ ...o, r: r - .17, y: y - .03, wide: .17, n: 10, flat: .1, up: [0, .72, -.7], deep: 0, tone: -.35 }); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) * .27; p.rod([[sin(a) * 2.2, .5 + jot(i) * 1.3, cos(a) * 2.2], [sin(a) * 2.3 + .1, .56 + jot(i) * 1.3, cos(a) * 2.4], [sin(a) * 2.3, .5 + jot(i) * 1.3, cos(a) * 2.65]], [0, .045, 0], { curve: 5, flat: .2, up: [0, 1, 0], tone: .1, born: .04 + jot(i) * .06, drift: [sin(a), .4, 2.4] }); }
  },
  // A bramble uncoils like a whip and flowers where it stops.
  nature(p, s, end) {
    const path = (t) => { const a = (-1.5 + 1.62 * t) * s, r = .8 + 1.75 * t; return [sin(a) * r + sin(t * 9) * .15, 1.2 + sin(t * 7) * .32 * (1 - t * .4), cos(a) * r]; }, born = (t) => t * .12;
    p.rod(along(p.fine < .6 ? 16 : 26, path), (t) => .115 * (1 - t * .5), { sides: 8, born, stuff: S.bark }); p.rod(along(p.fine < .6 ? 18 : 32, (t) => { const q = path(t), a = t * 26; return [q[0] + cos(a) * .12, q[1] + sin(a) * .12, q[2]]; }), (t) => .042 * (1 - t * .4), { sides: 5, born, tone: .2, stuff: S.leaf });
    const m = p.few(13) + 1; for (let i = 1; i < m; i++) { const t = i / m, q = path(t), d = i % 2 ? 1 : -1; p.rod([q, [q[0] + .02 * d, q[1] + .18 * d, q[2] + .04], [q[0] + .08 * d, q[1] + .3 * d, q[2] + .14]], [.055, .032, 0], { sides: 5, born: t * .12 + .02, stuff: S.hot, tone: .6 }); leaf(p, q, [q[0] + (.2 + jot(i) * .22) * s, q[1] - d * (.22 + jot(i + 3) * .2), q[2] + .2], .1 + jot(i + 5) * .05, { born: t * .12 + .03, tone: jot(i) * .4 }); }
    const e = path(1), n = end ? 9 : 6;
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * TAU, l = (end ? .85 : .58) * (1 - k * .35); p.rod(along(p.fine < .6 ? 4 : 6, (t) => [e[0] + cos(a) * t * l, e[1] + sin(a) * t * l, e[2] + .06 + k * .06 + sin(t * 2.4) * .2]), (t) => .17 * (1 - k * .2) * lens(.85, .1)(t) + .004, { sides: 6, flat: .16, up: [0, 0, 1], born: .12 + i * .008 + k * .015, stuff: S.leaf, tone: .45 + k * .5 }); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.gem([e[0] + cos(a) * .09, e[1] + sin(a) * .09, e[2] + .24], .035, .045, { sides: 7, born: .14, stuff: S.hot, tone: .5 }); } p.gem([e[0], e[1], e[2] + .16], .12, undefined, { sides: 9, born: .12, stuff: S.bark });
    p.sheet((u, v) => { const q = path(u); return [q[0], q[1] + v * .55, q[2] - .05]; }, { n: 18, across: 3, born, tone: (t) => .3 + t * .7, drift: [0, -.2, .2] });
  },
  // Two pairs of fangs close on the mark, strung with what they carry.
  poison(p, s, end) {
    const z = 2.15, k = end ? 1.35 : 1, X = end ? [-.62, -.22, .22, .62] : [-.34, .34];
    for (const u of [1, -1]) for (const x of X) { const q = (t) => [x * k * (1 - t * .25), 1.15 + u * k * (1.3 - t * 1.02), z - .5 + sin(t * 2.3) * .7 * k], o = { born: u > 0 ? 0 : .025, root: () => [x * k, 1.15 + u * k * 1.3, z - .35], drift: [0, -u * .24, 0] };
      p.rod(along(p.fine < .6 ? 7 : 11, q), (t) => .19 * k * (1 - t) ** .62 + .004, { sides: 8, stuff: S.venom, tone: (t) => 1.15 - t, ...o }); p.loop(along(10, (t) => { const c = q(.09); return [c[0] + cos(t * TAU) * .2 * k, c[1], c[2] + sin(t * TAU) * .2 * k]; }).slice(0, -1), .055 * k, { sides: 6, tone: -.6, ...o }); }
    for (const u of [1, -1]) { p.rod(along(12, (t) => [(t - .5) * 2.1 * k, 1.15 + u * k * (.86 + sin(t * PI) * .5), z - .75 + sin(t * PI) * .5]), (t) => .19 * lens(1, .03)(t) + .02, { sides: 8, tone: -.75, drift: [0, -u * .24, 0] }); for (let i = 0; i < p.few(7); i++) { const t = (i + .5) / p.few(7); p.gem([(t - .5) * 1.9 * k, 1.15 + u * k * (1 + sin(t * PI) * .5), z - .75 + sin(t * PI) * .5], .1, .13, { sides: 6, flat: .5, tone: -.3, drift: [0, -u * .24, 0] }); } }
    for (const x of X) p.sheet((u, v) => [x * k * .8 + v * .11 * (1 - sin(u * PI) * .6), 1.15 + (.95 - u * 1.9) * k, z - .1 + sin(u * PI) * .25], { n: 8, born: .04, tone: (t) => .95 * ends(t) });
    for (let i = 0; i < p.few(11); i++) { const w = .03 + jot(i) * .05; p.rod([[sin(i * 4) * .55, 1.3 + cos(i * 3) * .35 + w * 3, z + .1 + i % 2 * .2], [sin(i * 4) * .55, 1.3 + cos(i * 3) * .35, z + .1 + i % 2 * .2], [sin(i * 4) * .55, 1.3 + cos(i * 3) * .35 - w, z + .1 + i % 2 * .2]], [0, w, 0], { curve: 5, sides: 7, born: .07 + i * .012, drift: [sin(i * 4) * .4, -.9, .2], tone: .5 }); }
  },
  // A pillar and a bar of cut daylight, the engraved ring they stand in, and what falls from them.
  light(p, s, end) {
    const z = 2.1, h = end ? 2.2 : 1.6, c = () => [0, 1.35, z];
    p.rod([[0, 1.35 + h, z], [0, 1.95, z], [0, 1.35, z], [0, .75, z], [0, 0, z]], [0, .12, .2, .12, 0], { sides: 6, flat: .7, tone: .5, born: (t) => t * .05 }); p.rod([[-1.4 * s, 1.35, z], [-.45 * s, 1.35, z], [0, 1.35, z], [.45 * s, 1.35, z], [1.4 * s, 1.35, z]], [0, .1, .17, .1, 0], { sides: 6, flat: .7, tone: .4, born: (t) => .03 + t * .05 });
    for (const [r, w, st, t] of [[end ? 1.0 : .74, .055, S.brass, .35], [end ? .82 : .58, .02, S.hot, .9]]) p.loop(circle(r, 32).map(([x, y]) => [x, y + 1.35, z]), w, { sides: 6, flat: .6, up: [0, 0, 1], stuff: st, tone: t, born: .05, root: c });
    const n = end ? 16 : 12, r = end ? 1.12 : .84; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, l = i % 2 ? .3 : .52; p.rod([[cos(a) * r, 1.35 + sin(a) * r, z], [cos(a) * (r + l * .3), 1.35 + sin(a) * (r + l * .3), z], [cos(a) * (r + l), 1.35 + sin(a) * (r + l), z]], [.02, .062, 0], { sides: 4, flat: .6, born: .06 + (i % 3) * .012, drift: [cos(a) * .45, sin(a) * .45, 0], tone: .2 }); }
    p.gem([0, 1.35, z + .06], .17, .17, { sides: 8, tone: .9, born: .04 });
    p.disc([0, 1.35, z - .04], .1, end ? 1.9 : 1.45, { n: 32, born: .04, tone: (t) => .55 + .4 * sin(t * TAU * 8) ** 2 }); p.sheet((u, v) => [v * (.16 + u * .55), 1.35 + h - u * (1.35 + h), z + .1], { n: 7, across: 4, born: .02, tone: (t) => .8 - t * .3 });
  },
  // A whole orbit, not an arc: the striker is the sun, and there is night in what goes round.
  cosmic(p, s, end) {
    p.group({ roll: .24 * s, pitch: -.1 }, () => {
      const at = (t, r) => { const a = PI + (.2 + t * .56) * TAU * s; return [sin(a) * r, 1.05, cos(a) * r]; };
      for (const [r, w, k, st] of end ? [[2.4, .085, 0, S.brass], [1.75, .06, .03, S.brass], [2.75, .045, .05, S.hot]] : [[2.4, .08, 0, S.brass], [1.75, .055, .03, S.brass]]) p.rod(along(p.fine < .6 ? 22 : 34, (t) => at(t, r)), (t) => w * (.25 + .75 * sin(t * PI)), { sides: 6, flat: .6, up: [0, 1, 0], stuff: st, born: (t) => k + t * .14, tone: st === S.hot ? .5 : -.35 });
      p.sheet((u, v) => at(u, 2.05 + v * (end ? .85 : .7)), { n: 26, across: 3, born: (t) => t * .14, root: (u) => at(u, 2.05), tone: (t) => .95 * sin(PI * min(1, t * .8 + .15)) });
      for (const [t, r, w, tone, st] of [[.5, 2.4, end ? .5 : .4, 0, S.own], [.36, 1.75, .2, .3, S.stone], [.66, 1.75, .15, .8, S.hot], [.3, 2.4, .13, -.3, S.stone], [.7, 2.4, .1, 0, S.own]]) { const a = PI + t * TAU * s, q = [sin(a) * r, 1.05, cos(a) * r]; p.gem(q, w, w, { sides: w > .3 ? 18 : 11, born: t * .14, tone, stuff: st }); if (w > .3) p.group({ at: q, pitch: 1.2 }, () => { p.loop(circle(w * 1.6, 28), .045, { sides: 6, flat: .25, up: [0, 0, 1], stuff: S.brass, born: .08, tone: .5, root: () => [0, 0, 0] }); p.disc([0, 0, .01], w * 1.15, w * 2.2, { born: .08, tone: .9 }); }); }
      for (let i = 0; i < 10; i++) { const q = at(jot(i), 2.05 + (jot(i + 3) - .5) * 1.1); q[1] += (jot(i + 5) - .5) * .3; p.boulder(q, .03 + jot(i + 7) * .045, { level: 0, stuff: S.stone, tone: -.3, born: jot(i) * .14, drift: [q[0] * .18, .1, q[2] * .18] }); }
    });
  },
  // Three talons, each a curved claw and the dark it tears loose, dragged downward and across.
  shadow(p, s, end) {
    for (let k = 0; k < (end ? 5 : 3); k++) { const o = (k - (end ? 2 : 1)) * .46, drift = [.35 * s, -.3, .1], at = (t) => [(-1.15 + 2.1 * t + o * .55) * s, 2.35 - t * 2.0 + o * .75 + sin(t * PI) * .18, 1.75 + sin(t * PI) * .75], born = (t) => k * .018 + t * .06, q = at(1), w = at(.93), d = [q[0] - w[0], q[1] - w[1], q[2] - w[2]];
      p.rod(along(p.fine < .6 ? 10 : 16, at), (t) => .2 * lens(.9, .05)(t) ** .8 * (.35 + .65 * t) + .004, { sides: 8, flat: .55, born, drift, tone: (t) => t * .5 - .2 });
      p.rod([at(.84), q, [q[0] + d[0] * 1.6, q[1] + d[1] * 1.2, q[2] + d[2] - .02], [q[0] + d[0] * 2.4, q[1] + d[1] * 2 - .1, q[2] + d[2] * 2 - .28]], [.06, .12, .075, 0], { curve: 9, sides: 8, stuff: S.brass, tone: -.55, born: k * .018 + .06, drift }); p.rod([at(.9), [q[0], q[1] + .08, q[2] + .07], [q[0] + d[0] * 2, q[1] + d[1] * 1.5, q[2] + d[2] * 1.5 - .1]], [0, .03, 0], { curve: 6, sides: 5, stuff: S.hot, tone: .7, born: k * .018 + .07, drift });
      p.sheet((u, v) => { const c = at(u); return [c[0] - (v * .5 + .5) * .5 * s, c[1] + (v * .5 + .5) * .5, c[2] - .06]; }, { n: 14, across: 3, born, drift, root: at, wag: .08, phase: 0, tone: (t, v) => (.4 + .6 * t) * ends(t) * (1.05 - .3 * (v + 1)) }); }
  },
  // Two sickles that meet at the mark and pull it home.
  blood(p, s, end) {
    for (const u of end ? [1, -1, .4] : [s, -s * .55]) { const at = (t) => { const a = -.5 + t * 3.5; return [u * (1.25 - .95 * sin(a) * .9), 1.25 + u * s * .3 + cos(a) * .95, 1.35 + t * 1.15]; }, born = (t) => (u > 0 ? 0 : .03) + t * .08, drift = [-u * .3, 0, -.85];
      p.rod(along(p.fine < .6 ? 12 : 20, at), (t) => .25 * lens(.8, .06)(t) ** .8 * (1 - t * .5) + .004, { sides: 8, flat: .34, born, drift, tone: (t) => .3 - t * .4 }); p.rod(along(p.fine < .6 ? 10 : 16, (t) => { const q = at(t * .9), k = 1 + .16 * lens(.8, .06)(t); return [u * (1.25 - 1.25 * u * 0) + (q[0] - u * 1.25) * k, q[1] + .02, q[2]]; }), (t) => .035 * lens(1, .02)(t) + .003, { sides: 5, stuff: S.hot, born, drift, tone: .6 });
      p.sheet((q, v) => { const c = at(q), k = 1 - (v * .5 + .5) * .5; return [u * 1.25 + (c[0] - u * 1.25) * k, 1.25 + u * s * .3 + (c[1] - 1.25 - u * s * .3) * k, c[2] - .05]; }, { n: 16, across: 3, born, drift, root: at, tone: (t, v) => (.45 + .55 * t) * ends(t) * (1.05 - .25 * (v + 1)) }); }
    for (let i = 0; i < p.few(16); i++) { const x = sin(i * 5) * (.4 + jot(i) * .5), y = 1.3 + cos(i * 4) * .7, z = 2.3 - jot(i + 3) * .3, w = .03 + jot(i + 5) * .055; p.rod([[x, y, z], [x, y, z - w * 1.4], [x, y, z - w * 3], [x, y, z - w * 7]], [0, w, w * .6, 0], { curve: 6, sides: 7, born: .05 + i * .006, drift: [0, -.35, -1.2], tone: .1 }); }
  },
  // Engraved blades step out of a turned mirror and go in together.
  arcane(p, s, end) {
    const n = end ? 9 : 6, c = () => [0, 1.3, .95], up = (pts) => pts.map(([x, y, z]) => [x, y + 1.3, z]);
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, r = .95, x = cos(a) * r, y = 1.3 + sin(a) * r * .95; p.group({ at: [x, y, 1.05], yaw: -cos(a) * .42, pitch: sin(a) * .42, born: .008 * (i % 3), drift: [-x * .72, (1.2 - y) * .72, .95] }, () => { p.rod([[0, 0, -.14], [0, 0, 0], [0, 0, .4], [0, 0, .6], [0, 0, .95]], [.05, .085, .105, .1, 0], { sides: 6, flat: .24, up: [0, 1, 0], tone: i % 2 ? .35 : -.2 }); p.rod([[-.19, 0, -.1], [0, 0, -.18], [.19, 0, -.1]], [.02, .045, .02], { curve: 5, sides: 6, stuff: S.brass, tone: .3 }); p.rod([[0, 0, -.18], [0, 0, -.42]], .032, { sides: 6, stuff: S.bark }); p.gem([0, 0, -.45], .05, .05, { stuff: S.hot, tone: .6 });
      p.sheet((u, v) => [v * .13, 0, .6 - u * 1.3], { n: 6, tone: (t) => .9 - t * .8 }); }); }
    for (const [r, k, w, st, t] of [[1.28, 6, .055, S.brass, .4], [1.16, 6, .018, S.hot, .7], [1.06, 4, .03, S.script, .3], [.8, 24, .02, S.brass, .5]]) p.loop(up(circle(r, k, .95)), w, { sides: 4, stuff: st, tone: t, root: c, born: k === 4 ? .02 : 0 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.gem([cos(a) * 1.28, 1.3 + sin(a) * 1.28, .95], .09, .12, { sides: 6, stuff: S.hot, tone: .5, root: c }); }
    p.disc([0, 1.3, .93], .8, 1.24, { tone: 1, n: 30 }); p.disc([0, 1.3, .92], .05, .78, { tone: .22, n: 24 });
  },
  // The hour stands at the mark, dial and all; the hand goes round it in five hard ticks.
  time(p, s, end) {
    const z = 2.0, r = end ? 1.3 : 1.05, dial = () => [0, 1.3, z], up = (pts) => pts.map(([x, y]) => [x, y + 1.3, z]);
    p.loop(up(circle(r, 40)), .085, { sides: 8, flat: .8, up: [0, 0, 1], stuff: S.brass, tone: -.1, root: dial }); p.loop(up(circle(r * .8, 32)), .022, { sides: 5, stuff: S.brass, tone: .5, root: dial }); p.loop(up(circle(r * .36, 24)), .03, { sides: 5, stuff: S.brass, tone: -.2, root: dial });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, k = i % 3 ? .12 : .24; p.rod([[cos(a) * (r - k), 1.3 + sin(a) * (r - k), z - .02], [cos(a) * (r - .02), 1.3 + sin(a) * (r - .02), z - .02], [cos(a) * (r + (i % 3 ? .1 : .2)), 1.3 + sin(a) * (r + (i % 3 ? .1 : .2)), z]], i % 3 ? [.02, .04, .02] : [.04, .075, 0], { sides: 6, stuff: S.brass, tone: .5, root: dial }); }
    for (let i = 0; i < 5; i++) { const a = PI / 2 - s * i * .42, q = i / 4, d = z - .08 - i * .02, at = (k) => [cos(a) * r * k, 1.3 + sin(a) * r * k, d], o = { sides: 6, flat: .35, born: i * .038, stuff: i === 4 ? S.hot : S.brass, tone: q * 1.2 - .5 }; p.rod([at(-.22), at(0), at(.5), at(.86), at(1.32)], [.05, .04, .055 + q * .04, .13 * (.45 + q * .55), 0], o); }
    p.group({ at: [0, 1.3, z + .08], size: r * .8 }, () => gear(p, .42, 12, { root: () => [0, 0, 0] })); p.gem([0, 1.3, z - .12], .12, .08, { sides: 10, axis: [0, 0, 1], stuff: S.hot, tone: .7 });
    p.disc([0, 1.3, z + .03], r * .4, r * .98, { n: 36, tone: 1 }); p.disc([0, 1.3, z], r * 1.08, r * 1.45, { n: 36, born: .06, tone: .6 });
  },
  // A ram: a turned rod through its driving plates, and the shock standing in front of it.
  tech(p, s, end) {
    p.rod([[.2 * s, 1.15, .5], [.1 * s, 1.18, 1.5], [.1 * s, 1.18, 1.55], [0, 1.2, 2.3], [0, 1.2, 2.34], [0, 1.2, 2.62], [0, 1.2, 3.05]], [.1, .1, .14, .14, .2, .2, .02], { sides: 8, tone: (t) => t > .7 ? .95 : 0, born: (t) => t * .035 }); p.rod([[.2 * s, 1.38, .5], [.08 * s, 1.42, 1.9]], [.04, .055], { sides: 6, stuff: S.brass, tone: -.3, born: .01 }); p.rod([[.2 * s, .94, .5], [.08 * s, .96, 1.9]], [.04, .055], { sides: 6, stuff: S.brass, tone: -.3, born: .01 });
    for (let k = 0; k < (end ? 4 : 3); k++) { const z = 1.45 + k * .46, r = .42 + k * (end ? .3 : .24), o = { born: .02 + k * .025, drift: [0, 0, .55], root: () => [0, 1.2, z] };
      p.loop(circle(r, 6, z).map(([x, y, q]) => [x, y + 1.2, q]), .1 - k * .012, { sides: 6, flat: .7, up: [0, 0, 1], tone: k % 2 ? -.4 : .25, ...o }); p.loop(circle(r * .84, 6, z).map(([x, y, q]) => [x, y + 1.2, q]), .018, { sides: 4, stuff: S.hot, tone: .7, ...o });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.gem([cos(a) * r * 1.04, 1.2 + sin(a) * r * 1.04, z], .085 - k * .008, .1, { sides: 8, axis: [0, 0, 1], tone: -.2, ...o }); p.rod([[cos(a) * r * 1.2, 1.2 + sin(a) * r * 1.2, z - .1], [cos(a) * r * 1.24, 1.2 + sin(a) * r * 1.24, z + .06], [cos(a) * r * 1.3, 1.2 + sin(a) * r * 1.3, z + .3]], [.02, .05, 0], { sides: 4, stuff: S.hot, tone: .8, born: .03 + k * .025, drift: [cos(a) * .3, sin(a) * .3, .75] }); }
      p.disc([0, 1.2, z + .02], r * .3, r * 1.25, { n: 24, born: .02 + k * .025, drift: [0, 0, .7], tone: .85 - k * .12 }); }
  },
};

const fan = (p, n, f) => { n = p.few(n); for (let i = 0; i < n; i++) { const a = i * 2.39996, y = 1 - (i + .5) / n * 1.5; f(unit([cos(a) * .9, y + .15, sin(a) * .9]), i, jot(i * 3 + 1)); } };
/** How each Oath's shot ends, wherever it ends: about a metre across, opened in a tenth of a second. */
export const BURSTS = {
  fire(p) { fan(p, 9, (d, i, k) => { tongue(p, d.map((v) => v * .12), [d[0] * .8, d[1] * .5 + .55, d[2] * .8].map((v) => v * (.7 + k * .5)), .14, { drift: d.map((v) => v * .3), tone: k * .4 }); p.boulder(d.map((v) => v * .25), .05 + k * .05, { stuff: S.crust, level: 0, drift: d.map((v) => v * 1.1) }); }); p.skirt([0, -.2, 0], .1, .95, .5, { tone: .9 }); },
  frost(p) { fan(p, 12, (d, i, k) => p.crystal(d.map((v) => v * .06), d.map((v) => v * (.55 + k * .55)), .07 + k * .05, { born: k * .02 })); fan(p, 7, (d, i, k) => p.boulder(d.map((v) => v * .5), .04 + k * .03, { level: 0, tone: .5, drift: d.map((v) => v * .9) })); p.disc([0, 0, 0], .1, 1, { tone: .8 }); },
  storm(p) { fan(p, 9, (d, i, k) => p.rod([[0, 0, 0], d.map((v, q) => v * .3 + (jot(i + q) - .5) * .25), d.map((v, q) => v * .5 + (jot(i + q + 9) - .5) * .35), d.map((v) => v * (.85 + k * .4))], [.09, .065, .05, 0], { sides: 5, born: k * .02 })); p.gem([0, 0, 0], .2, .2, { sides: 9, tone: 1 }); p.disc([0, 0, 0], .1, 1.05, { tone: 1 }); },
  water(p) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, k = jot(i); p.rod([[cos(a) * .15, -.2, sin(a) * .15], [cos(a) * .42, .2, sin(a) * .42], [cos(a) * .72, .45 + k * .2, sin(a) * .72], [cos(a) * .9, .32 + k * .2, sin(a) * .9]], [.12, .1, .07, .015], { curve: 7, sides: 7, flat: .5, tone: (t) => t, drift: [cos(a) * .25, -.2, sin(a) * .25] }); p.gem([cos(a) * .85, .5 + k * .4, sin(a) * .85], .04 + k * .05, undefined, { sides: 7, tone: .3, drift: [cos(a) * .6, .1, sin(a) * .6] }); } p.skirt([0, -.25, 0], .2, .85, .6, { across: 3, tone: 1 }); },
  earth(p) { fan(p, 11, (d, i, k) => p.boulder(d.map((v) => v * .28), [.1 + k * .11, .09 + k * .08, .1 + k * .09], { level: 1, drift: d.map((v) => v * (.6 + k * .6)), tone: -.3 + k * .3 })); p.skirt([0, -.3, 0], .2, 1.2, .55, { across: 3, tone: 1 }); },
  wind(p) { for (let i = 0; i < 6; i++) { const o = i / 6 * TAU; p.rod(along(8, (t) => { const a = o + t * 1.5, r = .25 + t * .7; return [cos(a) * r, sin(a) * r, (i % 2 - .5) * .2]; }), (t) => .1 * lens(.9, .08)(t) + .003, { sides: 6, flat: .14, up: [0, 0, 1], born: (t) => t * .05, tone: (t) => t * .6, drift: [cos(o) * .3, sin(o) * .3, .3] }); } p.disc([0, 0, 0], .25, 1.15, { tone: 1 }); },
  nature(p) { for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = (i + k * .5) / 6 * TAU, l = .75 - k * .28; leaf(p, [cos(a) * .06, sin(a) * .06, 0], [cos(a) * l, sin(a) * l, .1 + k * .15], .16 - k * .02, { up: [0, 0, 1], tone: k * .8, born: k * .02 }); } p.gem([0, 0, .1], .12, .1, { sides: 9, stuff: S.hot, tone: .5 }); fan(p, 7, (d, i, k) => leaf(p, d.map((v) => v * .5), d.map((v) => v * (.7 + k * .1)), .06, { tone: k * .5, drift: d.map((v) => v * .8) })); p.disc([0, 0, 0], .2, 1.1, { tone: .8 }); },
  poison(p) { fan(p, 8, (d, i, k) => { p.gem(d.map((v) => v * .35), .12 + k * .1, undefined, { sides: 9, tone: k * .5, drift: d.map((v) => v * .4), born: k * .03 }); p.rod([[0, 0, 0], d.map((v) => v * .4), [d[0] * .95, d[1] * .7 - .2, d[2] * .95]], [.11, .05, 0], { curve: 6, sides: 7, tone: -.2 }); p.plate([[-.08, -.06], [.08, -.04], [.02, .1]], .02, .3 + k * .2, { stuff: S.ice, drift: d.map((v) => v * .9) }); }); p.skirt([0, -.25, 0], .15, 1.0, .35, { tone: 1 }); },
  light(p) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 3 ? .6 : 1.15; p.rod([[cos(a) * .12, sin(a) * .12, 0], [cos(a) * l * .4, sin(a) * l * .4, 0], [cos(a) * l, sin(a) * l, 0]], [.02, i % 3 ? .05 : .085, 0], { sides: 4, flat: .7, tone: .4, born: (i % 3) * .01, drift: [cos(a) * .2, sin(a) * .2, 0] }); } p.loop(circle(.5, 28), .025, { sides: 5, stuff: S.brass, tone: .8 }); p.gem([0, 0, 0], .15, .15, { sides: 8, tone: 1 }); p.disc([0, 0, 0], .1, 1.2, { n: 30, tone: 1 }); },
  cosmic(p) { p.gem([0, 0, 0], .3, .3, { sides: 14 }); for (const [r, a, b] of [[.65, .4, .2], [.85, -.6, .5]]) p.group({ pitch: 1.2 + a, roll: b }, () => { p.loop(circle(r, 30), .03, { sides: 5, stuff: S.brass, tone: .4, root: () => [0, 0, 0] }); p.disc([0, 0, 0], r * .5, r * 1.25, { tone: 1 }); }); fan(p, 9, (d, i, k) => p.boulder(d.map((v) => v * .85), .03 + k * .05, { level: 0, stuff: S.stone, tone: -.2, drift: d.map((v) => v * -.6) })); },
  shadow(p) { fan(p, 9, (d, i, k) => p.rod([d.map((v) => v * .15), [d[0] * .5, d[1] * .5 + .12, d[2] * .5], d.map((v) => v * (.8 + k * .3))], [.03, .085, .004], { curve: 6, sides: 6, flat: .16, stuff: S.feather, tone: -.6, drift: [d[0] * .6, d[1] * .3 - .3, d[2] * .6], wag: .06 })); p.gem([0, 0, 0], .2, .2, { sides: 10 }); p.skirt([0, -.25, 0], .1, 1, .8, { across: 4, tone: .75 }); p.skirt([0, .1, 0], .05, .7, -.5, { across: 4, tone: .6 }); },
  blood(p) { fan(p, 11, (d, i, k) => p.rod([[0, 0, 0], d.map((v) => v * .35), [d[0] * .7, d[1] * .6, d[2] * .7], [d[0] * .95, d[1] * .7 - .15, d[2] * .95]], [.13, .06, .05 + k * .05, 0], { curve: 7, sides: 7, tone: k * .4, born: k * .015, drift: [d[0] * .3, -.25, d[2] * .3] })); fan(p, 8, (d, i, k) => p.gem(d.map((v) => v * .8), .03 + k * .05, .05 + k * .06, { sides: 7, drift: [d[0] * .7, -.3, d[2] * .7] })); p.skirt([0, -.1, 0], .1, .9, .4, { across: 3, tone: .95 }); },
  arcane(p) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.group({ at: [cos(a) * .55, sin(a) * .55, 0], roll: a - PI / 2, pitch: .5, drift: [cos(a) * .4, sin(a) * .4, .1] }, () => { p.plate([[-.1, -.17], [.1, -.17], [.1, .17], [-.1, .17]], .03, 0, { tone: i % 2 ? .2 : -.4 }); }); p.rod([[cos(a) * .3, sin(a) * .3, 0], [cos(a) * .7, sin(a) * .7, .1], [cos(a) * 1.1, sin(a) * 1.1, 0]], [0, .05, 0], { sides: 4, stuff: S.hot, tone: .5 }); } p.loop(circle(.36, 6), .03, { sides: 4, stuff: S.brass, tone: .5 }); p.gem([0, 0, 0], .13, .2, { stuff: S.hot, tone: .7 }); p.disc([0, 0, -.02], .36, 1.0, { n: 30, tone: 1 }); },
  time(p) { gear(p, .5, 12); for (let i = 0; i < 5; i++) { const a = i * 1.3; p.group({ at: [cos(a) * .75, sin(a) * .75, .1], size: .3 + jot(i) * .25, drift: [cos(a) * .5, sin(a) * .5, .2] }, () => p.rod(circle(.42, 12).slice(0, 5 + i), .09, { sides: 6, flat: .7, up: [0, 0, 1], stuff: S.brass, tone: .2 })); } for (const a of [1.2, 2.9]) p.rod([[0, 0, .1], [cos(a) * .4, sin(a) * .4, .1], [cos(a) * .85, sin(a) * .85, .1]], [.03, .07, 0], { sides: 4, flat: .4, stuff: S.hot, tone: .8 }); p.disc([0, 0, .02], .55, 1.15, { n: 36, tone: 1 }); },
  tech(p) { for (const [r, z, k] of [[.45, 0, 0], [.75, .12, .02]]) p.loop(circle(r, 6, z), .055, { sides: 6, flat: .7, tone: .2, born: k, root: () => [0, 0, z] }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, k = jot(i); p.rod([[cos(a) * .3, sin(a) * .3, 0], [cos(a) * .6, sin(a) * .6, .1], [cos(a) * (.95 + k * .3), sin(a) * (.95 + k * .3), .15]], [.02, .045, 0], { sides: 4, stuff: S.hot, tone: .6, drift: [cos(a) * .3, sin(a) * .3, .2] }); p.plate([[-.07, -.05], [.06, -.06], [.08, .05], [-.05, .06]], .04, 0, { tone: -.2, drift: [cos(a) * 1.1, sin(a) * 1.1, .3] }); } p.gem([0, 0, 0], .16, .16, { sides: 9, stuff: S.plasma, tone: 1 }); p.disc([0, 0, .05], .1, 1.2, { n: 30, tone: 1 }); },
};

/** A creature's own bolt: the shape of its element made solid, crowned with four smaller ones that wheel about it. */
export function creatureShot(p, school) {
  const draw = (SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane).draw, solid = pieces(p, { tone: .15 });
  p.group({ at: [0, 0, -.5], pitch: PI / 2, size: .95 }, () => draw(solid));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; p.group({ at: [cos(a) * .4, sin(a) * .4, -.62], pitch: PI / 2, size: .5, spin: 6 }, () => draw(pieces(p, { tone: i % 2 ? .4 : -.4 }))); }
  p.gem([0, 0, .04], .12, .2, { axis: [0, 0, 1], sides: 10, tone: .45 }); p.wake({ z: .1, long: 1.7, wide: .42, end: .4 });
}
/** A pen that takes the strokes of matrix-forms.js and lays them down as solids. */
function pieces(p, o) {
  const tone = (t) => o.tone + t * .5;
  return { blade: (spine, width, f = .5) => p.rod(spine, typeof width === 'number' ? width * 1.35 : typeof width === 'function' ? (t) => width(t) * 1.35 : width.map((w) => w * 1.35), { ...o, flat: max(.35, f), tone }), loop: (spine, width) => p.loop(spine, width * 1.5, { ...o, sides: 5, tone: .6 }),
    gem: (at, w, h) => p.gem(at, w * 1.2, h * 1.1, { ...o, sides: 7, tone: .5 }), pane: (points) => { for (let i = 0; i < points.length; i += 2) p.rod([points[i], points[(i + 1) % points.length]], .03, { ...o, sides: 4, tone }); } };
}

/**
 * What stands up out of the ground where a creature's blow lands: the element's own pieces, thrown outward from the
 * middle of a circle, down a lane, or fanned in front of a mouth, over broken slabs of the floor itself.
 */
export function eruption(p, school, { kind = 'circle', reach = 4, half = PI, width = 2, inner = 0, detail = 1 }) {
  const rnd = scatter(1 + floor(reach * 97) + school.length * 13), spots = [], big = min(2.2, 1 + reach * .13), step = 1.25 / max(.5, detail);
  if (kind === 'line') { const n = min(16, floor(reach / step)); for (let i = 0; i < n; i++) { const z = (i + .7) / n * reach, side = i % 2 ? 1 : -1; spots.push({ x: side * width * .3 * (.5 + rnd() * .6), z, a: side * .5, k: big * (.6 + rnd() * .35), t: z / reach * .22 }); } }
  else {
    const rings = reach > 5 ? 3 : reach > 2.6 ? 2 : 1;
    for (let q = 0; q < rings; q++) { const r = inner + (reach - inner) * (rings === 1 ? .55 : .28 + q / (rings - 1) * .6), arc = 2 * min(PI, half), n = min(13, max(3, round(arc * r / (step * 1.35)))); for (let i = 0; i < n; i++) { const a = half >= PI ? (i + q * .5) / n * TAU : ((i + .5) / n - .5) * arc * .9; spots.push({ x: sin(a) * r, z: cos(a) * r, a, k: big * (.95 - q * .17) * (.75 + rnd() * .4), t: r / reach * .16 }); } }
    if (!inner && half >= PI) spots.push({ x: 0, z: 0, a: 0, k: big * 1.35, t: 0 });
  }
  const draw = (SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane).draw;
  spots.forEach(({ x, z, a, k, t }, n) => {
    p.group({ at: [x, -.12, z], yaw: a, pitch: x || z ? .32 : 0, size: k * 1.15, born: t, drift: [sin(a) * .5, .1, cos(a) * .5] }, () => draw(pieces(p, { tone: rnd() * .5 - .2 })));
    for (let i = 0; i < 2; i++) { const b = a + (i ? 1.1 : -1.1), w = .24 + rnd() * .22; p.group({ at: [x + sin(b) * .5 * k, -.05, z + cos(b) * .5 * k], yaw: b, pitch: .7 }, () => p.plate([[-w, -.1], [w, -.1], [w * .9, w * .9], [w * .3, w * 1.4], [-w * .5, w * 1.7], [-w * 1.1, w * .7]], .14, 0, { stuff: S.stone, born: t + .015, drift: [sin(b) * .55, .32, cos(b) * .55], tone: -.85 })); }
    if (n % 2 === 0) p.boulder([x, .25, z], .08 + rnd() * .1, { stuff: S.stone, level: 0, tone: -.7, born: t + .02, drift: [sin(a) * .9, .9 + rnd(), cos(a) * .9] });
    // What it throws up with it: a ragged collar of the element's thin half.
    if (detail > .6 || n % 2 === 0) p.skirt([x, -.05, z], .2 * k, .95 * k, .7 * k, { n: 12, born: t, drift: [sin(a) * .3, .25, cos(a) * .3], tone: .85 });
  });
}
