// The fifteen Oath bosses: what each one wears over its rig, and how it changes as the fight turns.
// Loaded on demand (creature/index.js imports this file the first time a boss, Warden or Herald is in view).
//
// Every recipe draws on the canon motif of its boss (docs/canon DISTINCT_CREATURE_DESIGNS) and is built in four
// groups (see kit.js): 0 always worn, 1 phase-one armour that is shed, 2 unfolds in phase two, 3 in the final phase.
// So a phase change is a change of silhouette, not of colour: plates fall away, a second anatomy grows out.
import { Vector3 } from 'three';
import { Kit, mix } from './kit.js';
import { ELEMENT_STYLE, ridge } from './dress.js';

const v = (x, y, z) => new Vector3(x, y, z);
const TAU = Math.PI * 2;

/** n pieces on a circle about c. plane 'y' lies flat (a halo over the head), 'z' stands up (a nimbus behind). */
function orbit(kit, bone, c, r, n, part, size, o = {}) {
  if (!c) return;
  const flat = (o.plane ?? 'y') === 'y', axis = flat ? [0, 1, o.tilt ?? 0] : [0, o.tilt ?? 0, 1], rate = o.rate ?? 0;
  for (let i = 0; i < n; i++) {
    const a = (i + (o.phase ?? 0)) / n * (o.arc ?? TAU) + (o.from ?? 0), cx = Math.cos(a), sx = Math.sin(a);
    const at = flat ? c.clone().add(v(cx * r, (o.wave ?? 0) * Math.sin(a * 3), sx * r)) : c.clone().add(v(cx * r, sx * r, 0));
    const dir = o.dir === 'up' ? [0, 1, 0] : o.dir === 'in' ? (flat ? [-cx, .2, -sx] : [-cx, -sx, 0]) : flat ? [cx, o.lift ?? .35, sx] : [cx, sx, o.lift ?? 0];
    const s = typeof size === 'function' ? size(i) : size;
    kit.add(typeof part === 'function' ? part(i) : part, bone, at, dir, s, { ...o, color: typeof o.color === 'function' ? o.color(i) : o.color, mat: typeof o.mat === 'function' ? o.mat(i) : o.mat, pivot: c, spin: [axis[0], axis[1], axis[2], rate], roll: o.roll });
  }
}
/** A fan of pieces from one point, spread left to right in the plane across the body, leaning back. */
function fan(kit, bone, at, n, spread, part, size, o = {}) {
  if (!at) return;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) * 2 - 1, a = t * spread, s = typeof size === 'function' ? size(t, i) : size;
    kit.add(part, bone, at.clone().add(v(Math.sin(a) * (o.out ?? 0), Math.cos(a) * (o.out ?? 0), 0)), [Math.sin(a), Math.cos(a), o.back ?? -.25], s, { ...o, color: typeof o.color === 'function' ? o.color(t, i) : o.color, roll: o.roll });
  }
}
/** Pieces down the back by the family's spine; fn(point, i, n) adds what it likes. */
function back(kit, rig, family, n, fn) { ridge(rig, family, n).forEach((p, i, all) => fn(p, i, all.length)); }
const pair = (fn) => { fn('_L', 1); fn('_R', -1); };

/**
 * id → { family, element, aura, recipe(kit, rig, P, u) }.  P: { glow, a, b, metal, dark }.
 * `aura` is the ground ring radius in body radii; `title` is the fallback for the boss bar when the sim sends none.
 */
