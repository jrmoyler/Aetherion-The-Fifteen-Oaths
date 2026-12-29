// Kind builders: blade, greatblade, daggers, spear, axe, hammer, bow, staff, catalyst, whip, shield.
// Each returns `{ mesh: WeaponMesh, nodes, fx }` in the contract's frame: metres, origin at the grip, the weapon
// along +Y, width on X, thickness on Z. `nodes` are the named points (grip.primary, grip.secondary, edge.base,
// edge.tip, vfx.muzzle); `fx` describes where the element's shell goes (forge/fx.js turns it into geometry).
import { crossguard, ricassoCollar, axeCheek, pommelFiligree, bowLimbs, shieldFace, reliquary, hammerHead, ferrule, lashLinks } from './relief.js';
import { Color } from 'three';
import { styleOf } from './elements.js';
import { fxPalette } from '../fx-palette.js';
import { WeaponMesh, seeded, xf, animCode, bladeGeometry, edgeGlow, cyl, lathe, plate, tube, shard, ball, ringOf, box, cone, rock, gear, wrappedGrip } from './geometry.js';

const PI = Math.PI;
function context(entry, lod) {
  const { kind, element } = entry.build, style = styleOf(element), pal = fxPalette(element);
  const surf = ([hex, metal, rough], glow = 0) => ({ color: new Color(hex), metal, rough, glow });
  const c = {
    kind, element, style, lod, fine: lod === 1, rnd: seeded(`${element}:${kind}`), mesh: new WeaponMesh(),
    /** Segment count for the level of detail. */
    seg: (n, min = 3) => Math.max(min, Math.round(n * (lod === 1 ? 1 : .45))),
    blade: surf(style.blade), trim: surf(style.trim), haft: surf(style.haft), wrap: surf(style.wrap),
    /** The element itself made solid: crystal, sap, plasma. Full glow mask. */
    core: { color: new Color(pal.mid).multiplyScalar(.55), metal: .1, rough: .12, glow: 1 },
    inlay: { color: new Color(style.trim[0]), metal: style.trim[1], rough: style.trim[2], glow: .8 },
    nodes: { 'grip.primary': [0, 0, 0] },
    fx: { paths: [], arcs: [], glyphs: null, motes: [], budget: style.fx },
    add(geometry, matrix, surface, anim) { this.mesh.add(geometry, matrix, surface, anim); return this; },
  };
  return c;
}

