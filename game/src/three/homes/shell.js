// The parts every home shares: footing and ramp, walls with openings, door, windows, ceiling, hearth and the hand gear of its
// answer. Shapes only, through the cities' own builder (../architecture), in the home's own metres (shared/homes.js).
import { DOOR_W, FOOT, WALL, frontOf, octagon } from '../../../../shared/homes.js';
import { M, rosette } from '../architecture/kit.js';

export const PI = Math.PI, H = PI / 2;
export const GLASS = M('glass.tinted', { tint: '#a9bcc0' }), WOOD = M('wood.weathered', { tint: '#7a5c3e' }), LINEN = M('cloth.banner', { tint: '#e6dac2' }), LEAF = M('foliage.leaves', { tint: '#5f7c3c' }), IRON = M('metal.iron', { tint: '#4a4a4c' }), SOOT = M('stone.basalt', { tint: '#1a1817' });
// Rooms are limewashed in a tint of their own realm, and furniture is never as dark as the timber of a dark town: a home reads warm by its own fire.
const LIME = ['#c8a488', '#cdd3d4', '#c4c0cc', '#ddd4c0', '#d3b690', '#e0d1b2', '#c09a6e', '#c0c3ae', '#e4dbc8', '#babbd0', '#cfccc5', '#d8b398', '#dccfba', '#bac0be', '#bab6ae'].map((tint) => M('plaster.lime', { tint }));
const limeOf = (S) => LIME[+S.meta.id.slice(5) - 1];
const pale = (S) => { const t = /#(..)(..)(..)/.exec(S.M.wood ?? ''); return t && parseInt(t[1], 16) + parseInt(t[2], 16) + parseInt(t[3], 16) > 225; };
export const woodOf = (S) => (pale(S) ? S.M.wood : WOOD), leafOf = (S) => S.M.leaves ?? LEAF, houseOf = (S) => S.M.house ?? S.M.wall, foundOf = (S) => S.M.found ?? S.M.border ?? S.M.wall, linenOf = (S) => S.M.linen ?? LINEN;
/** Work in a frame set down at (x, y, z) and turned. */
export function at(S, x, y, z, ry, fn) { S.F.push(x, y, z, ry); fn(); S.F.pop(); }
/** Inner corners of the room, front left first, counter-clockwise seen from above, so that local +z of each side is outdoors. */
export function cornersOf(h) { if (Array.isArray(h.room)) { const [x0, z0, x1, z1] = h.room; return [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; } const o = octagon(h.room); return [o[7], ...o.slice(0, 7)]; }
export const spanOf = (h) => (Array.isArray(h.room) ? h.room : [h.room.x - h.room.r, h.room.z - h.room.r * .924, h.room.x + h.room.r, h.room.z + h.room.r * .924]);

/** A wall from a to b with openings [{x, w, y0, y1, kind}] measured along it. */
function wall(S, a, b, holes, { H: tall, mat, trim, base, ext }) {
  const { b: B } = S, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), W = WALL;
  at(S, a[0], 0, a[1], Math.atan2(-dz, dx), () => {
    const cuts = [-ext, ...holes.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2]), L + ext], run = (x0, x1, y0, y1, m = mat, out = 0, in_ = 0) => { if (x1 - x0 > .02 && y1 - y0 > .02) B.box(m, (x0 + x1) / 2, y0, W / 2 + (out - in_) / 2, x1 - x0, y1 - y0, W + out + in_); };
    for (let i = 0; i < cuts.length; i += 2) { run(cuts[i], cuts[i + 1], 0, tall); run(cuts[i] + (i ? .1 : 0), cuts[i + 1] - (i + 2 < cuts.length ? .1 : 0), 0, .42, base, .09, .05); if (cuts[i + 1] - cuts[i] > .02) S.col.box((cuts[i] + cuts[i + 1]) / 2, W / 2, (cuts[i + 1] - cuts[i]) / 2, W / 2, 0, -.5, tall); }
    for (const o of holes) {
      const l = o.x - o.w / 2, r = o.x + o.w / 2; if (o.y0 > 0) { run(l, r, 0, o.y0); run(l, r, 0, .42, base, .09, .05); S.col.box(o.x, W / 2, o.w / 2, W / 2, 0, -.5, tall); } run(l, r, o.y1, tall); if (!o.y0) S.col.box(o.x, W / 2, o.w / 2, W / 2, 0, o.y1, tall);
      for (const x of [l + .06, r - .06]) B.box(trim, x, o.y0, W / 2, .13, o.y1 - o.y0, W + .16);
      B.box(trim, o.x, o.y1 - .07, W / 2, o.w + .28, .2, W + .2);
      if (o.y0) B.box(trim, o.x, o.y0 - .1, W / 2, o.w + .3, .14, W + .3);
      if (o.kind === 'window') {
        B.box(GLASS, o.x, o.y0, W / 2, o.w - .2, o.y1 - o.y0 - .05, .03); const n = Math.max(1, Math.round(o.w / .6)); for (let i = 1; i < n; i++) B.box(S.M.metal, l + o.w * i / n, o.y0, W / 2, .045, o.y1 - o.y0 - .05, .07);
        for (let y = o.y0 + .62; y < o.y1 - .3; y += .62) B.box(S.M.metal, o.x, y, W / 2, o.w - .2, .04, .06);
      }
    }
    run(-ext, L + ext, tall - .16, tall + .02, trim, .1, .06);
    const coat = (x0, x1, y0, y1) => { if (x1 - x0 > .05 && y1 - y0 > .05) B.box(lime, (x0 + x1) / 2, y0, -.012, x1 - x0, y1 - y0, .03); }, lime = limeOf(S), top = tall - .2;
    for (let i = 0; i < cuts.length; i += 2) coat(Math.max(0, cuts[i]), Math.min(L, cuts[i + 1]), .42, top); for (const o of holes) { coat(o.x - o.w / 2, o.x + o.w / 2, .42, o.y0 - .1); coat(o.x - o.w / 2, o.x + o.w / 2, o.y1 + .13, top); }
    // A blind wall still shows how it stands: posts between two courses, and slots that let the room breathe.
    if (!holes.length && L > 4.5) {
      const n = Math.round(L / 2.3); for (let i = 0; i <= n; i++) { const x = .2 + (L - .4) * i / n; B.box(mat, x, .42, W + .05, .34, tall - .62, .16); B.box(base, x, .42, W + .07, .44, .24, .2); B.box(trim, x, tall - .46, W + .07, .46, .16, .22); }
      for (let i = 0; i < n; i++) { const x = .2 + (L - .4) * (i + .5) / n; if (i % 2 && n > 3) { B.box(trim, x, 1.3, W, 1.1, .1, .12); B.box(trim, x, 2.1, W, 1.1, .1, .12); B.box(base, x, 1.4, W - .02, .98, .7, .06); } else { B.box(trim, x, tall - 1.06, W + .01, .74, .44, .09); for (let k = 0; k < 3; k++) B.box(SOOT, x, tall - 1 + k * .12, W + .05, .58, .06, .03); } }
    }
  });
}
/** The four, or eight, walls. windows: {side: [[position 0..1, width, sill, head], ...]}; side 0 is the front. */
export function walls(S, h, { mat = S.M.wall, trim = S.M.trim, base = foundOf(S), windows = {}, tall = h.h + .22, door = 2.55 } = {}) {
  const c = cornersOf(h), n = c.length;
  c.forEach((a, i) => {
    const b = c[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), holes = (windows[i] ?? []).map(([t, w, y0, y1]) => ({ x: t * L, w, y0, y1, kind: 'window' }));
    if (i === 0) holes.push({ x: h.door - a[0], w: DOOR_W, y0: 0, y1: door, kind: 'door' }); holes.sort((p, q) => p.x - q.x);
    wall(S, a, b, holes, { H: tall, mat, trim, base, ext: n === 4 ? (i % 2 ? 0 : WALL) : WALL * .414 });
  });
  // The leaves stand folded back against the front: a home's door is a way in, and who may use it is said by the curtain.
  const z = frontOf(h) + WALL + .07; for (const s of [-1, 1]) at(S, h.door + s * (DOOR_W / 2 + .56), .04, z, 0, () => { S.b.box(woodOf(S), 0, 0, 0, .98, door - .1, .09); for (const y of [.3, door - .55]) S.b.box(S.M.metal, 0, y, .05, .9, .07, .03); S.b.sphere(S.M.metal, -s * .36, 1.1, .09, .05, 8); });
  S.b.box(S.M.border ?? S.M.trim, h.door, 0, frontOf(h) + WALL / 2, DOOR_W - .12, .035, WALL + .2);
}
/** What a home stands on. `deck`: on piles over the water instead of on a stone footing. */
export function footing(S, h, { drop, run, deck = false, mat = foundOf(S), top = S.M.pave, rail = S.M.trim, court = true }) {
  const { b: B } = S, { hw, hd, rampW } = FOOT, deep = 4.6, x = h.door;
  if (deck) {
    for (let i = -3; i <= 3; i++) for (const z of [-6.4, -2.2, 2.2, 6.4]) { B.cyl(woodOf(S), i * 2.5, -deep, z, .19, .16, deep - .2, 8); B.cyl(mat, i * 2.5, -deep, z, .34, .3, deep - 1.5, 8); }
    for (const z of [-6.4, 6.4]) for (let i = -3; i < 3; i++) B.beam(woodOf(S), [i * 2.5, -1.9, z], [(i + 1) * 2.5, -.35, z], .1, .14);
    B.box(woodOf(S), 0, -.34, 0, hw * 2, .2, hd * 2); B.box(top, 0, -.14, 0, hw * 2 + .1, .14, hd * 2 + .1);
  } else { B.box(mat, 0, -deep, 0, hw * 2 - .1, deep - .2, hd * 2 - .1); B.box(S.M.border ?? mat, 0, -.2, 0, hw * 2 + .12, .17, hd * 2 + .12); B.box(top, 0, -.1, 0, hw * 2 - .5, .1, hd * 2 - .5); }
  S.col.box(0, 0, hw, hd, 0, -deep, 0, true);
  // A low wall keeps feet and furniture on the ground that is yours. It opens where the ramp comes up.
  const side = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); if (L < .3) return; const along = Math.abs(x1 - x0) > .1, sx = along ? L : .24, sz = along ? .24 : L, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; B.box(mat, cx, 0, cz, sx, .55, sz); B.box(rail, cx, .55, cz, sx + .1, .1, sz + .1); S.col.box(cx, cz, sx / 2, sz / 2, 0, -.2, .65); };
  const e = .14, f = frontOf(h) + .2; if (court) { side(-hw + e, f, -hw + e, hd - e); side(hw - e, f, hw - e, hd - e); side(-hw + e, hd - e, x - rampW / 2 - .1, hd - e); side(x + rampW / 2 + .1, hd - e, hw - e, hd - e); }
  for (const s of [-1, 1]) { const px = x + s * (rampW / 2 + .12); B.box(mat, px, 0, hd - e, .46, 1.05, .46); B.box(rail, px, 1.05, hd - e, .58, .12, .58); B.lathe(S.M.metal, px, 1.17, hd - e, [[.1, 0], [.05, .06], [.13, .1], [.13, .16]], 10); B.lathe(S.M.glow, px, 1.33, hd - e, [[.09, 0], [.15, .08], [.15, .2], [.08, .28]], 10); B.lathe(S.M.metal, px, 1.61, hd - e, [[.19, 0], [.1, .09], [0, .17]], 10); S.col.box(px, hd - e, .24, .24, 0, -1, 1.5); }
  // The ramp: no step anywhere between the road and the hearth.
  const low = Math.max(.02, drop), pts = [[-.05, -.01], [run, -low], [run, -low - 1.4], [-.05, -low - 1.4]];
  B.prism(top, pts, x, 0, hd, rampW, { vertical: true, ry: -H }); S.col.ramp(x, hd + run / 2, rampW / 2, run / 2, 0, 0, -low);
  for (const s of [-1, 1]) { const px = x + s * (rampW / 2 + .06); B.prism(mat, [[-.05, .2], [run, .2 - low], [run, -low - 1.5], [-.05, -low - 1.5]], px, 0, hd, .18, { vertical: true, ry: -H }); if (low > 1.1) { const n = Math.ceil(run / 2.2); for (let i = 0; i <= n; i++) { const t = i / n; B.cyl(rail, px, .15 - low * t, hd + run * t, .04, .04, .85, 6); } B.beam(rail, [px, 1, hd], [px, 1 - low, hd + run], .07); S.col.ramp(px, hd + run / 2, .1, run / 2, 0, 1, 1 - low); } }
}
/** Floor laid inside, and the ceiling with its beams. open: [x, z, w, d] left out of the ceiling for a lantern or a dome. */
export function inside(S, h, { floor = woodOf(S), ceil = limeOf(S), beams = woodOf(S), open = null } = {}) {
  const { b: B } = S, [x0, z0, x1, z1] = spanOf(h), w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, round = !Array.isArray(h.room), W = WALL;
  if (round) { B.cyl(ceil, h.room.x, h.h - .05, h.room.z, h.room.r + .05, h.room.r + .05, .04, 8, { a0: PI / 8 }); B.cyl(floor, h.room.x, 0, h.room.z, h.room.r + .02, h.room.r + .02, .03, 8, { a0: PI / 8 }); B.ring(S.M.inlay, h.room.x, .031, h.room.z, h.room.r - .85, h.room.r - .72, .004, 8, { a0: PI / 8 }); }
  else { B.box(floor, cx, 0, cz, w + .04, .03, d + .04); for (const [x, z, sx, sz] of [[cx, z0 + .5, w - .9, .1], [cx, z1 - .5, w - .9, .1], [x0 + .5, cz, .1, d - .9], [x1 - .5, cz, .1, d - .9]]) B.box(S.M.inlay, x, .03, z, sx, .004, sz); }
  if (!round) {
    if (open) { const [ox, oz, ow, od] = open; for (const [ax, az, bx, bz] of [[x0 - W / 2, z0 - W / 2, x1 + W / 2, oz - od / 2], [x0 - W / 2, oz + od / 2, x1 + W / 2, z1 + W / 2], [x0 - W / 2, oz - od / 2, ox - ow / 2, oz + od / 2], [ox + ow / 2, oz - od / 2, x1 + W / 2, oz + od / 2]]) if (bx - ax > .05 && bz - az > .05) B.box(ceil, (ax + bx) / 2, h.h - .03, (az + bz) / 2, bx - ax, .25, bz - az); }
    else B.box(ceil, cx, h.h - .03, cz, w + W, .25, d + W);
    const n = Math.max(2, Math.round(w / 2.6)); for (let i = 0; i <= n; i++) { const x = x0 + .1 + (w - .2) * i / n; if (open && Math.abs(x - open[0]) < open[2] / 2) continue; B.box(beams, x, h.h - .2, cz, .2, .2, d); }
  }
  S.col.box(cx, cz, w / 2 + W, d / 2 + W, 0, h.h, h.h + .5);
}
/** Hearth, chimney breast and the seat of its fire. The flame itself is the camps' own (openworld/fire.js). */
export function hearth(S, h, { mat = S.M.wall, trim = S.M.trim, top = h.h } = {}) {
  const [x, z, ry] = h.hearth, { b: B } = S;
  at(S, x, .03, z, ry, () => {
    for (const s of [-1, 1]) B.box(mat, s * .8, 0, 0, .42, 1.25, .95); B.box(mat, 0, 0, -.42, 1.3, 1.25, .18); B.box(SOOT, 0, .0, -.3, 1.2, 1.25, .1); B.box(trim, 0, 1.2, .03, 2.15, .2, 1.12); B.box(mat, 0, 0, .05, 1.3, .1, 1);
    B.prism(mat, [[-.95, 1.4], [.95, 1.4], [.42, 2.3], [.42, top - .03], [-.42, top - .03], [-.42, 2.3]], 0, 0, -.1, .72, { vertical: true });
    for (const s of [-1, 1]) B.cyl(woodOf(S), s * .16, .2, .02, .07, .06, .72, 7, { rz: s * 1.25, rx: .15 }); B.beam(IRON, [-.42, .13, .14], [.42, .13, .14], .04); for (const s of [-1, 1]) { B.sphere(IRON, s * .42, .27, .22, .05, 7); B.cyl(IRON, s * .42, .1, .22, .022, .022, .16, 6); }
    S.col.box(0, -.05, 1.02, .5, 0, 0, 1.6);
  });
}
/** Where the smoke leaves. */
export function chimney(S, h, y, tall, mat = S.M.wall, trim = S.M.trim) { const [x, z] = h.hearth, { b: B } = S; B.box(mat, x, y, z - .1, 1, tall, .85); B.box(trim, x, y + tall, z - .1, 1.2, .16, 1.05); for (const s of [-1, 1]) B.box(SOOT, x + s * .25, y + tall + .16, z - .1, .3, .26, .4); return [x, y + tall + .45, z - .1]; }
/** A hand wheel on a stand, and the chain or shaft that goes to what it moves. */
export function gearStand(S, h) { const [x, z] = h.gear, { b: B } = S; B.box(foundOf(S), x, 0, z, .66, .2, .66); B.lathe(S.M.trim, x, .2, z, [[.24, 0], [.15, .1], [.12, .62], [.17, .72], [0, .74]], 10); B.box(S.M.metal, x, .86, z, .2, .26, .2); S.col.circle(x, z, .36, 0, 1.3); }
export function handWheel(B, M_) { B.torus(M_.metal, 0, 0, .16, .3, .035, 20, 6, { rx: H }); for (let i = 0; i < 4; i++) B.beam(M_.metal, [0, 0, .16], [Math.sin(i * H) * .3, Math.cos(i * H) * .3, .16], .035); B.cyl(M_.metal, 0, 0, -.04, .05, .05, .24, 8, { rx: H }); B.sphere(M_.inlay, 0, .3, .24, .05, 8); }
/** A lantern on a hook, for doors and ceilings. */
export function lantern(S, x, y, z, s = 1, drop = .3) { const { b: B, M: m } = S; B.cyl(m.metal, x, y - drop, z, .014, .014, drop, 5); B.lathe(m.metal, x, y - drop - .1 * s, z, [[.17 * s, 0], [.06 * s, .09 * s], [0, .13 * s]], 10); B.lathe(m.glow, x, y - drop - .38 * s, z, [[.09 * s, 0], [.15 * s, .08 * s], [.15 * s, .2 * s], [.1 * s, .28 * s]], 10); B.cyl(m.metal, x, y - drop - .42 * s, z, .1 * s, .12 * s, .05 * s, 10); }
/** A tub of green. */
export function tub(S, x, z, r = .42, y = 0, mat = S.M.trim) { const { b: B } = S; B.lathe(mat, x, y, z, [[r * .72, 0], [r * .95, r * .9], [r * 1.05, r * 1], [r * .9, r * 1.02], [0, r * .95]], 12); rosette(B, leafOf(S), x, y + r, z, r * 1.5, 15); rosette(B, leafOf(S), x, y + r * 1.5, z, r * 1, 9); }