export const BOSSES = Object.freeze({
  'furnace-wyrm-vahl': { family: 'quad', title: 'Heart of the Kiln', recipe(kit, rig, P, u) {
    // Six shuttered chimney plates ride the spine; they blow off and the furnace shows through.
    back(kit, rig, 'quad', 6, (p, i) => {
      kit.add('plate', p.bone, p.at, [0, 1, -.35], [.17 * u, .34 * u, .07 * u], { color: P.dark, tip: P.metal, mat: 'metal', group: 1 });
      kit.add('shard', p.bone, p.at, [0, 1, -.5], [.07 * u, (.5 + .12 * Math.sin(i * 1.3)) * u], { color: P.glow, mat: 'glow', group: 2 });
      kit.add('spike', p.bone, p.at.clone().add(v(.1 * u, 0, 0)), [.6, 1, -.6], [.045 * u, .36 * u], { color: P.dark, tip: P.b, group: 2 });
      kit.add('spike', p.bone, p.at.clone().add(v(-.1 * u, 0, 0)), [-.6, 1, -.6], [.045 * u, .36 * u], { color: P.dark, tip: P.b, group: 2 });
    });
    const head = rig.on('head', 'up', .02);
    if (head) for (const s of [-1, 1]) {
      kit.add('horn', 'head', head.clone().add(v(s * .1 * u, 0, -.04 * u)), [s * .6, .8, -1], [.06 * u, .6 * u], { color: P.dark, tip: P.b, roll: s > 0 ? Math.PI : 0 });
      kit.add('horn', 'head', head.clone().add(v(s * .16 * u, -.06 * u, -.02 * u)), [s, .3, -.7], [.04 * u, .34 * u], { color: P.dark, tip: P.b, roll: s > 0 ? Math.PI : 0 });
      kit.add('horn', 'head', head.clone().add(v(s * .07 * u, .02 * u, -.08 * u)), [s * .3, 1, -.6], [.07 * u, .95 * u], { color: P.dark, tip: P.glow, roll: s > 0 ? Math.PI : 0, group: 3 });
    }
    fan(kit, 'head', head, 5, .9, 'shard', (t) => [.035 * u, (.34 - .12 * Math.abs(t)) * u], { color: P.glow, mat: 'glow', group: 3 });
    // The slag rake: a fan of blades at the end of the tail.
    const tail = rig.at('tail6') ?? rig.at('tail4'), tb = rig.has('tail6') ? 'tail6' : 'tail4';
    if (tail) for (let i = -2; i <= 2; i++) kit.add('fin', tb, tail, [i * .45, .5, -1], [.07 * u, .55 * u, .012 * u], { color: P.dark, tip: i ? P.b : P.glow });
    pair((s, k) => { const f = rig.on('scap' + s, k > 0 ? 'left' : 'right'); if (f) { kit.add('plate', 'scap' + s, f, [k, .8, -.1], [.2 * u, .3 * u, .06 * u], { color: P.dark, tip: P.metal, mat: 'metal' }); kit.add('orb', 'scap' + s, f.clone().add(v(k * .03 * u, .12 * u, 0)), [k, .6, 0], [.06 * u, .1 * u, .06 * u], { color: P.glow, mat: 'glow' }); } });
  } },
  'glacier-librarian': { family: 'biped', title: 'Keeper of the Rime Archive', recipe(kit, rig, P, u) {
    const backAt = rig.on('chest', 'back', -.1 * u), head = rig.on('head', 'up', -.12 * u);
    // The cryostasis ward frame it carries on its back, and the catalogue that circles it.
    if (backAt) { kit.add('frame', 'chest', backAt.clone().add(v(0, -.35 * u, 0)), [0, 1, -.08], [.5 * u, 1.25 * u, .5 * u], { color: P.metal, mat: 'metal' });
      kit.add('plate', 'chest', backAt.clone().add(v(0, -.3 * u, -.02 * u)), [0, 1, -.08], [.44 * u, 1.1 * u, .012 * u], { color: P.glow, mat: 'glow', group: 2 }); }
    orbit(kit, 'chest', rig.at('chest'), .95 * u, 6, 'box', [.11 * u, .15 * u, .03 * u], { color: (i) => i % 2 ? '#3a4a6a' : '#6a3a3a', tip: '#e9e2d0', rate: .35, wave: .12 * u, dir: 'up' });
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'); if (f) for (let i = 0; i < 4; i++) kit.add('shard', 'upperarm' + s, f.clone().add(v(k * (.02 + .05 * i) * u, 0, (i % 2 - .5) * .1 * u)), [k * (.3 + .25 * i), 1, -.2], [.05 * u, (.42 - .06 * i) * u], { color: P.a, tip: P.b }); });
    const jaw = rig.on('head', 'front', .02); if (jaw) for (let i = -2; i <= 2; i++) kit.add('spike', 'head', jaw.clone().add(v(i * .035 * u, -.08 * u, 0)), [i * .08, -1, .25], [.02 * u, (.26 - .04 * Math.abs(i)) * u], { color: P.a, tip: P.b });
    orbit(kit, 'head', head, .3 * u, 9, 'shard', (i) => [.03 * u, (.2 + .14 * (i % 3 === 0)) * u], { color: P.glow, mat: (i) => i % 3 ? 'hide' : 'glow', tip: P.b, rate: -.4, lift: 1.4, group: 2 });
    // Final: the archive opens: two wings of ice pages from the frame.
    if (backAt) for (const k of [-1, 1]) for (let i = 0; i < 6; i++) kit.add('fin', 'chest', backAt.clone().add(v(k * .3 * u, .5 * u - i * .16 * u, 0)), [k, .55 - i * .22, -.35], [.09 * u, (1.3 - .12 * i) * u, .012 * u], { color: P.a, tip: P.glow, group: 3, sway: .05, spin: [0, 0, 1, 1.1] });
  } },
  'thunderhead-colossus': { family: 'biped', title: 'The Standing Storm', recipe(kit, rig, P, u) {
    // Probe fins on the shoulders, a relay spine of copper rods, each tipped with a charge.
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'); if (!f) return;
      for (let i = 0; i < 3; i++) kit.add('fin', 'upperarm' + s, f.clone().add(v(0, 0, (i - 1) * .12 * u)), [k * .7, 1, (i - 1) * .3], [.1 * u, (.6 - .1 * Math.abs(i - 1)) * u, .014 * u], { color: P.metal, tip: P.b, mat: 'metal' });
      kit.add('orb', 'upperarm' + s, f.clone().add(v(k * .25 * u, .5 * u, 0)), [0, 1, 0], [.05 * u, .1 * u, .05 * u], { color: P.glow, mat: 'glow' }); });
    back(kit, rig, 'biped', 5, (p, i) => { kit.add('rod', p.bone, p.at, [0, .5 + .14 * i, -1], [.028 * u, (.5 + .08 * i) * u], { color: P.a, tip: P.b, mat: 'metal' });
      kit.add('orb', p.bone, p.at.clone().add(v(0, (.5 + .14 * i), -1).normalize().multiplyScalar((.5 + .08 * i) * u)), [0, 1, 0], [.045 * u, .09 * u, .045 * u], { color: P.glow, mat: 'glow' }); });
    const chest = rig.at('chest'), head = rig.on('head', 'up', 0);
    for (let i = 0; i < 2; i++) kit.add('ring', 'chest', chest, [.25 * (i ? -1 : 1), 1, .2], [(.85 + .2 * i) * u, 1, (.85 + .2 * i) * u], { color: P.glow, mat: 'glow', group: 2, spin: [.25 * (i ? -1 : 1), 1, .2, i ? -1.6 : 1.2] });
    orbit(kit, 'chest', chest, .95 * u, 5, 'orb', [.06 * u, .12 * u, .06 * u], { color: P.glow, mat: 'glow', group: 2, rate: 1.2, wave: .2 * u });
    // Final: a mast and a crown of conductors; the storm stands up over it.
    if (head) { kit.add('rod', 'head', head, [0, 1, 0], [.035 * u, 1.1 * u], { color: P.a, tip: P.b, mat: 'metal', group: 3 });
      orbit(kit, 'head', head.clone().add(v(0, .7 * u, 0)), .34 * u, 8, 'spike', [.03 * u, .34 * u], { color: P.b, tip: P.glow, mat: (i) => i % 2 ? 'metal' : 'glow', group: 3, rate: 2.2, lift: .1 });
      kit.add('ring', 'head', head.clone().add(v(0, 1.05 * u, 0)), [0, 1, 0], [.5 * u, 1, .5 * u], { color: P.glow, mat: 'glow', group: 3, spin: [0, 1, 0, -2] }); }
  } },
  'abyssal-maw': { family: 'serpent', title: 'Tide That Swallows', recipe(kit, rig, P, u) {
    // Leviathan fins down the whole length, paired side fins, and tusks round the maw.
    back(kit, rig, 'serpent', 11, (p, i, n) => { const t = i / (n - 1), h = (.34 + .5 * Math.sin(Math.PI * t)) * u;
      kit.add('fin', p.bone, p.at, [0, 1, -.45], [.16 * u, h, .014 * u], { color: P.a, tip: P.b, sway: .09, spin: [0, 0, 1, 1.4] });
      if (i % 2) for (const k of [-1, 1]) kit.add('fin', p.bone, p.at.clone().add(v(k * .1 * u, -.1 * u, 0)), [k, .15, -.5], [.1 * u, .42 * u, .012 * u], { color: P.a, tip: P.glow, sway: .14, spin: [0, 0, 1, 1.9] });
      // The nursery: brood lights along the flanks, lit in phase two.
      for (const k of [-1, 1]) kit.add('orb', p.bone, p.at.clone().add(v(k * .12 * u, -.06 * u, .05 * u)), [k, .4, 0], [.05 * u, .1 * u, .05 * u], { color: P.glow, mat: 'glow', group: 2 });
      kit.add('fin', p.bone, p.at, [0, 1, -.3], [.2 * u, h * 1.9, .014 * u], { color: P.a, tip: P.glow, group: 3, sway: .07, spin: [0, 0, 1, 1.2] }); });
    const head = rig.on('head', 'up', .02), jaw = rig.on('head', 'front', .03);
    if (jaw) for (let i = 0; i < 6; i++) { const k = i % 2 ? 1 : -1, r = Math.floor(i / 2); kit.add('horn', 'head', jaw.clone().add(v(k * (.05 + .025 * r) * u, -.03 * u, -r * .05 * u)), [k * .5, -.9, .6], [.024 * u, (.26 - .04 * r) * u], { color: '#e9e2d0', tip: '#fffaf0' }); }
    pair((s, k) => { const h = rig.on('hood' + s, k > 0 ? 'left' : 'right'); if (h) for (let i = 0; i < 3; i++) kit.add('fin', 'hood' + s, h, [k, .6 - .5 * i, -.3], [.08 * u, (.5 - .08 * i) * u, .012 * u], { color: P.a, tip: P.glow, sway: .1, spin: [0, 0, 1, 1.6] }); });
    // Final: the lure comes down over the mouth.
    if (head) { kit.add('horn', 'head', head, [0, 1, .9], [.03 * u, .8 * u], { color: P.a, tip: P.b, group: 3 }); kit.add('orb', 'head', head.clone().add(v(0, .42 * u, .62 * u)), [0, 1, 0], [.09 * u, .18 * u, .09 * u], { color: P.glow, mat: 'glow', group: 3, sway: .12, spin: [1, 0, 0, 1.3], pivot: head }); }
  } },
  'geode-titan': { family: 'biped', title: 'The Mountain That Rings', recipe(kit, rig, P, u) {
    // A crust of plain rock over shoulders, chest and forearms: struck off in phase two, and the geode is inside.
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'), g = rig.on('forearm' + s, k > 0 ? 'left' : 'right');
      if (f) { kit.add('rock', 'upperarm' + s, f, [k * .5, 1, 0], [.3 * u, .44 * u, .3 * u], { color: P.dark, tip: P.a, group: 1 });
        for (let i = 0; i < 5; i++) kit.add('shard', 'upperarm' + s, f.clone().add(v(k * (i - 1) * .06 * u, 0, (i % 2 - .5) * .14 * u)), [k * (.2 + .22 * i), 1, (i % 2 - .5) * .5], [.07 * u, (.62 - .07 * i) * u], { color: P.glow, tip: '#ffffff', mat: i % 2 ? 'glow' : 'hide', group: 2 });
        // Tuning forks on the shoulders: they hum, and they are what you break.
        for (const o of [-.07, .07]) kit.add('rod', 'upperarm' + s, f.clone().add(v(k * .12 * u, 0, o * u)), [k * .25, 1, 0], [.02 * u, .72 * u], { color: P.metal, tip: '#f1d9a0', mat: 'metal' }); }
      if (g) { kit.add('rock', 'forearm' + s, g, [k, .3, 0], [.16 * u, .26 * u, .2 * u], { color: P.dark, tip: P.a, group: 1 }); kit.add('shard', 'forearm' + s, g, [k, .5, 0], [.06 * u, .44 * u], { color: P.glow, mat: 'glow', group: 2 }); } });
    const chest = rig.on('chest', 'front', .02), head = rig.on('head', 'up', -.1 * u);
    if (chest) { kit.add('rock', 'chest', chest, [0, .2, 1], [.3 * u, .2 * u, .34 * u], { color: P.dark, tip: P.a, group: 1 }); kit.add('orb', 'chest', chest, [0, 0, 1], [.16 * u, .12 * u, .16 * u], { color: P.glow, mat: 'glow', group: 2 }); }
    orbit(kit, 'head', head, .42 * u, 7, 'shard', (i) => [.05 * u, (.3 + .1 * (i % 2)) * u], { color: P.glow, tip: '#ffffff', mat: (i) => i % 2 ? 'glow' : 'hide', group: 3, rate: .5, lift: 1.2, wave: .05 * u });
    back(kit, rig, 'biped', 4, (p, i) => kit.add('shard', p.bone, p.at, [(i % 2 - .5) * .8, .6, -1], [.09 * u, .75 * u], { color: P.a, tip: P.glow, group: 3 }));
  } },
  'hollow-chorus': { family: 'wraith', title: 'Ensemble of the Empty Hall', recipe(kit, rig, P, u) {
    // It is many voices: the masks of the ensemble circle the one that conducts.
    const chest = rig.at('chest'), head = rig.on('head', 'up', 0), backAt = rig.on('chest', 'back', 0);
    orbit(kit, 'chest', chest, .85 * u, 5, 'mask', [.13 * u, .34 * u, .13 * u], { color: '#e9e6dc', tip: '#ffffff', rate: .5, wave: .16 * u, dir: 'up' });
    orbit(kit, 'chest', chest, .85 * u, 5, 'orb', [.03 * u, .05 * u, .03 * u], { color: P.glow, mat: 'glow', rate: .5, wave: .16 * u, dir: 'up', phase: .08 });
    orbit(kit, 'chest', chest?.clone().add(v(0, .3 * u, 0)), 1.3 * u, 7, 'mask', [.1 * u, .26 * u, .1 * u], { color: '#cfd8e2', tip: '#ffffff', rate: -.36, wave: .22 * u, dir: 'up', group: 2 });
    // Organ pipes rise behind it in the final movement; feathers of breath between them.
    fan(kit, 'chest', backAt, 9, .8, 'rod', (t) => [.045 * u, (1.5 - .7 * Math.abs(t)) * u], { color: P.metal, tip: '#f4f7fb', mat: 'metal', back: -.2, group: 3 });
    fan(kit, 'chest', backAt, 8, .95, 'petal', (t) => [.07 * u, (1.1 - .4 * Math.abs(t)) * u, .012 * u], { color: P.a, tip: P.glow, back: -.5, group: 3, sway: .12, spin: [0, 0, 1, 1.7] });
    if (head) kit.add('ring', 'head', head.clone().add(v(0, .16 * u, 0)), [0, 1, .2], [.26 * u, 1, .26 * u], { color: P.glow, mat: 'glow', spin: [0, 1, .2, .9] });
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'); if (f) for (let i = 0; i < 3; i++) kit.add('petal', 'upperarm' + s, f, [k * (.9 - .2 * i), .5 + .3 * i, -.5], [.06 * u, (.5 - .08 * i) * u, .012 * u], { color: P.a, tip: P.b, sway: .16, spin: [0, 0, 1, 2] }); });
  } },
  'elder-graft-behemoth': { family: 'biped', title: 'First Tree of the Orchard', recipe(kit, rig, P, u) {
    // A crown of grafted boughs with the orchard's fruit hung in it.
    const head = rig.on('head', 'up', .04), chest = rig.on('chest', 'up', 0) ?? head;
    for (let i = 0; i < 7; i++) { const a = (i - 3) / 3 * 1.3, len = (.95 - .2 * Math.abs(i - 3) / 3) * u, at = (head ?? chest)?.clone();
      if (!at) break; at.x += Math.sin(a) * .1 * u;
      kit.add('horn', 'head', at, [Math.sin(a), Math.cos(a) * .9, -.3], [.06 * u, len], { color: '#4a3524', tip: '#7a5a38', roll: a > 0 ? Math.PI : 0 });
      const tip = at.clone().add(v(Math.sin(a) * len * .8, Math.cos(a) * len * .62, -.1 * u));
      kit.add('orb', 'head', tip.clone().add(v(0, -.12 * u, 0)), [0, -1, 0], [.06 * u, .12 * u, .06 * u], { color: P.glow, mat: 'glow', sway: .1, spin: [1, 0, 0, 1.2], pivot: tip });
      for (let j = 0; j < 3; j++) kit.add('petal', 'head', tip, [Math.sin(a + j * 2.1), .5, Math.cos(a + j * 2.1)], [.09 * u, .3 * u, .012 * u], { color: P.a, tip: P.b, sway: .2, spin: [1, 0, 0, 1.5 + j * .3], group: 2 }); }
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'), g = rig.on('forearm' + s, k > 0 ? 'left' : 'right');
      if (f) for (let i = 0; i < 3; i++) kit.add('horn', 'upperarm' + s, f, [k * (.5 + .3 * i), 1 - .2 * i, -.2 * i], [.05 * u, (.6 - .1 * i) * u], { color: '#4a3524', tip: P.a, roll: k > 0 ? Math.PI : 0 });
      // Final: the roots come up through the arms as thorns.
      if (g) for (let i = 0; i < 4; i++) kit.add('spike', 'forearm' + s, g.clone().add(v(0, (i - 1.5) * .1 * u, 0)), [k, .4 - .25 * i, (i % 2 - .5)], [.04 * u, .5 * u], { color: '#3a2a1c', tip: P.glow, group: 3 }); });
    back(kit, rig, 'biped', 4, (p, i) => { kit.add('rock', p.bone, p.at, [0, .3, -1], [.16 * u, .2 * u, .16 * u], { color: '#5a6a34', tip: P.a }); kit.add('horn', p.bone, p.at, [(i % 2 - .5) * 1.4, .8, -1], [.06 * u, .9 * u], { color: '#3a2a1c', tip: P.glow, group: 3 }); });
  } },
  'mother-of-vials': { family: 'spider', title: 'Still of the Thousand Draughts', recipe(kit, rig, P, u) {
    // The still: vials racked over the abdomen, condenser coils round it, a siphon for a tail.
    const ab = rig.bones.get('abdomen'), top = rig.on('abdomen', 'up', .02), mid = rig.at('abdomen');
    if (ab && top) { const c = mid.clone().add(v(0, 0, (ab.min.z + ab.max.z) / 2)), len = Math.max(.3, ab.max.z - ab.min.z), wide = Math.max(.2, (ab.max.x - ab.min.x) / 2);
      for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), k = i % 3 - 1, at = top.clone().add(v(k * wide * .5, -Math.abs(k) * .08 * u, ab.min.z + len * (.2 + .3 * r)));
        kit.add('vial', 'abdomen', at, [k * .5, 1, -.15], [.075 * u, (.3 + .06 * (i % 2)) * u, .075 * u], { color: P.glow, mat: 'glow' });
        kit.add('band', 'abdomen', at.clone().add(v(0, .02 * u, 0)), [k * .5, 1, -.15], [.07 * u, .07 * u, .07 * u], { color: P.metal, mat: 'metal' }); }
      for (let i = 0; i < 3; i++) kit.add('band', 'abdomen', c.clone().add(v(0, 0, (i - 1) * len * .28)), [0, 0, 1], [wide * (1.02 - .12 * Math.abs(i - 1)), wide, wide * (1.02 - .12 * Math.abs(i - 1))], { color: P.metal, mat: 'metal' });
      const end = mid.clone().add(v(0, 0, ab.min.z));
      kit.add('rod', 'abdomen', end, [0, .9, -1], [.05 * u, .7 * u], { color: P.metal, tip: P.dark, mat: 'metal' }); kit.add('spike', 'abdomen', end.clone().add(v(0, .46 * u, -.5 * u)), [0, .4, 1], [.05 * u, .4 * u], { color: P.dark, tip: P.glow });
      // Phase two: the draughts leave the rack and circle her. Final: the great retort rises.
      orbit(kit, 'abdomen', c.clone().add(v(0, .25 * u, 0)), wide * 2.1, 6, 'vial', [.06 * u, .26 * u, .06 * u], { color: P.glow, mat: 'glow', group: 2, rate: .9, wave: .14 * u, dir: 'up' });
      kit.add('vial', 'abdomen', top.clone().add(v(0, 0, ab.min.z + len * .5)), [0, 1, -.1], [.3 * u, 1.05 * u, .3 * u], { color: P.glow, tip: P.b, mat: 'glow', group: 3 });
      kit.add('band', 'abdomen', top.clone().add(v(0, .34 * u, ab.min.z + len * .5)), [0, 1, -.1], [.27 * u, .27 * u, .27 * u], { color: P.metal, mat: 'metal', group: 3 }); }
    for (const n of [1, 2, 3, 4]) pair((s, k) => { const f = rig.at('tibia' + n + s) ?? rig.at('femur' + n + s), b = rig.has('tibia' + n + s) ? 'tibia' + n + s : 'femur' + n + s; if (f) { kit.add('spike', b, f, [k * .3, 1, 0], [.035 * u, .32 * u], { color: P.dark, tip: P.b }); kit.add('spike', b, f, [k, .8, 0], [.04 * u, .5 * u], { color: P.dark, tip: P.glow, group: 3 }); } });
    const head = rig.on('hips', 'up', .02); if (head) fan(kit, 'hips', head, 5, .9, 'spike', (t) => [.03 * u, (.3 - .1 * Math.abs(t)) * u], { color: P.dark, tip: P.b });
  } },
  'seraph-last-light': { family: 'wraith', title: 'The Last Light', recipe(kit, rig, P, u) {
    // An iris of light behind the head; shields that turn about it; six wings at the end.
    const head = rig.at('head'), chest = rig.at('chest'), backAt = rig.on('chest', 'back', 0);
    const iris = head?.clone().add(v(0, .08 * u, -.16 * u));
    orbit(kit, 'head', iris, .12 * u, 12, 'petal', [.06 * u, .5 * u, .01 * u], { plane: 'z', color: '#fff3c4', tip: P.glow, mat: 'glow', rate: .3 });
    if (iris) kit.add('ring', 'head', iris, [0, 0, 1], [.62 * u, 1, .62 * u], { color: P.metal, mat: 'metal', spin: [0, 0, 1, -.3] });
    orbit(kit, 'chest', chest, .9 * u, 4, 'plate', [.16 * u, .44 * u, .025 * u], { color: P.metal, tip: '#fff6d8', mat: 'metal', rate: .6, dir: 'up', group: 1 });
    orbit(kit, 'head', iris, .66 * u, 16, 'petal', [.05 * u, .5 * u, .01 * u], { plane: 'z', color: '#fff3c4', tip: P.glow, mat: 'glow', rate: -.22, group: 2 });
    if (backAt) for (const k of [-1, 1]) for (let w = 0; w < 3; w++) for (let i = 0; i < 5; i++)
      kit.add('petal', 'chest', backAt.clone().add(v(k * .08 * u, (.2 - w * .22) * u, 0)), [k, .9 - w * .75 - i * .12, -.3], [.085 * u, (1.5 - .2 * w - .14 * i) * u, .012 * u], { color: '#fff6d8', tip: P.glow, mat: i % 2 ? 'glow' : 'hide', group: 3, sway: .08, spin: [0, 0, 1, 1.3 + w * .2] });
  } },
  'gravemass': { family: 'biped', title: 'Weight of the Fallen Sky', recipe(kit, rig, P, u) {
    // Ballast sacs slung on the back and shoulders; the ground it has pulled up orbits it.
    const chest = rig.at('chest'), head = rig.at('head');
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'); if (f) { kit.add('orb', 'upperarm' + s, f, [k * .4, 1, -.2], [.26 * u, .5 * u, .26 * u], { color: P.dark, tip: P.a }); kit.add('band', 'upperarm' + s, f.clone().add(v(0, .2 * u, 0)), [k * .4, 1, -.2], [.24 * u, .2 * u, .24 * u], { color: P.metal, mat: 'metal' }); } });
    back(kit, rig, 'biped', 3, (p) => { kit.add('orb', p.bone, p.at, [0, .3, -1], [.22 * u, .44 * u, .22 * u], { color: P.dark, tip: P.a }); kit.add('orb', p.bone, p.at.clone().add(v(0, .05 * u, -.3 * u)), [0, 0, -1], [.05 * u, .1 * u, .05 * u], { color: P.glow, mat: 'glow' }); });
    orbit(kit, 'chest', chest, 1.05 * u, 7, 'rock', (i) => [(.1 + .05 * (i % 3)) * u, (.2 + .08 * (i % 2)) * u, .12 * u], { color: P.dark, tip: P.a, rate: .45, wave: .2 * u, tilt: .15 });
    orbit(kit, 'chest', chest, 1.5 * u, 9, 'rock', (i) => [(.08 + .05 * (i % 2)) * u, .18 * u, .1 * u], { color: P.dark, tip: P.b, rate: -.7, wave: .34 * u, tilt: -.25, group: 2 });
    if (chest) kit.add('ring', 'chest', chest, [.2, 1, 0], [1.28 * u, 1, 1.28 * u], { color: P.glow, mat: 'glow', group: 2, spin: [.2, 1, 0, .8] });
    // Final: a black sun behind the head, ringed with light.
    const sun = head?.clone().add(v(0, .2 * u, -.3 * u));
    if (sun) { kit.add('orb', 'head', sun.clone().add(v(0, -.34 * u, 0)), [0, 1, 0], [.34 * u, .68 * u, .08 * u], { color: '#050408', group: 3 }); kit.add('ring', 'head', sun, [0, 0, 1], [.5 * u, 1, .5 * u], { color: P.glow, mat: 'glow', group: 3, spin: [0, 0, 1, .5] });
      orbit(kit, 'head', sun, .56 * u, 12, 'spike', [.025 * u, .3 * u], { plane: 'z', color: P.glow, mat: 'glow', group: 3, rate: .5 }); }
  } },
  'absent-magistrate': { family: 'wraith', title: 'Judge of the Sealed Court', recipe(kit, rig, P, u) {
    // Three doorways stand behind it, sealed. The seals break; the doors open on light; the court is in session.
    const backAt = rig.on('chest', 'back', -.35 * u), head = rig.on('head', 'up', 0), chest = rig.on('chest', 'front', .02);
    if (backAt) for (let i = -1; i <= 1; i++) { const at = backAt.clone().add(v(i * .78 * u, -.7 * u - Math.abs(i) * .1 * u, -Math.abs(i) * .12 * u)), h = (1.9 - .3 * Math.abs(i)) * u;
      kit.add('frame', 'chest', at, [i * .12, 1, 0], [.3 * u, h, .5 * u], { color: P.dark, tip: P.metal, mat: 'metal' });
      kit.add('plate', 'chest', at, [i * .12, 1, 0], [.27 * u, h * .96, .014 * u], { color: '#0a0810', tip: '#1a1426', group: 1 });
      kit.add('ring', 'chest', at.clone().add(v(i * .06 * u, h * .5, .03 * u)), [0, 0, 1], [.16 * u, 1, .16 * u], { color: P.glow, mat: 'glow', group: 1 });
      kit.add('rod', 'chest', at.clone().add(v(-.3 * u + i * .06 * u, h * .5, .03 * u)), [1, 0, 0], [.025 * u, .6 * u], { color: P.metal, mat: 'metal', group: 1 });
      kit.add('plate', 'chest', at, [i * .12, 1, 0], [.26 * u, h * .95, .01 * u], { color: P.glow, mat: 'glow', group: 2 }); }
    if (chest) { kit.add('ring', 'chest', chest, [0, .1, 1], [.2 * u, 1, .2 * u], { color: P.glow, mat: 'glow' }); kit.add('rod', 'chest', chest.clone().add(v(-.26 * u, 0, .02 * u)), [1, 0, 0], [.03 * u, .52 * u], { color: P.metal, mat: 'metal', group: 1 }); }
    // A judge's tall crown; in the final phase the horns of the court.
    fan(kit, 'head', head, 5, .5, 'plate', (t) => [.05 * u, (.4 - .12 * Math.abs(t)) * u, .02 * u], { color: P.dark, tip: P.metal, mat: 'metal', back: -.1 });
    if (head) for (const k of [-1, 1]) kit.add('horn', 'head', head.clone().add(v(k * .1 * u, 0, 0)), [k * .9, .8, -.3], [.06 * u, .9 * u], { color: P.dark, tip: P.glow, roll: k > 0 ? Math.PI : 0, group: 3 });
    orbit(kit, 'chest', rig.at('chest'), 1.1 * u, 10, 'shard', [.04 * u, .4 * u], { color: P.dark, tip: P.glow, mat: (i) => i % 2 ? 'glow' : 'hide', group: 3, rate: .8, wave: .3 * u, dir: 'up' });
  } },
  'crimson-rite': { family: 'quad', title: 'The Pact Made Flesh', recipe(kit, rig, P, u) {
    // Pact anchors driven into its back hold it to the rite. It tears free of them.
    back(kit, rig, 'quad', 5, (p, i) => {
      kit.add('rod', p.bone, p.at.clone().add(v(0, -.05 * u, 0)), [(i % 2 - .5) * .7, 1, -.2], [.03 * u, .7 * u], { color: P.metal, tip: '#d9c9a0', mat: 'metal', group: 1 });
      kit.add('ring', p.bone, p.at.clone().add(v((i % 2 - .5) * .22 * u, .66 * u, -.13 * u)), [0, 0, 1], [.1 * u, 1, .1 * u], { color: P.metal, mat: 'metal', group: 1 });
      kit.add('band', p.bone, p.at, [0, 1, 0], [.07 * u, .05 * u, .07 * u], { color: P.glow, mat: 'glow', group: 1 });
      for (const k of [-1, 0, 1]) kit.add('horn', p.bone, p.at.clone().add(v(k * .07 * u, 0, 0)), [k * .7, 1, -.7], [.04 * u, (.62 - .18 * Math.abs(k)) * u], { color: P.dark, tip: k ? P.b : P.glow, group: 2 }); });
    const head = rig.on('head', 'up', .02);
    if (head) { for (const k of [-1, 1]) { kit.add('horn', 'head', head.clone().add(v(k * .09 * u, 0, -.03 * u)), [k * .9, .4, -.5], [.055 * u, .7 * u], { color: P.dark, tip: P.b, roll: k > 0 ? Math.PI : 0 }); kit.add('horn', 'head', head.clone().add(v(k * .06 * u, .02 * u, 0)), [k * .4, 1, .3], [.04 * u, .4 * u], { color: P.dark, tip: P.b, roll: k > 0 ? Math.PI : 0 }); }
      // Final: a crown of thorns that turns, and the brand lit over it.
      orbit(kit, 'head', head.clone().add(v(0, .3 * u, -.05 * u)), .3 * u, 10, 'spike', [.028 * u, .3 * u], { color: P.dark, tip: P.glow, group: 3, rate: 1.1, lift: .5 });
      kit.add('ring', 'head', head.clone().add(v(0, .3 * u, -.05 * u)), [0, 1, 0], [.3 * u, 1, .3 * u], { color: P.glow, mat: 'glow', group: 3, spin: [0, 1, 0, 1.1] }); }
    const tail = rig.at('tail6') ?? rig.at('tail4'), tb = rig.has('tail6') ? 'tail6' : 'tail4';
    if (tail) { kit.add('fin', tb, tail, [0, .5, -1], [.1 * u, .7 * u, .014 * u], { color: P.dark, tip: P.glow }); kit.add('fin', tb, tail, [0, -.4, -1], [.07 * u, .4 * u, .014 * u], { color: P.dark, tip: P.b }); }
    pair((s, k) => { const f = rig.on('scap' + s, k > 0 ? 'left' : 'right'); if (f) for (let i = 0; i < 3; i++) kit.add('horn', 'scap' + s, f, [k, .8 - .3 * i, -.3 * i], [.045 * u, (.44 - .08 * i) * u], { color: P.dark, tip: P.b, roll: k > 0 ? Math.PI : 0 }); });
  } },
  'the-unfolded': { family: 'biped', title: 'What the Page Became', recipe(kit, rig, P, u) {
    // Screens of folded paper-light hang about it; it unfolds further each phase until it is mostly not there.
    const chest = rig.at('chest'), head = rig.on('head', 'up', 0), backAt = rig.on('chest', 'back', 0);
    orbit(kit, 'chest', chest, .9 * u, 5, 'plate', [.2 * u, .5 * u, .008 * u], { color: '#efe8dc', tip: '#ffffff', rate: .4, dir: 'up', wave: .12 * u, roll: .4 });
    orbit(kit, 'chest', chest, .9 * u, 5, 'shard', [.03 * u, .2 * u], { color: P.glow, mat: 'glow', rate: .4, dir: 'up', wave: .12 * u, phase: .5 });
    fan(kit, 'chest', backAt, 7, 1.15, 'plate', (t) => [.16 * u, (1.25 - .35 * Math.abs(t)) * u, .008 * u], { color: '#efe8dc', tip: P.glow, back: -.35, group: 2, sway: .05, spin: [0, 0, 1, .9] });
    orbit(kit, 'chest', chest?.clone().add(v(0, .35 * u, 0)), 1.35 * u, 8, 'plate', [.14 * u, .4 * u, .008 * u], { color: '#efe8dc', tip: P.glow, rate: -.6, dir: 'up', wave: .3 * u, tilt: .2, group: 3, roll: 1.1 });
    const halo = head?.clone().add(v(0, .1 * u, -.14 * u));
    orbit(kit, 'head', halo, .46 * u, 10, 'shard', [.035 * u, .3 * u], { plane: 'z', color: P.glow, mat: 'glow', rate: .5, group: 3 });
    pair((s, k) => { const f = rig.on('upperarm' + s, 'up'); if (f) for (let i = 0; i < 3; i++) kit.add('plate', 'upperarm' + s, f, [k * (.6 + .2 * i), 1 - .25 * i, -.2], [.1 * u, (.44 - .06 * i) * u, .008 * u], { color: '#efe8dc', tip: P.b }); });
  } },
  'escapement-engine': { family: 'biped', title: 'The Clock That Keeps the Oath', recipe(kit, rig, P, u) {
    // The great wheel on its back, the escapement over its head, and wheels within wheels as it winds up.
    const backAt = rig.on('chest', 'back', -.06 * u), head = rig.on('head', 'up', 0), chest = rig.at('chest');
    if (backAt) { kit.add('gear', 'chest', backAt, [0, 0, -1], [.72 * u, .72 * u, .72 * u], { color: P.a, tip: P.b, mat: 'metal', spin: [0, 0, 1, .5] });
      kit.add('gear', 'chest', backAt.clone().add(v(.62 * u, .5 * u, -.06 * u)), [0, 0, -1], [.34 * u, .34 * u, .34 * u], { color: P.metal, mat: 'metal', spin: [0, 0, 1, -1.05] });
      kit.add('gear', 'chest', backAt.clone().add(v(-.62 * u, .5 * u, -.06 * u)), [0, 0, -1], [.34 * u, .34 * u, .34 * u], { color: P.metal, mat: 'metal', spin: [0, 0, 1, -1.05] });
      kit.add('orb', 'chest', backAt.clone().add(v(0, -.1 * u, -.05 * u)), [0, 1, 0], [.1 * u, .2 * u, .1 * u], { color: P.glow, mat: 'glow' });
      // The pendulum.
      kit.add('rod', 'chest', backAt.clone().add(v(0, 0, -.1 * u)), [0, -1, 0], [.02 * u, 1.05 * u], { color: P.b, mat: 'metal', sway: .32, spin: [0, 0, 1, 2.4], pivot: backAt });
      kit.add('orb', 'chest', backAt.clone().add(v(0, -1.15 * u, -.1 * u)), [0, 1, 0], [.09 * u, .18 * u, .04 * u], { color: P.glow, mat: 'glow', sway: .32, spin: [0, 0, 1, 2.4], pivot: backAt }); }
    pair((s, k) => { const f = rig.on('upperarm' + s, k > 0 ? 'left' : 'right'); if (f) kit.add('gear', 'upperarm' + s, f, [k, 0, 0], [.24 * u, .24 * u, .24 * u], { color: P.a, tip: P.b, mat: 'metal', spin: [1, 0, 0, k * 1.4] }); });
    orbit(kit, 'chest', chest, 1.05 * u, 4, 'gear', [.2 * u, .2 * u, .2 * u], { color: P.metal, mat: 'metal', rate: .7, wave: .2 * u, dir: 'up', group: 2 });
    // Final: the dial: twelve hours in a crown and the hand that sweeps them.
    const dial = head?.clone().add(v(0, .36 * u, 0));
    if (dial) { kit.add('ring', 'head', dial, [0, 1, 0], [.52 * u, 1, .52 * u], { color: P.glow, mat: 'glow', group: 3 });
      orbit(kit, 'head', dial, .52 * u, 12, 'spike', (i) => [.03 * u, (i % 3 ? .16 : .32) * u], { color: P.b, tip: P.glow, mat: (i) => i % 3 ? 'metal' : 'glow', group: 3, lift: 2.4 });
      kit.add('rod', 'head', dial, [1, 0, 0], [.02 * u, .5 * u], { color: P.glow, mat: 'glow', group: 3, spin: [0, 1, 0, 3.2] }); }
  } },
  'bulwark-prime': { family: 'biped', title: 'Last Wall of the Foundry', recipe(kit, rig, P, u) {
    // Projector on one shoulder, tool arm on the other, the command core in its chest, barrier plates in front.
    const chest = rig.on('chest', 'front', .02), mid = rig.at('chest'), head = rig.on('head', 'up', 0);
    const l = rig.on('upperarm_L', 'up'), r = rig.on('upperarm_R', 'up'), fr = rig.on('forearm_R', 'right') ?? rig.at('forearm_R');
    if (l) { kit.add('box', 'upperarm_L', l, [.2, 1, 0], [.2 * u, .3 * u, .24 * u], { color: P.dark, tip: P.metal, mat: 'metal' }); kit.add('rod', 'upperarm_L', l.clone().add(v(0, .2 * u, .1 * u)), [0, .25, 1], [.11 * u, .42 * u], { color: P.metal, mat: 'metal' }); kit.add('orb', 'upperarm_L', l.clone().add(v(0, .25 * u, .5 * u)), [0, 0, 1], [.09 * u, .1 * u, .09 * u], { color: P.glow, mat: 'glow' }); }
    if (r) { kit.add('plate', 'upperarm_R', r, [-.3, 1, 0], [.24 * u, .4 * u, .1 * u], { color: P.dark, tip: P.metal, mat: 'metal' }); for (let i = 0; i < 3; i++) kit.add('rod', 'upperarm_R', r.clone().add(v(-(i - 1) * .1 * u, .3 * u, 0)), [-(i - 1) * .2, 1, -.2], [.016 * u, (.6 + .14 * (i === 1)) * u], { color: P.metal, tip: P.glow, mat: 'metal', group: 2 }); }
    if (fr) { kit.add('rod', 'forearm_R', fr, [-.2, -1, .3], [.06 * u, .7 * u], { color: P.metal, tip: P.dark, mat: 'metal' }); kit.add('spike', 'forearm_R', fr.clone().add(v(-.13 * u, -.66 * u, .2 * u)), [-.2, -1, .3], [.07 * u, .4 * u], { color: P.metal, tip: P.glow, mat: 'metal' }); }
    if (chest) { kit.add('orb', 'chest', chest, [0, 0, 1], [.14 * u, .12 * u, .14 * u], { color: P.glow, mat: 'glow' }); kit.add('band', 'chest', chest.clone().add(v(0, 0, .03 * u)), [0, 0, 1], [.17 * u, .1 * u, .17 * u], { color: P.metal, mat: 'metal' }); }
    // The wall it projects: three plates before it. They fail in phase two and drones take their place.
    orbit(kit, 'chest', mid, 1.0 * u, 3, 'plate', [.3 * u, .8 * u, .02 * u], { color: P.glow, tip: '#ffffff', mat: 'glow', arc: 1.6, from: Math.PI / 2 - .55, dir: 'up', group: 1, phase: 0 });
    orbit(kit, 'chest', mid?.clone().add(v(0, .4 * u, 0)), 1.25 * u, 5, 'box', [.09 * u, .09 * u, .14 * u], { color: P.dark, tip: P.metal, mat: 'metal', rate: 1.1, wave: .2 * u, dir: 'up', group: 2 });
    orbit(kit, 'chest', mid?.clone().add(v(0, .4 * u, 0)), 1.25 * u, 5, 'orb', [.035 * u, .05 * u, .035 * u], { color: P.glow, mat: 'glow', rate: 1.1, wave: .2 * u, dir: 'up', group: 2, phase: .12 });
    if (head) { fan(kit, 'head', head, 3, .5, 'rod', (t) => [.018 * u, (.7 - .2 * Math.abs(t)) * u], { color: P.metal, tip: P.glow, mat: 'metal', group: 3 }); kit.add('ring', 'head', head.clone().add(v(0, .5 * u, 0)), [0, 1, 0], [.4 * u, 1, .4 * u], { color: P.glow, mat: 'glow', group: 3, spin: [0, 1, 0, 1.4] }); }
    back(kit, rig, 'biped', 3, (p, i) => kit.add('box', p.bone, p.at, [0, .2, -1], [.2 * u, .22 * u, .14 * u], { color: P.dark, tip: P.metal, mat: 'metal' }));
  } },
});
export const BOSS_IDS = Object.freeze(Object.keys(BOSSES));

/** Kit.build() output for a boss. `palette`: the creature's own { body, accent, glow }; element from its Oath. */
export function buildBoss(rig, id, element, palette = {}, low = false) {
  const spec = BOSSES[id]; if (!spec) return null;
  const st = ELEMENT_STYLE[element] ?? ELEMENT_STYLE.earth, glow = palette.glow ?? '#ffffff';
  const P = { glow, a: mix(st.a, palette.body ?? st.a, .3), b: mix(st.b, palette.accent ?? st.b, .25), metal: mix('#8a8f98', palette.accent ?? '#c9a45a', .4), dark: mix('#15161c', palette.body ?? '#222', .35) };
  const kit = new Kit(rig); spec.recipe(kit, rig, P, rig.unit);
  return kit.build();
}

/** uGrow targets [always, armour, second form, final form] for a phase index (0 = opening). */
export function growFor(phase) { return phase >= 2 ? [1, 0, 1, 1] : phase >= 1 ? [1, 0, 1, 0] : [1, 1, 0, 0]; }