// ------------------------------------------------------------------------------------------------ fittings
function grip(c, y0, y1, r = .017) {
  const len = y1 - y0, mid = (y0 + y1) / 2;
  if (c.fine) { const g = wrappedGrip(len, r, Math.round(len / .028), 8); c.add(g.core, xf(0, mid, 0), c.wrap).add(g.wrap, xf(0, mid, 0), { ...c.wrap, rough: .9, color: c.wrap.color.clone().multiplyScalar(.7) }); }
  else c.add(cyl(r, r, len, 6), xf(0, mid, 0), c.wrap);
  c.add(cyl(r * 1.25, r * 1.25, .012, c.seg(10, 6)), xf(0, y1, 0), c.trim).add(cyl(r * 1.25, r * 1.25, .012, c.seg(10, 6)), xf(0, y0, 0), c.trim);
}
function pommel(c, y, r = .026) {
  const g = c.style.guard;
  if (g === 'shards' || g === 'rune' || g === 'block') c.add(shard(r), xf(0, y - r * .9, 0, 0, .6, 0, 1, 1.5, 1), g === 'block' ? c.haft : c.core);
  else if (g === 'gear') c.add(gear(r * 1.3, 8, .012), xf(0, y - r, 0), c.trim, [0, y - r, 0, animCode(3, -1.2)]);
  else if (g === 'orbit' || g === 'sun' || g === 'crescent') c.add(ball(r, c.seg(10, 6), c.seg(8, 4)), xf(0, y - r * .8, 0), g === 'sun' ? c.inlay : c.core);
  else if (g === 'fangs' || g === 'hooks' || g === 'drops') c.add(cone(r * .8, r * 2.6, c.seg(8, 5)), xf(0, y - r * 1.3, 0, PI, 0, 0), c.trim);
  else c.add(lathe([[0, -r * 1.7], [r * .7, -r * 1.5], [r, -r * .8], [r * .75, -r * .1], [r * .5, 0]], c.seg(12, 6)), xf(0, y, 0), c.trim);
  pommelFiligree(c, y, r);
}
const RADIAL_GUARDS = new Set(['sun', 'gear', 'orbit', 'shards']);
function guard(c, y, w, flat = .02) {
  const s = c.style.guard, t = c.trim, n = c.fine ? 1 : 0;
  const bar = (len = w, h = flat * .9, d = flat) => c.add(box(len, h, d), xf(0, y, 0), t);
  switch (s) {
    case 'horns': for (const k of [-1, 1]) c.add(tube([[0, y, 0], [k * w * .32, y - .004, 0], [k * w * .5, y + .03, 0], [k * w * .56, y + .085, 0]], flat * .5, c.seg(10, 4), 5), null, t); c.add(shard(flat * .8), xf(0, y, 0), c.core); break;
    case 'shards': for (let i = 0; i < (n ? 6 : 4); i++) { const a = i / (n ? 6 : 4) * PI * 2, long = i % 3 === 0 ? w * .46 : w * .28; c.add(shard(1), xf(Math.cos(a) * long * .55, y + Math.sin(a) * .008, Math.sin(a) * long * .2, 0, -a, PI / 2, long * .22, long * .62, long * .2), c.core); } break;
    case 'fork': bar(w * .8); for (const k of [-1, 1]) c.add(cone(flat * .55, .07, 5), xf(k * w * .4, y + .04, 0), t); break;
    case 'crescent': c.add(tube([[-w * .5, y + .05, 0], [-w * .32, y + .005, 0], [0, y - .012, 0], [w * .32, y + .005, 0], [w * .5, y + .05, 0]], flat * .55, c.seg(12, 5), 5), null, t); break;
    case 'block': bar(w * .7, flat * 1.8, flat * 1.9); for (const k of [-1, 1]) c.add(rock(flat * 1.2), xf(k * w * .36, y, 0, k, .4, 0), c.haft); break;
    case 'wings': for (const k of [-1, 1]) c.add(plate([[0, -.012], [k * w * .55, .03], [k * w * .5, .05], [k * w * .2, .02], [0, .014]], flat * .5, .002, 2), xf(0, y, 0), t); break;
    case 'thorns': c.add(tube([[-w * .42, y + .012, 0], [0, y - .006, 0], [w * .42, y + .012, 0]], flat * .55, c.seg(8, 3), 5), null, c.haft); for (const k of [-1, 1]) c.add(cone(flat * .35, .04, 4), xf(k * w * .3, y + .028, 0, 0, 0, -k * .5), c.haft); break;
    case 'hooks': for (const k of [-1, 1]) c.add(tube([[0, y, 0], [k * w * .34, y + .008, 0], [k * w * .48, y - .03, 0], [k * w * .36, y - .06, 0]], flat * .45, c.seg(10, 4), 5), null, t); break;
    case 'sun': c.add(cyl(w * .2, w * .2, flat, c.seg(14, 8)), xf(0, y, 0, PI / 2), t); for (let i = 0; i < (n ? 8 : 6); i++) { const a = i / (n ? 8 : 6) * PI * 2; c.add(cone(flat * .5, w * .22, 4), xf(Math.cos(a) * w * .3, y + Math.sin(a) * w * .3, 0, 0, 0, a - PI / 2), c.inlay); } break;
    case 'orbit': bar(w * .5); c.add(ringOf(w * .34, flat * .22, 5, c.seg(20, 10)), xf(0, y, 0, PI / 2.6, 0, .3), t); c.add(ball(flat * .7, 6, 5), xf(w * .34, y, 0), c.core, [0, y, 0, animCode(1, 1.4)]); break;
    case 'fangs': bar(w * .55); for (const k of [-1, 1]) c.add(cone(flat * .6, .085, 4), xf(k * w * .36, y - .028, 0, 0, 0, PI - k * .5), t); break;
    case 'drops': bar(w * .6); for (const k of [-1, 1]) c.add(ball(flat * .7, 6, 5), xf(k * w * .3, y - .02, 0, 0, 0, 0, 1, 1.5, 1), c.core); break;
    case 'rune': c.add(plate([[0, -.03], [w * .42, 0], [0, .03], [-w * .42, 0]], flat, .003, 2), xf(0, y, 0), t); c.add(ringOf(flat * 1.3, flat * .2, 4, c.seg(12, 8)), xf(0, y, flat * .5), c.inlay); break;
    case 'gear': c.add(gear(w * .3, 10, flat * .8), xf(0, y, 0), t, [0, y, 0, animCode(3, .9)]); if (n) c.add(gear(w * .14, 8, flat * 1.2), xf(w * .34, y, 0), c.inlay, [w * .34, y, 0, animCode(3, -1.9)]); break;
    case 'fins': bar(w * .5, flat * 1.3, flat * 1.3); for (const k of [-1, 1]) c.add(box(.01, .06, flat * 1.6), xf(k * w * .3, y + .012, 0, 0, 0, -k * .35), t); c.add(box(w * .3, .006, flat * 1.4), xf(0, y, 0), c.inlay); break;
    default: bar();
  }
  if (!RADIAL_GUARDS.has(s)) crossguard(c, y, w, flat);
}
/** A blade standing at `y`, cut the way the element cuts it. Registers its glow, its shell path and the edge nodes. */
function blade(c, { y, length, width, thick = .012, segments = 30, nodes = true, mirror = false }) {
  const s = c.style, w = width, th = thick * (s.thick ?? 1);
  const bend = (t) => s.bend(t) * w * (mirror ? -1 : 1);
  const cx = (yy) => bend(Math.max(0, Math.min(1, (yy - y) / length)));
  const glow = s.glow === 'all' ? .85 : s.glow === 'core' ? (x, yy, z) => Math.max(.1, 1 - Math.min(1, Math.abs(x - cx(yy)) / (w * .5)) * 1.25) : edgeGlow(w, .1, cx);
  const made = (len, wid, at, lean = 0, seg = segments, dy = 0) => {
    const b = bladeGeometry({ length: len, width: wid, thick: th, segments: c.seg(seg, 6), edge: mirror ? (t, side) => s.edge(t, -side) : s.edge, bend: (t) => bend(t) * (wid / w), taper: s.taper, fuller: s.section === 'fuller', single: s.section === 'single' });
    c.add(b.geometry, xf(at, y + dy, 0, 0, 0, lean), { ...c.blade, glow });
    return b.tip;
  };
  let tip;
  if (s.tip === 'fork') { // two prongs with a gap: the arcs run between them
    made(length * .62, w, 0);
    const up = length * .55, top = y + up + length * .46;
    made(length * .46, w * .42, -w * .3, .1, segments * .5, up); made(length * .46, w * .42, w * .3, -.1, segments * .5, up);
    c.fx.arcs.push([[-w * .36, top - .02, 0], [w * .36, top - .02, 0]], [[-w * .26, y + length * .72, 0], [w * .26, y + length * .78, 0]], [[-w * .22, y + length * .62, 0], [w * .3, y + length * .92, 0]]);
    tip = [0, up + length * .46];
  } else if (s.tip === 'split') { // a blade parted down the middle
    const a = made(length, w * .46, -w * .3), b = made(length * .86, w * .46, w * .3);
    tip = [a[0] - w * .3, length]; void b;
  } else tip = made(length, w, 0);
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([bend(t) * (s.tip === 'fork' ? .4 : 1), y + (tip[1]) * t, 0]); }
  c.fx.paths.push({ points: pts, half: w * .5 * (s.section === 'single' ? .7 : 1) });
  if (nodes) { c.nodes['edge.base'] = [0, y + .015, 0]; c.nodes['edge.tip'] = [tip[0], y + tip[1], 0]; c.nodes['vfx.muzzle'] = [tip[0], y + tip[1], 0]; }
  return { tip: [tip[0], y + tip[1]], width: w };
}
function haft(c, y0, y1, r = .016, bands = 3) {
  const len = y1 - y0;
  c.add(cyl(r, r * .92, len, c.seg(10, 6)), xf(0, (y0 + y1) / 2, 0), c.haft);
  ferrule(c, c.kind === 'hammer' ? .758 : c.kind === 'axe' ? .56 : y1, r);
  for (let i = 0; i < (c.fine ? bands : 1); i++) { const y = y0 + len * (i + 1) / (bands + 1) + (i === bands - 1 ? len * .12 : 0); c.add(cyl(r * 1.22, r * 1.22, .014, c.seg(10, 6)), xf(0, y, 0), i % 2 ? c.inlay : c.trim); }
  c.add(cone(r * 1.15, .05, c.seg(8, 5)), xf(0, y0 - .025, 0, PI), c.trim);
}

