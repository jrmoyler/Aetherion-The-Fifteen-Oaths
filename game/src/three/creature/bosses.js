// The fifteen Oath bosses: what each one wears over its body plan, and how it changes as the fight turns.
// Loaded on demand (creature/index.js imports this file the first time a boss is in view).
//
// Every recipe draws on the canon motif of its boss (docs/canon DISTINCT_CREATURE_DESIGNS), has one hero feature that
// can be named from the black outline alone, and is built in four groups (see kit.js): 0 always worn, 1 phase-one armour
// that is shed, 2 unfolds in phase two, 3 in the final phase. The bodies are sculpted (tools/creatures/bosses), their
// surface is lit by bossSkin.js, shapes are in parts.js. Offsets below are bind-pose metres from the joint a piece rides on; the front is +Z.
import { Vector3 } from 'three';
import { Kit, mix } from './kit.js';
import { FINE, THRIFTY, TRUE } from './parts.js';
import { VEIL } from './surface.js';
import { ELEMENT_STYLE } from './dress.js';
import { PEOPLE } from './people.js';
export { PEOPLE };
// The rest of what only a boss needs travels in the same lazy chunk.
export { skinBoss } from './bossSkin.js';
export { Spectacle, STYLE, FALL } from './spectacle.js';

const v = (x, y, z) => new Vector3(x, y, z), TAU = Math.PI * 2, OUT = Math.PI / 2;
const SIDES = [['_L', -1], ['_R', 1]];
const rand = (i) => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };

/** The verbs a recipe is written in. `low` drops what the outline can spare. */
function bench(kit, rig, low) {
  const at = (bone, [x, y, z]) => { const j = rig.at(bone); return j && v(j.x + x, j.y + y, j.z + z); };
  const put = (part, bone, off, dir, size, o = {}) => kit.add(part, bone, at(bone, off), dir, TRUE.has(part) ? [size[1], size[1], size[1]] : size, o.about ? { ...o, pivot: at(bone, o.about) } : o);
  /** The same piece on both sides, truly mirrored; offsets, dir, roll and spin are given for the right (+X) side. */
  const both = (part, bone, [x, y, z], [dx, dy, dz], size, o = {}) => { for (const [s, k] of SIDES) { const b = rig.has(bone + s) ? bone + s : bone; put(part, b, [x * k, y, z], [dx * k, dy, dz], size, k > 0 ? o : { ...o, flip: true, roll: -(o.roll ?? 0), about: o.about && [-o.about[0], o.about[1], o.about[2]], spin: o.spin && [o.spin[0], -o.spin[1], -o.spin[2], o.spin[3]] }); } };
  /** n pieces round a centre. plane 'y' lies flat, 'z' stands up facing front; fn(i, a) → [part, dir offset, size, opts]. */
  const ring = (bone, c, r, n, part, size, o = {}) => {
    const flat = (o.plane ?? 'y') === 'y', count = low && n > 6 ? Math.ceil(n * .6) : n;
    for (let i = 0; i < count; i++) {
      const a = (o.from ?? 0) + (i + (o.phase ?? 0)) / (o.arc ? count - 1 : count) * (o.arc ?? TAU), cx = Math.cos(a), sx = Math.sin(a), tilt = o.tilt ?? 0, w = (o.wave ?? 0) * Math.sin(a * 3 + 1);
      const p = flat ? [c[0] + cx * r, c[1] + w + sx * r * tilt, c[2] + sx * r] : [c[0] + cx * r, c[1] + sx * r, c[2] + w];
      const dir = o.tangent ? [-sx, cx, 0] : o.dir === 'up' ? [0, 1, 0] : flat ? [cx, o.lift ?? .35, sx] : [cx, sx, o.lift ?? 0];
      const s = typeof size === 'function' ? size(i, a) : size, x = o.each ? o.each(i, a) : null;
const own = x?.spin || (x?.sway ? [flat ? -sx : 0, flat ? 0 : 1, flat ? cx : 0, 1.8 + .3 * (i % 3)] : null);   // turns or sways about itself, not about the ring
      put(typeof part === 'function' ? part(i) : part, bone, p, dir, s, { ...o, ...x, about: own ? null : c, spin: own ?? (flat ? [0, 1, -tilt, o.rate ?? 0] : [0, 0, 1, o.rate ?? 0]), roll: o.face ? Math.PI / 2 - a : (x?.roll ?? o.roll) });
    }
  };
  return { at, put, both, ring, low, rig, kit };
}

/**
 * id → { family, title, recipe(bench, P, u) }. P: { glow, a, b, metal, dark }; `title` is the boss bar's fallback.
 * The body itself is sculpted, painted and rigged by tools/creatures/bosses (assets/creatures/bosses/<id>.glb). What is
 * added here is only what a sculpt cannot do: grow, burn, turn, float, and fall off when the fight turns.
 */
