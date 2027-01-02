// The three war grounds (shared/wars.js): Hourglass Keep with its walls, gates and trebuchet, the crossings and the cairns.
// Built with the open world's kit, materials and instance pool, so they wear the same stone and timber as everything else.
// What stands and who holds it comes from the snapshots (objects with obj 'war'); walls and doors also stand in ctx.collision.
// Loaded after the world is up. Every tier draws every piece; `low` has fewer stones in each.
import * as THREE from 'three';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { GROUNDS, GROUND_BY_ID, WALLS } from '../../../shared/wars.js';
import { Kit } from './openworld/kit.js';
import { campModel, realmTint } from './openworld/models.js';

/** One colour and one cut of cloth a side, so that colour is never the only sign. */
export const SIDE_LOOK = [{ color: '#b0482f', cut: 'swallow' }, { color: '#2f7f86', cut: 'square' }, { color: '#c49a2c', cut: 'point' }];
const PALE = new THREE.Color('#d8cdb8'); // the shared masonry is a dark basalt; a keep has to read as pale dressed stone from across a field
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), BUILD = 330, DROP = 380, WALL_H = 4.6;
const STONE = '#c9bda6', DARK = '#4b4740', BRASS = '#c08f43', WOOD = '#8b6a45', IRON = '#5c5a58', SAND = '#d8b46a', PETROL = '#2c5560';

