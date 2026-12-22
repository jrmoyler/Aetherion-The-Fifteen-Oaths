// Hair and facial hair, strand by strand. A style is a hairline, an undercoat on the scalp and layers of
// distinct locks over it: every lock is its own tapered ribbon with a raised spine, darker roots and edges and a
// lighter tip, so hair reads as strands with gaps and direction, never as a smooth shell.
//
//   { use: 'hair', style, color, streak, grey, ...style parameters, tendrils, beard, moustache, band }
//
// style    'tousled'  layered locks lying on the scalp, flowing away from `crown`; `top`/`side`/`back`/`bang`
//                     lengths, `lift` volume, `mess` randomness, `flick` tips standing off (spiky = high flick)
//          'bob'      straight locks hanging from a centre parting to `length`, a cut fringe (`bang`)
//          'long'     locks falling from the crown to `length`; add `tail` to tie them back
//          'updo'     combed over the scalp into a knot: `knot: { at, radius, kind: 'coil'|'puff'|'braid'|'messy'|'twist', tie }`
//                     (+ `tail` for a ponytail falling from the knot, `wave` for curly combed hair)
//          'coils'    tight curls: a cap sculpted into rounded clumps of curls, `top` height of a high-top, `curl` size
//          'buzz'     clipped to the scalp (only the undercoat, shaded as stubble)
//          'locs'     ropes rooted on the crown and falling to `length`
//          'cornrows' raised plaits from the front hairline back to a braided knot at the nape
//          'twists'   rope twists drawn up from the hairline into a wound knot on the crown
//          'braid'    combed back and plaited down the back; 'spiky', 'bun' kept as earlier names
//          'none'     bald; `stubble: true` leaves a shaved shadow
// hairline `fringe` front height (-.5 chin .. .5 crown), `temple` recession at the temples, `sideLine` height
//          over the ear, `nape`; `fade: { to, from }` blends the undercoat into skin between two heights (shaved sides)
// tendrils [[phiDeg, y, length, curl, forward]] loose strands hanging from the scalp; `beads` puts rings on them
// beard    { style: 'full'|'goatee'|'long'|'chin', length, color, moustache: length|false, soul }
// knot     { at: [x, y, z] in head space, radius, kind, tie }.  Head space: origin at the head's centre, +y up,
//          +z forward, chin to crown = 1.
import { Vector3 } from 'three';
import { cranium, sculpt } from '../head.js';
import { MAT, TAU, V, clamp, lerp, ring, smooth } from './kernel.js';

const PI = Math.PI, GOLD = 2.39996323, DOWN = V(0, -1, 0);
const dirOf = (phi, y) => { const cy = clamp(2 * y, -1, 1), st = Math.sqrt(1 - cy * cy); return V(st * Math.sin(phi), cy, st * Math.cos(phi)); };
const wrapA = (phi) => Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
/** A smooth curve through the points (Catmull-Rom): hair bends, it does not fold. */
const polyline = (pts) => (s) => {
  const f = clamp(s, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i;
  const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
  const h = (k) => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t);
  return V(h('x'), h('y'), h('z'));
};

const LEGACY = { spiky: 'tousled', bun: 'updo' };
const DEFAULTS = {
  tousled: { top: .3, side: .16, back: .18, bang: .2, lift: .035, flick: .25, mess: .5, count: 230 },
  bob: { length: .62, bang: .2, count: 165 },
  long: { length: 1, count: 165 },
  updo: { count: 120 }, braid: { count: 105 },
  coils: { top: .03, curl: .026 },
  buzz: {}, locs: { length: .55, count: 44 }, cornrows: { rows: 9 }, twists: { rows: 16 }, none: {},
};

/**
 * Tag a lock's vertices with where they sit on it, for the strand shading in material.js: hair is never metal, so
 * the metalness slot carries 2 + across (0..1) and the kind slot 5 + .8 * (along - .5), which still reads as hair
 * everywhere the kind is tested. Vertices are laid out by grid(1, rows): two per row, root row first. The across
 * slot also holds a number of the lock's own in steps of 4, so no two split alike; that number modulo 4 says how
 * many strands the lock is wide (material.js), chosen from its real width so hair is equally fine everywhere.
 */
function lockCoords(bag, first, width) {
  const n = bag.count - first, rows = n / 2 - 1; if (rows < 1) return;
  bag.lockCount = (bag.lockCount ?? 0) + 1;
  const own = 4 * (4 * (bag.lockCount * 5 % 8) + (width < .008 ? 0 : width < .017 ? 1 : width < .034 ? 2 : 3));
  for (let k = 0; k < n; k++) { const at = (first + k) * 3; bag.sm[at + 1] = 2 + own + k % 2; bag.sm[at + 2] = 5 + .8 * (Math.floor(k / 2) / rows - .5); }
}
/** Hair on a surface that thins out: `thin` (0 full .. 1 bare) per vertex rides in the metalness slot (material.js). */
function thinOut(bag, first, thin) { for (let k = first; k < bag.count; k++) bag.sm[k * 3 + 1] = clamp(thin[k - first] ?? 0, 0, 1); }