// ------------------------------------------------------------------------------------------------ ornaments
/** Element ornaments around a point: `r` is the reach of the cluster, `up` the height it may use. */
function ornament(c, name, { x = 0, y, z = 0, r = .06, up = .2 }) {
  const rnd = c.rnd, many = (n) => (c.fine ? n : Math.max(1, Math.ceil(n / 2)));
  switch (name) {
    case 'embers': for (let i = 0; i < many(5); i++) { const a = rnd() * PI * 2, h = rnd() * up; c.add(shard(.007 + rnd() * .006), xf(x + Math.cos(a) * r * .6, y + h, z + Math.sin(a) * r * .25, rnd() * 3, rnd() * 3, 0, 1, 1.8, 1), c.core, [x, y + h, z, animCode(2, 2 + rnd() * 2)]); } break;
    case 'crystals': for (let i = 0; i < many(6); i++) { const a = rnd() * PI * 2, len = r * (.5 + rnd() * .9), tilt = .35 + rnd() * .7; c.add(shard(1), xf(x + Math.cos(a) * r * .28, y + len * .3, z + Math.sin(a) * r * .2, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt, len * .2, len * .62, len * .2), c.core); } break;
    case 'prongs': for (const k of [-1, 1]) c.add(tube([[x + k * r * .2, y, z], [x + k * r * .9, y + up * .3, z], [x + k * r * .8, y + up * .75, z], [x + k * r * .35, y + up, z]], .006, c.seg(10, 4), 4), null, c.trim); c.fx.arcs.push([[x - r * .35, y + up, z], [x + r * .35, y + up, z]]); break;
    case 'drops': for (let i = 0; i < many(4); i++) { const k = i - 1.5, px = x + k * r * .45, py = y - .012 - rnd() * .02; c.add(ball(.008 + rnd() * .004, 6, 5), xf(px, py, z, 0, 0, 0, 1, 1.7, 1), c.core, [px, py, z, animCode(2, 1.5 + rnd())]); } break;
    case 'rocks': for (let i = 0; i < many(4); i++) { const a = rnd() * PI * 2; c.add(rock(r * (.22 + rnd() * .2)), xf(x + Math.cos(a) * r * .5, y + rnd() * up * .5, z + Math.sin(a) * r * .3, rnd() * 3, rnd() * 3, rnd() * 3), c.haft); } break;
    case 'feathers': for (let i = 0; i < many(3); i++) for (const k of [-1, 1]) c.add(plate([[0, 0], [k * r * 1.5, .01 + i * .012], [k * r * 1.7, -.012 + i * .012], [k * r * .5, -.02]], .003, .001, 1), xf(x, y - i * .03, z, 0, 0, -k * i * .18), { ...c.trim, glow: .5 }, [x, y, z, animCode(4, 3)]); break;
    case 'vine': { const pts = [], turns = 3, n = 20; for (let i = 0; i <= n; i++) { const a = i / n * turns * PI * 2; pts.push([x + Math.cos(a) * r * .35, y - up * .9 + up * 1.4 * i / n, z + Math.sin(a) * r * .35]); } c.add(tube(pts, .0045, c.seg(40, 12), 4), null, { ...c.wrap, glow: .6 }); break; }
    case 'leaves': for (let i = 0; i < many(7); i++) { const a = rnd() * PI * 2, h = -up * .7 + rnd() * up * 1.2, s = .028 + rnd() * .02; c.add(shard(1), xf(x + Math.cos(a) * r * .55, y + h, z + Math.sin(a) * r * .5, rnd(), -a, .9, s * .45, s, .0035), { color: new Color('#5c8f2c'), metal: 0, rough: .6, glow: .35 }, [x, y + h, z, animCode(4, 2 + rnd() * 2)]); } break;
    case 'vial': c.add(ball(r * .42, c.seg(12, 7), c.seg(10, 5)), xf(x, y, z), { ...c.core, rough: .04 }); c.add(cyl(r * .16, r * .12, r * .3, 6), xf(x, y + r * .5, z), c.trim); break;
    case 'halo': c.add(ringOf(r * 1.1, .005, 5, c.seg(28, 12)), xf(x, y + up * .5, z, PI / 2), { ...c.inlay, glow: 1 }, [x, y, z, animCode(2, 1.2)]); break;
    case 'rays': for (let i = 0; i < many(8); i++) { const a = i / many(8) * PI * 2; c.add(cone(.006, r * .7, 4), xf(x + Math.cos(a) * r * 1.2, y + up * .5, z + Math.sin(a) * r * 1.2, 0, -a, -PI / 2), c.inlay); } break;
    case 'orbs': for (let i = 0; i < many(3); i++) { const a = i / 3 * PI * 2, rr = r * (1 + i * .25), h = up * (.2 + i * .25); c.add(ball(.011 - i * .002, 6, 5), xf(x + Math.cos(a) * rr, y + h, z + Math.sin(a) * rr), c.core, [x, y + h, z, animCode(1, 1.6 - i * .5)]); } break;
    case 'ring': c.add(ringOf(r * 1.25, .0035, 4, c.seg(28, 12)), xf(x, y + up * .35, z, PI / 2.3, .2, 0), c.trim, [x, y, z, animCode(1, .5)]); break;
    case 'spikes': for (let i = 0; i < many(5); i++) { const a = rnd() * PI * 2, len = r * (.6 + rnd()); c.add(cone(.008, len, 4), xf(x + Math.cos(a) * r * .5, y + rnd() * up * .4, z + Math.sin(a) * r * .25, Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1), c.blade); } break;
    case 'rings': for (let i = 0; i < many(3); i++) { const h = up * (.2 + i * .3); c.add(ringOf(r * (1 - i * .18), .0035, 4, c.seg(22, 10)), xf(x, y + h, z, PI / 2 + .25 - i * .2, 0, i), { ...c.inlay, glow: 1 }, [x, y + h, z, animCode(1, 1.1 - i * .8)]); } break;
    case 'prism': c.add(shard(r * .34), xf(x, y + up + r * .5, z, 0, .5, 0, 1, 1.7, 1), c.core, [x, y + up, z, animCode(2, 1.4)]); break;
    case 'gears': for (let i = 0; i < many(3); i++) { const gx = x + (i - 1) * r * .9, gy = y + up * (.15 + (i % 2) * .22), gr = r * (.5 - i * .08); c.add(gear(gr, 8 + i * 2, .008), xf(gx, gy, z + .012 * (i % 2 ? 1 : -1)), i % 2 ? c.inlay : c.trim, [gx, gy, z, animCode(3, (i % 2 ? -1 : 1) * (1.2 + i * .5))]); } break;
    case 'cells': for (const k of [-1, 1]) { c.add(box(r * .3, up * .5, r * .3), xf(x + k * r * .5, y + up * .3, z), c.trim); c.add(box(r * .32, up * .08, r * .32), xf(x + k * r * .5, y + up * .3, z), { ...c.inlay, glow: 1 }); } break;
    default: break;
  }
}
function ornaments(c, anchor) { for (const name of c.style.ornaments) ornament(c, name, anchor); }
function motesAround(c, from, to, r) { c.fx.motes.push({ from, to, r }); }
function glyphsAt(c, centre, normal, radius) { c.fx.glyphs = { centre, normal, radius }; }