// ------------------------------------------------------------------------------------------------ shapes
const old = (h) => (x, y) => .72 + .3 * Math.min(1, Math.max(0, y / h + .5)); // rain and boots darken the foot of a wall
// `key` 'glaze' is painted iron: bare metal with the sky behind the wall goes black, and a wheel has to read from the field.
function gear(k, r, at, rot = [0, 0, 0], teeth = 14, thick = .16, key = 'metal') {
  const face = new THREE.TorusGeometry(r, thick * .62, 6, Math.max(18, teeth * 2)); k.add(key, face, { at, rot, color: BRASS });
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')), v = new THREE.Vector3();
  for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU; v.set(Math.cos(a) * (r + thick * .7), Math.sin(a) * (r + thick * .7), 0).applyMatrix4(m); k.add(key, new THREE.BoxGeometry(thick * 1.1, thick * .95, thick), { at: [at[0] + v.x, at[1] + v.y, at[2] + v.z], rot: [rot[0], rot[1], rot[2] + a], color: BRASS }); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; k.add(key, new THREE.BoxGeometry(r * 2, thick * .5, thick * .5), { at, rot: [rot[0], rot[1], rot[2] + a], color: '#a87a38' }); }
  k.add(key, new THREE.CylinderGeometry(thick * 1.2, thick * 1.2, thick * 1.8, 10).rotateX(Math.PI / 2), { at, rot, color: BRASS });
}
/** A drum with its masonry laid in metres, as the walls have it. */
function drum(k, top, foot, h, seg, o) { const g = new THREE.CylinderGeometry(top, foot, h, seg, 1), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getY(i)) > .9) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, uv.getX(i) * TAU * foot, p.getY(i)); k.add('ashlar', g, o); }
/** Courses of dressed stone with the joints left open: a flat slab would read as plaster. */
function courses(k, len, h, d, y0, o = {}) {
  const rows = k.detail > .7 ? Math.round(h / .62) : Math.round(h / 1.2), rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const n = Math.max(1, Math.round(len / ((k.detail > .7 ? 1.25 : 2) + .25 * (r % 3)))), w = len / n, off = r % 2 ? w / 2 : 0;
    for (let i = r % 2 ? -1 : 0; i < n; i++) {
      const x0 = Math.max(-len / 2, -len / 2 + i * w + off), x1 = Math.min(len / 2, -len / 2 + (i + 1) * w + off); if (x1 - x0 < .08) continue;
      const tone = .84 + k.rnd() * .26, out = (k.rnd() - .4) * .07;
      k.block('ashlar', [x1 - x0 - .018, rh - .018, d + out], { at: [(x0 + x1) / 2 + (o.x ?? 0), y0 + r * rh, o.z ?? 0], color: STONE, shade: () => tone * (r === 0 ? .74 : r === 1 ? .88 : 1) });
    }
  }
}
function wallModel(len, full, detail) {
  const k = new Kit(900 + Math.round(len * 10), detail);
  k.block('ashlar', [len, 1.8, 1.24], { at: [0, -1.7, 0], color: STONE, shade: () => .6 });
  courses(k, len, WALL_H, 1.3, 0);
  k.block('ashlar', [len, .24, 1.62], { at: [0, WALL_H - .1, .05], color: STONE, shade: () => 1.08 });
  const n = Math.round(len / 1.7), step = len / n; for (let i = 0; i < n; i++) k.block('ashlar', [step * .58, .86, .42], { at: [-len / 2 + (i + .5) * step, WALL_H + .14, .56], color: STONE, knock: .05, shade: old(.9) });
  // Inside: a fighting step on oak posts.
  const posts = Math.round(len / (detail > .7 ? 3.2 : 6)); for (let i = 0; i <= posts; i++) { const x = -len / 2 + .4 + i * (len - .8) / posts; k.strut('timber', [x, -.3, -1.75], [x, 3.1, -1.75], .11, { color: WOOD }); if (detail > .7) k.strut('timber', [x, 2, -1.7], [x, 3.05, -.7], .07, { color: WOOD }); }
  const boards = detail > .7 ? 4 : 2; for (let i = 0; i < boards; i++) k.plank({ len, w: 1.12 / boards, h: .06, color: WOOD, at: [0, 3.1, -.68 - (i + .5) * 1.2 / boards] });
  const piers = full ? [-len / 2 + 2.2, 0, len / 2 - 2.2] : [0];
  for (const x of piers) { k.block('ashlar', [.9, 3.5, .5], { at: [x, -.4, .82], color: STONE, knock: .03, shade: old(3.5) }); k.block('ashlar', [1.1, .22, .7], { at: [x, 3.05, .82], color: STONE }); k.block('soil', [.13, .95, .06], { at: [x + 1.35, 2.1, .69], color: '#14120f' }); }
  if (full) gear(k, .78, [0, 2.15, 1.16], [0, 0, 0], detail > .7 ? 16 : 10, .15, 'glaze');
  return k.build();
}
function towerModel(detail) {
  const k = new Kit(77, detail), R = 2.05, seg = 8;
  // Laid stone by stone, as the walls are: eight faces, joints broken from course to course, the long and the short at every corner.
  const near = detail > .7, rows = near ? 14 : 7, rise = 6.4 / rows, lean = (y) => .16 * (1 - y / 6.4) ** 2;
  drum(k, R - .17, R - .1, 6.4, seg, { at: [0, 3.2, 0], rot: [0, Math.PI / 8, 0], color: STONE, shade: () => .42 }); // the dark of the joints
  for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) {
    const a = (i + .5) / seg * TAU, foot = r * rise, rad = R + lean(foot), face = 2 * rad * Math.sin(Math.PI / 8), flat = rad * Math.cos(Math.PI / 8), sx = Math.cos(a), sz = -Math.sin(a);
    const cut = near ? ((r + i) % 2 ? [.24, .44, .32] : [.56, .44]) : ((r + i) % 2 ? [.38, .62] : [.62, .38]); let at = -face / 2;
    for (const part of cut) { const w = part * face, mid = at + w / 2, out = flat - .13 + (k.rnd() - .4) * .05, tone = (.82 + k.rnd() * .28) * (r === 0 ? .74 : r === 1 ? .88 : 1); at += w;
      k.block('ashlar', [w - .02, rise - .022, .3], { at: [Math.sin(a) * out + sx * mid, foot, Math.cos(a) * out + sz * mid], rot: [0, a, 0], color: STONE, shade: () => tone }); }
  }
  for (const y of [2.9, 5.4]) for (let i = 0; i < 8; i += 2) { const a = (i + .5) / 8 * TAU; k.block('soil', [.14, .8, .1], { at: [Math.sin(a) * (R * .93), y - .4, Math.cos(a) * (R * .93)], rot: [0, a, 0], color: '#14120f' }); }
  drum(k, R + .1, R + .35, 1.8, seg, { at: [0, -.9, 0], rot: [0, Math.PI / 8, 0], color: STONE, shade: () => .62 });
  k.add('metal', new THREE.CylinderGeometry(R + .16, R + .16, .26, seg, 1), { at: [0, 4.5, 0], rot: [0, Math.PI / 8, 0], color: BRASS });
  drum(k, R + .34, R + .05, .4, seg, { at: [0, 6.5, 0], rot: [0, Math.PI / 8, 0], color: STONE });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.strut('timber', [Math.cos(a) * 1.95, 6.6, Math.sin(a) * 1.95], [Math.cos(a) * 1.95, 7.75, Math.sin(a) * 1.95], .09, { color: WOOD }); }
  k.add('metal', new THREE.ConeGeometry(R + .75, 2.3, seg, 3), { at: [0, 8.85, 0], rot: [0, Math.PI / 8, 0], color: PETROL, shade: (x, y) => .8 + .2 * (y + 1) });
  k.add('metal', new THREE.CylinderGeometry(R + .78, R + .78, .12, seg), { at: [0, 7.74, 0], rot: [0, Math.PI / 8, 0], color: BRASS });
  k.strut('metal', [0, 9.8, 0], [0, 11.1, 0], .05, { color: BRASS }); k.add('metal', new THREE.SphereGeometry(.15, 10, 8), { at: [0, 10.3, 0], color: BRASS });
  return k.build();
}
const rubble = (k, n, w, d) => { for (let i = 0; i < n; i++) { const s = .3 + k.rnd() * .65; k.block('ashlar', [s * 1.4, s * .7, s], { at: [(k.rnd() - .5) * w, -.05 + k.rnd() * .12, (k.rnd() - .5) * d], rot: [k.rnd() * .5, k.rnd() * TAU, k.rnd() * .5], color: STONE, knock: .1, shade: () => .7 + k.rnd() * .3 }); } };
function leaf(k, side, stage, ajar) { // one half of the gate, hung on its post
  const w = 3.55, c = Math.cos(ajar), s = Math.sin(ajar) * -1, at = (x, y, z) => [side * 3.7 - side * x * c, y, x * s + z], torn = stage === 'damaged';
  for (let i = 0; i < 9; i++) { if (torn && (i === 3 + (side > 0) || i === 7)) continue; const x = .2 + i * w / 9, top = 3.9 + (torn ? -k.rnd() * .7 : 0); k.add('wood', new THREE.BoxGeometry(w / 9 - .02, top, .15, 1, 4, 1), { at: at(x, top / 2, 0), rot: [0, side * ajar, torn ? (k.rnd() - .5) * .05 : 0], color: WOOD, shade: (px, y) => .74 + .2 * (y / top + .5) + .06 * (i % 2) }); }
  for (const y of [.6, 2, 3.4]) k.add('metal', new THREE.BoxGeometry(w, .17, .2), { at: at(w / 2, y, 0), rot: [0, side * ajar, torn ? side * .03 : 0], color: IRON });
  if (!torn) gear(k, .46, at(w * .72, 2.05, .16), [0, side * ajar, 0], 10, .1);
}
function gateModel(kind, stage, detail) {
  const k = new Kit(501, detail), ajar = stage === 'open' || stage === 'repaired' ? 1.45 : 0;
  if (kind === 'gate') {
    for (const s of [-1, 1]) { k.block('ashlar', [1, 1.6, 2.1], { at: [s * 4.15, -1.5, 0], color: STONE, shade: () => .6 }); for (let r = 0; r < 8; r++) k.block('ashlar', [.94, .64, 1.9], { at: [s * 4.15, r * .66, 0], color: STONE, knock: .03, shade: () => .84 + k.rnd() * .2 }); k.block('metal', [1.1, .2, 2.05], { at: [s * 4.15, 5.25, 0], color: BRASS }); }
    // The kinetic arch of the Escapement Road: two toothed half-rings that the gate once turned.
    for (const [r, z] of [[3.95, .42], [3.35, -.3]]) { k.add('metal', new THREE.TorusGeometry(r, .15, 8, 36, Math.PI), { at: [0, 5.1, z], scale: [1, .62, 1], color: z > 0 ? BRASS : PETROL }); for (let i = 1; i < 18; i++) { const a = i / 18 * Math.PI; k.add('metal', new THREE.BoxGeometry(.3, .2, .24), { at: [Math.cos(a) * (r + .2), 5.1 + Math.sin(a) * (r + .2) * .62, z], rot: [0, 0, a], color: z > 0 ? BRASS : PETROL }); } }
    k.block('timber', [7.4, .42, .6], { at: [0, 4.35, 0], color: WOOD });
    if (stage === 'breached') { rubble(k, detail > .7 ? 16 : 9, 7, 3.6); for (let i = 0; i < 9; i++) k.plank({ len: 1.4 + k.rnd() * 2, w: .38, h: .12, color: WOOD, at: [(k.rnd() - .5) * 6, .1 + k.rnd() * .2, -1 + (k.rnd() - .5) * 3], rot: [k.rnd() * .3, k.rnd() * TAU, k.rnd() * .3] }); k.plank({ len: 2.6, w: .38, h: .14, color: WOOD, at: [3.45, 1.3, 0], rot: [0, 0, 1.35] }); }
    else for (const s of [-1, 1]) leaf(k, s, stage, ajar);
    return k.build();
  }
  if (kind === 'sally') {
    for (const s of [-1, 1]) for (let r = 0; r < 5; r++) k.block('ashlar', [.44, .62, 1.6], { at: [s * 1.95, r * .64, 0], color: STONE, knock: .03 });
    k.block('ashlar', [4.3, .5, 1.6], { at: [0, 3.2, 0], color: STONE }); k.block('ashlar', [4.3, .9, 1.3], { at: [0, 3.7, 0], color: STONE, shade: () => .92 }); k.block('metal', [3.4, .12, 1.7], { at: [0, 3.1, 0], color: BRASS });
    for (let i = 0; i < 4; i++) k.block('wood', [.4, 2.9, .12], { at: [-1.7 - .04, 0, -.9 - i * .42], rot: [0, Math.PI / 2, 0], color: WOOD });
    return k.build();
  }
  // The cracked wall: shored from outside; when it goes it leaves a lane a cart could take.
  if (stage === 'breached') {
    rubble(k, detail > .7 ? 30 : 16, 8, 4.4);
    for (const s of [-1, 1]) for (let r = 0; r < 6; r++) k.block('ashlar', [1.3 - r * .17 + k.rnd() * .3, .74, 1.3], { at: [s * (3.75 + r * .05), r * .76, 0], color: STONE, knock: .1, shade: () => .8 + k.rnd() * .24 });
    return k.build();
  }
  const open = stage === 'open' || stage === 'repaired', low = stage === 'damaged' ? 3.1 : open ? 0 : 4.1;
  if (!open) { courses(k, 8.4, low, 1.1, 0); for (let i = 0; i < 9; i++) k.block('soil', [.07 + k.rnd() * .06, .5 + k.rnd() * .5, .05], { at: [-1.6 + i * .32 + (k.rnd() - .5) * .3, i * .36, .6], rot: [0, 0, -.7 + k.rnd() * .5], color: '#17140f' }); rubble(k, 7, 5, .4); }
  else for (const s of [-1, 1]) { for (let r = 0; r < 6; r++) k.block('ashlar', [.9, .74, 1.3], { at: [s * 3.9, r * .76, 0], color: STONE, knock: .04 }); for (let i = 0; i < 6; i++) k.block('ashlar', [.9, .5, .7], { at: [s * 5.2 + (i % 3 - 1) * .95, Math.floor(i / 3) * .52, 1.7], color: STONE, knock: .05 }); }
  if (!open) for (const x of [-2.9, -.9, 1.3, 3.1]) { k.strut('timber', [x, 0, 2.5], [x * .96, 3 * low / 4.1, .6], .13, { color: WOOD }); k.block('timber', [.9, .14, .3], { at: [x, 2.9 * low / 4.1, .68], color: WOOD }); }
  return k.build();
}
function hourglassModel(detail) {
  const k = new Kit(14, detail), prof = (t) => .28 + 1.12 * Math.abs(Math.sin((t - .5) * Math.PI)) ** .8 * (1 - .42 * Math.max(0, Math.abs(t - .5) * 2 - .72) / .28);
  for (let s = 0; s < 3; s++) drum(k, 3.1 - s * .55, 3.2 - s * .55, .3, 24, { at: [0, .12 + s * .3, 0], color: STONE, shade: () => .9 + s * .06 });
  const H = 5.2, y0 = 1.05, n = detail > .7 ? 12 : 8;
  for (const y of [y0, y0 + H]) { k.add('metal', new THREE.CylinderGeometry(1.62, 1.62, .24, 24), { at: [0, y, 0], color: BRASS }); gear(k, 1.72, [0, y, 0], [Math.PI / 2, 0, 0], 20, .16); }
  for (let i = 0; i < n; i++) { const a = i / n * TAU, pts = Array.from({ length: 15 }, (_, j) => { const t = j / 14, r = prof(t); return new THREE.Vector3(Math.cos(a) * r, y0 + .1 + t * (H - .2), Math.sin(a) * r); }); k.add('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), detail > .7 ? 24 : 14, .045, 5), { color: BRASS }); }
  for (const t of [.2, .5, .8]) k.add('metal', new THREE.TorusGeometry(prof(t) + .02, .05, 6, 24), { at: [0, y0 + .1 + t * (H - .2), 0], rot: [Math.PI / 2, 0, 0], color: '#a87a38' });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .4; k.strut('timber', [Math.cos(a) * 1.5, y0, Math.sin(a) * 1.5], [Math.cos(a) * 1.5, y0 + H, Math.sin(a) * 1.5], .12, { color: '#5f4128' }); }
  return k.build();
}
/** The sand: it runs from the upper bulb to the lower one as the courtyard is held. */
function sandModel(step, detail) {
  const k = new Kit(15, detail), t = step / 10, up = 1.55 * (1 - t), down = .25 + 1.5 * t, seg = detail > .7 ? 24 : 14;
  if (up > .1) k.turned('soil', [[.14, 3.75], [.5 + .35 * (1 - t), 3.75 + up * .55], [1.02 * Math.sqrt(1 - t) + .1, 3.75 + up], [0, 3.72 + up]], { color: SAND, seg });
  k.turned('soil', [[1.08, 1.2], [1.05 - .3 * t, 1.2 + down * .5], [.25, 1.2 + down], [0, 1.24 + down]], { color: SAND, seg });
  if (t > 0 && t < 1) k.strut('soil', [0, 1.2 + down, 0], [0, 3.8, 0], .035, { color: SAND });
  return k.build();
}
function trebuchetModel(stage, detail) {
  const k = new Kit(61, detail), w = { color: WOOD }, top = 3.4;
  for (const s of [-1, 1]) { k.strut('timber', [s * 1.1, .18, -2.6], [s * 1.1, .18, 2.6], .17, w); k.strut('timber', [s * 1.1, .2, -1.7], [s * .95, top, 0], .14, w); k.strut('timber', [s * 1.1, .2, 1.7], [s * .95, top, 0], .14, w); k.strut('timber', [s * 1.06, 1.5, -1], [s * 1.06, 1.5, 1], .09, w); k.lash([s * .95, top - .1, 0], .17); k.add('metal', new THREE.CylinderGeometry(.26, .26, .2, 12).rotateZ(Math.PI / 2), { at: [s * 1.02, top, 0], color: BRASS }); }
  for (const z of [-2.2, -.9, .9, 2.2]) k.strut('timber', [-1.3, .2, z], [1.3, .2, z], .13, w);
  for (const s of [-1, 1]) for (const z of [-2, 2]) k.add('wood', new THREE.CylinderGeometry(.5, .5, .18, 16).rotateZ(Math.PI / 2), { at: [s * 1.45, .46, z], color: '#6f5236' });
  // The arm: down and waiting, up after a throw, or in two pieces.
  const a = stage === 'loading' ? -1.15 : .5, tip = [0, top - Math.sin(a) * 4.6, Math.cos(a) * 4.6], butt = [0, top + Math.sin(a) * 1.7, -Math.cos(a) * 1.7];
  if (stage === 'broken') { k.strut('timber', [0, top, 0], [0, top - .9, 1.7], .17, { ...w, r2: .15 }); k.strut('timber', [.8, .35, 1], [1.9, .3, 4.3], .14, { ...w, r2: .08 }); k.strut('timber', [0, top, 0], [0, top - .6, -1.6], .18, w); }
  else { k.strut('timber', butt, tip, .2, { ...w, r2: .1 }); k.cord(tip, [0, Math.max(.3, tip[1] - 1.5), tip[2] - 1.1], .2, { r: .03 }); k.sheet((u, v) => [(u - .5) * .6, Math.max(.22, tip[1] - 1.55) - Math.sin(u * Math.PI) * .12, tip[2] - 1.1 + (v - .5) * .5], .6, .5, { color: '#7c5f40' }); }
  const b = stage === 'broken' ? [0, 1.3, -1.6] : [butt[0], Math.max(.9, butt[1] - .9), butt[2]];
  k.block('wood', [1.3, 1.05, 1.1], { at: [b[0], b[1] - .55, b[2]], color: '#77583a' }); k.block('metal', [1.36, .12, 1.16], { at: [b[0], b[1] - .2, b[2]], color: IRON }); rubble(k, 0, 0, 0);
  for (const s of [-1, 1]) k.cord([s * .5, b[1] + .5, b[2]], [s * .12, stage === 'broken' ? top - .6 : butt[1], butt[2]], .02, { r: .035 });
  gear(k, .55, [1.3, 1.2, .5], [0, Math.PI / 2, 0], 12, .11);
  return k.build();
}
function storeModel(kind, n, detail) {
  const k = new Kit(21 + n, detail);
  for (const x of [-1, 1]) k.strut('timber', [x * 1.3, .1, -.8], [x * 1.3, .1, .8], .1, { color: WOOD });
  for (let i = 0; i < 5; i++) k.plank({ len: 3, w: .32, h: .07, color: WOOD, at: [0, .18, -.7 + i * .35] });
  for (let i = 0; i < n; i++) {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2, c = [4, 3, 2][row], j = i - [0, 4, 7][row];
    if (kind === 'stone') k.add('ashlar', new THREE.IcosahedronGeometry(.34, detail > .7 ? 2 : 1), { at: [(j - (c - 1) / 2) * .7, .58 + row * .55, 0], rot: [i, i * 2, 0], color: '#b9b0a0', shade: () => .8 + k.rnd() * .25 });
    else k.log({ r: .17, len: 2.2, rot: [0, Math.PI / 2, Math.PI / 2], at: [(j - (c - 1) / 2) * .46 , .44 + row * .31, 1.1], color: '#8a6c4c', knots: 1 });
  }
  return k.build();
}
function cartModel(n, detail) {
  const k = new Kit(41, detail);
  for (let i = 0; i < 5; i++) k.plank({ len: 2.5, w: .3, h: .06, color: WOOD, at: [0, .78, -.6 + i * .3] });
  for (const s of [-1, 1]) { k.plank({ len: 2.5, w: .06, h: .34, color: '#9a7448', at: [0, .84, s * .74] }); k.add('wood', new THREE.TorusGeometry(.56, .07, 6, 20), { at: [-.35, .6, s * .92], color: '#6f5236' }); for (let i = 0; i < 4; i++) k.add('timber', new THREE.BoxGeometry(1.06, .06, .06), { at: [-.35, .6, s * .92], rot: [0, 0, i * Math.PI / 4], color: '#7d6040' }); k.strut('timber', [1, .78, s * .5], [2.9, .32, s * .42], .06, { color: WOOD }); }
  k.strut('timber', [-.35, .6, -1], [-.35, .6, 1], .07, { color: WOOD });
  const load = Math.min(6, Math.ceil(n / 2)); for (let i = 0; i < load; i++) { const x = -.8 + (i % 3) * .78, z = i % 2 ? .28 : -.3, y = .86 + (i > 2 ? .5 : 0); if (i % 2) k.block('wood', [.66, .48, .56], { at: [x, y, z], color: '#a07a4c', knock: .02 }); else k.turned('cloth', [[.3, y], [.36, y + .2], [.28, y + .44], [.1, y + .54], [.14, y + .6]], { at: [x, 0, z], color: '#b9a279' }); }
  return k.build();
}
/** A mast with a cloth on it. cut: 'swallow' | 'square' | 'point'; null is a bare mast. */
function mastModel(h, colour, trim, cut, detail, { foot = true, w = 1.5, drop = 2.3 } = {}) {
  const k = new Kit(91, detail);
  if (foot) rubbleRing(k, .75, 7); k.strut('timber', [0, -.2, 0], [0, h, 0], .09, { color: '#6d4f31', r2: .06 }); k.add('metal', new THREE.SphereGeometry(.13, 10, 8), { at: [0, h + .08, 0], color: BRASS });
  if (!cut) return k.build();
  k.strut('timber', [-.1, h - .3, .09], [w + .1, h - .3, .09], .04, { color: '#6d4f31' });
  const edge = (u) => (cut === 'swallow' ? 1 - .3 * (1 - Math.abs(u * 2 - 1)) : cut === 'point' ? .62 + .38 * (1 - Math.abs(u * 2 - 1)) : 1);
  const hang = (u0, u1, v0, z, c) => k.sheet((u, v) => { const x = u0 + (u1 - u0) * u, y = (v0 + (1 - v0) * v) * edge(x); return [x * w, h - .34 - y * drop, .1 + z + Math.sin(x * 5 + y * 4) * .05 * y]; }, w, drop, { color: c, nu: 12, nv: 10 });
  hang(0, 1, 0, 0, colour); hang(.12, .88, .1, .012, trim); hang(.2, .8, .16, .024, colour); hang(.43, .57, .2, .036, trim);
  return k.build();
}
const rubbleRing = (k, r, n) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, s = .26 + k.rnd() * .18; k.block('ashlar', [s * 1.3, s * .8, s], { at: [Math.cos(a) * r * (.6 + k.rnd() * .5), -.06, Math.sin(a) * r * (.6 + k.rnd() * .5)], rot: [0, k.rnd() * TAU, 0], color: STONE, knock: .07 }); } };
function cairnModel(tall, detail) { // the posts of the two open grounds: a dry-laid cairn with a shelf for the lantern
  const k = new Kit(33, detail); let y = -.3; const rows = tall ? 7 : 5;
  for (let r = 0; r < rows; r++) { const R = 1.5 - r * .17, n = Math.max(4, Math.round(R * 6)); for (let i = 0; i < n; i++) { const a = (i + (r % 2) / 2) / n * TAU; k.block('ashlar', [TAU * R / n * .98, .4, .7], { at: [Math.sin(a) * (R - .3), y, Math.cos(a) * (R - .3)], rot: [(k.rnd() - .5) * .06, a, (k.rnd() - .5) * .06], color: STONE, knock: .1, shade: () => .74 + k.rnd() * .32 }); } y += .4; }
  k.add('ashlar', new THREE.CylinderGeometry(.62, .7, .22, 10), { at: [0, y + .1, 0], color: STONE });
  return k.build();
}
function ringModel(r, detail) { // the edge of a post, in set stones
  const k = new Kit(35, detail), n = Math.round(r * (detail > .7 ? 4 : 2.6)); for (let i = 0; i < n; i++) { const a = i / n * TAU; k.block('ashlar', [.5, .18, .3], { at: [Math.sin(a) * r, 0, Math.cos(a) * r], rot: [0, a, 0], color: STONE, knock: .05, shade: () => .8 + (i % 4 === 0 ? .25 : 0) }); } return k.build();
}
function boardModel(detail) {
  const k = new Kit(51, detail); k.block('ashlar', [2.1, .34, 1.1], { at: [0, -.1, 0], color: STONE, knock: .05 }); k.block('ashlar', [1.6, 2.1, .36], { at: [0, .22, 0], rot: [-.06, 0, 0], color: STONE, knock: .05, shade: old(2.1) });
  for (let i = 0; i < 6; i++) k.block('soil', [.9 + k.rnd() * .3, .04, .02], { at: [0, .75 + i * .22, .2 + (i - 3) * -.014], color: '#2a251d' }); gear(k, .24, [0, 2.02, .16], [0, 0, 0], 10, .06);
  k.strut('timber', [1.5, -.2, 0], [1.5, 2.7, 0], .08, { color: WOOD }); k.strut('timber', [1.5, 2.5, 0], [2.1, 2.5, 0], .05, { color: WOOD }); k.turned('metal', [[.27, 1.95], [.25, 2.05], [.16, 2.25], [.06, 2.36], [0, 2.38]], { at: [2.05, 0, 0], color: BRASS });
  return k.build();
}
function sackModel(detail) { const k = new Kit(71, detail); k.turned('cloth', [[.02, 0], [.24, .04], [.3, .24], [.22, .48], [.08, .56], [.12, .64]], { color: '#b9a279' }); k.cord([-.2, .1, .2], [.2, .5, .2], .02, { r: .02 }); return k.build(); }
const shotModel = (detail) => { const k = new Kit(72, detail); k.add('ashlar', new THREE.IcosahedronGeometry(.42, 2), { color: '#b9b0a0' }); return k.build(); };

