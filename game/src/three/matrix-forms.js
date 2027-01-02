// What a Matrix field looks like. A mechanic is told by how its pieces stand (three anchors and their web, a walled
// domain, a ring of points turned inward) and its school by what the pieces are and how they move: frost grows
// crystal, fire licks, sound is a row of bars. One field is one geometry and one draw, however many pieces it has.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { FX_PALETTE, linear } from './fx-palette.js';
import { PALE } from './fx-forms.js';

const TAU = Math.PI * 2, { sin, cos, abs, floor, max, min, hypot } = Math;
const scatter = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** Motion of a school's pieces, matched in the vertex shader. */
const STILL = 0, LICK = 1, STRIKE = 2, SWELL = 3, TURN = 4, BREATHE = 5, CIRCLE = 6, BARS = 7, TICK = 8, SWAY = 9;

// Pieces are drawn in their own frame, about a metre tall: x along the rim, y up, z away from the centre.
// `blade` is a rod with a lit edge that follows a spine; `gem` is a cut stone; `loop` is a closed rod.
const along = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const circle = (r, y, tilt = 0, n = 18) => along(n, t => [cos(t * TAU) * r, y + sin(t * TAU) * r * cos(tilt), sin(t * TAU) * r * sin(tilt)]);

export const SCHOOL_FORMS = {
  frost: { motion: STILL, draw(p) {
    p.blade([[0, 0, 0], [.02, .22, .02], [.05, .74, .05], [.07, 1.05, .07]], [.1, .15, .12, 0]);
    p.blade([[.05, 0, 0], [.2, .3, .08], [.36, .62, .16]], [.07, .09, 0]);
    p.blade([[-.05, 0, 0], [-.17, .22, .12], [-.3, .46, .22]], [.06, .08, 0]);
  }, rim: a => cos(Math.PI / 6) / cos((a % (Math.PI / 3)) - Math.PI / 6) * 1.06 },
  storm: { motion: STRIKE, draw(p) {
    p.blade([[0, 0, 0], [.15, .3, .03], [-.1, .38, 0], [.12, .7, -.04], [-.08, .78, 0], [.06, 1.25, .04]], [.012, .05, .06, .05, .055, 0]);
    p.blade([[.15, .3, .03], [.32, .46, .1], [.26, .52, .1], [.44, .78, .16]], [.04, .03, .03, 0]);
  }, rim: a => 1 + abs(((a * 22 / TAU) % 2) - 1) * .09 - .045, gap: a => sin(a * 5) > .8 },
  fire: { round: true, motion: LICK, draw(p) {
    for (const [x, h, w, b] of [[0, 1.1, .19, .12], [.2, .68, .13, -.14], [-.19, .54, .12, .1]])
      p.blade(along(7, t => [x + sin(t * 3.6) * b, t * h, sin(t * 4 + x * 9) * .05]), t => w * (t < .2 ? .55 + t * 2.2 : (1 - t) ** .75 * 1.12));
  }, rim: a => .95 + abs(sin(a * 9)) ** 3 * .1 },
  light: { motion: TURN, draw(p) {
    p.blade([[0, .05, 0], [0, .95, 0], [0, 1.7, 0]], [0, .045, 0]);
    p.blade([[-.34, .95, 0], [0, .95, 0], [.34, .95, 0]], [0, .04, 0]); p.blade([[0, .95, -.34], [0, .95, 0], [0, .95, .34]], [0, .04, 0]);
  }, rim: () => 1, gap: a => (a * 24 / TAU) % 1 > .62 },
  holy: { motion: STILL, draw(p) {
    for (const s of [-1, 1]) p.blade(along(8, t => [s * .27 * (t < .45 ? 1 : cos((t - .45) / .55 * Math.PI / 2)), t * 1.2, 0]), .035);
    p.gem([0, .62, 0], .09, .22);
  }, rim: a => .96 + abs(sin(a * 6)) * .07 },
  water: { round: true, motion: SWELL, draw(p) {
    p.blade(along(10, t => { const a = t * 4.1; return [0, .1 + t * .5 + sin(a) * .3 * t, .22 - t * .5 + (1 - cos(a)) * -.12]; }), t => .3 * (1 - t) ** .5 + .02, .22);
  }, rim: a => 1 + sin(a * 9) * .03, rows: 2 },
  earth: { motion: STILL, draw(p) {
    p.blade([[0, 0, 0], [.07, .72, .05], [.13, .8, .06], [.13, .81, .06]], [.24, .2, .13, 0], .8);
    p.blade([[.3, 0, -.05], [.4, .34, -.02], [.4, .35, -.02]], [.15, .13, 0], .9);
    p.blade([[-.26, 0, .08], [-.3, .2, .1], [-.3, .21, .1]], [.13, .11, 0], .9);
  }, rim: a => { const k = floor(a * 11 / TAU); return .97 + (k * 7 % 5) * .018; }, gap: a => (a * 11 / TAU) % 1 > .86 },
  crystal: { motion: STILL, draw(p) {
    for (const [x, z, h] of [[0, 0, .85], [.42, .1, .55], [-.4, .15, .6], [.16, -.34, .45], [-.15, .4, .5]]) p.blade([[x * .15, 0, z * .15], [x * .8, h * .78, z * .8], [x, h, z]], [.08, .12, 0], .85);
  }, rim: a => .94 + abs(((a * 5 / TAU) % 1) - .5) * .2 },
  nature: { round: true, motion: SWAY, draw(p) {
    const stem = t => [sin(t * 3) * .1, t, cos(t * 2.4) * .06];
    p.blade(along(7, stem), t => .035 * (1 - t * .7));
    for (let i = 0; i < 6; i++) { const [x, y, z] = stem(.2 + i * .145), s = i % 2 ? 1 : -1, l = .36 - i * .035; p.blade(along(6, t => [x + s * l * t, y + sin(t * 2.2) * .17, z + .08 * t]), t => .09 * sin(Math.PI * t ** .7) + .008 * (1 - t), .25); }
  }, rim: a => 1 + sin(a * 7) * .035, rows: 2 },
  poison: { round: true, motion: BREATHE, draw(p) {
    // Blisters swelling out of the ground, one lifting off on its thread.
    for (const [x, y, z, r] of [[0, .16, 0, .27], [.31, .08, .12, .18], [-.27, .08, -.06, .2], [.1, .06, -.3, .13]]) p.gem([x, y, z], r, r * 1.1);
    p.blade(along(6, t => [sin(t * 3) * .09, .3 + t * .42, 0]), t => .03 * (1 - t) + .008);
    p.gem([.02, .82, 0], .12, .14); p.gem([.2, 1.12, .06], .06, .06); p.gem([-.14, 1.3, -.04], .04, .04);
  }, rim: a => 1.03 - abs(sin(a * 5.5)) ** .5 * .07 },
  arcane: { motion: TURN, draw(p) {
    p.loop([[0, .32, 0], [.34, .8, 0], [0, 1.28, 0], [-.34, .8, 0]], .03);
    p.loop([[-.2, .6, .03], [.2, .6, .03], [.2, 1, .03], [-.2, 1, .03]], .02);
    p.gem([0, .8, 0], .075, .14);
  }, rim: () => 1, rows: 3 },
  illusion: { motion: TURN, draw(p) {
    p.pane([[-.22, .1, 0], [.22, .1, 0], [.22, 1.15, 0], [-.22, 1.15, 0]], .16); p.loop([[-.22, .1, 0], [.22, .1, 0], [.22, 1.15, 0], [-.22, 1.15, 0]], .025);
    p.loop([[-.12, .2, -.2], [.32, .2, -.2], [.32, 1.25, -.2], [-.12, 1.25, -.2]], .01);
  }, rim: a => 1 + cos(a * 2) * .03, rows: 2 },
  tech: { motion: STILL, draw(p) {
    for (const s of [-1, 1]) p.blade([[s * .1, 0, 0], [s * .22, .16, 0], [s * .22, .92, 0], [s * .08, 1.04, 0]], [.04, .04, .04, .025]);
    for (const y of [.32, .5, .68]) p.blade([[-.13, y, 0], [.13, y, 0]], .022);
    p.gem([0, 1.2, 0], .05, .09);
  }, rim: a => 1 / (cos(a) ** 4 + sin(a) ** 4) ** .25 * .92, gap: a => (a * 8 / TAU + .1) % 1 < .2 },
  force: { motion: SWELL, draw(p) {
    for (let i = 0; i < 3; i++) { const y = .22 + i * .3, z = .16 * i; p.blade([[-.3 + i * .05, y - .06, z + .26], [0, y + .06, z - .18], [.3 - i * .05, y - .06, z + .26]], [.015, .075, .015], .6); }
  }, rim: a => .96 + ((a * 16 / TAU) % 1) * .08, gap: a => (a * 16 / TAU) % 1 > .8 },
  cosmic: { motion: TURN, draw(p) {
    p.loop(circle(.36, .85, 1.15).slice(0, -1), .018); p.loop(circle(.25, .85, -.7).slice(0, -1), .014);
    p.gem([0, .85, 0], .1, .13); p.gem([.36, .85, 0], .045, .05); p.gem([-.17, 1.0, -.1], .03, .035);
  }, rim: a => 1, gap: a => (a * 3 / TAU) % 1 > .88, rows: 2 },
  gravity: { round: true, motion: SWAY, draw(p) {
    p.blade([[0, .62, 0], [0, 1.5, 0]], [.014, .004]); p.blade([[0, .06, 0], [0, .52, 0], [0, .6, 0]], [0, .17, 0], .95);
    p.loop(circle(.29, .54, Math.PI / 2).slice(0, -1), .016);
  }, rim: a => 1 - abs(sin(a * 2)) ** 8 * .08, rows: 3 },
  blood: { round: true, motion: BREATHE, draw(p) {
    p.blade(along(7, t => [sin(t * 2) * .07, t * 1.05 - t * t * .12, .16 * sin(t * Math.PI) - t * t * .42]), t => .14 * (1 - t) ** .8);
    p.blade([[.06, .8, -.44], [.06, .62, -.44], [.06, .55, -.44]], [0, .045, 0], .95);
  }, rim: a => .97 + max(0, sin(a * 13) - .72) * .3 },
  shadow: { round: true, motion: SWAY, draw(p) {
    for (const [x, h, s] of [[0, 1.05, 1], [.17, .7, -1], [-.16, .58, 1]]) p.blade(along(9, t => { const c = max(0, t - .5) * 7; return [x + s * sin(t * 2.6) * .1 + s * (1 - cos(c)) * .1, h * min(t, .72) + sin(c) * .1, -t * .18]; }), t => .055 * (1 - t) ** .6 + .004);
  }, rim: a => 1 + sin(a * 11 + sin(a * 3) * 3) * .035 },
  void: { motion: BREATHE, draw(p) {
    const lens = along(16, t => { const a = t * TAU; return [sin(a) * .2 * abs(sin(a)), .7 - cos(a) * .62, 0]; });
    p.pane(lens, 0); p.loop(lens.slice(0, -1), .025);
  }, rim: () => 1, thick: a => 1.6 * abs(cos(a / 2)) + .12 },
  wind: { motion: TURN, draw(p) {
    for (const o of [0, Math.PI]) p.blade(along(16, t => { const a = o + t * 7.4, r = .08 + t * .28; return [cos(a) * r, .06 + t * 1.15, sin(a) * r]; }), t => .045 * sin(t * Math.PI) + .004, .3);
  }, rim: a => .91 + ((a * 4 / TAU) % 1) * .13, gap: a => (a * 4 / TAU) % 1 > .84 },
  sound: { motion: BARS, draw(p) {
    [.42, .8, 1.1, .66, .34].forEach((h, i) => { const x = (i - 2) * .16; p.blade([[x, .04, 0], [x, .08, 0], [x, h, 0], [x, h + .04, 0]], [0, .04, .04, 0], .8); });
  }, rim: () => 1, rows: 4 },
  time: { motion: TICK, draw(p) {
    p.loop(circle(.32, .82, 0).slice(0, -1), .026);
    for (let i = 0; i < 12; i += 3) { const a = i / 12 * TAU; p.blade([[cos(a) * .24, .82 + sin(a) * .24, 0], [cos(a) * .31, .82 + sin(a) * .31, 0]], .014); }
    p.blade([[0, .76, .02], [.03, 1.05, .02]], [.022, 0]); p.blade([[0, .82, .02], [.17, .74, .02]], [.022, 0]);
    p.blade([[0, 0, 0], [0, .5, 0]], [.05, .018]);
  }, rim: () => 1, gap: a => (a * 60 / TAU) % 1 > .5 },
  motion: { motion: CIRCLE, draw(p) {
    for (const [y, l, o] of [[.18, .8, 0], [.46, 1.15, -.25], [.76, .7, .12]]) p.blade([[o - l * .5, y, 0], [o + l * .36, y + .05, 0], [o + l * .5, y + .02, 0]], [0, .05, 0], .5);
  }, rim: a => 1, gap: a => (a * 7 / TAU) % 1 > .45 + sin(floor(a * 7 / TAU) * 5) * .3 },
};

