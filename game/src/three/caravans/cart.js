// The covenant cart: a two-wheeled pack wagon with its load under a cloth in the sender's colour, shaped from the open
// world's joiner's kit. Origin on the ground under the axle, +z ahead.
import * as THREE from 'three';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { Kit } from '../openworld/kit.js';
import { crate, jar, look } from '../openworld/property.js';

const TAU = Math.PI * 2, IRON = '#5f6165';
export const WHEEL = { r: .62, x: .88 }, BEAST = 2.75; // m ahead of the axle that the beast's middle walks
export function wheelModel(oath, detail) {
  const k = new Kit(31, detail), L = look(oath), r = WHEEL.r, rim = new THREE.TorusGeometry(r - .05, .05, 7, 26), tyre = new THREE.TorusGeometry(r - .012, .028, 5, 30), turn = [0, Math.PI / 2, 0];
  k.add('wood', rim, { rot: turn, color: L.dark }).add('metal', tyre, { rot: turn, color: IRON }); for (const g of [rim, tyre]) g.dispose();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.strut('wood', [0, Math.cos(a) * .08, Math.sin(a) * .08], [0, Math.cos(a) * (r - .06), Math.sin(a) * (r - .06)], .024, { color: L.wood }); }
  const hub = new THREE.CylinderGeometry(.09, .11, .2, 12); hub.rotateZ(Math.PI / 2); k.add('wood', hub, { color: L.dark }); hub.dispose();
  return k.build();
}
/** half: the long way round, with half a load. */
export function cartModel(oath, half, detail) {
  const k = new Kit(77 + OATH_BY_ID[oath].index, detail), L = look(oath), y = .74, w = 1.34, len = 2.3, strut = (a, b, r, c = L.dark) => k.strut('timber', a, b, r, { color: c });
  const axle = new THREE.CylinderGeometry(.05, .05, 1.9, 10); axle.rotateZ(Math.PI / 2); k.add('metal', axle, { at: [0, WHEEL.r, 0], color: IRON }); axle.dispose();
  for (const q of [-1, 1]) {
    k.block('wood', [.1, .12, len], { at: [q * .5, WHEEL.r + .02, 0], color: L.dark });
    for (let i = 0; i < 3; i++) k.plank({ len, w: .03, h: .15, at: [q * w / 2, y + .05 + i * .165, 0], rot: [0, Math.PI / 2, 0], color: i % 2 ? L.pale : L.wood });
    for (const z of [-1.05, 0, 1.05]) strut([q * (w / 2 + .04), y - .1, z], [q * (w / 2 + .07), y + .68, z], .034);
    strut([q * .46, y, 1], [q * .44, 1.02, 3.35], .038, L.wood); k.cord([q * .44, 1, 3.1], [q * .3, 1.18, 3.05], .03, { r: .02, color: '#5a3a26' });
    strut([q * .52, 1.28, -1.25], [q * .52, 2.05, -1.3], .03);
  }
  for (let i = 0; i < 6; i++) k.plank({ len: w, w: len / 6 - .01, h: .05, at: [0, y, -len / 2 + (i + .5) * len / 6], color: i % 2 ? L.wood : L.pale });
  for (const z of [-len / 2, len / 2]) for (let i = 0; i < 2; i++) k.plank({ len: w, w: .03, h: .2, at: [0, y + .05 + i * .22, z], color: L.wood });
  // The bench, the lamp that swings under the tail, and the load.
  k.plank({ len: w, w: .34, h: .05, at: [0, y + .62, .96], color: L.pale });
  const g = new THREE.TorusGeometry(.33, .05, 7, 20); k.add('cloth', g, { at: [0, 1.15, 3.08], rot: [.18, 0, 0], scale: [1, 1.25, 1], color: L.cloth }); g.dispose();
  crate(k, L, [-.3, y + .05, -.7], [.56, .46, .6], .03); crate(k, L, [.32, y + .05, -.72], [.5, .4, .54], -.04); jar(k, L, [.36, y + .05, -.1], .75, { lid: true });
  if (!half) { crate(k, L, [-.3, y + .05, .02], [.54, .5, .56], -.05); crate(k, L, [.02, y + .5, -.55], [.6, .4, .5], .08); jar(k, L, [.3, y + .05, .42], .7, { tone: .5, lid: true }); }
  const top = half ? .72 : 1.16; k.sheet((u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2, q = Math.max(0, 1 - Math.abs(a) ** 4) * Math.max(0, 1 - Math.abs(b) ** 5); return [a * .7, y + .42 + (top - .42) * q + .025 * Math.sin(u * 19 + v * 7), -.52 + b * (half ? .5 : .68) ]; }, 1.5, 1.6, { color: L.cloth, nu: 18, nv: 14 });
  for (const z of half ? [-.5] : [-.85, -.2]) k.cord([-.72, y + .4, z], [.72, y + .4, z], -(top - .2) * 1.15, { r: .016 });
  k.sheet((u, v) => [(u - .5) * .5, 2.02 - v * .55 * (1 - .3 * Math.abs(u * 2 - 1)), -1.31 + .03 * Math.sin(u * 9)], .5, .55, { color: L.cloth, nu: 8, nv: 6 }); k.pole([-.55, 2.03, -1.3], [.55, 2.03, -1.3], .022);
  k.turned('metal', [[.001, 0], [.07, 0], [.07, .02], [.05, .03]], { at: [0, .42, -1.25], color: IRON }).turned('metal', [[.05, .17], [.085, .18], [.03, .25], [.001, .26]], { at: [0, .42, -1.25], color: IRON }).turned('glow', [[.001, 0], [.03, .03], [.02, .1], [.001, .13]], { at: [0, .45, -1.25], color: '#ffb45a' }); k.cord([0, .68, -1.25], [0, y, -1.2], 0, { r: .008 });
  return k.build();
}