// ------------------------------------------------------------------------------------------------ on the field
export function initWarGround(ctx) {
  const ow = ctx.openworld, pool = ow?.pool; if (!pool) return null;
  const low = ctx.quality?.name === 'low', detail = low ? .5 : 1, heightAt = (x, z) => ctx.world.heightAt(x, z), built = new Map(), shown = new Map(), shots = [], loads = new Map(), offs = [];
  const m4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
  const tints = new Map(), tintOf = (g) => { if (!tints.has(g.id)) { const t = realmTint(g.oath); tints.set(g.id, { ...t, ashlar: t.ashlar.clone().lerp(PALE, .7).multiplyScalar(2.1) }); } return tints.get(g.id); }, reduced = () => !!ctx.actors?.orbit?.reducedMotion;

  function raise(g) { // what never changes: walls, towers, paving, camps
    const keys = [], solids = [], tint = tintOf(g), put = (id, model, build, matrix) => { const k = `war:${g.id}:${id}`; pool.place(k, `war:${model}`, build, matrix, tint); keys.push(k); }, c = ctx.collision;
    const camp = (i, far) => { const [rx, rz] = g.rallies[i][far], x = g.x + rx, z = g.z + rz, face = Math.atan2(-rx, -rz), L = SIDE_LOOK[i];
      const at = (a, b) => [x + Math.cos(face) * a + Math.sin(face) * b, z - Math.sin(face) * a + Math.cos(face) * b];
      const [mx, mz] = at(far ? 0 : 3.4, far ? -2 : -4); put(`flag${i}${far}`, `mast:${i}`, () => mastModel(5.4, L.color, '#e9dcc0', L.cut, detail), m4(mx, heightAt(mx, mz), mz, face));
      if (far) return;
      for (const [j, a, b] of [[0, -8.6, -1.5], [1, 9, 0]]) { const [tx, tz] = at(a, b), ty = heightAt(tx, tz); if (c) solids.push(c.addCircle(tx, tz, 1.5, ty - 1, ty + 2.4)); // on the flanks: behind the fighters it stood in front of every camera
        pool.place(`war:${g.id}:tent${i}${j}`, `camp:shelter:${g.oath}`, () => campModel('shelter', g.oath, detail), m4(tx, heightAt(tx, tz), tz, face + (j ? -.5 : .3), 1.25), tint); keys.push(`war:${g.id}:tent${i}${j}`); }
      for (let s = 0; s < 9; s++) { const a = -1.15 + s / 8 * 2.3, [sx, sz] = at(Math.sin(a) * -9.5, -Math.cos(a) * 9.5); put(`stake${i}${s}`, 'stakes', () => { const k = new Kit(81, detail); for (let q = 0; q < 5; q++) k.strut('timber', [-1.1 + q * .55, -.3, .25], [-1.1 + q * .55 + (k.rnd() - .5) * .2, 1.5 + k.rnd() * .3, -.3], .08, { color: WOOD, r2: .015 }); k.strut('timber', [-1.4, .7, .02], [1.4, .76, .02], .06, { color: WOOD }); return k.build(); }, m4(sx, heightAt(sx, sz), sz, Math.atan2(sx - x, sz - z))); } };
    g.rallies.forEach((_, i) => { camp(i, 0); camp(i, 1); });
    if (g.heart) {
      const hx = g.x + g.heart.x, hz = g.z + g.heart.z;
      for (const w of WALLS[g.id]) {
        const x = (w.ax + w.bx) / 2, z = (w.az + w.bz) / 2, len = Math.hypot(w.bx - w.ax, w.bz - w.az), y = heightAt(x, z);
        if (w.kind === 'stone') { put(w.id, `wall:${len.toFixed(1)}`, () => wallModel(len, len > 12, detail), m4(x, y, z, w.turn)); if (c) solids.push(c.addBox(x, z, len / 2, .72, w.turn, y - 3, y + 7)); }
        else if (w.kind === 'sally') put(w.id, 'sally', () => gateModel('sally', 'open', detail), m4(x, y, z, w.turn));
      }
      const R = 24 / Math.cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, x = hx + Math.sin(a) * R, z = hz + Math.cos(a) * R, y = heightAt(x, z); put(`t${i}`, 'tower', () => towerModel(detail), m4(x, y, z, a + Math.PI / 8)); if (c) solids.push(c.addCircle(x, z, 2.1, y - 3, y + 9)); }
      put('glass', 'hourglass', () => hourglassModel(detail), m4(hx, heightAt(hx, hz) + .05, hz)); if (c) solids.push(c.addCircle(hx, hz, 2.5, heightAt(hx, hz) - 2, heightAt(hx, hz) + 7));
      put('floor', `floor:${g.id}`, () => { const k = new Kit(5, 1); k.sheet((u, v) => { const r = .5 + u * 23.2, a = -v * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, heightAt(hx + x, hz + z) + .09, z]; }, 1, 1, { key: 'ashlar', nu: low ? 14 : 22, nv: low ? 40 : 64, color: '#b5aa95', shade: (x, y, z) => .84 + .1 * Math.sin(Math.hypot(x, z) * 1.35) + .05 * Math.sin(Math.atan2(x, z) * 16) }); const out = k.build(); for (const { geometry: q } of out) { const p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); } return out; }, m4(hx, 0, hz));
      put('ring', `ring:${g.heart.r}`, () => ringModel(g.heart.r, detail), m4(hx, heightAt(hx, hz) + .1, hz));
    } else for (const n of g.nodes) { const x = g.x + n.x, z = g.z + n.z, y = heightAt(x, z); put(`n:${n.id}`, `cairn:${n.id === 'high'}`, () => cairnModel(n.id === 'high', detail), m4(x, y, z)); put(`r:${n.id}`, 'ring:7', () => ringModel(7, detail), m4(x, y - .02, z)); if (c) solids.push(c.addCircle(x, z, 1.35, y - 2, y + 2.4)); }
    built.set(g.id, { keys, solids, doors: new Map() });
  }
  function raze(g) { const b = built.get(g.id); for (const k of b.keys) pool.remove(k); for (const s of b.solids) ctx.collision?.remove(s); for (const s of b.doors.values()) ctx.collision?.remove(s); built.delete(g.id); }

  /** What the realm says about one thing, put on the ground. */
  function stand(e, g) {
    const sig = [e.sub, e.stage, e.side, e.hp, e.n, e.colours, e.holder].join('|'), key = `war:${e.id}`; if (shown.get(e.id)?.sig === sig) return;
    const y = heightAt(e.x, e.z), tint = tintOf(g), keys = new Set(), put = (k, model, build, matrix) => { pool.place(`${key}:${k}`, `war:${model}`, build, matrix, tint); keys.add(`${key}:${k}`); };
    if (e.sub === 'gate' || e.sub === 'wall') put('a', `${e.sub}:${e.stage}`, () => gateModel(e.sub, e.stage, detail), m4(e.x, y, e.z, e.ry));
    else if (e.sub === 'heart') put('a', `sand:${Math.round(e.hp / 10)}`, () => sandModel(Math.round(e.hp / 10), detail), m4(e.x, y + .05, e.z));
    else if (e.sub === 'engine') put('a', `treb:${e.stage}`, () => trebuchetModel(e.stage, detail), m4(e.x, y, e.z, Math.PI + .2));
    else if (e.sub === 'store') put('a', `store:${e.side}:${e.n}`, () => storeModel(e.side ? 'timber' : 'stone', e.n, detail), m4(e.x, y, e.z));
    else if (e.sub === 'depot') put('a', `cart:${Math.ceil(e.n / 2)}`, () => cartModel(e.n, detail), m4(e.x, y, e.z, e.x > g.x ? 2.6 : .5));
    else if (e.sub === 'board') put('a', 'board', () => boardModel(detail), m4(e.x, y, e.z, e.ry || .4));
    else if (e.sub === 'banner') { const o = OATH_BY_ID[e.colours]; put('a', `lease:${e.colours ?? ''}`, () => mastModel(9.5, o?.palette.primary ?? '#555555', o?.accent ?? '#dddddd', o ? 'swallow' : null, detail, { w: 2.3, drop: 4.2 }), m4(e.x, y, e.z)); }
    else if (e.sub === 'node') { // whoever takes it raises their cloth over the stones
      const s = e.side ?? null, L = s == null ? null : SIDE_LOOK[s], top = e.id.endsWith('-high') ? 2.5 : 1.7; put('a', `post:${s}`, () => mastModel(4.2, L?.color ?? '#777777', '#e9dcc0', L?.cut ?? null, detail, { foot: false }), m4(e.x, y + top, e.z, 0));
      if (e.who != null && e.hp > 0) put('b', `taking:${e.who}`, () => mastModel(2, SIDE_LOOK[e.who].color, '#e9dcc0', SIDE_LOOK[e.who].cut, detail, { foot: false, w: .9, drop: 1.2 }), m4(e.x + 1.6, y, e.z + 1.1, .5)); }
    for (const k of shown.get(e.id)?.keys ?? []) if (!keys.has(k)) pool.remove(k);
    const solid = shown.get(e.id)?.solid ?? (e.sub === 'depot' ? ctx.collision?.addCircle(e.x, e.z, 1.5, y - 1, y + 1.6) : null); // nobody stands in the cart they load from
    shown.set(e.id, { sig, keys, solid });
  }
  /** Doors are shut only for those who are in the match. */
  function doors(g) {
    const b = built.get(g.id), you = ctx.net?.you?.wars?.match, mine = you?.f === g.id && !you.over ? you : null;
    for (const w of WALLS[g.id]) {
      if (w.kind === 'stone') continue;
      const e = ow.get(`war-${g.id}-${w.kind}`), shut = !!mine && (w.kind === 'sally' ? mine.side === 0 : e?.stage === 'intact' || e?.stage === 'damaged'), has = b.doors.get(w.id);
      if (shut && !has && ctx.collision) { const x = (w.ax + w.bx) / 2, z = (w.az + w.bz) / 2, y = heightAt(x, z); b.doors.set(w.id, ctx.collision.addBox(x, z, Math.hypot(w.bx - w.ax, w.bz - w.az) / 2, .6, w.turn, y - 3, y + 7)); }
      else if (!shut && has) { ctx.collision.remove(has); b.doors.delete(w.id); }
    }
  }
  function sweep() {
    const p = ctx.actors?.player?.position ?? ctx.camera.position, here = new Set();
    for (const g of GROUNDS) { const d = Math.hypot(p.x - g.x, p.z - g.z), up = built.has(g.id); if (!up && d < BUILD) raise(g); else if (up && d > DROP) raze(g); if (built.has(g.id) && WALLS[g.id].length) doors(g); }
    ow.forEach((e) => { if (e.obj !== 'war') return; const g = GROUND_BY_ID[e.f]; if (!g) return; here.add(e.id); stand(e, g); });
    for (const [id, s] of shown) if (!here.has(id)) { for (const k of s.keys) pool.remove(k); if (s.solid) ctx.collision.remove(s.solid); shown.delete(id); }
  }
  const at = new THREE.Vector3(), q = new THREE.Quaternion();
  function carry() {
    if (!built.size && !loads.size) return; // a load is seen on the one who carries it, by both sides
    for (const [id, e] of ctx.net?.entities ?? []) {
      const on = typeof e.mw === 'string' && e.mw.endsWith('+'), a = on ? ctx.actors?.get?.(id) ?? (ctx.net.selfId === id ? ctx.actors.player : null) : null;
      if (!a?.position) { if (loads.has(id)) { pool.remove(`war:load:${id}`); loads.delete(id); } continue; }
      let m = loads.get(id); if (!m) loads.set(id, m = new THREE.Matrix4());
      const ry = a.root?.rotation.y ?? 0; q.setFromAxisAngle(UP, ry); m.makeRotationFromQuaternion(q).setPosition(at.set(a.position.x - Math.sin(ry) * .3, a.position.y + .95, a.position.z - Math.cos(ry) * .3));
      pool.place(`war:load:${id}`, 'war:sack', () => sackModel(detail), m);
    }
    for (const id of loads.keys()) if (!ctx.net.entities.has(id)) { pool.remove(`war:load:${id}`); loads.delete(id); }
  }
  offs.push(ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload; if (e?.type !== 'war') return;
    const p = ctx.actors?.player?.position, near = (x, z) => p && Math.hypot(x - p.x, z - p.z) < 120, hear = (kind, where, big) => near(where.x, where.z) && ctx.ui?.audio?.impact?.(kind, where, big);
    if (e.op === 'shot') { const y = (v) => heightAt(v[0], v[1]); if (shots.length < 4) shots.push({ t: 0, ms: e.ms, a: new THREE.Vector3(e.from[0], y(e.from) + 6, e.from[1]), b: new THREE.Vector3(e.to[0], y(e.to) + 1.6, e.to[1]), id: `war:shot:${shots.length}:${Math.round(e.from[0])}`, m: new THREE.Matrix4() }); hear('earth', { x: e.from[0], y: y(e.from), z: e.from[1] }, false); }
    else if (e.op === 'land' || e.op === 'breach' || e.op === 'hit') {
      const w = e.to ?? (() => { const d = ow.get(`war-${e.f}-${e.piece}`); return d ? [d.x, d.z] : null; })(); if (!w) return;
      const where = { x: w[0], y: heightAt(w[0], w[1]) + 1, z: w[1] }, big = e.op === 'breach'; if (!near(where.x, where.z)) return;
      for (let i = 0; i < (big ? 3 : 1); i++) ow.wreckage?.burst({ x: where.x + (i - 1) * (big ? 2 : 0), y: where.y, z: where.z }, e.piece === 'gate' ? 'crates' : 'shrine', GROUND_BY_ID[e.f].oath, big ? 1 : .6, null); ow.chips?.burst(where, '#b8ab94', low ? 14 : 28); hear('earth', where, true);
    }
  }));
  let clock = 1;
  const offUpdate = ctx.addUpdate((dt) => {
    if ((clock += dt) > .25) { clock = 0; sweep(); }
    carry();
    for (let i = shots.length; i--;) { const s = shots[i], t = Math.min(1, (s.t += dt * 1000) / s.ms), flat = reduced() ? 8 : 20; at.lerpVectors(s.a, s.b, t); at.y += 4 * flat * t * (1 - t); s.m.makeRotationX(s.t * .006).setPosition(at); if (t >= 1) { pool.remove(s.id); shots.splice(i, 1); } else pool.place(s.id, 'war:shot', () => shotModel(detail), s.m); }
  }, 46);
  return { stats: () => ({ built: [...built.keys()], shown: shown.size }), dispose() { offUpdate?.(); for (const off of offs) off?.(); for (const g of GROUNDS) if (built.has(g.id)) raze(g); for (const s of shown.values()) { for (const k of s.keys) pool.remove(k); if (s.solid) ctx.collision.remove(s.solid); } shown.clear(); } };
}
