// The fifteen Oath bosses: what each one wears over its body plan, and how it changes as the fight turns.
// Loaded on demand (creature/index.js imports this file the first time a boss is in view).
//
// Every recipe draws on the canon motif of its boss (docs/canon DISTINCT_CREATURE_DESIGNS), has one hero feature that
// can be named from the black outline alone, and is built in four groups (see kit.js): 0 always worn, 1 phase-one armour
// that is shed, 2 unfolds in phase two, 3 in the final phase. Proportions are in ../creatureProportions.js, skin in
// bossSkin.js, shapes in parts.js. Offsets below are bind-pose metres from the joint a piece rides on; the front is +Z.
import { Vector3 } from 'three';
import { Kit, mix } from './kit.js';
import { FINE, THRIFTY, TRUE } from './parts.js';
import { VEIL } from './surface.js';
import { ELEMENT_STYLE } from './dress.js';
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

/** id → { family, title, recipe(bench, P, u) }. P: { glow, a, b, metal, dark }; `title` is the boss bar's fallback. */
export const BOSSES = Object.freeze({
  // A furnace that walks. Hero: the chimney stacks, and the fire door in its chest.
  'furnace-wyrm-vahl': { family: 'quad', title: 'Heart of the Kiln', recipe({ put, both, ring, low }, P) {
    const iron = '#4a4038', hot = '#ff8a2a', brick = '#5a2a1c';
    // Three pairs of stacks, tallest over the shoulders.
    both('chimney', 'chest', [.3, .5, -.12], [.28, 1, -.2], [.2, 1.15, .2], { color: iron, tip: '#241c18', mat: 'metal' });
    both('chimney', 'spine2', [.3, .48, -.02], [.3, 1, -.3], [.165, .86, .165], { color: iron, tip: '#241c18', mat: 'metal' });
    both('chimney', 'spine1', [.28, .42, -.06], [.32, 1, -.45], [.13, .6, .13], { color: iron, tip: '#241c18', mat: 'metal' });
    // Boiler plates lapped down the spine; blown off in phase two.
    for (let i = 0; i < (low ? 3 : 6); i++) put('plate', i < 2 ? 'chest' : i < 4 ? 'spine2' : 'spine1', [0, [.72, .74, .68, .64, .52, .42][i], [.42, .02, .32, -.05, .22, -.16][i]], [0, .3, -1], [.36 - .02 * i, .5, .2], { color: iron, tip: brick, mat: 'metal', group: 1 });
    // The fire door: an arched mouth, a grate over it, coals behind.
    put('frame', 'chest', [0, -.52, .66], [0, 1, .3], [.36, .8, .5], { color: '#3a302a', tip: iron, mat: 'metal' });
    put('gap', 'chest', [0, -.49, .7], [0, 1, .3], [.31, .72, .3], { color: hot, mat: 'glow' });
    for (let i = -2; i <= 2; i++) put('rod', 'chest', [i * .125, -.5, .76], [0, 1, .3], [.026, .68 - Math.abs(i) * .05], { color: iron, mat: 'metal', group: 1 });
    put('flame', 'chest', [0, -.5, .8], [0, 1, .45], [.34, 1.0, .34], { color: hot, mat: 'veil', kind: VEIL.flame, group: 2 });
    both('flame', 'chest', [.12, -.4, .84], [.35, .6, 1], [.2, .8, .2], { color: hot, mat: 'veil', kind: VEIL.flame, group: 2 });
    // Anvil head: brow slab, furnace-grate crown ribs, ram horns, underslung tusks.
    put('plate', 'head', [0, .26, .02], [0, .12, 1], [.2, .62, .14], { color: iron, tip: '#6a5a4a', mat: 'metal' });
    for (let i = -2; i <= 2; i++) put('rib', 'head', [i * .085, .31, .06 - .03 * Math.abs(i)], [i * .28, 1, -.22], [.14, .44 - .04 * Math.abs(i), .14], { color: '#382e28', tip: iron, mat: 'metal', roll: OUT });
    put('gap', 'head', [0, .33, .14], [0, .2, 1], [.17, .24, .1], { color: hot, mat: 'glow' });
    both('horn', 'head', [.3, .36, -.14], [.8, .55, -.5], [.15, .78], { color: '#2a201a', tip: '#d8a070', roll: -.5 });
    both('tusk', 'jaw', [.24, .0, .44], [.42, 1, .3], [.055, .36], { color: '#7a5a40', tip: '#f0dcb8', kind: 'bone' });
    both('tusk', 'jaw', [.12, .0, .6], [.2, 1, .35], [.035, .2], { color: '#7a5a40', tip: '#f0dcb8', kind: 'bone' });
    // Foundry shoulders: riveted multi-tier pauldrons + glowing vent slats.
    both('plate', 'scap', [.3, -.16, .1], [.25, 1, 0], [.34, .62, .3], { color: iron, tip: brick, mat: 'metal', roll: OUT });
    both('plate', 'scap', [.24, .08, -.02], [.55, .92, -.12], [.36, .54, .24], { color: '#362c26', tip: '#7a6454', mat: 'metal', roll: OUT });
    both('bracket', 'scap', [.32, -.02, .14], [.45, 1, .1], [.22, .16, .24], { color: '#2c221d', tip: iron, mat: 'metal', roll: OUT });
    both('orb', 'scap', [.44, .1, .1], [1, .2, 0], [.09, .1, .09], { color: hot, mat: 'glow' });
    both('band', 'fore', [0, -.2, .04], [0, 1, 0], [.26, .4, .26], { color: iron, mat: 'metal' });
    // The slag rake.
    put('rock3', 'tail6', [0, -.08, -.34], [0, 1, -.2], [.26, .5, .26], { color: '#2a201c', tip: brick });
    for (let i = -2; i <= 2; i++) put('blade', 'tail6', [i * .09, .12, -.42], [i * .42, .6, -1], [.1, .66 - .08 * Math.abs(i), .03], { color: '#1c1614', tip: i % 2 ? '#6a3a20' : hot, mat: 'metal', roll: OUT });
    // Two: the stacks blow fire, embers rise, and the seams of the back open.
    both('flame', 'chest', [.58, 1.5, -.33], [.16, 1, -.22], [.36, 1.6, .36], { color: hot, mat: 'veil', kind: VEIL.flame, group: 2 });
    both('flame', 'spine1', [.45, .94, -.32], [.2, 1, -.35], [.2, .9, .2], { color: hot, mat: 'veil', kind: VEIL.flame, group: 2 });
    both('flame', 'spine2', [.53, 1.22, -.25], [.2, 1, -.3], [.28, 1.25, .28], { color: hot, mat: 'veil', kind: VEIL.flame, group: 2 });
    put('flame', 'chest', [0, -.1, .1], [0, 1, 0], [1.35, 2.3, 1.35], { color: hot, mat: 'veil', kind: VEIL.embers, group: 2 });
    for (let i = 0; i < 5; i++) put('cluster', i < 3 ? 'chest' : 'spine2', [0, [.76, .74, .7, .62, .5][i], [.44, .12, -.2, .1, -.2][i]], [0, 1, -.35], [.24, .5 - .05 * i, .3], { color: '#1a1210', tip: hot, kind: 'stone', group: 2 });
    // Final: a collar of bell-mouth blades, a corona at the throat, and rising ash storm.
    ring('neck1', [0, .42, .2], .5, 11, 'blade', (i) => [.13, .95 - .25 * Math.abs(Math.sin(i * 2.6)), .04], { plane: 'z', lift: -.5, arc: Math.PI * 1.2, from: -.1 * Math.PI, color: '#2a1c16', tip: hot, mat: 'metal', group: 3 });
    ring('neck1', [0, .42, .1], .46, 7, 'flame', (i) => [.26, 1.0 + .4 * rand(i), .26], { plane: 'z', lift: -.8, arc: Math.PI * 1.1, from: -.05 * Math.PI, color: hot, mat: 'veil', kind: VEIL.flame, group: 3 });
    put('flame', 'spine2', [0, .2, 0], [0, 1, 0], [1.85, 2.8, 1.85], { color: '#ffae4a', mat: 'veil', kind: VEIL.embers, group: 3 });
    both('horn', 'head', [.14, .44, -.02], [.35, 1, -.4], [.09, .8], { color: '#2a201a', tip: hot, roll: OUT, group: 3 });
  } },
  // A stooped keeper under a whole wall of books. Hero: the shelf on its back.
  'glacier-librarian': { family: 'biped', title: 'Keeper of the Rime Archive', recipe({ put, both, ring, low }, P) {
    const oak = '#2c3a4c', ice = '#cfeaff', deep = '#3a7ab8', covers = ['#5a2430', '#24425e', '#3a4a2c', '#6a5024', '#3c2c50', '#1f5458'];
    // The case, carried like a pedlar's pack: sides, shelves, a cornice.
    const z = -.98, y0 = -1.05;
    both('box', 'chest', [.86, y0, z], [0, 1, 0], [.06, 2.05, .24], { color: oak, tip: '#46586e', mat: 'hide', kind: 'bark' });
    put('box', 'chest', [0, y0 + .1, z + .2], [0, 1, 0], [.84, 1.9, .03], { color: '#141c28', kind: 'bark' });
    for (let r = 0; r < 4; r++) put('box', 'chest', [0, y0 + .06 + r * .63, z], [0, 1, 0], [.9, .07, .27], { color: oak, tip: '#5a708a', kind: 'bark' });
    put('bracket', 'chest', [0, y0 + 2.0, z], [0, 1, 0], [1.02, .16, .32], { color: oak, tip: '#8a7440', mat: 'metal', kind: 'gilt' });
    for (let r = 0; r < 3; r++) { let x = -.78, i = 0; while (x < .74) { const t = .045 + .035 * rand(r * 20 + i), h = .4 + .14 * rand(r * 9 + i * 3), lean = rand(r * 7 + i) > .86 ? .22 : 0; if (rand(i * 5 + r) > .08) put('tome', 'chest', [x + t, y0 + .13 + r * .63, z - .02], [lean, 1, 0], [.17, h, t], { color: covers[(i * 5 + r * 3) % 6], tip: mix(covers[(i * 5 + r * 3) % 6], '#ffffff', .12), kind: 'leather', roll: -OUT }); x += t * 2 + .012 + lean * .3; i += 1; if (low) x += .05; } }
    // Winter has got into it.
    for (let i = 0; i < (low ? 5 : 11); i++) put('shard2', 'chest', [-.86 + i * (low ? .43 : .172), y0 + .0, z - .16 + .12 * rand(i)], [0, -1, 0], [.05 + .03 * rand(i), .28 + .4 * rand(i + 3), .05], { color: deep, tip: ice, kind: 'ice' });
    both('cluster', 'chest', [.84, y0 + 2.08, z], [.45, 1, -.1], [.3, .62, .28], { color: deep, tip: ice, kind: 'ice' });
    put('cluster', 'chest', [.18, y0 + 2.12, z - .04], [-.1, 1, 0], [.24, .4, .2], { color: deep, tip: ice, kind: 'ice' });
    // Spectacles, and a beard of icicles.
    // Dark glass behind the brass rims leaves room for the gaze against the white beard.
    both('orb', 'head', [.14, .10, .27], [0, 0, 1], [.134, .106, .082], { color: '#142e46', kind: 'iron' });
    both('ring', 'head', [.14, .10, .38], [.12, .1, 1], [.134, .147, .082], { color: '#ffca70', mat: 'metal', kind: 'gilt' });
    both('shard2', 'head', [.14, .072, .376], [0, 1, 0], [.02, .056, .021], { color: ice, kind: 'energy' });
    both('shard2', 'head', [.014, .14, .385], [1, .24, -.21], [.036, .315, .054], { color: deep, tip: ice, kind: 'ice' });
    put('rod', 'head', [-.035, .138, .394], [1, 0, 0], [.014, .07], { color: '#ffca70', mat: 'metal' });
    for (let i = -4; i <= 4; i++) put('shard2', 'head', [i * .055, -.1 + .02 * Math.abs(i), .27 - .015 * Math.abs(i)], [i * .06, -1, .2], [.042, .82 - .13 * Math.abs(i), .042], { color: ice, tip: deep, kind: 'ice' });
    // Mantle.
    both('cluster', 'upperarm', [.06, .02, -.04], [.75, 1, -.2], [.3, .5, .28], { color: deep, tip: ice, kind: 'ice' });
    both('banner', 'chest', [.24, .32, .5], [0, -1, .04], [.15, 1.9, .16], { color: '#1c3a5c', tip: '#0e2036', kind: 'cloth', sway: .05, spin: [1, 0, 0, 1.3] });
    // The ledger and the lamp it reads by.
    put('openbook', 'hand_L', [-.02, -.42, .34], [0, .75, -.66], [.52, .62, .5], { color: '#24425e', tip: '#24425e', kind: 'leather' });
    put('chain', 'hand_R', [.0, -.74, .16], [0, 1, 0], [.045, .5], { color: '#b08a48', mat: 'metal' });
    put('lantern', 'hand_R', [.0, -1.28, .16], [0, 1, 0], [.21, .56, .21], { color: '#b08a48', mat: 'metal' });
    // The catalogue in attendance.
    ring('chest', [0, -.26, .1], 1.62, low ? 2 : 4, 'openbook', [.27, .36, .3], { dir: 'up', rate: .3, wave: .22, face: true, phase: .5, color: '#5a2430', kind: 'leather' });
    // Two: loose leaves in a gale, and the case shines through.
    ring('chest', [0, .1, 0], 1.45, 13, 'page', (i) => [.15, .4, .12], { dir: 'up', rate: .75, wave: .8, face: true, color: '#e9e2d0', kind: 'paper', group: 2 });
    put('pane', 'chest', [0, y0 + .1, z + .1], [0, 1, 0], [.84, 1.9, -.1], { color: P.glow, mat: 'veil', kind: VEIL.script, group: 2 });
    ring('head', [0, .36, -.02], .27, 9, 'shard', (i) => [.055, i % 2 ? .34 : .72, .055], { lift: 1.6, color: deep, tip: ice, kind: 'ice', group: 2 });
    // Final: the archive opens like a pair of wings, a page to every feather.
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 1.15 - i * .29; put('page', 'chest', [k * (.86 + .1 * Math.cos(a)), .45 + .35 * Math.sin(a), z], [k * Math.cos(a), Math.sin(a), -.18], [.25, 2.0 - .13 * i, .2], { color: '#dcecf6', tip: '#8fc4ea', kind: 'paper', group: 3, sway: .06, spin: [0, 0, 1, 1.2] }); put('shard', 'chest', [k * (.86 + .1 * Math.cos(a)), .45 + .35 * Math.sin(a), z + .04], [k * Math.cos(a), Math.sin(a), -.12], [.05, 2.25 - .14 * i, .05], { color: deep, tip: ice, kind: 'ice', group: 3, sway: .06, spin: [0, 0, 1, 1.2] }); }
  } },
  // A standing storm in weathered copper. Hero: the two coils on its shoulders.
  'thunderhead-colossus': { family: 'biped', title: 'The Standing Storm', recipe({ put, both, ring, low }, P) {
    const cu = '#b8683a', dark = '#4a2c20', arc = '#cfc4ff';
    both('coil', 'chest', [.82, .62, -.22], [.3, 1, -.12], [.36, 1.35, .36], { color: cu, tip: '#d88a50', mat: 'metal', kind: 'brass' });
    both('band', 'chest', [.82, .64, -.22], [.3, 1, -.12], [.46, .6, .46], { color: dark, mat: 'metal' });
    put('coil', 'chest', [0, .84, -.62], [0, 1, -.3], [.26, .86, .26], { color: cu, mat: 'metal', kind: 'brass' });
    // The dynamo.
    put('gear', 'chest', [0, .3, .72], [0, .1, 1], [.5, .8, .5], { color: cu, tip: '#e0a060', mat: 'metal', kind: 'brass', spin: [0, .1, 1, .5] });
    put('orb', 'chest', [0, .29, .66], [0, .1, 1], [.25, .2, .25], { color: arc, mat: 'glow' });
    ring('chest', [0, .3, .66], .64, 6, 'bracket', [.1, .2, .1], { plane: 'z', lift: 0, color: dark, mat: 'metal' });
    // Pauldrons lapped like a kettle drum; shed first.
    both('plate', 'upperarm', [.36, -.42, .04], [.3, 1, 0], [.52, .86, .42], { color: cu, tip: '#6a8a78', mat: 'metal', kind: 'brass', roll: OUT, group: 1 });
    both('plate', 'chest', [.42, -.26, .6], [.12, 1, .06], [.4, .95, .26], { color: '#8a5030', tip: '#5a8a78', mat: 'metal', kind: 'brass', roll: .3, group: 1 });
    // Fists like switchgear.
    both('band', 'forearm', [0, -.18, .02], [0, 1, .15], [.52, .9, .52], { color: cu, mat: 'metal', kind: 'brass' });
    if (!low) both('band', 'forearm', [0, -.52, .08], [0, 1, .15], [.5, .7, .5], { color: dark, mat: 'metal' });
    for (let i = 0; i < (low ? 0 : 4); i++) both('bracket', 'hand', [-.24 + i * .2, -.5, .54], [0, -.15, 1], [.095, .24, .13], { color: dark, tip: cu, mat: 'metal' });
    both('spike', 'forearm', [.4, -.1, -.14], [.8, .9, -.5], [.08, .6], { color: cu, tip: '#ffe0b0', mat: 'metal', kind: 'brass' });
    // The head is a lightning rod sunk in a collar.
    ring('neck', [0, -.12, .02], .44, low ? 6 : 12, 'bracket', [.1, .26, .07], { lift: .6, color: dark, mat: 'metal' });
    put('spike', 'head', [0, .24, 0], [0, 1, -.15], [.06, 1.1], { color: cu, tip: '#ffe8c0', mat: 'metal', kind: 'brass' });
    both('spike', 'head', [.16, .18, -.02], [.4, 1, -.2], [.045, .62], { color: cu, tip: '#ffe8c0', mat: 'metal', kind: 'brass' });
    both('chain', 'chest', [.62, -.2, .5], [.18, -1, 0], [.075, .95], { color: dark, mat: 'metal' });
    // Two: the coils strike each other.
    both('bolt', 'chest', [1.28, 2.02, -.4], [-1, .06, 0], [.16, 1.3, .16], { color: arc, mat: 'glow', group: 2, spin: [1, 0, 0, 7] });
    both('bolt', 'chest', [1.2, 1.9, -.4], [.7, 1, 0], [.12, 1.0, .12], { color: arc, mat: 'glow', group: 2, spin: [.7, 1, 0, 9] });
    both('hoop', 'chest', [1.1, 1.52, -.34], [.3, 1, -.12], [.56, .5, .56], { color: arc, mat: 'glow', group: 2, spin: [1, .3, 0, 2.2] });
    both('bolt', 'forearm', [.5, .2, .1], [.2, -1, .3], [.14, 1.2, .14], { color: arc, mat: 'glow', group: 2, spin: [.2, -1, .3, 8] });
    // Final: an eye wall over the shoulders.
    ring('chest', [0, 2.35, -.35], 1.75, low ? 7 : 12, 'bolt', (i) => [.2, .9 + .5 * rand(i), .2], { lift: -.5, rate: .9, color: arc, mat: 'glow', group: 3 });
    put('ring', 'chest', [0, 2.35, -.35], [0, 1, .12], [1.75, 1.2, 1.75], { color: cu, mat: 'metal', kind: 'brass', group: 3, spin: [0, 1, .12, .9] });
    put('ring', 'chest', [0, 2.62, -.35], [.1, 1, -.1], [1.3, 1, 1.3], { color: cu, mat: 'metal', kind: 'brass', group: 3, spin: [.1, 1, -.1, -1.4] });
    if (!low) ring('chest', [0, 2.2, -.35], 1.2, 6, 'coil', [.16, .5, .16], { dir: 'up', rate: -.6, color: cu, mat: 'metal', kind: 'brass', group: 3 });
  } },
  // Half of it is mouth. Hero: the teeth, and the lure that hangs before them.
  'abyssal-maw': { family: 'serpent', title: 'The Mouth Below the Tide', recipe({ put, both, ring, low }, P) {
    const tooth = '#f2ead2', gum = '#7a2a3a', skin = '#0e2a40', lit = P.glow;
    // Two rows, the front ones long enough to show with the mouth shut.
    for (let i = -6; i <= 6; i++) { const a = i / 6 * 1.35, long = [1, .55, .9, .6, 1.1, .5, .8][Math.abs(i)]; put('tusk', 'head', [Math.sin(a) * .3, -.12, .06 + Math.cos(a) * .58], [Math.sin(a) * .5, -1, Math.cos(a) * .45], [.036, .42 * long, .036], { color: gum, tip: tooth, kind: 'bone', roll: a - OUT }); }
    for (let i = -5; i <= 5; i++) { const a = i / 5 * 1.25, long = [.7, 1.1, .6, 1, .6, .8][Math.abs(i)]; put('tusk', 'jaw', [Math.sin(a) * .28, .0, .02 + Math.cos(a) * .46], [Math.sin(a) * .55, 1, Math.cos(a) * .55], [.036, .44 * long, .036], { color: gum, tip: tooth, kind: 'bone', roll: a - OUT }); }
    // The lure: a rod off the brow, a lamp on the end.
    put('whip', 'head', [0, .06, .12], [0, 1, .2], [1, .85], { color: skin, tip: '#5ab0d0', kind: 'membrane', roll: -OUT, sway: .06, spin: [1, 0, 0, 1.7] });
    put('orb', 'head', [0, .44, 1.12], [0, 1, 0], [.12, .24, .12], { color: lit, mat: 'glow', sway: .06, spin: [1, 0, 0, 1.7], about: [0, .06, .12] });
    ring('head', [0, .62, 1.12], .09, 5, 'petal', [.04, .24, .02], { lift: -1.4, color: '#2a6a8a', tip: lit, kind: 'membrane' });
    // Sail and gill fans.
    for (let i = 0; i < 5; i++) put('fin', i < 2 ? 'head' : 'spine9', [0, i < 2 ? .02 : .02 - i * .12, i < 2 ? .16 - i * .16 : -.04 - .03 * i], [0, 1 - .24 * i, -.45 - .2 * i], [.2, .62 - .05 * i, .03], { color: skin, tip: '#2f8fb0', roll: OUT, sway: .05, spin: [0, 0, 1, 1.4] });
    for (let i = 0; i < 4; i++) both('fin', 'head', [.26, -.02 - i * .1, .02 - .02 * i], [1, .75 - .5 * i, -.45], [.17, .72 - .07 * i, .04], { color: skin, tip: '#2f8fb0', sway: .08, spin: [0, 1, 0, 1.6 + .2 * i] });
    both('orb', 'head', [.24, .02, .36], [1, .4, .5], [.075, .1, .075], { color: lit, mat: 'glow' });
    for (let i = 0; i < 6; i++) both('orb', ['spine8', 'spine7', 'spine6', 'spine5', 'spine4', 'spine3'][i], [.2 - .012 * i, .12, .06], [1, .3, .2], [.036, .05, .036], { color: lit, mat: 'glow' });
    // Wreck-plate and barnacle: the shell of phase one.
    for (let i = 0; i < 3; i++) put('plate', 'head', [0, .1 - .02 * i, .36 - .26 * i], [0, .25, -1], [.3 + .03 * i, .4, .16], { color: '#5a4a3a', tip: '#8a7a5a', mat: 'metal', group: 1 });
    for (let i = 0; i < (low ? 4 : 9); i++) put('vial', 'head', [(rand(i) - .5) * .4, .16, .3 - .55 * rand(i + 7)], [(rand(i) - .5), 1, -.2], [.05, .09], { color: '#cabfa4', kind: 'bone', group: 1 });
    both('chain', 'spine9', [.26, .16, .02], [.2, -1, .3], [.05, .8], { color: '#4a4238', mat: 'metal' });
    // The body drags a tail like a sheet of water.
    for (let i = -1; i <= 1; i++) put('fin', 'tail6', [0, .02, 0], [i * .6, .5, -1], [.15, .6, .03], { color: skin, tip: '#2f8fb0', sway: .12, spin: [0, 1, 0, 2] });
    // Two: a second jaw behind the first, and every fin lights.
    ring('head', [0, -.12, .12], .42, 15, 'tusk', (i) => [.048, .55 + .24 * rand(i), .048], { plane: 'z', lift: 1.1, color: gum, tip: tooth, kind: 'bone', group: 2 });
    ring('head', [0, -.1, .02], .36, 10, 'fin', [.17, .9, .05], { plane: 'z', lift: -.3, color: skin, tip: lit, group: 2 });
    // Final: it brings the trench up with it.
    ring('hips', [0, .1, .5], 1.05, 9, 'horn', (i) => [.17, 1.25 + .5 * rand(i), .1], { lift: 2.6, color: skin, tip: '#5ad0f0', kind: 'membrane', group: 3, each: (i, a) => ({ sway: .13, roll: Math.PI - a }) });
    put('disc', 'hips', [0, -.02, .5], [0, 1, 0], [1.9, 1, 1.9], { color: lit, mat: 'veil', kind: VEIL.disc, group: 3 });
    for (let i = 0; i < 3; i++) both('fin', 'spine9', [.2, .1 - i * .2, -.02], [1, 1 - .5 * i, -.4], [.3, 1.35 - .2 * i, .06], { color: '#103a58', tip: lit, group: 3, sway: .06, spin: [0, 0, 1, 1.2] });
  } },
  // A landslide with one great fist. Hero: the split geode of its chest.
  'geode-titan': { family: 'biped', title: 'The Split Heart', recipe({ put, both, ring, low }, P) {
    const rock = '#6a5e54', dark = '#3a332e', amy = '#4a1a98', pale = '#b98aee';
    put('geode', 'chest', [0, -.18, .94], [0, 1, -.12], [.50, .38, .46], { color: rock, tip: '#8a7a6a', kind: 'stone' });
    // The hump: a second geode broken open on the back, so it reads from behind.
    put('geode', 'chest', [-.08, .435, -.89], [0, 1, .12], [.91, .78, .61], { color: dark, tip: rock, kind: 'stone', roll: Math.PI });
    for (let i = 0; i < 6; i++) put(['rock', 'rock2', 'rock3'][i % 3], 'chest', [[-.72, .7, -.45, .5, -.05, .86][i], [.5, .52, .55, .61, .78, .16][i], [-.1, -.16, .1, -.02, .16, .24][i]], [rand(i) - .5, 1, 0], [.36, .5, .34], { color: dark, tip: rock, roll: i * 1.7 });
    // The right arm is the mountain.
    for (let i = 0; i < 5; i++) put(['rock3', 'rock', 'rock2'][i % 3], i < 3 ? 'forearm_R' : 'hand_R', [[.3, -.22, .1, .2, -.24][i], [.02, -.3, -.55, -.1, -.3][i], [.06, .1, .32, .34, .24][i]], [.3, 1, .1], [.42, .58, .4], { color: dark, tip: rock, roll: i * 2.1 });
    put('cluster', 'forearm_R', [.34, .02, -.12], [.9, 1, -.55], [.5, 1.05, .46], { color: amy, tip: pale, kind: 'ice' });
    put('cluster', 'hand_R', [.12, -.34, .56], [.25, -.1, 1], [.34, .42, .34], { color: amy, tip: pale, kind: 'ice' });
    put('cluster', 'upperarm_R', [.34, .0, -.06], [.9, 1, -.2], [.4, .72, .36], { color: amy, tip: pale, kind: 'ice' });
    put('rock2', 'upperarm_L', [-.2, -.1, 0], [-.4, 1, 0], [.34, .44, .32], { color: dark, tip: rock });
    put('cluster', 'chest', [-.78, .62, -.35], [-.5, 1, -.3], [.36, .62, .36], { color: amy, tip: pale, kind: 'ice' });
    // The upper geode used to eclipse the eyes. A split basalt visor sits ahead of the
    // quartz lip and follows the actual head, including its recoil on the hammer blow.
    put('rock3', 'head', [0, .14, .06], [0, .18, 1], [.43, .53, .32], { color: dark, tip: rock });
    both('rock2', 'head', [.06, .25, .49], [1, .4, -.33], [.11, .42, .19], { color: '#312636', tip: rock });
    both('shard', 'head', [.235, .25, .16], [.55, 1, -.3], [.114, .55], { color: amy, tip: pale, kind: 'ice' });
    both('shard2', 'head', [.028, .13, .538], [1, .26, -.12], [.053, .265, .058], { color: pale, kind: 'energy' });
    both('shard2', 'head', [.32, .18, .32], [-.22, -1, .42], [.084, .31, .095], { color: amy, tip: pale, kind: 'ice' });
    put('shard', 'head', [0, .26, .51], [0, 1, -.35], [.089, .31, .08], { color: amy, tip: pale, kind: 'ice' });
    // Violet light is visible through the narrow split even before the slabs fall.
    put('shard', 'chest', [0, -.53, 1.04], [0, 1, -.08], [.11, .68, .12], { color: pale, kind: 'energy' });
    // Phase one keeps it shut: slabs over the heart.
    for (let i = 0; i < 3; i++) {
      both('rock3', 'chest', [.08, -.43 + .22 * i, .99], [1, .1 * (i - 1), -.24], [.19, i === 1 ? .58 : .5, .24], { color: rock, tip: '#5a5046', group: 1, roll: .9 + i * .7 });
    }
    // Crystal-veined basalt forearm bracers on both arms, pierced by amethyst spurs.
    both('band', 'forearm', [0, -.26, .06], [0, 1, .1], [.46, .72, .46], { color: dark, tip: rock, kind: 'stone' });
    both('plate', 'forearm', [.26, -.34, .18], [.75, .9, .3], [.32, .56, .2], { color: dark, tip: rock, kind: 'stone' });
    both('shard', 'forearm', [.32, -.16, -.08], [.95, .75, -.4], [.11, .68, .11], { color: amy, tip: pale, kind: 'ice' });
    both('shard2', 'forearm', [.26, -.38, .12], [.85, .35, .45], [.085, .48, .085], { color: amy, tip: pale, kind: 'ice' });
    // Dorsal amethyst spine crest ascending spine1 -> chest behind the split geode hump.
    for (let i = 0; i < (low ? 4 : 6); i++) {
      const b = i < 2 ? 'spine1' : 'chest';
      const y = [-.06, .32, .72, 1.05, 1.28, 1.46][i], z = [-.78, -.88, -.96, -.82, -.62, -.42][i];
      put(i % 2 ? 'shard2' : 'shard', b, [0, y, z], [0, 1, -.45 - .05 * i], [.14 + .02 * i, .72 + .18 * i, .14 + .02 * i], { color: amy, tip: pale, kind: 'ice' });
    }
    both('rock3', 'thigh', [.16, -.3, .14], [.1, 1, 0], [.36, .5, .36], { color: dark, tip: rock });
    // Two: the seam runs up the spine and amethyst dust motes rise.
    for (let i = 0; i < 6; i++) put('cluster', i < 4 ? 'chest' : 'spine1', [(i % 2 ? .3 : -.3) * (i ? 1 : 0), [1.42, 1.3, 1.1, .75, .3, .1][i], [-.42, -.6, -.95, -1.1, -.95, -1.0][i]], [(i % 2 ? .4 : -.4), 1, -.35 - .14 * i], [.42, 1.25 - .13 * i, .4], { color: amy, tip: pale, kind: 'ice', group: 2 });
    both('shard', 'chest', [.42, .15, .98], [1, .5, .5], [.11, .7], { color: amy, tip: pale, kind: 'ice', group: 2 });
    both('shard2', 'chest', [.34, -.2, 1.0], [1, -.4, .6], [.09, .55], { color: amy, tip: pale, kind: 'ice', group: 2 });
    put('flame', 'chest', [0, -.4, .1], [0, 1, 0], [1.4, 2.4, 1.4], { color: pale, mat: 'veil', kind: VEIL.embers, group: 2 });
    // Final: what it has shaken loose goes round it.
    ring('chest', [0, .3, 0], 1.95, 9, (i) => i % 3 ? 'shard' : 'cluster', (i) => i % 3 ? [.14, .8, .14] : [.36, .6, .36], { dir: 'up', rate: .55, wave: .45, color: amy, tip: pale, kind: 'ice', group: 3 });
    put('shard', 'chest', [0, 1.25, -.5], [0, 1, -.25], [.26, 1.9, .26], { color: amy, tip: pale, kind: 'ice', group: 3 });
    both('shard', 'chest', [.5, 1.05, -.5], [.55, 1, -.25], [.2, 1.45, .2], { color: amy, tip: pale, kind: 'ice', group: 3 });
    put('flame', 'chest', [0, -.2, 0], [0, 1, 0], [1.95, 2.9, 1.95], { color: '#d8b4ff', mat: 'veil', kind: VEIL.embers, group: 3 });
  } },
  // The one who conducts what is not there. Hero: the organ it stands before.
  'hollow-chorus': { family: 'wraith', title: 'Every Voice but One', recipe({ put, both, ring, low }, P) {
    const pipe = '#b89a68', bone = '#efe6d6', red = '#a82a20', ink = '#1a1418';
    const N = low ? 7 : 11; for (let i = 0; i < N; i++) { const t = i / (N - 1) * 2 - 1, h = 1.75 - .95 * Math.abs(t) ** 1.2 + (i % 2 ? .1 : 0); put('pipe', 'chest', [t * .88, -.62 + .2 * Math.abs(t), -.46 + .2 * t * t], [t * .34, 1, -.1], [.088, h * 1.15, .088], { color: pipe, tip: '#f0d8a0', mat: 'metal', kind: 'brass' }); }
    put('bracket', 'chest', [0, -.66, -.42], [0, 1, 0], [.94, .17, .18], { color: '#3a2420', tip: pipe, kind: 'bark' });
    // Its own face, and the ones it has kept.
    put('mask', 'head', [0, -.26, .2], [0, 1, .08], [.27, .62, .26], { color: bone, tip: '#ffffff', kind: 'porcelain' });
    ring('chest', [0, .32, .05], 1.08, low ? 3 : 5, 'mask', [.2, .44, .2], { dir: 'up', rate: .28, wave: .2, face: true, color: bone, tip: '#fffaf0', kind: 'porcelain' });
    // Tails: the coat, the sash, the score unrolled down the front.
    put('banner', 'chest', [0, .12, .26], [0, -1, .06], [.17, 1.75, .14], { color: '#efe4cc', tip: '#d8c49a', kind: 'paper', sway: .04, spin: [1, 0, 0, 1.2] });
    both('banner', 'chest', [.24, .22, .16], [.12, -1, .02], [.15, 1.95, .2], { color: red, tip: '#5a1210', kind: 'cloth', sway: .07, spin: [1, 0, .4, 1.5] });
    both('banner', 'upperarm', [.04, .02, -.06], [.4, -1, -.3], [.16, 1.3, .18], { color: ink, tip: red, kind: 'cloth', sway: .1, spin: [1, 0, .4, 1.7] });
    both('plate', 'chest', [.2, .22, .02], [.7, 1, -.1], [.2, .34, .14], { color: bone, tip: pipe, kind: 'gilt', mat: 'metal', roll: .8, group: 1 });
    ring('neck', [0, -.02, 0], .2, 9, 'petal', [.09, .3, .05], { lift: .9, color: bone, tip: '#ffffff', kind: 'cloth', group: 1 });
    // The baton, and the hand that asks for quiet.
    put('rod', 'hand_R', [.02, -.06, .2], [.35, 1, .8], [.022, 1.0], { color: '#2a1c18', tip: '#fff4dc', kind: 'bone' });
    put('orb', 'hand_R', [.02, -.09, .17], [.35, 1, .8], [.045, .1, .045], { color: red, mat: 'metal', kind: 'gilt' });
    // Two: a second rank of pipes, and the stave made visible.
    for (let i = 0; i < 8; i++) { const t = (i + .5) / 4 - 1; put('pipe', 'chest', [t * 1.25, -.35 + .25 * Math.abs(t), -.66], [t * .75, 1, -.2], [.066, 2.0 - .7 * Math.abs(t), .066], { color: '#8a3a28', tip: '#ffd8a0', mat: 'metal', kind: 'brass', group: 2 }); }
    for (let i = 0; i < 5; i++) put('hoop', 'chest', [0, -.12 + i * .085, 0], [.12, 1, .1], [1.32, 1, 1.32], { color: '#5a1a14', tip: '#d8b070', mat: 'metal', kind: 'brass', group: 2, spin: [.12, 1, .1, .5] });
    ring('chest', [0, .04, 0], 1.32, 9, 'orb', [.055, .09, .055], { rate: .5, wave: .1, tilt: .1, color: '#ffe8d0', mat: 'glow', group: 2 });
    // Final: the voice that is missing, at last: one great face over the organ.
    put('mask', 'chest', [0, 1.05, -.5], [0, 1, .16], [.82, 1.75, .74], { color: bone, tip: '#ffffff', kind: 'porcelain', group: 3, sway: .03, spin: [1, 0, 0, .9] });
    ring('chest', [0, 2.1, -.5], .82, 12, 'pipe', (i) => [.036, i % 2 ? .8 : 1.35, .036], { plane: 'z', arc: Math.PI * 1.1, from: -.05 * Math.PI, color: pipe, tip: '#fff0c8', mat: 'metal', kind: 'brass', group: 3 });
  } },
  // A trunk that was grafted once too often. Hero: the canopy of antler and the lantern in its hollow.
  'elder-graft-behemoth': { family: 'biped', title: 'The Many-Grafted', recipe({ put, both, ring, low }, P) {
    const bark = '#4a3826', pale = '#8a6e48', leaf = '#4a6a24', young = '#9ac04a', gold = '#ffcf5a';
    both('bough', 'head', [.26, .34, -.12], [.75, 1, -.25], [.13, 1.55, .13], { color: bark, tip: pale, kind: 'bark' });
    both('bough', 'chest', [.52, .4, -.3], [.8, 1, -.55], [.17, 1.5, .17], { color: bark, tip: pale, kind: 'bark', roll: 1.2 });
    put('bough', 'chest', [.05, .46, -.5], [-.1, 1, -.5], [.18, 1.8, .18], { color: bark, tip: pale, kind: 'bark', roll: -.8 });
    // Leaves at the ends of things.
    const tufts = [[.9, 1.55, -.45], [1.25, 1.0, -.7], [.55, 1.95, -.6], [.05, 2.05, -1.15], [1.05, 1.95, -.15], [.6, 1.3, -1.0]];
    for (let i = 0; i < (low ? 3 : 6); i++) both('foliage', 'chest', tufts[i], [.3, 1, 0], [.5 + .1 * rand(i), .5, .5], { color: leaf, tip: young, kind: 'leaf', roll: i, sway: .05, spin: [1, 0, 1, 1.1] });
    // The hollow, and what is kept alive in it.
    put('geode', 'chest', [0, -.26, .72], [0, 1, .1], [.42, .56, .36], { color: bark, tip: pale, kind: 'bark' });
    put('orb', 'chest', [0, -.52, .7], [0, 1, 0], [.21, .5, .19], { color: gold, mat: 'glow' });
    ring('chest', [0, -.27, .82], .42, 8, 'tusk', [.05, .34, .05], { plane: 'z', lift: .4, color: bark, tip: pale, kind: 'bark', group: 1 });
    for (let i = 0; i < 3; i++) both('plate', 'chest', [.3 - .05 * i, -.7 + .3 * i, .8 + .05 * i], [.35 - .5 * (i % 2), 1, .1], [.2, .62, .2], { color: '#33241a', tip: '#6a5236', kind: 'bark', group: 1, roll: .35 });
    // Braces: somebody tried to hold the grafts together.
    both('band', 'forearm', [0, -.16, .06], [0, 1, .1], [.4, .8, .4], { color: '#6a5a40', mat: 'metal' });
    both('band', 'upperarm', [-.04, -.36, .04], [.15, 1, 0], [.36, .8, .36], { color: '#6a5a40', mat: 'metal' });
    both('bough', 'forearm', [.18, .02, -.12], [.9, 1, -.6], [.075, .9, .075], { color: bark, tip: '#b0d060', kind: 'bark' });
    both('foliage', 'forearm', [.72, .74, -.5], [.6, 1, -.3], [.32, .36, .32], { color: leaf, tip: young, kind: 'leaf' });
    for (let i = 0; i < 4; i++) both('tusk', 'hand', [-.14 + .1 * i, -.5, .28], [-.1 + .1 * i, -1, .45], [.055, .5, .055], { color: bark, tip: pale, kind: 'bark', roll: -OUT });
    for (let i = 0; i < (low ? 3 : 5); i++) both('tusk', 'foot', [.3 * Math.sin(i * 1.05 - .5), .06, .3 * Math.cos(i * 1.05 - .5)], [Math.sin(i * 1.05 - .5), -.12, Math.cos(i * 1.05 - .5)], [.08, .62, .08], { color: bark, tip: pale, kind: 'bark', roll: -OUT });
    // Beard of moss.
    for (let i = -2; i <= 2; i++) put('petal', 'head', [i * .11, -.22, .3 - .03 * Math.abs(i)], [i * .06, -1, .1], [.09, .72 - .1 * Math.abs(i), .03], { color: leaf, tip: '#26380e', kind: 'leaf', sway: .06, spin: [1, 0, 0, 1.4] });
    // Two: it flowers.
    for (let i = 0; i < (low ? 3 : 6); i++) both('foliage', 'chest', [tufts[i][0] * 1.02, tufts[i][1] + .16, tufts[i][2] + .05], [.2, 1, .1], [.42, .46, .42], { color: '#d86a8a', tip: '#ffd8e0', kind: 'leaf', roll: i * 2, group: 2 });
    put('flame', 'chest', [0, -.45, .78], [0, 1, .3], [.34, 1.0, .34], { color: gold, mat: 'veil', kind: VEIL.flame, group: 2 });
    if (!low) both('bough', 'chest', [.7, .1, -.25], [1.2, .7, -.2], [.15, 1.5, .15], { color: bark, tip: '#c0e070', kind: 'bark', roll: 2.4, group: 2 });
    // Final: a crown of the whole wood, hung with lamps.
    ring('chest', [0, .42, -.5], .3, low ? 4 : 7, 'bough', (i) => [.15, 2.3 + .4 * rand(i), .15], { lift: 1.5, color: bark, tip: pale, kind: 'bark', group: 3, each: (i) => ({ roll: i * 2.2 }) });
    ring('chest', [0, 2.35, -.5], 1.35, 11, 'orb', (i) => [.09, .24, .09], { dir: 'up', rate: .12, wave: .35, color: gold, mat: 'glow', group: 3 });
    ring('chest', [0, 2.2, -.5], 1.2, low ? 6 : 9, 'foliage', [.62, .6, .62], { dir: 'up', wave: .3, color: leaf, tip: '#ffe08a', kind: 'leaf', group: 3 });
  } },
  // An apothecary's still with legs. Hero: the flask, taller than a man, and the liquor moving in it.
  'mother-of-vials': { family: 'spider', title: 'The Brewing Dark', recipe({ put, both, ring, low }, P) {
    const brew = '#a8e024', amber = '#e0a020', rose = '#d04a78', brass = '#b8904a', dark = '#2a2018';
    put('flask', 'abdomen', [0, .32, -.86], [0, 1, -.16], [.8, 1.85, .8], { color: '#6a9a10', tip: '#a8d030', kind: 'liquid' });
    put('cog', 'abdomen', [0, 2.0, -1.14], [0, 1, -.16], [.34, .5, .34], { color: brass, mat: 'metal', kind: 'brass' });
    put('coil', 'abdomen', [0, 2.05, -1.15], [0, 1, -.16], [.2, .75, .2], { color: '#a05a30', mat: 'metal', kind: 'brass' });
    // The cage and the seat that hold it.
    ring('abdomen', [0, .32, -.86], .5, 8, 'rib', [.52, 1.15, .4], { dir: 'up', color: brass, mat: 'metal', kind: 'brass', group: 1, each: (i, a) => ({ roll: -a }) });
    put('band', 'abdomen', [0, .52, -.88], [0, 1, -.16], [.74, 1.1, .74], { color: brass, mat: 'metal', kind: 'brass' });
    put('ring', 'abdomen', [0, 1.52, -1.03], [0, 1, -.16], [.42, .5, .42], { color: brass, mat: 'metal', kind: 'brass' });
    // The worm: copper tube from the neck of the flask to the fangs.
    both('whip', 'abdomen', [.1, 1.98, -1.12], [0, 1, .12], [1, 1.0], { color: '#a05a30', tip: brass, mat: 'metal', kind: 'brass' });
    both('vial', 'abdomen', [1.17, 2.72, -1.04], [0, -1, 0], [.17, .5, .17], { color: rose, tip: '#ffb0c8', kind: 'liquid', sway: .12, spin: [0, 0, 1, 1.6] });
    both('whip', 'abdomen', [.1, 1.9, -1.12], [.1, .75, .8], [1, .8], { color: '#a05a30', tip: brass, mat: 'metal', kind: 'brass', roll: -.6 });
    // Smaller stock racked along the flanks.
    for (let i = 0; i < (low ? 3 : 5); i++) both('vial', 'abdomen', [.55 - .03 * i, .1 + .12 * Math.sin(i * 1.2), -.2 - .3 * i], [1.1, .85, 0], [.13 + .04 * rand(i), .42 + .16 * rand(i + 4), .14], { color: [rose, amber, brew, '#40b0d0', rose][i], tip: '#c89040', kind: 'liquid' });
    both('bracket', 'abdomen', [.5, .06, -.8], [1.1, .85, 0], [.12, .08, .72], { color: dark, tip: brass, mat: 'metal' });
    // The mouth: hypodermics.
    both('tusk', 'hips', [.09, -.08, .62], [.22, -1, .5], [.05, .52, .05], { color: dark, tip: '#f0f8d0', kind: 'bone', roll: -OUT });
    both('vial', 'hips', [.14, .02, .5], [.4, 1, .3], [.075, .22], { color: brew, tip: '#90c020', kind: 'liquid' });
    for (let i = 0; i < 4; i++) both('orb', 'hips', [.05 + .055 * i, .13 - .02 * i, .54 - .05 * i], [.3, .6, .7], [.042 - .006 * i, .07, .042 - .006 * i], { color: brew, mat: 'glow' });
    // Jointed in brass.
    for (let n = 1; n <= 4; n++) { both('band', `tibia${n}`, [0, -.02, 0], [.25, 1, 0], [.1, .24, .1], { color: brass, mat: 'metal', kind: 'brass' }); if (!low) both('spike', `tibia${n}`, [0, .02, 0], [.35, 1, 0], [.045, .34], { color: dark, tip: brew }); }
    // Two: over the boil.
    ring('abdomen', [0, 1.95, -1.1], .2, 4, 'flame', (i) => [.36, 1.2 + .5 * rand(i), .36], { lift: 1.6, color: brew, mat: 'veil', kind: VEIL.flame, group: 2 });
    ring('abdomen', [0, .75, -.9], 1.25, 9, 'vial', (i) => [.13, .42, .13], { dir: 'up', rate: .5, wave: .3, color: rose, tip: '#ffe0e8', kind: 'liquid', group: 2, each: (i) => ({ color: [rose, amber, brew][i % 3] }) });
    // Final: every vessel breaks upward.
    ring('abdomen', [0, .5, -.86], .72, 10, 'shard', (i) => [.13, 1.2 + .7 * rand(i), .07], { lift: 1.2, color: '#4a8a18', tip: '#f0ffb0', kind: 'ice', group: 3 });
    both('vial', 'abdomen', [.72, .62, -.7], [.7, 1, 0], [.38, 1.1, .38], { color: amber, tip: '#fff0b0', kind: 'liquid', group: 3 });
    both('vial', 'abdomen', [.5, .55, -1.42], [.5, 1, -.55], [.34, 1.0, .34], { color: rose, tip: '#ffe0e8', kind: 'liquid', group: 3 });
  } },
  // Six wings and too many eyes. Hero: the wings; at the end, the wheels.
  'seraph-last-light': { family: 'wraith', title: 'The Last Light', recipe({ put, both, ring, low }, P) {
    const pearl = '#cbbfa8', gold = '#d8a83c', sun = '#fff0b0';
    // Three pairs: raised, spread, folded down.
    const wing = (bone, off, base, step, n, len, w, o) => { for (let i = 0; i < n; i++) { const a = base - i * step, L = len * (1 - .5 * (i / n) ** 1.3); both('feather', bone, [off[0] + .035 * i, off[1] - .015 * i, off[2] - .012 * i], [Math.cos(a), Math.sin(a), -.22], [w, L, .035], { color: i % 3 ? pearl : '#dfd4bd', tip: gold, kind: 'porcelain', roll: 0, sway: .045, spin: [0, 0, 1, 1.25], ...o }); } };
    wing('chest', [.08, .22, -.2], 1.32, .15, low ? 5 : 8, 2.0, .125, {});
    wing('chest', [.1, .1, -.24], .42, .15, low ? 4 : 7, 1.65, .115, {});
    wing('chest', [.08, -.06, -.2], -.62, .15, low ? 3 : 6, 1.5, .11, {});
    for (const [x, y] of low ? [[.52, .98]] : [[.4, .8], [.62, 1.2], [.74, .46], [1.02, .62], [.62, -.44], [.36, 1.42]]) both('eyelet', 'chest', [x, y, -.2], [0, 1, 0], [.125, .115, .13], { color: gold, tip: gold, mat: 'metal', kind: 'gilt', sway: .045, spin: [0, 0, 1, 1.25], about: [.08, .1, -.2] });
    // Nimbus.
    put('ring', 'head', [0, .26, -.2], [0, .06, 1], [.42, .5, .42], { color: gold, mat: 'metal', kind: 'gilt', spin: [0, .06, 1, .3] });
    ring('head', [0, .26, -.2], .47, 16, 'spike', (i) => [.03, i % 2 ? .2 : .42, .015], { plane: 'z', rate: .3, color: gold, tip: sun, mat: 'metal', kind: 'gilt' });
    put('mask', 'head', [0, -.1, .1], [0, 1, .04], [.17, .4, .19], { color: pearl, tip: '#ffffff', kind: 'porcelain' });
    both('petal', 'chest', [.16, .26, .02], [.9, .8, -.1], [.13, .42, .07], { color: gold, tip: sun, mat: 'metal', kind: 'gilt' });
    put('plate', 'chest', [0, -.18, .16], [0, 1, .04], [.2, .5, .16], { color: pearl, tip: gold, kind: 'porcelain' });
    put('eye', 'chest', [0, .12, .28], [0, 1, 0], [.13, .13, .12], { color: gold, mat: 'metal', kind: 'gilt' });
    both('banner', 'chest', [.1, -.16, .16], [.06, -1, .03], [.1, 1.5, .12], { color: pearl, tip: gold, kind: 'cloth', sway: .05, spin: [1, 0, 0, 1.3] });
    // The guard: four engraved shields that keep station.
    ring('chest', [0, -.1, 0], 1.0, 4, 'shield', [.32, .92, .3], { dir: 'up', rate: .4, face: true, phase: .5, color: gold, tip: '#f4d890', mat: 'metal', kind: 'gilt', group: 1 });
    // Two: the wings double.
    wing('chest', [.06, .28, -.3], 1.5, .17, 6, 2.55, .13, { color: '#c9a45c', tip: '#e6d4a6', group: 2 });
    ring('head', [0, .26, -.26], .56, 20, 'shard2', (i) => [.022, i % 2 ? .4 : .75, .012], { plane: 'z', rate: -.2, color: sun, mat: 'glow', group: 2 });
    // Final: wheels within wheels, their rims full of eyes.
    for (const [r, axis, rate] of [[1.5, [1, .3, 0], .7], [1.75, [-.3, 1, .4], -.55], [2.0, [.2, .25, 1], .45]]) {
      put('ring', 'chest', [0, .22, 0], axis, [r, 1, r], { color: gold, tip: sun, mat: 'metal', kind: 'gilt', group: 3, spin: [...axis, rate] });
      if (low) continue; const n = v(...axis).normalize(), p = v(0, 0, 1).cross(n).normalize(), q = n.clone().cross(p);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = p.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(q, Math.sin(a) * r); put('eyelet', 'chest', [d.x, d.y + .22, d.z], [0, 1, 0], [.12, .12, .12], { color: gold, mat: 'metal', kind: 'gilt', group: 3, spin: [...axis, rate], about: [0, .22, 0] }); }
    }
  } },
  // What a well of gravity has collected. Hero: the hole in the middle of it, and the disc of light round the hole.
  'gravemass': { family: 'biped', title: 'The Weight of Graves', recipe({ put, both, ring, low }, P) {
    const rock = '#4e4a58', dark = '#26242c', lit = P.glow;
    // The hole sits over the shoulders like a head that is not there.
    put('orb', 'chest', [0, .92, -.2], [0, 1, 0], [.5, 1.0, .5], { color: '#000000', kind: 'nothing' });
    put('disc', 'chest', [0, 1.42, -.2], [.16, 1, .36], [1.55, 1, 1.55], { color: lit, mat: 'veil', kind: VEIL.disc });
    put('hoop', 'chest', [0, 1.42, -.2], [0, .25, 1], [.56, 1, .56], { color: '#fff0ff', mat: 'glow' });
    // Broken comet tails graze the edge of the well, counter to the floating rubble.
    ring('chest', [0, 1.42, -.2], .69, low ? 7 : 13, 'shard2', (i) => [.012 + .03 * rand(i), .17 + .26 * rand(i + 39), .025], {
      plane: 'z', rate: -1.15, color: lit, kind: 'energy', tangent: true,
    });
    // Slabs from a hundred yards, standing where they fell.
    const graves = [[-.62, .62, -.3, -.5, .3], [.66, .58, -.34, .55, -.2], [-.36, .38, -1.0, -.25, .1], [.32, .42, -1.06, .3, -.2], [0, .16, -1.4, .05, 0], [-.86, .2, .1, -.95, .4], [.88, .16, .06, .95, -.4]];
    graves.forEach(([x, y, z, lx, r], i) => put('stele', 'chest', [x, y - .12, z], [lx, 1, -.25], [.24, .85 + .2 * rand(i), .24], { color: rock, tip: '#8a8698', kind: 'stone', roll: r + (z < -.8 ? Math.PI : 0) }));
    // Fists that have been dropped from a height.
    for (let i = 0; i < 4; i++) both(['rock', 'rock3', 'rock2', 'rock'][i], i < 2 ? 'forearm' : 'hand', [[.18, -.16, .16, -.2][i], [-.1, -.5, -.05, -.24][i], [.04, .24, .34, .3][i]], [.2, 1, .1], [.36, .52, .34], { color: dark, tip: rock, roll: i * 1.9 });
    both('band', 'forearm', [0, -.28, .1], [0, 1, .15], [.44, .7, .44], { color: '#5a5470', mat: 'metal' });
    // Shield the well without masking its centre from straight ahead.
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 - OUT, x = Math.cos(a), z = Math.sin(a);
      put('rock', 'chest', [.62 * x, 1 + .2 * (i % 2), -.2 + .62 * z], [.6 * x, 1, .6 * z], [.42, .85, .32], { color: dark, tip: rock, roll: i * 2, group: 1 });
    }
    ring('chest', [0, .5, 0], 1.7, 9, (i) => ['rock', 'rock2', 'rock3'][i % 3], (i) => [.13 + .1 * rand(i), .22 + .16 * rand(i + 3), .14], { dir: 'up', rate: .35, wave: .35, tilt: .25, color: dark, tip: rock });
    both('shard2', 'head', [.12, .1, .02], [.6, 1, -.2], [.06, .34], { color: '#5a48a0', tip: '#d8c8ff', kind: 'ice' });
    // Two: it opens, and starts to pull.
    put('disc', 'chest', [0, 1.42, -.2], [-.5, .8, .5], [2.2, 1, 2.2], { color: '#ff9ad8', mat: 'veil', kind: VEIL.disc, group: 2 });
    put('flame', 'chest', [0, .35, -.2], [0, 1, 0], [1.45, 2.2, 1.45], { color: lit, mat: 'veil', kind: VEIL.embers, group: 2 });
    ring('chest', [0, 1.42, -.2], 1.5, 11, (i) => i % 2 ? 'stele' : 'rock2', (i) => i % 2 ? [.14, .5, .14] : [.17, .3, .17], { rate: 1.1, tilt: .4, wave: .1, lift: .2, color: dark, tip: '#8a8698', kind: 'stone', group: 2 });
    ring('chest', [0, .62, .62], .42, 6, 'shard', [.07, .52, .07], { plane: 'z', lift: .5, color: '#5a48a0', tip: '#e8dcff', kind: 'ice', group: 2 });
    // Final: the light bends round it.
    for (const [r, axis, rate] of [[1.05, [1, .2, .1], 1.3], [1.3, [.2, 1, .5], -1], [1.95, [.3, .5, 1], .7]]) put('hoop', 'chest', [0, 1.42, -.2], axis, [r, 1, r], { color: lit, mat: 'glow', group: 3, spin: [...axis, rate] });
    ring('chest', [0, 1.7, -.2], 2.2, 8, 'stele', [.24, 1.15, .24], { dir: 'up', rate: -.5, wave: .5, face: true, color: rock, tip: '#c0b8e0', kind: 'stone', group: 3 });
    put('flame', 'chest', [0, .2, -.2], [0, 1, 0], [2.05, 2.75, 2.05], { color: '#ff9ad8', mat: 'veil', kind: VEIL.embers, group: 3 });
  } },
  // The bench is empty and the sentence stands. Hero: the great doors behind an unlit hood.
  'absent-magistrate': { family: 'wraith', title: 'Judgment in Absentia', recipe({ put, both, ring, low }, P) {
    const ebony = '#1c161e', wine = '#5a1420', gilt = '#c09848', veil = P.glow;
    // The portal it carries.
    put('frame', 'chest', [0, -1.35, -.62], [0, 1, 0], [.86, 2.85, .62], { color: ebony, tip: '#3a2c3a', mat: 'metal', kind: 'gilt' });
    both('stele', 'chest', [1.02, -1.35, -.62], [0, 1, 0], [.14, 2.2, .2], { color: ebony, tip: gilt, kind: 'stone' });
    both('door', 'chest', [.4, -1.28, -.6], [0, 1, 0], [.4, 2.0, .4], { color: ebony, tip: '#3a2430', mat: 'metal', kind: 'gilt', group: 1 });
    // Open, there is only light on the other side.
    put('gap', 'chest', [0, -1.28, -.66], [0, 1, 0], [.78, 2.55, .4], { color: veil, mat: 'veil', kind: VEIL.door, group: 2 });
    for (const k of [-1, 1]) put('door', 'chest', [k * .98, -1.28, -.42], [0, 1, 0], [.4, 2.1, .4], { color: ebony, tip: '#3a2430', mat: 'metal', kind: 'gilt', group: 2, roll: k * -1.15 });
    // An empty hood: a cowl round a dark that nothing is in.
    put('orb', 'head', [0, -.1, .02], [0, 1, 0], [.2, .52, .16], { color: '#000000', kind: 'nothing' });
    ring('head', [0, .12, .08], .24, 11, 'petal', (i) => [.13, .36, .1], { plane: 'z', arc: Math.PI * 1.35, from: -.175 * Math.PI, lift: .2, color: ebony, tip: wine, kind: 'cloth' });
    // Collar, stole and chain of office.
    both('plate', 'chest', [.24, .16, -.06], [.62, 1, -.15], [.3, .72, .2], { color: ebony, tip: gilt, mat: 'metal', kind: 'gilt', roll: .5 });
    both('banner', 'chest', [.18, .26, .3], [.03, -1, .02], [.13, 2.1, .14], { color: wine, tip: '#2a0810', kind: 'cloth', sway: .03, spin: [1, 0, 0, 1.1] });
    both('banner', 'upperarm', [.12, .02, -.02], [.35, -1, -.1], [.24, 1.7, .22], { color: ebony, tip: wine, kind: 'cloth', sway: .05, spin: [1, 0, .4, 1.3] });
    both('chain', 'chest', [.24, .3, .3], [-.32, -1, .1], [.045, .72], { color: gilt, mat: 'metal', kind: 'brass' });
    put('eye', 'chest', [0, -.46, .4], [0, 1, 0], [.13, .1, .1], { color: gilt, mat: 'metal', kind: 'gilt' });
    // The gavel, and scales with nothing on either side.
    put('hammer', 'hand_R', [.1, -.95, .16], [.16, 1, .1], [.26, 1.7, .26], { color: ebony, tip: gilt, mat: 'metal', kind: 'gilt' });
    put('rod', 'hand_L', [-.02, -.12, .28], [0, 1, 0], [.03, .72], { color: gilt, mat: 'metal', kind: 'brass' });
    put('rod', 'hand_L', [-.5, .56, .28], [1, .12, 0], [.026, .98], { color: gilt, mat: 'metal', kind: 'brass' });
    for (const [x, y] of [[-.48, .56], [.44, .68]]) { put('chain', 'hand_L', [x, y, .28], [0, -1, 0], [.026, .5], { color: gilt, mat: 'metal', kind: 'brass', sway: .05, spin: [0, 0, 1, 1.4] }); put('bowl', 'hand_L', [x, y - .6, .28], [0, 1, 0], [.2, .28, .2], { color: gilt, mat: 'metal', kind: 'brass', sway: .05, spin: [0, 0, 1, 1.4], about: [x, y, .28] }); }
    // Final: every court in session at once.
    ring('chest', [0, -1.0, -.2], 1.85, 5, 'frame', [.42, 1.7, .4], { dir: 'up', arc: Math.PI * 1.25, from: -Math.PI * 1.125, face: true, color: ebony, tip: gilt, mat: 'metal', kind: 'gilt', group: 3 });
    ring('chest', [0, -.95, -.2], 1.85, 5, 'gap', [.38, 1.5, .3], { dir: 'up', arc: Math.PI * 1.25, from: -Math.PI * 1.125, face: true, color: veil, mat: 'veil', kind: VEIL.door, group: 3 });
    ring('head', [0, .55, -.1], .5, 11, 'spike', (i) => [.045, i % 2 ? .45 : .85, .02], { plane: 'z', arc: Math.PI, color: gilt, tip: veil, mat: 'metal', kind: 'gilt', group: 3 });
  } },
  // Fed on itself for the sake of the vow. Hero: the antlers on that neck, and the open ribs.
  'crimson-rite': { family: 'quad', title: 'The Vow Kept in Blood', recipe({ put, both, ring, low }, P) {
    const horn = '#4a1a18', bone = '#e4d6bc', blood = '#ff2a3a', iron = '#3a3030';
    both('bough', 'head', [.1, .2, -.24], [.8, 1, -.55], [.105, 1.55, .105], { color: horn, tip: bone, kind: 'horn' });
    both('bough', 'head', [.13, .12, -.36], [1.1, .5, -.9], [.075, 1.05, .075], { color: horn, tip: bone, kind: 'horn', roll: 1.4 });
    // Crown of fractured blood-thorns arching over the brow between the antlers.
    put('shard', 'head', [0, .24, .06], [0, 1, -.2], [.05, .44, .04], { color: '#5a0a14', tip: blood, kind: 'ice' });
    for (let i = 1; i <= 3; i++) both(i % 2 ? 'horn' : 'shard2', 'head', [.075 * i, .21 - .025 * i, .04 - .05 * i], [.32 * i, 1 - .14 * i, -.35], [.038, .42 - .05 * i, .035], { color: '#4a0810', tip: blood, kind: i % 2 ? 'horn' : 'ice', roll: i * .4 });
    // Ribs worn on the outside, plus a sculpted ribcage gorget clasping neck1 and chest.
    for (let i = 0; i < 7; i++) both('rib', i < 3 ? 'chest' : i < 5 ? 'spine2' : 'spine1', [.035, [.5, .52, .5, .42, .4, .4, .34][i], [.3, .1, -.1, .16, -.02, .32, .14][i]], [.05, -1, .1], [.42 - .022 * i, 1.12 - .09 * i, .24], { color: '#a8937a', tip: bone, kind: 'bone' });
    put('plate', 'chest', [0, .14, .46], [0, .85, .55], [.26, .42, .16], { color: iron, tip: bone, mat: 'metal', kind: 'iron' });
    for (let i = 0; i < 3; i++) both('rib', 'neck1', [.08, .36 - .12 * i, .3 - .04 * i], [.45, -.75, .65], [.24 - .02 * i, .52 - .05 * i, .16], { color: '#b8a48a', tip: bone, kind: 'bone', roll: .35 });
    put('orb', 'chest', [0, -.34, .08], [0, 1, 0], [.15, .42, .22], { color: blood, mat: 'glow' });
    for (let i = 0; i < 9; i++) { const b = i < 4 ? 'neck2' : i < 7 ? 'neck1' : 'chest', y = [.62, .42, .22, .04, .52, .3, .1, .5, .42][i], z = [.1, -.04, -.16, -.24, .04, -.12, -.28, .02, -.24][i]; put('spike', b, [0, y, z], [0, .65, -1], [.05, .44 - .015 * Math.abs(i - 4), .035], { color: horn, tip: bone, kind: 'bone' }); }
    // The stakes it was bound with, and the chain still through them.
    for (const [b, x, y, z, l] of [['chest', .16, .52, -.06, 1.3], ['spine2', -.14, .44, .0, 1.1], ['spine1', .12, .34, .3, .95]]) { put('rod', b, [x, y - .3, z], [x * 1.6, 1, -.35], [.042, l], { color: iron, tip: '#8a7060', mat: 'metal', group: 1 }); put('ring', b, [x + x * 1.6 * (l - .3) * .9, y - .3 + (l - .02) * .9, z - .33 * l], [1, .1, .4], [.15, .15, .15], { color: '#b08a48', mat: 'metal', group: 1 }); }
    both('chain', 'neck1', [.13, .5, .3], [.12, -1, .1], [.05, 1.15], { color: iron, mat: 'metal', sway: .06, spin: [0, 0, 1, 1.4] });
    put('lantern', 'neck1', [.0, -.46, .62], [0, 1, 0], [.17, .44, .17], { color: '#b08a48', mat: 'metal', sway: .06, spin: [0, 0, 1, 1.4], about: [0, .5, .3] });
    put('band', 'neck1', [0, .4, .28], [0, .8, .6], [.21, .5, .21], { color: iron, mat: 'metal' }); put('band', 'neck2', [0, .3, .1], [0, .85, .5], [.17, .45, .17], { color: '#b08a48', mat: 'metal' });
    // The tail is the knife.
    put('blade', 'tail6', [0, -.06, -.62], [0, .12, -1], [.17, .95, .05], { color: '#8a7a70', tip: blood, mat: 'metal', roll: OUT });
    both('blade', 'wing2', [.02, .42, .02], [.2, 1, .1], [.06, .55, .025], { color: '#a8937a', tip: bone, kind: 'bone' });
    // Two: the ribs open and it burns out through them.
    for (let i = 0; i < 5; i++) both('rib', i < 3 ? 'chest' : 'spine2', [.1, [.3, .3, .28, .22, .2][i], [.32, .1, -.12, .2, 0][i]], [1, .75 - .12 * i, .05], [.34, 1.25 - .1 * i, .2], { color: '#c8b498', tip: blood, kind: 'bone', group: 2 });
    both('flame', 'chest', [.2, .1, .05], [.7, 1, -.3], [.34, 1.25, .34], { color: blood, mat: 'veil', kind: VEIL.flame, group: 2 });
    both('flame', 'spine2', [.18, .15, 0], [.7, 1, -.4], [.3, 1.0, .3], { color: blood, mat: 'veil', kind: VEIL.flame, group: 2 });
    put('flame', 'chest', [0, -.15, .05], [0, 1, 0], [1.25, 2.0, 1.25], { color: blood, mat: 'veil', kind: VEIL.embers, group: 2 });
    // Final: a crown of spears drawn out of its own body.
    ring('neck2', [0, .5, -.35], .62, 11, 'spike', (i) => [.06, i % 2 ? .95 : 1.5, .03], { plane: 'z', arc: Math.PI * 1.25, from: -.125 * Math.PI, lift: -.25, color: '#5a0a14', tip: blood, kind: 'ice', group: 3 });
    ring('neck2', [0, .5, -.4], .6, 1, 'hoop', [.62, 1, .62], { color: blood, mat: 'glow', group: 3 });
    both('bough', 'head', [.05, .24, -.18], [.32, 1, -.3], [.1, 1.8, .1], { color: '#5a0a14', tip: blood, kind: 'horn', group: 3, roll: 2.6 });
    put('flame', 'spine2', [0, .0, 0], [0, 1, 0], [1.7, 2.5, 1.7], { color: '#ff5a68', mat: 'veil', kind: VEIL.embers, group: 3 });
  } },
  // A letter that would not stay folded. Hero: the paper wings.
  'the-unfolded': { family: 'biped', title: 'That Which Was Folded', recipe({ put, both, ring, low }, P) {
    const paper = '#f2eadb', shade = '#cdbfd8', ink = '#2a1c30', gilt = '#d8b058', lit = P.glow;
    both('fold', 'chest', [.1, .4, -.18], [.95, .85, -.35], [1.35, 2.1, .9], { color: paper, tip: shade, kind: 'paper', sway: .06, spin: [0, 0, 1, 1.1] });
    both('fold', 'chest', [.1, .1, -.18], [1, -.1, -.4], [1.1, 1.5, .8], { color: shade, tip: paper, kind: 'paper', sway: .07, spin: [0, 0, 1, 1.3] });
    // A crane's head on a pleated neck, framed by a floating gilded origami halo seal.
    put('spike', 'head', [0, .1, .06], [0, -.12, 1], [.1, .72, .07], { color: paper, tip: ink, kind: 'paper' });
    put('fold', 'head', [0, .16, -.04], [0, 1, -.65], [.42, .72, .4], { color: paper, tip: lit, kind: 'paper' });
    put('ring', 'head', [0, .24, -.26], [0, .06, 1], [.46, .46, .46], { color: gilt, tip: '#fff0c8', mat: 'metal', kind: 'gilt', spin: [0, .06, 1, .35] });
    ring('head', [0, .24, -.28], .5, low ? 6 : 8, 'fold', (i) => [.18, i % 2 ? .32 : .48, .18], { plane: 'z', rate: .35, color: paper, tip: gilt, kind: 'paper' });
    for (let i = 0; i < 4; i++) put('ring', 'neck', [0, -.1 + i * .07, 0], [0, 1, .2], [.13 - .012 * i, .2, .13 - .012 * i], { color: paper, kind: 'paper' });
    // Skirt and streamers cut from the same sheet, plus layered paper-fold pauldrons.
    ring('hips', [0, .06, 0], .16, 9, 'fold', (i) => [.5, .95 + .2 * (i % 2), .35], { lift: -1.25, color: paper, tip: shade, kind: 'paper' });
    both('page', 'forearm', [.06, .02, -.04], [.8, .9, -.7], [.12, .72, .1], { color: paper, tip: shade, kind: 'paper' });
    both('fold', 'upperarm', [.04, .08, 0], [.9, .7, 0], [.42, .55, .5], { color: paper, tip: shade, kind: 'paper' });
    both('fold', 'upperarm', [.06, .18, -.02], [.62, 1, -.18], [.54, .76, .54], { color: paper, tip: gilt, kind: 'paper' });
    both('page', 'upperarm', [.02, .22, .06], [.85, .55, .2], [.18, .48, .12], { color: gilt, tip: '#fff0c8', mat: 'metal', kind: 'gilt' });
    both('blade', 'hand', [0, -.42, .06], [0, -1, .2], [.07, .6, .02], { color: paper, tip: ink, kind: 'paper' });
    // The seal and boards that kept it shut.
    both('box', 'chest', [.24, -.2, .28], [0, 1, .02], [.22, .82, .045], { color: '#4a1c3a', tip: '#6a2c50', kind: 'leather', group: 1, roll: .28 });
    both('band', 'chest', [0, .1, .02], [0, 1, 0], [.52, .3, .36], { color: '#c09848', mat: 'metal', kind: 'gilt', group: 1 });
    put('orb', 'chest', [0, .1, .42], [0, 0, 1], [.12, .1, .12], { color: '#b02040', kind: 'porcelain', group: 1 });
    // Leaves that have already escaped.
    ring('chest', [0, .1, 0], 1.25, 7, 'page', [.17, .46, .16], { dir: 'up', rate: .35, wave: .5, face: true, color: paper, tip: '#ffffff', kind: 'paper' });
    // Two: unfold once more, with outer gilded halo seal and rising gilded motes.
    both('fold', 'chest', [.06, .5, -.26], [.35, 1.2, -.3], [1.5, 2.9, 1], { color: paper, tip: lit, kind: 'paper', group: 2, sway: .05, spin: [0, 0, 1, .9] });
    both('fold', 'chest', [.06, -.1, -.26], [.75, -.9, -.4], [1.2, 1.9, .9], { color: shade, tip: lit, kind: 'paper', group: 2, sway: .05, spin: [0, 0, 1, 1] });
    put('ring', 'chest', [0, .52, -.36], [0, .06, 1], [.95, .95, .95], { color: gilt, tip: lit, mat: 'metal', kind: 'gilt', group: 2, spin: [0, .06, 1, -.42] });
    ring('chest', [0, .25, 0], 1.05, 3, 'pane', [.42, 1.05, .3], { dir: 'up', rate: -.45, face: true, color: lit, mat: 'veil', kind: VEIL.script, group: 2 });
    put('flame', 'chest', [0, -.25, 0], [0, 1, 0], [1.3, 2.2, 1.3], { color: lit, mat: 'veil', kind: VEIL.embers, group: 2 });
    // Final: the whole sheet, a star with the creature as its crease.
    ring('chest', [0, .5, -.42], .25, 10, 'fold', (i) => [1.15, i % 2 ? 2.1 : 3.0, 1], { plane: 'z', rate: .1, lift: -.12, color: paper, tip: lit, kind: 'paper', group: 3 });
    ring('chest', [0, .5, -.3], 1.5, 10, 'shard2', [.05, .55, .05], { plane: 'z', rate: .1, color: lit, mat: 'glow', group: 3 });
    put('flame', 'chest', [0, -.1, -.1], [0, 1, 0], [1.9, 2.8, 1.9], { color: '#ffe6b0', mat: 'veil', kind: VEIL.embers, group: 3 });
  } },
  // A long-case clock that has begun to walk. Hero: the dial, telling a time that is nearly up.
  'escapement-engine': { family: 'biped', title: 'The Second That Waits', recipe({ put, both, ring, low }, P) {
    const brass = '#c89a48', steel = '#6a7a80', teal = '#1c444a', pale = '#fff0c8';
    put('dial', 'chest', [0, .3, .56], [0, 1, 0], [.72, .72, .9], { color: brass, mat: 'metal', kind: 'brass' });
    put('hand', 'chest', [0, .3, .72], [0, 1, 0], [.05, .56, .1], { color: '#1a1418', mat: 'metal', kind: 'iron', spin: [0, 0, 1, -.9] });
    put('hand', 'chest', [0, .3, .75], [.7, .7, 0], [.06, .38, .1], { color: '#1a1418', mat: 'metal', kind: 'iron', spin: [0, 0, 1, -.12] });
    put('orb', 'chest', [0, .3, .72], [0, 0, 1], [.06, .06, .06], { color: brass, mat: 'metal', kind: 'gilt' });
    // The pendulum swings between its legs.
    put('rod', 'hips', [0, .0, .24], [0, -1, .03], [.026, .82], { color: brass, mat: 'metal', kind: 'brass', sway: .32, spin: [0, 0, 1, 3.1] });
    put('orb', 'hips', [0, -.8, .16], [0, 0, 1], [.2, .16, .2], { color: brass, tip: pale, mat: 'metal', kind: 'gilt', sway: .32, spin: [0, 0, 1, 3.1], about: [0, 0, .24] });
    // The train, showing over the shoulders.
    put('gear', 'chest', [0, .5, -.46], [0, .02, 1], [1.02, 1.1, 1.02], { color: brass, tip: '#e8c070', mat: 'metal', kind: 'brass', spin: [0, .02, 1, .35] });
    both('cog', 'chest', [.95, .92, -.36], [0, 0, 1], [.42, .5, .42], { color: steel, mat: 'metal', spin: [0, 0, 1, -.85] });
    put('cog', 'chest', [.62, -.34, -.38], [0, 0, 1], [.32, .4, .32], { color: steel, mat: 'metal', spin: [0, 0, 1, -1.1] });
    put('key', 'chest', [0, .2, -.7], [0, .05, -1], [.62, .85, .62], { color: brass, mat: 'metal', kind: 'brass', spin: [0, .05, -1, .5] });
    // Bonnet and finials.
    put('bracket', 'head', [0, .16, 0], [0, 1, 0], [.25, .12, .22], { color: teal, tip: brass, mat: 'metal', kind: 'gilt' });
    put('orb', 'head', [0, .26, 0], [0, 1, 0], [.17, .3, .15], { color: teal, tip: brass, mat: 'metal', kind: 'gilt' });
    put('spike', 'head', [0, .54, 0], [0, 1, 0], [.04, .4], { color: brass, tip: pale, mat: 'metal', kind: 'gilt' });
    both('tower', 'upperarm', [.08, .02, 0], [.22, 1, 0], [.22, .44, .22], { color: teal, tip: brass, mat: 'metal', kind: 'gilt' });
    if (!low) both('cog', 'forearm', [.2, -.2, .06], [1, 0, .1], [.28, .5, .28], { color: brass, mat: 'metal', kind: 'brass', spin: [1, 0, .1, .8] });
    if (!low) both('hammer', 'hand', [0, -.42, .16], [0, -.2, 1], [.2, .5, .2], { color: steel, tip: brass, mat: 'metal' });
    both('band', 'shin', [0, -.14, 0], [0, 1, -.1], [.17, .4, .17], { color: brass, mat: 'metal', kind: 'brass' });
    // The case doors, thrown at the first strike of the hour.
    both('door', 'chest', [.86, -.24, .78], [.06, 1, 0], [.3, 1.1, .34], { color: teal, tip: '#2c6a70', mat: 'metal', kind: 'gilt', roll: -.62, group: 1 });
    // Two: the movement comes out of the case.
    ring('chest', [0, .4, -.3], 1.42, low ? 4 : 7, 'cog', (i) => [.24 + .12 * (i % 2), .5, .24 + .12 * (i % 2)], { plane: 'z', arc: Math.PI * 1.3, from: -.15 * Math.PI, color: brass, mat: 'metal', kind: 'brass', group: 2, each: (i) => ({ spin: [0, 0, 1, i % 2 ? .8 : -.8] }) });
    ring('chest', [0, .3, .5], .8, low ? 6 : 12, 'hand', (i) => [.045, i % 3 ? .3 : .52, .05], { plane: 'z', rate: -.6, color: pale, mat: 'glow', group: 2 });
    // Final: the heavens it was built to follow.
    for (const [r, axis, rate] of [[1.65, [1, .4, 0], 1], [1.85, [-.4, 1, .3], -.8], [2.05, [.1, .3, 1], .6]].slice(low ? 1 : 0)) put('ring', 'chest', [0, .4, 0], axis, [r, 1, r], { color: brass, tip: pale, mat: 'metal', kind: 'gilt', group: 3, spin: [...axis, rate] });
    ring('chest', [0, .4, -.6], .5, low ? 6 : 12, 'hand', (i) => [.09, i % 3 ? 1.35 : 1.95, .06], { plane: 'z', rate: -.35, color: brass, tip: pale, mat: 'metal', kind: 'gilt', group: 3 });
  } },
  // A gatehouse that advances. Hero: the towers, the shield, and the field in front of them.
  'bulwark-prime': { family: 'biped', title: 'The Wall That Walks', recipe({ put, both, ring, low }, P) {
    const steel = '#5a6068', dark = '#26292e', amber = P.glow, paint = '#a8541c';
    both('tower', 'chest', [.95, .42, -.18], [.04, 1, 0], [.44, 1.15, .44], { color: steel, tip: '#7a828c', mat: 'metal' });
    both('barrel', 'chest', [.95, .98, .22], [0, .04, 1], [.16, .85, .16], { color: dark, tip: steel, mat: 'metal' });
    // The gate: arch, portcullis, light behind the bars.
    put('frame', 'chest', [0, -.6, .6], [0, 1, 0], [.52, 1.3, .7], { color: steel, tip: '#7a828c', mat: 'metal' });
    put('gap', 'chest', [0, -.55, .6], [0, 1, 0], [.45, 1.18, .3], { color: amber, mat: 'glow' });
    for (let i = -3; i <= 3; i++) put('rod', 'chest', [i * .125, -.56, .72], [0, 1, 0], [.03, 1.08 - .045 * i * i], { color: dark, mat: 'metal' });
    for (let i = 0; i < 4; i++) put('rod', 'chest', [-.42, -.34 + i * .24, .74], [1, 0, 0], [.026, .84], { color: dark, mat: 'metal' });
    put('bracket', 'chest', [0, .74, .1], [0, 1, 0], [.62, .22, .5], { color: paint, tip: steel, mat: 'metal' });
    for (let i = -2; i <= 2; i++) put('box', 'chest', [i * .27, .94, .44], [0, 1, 0], [.095, .2, .1], { color: steel, mat: 'metal' });
    // The shield arm.
    put('shield', 'forearm_L', [-.34, -1.18, .38], [0, 1, 0], [.82, 2.25, .55], { color: steel, tip: paint, mat: 'metal', kind: 'gilt', roll: -.5 });
    // The other hand is a ram.
    put('barrel', 'hand_R', [.02, -.18, .06], [0, -.25, 1], [.32, .8, .32], { color: paint, tip: steel, mat: 'metal' });
    put('band', 'forearm_R', [0, -.24, .06], [0, 1, .1], [.44, .9, .44], { color: dark, mat: 'metal' });
    // Sculpted leg plates & articulated knee greaves.
    both('plate', 'thigh', [.1, -.52, .3], [0, 1, .1], [.4, .72, .26], { color: steel, tip: paint, mat: 'metal' });
    both('plate', 'shin', [0, -.36, .3], [0, 1, .05], [.38, .66, .24], { color: dark, tip: steel, mat: 'metal' });
    both('bracket', 'shin', [0, .06, .34], [0, 1, .14], [.36, .24, .26], { color: paint, tip: steel, mat: 'metal' });
    both('plate', 'shin', [.22, -.02, .22], [.45, 1, .28], [.22, .38, .18], { color: steel, tip: paint, mat: 'metal', kind: 'iron' });
    // Articulated rune-etched bastion crest rising behind the helm & collar.
    put('bracket', 'head', [0, .1, .1], [0, 1, 0], [.26, .2, .26], { color: paint, tip: steel, mat: 'metal' });
    put('plate', 'head', [0, .28, -.06], [0, 1, -.18], [.24, .56, .16], { color: steel, tip: paint, mat: 'metal', kind: 'iron' });
    both('blade', 'head', [.2, .26, -.08], [.45, 1, -.22], [.1, .52, .05], { color: dark, tip: amber, mat: 'metal', kind: 'iron' });
    if (!low) both('plate', 'chest', [.34, .92, -.16], [.32, 1, -.24], [.28, .54, .16], { color: steel, tip: paint, mat: 'metal', kind: 'iron' });
    // The field: three panes of light you can see it through.
    for (let i = -1; i <= 1; i++) put('pane', 'hips', [i * 1.38, -1.1, 1.85 - .55 * Math.abs(i)], [0, 1, 0], [.76, 2.9, .5], { color: amber, mat: 'veil', kind: VEIL.hex, group: 1, roll: i * .72 });
    ring('hips', [0, 1.6, .3], 1.75, 3, 'drone', [.2, .3, .2], { arc: Math.PI * .8, from: Math.PI * .1, dir: 'up', face: true, color: steel, tip: paint, mat: 'metal', group: 1 });
    // Two: no more wall; guns & reactor sparks.
    both('barrel', 'chest', [.72, 1.52, -.1], [.06, .1, 1], [.13, 1.0, .13], { color: dark, tip: amber, mat: 'metal', group: 2 });
    both('barrel', 'chest', [1.18, 1.52, -.1], [.06, .1, 1], [.13, 1.0, .13], { color: dark, tip: amber, mat: 'metal', group: 2 });
    for (let i = 0; i < 6; i++) put('barrel', 'chest', [-.4 + (i % 3) * .4, .5 + Math.floor(i / 3) * .4, -.95], [0, 1, -.7], [.16, .6, .16], { color: dark, tip: steel, mat: 'metal', group: 2 });
    both('spike', 'forearm', [.36, -.1, -.1], [.9, .7, -.4], [.12, .7, .06], { color: paint, tip: steel, mat: 'metal', group: 2 });
    put('flame', 'chest', [0, -.2, .1], [0, 1, 0], [1.5, 2.4, 1.5], { color: amber, mat: 'veil', kind: VEIL.embers, group: 2 });
    // Final: the field comes back as a crown, and the reactor stands clear.
    ring('chest', [0, .5, 0], 2.05, 6, 'pane', [.72, 1.5, .4], { dir: 'up', rate: .5, face: true, color: amber, mat: 'veil', kind: VEIL.hex, group: 3 });
    put('barrel', 'chest', [0, .95, -.5], [0, 1, -.2], [.34, 1.25, .34], { color: steel, tip: paint, mat: 'metal', group: 3 });
    ring('chest', [0, 2.35, -.75], .62, 8, 'spike', [.08, .6, .05], { lift: .3, rate: .8, color: amber, mat: 'glow', group: 3 });
    ring('chest', [0, 2.6, 0], 1.5, 5, 'drone', [.24, .36, .24], { dir: 'up', rate: -.7, face: true, color: steel, tip: paint, mat: 'metal', group: 3 });
    put('flame', 'chest', [0, .1, -.2], [0, 1, 0], [2.1, 2.9, 2.1], { color: amber, mat: 'veil', kind: VEIL.embers, group: 3 });
  } },
});
export const BOSS_IDS = Object.freeze(Object.keys(BOSSES));

/** Kit.build() output for a boss. `palette`: the creature's own { body, accent, glow }; element from its Oath. */
export function buildBoss(rig, id, element, palette = {}, low = false) {
  const spec = BOSSES[id]; if (!spec) return null;
  const st = ELEMENT_STYLE[element] ?? ELEMENT_STYLE.earth, glow = palette.glow ?? '#ffffff';
  const P = { glow, a: mix(st.a, palette.body ?? st.a, .3), b: mix(st.b, palette.accent ?? st.b, .25), metal: mix('#8a8f98', palette.accent ?? '#c9a45a', .4), dark: mix('#15161c', palette.body ?? '#222', .35) };
  const kit = new Kit(rig, low ? THRIFTY : FINE); spec.recipe(bench(kit, rig, low), P, rig.unit);
  return kit.build();
}

/** uGrow targets [always, armour, second form, final form] for a phase index (0 = opening). */
export function growFor(phase) { return phase >= 2 ? [1, 0, 1, 1] : phase >= 1 ? [1, 0, 1, 0] : [1, 1, 0, 0]; }
