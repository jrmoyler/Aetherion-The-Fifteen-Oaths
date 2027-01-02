// What a status looks like from across a fight: one solid shape of its own, moving in its own way, in the same rimmed forms
// the blows are made of. The soft motes that did this alone were light on light: on snow every status was invisible.
import { FORM, FACE, WORN } from './fx-forms.js';

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
/** every: seconds between two shapes. do(draw, i, h, r): i counts up, so what circles the body goes on where it was. */
const LOOK = {
  // rises from the whole body
  burning: { every: .1, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.flame, FACE.axis, Math.cos(t) * r, h * (.05 + .16 * (i % 5)), Math.sin(t) * r, .42, .72, { vy: 1.1, life: .42, drag: 1 }); } },
  poisoned: { every: .2, do: (d, i, h, r) => { const t = i * 2.4, s = .24 + .07 * (i % 3); d(FORM.bubble, FACE.camera, Math.cos(t) * r * 1.1, h * .25, Math.sin(t) * r * 1.1, s, s, { vy: .95, life: 1.05, drag: .2 }); } },
  cursed: { every: .5, do: (d, i, h, r) => { const t = i * 2.1; d(FORM.ghost, FACE.axis, Math.cos(t) * r * 1.4, h * .5, Math.sin(t) * r * 1.5, .5, .8, { vx: Math.sin(t) * .5, vy: .55, vz: -Math.cos(t) * .5, life: 1.1 }); } },
  // falls from it
  bleeding: { every: .14, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.splash, FACE.camera, Math.cos(t) * r, h * rand(.4, .75), Math.sin(t) * r * 1.3, .28, .28, { ax: rand(0, TAU), vx: Math.cos(t) * .6, vy: .5, vz: Math.sin(t) * .6, life: .55, g: 7 }); } },
  soaked: { every: .2, do: (d, i, h, r) => { const t = i * 2.4; if (i % 3) d(FORM.splash, FACE.axis, Math.cos(t) * r * 1.1, .02, Math.sin(t) * r * 1.5, .5, .5, { life: .45 }); else d(FORM.bubble, FACE.camera, Math.cos(t) * r, h * .85, Math.sin(t) * r * 1.3, .2, .26, { life: .6, g: 7 }); } },
  sundered: { every: .22, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.rock, FACE.camera, Math.cos(t) * r, h * rand(.5, .8), Math.sin(t) * r * 1.3, .28, .28, { ax: rand(0, TAU), vx: Math.cos(t) * .9, vy: 1.2, vz: Math.sin(t) * .9, life: .75, g: 7, spin: 4 }); } },
  // stands about its feet
  chilled: { every: .2, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.crystal, FACE.axis, Math.cos(t) * r * 1.35, 0, Math.sin(t) * r * 1.5, .28, .55, { ax: Math.cos(t) * .35, az: Math.sin(t) * .35, life: 1.1 }); } },
  frozen: { every: .13, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.crystal, FACE.axis, Math.cos(t) * r * 1.1, 0, Math.sin(t) * r * 1.1, .28, h * rand(.55, .95), { ax: Math.cos(t) * .2, az: Math.sin(t) * .2, life: 1.2 }); } },
  rooted: { every: .2, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.sprout, FACE.axis, Math.cos(t) * r * 1.5, 0, Math.sin(t) * r * 1.6, .5, .8, { ax: -Math.cos(t) * .5, az: -Math.sin(t) * .5, life: 1.3 }); } },
  gravity: { every: .3, do: (d, i, h, r) => { if (i % 2) d(FORM.lens, FACE.ground, 0, .07, 0, r * 2.4, r * 2.4, { life: .6, grow: -.7 }); else { const t = i * 2.4; d(FORM.thread, FACE.axis, Math.cos(t) * r * 1.5, h * .8, Math.sin(t) * r * 1.7, .34, 1.1, { vy: -2.2, life: .45 }); } } },
  haste: { every: .26, do: (d, i, h, r) => d(FORM.gust, FACE.ground, 0, .07, 0, r * 2.6, r * 2.6, { ax: i * 2.1, life: .45, spin: -6, grow: .35 }) },
  // jumps over it
  shocked: { every: .12, do: (d, i, h, r) => { const t = rand(0, TAU); d(FORM.bolt, FACE.axis, Math.cos(t) * r * 1.3, h * rand(.05, .4), Math.sin(t) * r * 1.3, .7, h * .85, { ax: Math.cos(t) * .5, az: Math.sin(t) * .5, life: .2 }); } },
  // hangs over its head, or goes round it
  hexed: { every: .5, do: (d, i, h) => d(FORM.hex, FACE.camera, 0, h + .5, 0, .46, .46, { ax: i * .35, life: .58, spin: .7 }) },
  slowed: { every: .5, do: (d, i, h) => d(FORM.dial, FACE.camera, 0, h + .5, 0, .48, .48, { life: .58 }) },
  blessed: { every: .25, do: (d, i, h, r) => { const t = i * 2.4; d(FORM.ray, FACE.axis, Math.cos(t) * r * 1.2, 0, Math.sin(t) * r * 1.5, .22, h * 1.15, { life: .8 }); } },
  empowered: { every: .2, do: (d, i, h, r) => { const t = i * .9; d(FORM.star, FACE.camera, Math.cos(t) * r * 1.5, h * (.25 + .12 * (i % 5)), Math.sin(t) * r * 1.7, .44, .44, { vx: -Math.sin(t) * 1.1, vy: .5, vz: Math.cos(t) * 1.1, life: .6, spin: 2 }); } },
  shielded: { every: .24, do: (d, i, h, r) => { const t = i * 1.257; d(FORM.card, FACE.axis, Math.cos(t) * r * 1.9, h * .25, Math.sin(t) * r * 1.9, .42, h * .5, { life: .95, vx: -Math.sin(t) * .5, vz: Math.cos(t) * .5 }); } },
};
export const STATUS_LOOKS = Object.freeze(Object.keys(LOOK));

/** The marks of one status on one body. `thin`: a longer gap for a low tier or reduced motion. */
export function createStatusMark(forms, kind, c, thin = 1) {
  const look = LOOK[kind] ?? LOOK.hexed; let wait = 0, i = Math.random() * 40 | 0, px = 0, py = 0, pz = 0;
  const draw = (form, face, x, y, z, w, h, o) => forms.spawn(form + WORN, face, px + x, py + y, pz + z, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, o.ax ?? 0, face === FACE.axis ? 1 : 0, o.az ?? 0, w, h, o.life, 0, c.form.mid, c.form.core, o.g ?? 0, o.drag ?? 0, o.spin ?? 0, o.grow ?? 0, .12, .05, Math.random());
  return { update(dt, p, h, r) { wait -= dt; if (wait > 0) return; wait = Math.max(0, wait + look.every * thin); px = p.x; py = p.y ?? 0; pz = p.z; look.do(draw, i++, h, r); } };
}
