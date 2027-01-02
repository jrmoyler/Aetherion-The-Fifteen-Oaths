// The public cars (shared/coaches.js): one open car of two kinds, the same at both ends so that it never has to turn. The storm
// relay car carries a copper mast and drags its earth chains; the wound car has a mainspring under glass at each end. Drawn in
// the open world's instanced pool like the carts, and it tells the controller where a rider stands.
import * as THREE from 'three';
import { COACH, COACH_NAME, LINES, coachAt } from '../../../../shared/coaches.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { Kit } from '../openworld/kit.js';
import { look } from '../openworld/property.js';
import { WHEEL, wheelModel } from './cart.js';

const IRON = '#5f6165', COPPER = '#a8683c', BRASS = '#a98a4a', TAU = Math.PI * 2, LEN = 5, WIDE = 1.5, BASE = 1.55;
export function coachModel(kind, oath, detail) {
  const k = new Kit(91 + OATH_BY_ID[oath].index, detail), L = look(oath), y = COACH.floor - .03, metal = kind === 'relay' ? COPPER : BRASS, ring = (r, t, o, n = 26) => { const g = new THREE.TorusGeometry(r, t, 6, n); k.add('metal', g, { color: metal, ...o }); g.dispose(); };
  for (const z of [-BASE, BASE]) { const g = new THREE.CylinderGeometry(.05, .05, 1.9, 10); g.rotateZ(Math.PI / 2); k.add('metal', g, { at: [0, WHEEL.r, z], color: IRON }); g.dispose(); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) k.block('metal', [.07, .025, .9 - i * .24], { at: [q * .58, WHEEL.r + .06 + i * .028, z], color: IRON }); }
  for (const q of [-1, 1]) {
    k.block('wood', [.1, .14, LEN], { at: [q * .58, y - .1, 0], color: L.dark });
    k.plank({ len: LEN - 1.7, w: .36, h: .05, at: [q * .5, y + .46, 0], rot: [0, Math.PI / 2, 0], color: L.pale }); // the benches, back to the rail
    for (const z of [-1.5, 0, 1.5]) k.strut('timber', [q * .5, y, z], [q * .5, y + .44, z], .04, { color: L.dark });
    for (let i = 0; i < 2; i++) k.plank({ len: LEN - 1.5, w: .03, h: .16, at: [q * (WIDE / 2 + .03), y + .62 + i * .2, 0], rot: [0, Math.PI / 2, 0], color: i ? L.pale : L.wood });
    for (const z of [-1.8, 0, 1.8]) k.strut('timber', [q * (WIDE / 2 + .03), y - .1, z], [q * (WIDE / 2 - .02), y + 2.16, z], .038, { color: L.dark });
    k.strut('timber', [q * (WIDE / 2 - .02), y + 2.16, -2.1], [q * (WIDE / 2 - .02), y + 2.16, 2.1], .036, { color: L.wood });
    for (const z of [-2.15, 2.15]) { k.plank({ len: .5, w: .3, h: .045, at: [q * .95, y - .32, z], color: L.wood }); k.strut('metal', [q * .74, y - .06, z], [q * .95, y - .32, z], .018, { color: IRON }); } // the step at each corner
  }
  for (let i = 0; i < 14; i++) k.plank({ len: WIDE, w: LEN / 14 - .012, h: .05, at: [0, y, -LEN / 2 + (i + .5) * LEN / 14], color: i % 3 ? L.wood : L.pale });
  k.sheet((u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2; return [a * .95, y + 2.52 - .36 * a * a - .05 * Math.abs(Math.sin(b * Math.PI * 1.5)) * (1 - a * a), b * 2.25]; }, 2, 4.5, { color: L.cloth, nu: 14, nv: 30 });
  for (const z of [-1.8, 0, 1.8]) { const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 4 - 1; pts.push([a * (WIDE / 2 + .02), y + 2.49 - .36 * a * a, z]); } for (let i = 0; i < 8; i++) k.strut('timber', pts[i], pts[i + 1], .024, { color: L.dark }); }
  for (const e of [-1, 1]) { const z = e * (LEN / 2 - .28);
    k.strut('metal', [.52, y, z], [.5, y + 1.02, z + e * .1], .022, { color: IRON }); k.turned('metal', [[.001, 0], [.045, .02], [.045, .07], [.001, .1]], { at: [.5, y + 1, z + e * .1], color: metal }); // the driver's brake
    k.turned('metal', [[.001, 0], [.08, 0], [.08, .02], [.05, .03]], { at: [-.55, y + 1.5, z + e * .15], color: IRON }).turned('glow', [[.001, 0], [.035, .03], [.025, .11], [.001, .14]], { at: [-.55, y + 1.53, z + e * .15], color: '#ffb45a' }).turned('metal', [[.09, 0], [.04, .07], [.001, .09]], { at: [-.55, y + 1.7, z + e * .15], color: IRON }); k.strut('metal', [-.55, y, z + e * .05], [-.55, y + 1.5, z + e * .15], .02, { color: IRON });
    if (kind === 'spring') {
      for (let i = 0; i < 5; i++) ring(.12 + i * .055, .013, { at: [0, y + .5, z] }); ring(.44, .035, { at: [0, y + .5, z], color: IRON }, 34); ring(.44, .02, { at: [0, y + .5, z + e * .07] }, 34);
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; k.block('metal', [.05, .06, .05], { at: [Math.cos(a) * .48, y + .5 + Math.sin(a) * .48, z], rot: [0, 0, a], color: BRASS }); }
      k.strut('metal', [0, y + .5, z], [0, y + .5, z + e * .3], .035, { color: BRASS }); for (const q of [-1, 1]) ring(.085, .02, { at: [q * .1, y + .5, z + e * .32] }, 16); // the winding key
    } else {
      for (let i = 0; i < 9; i++) ring(.17, .018, { at: [0, y + .1 + i * .07, z], rot: [Math.PI / 2, 0, 0] }, 20); k.strut('metal', [0, y, z], [0, y + .82, z], .07, { color: IRON }); ring(.24, .03, { at: [0, y + .78, z], rot: [Math.PI / 2, 0, 0] });
      for (const q of [-1, 1]) for (let i = 0; i < 7; i++) ring(.045, .012, { at: [q * .3, y - .14 - i * .085, z + e * .05 * i], rot: [0, i % 2 ? Math.PI / 2 : 0, 0], color: IRON }, 10); // earth chains, down to the road
    }
  }
  if (kind === 'relay') { k.strut('metal', [0, y + 2.46, 0], [0, y + 3.5, 0], .03, { color: COPPER }); for (const [r, h] of [[.2, 2.8], [.15, 3.05], [.1, 3.28]]) ring(r, .016, { at: [0, y + h, 0], rot: [Math.PI / 2, 0, 0] }, 18); k.turned('metal', [[.001, 0], [.07, .05], [.07, .1], [.001, .2]], { at: [0, y + 3.46, 0], color: COPPER }); }
  return k.build();
}