// ------------------------------------------------------------------------------------------------ kinds
const KIND = {
  blade(c) {
    grip(c, -.085, .085); pommel(c, -.085); guard(c, .1, .2);
    ricassoCollar(c, .1, .06, .012);
    const b = blade(c, { y: .1, length: .92, width: .06, thick: .012 });
    c.nodes['grip.secondary'] = [0, -.06, 0];
    ornaments(c, { y: .12, r: .05, up: .16 });
    motesAround(c, [0, .2, 0], [b.tip[0], b.tip[1], 0], .05); glyphsAt(c, [0, .22, 0], [0, 1, 0], .08);
  },
  greatblade(c) {
    grip(c, -.12, .2, .019); pommel(c, -.12, .032); guard(c, .22, .3, .026);
    c.add(box(.05, .09, .016), xf(0, .27, 0), c.trim); // ricasso
    ricassoCollar(c, .23, .092, .016);
    const b = blade(c, { y: .26, length: 1.3, width: .1, thick: .016, segments: c.fine ? 36 : 30 });
    c.nodes['grip.secondary'] = [0, .15, 0];
    ornaments(c, { y: .25, r: .07, up: .22 });
    motesAround(c, [0, .35, 0], [b.tip[0], b.tip[1], 0], .07); glyphsAt(c, [0, .4, 0], [0, 1, 0], .11);
  },
  daggers(c) { // one dagger; index.js stands a mirrored twin beside it as blade.right / blade.left
    grip(c, -.055, .05, .015); pommel(c, -.055, .02); guard(c, .06, .1, .016);
    ricassoCollar(c, .06, .042, .009);
    const b = blade(c, { y: .06, length: .34, width: .042, thick: .009, segments: c.fine ? 16 : 10 });
    c.nodes['grip.secondary'] = [0, 0, 0];
    if (c.fine) ornament(c, c.style.ornaments[0], { y: .07, r: .028, up: .08 });
    motesAround(c, [0, .1, 0], [b.tip[0], b.tip[1], 0], .03);
  },
  spear(c) {
    haft(c, -.95, .96, .015, 4); c.add(cyl(.024, .017, .07, c.seg(10, 6)), xf(0, .98, 0), c.trim);
    guard(c, 1.0, .12, .014);
    ricassoCollar(c, 1.0, .064, .014);
    const b = blade(c, { y: 1.0, length: .38, width: .07, thick: .014, segments: 16 });
    c.nodes['grip.secondary'] = [0, -.45, 0];
    ornaments(c, { y: .93, r: .045, up: .14 });
    motesAround(c, [0, .95, 0], [b.tip[0], b.tip[1], 0], .05); glyphsAt(c, [0, 1.0, 0], [0, 1, 0], .07);
  },
  axe(c) {
    haft(c, -.14, .82, .017, 3);
    const s = c.style, n = c.seg(14, 6), edge = [];
    // a bearded crescent on +X; the element cuts its edge
    for (let i = 0; i <= n; i++) { const t = i / n, a = -1.15 + t * 2.3, r = .19 * s.edge(t, 1) * (1 + .12 * Math.sin(t * PI)); edge.push([.05 + Math.cos(a) * r, .64 + Math.sin(a) * .2 * (1 + .25 * (1 - t))]); }
    const outline = [[.012, .56], ...edge, [.012, .72]];
    const cut = (x) => Math.max(.08, Math.min(1, (x - .04) / .17));
    c.add(plate(outline, .022, .009, 2), null, { ...c.blade, glow: s.glow === 'edge' ? (x) => cut(x) ** 2 : s.glow === 'all' ? .8 : (x) => .25 + .6 * (1 - cut(x)) });
    c.add(plate([[-.012, .6], [-.1, .64], [-.012, .69]], .018, .006, 1), null, c.blade); // back spike
    c.add(cyl(.026, .026, .17, c.seg(10, 6)), xf(0, .64, 0), c.trim);
    axeCheek(c);
    c.nodes['grip.secondary'] = [0, .34, 0]; c.nodes['edge.base'] = [.2, .47, 0]; c.nodes['edge.tip'] = [.2, .82, 0]; c.nodes['vfx.muzzle'] = [.24, .64, 0];
    c.fx.paths.push({ points: edge.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, 0]), half: .035 });
    ornaments(c, { y: .74, r: .05, up: .12 });
    motesAround(c, [.2, .47, 0], [.2, .82, 0], .05); glyphsAt(c, [0, .64, 0], [0, 1, 0], .09);
  },
  hammer(c) {
    haft(c, -.14, .84, .018, 3);
    hammerHead(c);
    const head = c.style.guard === 'block' || c.element === 'earth' ? rock(.085) : box(.2, .11, .11);
    c.add(head, xf(0, .82, 0, 0, 0, 0, c.element === 'earth' ? 1.5 : 1, 1, 1), { ...c.blade, glow: (x) => Math.min(1, Math.abs(x) / .1) ** 3 * .9 });
    for (const k of [-1, 1]) { c.add(cyl(.06, .052, .03, c.seg(8, 6)), xf(k * .112, .82, 0, 0, 0, PI / 2), { ...c.trim, glow: .2 }); c.add(cyl(.045, .045, .008, c.seg(8, 6)), xf(k * .13, .82, 0, 0, 0, PI / 2), c.inlay); }
    c.add(cyl(.028, .028, .15, c.seg(10, 6)), xf(0, .82, 0), c.trim);
    c.nodes['grip.secondary'] = [0, .34, 0]; c.nodes['edge.base'] = [.13, .77, 0]; c.nodes['edge.tip'] = [.13, .87, 0]; c.nodes['vfx.muzzle'] = [.14, .82, 0];
    c.fx.paths.push({ points: [[-.13, .82, 0], [0, .9, 0], [.13, .82, 0]], half: .06 });
    ornaments(c, { y: .89, r: .06, up: .12 });
    motesAround(c, [-.12, .8, 0], [.12, .9, 0], .06); glyphsAt(c, [0, .82, 0], [0, 1, 0], .13);
  },
  bow(c) { // modelled around its grip; the arrow leaves along +X and the string is on -X
    const limb = (k) => [[0, k * .07, 0], [.03, k * .28, 0], [.0, k * .52, 0], [-.1, k * .7, 0], [-.07, k * .76, 0]];
    for (const k of [-1, 1]) {
      bowLimbs(c, k);
      c.add(tube(limb(k), .012, c.seg(22, 8), c.fine ? 6 : 4), null, { ...c.haft, glow: (x, y) => Math.max(0, Math.abs(y) - .3) * 1.4 });
      c.add(shard(.02), xf(-.07, k * .78, 0, 0, 0, k * .4, 1, 1.8, 1), c.core);
      ornament(c, c.style.ornaments[0], { x: .0, y: k * .5 - (k > 0 ? 0 : .04), r: .03, up: .08 });
    }
    grip(c, -.07, .07, .016);
    c.add(cyl(.0016, .0016, 1.5, 4), xf(-.075, 0, 0), { ...c.core, glow: .9 }); // string
    c.add(box(.05, .012, .012), xf(.03, .075, 0), c.trim); // arrow rest
    Object.assign(c.nodes, { 'grip.secondary': [-.075, 0, 0], 'edge.base': [-.07, -.76, 0], 'edge.tip': [-.07, .76, 0], 'vfx.muzzle': [.05, .08, 0] });
    c.fx.paths.push({ points: limb(1).reverse().concat(limb(-1)).filter((_, i) => i !== 4), half: .03 });
    motesAround(c, [-.05, -.7, 0], [-.05, .7, 0], .04); glyphsAt(c, [.02, 0, 0], [1, 0, 0], .09);
  },
  staff(c) {
    haft(c, -.86, .74, .016, 4);
    const y = .78, s = c.style;
    // the head: a cage of prongs around the element's heart
    for (let i = 0; i < (c.fine ? 4 : 3); i++) { const a = i / (c.fine ? 4 : 3) * PI * 2, cx = Math.cos(a), cz = Math.sin(a); c.add(tube([[cx * .012, y - .05, cz * .012], [cx * .06, y + .02, cz * .06], [cx * .065, y + .1, cz * .065], [cx * .03, y + .17, cz * .03]], .0065, c.seg(10, 4), 4), null, c.trim); }
    reliquary(c, y + .075, .102);
    const heart = s.guard === 'shards' || s.guard === 'rune' || s.guard === 'block' ? shard(.04) : ball(.036, c.seg(12, 7), c.seg(10, 5));
    c.add(heart, xf(0, y + .075, 0, 0, .4, 0, 1, heart.type === 'OctahedronGeometry' ? 1.6 : 1, 1), c.core, [0, y + .075, 0, animCode(2, 1.3)]);
    c.add(lathe([[.017, -.06], [.03, -.045], [.022, -.02], [.03, 0]], c.seg(12, 6)), xf(0, y - .02, 0), c.trim);
    Object.assign(c.nodes, { 'grip.secondary': [0, -.38, 0], 'edge.base': [0, y - .08, 0], 'edge.tip': [0, y + .18, 0], 'vfx.muzzle': [0, y + .075, 0] });
    c.fx.paths.push({ points: [[0, y - .06, 0], [0, y + .06, 0], [0, y + .2, 0]], half: .07 });
    ornaments(c, { y: y - .04, r: .06, up: .18 });
    motesAround(c, [0, y - .05, 0], [0, y + .2, 0], .07); glyphsAt(c, [0, y + .075, 0], [0, 1, 0], .1);
  },
  catalyst(c) { // a focus carried in the hand: a short handle under a floating heart
    grip(c, -.06, .05, .016); pommel(c, -.06, .02);
    c.add(lathe([[.016, .05], [.05, .07], [.058, .085], [.03, .1]], c.seg(14, 6)), null, c.trim);
    const s = c.style, crystal = s.guard === 'shards' || s.guard === 'rune' || s.guard === 'block' || s.guard === 'gear';
    reliquary(c, .2, .106);
    c.add(crystal ? shard(.05) : ball(.05, c.seg(14, 8), c.seg(10, 6)), xf(0, .2, 0, 0, .5, 0, 1, crystal ? 1.5 : 1, 1), c.core, [0, .2, 0, animCode(2, 1.1)]);
    for (let i = 0; i < (c.fine ? 3 : 2); i++) { const a = i / 3 * PI * 2; c.add(tube([[Math.cos(a) * .04, .09, Math.sin(a) * .04], [Math.cos(a) * .085, .15, Math.sin(a) * .085], [Math.cos(a) * .07, .26, Math.sin(a) * .07]], .005, c.seg(8, 4), 4), null, c.trim); }
    Object.assign(c.nodes, { 'grip.secondary': [0, .2, 0], 'edge.base': [0, .1, 0], 'edge.tip': [0, .3, 0], 'vfx.muzzle': [0, .2, 0] });
    c.fx.paths.push({ points: [[0, .1, 0], [0, .2, 0], [0, .32, 0]], half: .08 });
    ornaments(c, { y: .12, r: .07, up: .16 });
    motesAround(c, [0, .1, 0], [0, .32, 0], .09); glyphsAt(c, [0, .2, 0], [0, 1, 0], .11);
  },
  whip(c) {
    grip(c, -.08, .1, .017); pommel(c, -.08, .022);
    const lash = [[0, .1, 0], [.03, .3, 0], [.16, .52, 0], [.38, .62, 0], [.6, .5, 0], [.72, .3, 0], [.86, .28, 0]];
    lashLinks(c, lash);
    c.add(tube(lash, .0085, c.seg(44, 14), c.fine ? 6 : 4), null, { ...c.haft, glow: (x) => Math.min(1, .25 + x) });
    for (let i = 1; i < lash.length - 1; i++) if (c.fine || i % 2) c.add(shard(.014), xf(lash[i][0], lash[i][1], 0, 0, 0, i, 1, 1.6, 1), c.core);
    c.add(cone(.014, .07, c.seg(6, 4)), xf(.9, .275, 0, 0, 0, -PI / 2 - .1), { ...c.blade, glow: 1 });
    Object.assign(c.nodes, { 'grip.secondary': [0, -.05, 0], 'edge.base': [0, .12, 0], 'edge.tip': [.93, .27, 0], 'vfx.muzzle': [.93, .27, 0] });
    c.fx.paths.push({ points: lash, half: .03 });
    ornament(c, c.style.ornaments[0], { y: .11, r: .03, up: .06 });
    motesAround(c, [.1, .3, 0], [.9, .5, 0], .05);
  },
  shield(c) { // the grip is behind the plate: the plate stands at z = +0.06, facing +Z
    const s = c.style, z = .06, n = c.seg(24, 10), pts = [];
    // outline: a kite whose rim the element cuts
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, k = 1 + .09 * (s.edge(i / n, 1) - 1) * 2.2, down = Math.sin(a) < 0 ? 1 + .45 * Math.abs(Math.sin(a)) ** 1.5 : 1; pts.push([Math.cos(a) * .27 * k, Math.sin(a) * .3 * k * down]); }
    shieldFace(c, pts, z);
    c.add(plate(pts, .028, .009, 2), xf(0, 0, z), { ...c.blade, glow: (x, y) => Math.min(1, (Math.hypot(x, y) / .3) ** 4) });
    c.add(lathe([[0, .05], [.045, .04], [.075, .012], [.09, 0]], c.seg(16, 8)), xf(0, 0, z + .012, PI / 2), c.trim); // boss
    c.add(ball(.03, c.seg(10, 6), c.seg(8, 5)), xf(0, 0, z + .05), c.core);
    c.add(ringOf(.17, .008, 5, c.seg(28, 12)), xf(0, -.02, z + .016), c.inlay);
    c.add(box(.03, .16, .02), xf(0, 0, .0), c.wrap); for (const k of [-1, 1]) c.add(box(.03, .02, .06), xf(0, k * .08, .03), c.trim); // handle and its posts
    Object.assign(c.nodes, { 'grip.secondary': [0, -.1, .03], 'edge.base': [0, -.42, z], 'edge.tip': [0, .3, z], 'vfx.muzzle': [0, 0, z + .09] });
    c.fx.paths.push({ points: pts.filter((_, i) => i % 2 === 0).concat([pts[0]]).map(([x, y]) => [x, y, z + .01]), half: .03 });
    for (const name of s.ornaments) ornament(c, name, { y: .22, z: z + .02, r: .06, up: .1 });
    motesAround(c, [-.2, -.3, z + .03], [.2, .3, z + .03], .1); glyphsAt(c, [0, 0, z + .05], [0, 0, 1], .2);
  },
};
/** Kinds this client can build, and which of them stands in for a kind it does not know. */
export const KINDS = Object.freeze(Object.keys(KIND));
const NEAREST = [[/great|claymore|zweih/, 'greatblade'], [/dagger|knife|fang|twin|pair|kunai/, 'daggers'], [/sword|blade|saber|katana|rapier|scimitar/, 'blade'], [/spear|lance|pike|glaive|halberd|trident|javelin|pole/, 'spear'],
  [/axe|scythe|sickle|pick/, 'axe'], [/hammer|maul|mace|club|flail/, 'hammer'], [/bow|arbalest/, 'bow'], [/staff|rod|stave/, 'staff'], [/wand|orb|tome|focus|catalyst|talisman|seal|relic|scepter|sceptre/, 'catalyst'],
  [/whip|lash|chain|rope/, 'whip'], [/shield|disc|aegis|buckler|ward/, 'shield']];
const BY_FAMILY = { swords: 'blade', short_blades: 'daggers', polearms: 'spear', heavy_impact: 'hammer', archery: 'bow', casting_implements: 'staff', ritual: 'catalyst', flexible: 'whip', shields: 'shield', thrown: 'daggers', manifested: 'blade', martial: 'daggers' };
export function resolveKind(kind, family) {
  if (KIND[kind]) return kind;
  const text = String(kind ?? '').toLowerCase();
  return NEAREST.find(([re]) => re.test(text))?.[1] ?? BY_FAMILY[family] ?? 'blade';
}

/** Build one weapon's parts. `entry.build.kind` may be any string; an unknown one takes its nearest relative. */
export function buildKind(entry, lod = 1) {
  const kind = resolveKind(entry.build?.kind, entry.family);
  const c = context({ ...entry, build: { ...entry.build, kind } }, lod);
  KIND[kind](c);
  return { kind, mesh: c.mesh, nodes: c.nodes, fx: c.fx, style: c.style };
}
