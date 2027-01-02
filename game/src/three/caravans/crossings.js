// The boats, the cable lift and the ballast platform of shared/coaches.js, and what stands at their landings. Each vessel is the
// same at both ends, so that it never has to turn. Origin: on the floor for a cabin or the platform, on the water for a boat.
import * as THREE from 'three';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { LINES, wayAt } from '../../../../shared/coaches.js';
import { Kit } from '../openworld/kit.js';
import { look } from '../openworld/property.js';

const IRON = '#5f6165', BRASS = '#a98a4a', TAU = Math.PI * 2, CABLE = 3.05; // m from a cabin's floor to the rope
const SIZE = { sea: [9, 2.9, .85], inlet: [7.5, 2.6, .7], punt: [8, 2, .5] }; // length, beam, side above the water
const ring = (k, r, t, o, n = 28) => { const g = new THREE.TorusGeometry(r, t, 6, n); k.add('metal', g, { color: BRASS, ...o }); g.dispose(); };
function lamp(k, x, y, z) { k.turned('metal', [[.001, 0], [.09, 0], [.09, .02], [.05, .04]], { at: [x, y, z], color: IRON }).turned('glow', [[.001, 0], [.05, .03], [.04, .16], [.001, .2]], { at: [x, y + .04, z], color: '#ffb45a' }).turned('metal', [[.07, 0], [.05, .05], [.001, .09]], { at: [x, y + .24, z], color: IRON }); }