export function initCoaches(ctx, { closed, now }) {
  const far = ctx.quality?.name === 'low' ? 110 : 190, cars = LINES.map((line) => ({ line, at: {}, on: false, roll: 0, m: 0, mats: Array.from({ length: 6 }, () => new THREE.Matrix4()) })), B = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), AX = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0), wide = new THREE.Vector3(3, 1, 6.6), rider = { x: 0, y: 0, z: 0, yaw: 0 };
  const pool = () => ctx.openworld?.pool, high = (x, z) => ctx.world.heightAt(x, z), KEYS = ['body', 'w0', 'w1', 'w2', 'w3', 'shade'], town = (o) => OATH_BY_ID[o].name.replace(/^The /, 'the ');
  function hide(c) { if (!c.on) return; c.on = false; for (const k of KEYS) pool()?.remove(`coach-${c.line.n}:${k}`); }
  /** The floor rides on four wheels: as steep as the road between the axles, and leaning with it, so that no wheel hangs. */
  function floor(c) { const { ux, uz } = c.line, a = high(c.at.x + ux * BASE, c.at.z + uz * BASE), b = high(c.at.x - ux * BASE, c.at.z - uz * BASE), side = high(c.at.x + uz * WHEEL.x, c.at.z - ux * WHEEL.x) - high(c.at.x - uz * WHEEL.x, c.at.z + ux * WHEEL.x); c.y = (a + b) / 2; c.tip = -Math.atan2(a - b, BASE * 2); c.lean = Math.atan2(side, WHEEL.x * 2); }
  function pose(c) {
    const own = pool(), { line, at } = c, id = `coach-${line.n}`; c.roll += (at.m - c.m) / WHEEL.r; c.m = at.m; floor(c);
    c.mats[0].compose(P.set(at.x, c.y, at.z), Q.setFromEuler(E.set(c.tip, line.yaw, c.lean)), one); T.setFromAxisAngle(AX, c.roll);
    for (let i = 0; i < 4; i++) c.mats[i + 1].multiplyMatrices(c.mats[0], B.compose(P.set(i % 2 ? WHEEL.x : -WHEEL.x, WHEEL.r, i < 2 ? BASE : -BASE), T, one));
    c.mats[5].compose(P.set(at.x, c.y + .04, at.z), T.setFromAxisAngle(UP, line.yaw), wide);
    if (!c.on) {
      const d = ctx.openworld.detail, oath = line.a; c.on = true; own.place(`${id}:body`, `coach:${line.kind}:${oath}`, () => coachModel(line.kind, oath, d), c.mats[0]);
      for (let i = 0; i < 4; i++) own.place(`${id}:w${i}`, `wheel:${oath}`, () => wheelModel(oath, d), c.mats[i + 1]); own.place(`${id}:shade`, 'contact', ctx.openworld.disc, c.mats[5]);
    }
    for (const k of KEYS) { const e = own.entries.get(`${id}:${k}`); if (e) own.models.get(e.name).dirty = true; }
  }
  const draw = () => { const p = ctx.actors?.player?.position; if (!p || !pool()) return; const t = now(), list = closed(); for (const c of cars) { coachAt(c.line, t, list, c.at); if (Math.hypot(c.at.x - p.x, c.at.z - p.z) < far) { if (!c.on) c.m = c.at.m; else if (c.at.m === c.m) continue; pose(c); } else hide(c); } };
  const off = ctx.addUpdate(draw, 46), riding = () => cars[ctx.net?.you?.coach?.line ?? -1] ?? null;
  return {
    cars,
    /** Where a rider stands now, or null: the controller follows it. */
    seat() { const c = riding(); if (!c) return null; coachAt(c.line, now(), closed(), c.at); floor(c); rider.x = c.at.x; rider.z = c.at.z; rider.y = c.y + COACH.floor; rider.yaw = c.line.yaw + (c.at.back ? Math.PI : 0); rider.to = c.at.to; return rider; },
    action(p) {
      const on = riding(); if (on) return { id: `coach-${on.line.n}`, d: -1, label: on.at.moving ? `Step off (${Math.ceil(on.at.left / 1000)} s to ${town(on.at.to)})` : `Step off (leaves in ${Math.ceil(on.at.wait / 1000)} s)` };
      for (const c of cars) if (c.on && !c.at.moving) { const d = Math.hypot(c.at.x - p.x, c.at.z - p.z); if (d < COACH.reach) return { id: `coach-${c.line.n}`, d: d - 2, label: c.at.shut ? `The ${COACH_NAME[c.line.kind]}: the road is broken` : `Board for ${town(c.at.to)}, ${COACH.fare} gold` }; } return null;
    },
    /** The road book's line for a realm: which cars stop here, and when the next one goes. */
    lineOf(oath) { const t = now(), out = []; for (const c of cars) { if (c.line.a !== oath && c.line.b !== oath) continue; const a = coachAt(c.line, t, closed(), {}), other = c.line.a === oath ? c.line.b : c.line.a, here = (a.back ? c.line.b : c.line.a) === oath, s = here && a.wait > 0 ? a.wait : a.left + COACH.stand + (here ? c.line.half : 0); out.push(a.shut ? `The ${COACH_NAME[c.line.kind]} to ${town(other)} waits for the road to be mended.` : `The ${COACH_NAME[c.line.kind]} to ${town(other)} leaves in ${Math.max(1, Math.round(s / 60000))} min from the first rise of that road, ${COACH.fare} gold.`); } return out.join(' '); },
    dispose() { for (const c of cars) hide(c); off?.(); },
  };
}