// Where the pieces stand: angle, share of the radius, size, lean (toward the centre when positive), lift off the floor,
// and the strike that raises them. The family gives the idea; the ability's own number picks its arrangement, count and
// heights, so the eight spells of one school are eight places and not one place eight times.
function stand(family, sigil, strikes, rnd) {
  const pick = floor(sigil / 8) + sigil * 3, n = 6 + floor(sigil / 8) % 5;
  const ring = (count, r, size, lean = 0, lift = 0, turn = 0) => Array.from({ length: count }, (_, i) => ({ a: (i + turn) / count * TAU + .3, r, size: typeof size === 'function' ? size(i) : size, lean, lift }));
  // A group of pieces standing together, the tallest in the middle.
  const stack = (a, r, size, lean = 0, spread = .17) => [{ a, r, size, lean }, { a: a + spread, r: r * .96, size: size * .55, lean: lean + .12 }, { a: a - spread * .8, r: r * .86, size: size * .4, lean: lean - .1, small: true }];
  if (family === 'weave') return ring(3, .93, i => 1.35 + (pick + i) % 3 * .25, .1);
  if (family === 'worldshape') { // a landscape: a few great outcrops, never evenly spaced, with open ground between them
    const peaks = 4 + pick % 2;
    return Array.from({ length: peaks }, (_, i) => stack((i + (rnd() - .5) * .55) / peaks * TAU, .8 + rnd() * .13, i === pick % peaks ? 2.5 : 1.15 + rnd() * .75, -.06, .15 + rnd() * .1)).flat()
      .concat(ring(17 - peaks * 3, .5, i => .3 + i % 3 * .12, 0, 0, .4).map(s => ({ ...s, a: s.a + (rnd() - .5) * .8, r: s.r + (rnd() - .5) * .3, small: true })));
  }
  if (family === 'convergence') { // arms winding inward, each step lower than the last
    const arms = 3 + pick % 3, turn = pick % 2 ? 1 : -1;
    return Array.from({ length: arms * 4 }, (_, i) => { const k = i % 4; return { a: floor(i / 4) / arms * TAU + turn * k * .34, r: .94 - k * .2, size: 1.25 - k * .27, lean: .35, root: !k }; });
  }
  if (family === 'stance') { const c = 2 + pick % 4; return ring(c, .92, .6, 0).map((s, i) => ({ ...s, lift: .15 + i / c * 1.05 })); } // circling the body at climbing heights
  if (family === 'counter') { const c = 5 + pick % 3; return Array.from({ length: c }, (_, i) => { const t = i / (c - 1) * 2 - 1; return { a: Math.PI / 2 + t * 1.15, r: .98, size: 1.05 - abs(t) * .4, lean: -.42 }; }); } // a raised guard, to the front only
  if (family === 'landing') { const c = 3 + pick % 4; return ring(c, .5, i => 1 + (i * 3 + pick) % 3 * .22, -.55, 0, rnd()); }
  if (family === 'signature') {
    const waves = list => list.map((s, i) => ({ ...s, wave: floor(i / list.length * strikes) }));
    switch (pick % 5) {
      case 0: return waves(ring(6 + strikes % 3, .9, i => i % 2 ? .8 : 1.55, .08)); // a crown
      case 1: { const rows = 3 + min(3, strikes); return waves(Array.from({ length: rows * 2 }, (_, i) => { const z = (floor(i / 2) + .5) / rows * 1.7 - .85, x = i % 2 ? .46 : -.46; return { a: Math.atan2(z, x), r: hypot(x, z), size: 1 + floor(i / 2) / rows * .8, lean: 0, face: i % 2 ? 0 : Math.PI }; })); } // an avenue
      case 2: { const c = 9 + strikes; return waves(Array.from({ length: c }, (_, i) => ({ a: i * .62, r: .3 + i / c * .64, size: .45 + (i / c) ** 1.5 * 1.45, lean: .1 }))); } // one long spiral, climbing as it opens
      case 3: return waves(Array.from({ length: 3 + strikes % 3 }, (_, i, q = 3 + strikes % 3) => stack(i / q * TAU + .4, .84, 1.6, .05)).flat()); // clusters
      default: return waves([[.92, 7, 1.5], [.68, 5, .95], [.45, 3, .55]].flatMap(([r, c, size]) => Array.from({ length: c }, (_, i) => ({ a: -Math.PI / 2 + (i / (c - 1) - .5) * 2.7, r, size, lean: .04 })))); // tiers, open toward the caster
    }
  }
  if (family === 'systemic') { const c = 6 + pick % 4; return ring(c, .88, i => .5 + i / c * 1.1, .12).map((s, i) => ({ ...s, wave: floor(i / c * strikes) })); } // a stair going round
  // tactical: one quick mark, a pinch, a claw or a tight ring
  if (pick % 3 === 0) return [0, Math.PI].flatMap(a => stack(a + .5, .86, 1.15, .45));
  if (pick % 3 === 1) return ring(3, .88, 1.25, .5);
  return Array.from({ length: 5 }, (_, i) => ({ a: -Math.PI / 2 + (i - 2) * .42, r: .9, size: 1.2 - abs(i - 2) * .22, lean: .4 }));
}