export const BOSSES = Object.freeze({
  // A furnace on four legs. Six chimney plates stand over its back, and the regulator that locked is on its chest.
  'furnace-wyrm-vahl': { family: 'quad', title: 'Keeper of the Banked Fire', recipe({ put, both, ring, low }) {
    const slag = '#181210', hot = '#ff7a1e', fire = { color: hot, mat: 'veil', kind: VEIL.flame };
    for (let i = 0; i < 3; i++) both('chimney', i < 2 ? 'chest' : 'spine2', [.17 - .015 * i, [.34, .36, .3][i], [-.02, -.3, -.52][i]], [.34, 1, -.3], [.085, .5 - .05 * i, .085], { color: '#3a2c26', tip: '#c8622a', mat: 'metal', kind: 'iron' });
    put('dial', 'chest', [0, -.06, .36], [0, .1, 1], [.15, .3, .15], { color: '#8a5a30', tip: '#ffb060', mat: 'metal', kind: 'brass' });
    both('blade', 'fore', [.07, -.02, .06], [.35, -.5, 1], [.1, .78, .05], { color: '#4a4440', tip: hot, mat: 'metal' }); // the slag rakes
    // The crust it slept under, thrown off with the first form.
    for (let i = 0; i < 4; i++) put('cluster', i < 2 ? 'chest' : 'spine2', [0, [.36, .4, .42, .3][i], [-.12, -.4, -.36, -.56][i]], [0, 1, -.55], [.17 - .015 * i, .5 - .05 * i, .2], { color: slag, tip: '#6a2a12', kind: 'stone', group: 1 });
    both('cluster', 'upper', [.1, .16, -.04], [.75, 1, -.3], [.12, .34, .12], { color: slag, tip: '#6a2a12', kind: 'stone', group: 1 });
    put('flame', 'tail6', [.0, .04, -.06], [.1, 1, -.5], [.12, .5, .12], fire);
    // Two: the spine opens.
    for (let i = 0; i < (low ? 3 : 5); i++) put('flame', i < 3 ? 'chest' : 'spine2', [0, [.34, .36, .3, .4, .24][i], [.02, -.24, -.5, -.42, -.62][i]], [0, 1, -.8], [.17, .85 - .09 * i, .17], { ...fire, group: 2 });
    for (let i = 0; i < 3; i++) put('flame', 'tail' + (i + 1), [0, .16, -.05], [0, 1, -.6], [.11, .5 - .06 * i, .11], { ...fire, group: 2 });
    // Final: a mane of fire, and the wings alight at the wrist.
    ring('neck2', [0, .1, -.14], .16, low ? 4 : 7, 'flame', (i) => [.13, .72 + .25 * rand(i), .13], { ...fire, plane: 'z', lift: -1.4, arc: Math.PI * 1.1, from: -.05 * Math.PI, group: 3 });
    both('flame', 'wing2', [.04, .5, .08], [.35, 1, -.3], [.2, 1.1, .2], { ...fire, group: 3 });
    both('flame', 'fing1', [0, .06, 0], [.4, 1, -.4], [.16, .8, .16], { ...fire, group: 3 });
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, '#ff7a1e', 2], [1.6, 2.6, '#ffae4a', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
  // An archivist who has kept one ward shut too long: a staff, a quilted coat, and the frame of the ward behind it.
  'glacier-librarian': { family: 'biped', title: 'Keeper of the Cold Wards', recipe({ put, both, ring, low }, P) {
    const ice = '#cfeaff', deep = '#2f6ea8';
    put('rod', 'hand_R', [.02, -.78, .1], [.04, 1, .04], [.026, 2.1, .026], { color: '#4a3a2c', tip: '#b8c8d4', kind: 'bark' });
    put('lantern', 'hand_R', [.1, 1.24, .18], [0, 1, 0], [.1, .24, .1], { color: '#8a7448', tip: ice, mat: 'metal' });
    put('frame', 'chest', [0, -.62, -.5], [0, 1, 0], [.72, 1.85, .3], { color: '#2c4258', tip: ice, mat: 'metal', kind: 'iron' });
    both('plate', 'upperarm', [.07, .1, .02], [.4, -1, .1], [.15, .36, .12], { color: '#7c8a90', tip: '#dfe9ee', kind: 'cloth' });
    ring('chest', [0, .1, 0], 1.45, low ? 2 : 4, 'openbook', [.2, .27, .22], { dir: 'up', rate: .28, wave: .3, face: true, phase: .5, color: '#1c3a5c', tip: '#dcecf6', kind: 'leather' });
    // Rime on the shoulders and up the back; it breaks away.
    both('cluster', 'upperarm', [.02, .14, -.06], [.5, 1, -.35], [.14, .42, .14], { color: deep, tip: ice, kind: 'ice', group: 1 });
    for (let i = 0; i < 3; i++) put('cluster', 'chest', [(i - 1) * .16, .1 - .1 * Math.abs(i - 1), -.3], [(i - 1) * .4, 1, -.7], [.12, .46 - .1 * Math.abs(i - 1), .12], { color: deep, tip: ice, kind: 'ice', group: 1 });
    // Two: loose leaves in a gale, and a crown of icicles above the crown.
    ring('chest', [0, .1, 0], 1.25, low ? 7 : 14, 'page', (i) => [.11, .28, .09], { dir: 'up', rate: .8, wave: 1.1, face: true, color: '#dcecf6', tip: '#8fc4ea', kind: 'paper', group: 2 });
    ring('head', [0, .62, 0], .3, 8, 'shard2', (i) => [.035, i % 2 ? .24 : .42, .035], { dir: 'up', rate: .5, color: deep, tip: ice, kind: 'ice', group: 2 });
    // Final: its own wings of ice, a shard to every feather, and the last page written on the air behind it.
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 1.2 - i * .27; put('shard2', 'chest', [k * .14, .1, -.34], [k * Math.cos(a), Math.sin(a), -.35], [.075, 1.75 - .14 * i, .05], { color: deep, tip: ice, kind: 'ice', group: 3, sway: .05, spin: [0, 0, 1, 1.2] }); }
    put('disc', 'chest', [0, .5, -.55], [0, .15, 1], [1.05, 1.05, 1.05], { color: P.glow, mat: 'veil', kind: VEIL.script, group: 3, spin: [0, .15, 1, .2] });
  } },
  // A relay hung between four cables. It is still calling a station that does not answer.
  'thunderhead-colossus': { family: 'biped', title: 'The Ridge Still Calling', recipe({ put, both, ring, low }, P) {
    const cu = '#a8602f', dark = '#1c222e', arc = '#d8ccff';
    for (const z of [.5, -.75]) both('chain', 'chest', [.5, .34, z * .5], [1, .62, z], [.045, 1.7], { color: '#4a5260', tip: cu, mat: 'metal' });
    for (let i = 0; i < 3; i++) both('fin', 'chest', [.34 + .03 * i, .2 - .26 * i, -.16], [1, .25 - .3 * i, -.35], [.16, .95 - .1 * i, .1], { color: '#39455a', tip: arc, kind: 'membrane', sway: .05, spin: [0, 0, 1, 1.1 + .2 * i] });
    // Two coils behind the shoulder pods.
    both('coil', 'chest', [.42, .5, -.42], [.28, 1, -.35], [.15, .85, .15], { color: cu, tip: '#e0a060', mat: 'metal', kind: 'brass' });
    both('orb', 'chest', [.64, 1.16, -.7], [0, 1, 0], [.09, .18, .09], { color: arc, mat: 'glow' });
    // Insulators down the back; shed.
    for (let i = 0; i < 3; i++) put('coil', 'chest', [0, .3 - .3 * i, -.46], [0, .3, -1], [.15, .24, .15], { color: '#c8ccd8', tip: dark, kind: 'porcelain', group: 1 });
    // Two: the charge stands off it in hoops.
    for (const [r, tilt, rate] of [[1.05, .35, 1.6], [1.25, -.45, -1.2]]) put('hoop', 'chest', [0, .1, 0], [tilt, 1, .12], [r, 1, r], { color: arc, mat: 'glow', group: 2, spin: [tilt, .4, 1, rate] });
    both('bolt', 'hand', [.0, -.2, .1], [.15, -1, .3], [.08, .7, .08], { color: arc, mat: 'glow', group: 2 });
    // Final: a crown of lightning.
    ring('head', [0, .5, -.15], .5, low ? 6 : 10, 'bolt', (i) => [.06, .75 + .55 * rand(i), .06], { lift: 1.5, rate: .7, color: arc, mat: 'glow', group: 3 });
    put('disc', 'chest', [0, 1.5, -.2], [0, 1, .1], [1.5, 1.5, 1.5], { color: P.glow, mat: 'veil', kind: VEIL.disc, group: 3, spin: [0, 1, .1, .7] });
  } },
  // What keeps the nursery. Reef has grown on it, and three pairs of paddles push the wake.
  'abyssal-maw': { family: 'serpent', title: 'Guardian of the Nursery Reef', recipe({ put, both, ring, low }, P) {
    const lit = P.glow, fin = '#123a5c';
    for (let i = 0; i < 3; i++) both('fin', 'spine' + (8 - 2 * i), [.12, -.02, .02], [1, -.18, -.35], [.2, .85 - .1 * i, .12], { color: '#1d4a5e', tip: '#8fd0c4', kind: 'membrane', sway: .16, spin: [0, 0, 1, 1.3 + .1 * i] });
    // Lures on long stalks before the face.
    both('whip', 'head', [.1, .28, .12], [.5, 1, .9], [1, .75], { color: fin, tip: lit, kind: 'membrane', sway: .16, spin: [1, 0, 0, 1.6] });
    // A collar of old coral; shed.
    for (let i = 0; i < 4; i++) put('cluster', 'spine' + (5 + i), [0, .06, -.24], [0, .5, -1], [.12, .34, .12], { color: '#23404a', tip: '#7ab8b0', kind: 'stone', group: 1 });
    // Two: fins open all down its back.
    for (let i = 0; i < (low ? 4 : 6); i++) put('fin', 'spine' + (9 - i), [0, .04, -.16], [0, .75, -1], [.17, .72 - .05 * Math.abs(i - 2), .17], { color: fin, tip: lit, kind: 'membrane', roll: OUT, group: 2, sway: .1, spin: [0, 1, 0, 1.7] });
    both('fin', 'hood', [.06, .0, -.04], [1, .35, -.25], [.3, .9, .2], { color: fin, tip: lit, kind: 'membrane', group: 2, sway: .12, spin: [0, 1, 0, 2.1] });
    // Final: the water it brought with it.
    for (const [y, r, rate] of [[-.75, 1.05, 1.1], [.05, .8, -1.5]]) put('disc', 'spine6', [0, y, 0], [.08, 1, .05], [r, r, r], { color: lit, mat: 'veil', kind: VEIL.disc, group: 3, spin: [.08, 1, .05, rate] });
    ring('spine7', [0, .1, 0], .95, low ? 6 : 12, 'orb', (i) => [.04 + .03 * rand(i), .1, .05], { rate: -.9, wave: .5, color: lit, mat: 'glow', group: 3 });
  } },
  // Blind, and listening. It strikes the ground with the fork of its jaw and feels what answers.
  'geode-titan': { family: 'biped', title: 'Surveyor of the Ground', recipe({ put, both, ring, low }) {
    const deep = '#3a1470', gem = '#c89cff', rock = '#3a322e', am = { color: deep, tip: gem, kind: 'ice' };
    both('shield', 'upperarm', [.2, .2, .06], [.25, 1, .05], [.36, .78, .2], { color: '#4c4038', tip: '#a08c78', kind: 'stone', roll: OUT });
    both('rod', 'head', [.09, -.04, .2], [.06, -.12, 1], [.036, .7, .036], { color: '#6c6470', tip: gem, mat: 'metal' }); // the tuning fork
    put('band', 'head', [0, -.02, .2], [0, 0, 1], [.13, .1, .1], { color: '#6c6470', tip: gem, mat: 'metal' });
    both('cluster', 'upperarm', [.12, .24, -.08], [.45, 1, -.15], [.2, .62, .2], am);
    for (let i = 0; i < 4; i++) put('cluster', 'chest', [[-.3, .26, 0, -.08][i], [.6, .5, .3, .02][i], [-.38, -.4, -.5, -.52][i]], [[-.3, .3, 0, -.1][i], 1, -.8], [.19 - .02 * i, .72 - .1 * i, .19], am);
    both('cluster', 'forearm', [.24, -.12, -.06], [1, .55, -.2], [.12, .36, .12], am);
    // Country rock on the shoulders; it cracks off.
    both('rock2', 'upperarm', [.06, .02, .1], [.4, 1, .1], [.26, .34, .28], { color: rock, tip: '#6a5c50', group: 1 });
    put('rock3', 'chest', [0, .36, -.36], [0, 1, -.6], [.34, .4, .26], { color: rock, tip: '#6a5c50', group: 1 });
    // Two: it comes up through the skin.
    both('cluster', 'chest', [.3, -.02, .42], [.4, .35, 1], [.14, .4, .14], { ...am, group: 2 });
    both('cluster', 'shin', [.14, .06, .2], [.4, .6, 1], [.13, .36, .13], { ...am, group: 2 });
    both('cluster', 'hand', [.0, -.3, .16], [.1, -.6, 1], [.15, .4, .15], { ...am, group: 2 });
    // Final: the whole back stands open, and what broke loose circles it.
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .36; put('shard2', 'chest', [Math.sin(a) * .3, .4, -.42], [Math.sin(a), Math.cos(a), -.45], [.15, 1.85 - .16 * Math.abs(i - 3), .13], { ...am, group: 3 }); }
    ring('chest', [0, .1, 0], 1.75, low ? 5 : 9, 'shard2', (i) => [.08, .3 + .25 * rand(i), .08], { dir: 'up', rate: .45, wave: .6, ...am, group: 3 });
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, '#e6d2ff', 2], [1.6, 2.6, '#d8b4ff', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
  // One robe, and everybody who ever sang in it.
  'hollow-chorus': { family: 'wraith', title: 'Every Voice but One', recipe({ put, both, ring, low }, P) {
    const pale = '#f2e8d8', red = '#a82818', mask = { color: pale, tip: red, kind: 'porcelain' };
    // The mask in the hood, and four more that wait their turn.
    put('mask', 'head', [0, -.2, .13], [0, 1, .1], [.105, .28, .12], mask);
    ring('chest', [0, .42, -.1], .95, low ? 3 : 5, 'mask', [.15, .4, .17], { plane: 'z', arc: Math.PI * 1.05, from: -.025 * Math.PI, dir: 'up', ...mask, sway: .12, each: () => ({ sway: .12, roll: 0 }) });
    both('banner', 'chest', [.16, .16, .3], [0, -1, .08], [.075, 1.05, .08], { color: red, tip: '#5a0e0a', kind: 'cloth', sway: .06, spin: [1, 0, 0, 1.3], group: 1 });
    // Two: the score is written on the air.
    for (const [y, r, rate] of [[.05, .95, .5], [-.55, 1.15, -.35]]) put('disc', 'chest', [0, y, 0], [.1, 1, .16], [r, r, r], { color: '#ffb49a', mat: 'veil', kind: VEIL.script, group: 2, spin: [.1, 1, .16, rate] });
    ring('chest', [0, .1, 0], 1.25, low ? 4 : 7, 'mask', [.13, .34, .15], { dir: 'up', rate: .5, wave: .5, face: true, ...mask, group: 2 });
    // Final: the whole choir, a rose window of faces.
    ring('chest', [0, .7, -.5], 1.05, low ? 8 : 13, 'mask', (i) => [i % 2 ? .13 : .17, i % 2 ? .34 : .44, .17], { plane: 'z', dir: 'up', each: () => ({ sway: .07 }), ...mask, group: 3 });
    put('disc', 'chest', [0, .7, -.56], [0, 0, 1], [1.3, 1.3, 1.3], { color: P.glow, mat: 'veil', kind: VEIL.disc, group: 3, spin: [0, 0, 1, .15] });
  } },
  // Many trunks and one harvest. The seed chambers hang where the fruit should, and the tendrils lift the paving.
  'elder-graft-behemoth': { family: 'biped', title: 'What the Harvest Grew From', recipe({ put, both, ring, low }, P) {
    const bark = '#2a1e16', leaf = '#3c5220', gold = '#d8a838';
    for (const [x, y, z, h] of [[.34, .16, .26, .42], [.2, -.16, .36, .34], [.44, .42, -.08, .36]]) both('flask', 'chest', [x, y, z], [.1, -1, .15], [.12, h, .12], { color: '#6a3c20', tip: gold, kind: 'liquid', sway: .06, spin: [1, 0, 0, 1.2] });
    for (const z of [.14, -.3]) both('whip', 'hips', [.2, -.1, z], [.8, -.5, z], [1, 1.15], { color: bark, tip: leaf, kind: 'bark', sway: .1, spin: [0, 1, 0, .9 + z] });
    both('bough', 'chest', [.3, .3, -.28], [.55, 1, -.5], [1, 1.25], { color: bark, tip: '#5a4430', kind: 'bark' });
    both('foliage', 'chest', [.86, 1.32, -.8], [.3, 1, -.2], [.46, .5, .46], { color: leaf, tip: '#8a9a3a' });
    if (!low) both('foliage', 'chest', [.6, .98, -.64], [.3, 1, -.2], [.32, .36, .32], { color: '#2c4018', tip: leaf });
    // Iron bands of whoever tried to hold it; they burst.
    both('band', 'forearm', [.06, -.2, .02], [.3, 1, 0], [.2, .22, .2], { color: '#3a3632', tip: '#7a6a58', mat: 'metal', group: 1 });
    both('band', 'shin', [0, -.12, 0], [0, 1, 0], [.24, .22, .24], { color: '#3a3632', tip: '#7a6a58', mat: 'metal', group: 1 });
    // Two: every graft flowers.
    for (let i = 0; i < (low ? 4 : 7); i++) put('petal', 'head', [0, .3, -.06], [Math.cos(i * 1.05), .55, Math.sin(i * 1.05)], [.13, .46, .13], { color: gold, tip: '#fff0b0', group: 2 });
    both('bough', 'upperarm', [.02, .14, -.1], [.7, 1, -.3], [1, .95], { color: bark, tip: gold, kind: 'bark', group: 2 });
    both('foliage', 'upperarm', [.62, 1.0, -.38], [.4, 1, 0], [.38, .42, .38], { color: '#8a7a24', tip: gold, group: 2 });
    // Final: seeds of light, falling up.
    ring('chest', [0, .3, 0], 1.5, low ? 7 : 14, 'orb', (i) => [.04 + .03 * rand(i), .11, .05], { rate: .5, wave: .9, color: P.glow, mat: 'glow', group: 3 });
    for (let i = 0; i < 5; i++) { const a = (i - 2) * .42; put('bough', 'chest', [Math.sin(a) * .2, .4, -.4], [Math.sin(a), 1, -.35], [1, 2 - .2 * Math.abs(i - 2)], { color: bark, tip: P.glow, kind: 'bark', roll: i, group: 3 }); }
  } },
  // A still that learned to walk. Condenser ribs over the boiler, a siphon for a tail; its patient never came back for the draught.
  'mother-of-vials': { family: 'spider', title: 'The Brewing Dark', recipe({ put, both, ring, low }, P) {
    const brass = '#9a7a40', acid = P.glow, vial = { color: '#2c3a10', tip: brass, kind: 'liquid' };
    for (let i = 0; i < 4; i++) both('rib', 'abdomen', [.1, .42, -.14 - .24 * i], [.3, .55, -.1], [1, .68 - .05 * Math.abs(i - 1)], { color: brass, tip: '#e0c078', mat: 'metal', kind: 'brass' });
    put('pipe', 'abdomen', [0, .12, -.98], [0, .55, -1], [.09, .8, .09], { color: brass, tip: acid, mat: 'metal', kind: 'brass' });
    put('whip', 'abdomen', [0, .5, -1.6], [0, .5, -1], [1, .9], { color: brass, tip: acid, mat: 'metal', roll: OUT, sway: .08, spin: [1, 0, 0, 1.1] });
    // Racked across the abdomen, still working.
    for (const [x, y, z, s] of [[.2, .62, -.34, 1], [.38, .5, -.62, .85], [.16, .66, -.78, 1.1], [.4, .42, -.28, .7]]) both('vial', 'abdomen', [x, y, z], [x * 1.5, 1, z * .25], [.095 * s, .34 * s, .095 * s], vial);
    put('flask', 'abdomen', [0, .7, -.56], [0, 1, -.1], [.15, .46, .15], vial);
    // The still's plating; shed.
    for (let i = 0; i < 3; i++) put('band', 'abdomen', [0, .3, -.24 - .3 * i], [0, .12, 1], [.52 - .05 * Math.abs(i - 1), .2, .48], { color: brass, tip: '#d8b468', mat: 'metal', kind: 'brass', group: 1 });
    // Two: what was in them.
    for (let i = 0; i < (low ? 3 : 5); i++) put('flame', 'abdomen', [[0, .26, -.26, .16, -.16][i], .58, [-.5, -.36, -.36, -.8, -.8][i]], [[0, .4, -.4, .3, -.3][i], 1, -.2], [.16, .7, .16], { color: acid, mat: 'veil', kind: VEIL.flame, group: 2 });
    both('spike', 'femur1', [-.04, .2, .02], [.4, 1, .3], [.04, .34], { color: '#14160e', tip: acid, group: 2 });
    // Final: the whole pharmacy in the air.
    ring('abdomen', [0, .5, -.3], 1.25, low ? 5 : 9, 'vial', (i) => [.1, .32, .1], { dir: 'up', rate: .6, wave: .4, ...vial, group: 3 });
    put('disc', 'hips', [0, -.66, -.2], [0, 1, 0], [1.7, 1.7, 1.7], { color: acid, mat: 'veil', kind: VEIL.disc, group: 3, spin: [0, 1, 0, .4] });
  } },
  // A lens that was set to watch. Six petals close round one gold iris.
  'seraph-last-light': { family: 'wraith', title: 'The Lens That Judges', recipe({ put, both, ring, low }, P) {
    const gold = '#d8a850', pale = '#fff2cc', au = { color: gold, tip: pale, mat: 'metal', kind: 'gilt' };
    ring('head', [0, .1, .02], .17, 6, 'petal', [.13, .5, .1], { plane: 'z', ...au, lift: .12, sway: .05 });
    put('eye', 'head', [0, -.03, .2], [0, 1, 0], [.15, .26, .15], { color: '#fff6dc', tip: gold, kind: 'porcelain' });
    both('shield', 'chest', [.42, -.52, .2], [.12, 1, .1], [.17, .62, .12], { color: '#b88a3c', tip: pale, mat: 'metal', kind: 'gilt', sway: .03, spin: [0, 1, 0, .8] });
    // The halo: two hoops and the rays between them.
    put('hoop', 'head', [0, .16, -.24], [0, 0, 1], [.42, 1, .42], au); put('ring', 'head', [0, .16, -.26], [0, 0, 1], [.54, .54, .54], { ...au, spin: [0, 0, 1, .15] });
    ring('head', [0, .16, -.25], .56, low ? 8 : 16, 'blade', (i) => [.028, i % 2 ? .16 : .32, .02], { plane: 'z', rate: .15, ...au });
    // Breastplate and pauldrons; shed.
    both('petal', 'chest', [.07, -.06, .13], [.35, 1, .25], [.09, .3, .08], { ...au, group: 1 });
    // Two: a second pair of wings, of light.
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const a = .5 - i * .3; put('feather', 'chest', [k * .1, .16, -.24], [k * Math.cos(a), Math.sin(a), -.3], [.1, 1.45 - .1 * i, .08], { color: gold, tip: '#fffbe8', mat: 'glow', group: 2, sway: .1, spin: [0, 0, 1, 1.4] }); }
    // Final: a third, and wheels within wheels, with eyes.
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 1.45 - i * .2; put('feather', 'chest', [k * .1, .2, -.26], [k * Math.cos(a), Math.sin(a), -.3], [.12, 2 - .12 * i, .08], { color: gold, tip: '#fffbe8', mat: 'glow', group: 3, sway: .07, spin: [0, 0, 1, 1.1] }); }
    for (const [r, axis, rate] of [[1.3, [1, .5, 0], .5], [1.46, [-.5, 1, .3], -.4]]) put('hoop', 'chest', [0, .1, 0], axis, [r, 1, r], { ...au, group: 3, spin: [.2, 1, .1, rate] });
    ring('chest', [0, .1, 0], 1.38, low ? 5 : 9, 'eye', [.1, .13, .1], { rate: -.4, wave: .3, face: true, dir: 'up', color: pale, tip: gold, kind: 'porcelain', group: 3 });
  } },
  // Three sacs, a skirt of filaments and the stones it carries for weight. It is a colony, and it is only passing.
  'gravemass': { family: 'biped', title: 'A Colony Passing Over', recipe({ put, both, ring, low }, P) {
    const stone = '#1a1822', lit = '#a078ff', orbit = { color: stone, tip: lit, kind: 'stone' };
    for (const [x, y, z, r] of [[0, .78, -.2, .52], [.5, .5, -.3, .4], [-.5, .54, -.3, .38]]) put('orb', 'chest', [x, y, z], [x * .3, 1, 0], [r, r * 2.3, r], { color: '#3a2c5e', tip: '#b8a0ec', kind: 'membrane', sway: .04, spin: [0, 0, 1, .7 + r] });
    for (let i = 0; i < (low ? 5 : 9); i++) { const a = i / (low ? 5 : 9) * TAU; put('whip', 'hips', [Math.cos(a) * .36, .05, Math.sin(a) * .3], [Math.cos(a) * .35, -1, Math.sin(a) * .35], [1, 1.2 + .4 * rand(i)], { color: '#2a2044', tip: lit, kind: 'membrane', roll: a, sway: .1, spin: [1, 0, .4, .8 + .2 * rand(i + 3)] }); }
    ring('chest', [0, -.1, -.1], 1.6, low ? 5 : 9, (i) => ['rock', 'rock2', 'rock3'][i % 3], (i) => [.1 + .1 * rand(i), .2 + .16 * rand(i + 4), .13], { rate: .35, tilt: .22, wave: .15, ...orbit });
    both('rock3', 'upperarm', [.12, .12, -.06], [.6, 1, -.2], [.2, .28, .22], { ...orbit, group: 1 });
    put('rock2', 'chest', [0, .1, -.4], [0, .7, -1], [.3, .3, .3], { ...orbit, group: 1 });
    // Two: an accretion disc.
    put('disc', 'chest', [0, -.1, 0], [.22, 1, .3], [1.7, 1.7, 1.7], { color: lit, mat: 'veil', kind: VEIL.disc, group: 2, spin: [.22, 1, .3, 1.1] });
    both('shard2', 'upperarm', [.04, .2, -.1], [.5, 1, -.3], [.1, .72, .09], { color: '#22144a', tip: '#d8c4ff', kind: 'ice', group: 2 });
    // Final: the thing itself, over its head, with a ring of its own.
    put('orb', 'chest', [0, 1.5, -.35], [0, 1, 0], [.34, .68, .34], { color: '#030206', tip: '#0a0614', kind: 'leather', group: 3 });
    put('disc', 'chest', [0, 1.84, -.35], [.3, 1, .45], [.95, .95, .95], { color: '#d0b8ff', mat: 'veil', kind: VEIL.disc, group: 3, spin: [.3, 1, .45, 2] });
    ring('chest', [0, .4, 0], 2.05, low ? 6 : 11, 'shard2', (i) => [.07, .3 + .35 * rand(i), .07], { rate: -.5, tilt: -.3, wave: .4, color: '#22144a', tip: '#d8c4ff', kind: 'ice', group: 3 });
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, lit, 2], [1.6, 2.6, '#ff9ad8', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
  // A courthouse door that walks. There is nobody in it, and the bar still comes down.
  'absent-magistrate': { family: 'wraith', title: 'Judgment in Absentia', recipe({ put, both, ring, low }, P) {
    const dark = '#18121c', lit = P.glow, gilt = { color: '#8a6430', tip: '#e8c070', mat: 'metal', kind: 'gilt' };
    put('frame', 'chest', [0, -1.35, -.3], [0, 1, 0], [1, 2.75, .42], { color: '#2c2226', tip: '#9a7444', kind: 'stone' });
    both('chain', 'chest', [.3, .62, .34], [0, -1, 0], [.03, .55], gilt);
    put('rod', 'chest', [-.52, .02, .36], [1, 0, 0], [.055, 1.04, .055], { ...gilt, sway: .05, spin: [1, 0, 0, 1.1] }); // the seal bar
    // Scales, one to a side, on nothing.
    both('chain', 'chest', [.98, -.28, -.1], [0, 1, 0], [.03, .62], gilt);
    both('band', 'chest', [.98, -.32, -.1], [0, 1, 0], [.2, .16, .2], { ...gilt, sway: .05, spin: [1, 0, 0, 1.2] });
    // The order of the court, over the shoulders; shed.
    both('blade', 'upperarm', [.04, .1, -.04], [.7, 1, -.3], [.07, .5, .03], { ...gilt, group: 1 });
    put('banner', 'chest', [0, .02, .2], [0, -1, .06], [.11, 1.1, .1], { color: '#4a1020', tip: '#1c0610', kind: 'cloth', group: 1, sway: .05, spin: [1, 0, 0, 1.1] });
    // Two: the statute, in rings.
    for (const [y, r, rate] of [[.3, .8, .45], [-.2, 1.05, -.3], [-.75, 1.25, .22]]) put('disc', 'chest', [0, y, 0], [.06, 1, .1], [r, r, r], { color: lit, mat: 'veil', kind: VEIL.script, group: 2, spin: [.06, 1, .1, rate] });
    // Final: a jury of blades and the door they came in by.
    ring('chest', [0, .55, -.45], .7, low ? 7 : 11, 'blade', (i) => [.075, 1.15 - .2 * (i % 2), .03], { plane: 'z', arc: Math.PI * 1.15, from: -.075 * Math.PI, color: dark, tip: lit, mat: 'metal', group: 3 });
    put('gap', 'chest', [0, -1.6, -.75], [0, 1, 0], [.8, 3, .3], { color: lit, mat: 'veil', kind: VEIL.door, group: 3 });
  } },
  // The first champion to lend against blood. Cords run to everyone who signed, and what was paid is carried in a harness.
  'crimson-rite': { family: 'quad', title: 'Bearer of the First Debt', recipe({ put, both, ring, low }, P) {
    const gold = { color: '#a87830', tip: '#ffe0a0', mat: 'metal', kind: 'gilt' }, blood = '#ff3a48';
    for (let i = 0; i < 3; i++) both('vial', 'chest', [.13 + .07 * i, .14 - .13 * i, .3 - .05 * i], [.25, 1, .2], [.055, .2, .055], { color: '#5a0a14', tip: '#d8b060', kind: 'liquid' });
    for (const [x, y] of [[.9, .5], [1, -.12]]) both('chain', 'chest', [.14, .04, .2], [x, y, .35], [.03, 1.15], { color: '#7a1420', tip: blood, kind: 'cloth' });
    both('plate', 'chest', [.16, .22, .2], [.25, -1, .2], [.17, .42, .12], { color: '#4a0c14', tip: '#a85040', mat: 'metal' });
    // The regalia of the rite: a crown between the horns, bands on the arms.
    ring('head', [0, .2, -.1], .13, low ? 5 : 8, 'blade', (i) => [.026, i % 2 ? .2 : .32, .016], { lift: 1.8, ...gold });
    both('band', 'fore', [-.02, -.12, .04], [0, 1, -.2], [.12, .14, .12], gold);
    both('banner', 'chest', [.18, -.05, .28], [.1, -1, .12], [.08, .95, .08], { color: '#7a0c18', tip: '#2a0408', kind: 'cloth', group: 1, sway: .07, spin: [1, 0, 0, 1.4] });
    both('petal', 'scap', [.12, .14, .06], [.7, 1, 0], [.12, .4, .1], { ...gold, group: 1 });
    // Two: the blood answers.
    ring('chest', [0, .0, 0], 1.1, low ? 6 : 11, 'shard2', (i) => [.045, .28 + .22 * rand(i), .045], { rate: .8, wave: .5, dir: 'up', color: '#7a0814', tip: blood, kind: 'ice', group: 2 });
    both('flame', 'wing2', [.06, .4, .0], [.3, 1, -.4], [.16, .8, .16], { color: blood, mat: 'veil', kind: VEIL.flame, group: 2 });
    // Final: the altar's window behind it, and a train of thorns.
    put('disc', 'chest', [0, .55, -.6], [0, .1, 1], [1.35, 1.35, 1.35], { color: P.glow, mat: 'veil', kind: VEIL.script, group: 3, spin: [0, .1, 1, .25] });
    for (let i = 0; i < 9; i++) { const a = (i - 4) * .36; put('horn', 'chest', [Math.sin(a) * .16, .16, -.34], [Math.sin(a), Math.cos(a) + .15, -.6], [1, 1.2 - .07 * Math.abs(i - 4)], { color: '#3a0a10', tip: blood, roll: i, group: 3 }); }
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, '#e01c30', 2], [1.6, 2.6, '#ff5a68', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
  // A letter that read its reader.
  'the-unfolded': { family: 'biped', title: 'That Which Was Folded', recipe({ put, both, ring, low }, P) {
    const paper = { color: '#efe7da', tip: '#c8b8d8', kind: 'paper' }, ink = '#3a2450';
    // Fans of folded sheet for wings, and one for a crest.
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const a = 1.15 - i * .3; put('page', 'chest', [k * .1, .12, -.22], [k * Math.cos(a), Math.sin(a), -.35], [.15, 1.2 - .09 * i, .14], { ...paper, tip: i % 2 ? '#c8b8d8' : ink, sway: .07, spin: [0, 0, 1, 1.5] }); }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; put('blade', 'head', [Math.sin(a) * .08, .26, -.14], [Math.sin(a), Math.cos(a), -.4], [.05, .55 - .07 * Math.abs(i - 2), .02], { ...paper, group: 1 }); }
    both('fold', 'upperarm', [.04, .06, 0], [.6, 1, -.2], [1, .36], { ...paper, group: 1 });
    // Two: it goes on unfolding.
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const a = .1 - i * .26; put('page', 'chest', [k * .1, .0, -.24], [k * Math.cos(a), Math.sin(a), -.4], [.17, 1.55 - .1 * i, .16], { color: '#e8dcf0', tip: '#9a5cc8', kind: 'paper', group: 2, sway: .09, spin: [0, 0, 1, 1.2] }); }
    ring('chest', [0, .2, 0], 1.15, low ? 5 : 9, 'page', [.09, .22, .08], { dir: 'up', rate: .9, wave: .7, face: true, ...paper, group: 2 });
    // Final: the sentence it was, and the eyes it was for.
    for (const [r, axis, rate] of [[1.2, [.2, 1, .3], .5], [1.45, [-.3, 1, .1], -.35]]) put('disc', 'chest', [0, 0, 0], axis, [r, r, r], { color: P.glow, mat: 'veil', kind: VEIL.script, group: 3, spin: [...axis, rate] });
    ring('head', [0, .2, -.3], .62, low ? 5 : 9, 'eye', (i) => [.075 + .03 * (i % 2), .12, .08], { plane: 'z', dir: 'up', each: () => ({ sway: .06 }), color: '#f4ecff', tip: ink, kind: 'porcelain', group: 3 });
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, P.glow, 2], [1.6, 2.6, '#ffe6b0', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
  // It keeps the hour. The hour does not thank it.
  'escapement-engine': { family: 'biped', title: 'The Second That Waits', recipe({ put, both, ring, low }, P) {
    const brass = '#a8803e', pale = '#ffe2a0', cog = { color: brass, tip: pale, mat: 'metal', kind: 'brass' };
    // The train on its back, meshed and turning.
    put('gear', 'chest', [0, .34, -.6], [0, 0, 1], [.74, .8, .74], { ...cog, spin: [0, 0, 1, .4] });
    both('cog', 'chest', [.7, .82, -.52], [0, 0, 1], [.3, .5, .3], { ...cog, color: '#1c5a5c', spin: [0, 0, 1, -1] });
    both('cog', 'chest', [.66, -.12, -.52], [0, 0, 1], [.24, .45, .24], { ...cog, spin: [0, 0, 1, -1.2] });
    // Key and case; thrown.
    both('blade', 'upperarm', [.26, .22, -.02], [.8, .7, 0], [.09, .42, .04], { color: '#0f4a50', tip: pale, mat: 'metal', kind: 'gilt', group: 1 });
    // Two: the hands come off the dial.
    ring('chest', [0, .34, -.72], .3, 12, 'hand', (i) => [.055, i % 3 ? .95 : 1.35, .04], { plane: 'z', rate: -.35, ...cog, kind: 'gilt', group: 2 });
    put('dial', 'chest', [0, .34, -.66], [0, 1, 0], [.5, .5, .5], { ...cog, group: 2 });
    // Final: the heavens it was built to follow.
    for (const [r, axis, rate] of [[1.5, [1, .4, 0], 1], [1.68, [-.4, 1, .3], -.8], [1.86, [.1, .3, 1], .6]].slice(low ? 1 : 0)) put('hoop', 'chest', [0, 0, 0], axis, [r, 1, r], { ...cog, kind: 'gilt', group: 3, spin: [.2, 1, .3, rate] });
    put('disc', 'chest', [0, .34, -.8], [0, 0, 1], [1.5, 1.5, 1.5], { color: P.glow, mat: 'veil', kind: VEIL.script, group: 3, spin: [0, 0, 1, -.2] });
  } },
  // A siege chassis that finished its orders and looked for more. The bed is loaded; the service arms still fetch.
  'bulwark-prime': { family: 'biped', title: 'The Wall That Walks', recipe({ put, both, ring, low }, P) {
    const steel = '#3c4248', dark = '#14161a', amber = P.glow, gun = { color: dark, tip: '#6a7078', mat: 'metal' };
    put('bracket', 'chest', [0, .3, -.62], [0, 1, -.15], [.52, .34, .36], { color: steel, tip: '#8a929a', mat: 'metal' });
    for (const x of [-.24, .24]) put('box', 'chest', [x, .64, -.66], [0, 1, -.15], [.2, .3, .2], { color: '#5a4630', tip: '#b88a4a' });
    both('rod', 'chest', [.34, .34, -.34], [1, .5, .5], [.05, .8, .05], { color: dark, tip: '#8a929a', mat: 'metal', sway: .08, spin: [0, 1, 0, .9] });
    both('hammer', 'chest', [1.0, .66, .02], [.25, -.2, 1], [.16, .6, .16], { color: steel, tip: '#d8701c', mat: 'metal', sway: .08, spin: [0, 1, 0, .9] });
    both('barrel', 'chest', [.5, .72, -.3], [0, .06, 1], [.13, .95, .13], gun);
    // The field: panes of light you can see it through, and what holds them up.
    for (let i = -1; i <= 1; i++) put('pane', 'hips', [i * 1.12, -1.45, 1.7 - .45 * Math.abs(i)], [0, 1, 0], [.6, 1.65, .4], { color: amber, mat: 'veil', kind: VEIL.hex, group: 1, roll: i * .72 });
    ring('hips', [0, 1.6, .3], 1.6, 3, 'drone', [.15, .22, .15], { arc: Math.PI * .8, from: Math.PI * .1, dir: 'up', face: true, color: steel, tip: '#d8701c', mat: 'metal', group: 1 });
    // Two: no more wall; guns.
    both('barrel', 'chest', [.5, 1.02, -.3], [0, .12, 1], [.1, 1.1, .1], { ...gun, tip: amber, group: 2 });
    both('barrel', 'forearm', [.28, -.2, .1], [0, -.6, 1], [.1, .8, .1], { ...gun, tip: amber, group: 2 });
    for (let i = 0; i < (low ? 3 : 6); i++) put('barrel', 'chest', [-.3 + (i % 3) * .3, .1 + Math.floor(i / 3) * .3, -.55], [0, 1, -.8], [.11, .42, .11], { ...gun, group: 2 });
    // Final: the field comes back as a crown, and everything it has left flies.
    ring('chest', [0, .1, 0], 1.85, 6, 'pane', [.62, 1.4, .4], { dir: 'up', rate: .5, face: true, color: amber, mat: 'veil', kind: VEIL.hex, group: 3 });
    ring('chest', [0, 1.25, -.2], 1.1, 5, 'drone', [.17, .25, .17], { dir: 'up', rate: -.7, face: true, color: steel, tip: '#d8701c', mat: 'metal', group: 3 });
    // It sheds sparks once it opens, and a storm of them at the end.
    for (const [r, tall, color, group] of [[1.15, 2, '#ffb040', 2], [1.6, 2.6, '#ffb040', 3]]) put('flame', 'chest', [0, -.3, 0], [0, 1, 0], [r, tall, r], { color, mat: 'veil', kind: VEIL.embers, group });
  } },
});
export const BOSS_IDS = Object.freeze(Object.keys(BOSSES));

/** Kit.build() output for a boss. `palette`: the creature's own { body, accent, glow }; element from its Oath. */
export function buildBoss(rig, id, element, palette = {}, low = false) {
  const spec = BOSSES[id] ?? PEOPLE[id]; if (!spec) return null;
  const st = ELEMENT_STYLE[element] ?? ELEMENT_STYLE.earth, glow = palette.glow ?? '#ffffff';
  const P = { glow, a: mix(st.a, palette.body ?? st.a, .3), b: mix(st.b, palette.accent ?? st.b, .25), metal: mix('#8a8f98', palette.accent ?? '#c9a45a', .4), dark: mix('#15161c', palette.body ?? '#222', .35) };
  const kit = new Kit(rig, low ? THRIFTY : FINE); spec.recipe(bench(kit, rig, low), P, rig.unit);
  return kit.build();
}

/** uGrow targets [always, armour, second form, final form] for a phase index (0 = opening). */
export function growFor(phase) { return phase >= 2 ? [1, 0, 1, 1] : phase >= 1 ? [1, 0, 1, 0] : [1, 1, 0, 0]; }