function boat(k, kind, L) {
  const [len, beam, side] = SIZE[kind], floor = .55, H = len / 2, flat = kind === 'punt', half = (v) => beam / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), flat ? 6 : 3)), .5) * (flat ? .86 + .14 * (1 - v * v) : 1), rise = (v) => side + (flat ? .22 : .5) * v ** 4, deep = flat ? .3 : .6;
  // The hull, both faces: from the rail down round the turn of the bilge and up the other side.
  for (const inside of [0, 1]) k.sheet((u, v) => { const z = (v - .5) * 2, a = (u - .5) * 2 * (inside ? -1 : 1), w = half(z) - inside * .05, s = Math.abs(a), y = rise(z) - (rise(z) + deep * (1 - z ** 4)) * (1 - Math.pow(s, flat ? 5 : 2.6)); return [Math.sign(a) * w * Math.min(1, Math.pow(s, .6) * 1.02), y + inside * .05, z * H]; }, beam * 1.5, len, { key: 'wood', color: inside ? L.wood : L.dark, nu: 18, nv: 30, shade: (x, y) => .72 + .3 * Math.min(1, Math.max(0, (y + .2) * 1.6)) });
  for (const q of [-1, 1]) for (let i = 0; i < 18; i++) { const a = -1 + i / 9, b = a + 1 / 9; k.strut('timber', [q * half(a), rise(a), a * H], [q * half(b), rise(b), b * H], .045, { color: L.pale }); if (kind === 'sea') k.strut('timber', [q * half(a) * 1.01, rise(a) - .26, a * H], [q * half(b) * 1.01, rise(b) - .26, b * H], .03, { color: L.wood }); }
  const boards = Math.round(len * 3); for (let i = 1; i < boards - 1; i++) { const z = -1 + (i + .5) * 2 / boards, w = half(z) * 2 - .2; if (w > .4) k.plank({ len: w, w: len / boards - .012, h: .045, at: [0, floor - .05, z * H], color: i % 3 ? L.wood : L.pale }); }
  for (const z of flat ? [-.55, 0, .55] : [-.6, -.3, .3, .6]) for (const q of [-1, 1]) { const x = half(z) - .32; k.plank({ len: 1.25, w: .34, h: .05, at: [q * x, floor + .4, z * H], rot: [0, Math.PI / 2, 0], color: L.pale }); for (const e of [-.5, .5]) k.strut('timber', [q * x, floor - .02, z * H + e], [q * x, floor + .4, z * H + e], .035, { color: L.dark }); }
  for (const e of [-1, 1]) { const z = e * H; k.strut('timber', [0, -.1, z * .985], [0, rise(1) + .5, z * 1.02], .07, { color: L.dark }); lamp(k, 0, rise(1) + .5, z * 1.02); k.lash([0, rise(1) + .2, z * 1.005], .09); }
  if (kind === 'sea') { // one mast amidships, the sail brailed to a long yard, and stays to the rails
    k.strut('timber', [0, floor, 0], [0, 6.4, 0], .085, { color: L.wood }); k.strut('timber', [0, 5.5, -2.7], [0, 5.5, 2.7], .055, { color: L.wood }); ring(k, .12, .025, { at: [0, 5.5, 0], rot: [Math.PI / 2, 0, 0], color: IRON }, 14);
    k.sheet((u, v) => { const a = (v - .5) * 2, t = u * (2.5 - .5 * a * a); return [Math.sin(u * Math.PI) * .42 * (1 - a * a), 5.46 - t, a * 2.6]; }, 2.5, 5.2, { color: L.cloth, nu: 12, nv: 24 });
    for (const q of [-1, 1]) for (const z of [-1.6, 1.6]) k.cord([0, 6.2, 0], [q * (half(z / H) - .03), rise(z / H), z], .05, { r: .016 }); for (const e of [-1, 1]) k.cord([0, 6.3, 0], [0, rise(1) + .4, e * H], .12, { r: .016 });
  } else if (kind === 'inlet') { // the rope it is hauled along runs through two blocks on the rail
    for (const z of [-2.2, 2.2]) { k.strut('timber', [half(z / H) + .02, side - .2, z], [half(z / H) + .02, side + .75, z], .05, { color: L.dark }); ring(k, .13, .035, { at: [half(z / H) + .02, side + .78, z], color: IRON }, 18); }
    k.cord([half(.6) + .02, side + .78, -2.2], [half(.6) + .02, side + .78, 2.2], .1, { r: .02 });
    for (const z of [-1.5, 1.5]) for (const q of [-1, 1]) k.strut('timber', [q * half(z / H) * .96, side, z], [q * half(z / H) * .9, 2.65, z], .04, { color: L.dark }); k.sheet((u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2; return [a * 1.25, 2.95 - .32 * a * a, b * 1.85]; }, 2.5, 3.7, { color: L.cloth, nu: 12, nv: 14 });
  } else { // the long pole, and a hood of reed cloth on hoops over the middle
    k.pole([.35, floor + .08, -3.3], [.42, floor + .2, 3.2], .032); for (const z of [-1.2, 0, 1.2]) for (let i = 0; i < 10; i++) { const p = (j) => { const a = j / 10 * Math.PI; return [Math.cos(a) * .96, side + Math.sin(a) * 1.75, z]; }; k.strut('timber', p(i), p(i + 1), .026, { color: L.dark }); }
    k.sheet((u, v) => { const a = (.12 + u * .76) * Math.PI; return [Math.cos(a) * .98, side + .02 + Math.sin(a) * 1.78, (v - .5) * 2.7]; }, 2.4, 2.7, { color: L.cloth, nu: 18, nv: 10 });
  }
}
function cabin(k, L) {
  const w = 1, l = 1.35; for (let i = 0; i < 9; i++) k.plank({ len: w * 2, w: l * 2 / 9 - .01, h: .05, at: [0, -.05, -l + (i + .5) * l * 2 / 9], color: i % 2 ? L.wood : L.pale });
  for (const q of [-1, 1]) { k.block('wood', [.1, .12, l * 2], { at: [q * .7, -.17, 0], color: L.dark }); for (const z of [-l, l]) k.strut('timber', [q * w, -.05, z], [q * w, 2.3, z], .05, { color: L.dark }); k.strut('timber', [q * w, 2.3, -l], [q * w, 2.3, l], .045, { color: L.wood }); for (const y of [.35, .68, 1]) k.plank({ len: l * 2, w: .03, h: .13, at: [q * w, y, 0], rot: [0, Math.PI / 2, 0], color: y > .9 ? L.pale : L.wood }); k.plank({ len: l * 1.7, w: .34, h: .05, at: [q * .78, .42, 0], rot: [0, Math.PI / 2, 0], color: L.pale }); }
  for (const z of [-l, l]) { k.strut('timber', [-w, 2.3, z], [w, 2.3, z], .045, { color: L.wood }); for (const q of [-1, 1]) k.plank({ len: .55, w: .03, h: .13, at: [q * .73, 1, z], color: L.pale }); k.cord([-.46, 1.02, z], [.46, 1.02, z], .12, { r: .018 }); }
  k.sheet((u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2; return [a * 1.12, 2.68 - .34 * a * a, b * 1.5]; }, 2.3, 3, { color: L.cloth, nu: 12, nv: 10 });
  // The hanger: two iron arms from the corner posts up to a pair of grooved wheels on the rope.
  for (const z of [-.5, .5]) { k.strut('metal', [0, 2.3, z], [0, CABLE, z], .035, { color: IRON }); ring(k, .15, .04, { at: [0, CABLE + .14, z], rot: [0, Math.PI / 2, 0], color: BRASS }, 20); } k.strut('metal', [-w, 2.3, -.5], [w, 2.3, -.5], .035, { color: IRON }); k.strut('metal', [-w, 2.3, .5], [w, 2.3, .5], .035, { color: IRON }); lamp(k, .6, 1.95, 0);
}
function platform(k, L) {
  const R = 1.9; k.turned('wood', [[.001, -.16], [R * .9, -.16], [R, -.1], [R, 0], [.001, 0]], { color: L.pale, seg: 36 }); ring(k, R + .02, .05, { at: [0, -.06, 0], rot: [Math.PI / 2, 0, 0] }, 48); ring(k, R * .62, .018, { at: [0, .005, 0], rot: [Math.PI / 2, 0, 0] }, 40);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, x = Math.cos(a) * (R - .08), z = Math.sin(a) * (R - .08); if (Math.abs(x) < .6) continue; k.strut('metal', [x, 0, z], [x, 1, z], .024, { color: IRON }); } // open fore and aft, where people step on
  for (const q of [-1, 1]) { const g = new THREE.TorusGeometry(R - .08, .034, 6, 26, 2.1); k.add('metal', g, { at: [0, 1, 0], rot: [Math.PI / 2, 0, q > 0 ? -1.05 : Math.PI - 1.05], color: BRASS }); g.dispose(); }
  // The ballast under it: stones in iron cradles, each hanging a little lower than the last, and the light that carries them.
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 1.2, z = Math.sin(a) * 1.2, y = -.75 - (i % 3) * .22; k.cord([x, -.14, z], [x, y + .2, z], 0, { r: .02, color: '#55585c' }); const g = new THREE.DodecahedronGeometry(.26, 0); k.add('rock', g, { at: [x, y, z], rot: [i, i * 2, 0], color: '#8a8794' }); g.dispose(); ring(k, .29, .02, { at: [x, y, z], rot: [Math.PI / 2, 0, 0] }, 18); }
  k.turned('glow', [[.001, -1.1], [.28, -.72], [.34, -.5], [.2, -.28], [.001, -.2]], { color: '#b9a4ff', seg: 18 }); lamp(k, 0, 1.02, R - .1); lamp(k, 0, 1.02, -(R - .1));
}
export function vesselModel(kind, oath, detail) { const k = new Kit(140 + OATH_BY_ID[oath].index, detail), L = look(oath); if (SIZE[kind]) boat(k, kind, L); else if (kind === 'lift') cabin(k, L); else platform(k, L); return k.build(); }