/** A line spell leaves its pieces along the way it went: `length` metres down +z, each raised as the bolt goes by. */
function furrow(length, sigil, strikes, rnd) {
  const pick = floor(sigil / 8) + sigil * 3, step = 1.05 + pick % 3 * .3, count = min(16, floor((length - 1.4) / step));
  return Array.from({ length: max(1, count) }, (_, i) => {
    const t = i / max(1, count - 1), side = i % 2 ? 1 : -1, wide = pick % 2 ? .3 + t * .5 : .5;
    return { x: side * wide * (.85 + rnd() * .3), z: 1.4 + i * step, size: pick % 2 ? 1 + t : 1.3 + (i % 3) * .3, lean: -.25, along: t, wave: i % strikes, small: i % 3 === 2 };
  });
}

/** Build one field, or with `family: 'bolt'` a single piece lying along +y around the origin. `floorAt(x, z)` gives the ground under a point, relative to the field's own height.
 * `own` ({ places, marks(stroke) }) lays the school's pieces and the floor out by another plan (meeting-fx.js); each then carries a `deed`, the way it travels. */
export function fieldGeometry({ school, family, radius, sigil = 0, ward = false, floorAt = () => 0, detail = 1, strikes = 1, gap = 0, length = 0, pace = 0, own = null }) {
  const form = SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane, rnd = scatter(sigil * 131 + 17), sides = form.round ? 8 : 4;
  const position = [], foot = [], facet = [], born = [], deed = [], index = [];
  let frame = null; // the piece being drawn: foot, axes, size, phase
  const put = (v, bright, alpha = 1) => {
    const [x, y, z] = v, { at, side, out, size, lean, phase } = frame;
    const Z = z - y * lean; // lean slides a point inward as it rises
    position.push((side[0] * x + out[0] * Z) * size, y * size, (side[1] * x + out[1] * Z) * size);
    foot.push(...at); facet.push(bright, phase, y, alpha); born.push(frame.born ?? 0); if (own) deed.push(...frame.deed ?? [0, 0]);
    return position.length / 3 - 1;
  };
  const rod = (spine, width, flat, closed) => {
    const n = spine.length, w = i => typeof width === 'function' ? width(i / (n - 1)) : Array.isArray(width) ? width[i] : width;
    let last = null, first = null;
    for (let i = 0; i < n; i++) {
      const b = spine[closed ? (i + n - 1) % n : max(0, i - 1)], c = spine[closed ? (i + 1) % n : min(n - 1, i + 1)];
      const t = unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]), s = unit(cross(t, abs(t[2]) > .9 ? [0, 1, 0] : [0, 0, 1])), d = cross(t, s), k = w(i), p = spine[i];
      const ring = Array.from({ length: sides }, (_, q) => { const a = q / sides * TAU, u = cos(a), v = sin(a) * flat; return put(p.map((o, j) => o + (s[j] * u + d[j] * v) * k), .2 + .8 * u * u); });
      if (last) join(last, ring); else first = ring;
      last = ring;
    }
    if (closed) join(last, first);
  };
  const join = (a, b) => { for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; index.push(a[k], a[j], b[k], a[j], b[j], b[k]); } };
  const pen = {
    blade: (spine, width, flat = .45) => rod(spine, width, flat, false),
    loop: (spine, width) => rod(spine, width, 1, true),
    gem([x, y, z], w, h) { form.round ? rod(along(6, t => [x, y - cos(t * Math.PI) * h, z]), t => sin(t * Math.PI) * w, 1, false) : rod([[x, y - h, z], [x, y, z], [x, y + h, z]], [0, w, 0], 1, false); },
    /** A thin filled face, for glass. */
    pane(points, bright) { const mid = put(points.reduce((m, p) => m.map((v, i) => v + p[i] / points.length), [0, 0, 0]), bright, .3), ids = points.map(p => put(p, bright + .12, .42)); ids.forEach((id, i) => index.push(mid, id, ids[(i + 1) % ids.length])); },
  };

  if (family === 'bolt') { frame = { side: [1, 0], out: [0, 1], size: 1, lean: 0, phase: 0, at: [.001, -.6, 0] }; form.draw(pen); return finish(0); }

  // The floor: the school's own outline, not a compass circle, with a soft bed of light just inside it.
  const steps = length || own ? 0 : 144, rows = length || own ? 0 : ward || family === 'landing' ? 1 : form.rows ?? 1, still = { side: [1, 0], out: [0, 1], size: 1, lean: 0, phase: 0 };
  for (let row = 0; row < rows; row++) {
    const inner = 1 - row * .09, width = (ward ? .045 : .07) * (row ? .5 : 1);
    let was = null;
    for (let i = 0; i <= steps; i++) {
      const a = i / steps * TAU, u = a % TAU, r = radius * (form.rim(u) ?? 1) * inner, w = width * (form.thick?.(u) ?? 1), x = cos(a), z = sin(a);
      frame = { ...still, at: [0, .06 + floorAt(x * r, z * r), 0], phase: a };
      const now = [put([x * r, 0, z * r], .95), put([x * (r - w), 0, z * (r - w)], .7)];
      if (!row && !ward) { now.push(put([x * (r - w), 0, z * (r - w)], .45, .3)); frame.at = [0, .05 + floorAt(x * r * .66, z * r * .66), 0]; now.push(put([x * r * .66, 0, z * r * .66], .3, 0)); }
      // Skipping both sides of a gap keeps each dash's own length.
      const open = i && !form.gap?.((i - .5) / steps * TAU);
      if (was && open) index.push(was[0], was[1], now[0], was[1], now[1], now[0]);
      if (was && now.length > 2) index.push(was[2], was[3], now[2], was[3], now[3], now[2]);
      was = now;
    }
  }
  // A flat stroke on the ground through [x, z] points; `alpha` may differ between its two edges.
  own?.marks((points, width, { bright = .9, alpha = 1, edge = alpha, phase = 0, born: at = 0, deed: way } = {}) => {
    frame = { ...still, at: [0, .06, 0], phase, born: at, deed: way }; let was = null;
    points.forEach(([x, z], i) => {
      const b = points[max(0, i - 1)], c = points[min(points.length - 1, i + 1)], l = hypot(c[0] - b[0], c[1] - b[1]) || 1, w = (typeof width === 'function' ? width(i / (points.length - 1)) : width) / l, nx = (c[1] - b[1]) * w, nz = (b[0] - c[0]) * w;
      const now = [put([x + nx, 0, z + nz], bright, alpha), put([x - nx, 0, z - nz], bright * .85, edge)];
      if (was) index.push(was[0], was[1], now[0], was[1], now[1], now[0]); was = now;
    });
  });
  const floorEnd = index.length;
  const places = (own ? own.places : length ? furrow(length, sigil, strikes, rnd) : stand(family, sigil, strikes, rnd)).filter(s => detail >= .5 || !s.small);
  for (const s of places) {
    const x = s.x ?? cos(s.a) * s.r * radius, z = s.z ?? sin(s.a) * s.r * radius, a = s.face ?? (s.a ?? (s.x > 0 ? 0 : Math.PI));
    frame = { at: [x, .04 + floorAt(x, z) + (s.lift ?? 0), z], side: [-sin(a), cos(a)], out: [cos(a), sin(a)], size: s.size * (.92 + rnd() * .16), lean: s.lean, phase: s.a ?? s.z, born: (s.wave ?? 0) * gap + (s.along ?? 0) * pace, deed: s.deed };
    form.draw(pen);
  }
  if (family === 'weave') { // the web itself: strands slung from anchor to anchor
    const corner = places.map(s => { const x = cos(s.a) * s.r * radius, z = sin(s.a) * s.r * radius; return [x, floorAt(x, z), z]; });
    for (let i = 0; i < 3; i++) for (const [h, sag, w] of [[1.25, .34, .022], [.8, .2, .014], [.4, .1, .01]]) {
      const a = corner[i], b = corner[(i + 1) % 3];
      frame = { ...still, at: [0, .06, 0], phase: i * 2.1 };
      rod(along(10, t => { const pull = 1 - sin(t * Math.PI) * .22; return [(a[0] + (b[0] - a[0]) * t) * pull, a[1] + (b[1] - a[1]) * t + h - sin(t * Math.PI) * sag, (a[2] + (b[2] - a[2]) * t) * pull]; }), w, 1, false);
    }
  }
  if (family === 'convergence') for (const s of places.filter(s => s.root)) { // furrows drawn to the middle
    const x = cos(s.a), z = sin(s.a);
    frame = { ...still, at: [0, .06, 0], phase: s.a };
    rod([.78, .5, .16].map(k => [x * k * radius, floorAt(x * k * radius, z * k * radius), z * k * radius]), [0, .035, 0], .3, false);
  }
  return finish(floorEnd);
  function finish(split) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('foot', new Float32BufferAttribute(foot, 3));
    geometry.setAttribute('facet', new Float32BufferAttribute(facet, 4));
    geometry.setAttribute('born', new Float32BufferAttribute(born, 1));
    if (own) geometry.setAttribute('deed', new Float32BufferAttribute(deed, 2));
    geometry.setIndex(index);
    // Two draws: the floor lies open to whatever marks the ground, the pieces hide what stands behind them.
    if (split) geometry.addGroup(0, split, 0);
    geometry.addGroup(split, index.length - split, split || length ? 1 : 0);
    return geometry;
  }
}