export function hair(c, raw) {
  const legacy = raw.style ?? 'spiky', style = LEGACY[legacy] ?? legacy;
  const o = { color: 'hair', streak: null, grey: .4, fringe: .3, temple: 0, sideLine: .13, nape: -.3, density: 1, ...DEFAULTS[style], ...raw };
  if (legacy === 'spiky') { o.flick = raw.flick ?? .5; if (raw.length) { o.top = raw.length * 1.4; o.side = raw.length * .7; o.back = raw.length * .9; o.bang = raw.length; } }
  if (raw.locks) o.count = raw.locks * .7;
  const { C, H, P } = c.head, col = c.pal(o.color), other = o.streak ? c.pal(o.streak) : col, skinTone = c.pal('skin').clone().multiplyScalar(.6), HEAD = [['head', 1]];
  const place = (p) => V(C.x + p.x * H, C.y + p.y * H, C.z + p.z * H);
  const onScalp = (d, off = 0) => { const p = cranium(d, P); return p.addScaledVector(p.clone().normalize(), off); };
  const scalp = (phi, y, off = 0) => onScalp(dirOf(phi, y), off);
  // Hanging hair is carried by the head near its root and by the upper back lower down.
  const hang = (p) => { const low = smooth(-.5, -1.3, (p.y - C.y) / H); return [['head', 1 - low], ['spine2', low]]; };
  const rnd = (a = 1) => (c.rand() - .5) * 2 * a, q = c.q, N = (n) => Math.max(1, Math.round(n * o.density * Math.min(1, .35 + .65 * q)));
  /** Front hairline height by angle round the head: fringe at the brow, receding temples, over the ear, the nape. */
  const line = (phi) => {
    const a = wrapA(phi), front = o.fringe + o.temple * Math.exp(-(((a - .62) / .3) ** 2)) - .05 * smooth(.45, 1, a);
    return lerp(lerp(front, o.sideLine, smooth(.75, 1.2, a)), lerp(o.sideLine - .12, o.nape, smooth(1.6, 2.5, a)), smooth(1.2, 1.6, a));
  };
  const tone = (grey = o.streak ? o.grey : 0) => col.clone().lerp(other, c.rand() < grey ? .34 : .1).multiplyScalar(.86 + c.rand() * .24); // most of the variety is strand by strand, in material.js
  c.bag.part = 'hair';
  const pale = (col.r + col.g + col.b) / 3 > .3;

  /** One lock: a ribbon along path(s) in head space, `width` at the root tapering to the tip, spine raised along `normalAt`. */
  const lock = (path, width, normalAt, { rows = 5, taper = .8, shade = tone(), skin = HEAD, tip = pale ? 1.12 : 1.35, root = pale ? .78 : .6, belly = 0, round = 0 } = {}) => {
    const a = new Vector3(), b = new Vector3(), light = shade.clone().multiplyScalar(tip), dark = shade.clone().multiplyScalar(root), first = c.bag.count;
    c.bag.grid(1, Math.max(4, Math.round(rows * 1.9 * Math.min(1, .5 + .5 * q))), (u, v) => {
      const p = path(v), ahead = a.copy(path(Math.min(1, v + .05))).sub(b.copy(path(Math.max(0, v - .05)))).normalize(), n = normalAt(p, v), side = new Vector3().crossVectors(ahead, n);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); side.normalize();
      const rootWidth = .18 + .82 * smooth(0, .20, v);
      // `round` closes the last part of the lock in a rounded end instead of a cut, blunt wedge.
      const end = round ? Math.sqrt(Math.max(0, 1 - smooth(1 - round, 1.02, v) ** 2)) : 1;
      const w = rootWidth * width * ((1 - v) ** taper * (1 + belly * Math.sin(PI * v)) + .04) * end, across = (u - .5) * 2;
      const colour = dark.clone().lerp(shade, smooth(0, .3, v)).lerp(light, v * v);
      const world = place(p.clone().addScaledVector(side, across * w).addScaledVector(n, w * (o.ridge ?? .23) * .5));
      return { p: world, n: n.clone().addScaledVector(side, across * .3).normalize(), skin: typeof skin === 'function' ? skin(world) : skin, c: colour };
    }, { color: shade, mat: MAT.hair, inside: C });
    lockCoords(c.bag, first, width);
  };
  /** A round rope along centre(s): plaits, locs, twists and tails. `pattern` (a, v) -> brightness gives the winding. */
  const rope = (centre, radius, { nu = 7, nv = 10, shade = col, skin = HEAD, pattern = null, swell = null, flat = 1 } = {}) => {
    const a = new Vector3(), b = new Vector3(), up = new Vector3(), sideV = new Vector3();
    c.bag.grid(Math.max(5, Math.round(nu * Math.min(1, .6 + .4 * q))), Math.max(3, Math.round(nv * Math.min(1, .5 + .5 * q))), (u, v) => {
      const p0 = centre(v), ahead = a.copy(centre(Math.min(1, v + .03))).sub(b.copy(centre(Math.max(0, v - .03)))).normalize();
      up.copy(p0).setY(p0.y * .3); if (up.lengthSq() < 1e-6) up.set(0, 0, -1); up.addScaledVector(ahead, -up.dot(ahead)); if (up.lengthSq() < 1e-6) up.set(1, 0, 0); up.normalize(); sideV.crossVectors(ahead, up);
      const ang = u * TAU, r = (typeof radius === 'function' ? radius(v) : radius) * (swell ? swell(ang, v) : 1) * (v > .985 || v < .015 ? .35 : 1);
      const world = place(p0.clone().addScaledVector(up, Math.cos(ang) * r * flat).addScaledVector(sideV, Math.sin(ang) * r));
      return { p: world, skin: typeof skin === 'function' ? skin(world) : skin, c: shade.clone().multiplyScalar(pattern ? pattern(ang, v) : .8 + .3 * Math.abs(Math.sin(ang * 3 + v * 30))) };
    }, { closeU: true, color: shade, mat: MAT.hair, inside: (p) => place(centre(.5)).lerp(p, .0) });
  };
  const plait = (links) => ({ swell: (a, v) => .78 + .22 * Math.abs(Math.sin(v * links * PI + (Math.cos(a) > 0 ? 0 : PI / 2))), pattern: (a, v) => .62 + .5 * Math.abs(Math.sin(v * links * PI + Math.sin(a) * 1.4)) });
  const twist = (turns) => ({ swell: (a, v) => .82 + .18 * Math.sin(a * 2 + v * turns * TAU), pattern: (a, v) => .6 + .5 * (.5 + .5 * Math.sin(a * 2 + v * turns * TAU)) });
  const band = (at, r, tie, thick = .014, tilt = 0) => c.bag.solid(ring(r, r, thick, 12, 5), (p) => place(V(at.x + p.x, at.y + p.z * Math.cos(tilt) - p.y * Math.sin(tilt), at.z + p.y * Math.cos(tilt) + p.z * Math.sin(tilt))), hang(place(at)), c.pal(tie), /gold|brass|bead|copper|ring|steel|silver/i.test(tie) ? MAT.gold : MAT.leather, 1);

  /** Undercoat: close to the scalp, dark, so gaps between locks read as depth. `fade` blends it into skin (shaved sides). */
  const cap = ({ off = .012, shade = col.clone().lerp(other, o.streak ? .55 * o.grey + .1 : 0).multiplyScalar(pale ? .62 : o.streak ? .5 : .34), bump = null, low = line, top = .499, res = [34, 12], relief = false } = {}) => {
    const first = c.bag.count, thin = [];
    c.bag.grid(res[0] * q, res[1] * q, (u, v) => {
      const phi = u * TAU;
      const hairline = low(phi) + .008 * Math.sin(phi * 11) + .004 * Math.sin(phi * 23 + 2);
      const y = lerp(hairline, top, v);
      const p = scalp(phi, y, off + (bump ? bump(phi, y) : 0));
      let colour = shade;
      if (o.fade) { const k = smooth(o.fade.to ?? o.sideLine, o.fade.from ?? .3, y) * (1 - .0 * Math.cos(phi)); colour = skinTone.clone().lerp(shade, lerp(o.fade.min ?? .25, 1, k)); }
      // Sparse hair at the temples lets skin show between the first roots.
      // Under a fringe the roots are dense: skin showing between them there turns the fringe into a comb.
      colour = colour.clone().lerp(skinTone, .5 * (1 - smooth(0, .14, v)) * (1 - (o.bang ? .6 : 0) * smooth(.35, .85, Math.cos(phi))));
      thin.push(.95 * (1 - smooth(0, .12, v)) * (1 - (o.bang ? .5 : 0) * smooth(.35, .85, Math.cos(phi))));
      if (relief) return { p: place(p), skin: HEAD, c: colour.clone().multiplyScalar(clamp(.45 + relief(phi, y) * 26, .4, 1.5)) };
      return { p: place(p), n: p.clone().normalize(), skin: HEAD, c: colour };
    }, { closeU: true, color: shade, mat: MAT.hair, inside: C });
    thinOut(c.bag, first, thin);
  };
  /** A lock that lies on the scalp for `lay`, flowing away from K under gravity, then hangs free for `hangLen`. */
  const flowPath = (d0, { lay, K, grav = .5, swirl = 0, lift0 = .016, lift = .03, flick = 0, hangLen = 0, n = 7, keep = .4, fwd = 0 }) => {
    const pts = [], d = d0.clone(), t = new Vector3(), g = new Vector3(), sideV = new Vector3();
    for (let k = 0; k <= n; k++) {
      const s = k / n;
      pts.push(onScalp(d, lift0 + lift * Math.sin(PI * Math.min(1, s * 1.15)) ** .7 + flick * lay * s * s));
      t.copy(d).multiplyScalar(d.dot(K)).sub(K); if (t.lengthSq() < 1e-5) t.set(0, 0, 1); t.normalize();
      g.copy(DOWN).addScaledVector(d, d.y); sideV.crossVectors(d, t);
      t.addScaledVector(g, grav).addScaledVector(sideV, swirl); t.addScaledVector(d, -t.dot(d)).normalize();
      d.addScaledVector(t, lay / n / .42).normalize();
    }
    if (hangLen > 0) {
      const m = Math.max(2, Math.ceil(hangLen / .09)), p = pts[n].clone(), v = pts[n].clone().sub(pts[n - 1]).normalize(), own = Math.hypot(p.x, p.z);
      for (let k = 1; k <= m; k++) {
        v.lerp(DOWN, .5).normalize(); p.addScaledVector(v, hangLen / m); p.z += fwd * hangLen / m;
        const reach = Math.hypot(p.x, p.z), need = lerp(Math.min(own, keep), keep, smooth(0, .22, hangLen * k / m)) + .06 * smooth(-.3, -1, p.y); if (reach < need) { const push = need / Math.max(.05, reach); p.x *= push; p.z *= push; }
        pts.push(p.clone());
      }
    }
    return polyline(pts);
  };
  const outward = (p) => p.clone().setY(p.y * .5).normalize();
  /** Ends a path before it would hang in front of the eyes (between the brows and the cheekbones). */
  const offEyes = (path, floor = .062) => {
    const blocked = (p) => p.z > .16 && Math.abs(p.x) < .27 && p.y < floor;
    for (let k = 1; k <= 32; k++) if (blocked(path(k / 32))) { const cut = Math.max(.3, (k - 1) / 32); return (s) => path(s * cut); }
    return path;
  };
  /** Roots spread evenly over the hair-bearing scalp (golden-angle spiral), visited from the nape up so upper locks overlap lower ones. */
  const roots = (count, visit, { margin = .015, arc = null, minY = -.5 } = {}) => {
    const lowest = Math.min(o.nape, o.sideLine - .12) - .02, total = Math.round(count);
    for (let i = 0; i < total; i++) {
      const y = lerp(lowest, .497, ((i + .5) / total) ** .85), phi = i * GOLD + rnd(.2);
      if (y < line(phi) + margin || y < minY) continue;
      if (arc && wrapA(phi) > arc * PI / 180) continue;
      visit(phi, y, dirOf(phi, y));
    }
  };
  const knotOf = (k, fallback) => ({ at: V(...(k?.at ?? fallback)), r: k?.radius ?? .15, kind: k?.kind ?? 'coil', tie: k?.tie ?? null });
  /** Hair combed over the scalp into `at`. */
  const combed = (at, count, { wave = 0, width = .037, lift = .011 } = {}) => {
    const target = at.clone().normalize();
    // The hairline itself: fine locks rooted just under the undercoat's edge, so the brow line is hair and not a cut.
    for (let i = 0, n = Math.round(o.edge ?? count * .5); i < n; i++) {
      const phi = lerp(-1.9, 1.9, (i + c.rand()) / n), from = dirOf(phi, line(phi) - .006 + rnd(.008)), ph = c.rand() * TAU;
      lock((s) => onScalp(from.clone().lerp(target, s * .5).normalize(), lerp(.004, .013, smooth(0, .25, s)) + .012 * Math.sin(s * PI) + wave * .4 * (1 + Math.sin(s * 9 + ph)) * Math.sin(s * PI)), .018 + c.rand() * .012, (p) => p.clone().normalize(), { rows: 4, taper: .64, tip: 1.1, root: .9, belly: .5 });
    }
    for (let i = 0; i < count; i++) {
      const f = (i + .5) / count, phi = i * GOLD, h = line(phi), y = lerp(.49, h + .008, f ** .8), from = dirOf(phi, y), ph = c.rand() * TAU;
      lock((s) => onScalp(from.clone().lerp(target, s * .96).normalize(), lerp(.001, lift, smooth(0, .3, s)) + .014 * Math.sin(s * PI) + wave * .5 * (1 + Math.sin(s * 14 + ph)) * Math.sin(s * PI)).lerp(at, smooth(.75, 1, s) * .6),
        width + c.rand() * .018, (p) => p.clone().normalize(), { rows: 6, taper: .5, tip: 1.15, root: .8, belly: .2 });
    }
  };
  /** The knot hair is gathered into. */
  const knot = (k) => {
    const { at, r, kind, tie } = k;
    if (kind === 'twist') {
      // Rope twists wound round each other: loops in tilted planes about the knot's centre.
      const loops = N(7);
      for (let i = 0; i < loops; i++) {
        const tilt = rnd(.9), spin = i / loops * PI + rnd(.3), rr = r * (.55 + c.rand() * .3), ax = V(Math.cos(spin), 0, Math.sin(spin)), up = V(-Math.sin(spin) * Math.sin(tilt), Math.cos(tilt), Math.cos(spin) * Math.sin(tilt));
        rope((s) => at.clone().addScaledVector(ax, Math.cos(s * TAU) * rr).addScaledVector(up, Math.sin(s * TAU) * rr * .8 + r * .1), r * .3, { nu: 6, nv: 16, shade: tone(), ...twist(7) });
      }
    } else {
      const bumps = kind === 'puff' ? 9 : kind === 'braid' ? 6 : 2, depth = kind === 'puff' ? .12 : kind === 'braid' ? .14 : .1;
      c.bag.grid(20 * q, 11 * q, (u, v) => {
        const a = u * TAU, b = (v - .5) * PI;
        const wind = kind === 'puff' ? 1 + depth * Math.sin(a * bumps + Math.sin(b * 7) * 2) * Math.sin(b * bumps + a) : 1 + depth * Math.sin(a * bumps + b * 7);
        const shade = col.clone().lerp(other, o.streak ? .5 + .5 * Math.sin(a * 2 + b * 7) : 0).multiplyScalar(kind === 'puff' ? .55 + .6 * (wind - 1 + depth) / depth * .5 : .62 + .45 * Math.sin(b * 9 + a * bumps) ** 2);
        return { p: place(at.clone().add(V(Math.cos(b) * Math.cos(a) * r * wind, Math.sin(b) * r * (kind === 'puff' ? .95 : .8) * wind, Math.cos(b) * Math.sin(a) * r * wind))), skin: HEAD, c: shade };
      }, { closeU: true, color: col, mat: MAT.hair, inside: place(at) });
      if (kind === 'puff') for (let i = 0, n = N(35); i < n; i++) coil(at.clone(), dirOf(i * GOLD, lerp(-.42, .49, (i + .5) / n)), r * .98, o.curl ?? .028);
      if (kind === 'messy') for (let i = 0, n = N(16); i < n; i++) {
        const d = dirOf(i * GOLD, lerp(-.3, .49, c.rand())), root = at.clone().addScaledVector(d, r * .8), len = r * (.7 + c.rand() * .9), bend = V(rnd(.5), -.4 - c.rand() * .5, rnd(.5));
        lock((s) => root.clone().addScaledVector(d, len * s).addScaledVector(bend, len * s * s), .03 + c.rand() * .025, () => d, { rows: 4 });
      }
    }
    if (tie) band(V(at.x, at.y - r * .62, at.z + .03), r * .6, tie);
  };
  /** One small coil standing on a surface point: a ribbon wound in a helix. */
  function coil(centre, d, radius, size, turns = 1.3, shade = tone()) {
    const base = centre.clone().addScaledVector(d, radius), tu = new Vector3().crossVectors(d, Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), tv = new Vector3().crossVectors(d, tu), ph = c.rand() * TAU, h = size * (1 + c.rand() * .6);
    lock((s) => base.clone().addScaledVector(d, h * s * .8).addScaledVector(tu, Math.cos(ph + s * TAU * turns) * size * (1 - s * .3)).addScaledVector(tv, Math.sin(ph + s * TAU * turns) * size * (1 - s * .3)),
      size * .38, (p) => p.clone().sub(base).addScaledVector(d, size * .6).normalize(), { rows: 8, taper: .55, shade, tip: 1.4, root: .7 });
  }
  /** A bundle of locks hanging from the knot (ponytail). */
  const tail = (at, spec) => {
    const len = spec.length ?? .9, w = spec.width ?? .1, n = N(spec.count ?? 16), rise = spec.rise ?? .12, back = spec.back ?? .16;
    for (let i = 0; i < n; i++) {
      const a = i * GOLD, rr = Math.sqrt((i + .5) / n) * w, ox = Math.cos(a) * rr, oz = Math.sin(a) * rr * .7, l = len * (.8 + c.rand() * .3), sway = rnd(.05);
      lock((s) => V(at.x + ox * (.5 + s * 1.2) + sway * s, at.y + rise * Math.sin(Math.min(1, s * 3) * PI * .5) * (1 - s * .6) - l * s * s * .95 - l * .05 * s, at.z + oz * (.5 + s) - back * Math.sin(Math.min(1, s * 2.2) * PI * .5) - .05 * s),
        w * .5 + c.rand() * .02, (p) => V(ox * 3, .2, -1 + oz * 2).normalize(), { rows: 9, taper: .5, skin: hang, belly: .2 });
    }
    if (spec.tie) band(V(at.x, at.y + rise * .25, at.z - back * .3), w * .75, spec.tie, .02, 1.1);
  };

  // Swept wavy hair collects into a knot. Model the roots as one continuous
  // ridged surface so the rolled waves never reveal the ends of large cards.
  const gatheredWaves = style === 'updo' && o.wave > 0;
  function wavedScalp() {
    const waveCount = 13;
    c.bag.grid(84 * q, 13 * q, (u, v) => {
      const a = u * TAU, phase = a * waveCount + .75 * Math.sin(a * 3);
      const roots = line(a) - .045 + .018 * Math.sin(phase) + .011 * Math.cos(a * 3);
      const y = lerp(roots, .499, v);
      const swing = Math.sin(PI * v) * (.19 * Math.sin(v * 7 + a) + .13 * Math.sin(a));
      const crest = .5 + .5 * Math.cos(phase);
      const off = .005 + (.012 + 1.1 * o.wave * crest) * Math.sin(PI * v) ** .65;
      const p = scalp(a + swing, y, off);
      const rootFade = smooth(0, .08, v);
      const silver = o.streak ? .48 * crest ** 5 * (.5 + .5 * Math.sin(phase * 1.4 + v * 3)) : 0;
      const color = col.clone().lerp(other, silver).multiplyScalar(.56 + .62 * crest);
      color.lerp(skinTone, (1 - rootFade) * .90);
      return { p: place(p), skin: HEAD, c: color };
    }, { closeU: true, color: col, mat: MAT.hair, inside: C });
    // Fine hairs soften the rolled edge at the forehead and temples.
    for (let i = 0, count = N(65); i < count; i++) {
      const a = lerp(-1.7, 1.7, (i + .5) / count);
      const start = line(a) - .046 + .018 * Math.sin(13*a + .75*Math.sin(3*a));
      const len = .026 + c.rand() * .026;
      lock(t => scalp(a + .06 * t, start + len * t, .007 + .006 * Math.sin(t * PI)),
        .0035 + c.rand() * .003, outward, { rows: 3, shade: tone(), taper: .6 });
    }
  }
  /**
   * The fringe: a few broad sheaves, each a fan of overlapping locks that share one tip, laid in two layers. Hair
   * falls in clumps that close at the root and part at the ends; evenly spaced thin strands read as a comb.
   */
  const fringe = (reach, arc = 1.12) => {
    const sweep = o.sweep ?? .3, sheaves = N(8);
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < sheaves; i++) {
      const f = (i + .5 + rnd(.28) + layer * .5) / sheaves, phi = lerp(-arc, arc, f), edge = Math.abs(f * 2 - 1);
      const away = sweep + (phi - sweep * .6) * .32 + rnd(.07), len = reach * (.5 + .62 * edge ** 1.4 + rnd(.3) + (phi * sweep > 0 ? .16 : 0)) * (layer ? .72 : 1.05), y0 = line(phi);
      const tipPhi = phi + away * .55, tipY = y0 - len, curl = rnd(.05), fan = 5;
      for (let k = 0; k < fan; k++) {
        const g = (k + .5) / fan * 2 - 1, d0 = dirOf(phi + g * .15 + rnd(.02), y0 + (layer ? .13 : .06) + rnd(.02)), short = 1 - Math.abs(g) * (.05 + c.rand() * .45), wide = .034 + c.rand() * .02;
        const path = (s) => {
          const t = s * short, a = lerp(phi + g * .15 * (1 - .75 * t), tipPhi, t * t * .55 + t * .45) + curl * Math.sin(t * 5), y = lerp(clamp(d0.y / 2, -.5, .49), tipY, t ** 1.12);
          return onScalp(dirOf(a, Math.max(-.46, y)), .02 + layer * .013 + (o.lift ?? .02) * 1.1 * Math.sin(PI * Math.min(1, t * 1.05)) + .018 * t * (1 - Math.abs(g)));
        };
        lock(offEyes(path), wide, (p) => p.clone().normalize(), { rows: 7, taper: .42, belly: .22, round: .16 });
      }
    }
  };
  /** Relief of a head of tight curls: rounded clumps with creases between them, no two the same height. */
  const curls = (phi, y) => {
    // One rounded clump per cell of a jittered lattice wrapped round the head.
    const across = 26, X = phi / TAU * across, Yy = y * 24; let d1 = 9, d2 = 9, high = 0;
    for (let j = Math.floor(Yy) - 1; j <= Math.floor(Yy) + 1; j++) for (let i = Math.floor(X) - 1; i <= Math.floor(X) + 1; i++) {
      const h = (k) => { const v = Math.sin((((i % across) + across) % across) * 127.1 + j * 311.7 + k * 74.7) * 43758.5; return v - Math.floor(v); };
      const d = Math.hypot(X - i - .15 - .7 * h(1), Yy - j - .15 - .7 * h(2)); if (d < d1) { d2 = d1; d1 = d; high = h(3); } else if (d < d2) d2 = d;
    }
    return .034 * Math.sqrt(clamp((d2 - d1) * 1.3, 0, 1)) * (.6 + .5 * high);
  };
  // ---- the styles ----
  if (style !== 'none' || o.stubble) {
    if (style === 'none') cap({ off: .004, shade: skinTone.clone().lerp(col, .35) });
    else if (style === 'buzz') cap({ off: .006, shade: skinTone.clone().lerp(col, o.cover ?? .7), bump: (phi, y) => .002 * Math.sin(phi * 40) * Math.sin(y * 90) });
    else if (style === 'coils') cap({ off: .014, bump: (phi, y) => (o.top ?? 0) * smooth(o.fade?.from ?? .2, .42, y) + curls(phi, y) * smooth(o.fade ? .12 : -.2, .3, y), res: o.res ?? [72, 25], relief: curls });
    else if (style === 'cornrows' || style === 'twists') cap({ off: .006, shade: skinTone.clone().lerp(col, .55) });
    else if (gatheredWaves) wavedScalp();
    else cap();
  }
  const K = V(...(o.crown ?? [0, .82, -.55])).normalize();
  if (style === 'tousled') {
    roots(N(o.count * 1.05), (phi, y, d) => {   // narrower locks, so more of them
      const a = wrapA(phi), h = line(phi), front = Math.cos(phi), top = smooth(.22, .42, y), isBang = front > .25 && y < h + .16 && a < 1, overEar = a > .9 && a < 2.1 && y < .16;
      const len = (isBang ? o.bang : lerp(a > 2 ? o.back : o.side, o.top, top)) * (overEar ? .7 : 1) * (.75 + c.rand() * .5);
      if (len < .02 || isBang) return;
      const path = flowPath(d, { lay: len, K: isBang ? V(...(o.part ?? [0, .9, -.1])).normalize() : K, grav: isBang ? 1.1 : .45 + .4 * (1 - top) + .9 * smooth(.1, -.2, y), swirl: rnd(o.mess * lerp(.3, 1, smooth(-.2, .12, y))) + (o.sweep ?? 0) * (isBang || top > .5 ? 1 : .3),
        lift0: .016 + (isBang ? .02 : 0), lift: o.lift * (.4 + top) * (.6 + c.rand() * .8), flick: (isBang ? .12 : o.flick * lerp(.15, 1, smooth(-.2, .12, y))) * (.5 + c.rand()), n: 6 });
      lock(offEyes(path), .032 + c.rand() * .026, (p) => p.clone().normalize(), { rows: 5, taper: .5, belly: .35, round: .2 });
    });
    if (o.bang > .03) fringe(o.bang);
  } else if (style === 'bob' || style === 'long') {
    const part = V(...(o.part ?? [0, 1, -.05])).normalize();
    roots(N(o.count), (phi, y, d) => {
      const front = Math.cos(phi), h = line(phi), isBang = o.bang && front > .5 && y < h + .2;
      if (!isBang && !o.bang && !o.tail && front > .45 && y < h + .1) return;
      if (o.tail) {
        const gather = V(...(o.knot?.at ?? [0, -.22, -.44]));
        return lock((s) => onScalp(d.clone().lerp(gather.clone().normalize(), s).normalize(), .02 + .02 * Math.sin(s * PI)).lerp(gather, s * s * s), .085 + c.rand() * .05, (p) => p.clone().normalize(), { rows: 7, taper: .4 });
      }
      const total = isBang ? o.bang * (.85 + c.rand() * .3) : o.length * (.85 + c.rand() * .25) * (.6 + .4 * smooth(-.3, .3, y)), lay = Math.min(total, isBang ? total : .22 + .3 * smooth(.1, .45, y));
      // Hair falls to either side of the parting, like curtains, and not down over the face.
      const away = isBang ? part : V(0, d.y, d.z + .02).addScaledVector(part, .25).normalize();
      if (isBang) return;
      lock(flowPath(d, { lay, K: away, grav: .9, swirl: rnd(.12), lift0: .018, lift: o.lift ?? .02, hangLen: total - lay, keep: o.keep ?? .37, n: 6 }), .058 + c.rand() * .032, outward, { rows: 8, taper: .45, skin: total > .7 ? hang : HEAD, belly: .15, round: .12 });
    }, { arc: o.arc ?? null });
    if (o.bang) fringe(o.bang);
    if (o.tail) tail(V(...(o.knot?.at ?? [0, -.22, -.44])), o.tail);
  } else if (style === 'updo' || style === 'braid') {
    const k = knotOf(o.knot ?? o.bun, style === 'braid' ? [0, -.2, -.44] : [0, .4, -.3]);
    if (!gatheredWaves) combed(k.at, o.combed === false ? 0 : N(o.count), { wave: o.wave ?? 0 });
    if (style === 'braid' || o.braid) {
      const spec = o.braid ?? {}, len = spec.length ?? .9, w = spec.width ?? .1, links = Math.max(3, Math.round(len / .11));
      rope((s) => k.at.clone().add(V(Math.sin(s * 5) * .02, -len * s, -.05 * Math.sin(s * PI) - .04 * s)), (v) => w * (1 - v * .5), { nu: 10, nv: links * 4, skin: hang, ...plait(links) });
      if (spec.tie) for (const s of [.02, .95]) band(k.at.clone().add(V(0, -len * s, -.04 * s)), w * (1 - s * .5), spec.tie, .016, PI / 2);
    } else if (o.tail) { tail(k.at, o.tail); if (k.tie) band(k.at.clone(), .07, k.tie, .02, 1.1); } else knot(k);
  } else if (style === 'locs') {
    const base = o.fade?.from ?? .14, n = N(o.count);
    for (let i = 0; i < n; i++) {
      const phi = i * GOLD, y = lerp(base, .495, ((i + .5) / n) ** .8), d = dirOf(phi, y), root = onScalp(d, .005), out = V(Math.sin(phi), 0, Math.cos(phi)), len = o.length * (.7 + c.rand() * .5), stand = (o.stand ?? .2) * (.5 + c.rand());
      const fwd = Math.cos(phi) > .3 ? (o.back ?? 0) : 0, dir = out.clone().multiplyScalar(1 - fwd).add(V(rnd(.25), 0, -fwd * 1.2)).normalize();
      rope((s) => { const p = root.clone().addScaledVector(d, stand * len * Math.sin(Math.min(1, s * 2.2) * PI * .5)).addScaledVector(dir, len * .55 * s).add(V(0, -len * .75 * s * s, 0)); const reach = Math.hypot(p.x, p.z), need = .4; if (p.y < .3 && reach < need) { const push = need / Math.max(.05, reach); p.x *= push; p.z *= push; } return p; },
        (v) => (o.r ?? .034) * (1 - v * .25), { nu: 6, nv: 9, shade: tone(), ...twist(len * 14) });
    }
  } else if (style === 'cornrows' || style === 'twists') {
    const rows = Math.round(o.rows), up = style === 'twists', k = knotOf(o.knot, up ? [0, .5, -.12] : [0, -.08, -.5]), target = k.at.clone().normalize();
    for (let i = 0; i < rows; i++) {
      // Each row starts on the hairline and runs over the scalp into the knot.
      const phi = up ? i / rows * TAU : lerp(-1.75, 1.75, (i + .5) / rows), from = dirOf(phi, line(phi) + .012), links = up ? 9 : 13;
      rope((s) => onScalp(from.clone().lerp(target, s * .97).normalize(), .012 + (up ? .012 : .008)).lerp(k.at, smooth(.8, 1, s) * .5), (v) => (o.r ?? (up ? .034 : .026)) * (1 - .15 * v), { nu: 6, nv: links * 3, shade: tone(), flat: up ? .85 : .7, ...(up ? twist(links) : plait(links)) });
      if (o.beads && !up) for (const s of o.beadAt ?? [.34, .58]) if ((i + Math.round(s * 10)) % 2 === 0) { const p = onScalp(from.clone().lerp(target, s * .97).normalize(), .016); band(p, .024, o.beads, .012, PI / 2 - Math.atan2(p.y, -p.z) * 0); }
    }
    knot({ ...k, kind: o.knot?.kind ?? (up ? 'twist' : 'braid') });
  }
  if (o.knot && ['tousled', 'coils', 'bob'].includes(style)) { const k = knotOf(o.knot, [0, .5, -.2]); combed(k.at, N(26), { width: .05 }); if (o.tail) tail(k.at, o.tail); else knot(k); }

  // Loose strands: [phiDeg, y, length, curl, forward]
  // A tendril is a few fine strands, not one ribbon. None may hang over the eyes: one rooted over the brow ends
  // above them like the fringe (finer and more spread), the others are swept past the outer eye corners.
  for (const [deg, y, len0, curl = 0, fwd = 0] of o.tendrils ?? []) for (let k = 0, strands = curl ? 3 : 5; k < strands; k++) {
    const front = Math.abs(deg) < 46, phi = deg * PI / 180 + rnd(front ? .13 : .07), len = len0 * (1 - k * .1 - c.rand() * .14), root = scalp(phi, y + rnd(.014), .02), out = outward(root), ph = c.rand() * TAU, tu = V(out.z, 0, -out.x), turns = len / .12, sway = rnd(.035);
    const raw = (s) => {
      const p = root.clone().addScaledVector(out, .02 + .05 * Math.sin(PI * s)).addScaledVector(tu, sway * s * s).add(V(0, -len * s, fwd * s));
      if (curl) p.addScaledVector(tu, Math.cos(ph + s * turns * TAU) * curl * Math.min(1, s * 4)).addScaledVector(out, Math.sin(ph + s * turns * TAU) * curl * .6 * Math.min(1, s * 4));
      const a = Math.atan2(p.x, p.z), aside = front ? 0 : .98 * smooth(.2, .02, p.y);
      if (Math.abs(a) < aside) { const r = Math.hypot(p.x, p.z), na = (Math.sign(a) || 1) * aside; p.x = r * Math.sin(na); p.z = r * Math.cos(na); }
      const reach = Math.hypot(p.x, p.z), need = lerp(.36, .3, smooth(-.5, -.8, p.y)) + .03 * smooth(.1, -.05, p.y) * smooth(1.6, .9, Math.abs(a)); if (reach < need) { const push = need / Math.max(.05, reach); p.x *= push; p.z *= push; }
      return p;
    };
    const path = front ? offEyes(raw) : raw;
    lock(path, (o.tendrilWidth ?? .03) * (gatheredWaves ? .32 : front ? .32 : .5) * (.7 + c.rand() * .6), outward, { rows: Math.max(9, Math.round(len * (curl ? 40 : 20))), taper: .7, skin: hang, belly: .4, round: .2 });
    if (o.beads && k === 0) band(path(.8), .02, o.beads, .012, PI / 2);
  }
  if (o.band) band(V(0, o.band.y ?? .33, o.band.z ?? -.05), o.band.r ?? .3, o.band.color ?? 'gold', o.band.thick ?? .012, o.band.tilt ?? PI / 2);

  // ---- facial hair: locks rooted on the face surface ----
  const faceAt = (x, y) => {
    let lo = 0, hi = PI * .62, pt = null; const dy = clamp(y * 2, -.999, .999), rr = Math.sqrt(1 - dy * dy);
    for (let k = 0; k < 16; k++) { const t = (lo + hi) / 2; pt = sculpt(V(Math.sign(x || 1) * Math.sin(t) * rr, dy, Math.cos(t) * rr), P); if (Math.abs(pt.x) < Math.abs(x)) lo = t; else hi = t; }
    return pt;
  };
  const faceNormal = (x, y) => { const p = faceAt(x, y), a = faceAt(x + .012, y).sub(p), b = faceAt(x, y + .012).sub(p); const n = a.cross(b).normalize(); if (n.z < 0 && Math.abs(x) < .2) n.negate(); if (n.dot(p) < 0) n.negate(); return n; };
  const B = o.beard ? { style: 'full', length: .1, color: o.color, moustache: .07, grey: o.streak ? o.grey : 0, ...o.beard } : null;
  if (B) {
    c.bag.part = 'beard';
    const bc = c.pal(B.color), bo = B.streak ? c.pal(B.streak) : other, shadeB = () => (c.rand() < (B.streak ? B.grey ?? .4 : B.grey) ? bo : bc).clone().multiplyScalar(.75 + c.rand() * .45);
    const whisker = (x, y, len, dir, w = .028, rows = 4, opts = {}) => {
      const root = faceAt(x, y), n = faceNormal(x, y);
      if (Math.abs(root.x) < Math.abs(x) - .012) return;   // past the edge of the jaw: there is no face there to grow from
      const bend = opts.bend ?? V(0, -.5, 0), goal = opts.goal ?? null;
      lock((s) => { const p = root.clone().addScaledVector(n, .006 + (opts.puff ?? .012) * Math.sin(PI * Math.min(1, s * 1.5))).addScaledVector(dir, len * s).addScaledVector(bend, len * s * s); return goal ? p.lerp(V(goal.x + (root.x) * .25, p.y, Math.max(p.z, goal.z)), smooth(.2, 1, s) * .8) : p; },
        Math.min(w, len * .42) * (.36 + c.rand() * .24), () => n, { rows, taper: opts.taper ?? .6, shade: shadeB(), tip: 1.12, root: .85, skin: opts.skin ?? HEAD, round: opts.round ?? 0 });
    };
    const cheekLine = (ax) => (B.cheek ?? -.27) + .3 * (ax / .3) ** 2.2;
    const inRegion = (x, y) => {
      const ax = Math.abs(x);
      if (B.style === 'goatee' || B.style === 'chin') return ax < (B.width ?? .09) && y < (B.style === 'chin' ? -.39 : -.345) && !(ax < .06 && y > -.335);
      if (ax < .085 && y > -.34 && y < -.262) return false;                    // the mouth
      if (ax < .05 && y > -.385 && y < -.34 && !B.soul) return y < -.365;      // under the lip
      return y < cheekLine(ax) && ax < .31;
    };
    const full = B.style === 'full' || B.style === 'long', count = N(B.count ?? (full ? 420 : 90));
    // The upper edge of the beard as a smooth curve: under the lower lip, round the mouth corners, up the cheek to
    // the sideburn. Coat and whiskers follow it, so the edge is a soft line and not the steps of a grid.
    const X = full ? .31 : (B.width ?? .09), chinTop = B.style === 'chin' ? -.39 : -.345;
    const topOf = (x) => {
      const ax = Math.abs(x);
      if (!full) return chinTop - .035 * smooth(.55, 1, ax / X) ** 2;
      const lip = B.soul ? -.345 : lerp(-.366, -.345, smooth(.03, .06, ax));
      return Math.min(full ? -.1 : chinTop, lerp(lip, cheekLine(ax), smooth(.078, .118, ax)));
    };
    // The mass of the beard: a coat lying on the face, so the whiskers over it read as texture and not as flakes.
    // It thins into the skin towards its edges (colour and height), so there is no cut line.
    if (B.coat !== false) {
      const under = bc.clone().multiplyScalar(pale || (bc.r + bc.g + bc.b) / 3 > .3 ? .7 : .5);
      const first = c.bag.count, thin = [];
      c.bag.grid(22 * q, 15 * q, (u, v) => {
        const x = lerp(-X, X, u) || .001, top = topOf(x), y = lerp(-.515, top, v), p = faceAt(x, y);
        const fade = smooth(1, .7, v) * smooth(1, .78, Math.abs(x) / X); thin.push(1 - fade);
        const th = .002 + (.005 + .012 * Math.min(1, B.length * 6) * smooth(-.2, -.4, y)) * (.25 + .75 * fade);
        return { p: place(p.addScaledVector(faceNormal(x, y), th)), skin: HEAD, c: skinTone.clone().lerp(under, .35 + .65 * fade).multiplyScalar(.8 + .4 * c.rand()) };
      }, { color: under, mat: MAT.hair, inside: C });
      thinOut(c.bag, first, thin);
    }
    for (let i = 0; i < count; i++) {
      const x = rnd(X), y = lerp(-.5, full ? -.08 : -.34, c.rand() ** 1.25);
      if (!inRegion(x, y)) continue;
      // fewer, shorter whiskers near the edge break it up instead of ending in a wall
      const edge = clamp((topOf(x) - y) / .05, 0, 1) * clamp((X - Math.abs(x)) / .03, 0, 1);
      if (y > topOf(x) || c.rand() > .25 + .9 * edge) continue;
      const chin = Math.exp(-((x / .1) ** 2)) * smooth(-.36, -.47, y), len = (B.length * (.55 + .45 * c.rand()) * (full ? .45 + .55 * smooth(-.15, -.45, y) : 1) + (B.point ?? 0) * chin) * (.45 + .55 * edge);
      const dir = V(x * (B.style === 'long' ? .3 : 1.1), -1, .28 - Math.abs(x) * .6).normalize();
      whisker(x, y, len, dir, (B.style === 'long' ? .03 : .02) * (.7 + .3 * edge), len > .3 ? 9 : 3, { bend: V(-x * (B.point ? 1.5 : .4), -.35, -.12), puff: full ? .016 : .01, taper: len > .3 ? .45 : .6, skin: len > .5 ? hang : HEAD, round: .3 });
    }
    if (B.style === 'long') for (let i = 0, n = N(52); i < n; i++) {   // the long fall from the chin, gathered to a point
      const x = rnd(.1), y = lerp(-.4, -.5, c.rand()), len = (B.point ?? 1) * (.6 + .4 * c.rand() * (1 - Math.abs(x) / .12)), root = faceAt(x, y), nn = faceNormal(x, y), wob = rnd(.03), ph = c.rand() * 6;
      lock((s) => V(root.x * (1 - s * .75) + wob * Math.sin(s * 7 + ph) * s, root.y - len * s, root.z + .03 * Math.sin(PI * Math.min(1, s * 2)) + (B.forward ?? .05) * s + Math.abs(root.x) * .2 * s), .032 * (1 - .35 * c.rand()), () => V(nn.x, .1, 1).normalize(), { rows: 12, taper: .4, shade: shadeB(), tip: 1.15, root: .8, skin: HEAD, belly: .2, round: .25 });
    }
    if (B.moustache) for (const side of [-1, 1]) for (let i = 0, n = N(B.style === 'long' ? 14 : 10); i < n; i++) {
      const f = (i + .5) / n, x = side * lerp(.008, .085, f), y = -.243 - .012 * f + rnd(.004), droop = B.moustache > .2;
      whisker(x, y, B.moustache * (droop ? .6 + .5 * f : .7 + .4 * c.rand()), V(side * (droop ? .35 : .75), droop ? -.9 : -.62, .12).normalize(), droop ? .025 : .022, droop ? 8 : 4, { bend: V(side * (droop ? -.08 : .1), droop ? -.5 : -.25, -.05), puff: .012, taper: .5, round: .3 });
    }
    if (B.soul) for (let i = 0; i < 5; i++) whisker(rnd(.022), -.352 - c.rand() * .02, .05, V(0, -1, .25).normalize(), .022, 3);
  }
}