/** A post with a lantern and a board at the landing, and for the lift its two gantries, the towers between, and both ropes. */
export function stationModel(line, high, detail) {
  const k = new Kit(160 + line.n, detail), L = look(line.a), X = line.x, Z = line.z, at = (x, z, y = 0) => [x - X, high(x, z) + y, z - Z];
  line.land.forEach(([x, z], e) => {
    const w = wayAt(line, e ? line.run : 0), sx = e ? -1 : 1, nx = w.uz, nz = -w.ux, post = (d, a = 0) => [x + nx * d + w.ux * a * sx, z + nz * d + w.uz * a * sx]; // beside the way aboard, never in it
    const [px, pz] = post(2.6), foot = at(px, pz, -.3); k.strut('timber', foot, [foot[0], foot[1] + 3.3, foot[2]], .1, { color: L.dark }); k.strut('timber', [foot[0], foot[1] + 2.9, foot[2]], [foot[0] - nx * .7, foot[1] + 3.05, foot[2] - nz * .7], .045, { color: L.wood }); lamp(k, foot[0] - nx * .66, foot[1] + 2.72, foot[2] - nz * .66);
    k.plank({ len: 1.15, w: .05, h: .46, at: [foot[0], foot[1] + 1.75, foot[2]], rot: [0, Math.atan2(nx, nz) + Math.PI / 2, 0], color: L.pale }); k.turned('ashlar', [[.001, 0], [.3, 0], [.26, .34], [.12, .42], [.001, .42]], { at: [foot[0], foot[1] + .1, foot[2]], color: '#8d8a84' });
    if (line.boat) { // mooring posts at the waterline, with the line made fast, and laid planks down to the water
      for (const d of [-1.9, 1.9]) { const [mx, mz] = post(d, 2.4), m = at(mx, mz, -.5); k.strut('bark', m, [m[0], m[1] + 1.35, m[2]], .13, { color: '#6d5136' }); k.lash([m[0], m[1] + 1.15, m[2]], .16); }
      for (let i = 0; i < 9; i++) { const [bx, bz] = post(0, .4 + i * .32), b = at(bx, bz, .02); k.plank({ len: 2, w: .29, h: .06, at: [b[0], Math.max(b[1], .06 + (line.kind === 'punt' ? 3.4 : 0)), b[2]], rot: [0, Math.atan2(nx, nz) + Math.PI / 2, 0], color: i % 3 ? L.wood : L.dark }); }
    }
  });
  if (line.kind === 'lift') {
    const two = [line, LINES[line.n + 1]], top = (l, m) => { const w = wayAt(l, m); return [w.x - X, w.y + CABLE, w.z - Z]; }, N = 28;
    for (const l of two) for (let i = 0; i < N; i++) k.strut('metal', top(l, l.run * i / N), top(l, l.run * (i + 1) / N), .03, { color: '#3d4044', seg: 5 });
    for (const m of [0, 26, line.run / 2, line.run - 26, line.run]) { // a gantry: two legs outside the ropes, a beam over them, a wheel for each
      const a = top(two[0], m), b = top(two[1], m), h = a[1] + .55, legs = [-1, 1].map((q) => { const t = q < 0 ? a : b, o = q < 0 ? b : a, d = Math.hypot(t[0] - o[0], t[2] - o[2]), ex = (t[0] - o[0]) / d, ez = (t[2] - o[2]) / d; return [t[0] + ex * 1.5, t[2] + ez * 1.5, ex, ez]; });
      for (const [x, z, ex, ez] of legs) { const g = high(x + ex * .9 + X, z + ez * .9 + Z) - .4; k.strut('timber', [x + ex * .9, g, z + ez * .9], [x, h, z], .17, { color: L.dark, r2: .12 }); for (let y = g + 2.4; y < h - 1; y += 2.4) ring(k, .17, .025, { at: [x + ex * .9 * (1 - (y - g) / (h - g)), y, z + ez * .9 * (1 - (y - g) / (h - g))], rot: [Math.PI / 2, 0, 0], color: IRON }, 14); }
      k.strut('timber', [legs[0][0], h, legs[0][1]], [legs[1][0], h, legs[1][1]], .14, { color: L.wood }); for (const t of [a, b]) { k.strut('metal', [t[0], t[1], t[2]], [t[0], h, t[2]], .04, { color: IRON }); ring(k, .22, .04, { at: [t[0], t[1] + .24, t[2]], rot: [0, line.yaw + Math.PI / 2, 0] }, 20); }
    }
  } else if (line.kind === 'ballast') for (const m of [0, line.run]) { // a ring of stone the platform settles into
    const w = wayAt(line, m), y = high(w.x, w.z); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = w.x + Math.cos(a) * 2.5, z = w.z + Math.sin(a) * 2.5; if (Math.abs(Math.cos(a) * line.uz - Math.sin(a) * line.ux) < .45) continue; k.block('ashlar', [.62, .55 + (i % 3) * .1, .5], { at: [x - X, high(x, z) - .15, z - Z], rot: [0, -a, 0], color: '#8f8a98' }); } ring(k, 2.15, .05, { at: [w.x - X, y + .08, w.z - Z], rot: [Math.PI / 2, 0, 0] }, 40);
  }
  return k.build();
}
