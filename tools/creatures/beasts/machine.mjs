// The plan of a made thing that carries a rider: a frame, legs of plate and rod or wheels, and a load of crisp parts.
import { FINISH as F, add, block, dice, leaf, mix, mul, skin, sub, tone, tube, turn, unit } from './forge.mjs';
import { moves } from './animal.mjs';

const TAU = Math.PI * 2;
export function machine(o) {
  const parts = [], legs = {}, order = [], bones = { root: [null, 0, 0, 0], hips: ['root', 0, o.H, -o.L * .3], spine1: ['hips', 0, o.H, 0], chest: ['spine1', 0, o.H, o.L * .3] };
  const part = (bone, c, fin, shape, more = {}) => parts.push({ bone, col: typeof c === 'string' ? tone(c) : c, fin, shape, ...more });
  const api = { part, parts, bones, legs, order, H: o.H, R: o.H, L: o.L, spin: [] };
  /** A leg: points from hip to foot [side, up, ahead], drawn by `draw(api, names, points, side)`. */
  api.leg = (rank, z, pts, draw, on = z > o.L * .15 ? 'chest' : z < -o.L * .15 ? 'hips' : 'spine1', sides = [[1, 'L'], [-1, 'R']]) => { for (const [s, side] of sides) { const id = `leg${rank}${side}`, J = pts.map(([x, y, q]) => [s * x, y, z + q]), names = ['a', 'b', 'c'].map((c) => id + c); bones[names[0]] = [on, ...J[0]]; bones[names[1]] = [names[0], ...J[1]]; bones[names[2]] = [names[1], ...J[2]]; legs[id] = { bones: names, foot: J[3], rank, side, tall: pts[0][1] }; order.push(id); draw(names, J, s); } };
  /** A wheel on its own bone, turned by how far the frame has gone. */
  api.wheel = (name, at, r, w, { spokes = 6, rim = '#4a4038', hub = '#b88a42', tyre = '#2a2624', rate = 1, on = 'root' } = {}) => {
    bones[name] = [on, ...at]; api.spin.push({ name, r, rate });
    part(name, tyre, F.stone, (d) => turn(add(at, [-w / 2, 0, 0]), [1, 0, 0], [[r * .88, 0], [r * .98, w * .08], [r, w * .5], [r * .98, w * .92], [r * .88, w], [r * .88, 0]], { seg: d > .6 ? 24 : 14 }));
    part(name, rim, F.metal, (d) => turn(add(at, [-w * .4, 0, 0]), [1, 0, 0], [[r * .78, 0], [r * .88, 0], [r * .88, w * .8], [r * .78, w * .8], [r * .78, 0]], { seg: d > .6 ? 20 : 12 }));
    part(name, hub, F.metal, (d) => turn(add(at, [-w * .7, 0, 0]), [1, 0, 0], [[0, 0], [r * .12, 0], [r * .2, w * .25], [r * .2, w * 1.15], [r * .12, w * 1.4], [0, w * 1.4]], { seg: d > .6 ? 12 : 7 }));
    for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU, d = [0, Math.cos(a), Math.sin(a)]; part(name, hub, F.metal, () => tube([add(at, mul(d, r * .16)), add(at, mul(d, r * .8))], [r * .05, r * .032], { seg: 4, flat: .7 })); }
  };
  o.build(api);
  const size = o.size ?? Math.max(o.H * 1.4, o.L), spec = { id: o.id, size, bones, flesh: [], parts, legs, moving: ['hips', 'root'], extras: { seat: o.seat, pose: o.pose ?? 'ride', machine: true } };
  const roll = (p, t, reach) => { for (const w of api.spin) p.rot(w.name, TAU * t * Math.max(1, Math.round(reach / (TAU * w.r) * w.rate)) * (w.rate < 0 ? -1 : 1)); };
  if (order.length) { const M = moves({ foot: { plan: 'x' }, feed: { chest: 0, neck: 0, neck2: 0, head: 0 }, tail: null, move: { run: 'trot4', ...o.move } }, { ...api, onHead: () => [0, 0, 0] }); spec.clips = { idle: M.idle, walk: M.walk, run: M.run, shelter: M.shelter }; if (api.spin.length) for (const k of ['walk', 'run']) { const was = spec.clips[k].pose; spec.clips[k].pose = (p, t) => { was(p, t); roll(p, t, .1); }; } }
  else { // on wheels, runners or air: the road comes up through the frame as a shiver
    const r = api.spin[0]?.r ?? .4, way = TAU * r, B = o.bob ?? .006, fast = o.run ?? 7, slow = o.walk ?? 2, E = o.ease ?? 1;
    const ride = (k) => (p, t) => { p.move('hips', 0, B * k * Math.sin(TAU * t * 2) + (o.hover ?? 0) * Math.sin(TAU * t) * .5); p.rot('hips', .008 * k * Math.sin(TAU * t) * E - (o.lean ?? 0) * (k - 1), 0, .01 * k * Math.sin(TAU * t + 1) * E); roll(p, t, way * 1.01); o.drive?.(p, t, k); };
    spec.clips = { idle: { seconds: 3.2, keys: 12, pose(p, t) { p.move('hips', 0, (o.hover ?? .003) * Math.sin(TAU * t)); p.rot('hips', 0, 0, .006 * E * Math.sin(TAU * t)); o.drive?.(p, t, 0); } }, walk: { seconds: way / slow, keys: 16, speed: slow, pose: ride(1) }, run: { seconds: way / fast, keys: 16, speed: fast, pose: ride(2) }, shelter: { seconds: 3, keys: 4, pose(p) { p.move('hips', 0, -(o.settle ?? 0)); } } };
  }
  return spec;
}
/** A cloth over a back: `at(x, z)` says where the back is. */
export const drape = (at, { x = .24, z0 = -.25, z1 = .2, rows = 7, cols = 7, lift = .014 } = {}) => () => skin(Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, k) => { const u = (k / (cols - 1) - .5) * 2, p = at(u * x, z1 + (z0 - z1) * i / (rows - 1)); return add(p, mul(unit([u * 1.3, 1, 0]), lift)); })), .006);
/** A saddle that follows a back, with a girth, a horn and stirrups. Returns the seat [height, along]. */
export function saddle(a, z, { cloth = '#7c3b2e', edge = '#d8a94e', leather = '#4a2d1d', x = .22, seat = .03, bone = 'spine1', wide = .1 } = {}) {
  const { part, flank } = a, c = flank(0, z), y = c[1];
  part('auto', cloth, F.cloth, drape(flank, { x, z0: z - .3, z1: z + .24, lift: .012 })); for (const q of [z - .3, z + .24]) part('auto', edge, F.cloth, () => tube(Array.from({ length: 7 }, (_, i) => add(flank((i / 6 - .5) * 2 * x, q), [(i / 6 - .5) * .03, .016, 0])), .013, { seg: 4 }), { fine: true });
  part(bone, leather, F.hide, (d) => skin(Array.from({ length: 6 }, (_, i) => { const t = i / 5, q = z + .19 - t * .4, rise = .03 + .1 * (t * 2 - 1) ** 4 * (t > .5 ? 1.2 : .9); return Array.from({ length: 5 }, (_, k) => { const u = (k - 2) / 2; return [u * wide * (1 - .2 * (1 - t)), y + seat + rise - u * u * .035, q]; }); }), d > .6 ? .016 : .02));
  part(bone, edge, F.metal, () => tube([[0, y + seat + .09, z + .18], [0, y + seat + .17, z + .21]], [.018, .024], { seg: 6 }), { fine: true });
  for (const s of [1, -1]) { const top = flank(s * .16, z + .02), low = [top[0] + s * .05, top[1] - .36, z + .08]; part(bone, leather, F.hide, () => tube([top, low], [.014, .01], { seg: 4, flat: .4 }), { fine: true }); part(bone, '#a7adb5', F.metal, () => tube([low, add(low, [s * .035, -.05, 0]), add(low, [s * .03, -.11, 0]), add(low, [-s * .03, -.11, 0]), add(low, [-s * .035, -.05, 0]), low], .009, { seg: 4 }), { fine: true }); }
  return [y + seat + .03, z];
}
/** A strap round the trunk at z. */
export const girth = (a, z, col = '#4a2d1d', r = .014, bone = 'auto') => a.part(bone, col, F.hide, () => tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * TAU, mid = [0, a.top * .98, z], far = add(mid, [Math.sin(t) * 2, Math.cos(t) * 2, 0]); return a.ringAt(far, mid); }), r, { seg: 4 }), { fine: true });
export { F, TAU, add, block, dice, leaf, mix, mul, skin, sub, tone, tube, turn, unit };