const VERTEX = `
  attribute vec3 foot; attribute vec4 facet; attribute float born;
  uniform float age, beat, still, gather, omen; uniform int motion;
  varying float light, veil; varying vec2 bed; varying vec3 solid;
  void main() {
    float phase = facet.y, h = facet.z, piece = step(.0001, abs(foot.x) + abs(foot.z)), t = age * still;
    vec3 p = position, f = foot;
    float grow = clamp((age - born - (.5 + .5 * sin(phase * 5.)) * .12) / .26, 0., 1.);
    grow = 1. - pow(1. - grow, 3.); grow *= 1. + .12 * sin(grow * 3.1416);
    float turn = 0., flash = 0.;
    if (motion == 1) { p.xz += vec2(sin(h * 5. - t * 8. + phase * 3.), cos(h * 4. - t * 6.5 + phase)) * .13 * h * h * piece; p.y *= mix(1., .86 + .2 * sin(t * 9. + phase * 7.), piece); }
    if (motion == 2) { float hop = floor(t * 14. + phase * 3.); flash = fract(sin(hop * 12.9 + phase) * 43758.5) - .45; p.xz *= 1. + piece * (fract(sin(hop * 7.1 + phase) * 9631.) - .5) * .5; }
    if (motion == 3) { float s = sin(t * 3.4 - phase * 2.); p.y *= 1. + .16 * s * piece; f.xz *= 1. + .035 * s; }
    if (motion == 4) turn = t * 1.5 + phase;
    if (motion == 5) { float s = pow(.5 + .5 * sin(t * 5. - phase), 3.); p *= 1. + .13 * s * piece; flash = s * .25; }
    if (motion == 7) p.y *= mix(1., .4 + .75 * abs(sin(t * 7. + phase * 5. + p.x * 3. + p.z * 4.)), piece);
    if (motion == 8) { float s = t * 2.; turn = (floor(s) + smoothstep(0., .22, fract(s))) * .5236 + phase; }
    if (motion == 9) p.xz += vec2(sin(t * 2.1 + phase * 3.), cos(t * 1.7 + phase * 2.)) * .12 * h * h * piece;
    if (piece > .5) { float c = cos(turn), s = sin(turn); p.xz = mat2(c, s, -s, c) * p.xz; }
    if (motion == 6) { float a = t * 1.1, c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); f.xz = m * f.xz; p.xz = m * p.xz; }
    f.xz *= 1. + gather * pow(1. - clamp(age / .32, 0., 1.), 2.);
    p = f + p * mix(1., grow, piece);
    solid = vec4(modelMatrix * vec4(p, 1.)).xyz * piece;
    bed = vec2(phase, piece > .5 || facet.w > .9 ? 0. : 1. + length(position.xz));
    light = clamp(facet.x + flash + exp(-beat * 5.) * .45, 0., 1.);
    veil = facet.w * mix(max(clamp(age * 6., 0., 1.), omen), 1., piece);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAGMENT = `
  uniform vec3 deep, tint, core; uniform float opacity, age, uPale;
  varying float light, veil; varying vec2 bed; varying vec3 solid;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  void main() {
    // The bed under a field is light raked across the floor, never a flat plate.
    float rake = bed.y < .5 ? 1. : smoothstep(.3, .85, noise(vec2(cos(bed.x), sin(bed.x)) * 13. + bed.y * .6) * .6 + noise(vec2(cos(bed.x) * 34., sin(bed.x) * 34. + bed.y * 1.7 - age * .5)) * .5);
    bool piece = dot(solid, solid) > 0.;
    vec3 n = piece ? normalize(cross(dFdx(solid), dFdy(solid))) : vec3(0., 1., 0.);
    n *= sign(dot(n, cameraPosition - solid)); // whichever way the triangle was wound, its lit face is the one seen
    float sun = piece ? .5 + .5 * dot(n, vec3(.42, .78, .46)) : .8;
    vec3 c = mix(deep, tint, smoothstep(.12, .98, light * .5 + sun * .5));
    c = mix(c, core, smoothstep(.95, 1.35, light * .8 + sun * .5) * .75);
    c = mix(c, tint / max(.01, max(tint.r, max(tint.g, tint.b))) * (.05 + .16 * light), uPale); // light on snow is no light: there the pieces are deep glass
    if (piece) { gl_FragColor = vec4(c * (.3 + sun * .9), opacity * veil * .94); }
    else gl_FragColor = vec4(c * (.75 + light * .6), opacity * veil * rake * (.42 + light * .56));
    gl_FragColor.a = mix(gl_FragColor.a, 1. - pow(1. - min(1., gl_FragColor.a), 2.2), uPale);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function formMaterial(school, tint, reduced, gather = 0, floorUniforms = null) {
  const palette = FX_PALETTE[school] ?? FX_PALETTE.arcane;
  return new ShaderMaterial({
    uniforms: floorUniforms ?? { uPale: PALE, tint: { value: new Color(tint ?? palette.mid) }, deep: { value: new Color(...linear(palette.rim)) }, core: { value: new Color(...linear(palette.core)) },
      age: { value: 0 }, beat: { value: 9 }, opacity: { value: 1 }, omen: { value: 0 }, still: { value: reduced ? .15 : 1 }, gather: { value: gather },
      motion: { value: (SCHOOL_FORMS[school] ?? SCHOOL_FORMS.arcane).motion } },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, transparent: true, depthWrite: !!floorUniforms, forceSinglePass: true,
  });
}

/** The mesh for one cast; `mesh.material[0].uniforms` drives both of its materials. Colours sit well under the bloom cap: the pieces are lit, not lamps. */
export function fieldMesh(ab, school, options) {
  const ground = formMaterial(school, ab.accent, options.reduced, ab.family === 'convergence' ? .4 : 0);
  const mesh = new Mesh(fieldGeometry({ school, family: options.family ?? ab.family, sigil: ab.sigil, strikes: ab.repeat ?? 1, gap: ab.interval ?? 0, ...options }), [ground, formMaterial(school, null, false, 0, ground.uniforms)]);
  mesh.name = 'Matrix:' + ab.id; mesh.frustumCulled = false;
  return mesh;
}

/** What a school throws. One geometry and one material per school, shared by every bolt in the air. */
export function boltBodies(reduced) {
  const made = new Map();
  return {
    take(school) {
      if (!made.has(school)) made.set(school, [fieldGeometry({ school, family: 'bolt' }), formMaterial(school, null, reduced)]);
      const mesh = new Mesh(...made.get(school)); mesh.name = 'BoltBody:' + school; mesh.frustumCulled = false;
      return mesh;
    },
    update(clock) { for (const [, material] of made.values()) material.uniforms.age.value = 1 + clock * 3; },
    dispose() { for (const pair of made.values()) for (const part of pair) part.dispose(); made.clear(); },
  };
}
