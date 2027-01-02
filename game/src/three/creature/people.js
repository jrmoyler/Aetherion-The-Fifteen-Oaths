// The people who are fought at the end of a story (STORY_BOSSES in shared/creatures.js): what each wears over a body the
// realm's own folk already have, and which of that body's takes carry a fight. They are not creatures. Nothing here may
// burn them in, break them up or take them apart: when they give way they sit down.
// Written like the recipes in bosses.js: group 0 always worn, 1 put away when the fight turns, 2 and 3 brought out later.


/** What a fight asks of a body → the take a person answers with. */
const TAKES = { attack: 'attack_2', roar: 'cast_aoe', death: 'sit' };
/** Ground covered by the walk and the run in a second, and where in the blow it lands. */
export const PERSON_GAIT = [1.5, 5.2, .42];
const cast = new WeakMap();
/** A person's clips under the names every creature's fight is asked for by. */
export function personClips(raw) {
  let list = cast.get(raw);
  if (!list) {
    const taken = Object.entries(TAKES).map(([name, from]) => { const take = raw.find((clip) => clip.name === from)?.clone(); if (take) take.name = name; return take; }).filter(Boolean);
    list = [...raw.filter((clip) => !taken.some((t) => t.name === clip.name)), ...taken];
    cast.set(raw, list);
  }
  return list;
}

export const PEOPLE = Object.freeze({
  // The patron: folded panels from one shoulder only, a mask he can put by, and the screens he works between.
  'audience-of-one': { title: 'Patron of the Finished City', recipe({ put, ring, low }, P) {
    const paper = { color: '#efe7da', tip: '#c8a050', kind: 'paper' }, plum = { color: '#4a2f55', tip: '#c8a050', kind: 'paper' }, gilt = { color: '#b08a3c', tip: '#f0dca0', mat: 'metal', kind: 'gilt' };
    put('mask', 'head', [0, .09, .13], [0, 1, .08], [.13, .25, .11], { color: '#f2ece0', tip: '#b08a3c', kind: 'porcelain', group: 1 });
    for (let i = 0; i < 6; i++) put('page', 'upperarmL', [.03 - .01 * i, .05, -.1 + .045 * i], [.42 - .05 * i, -1, -.5 + .2 * i], [.085, .62 + .07 * i, .07], { ...(i % 2 ? paper : plum), sway: .05, spin: [0, 0, 1, 1.1] });
    put('fold', 'upperarmL', [.02, .1, -.02], [.35, 1, -.2], [.2, .17, .2], paper);
    // His screens stand behind him, and turn a little as he works them.
    const screen = (x, z, turn, group) => { put('frame', 'hips', [x, -.96, z], [0, 1, 0], [.52, 1.95, .3], { ...gilt, roll: turn, group }); put('page', 'hips', [x, -.86, z], [0, 1, 0], [.4, 1.7, .05], { ...(group ? plum : paper), roll: turn, group, sway: .02, spin: [0, 1, 0, .6] }); };
    screen(-1.05, -.75, .5); screen(1.05, -.75, -.5);
    if (!low) { screen(-1.75, .05, 1, 2); screen(1.75, .05, -1, 2); }
    // The last form is a whole house: footlights at his feet and the borders hung over him.
    ring('hips', [0, -.96, .1], 1.35, low ? 5 : 9, 'lantern', [.085, .17, .085], { dir: 'up', color: '#5a4260', tip: P.glow, mat: 'metal', group: 3, arc: Math.PI, from: 0 });
    for (let i = 0; i < (low ? 3 : 5); i++) put('banner', 'hips', [(i - (low ? 1 : 2)) * (low ? .8 : .55), 1.65, -.95], [0, -1, 0], [.3, .62 + .12 * (i % 2), .08], { ...plum, group: 3, sway: .05, spin: [1, 0, 0, .9] });
  } },
  // The marshal: a timing harness, a flywheel on each forearm, and the staff she stops wagons with.
  'final-schedule': { title: 'Marshal of the Relief', recipe({ put, ring, low }, P) {
    const brass = { color: '#a8803e', tip: '#ffe2a0', mat: 'metal', kind: 'brass' }, teal = { ...brass, color: '#1c5a5c' };
    put('dial', 'spine2', [0, -.02, .17], [0, 0, 1], [.1, .1, .1], brass);
    put('gear', 'spine2', [0, .02, -.2], [0, 0, 1], [.2, .22, .2], { ...brass, spin: [0, 0, 1, .5] });
    for (const k of [-1, 1]) put('cog', 'spine2', [k * .19, .17, -.19], [0, 0, 1], [.09, .14, .09], { ...teal, spin: [0, 0, 1, -1.1 * k] });
    for (const [side, k] of [['L', 1], ['R', -1]]) put('cog', 'forearm' + side, [k * .1, -.06, .05], [k, .25, .3], [.1, .11, .1], { ...brass, spin: [k, .25, .3, 2.2] });
    // The staff: a rod shod at the foot, two clock hands for a head and a ring for the hour.
    put('rod', 'handR', [-.02, -1.02, .05], [0, 1, 0], [.022, 2.05, .022], { color: '#3c2c1e', tip: '#c89a48', kind: 'wood' });
    put('hoop', 'handR', [-.02, 1.1, .05], [0, 0, 1], [.15, .15, .15], brass);
    for (const [x, y, tall] of [[0, 1, .27], [.9, .55, .19]]) put('hand', 'handR', [-.02, 1.1, .05], [x, y, 0], [.022, tall, .014], { ...brass, kind: 'gilt' });
    // Two: the dial behind her is set going. Last: the hoops that carry her when nothing else will.
    ring('spine2', [0, .05, -.3], .2, low ? 6 : 12, 'hand', (i) => [.02, i % 3 ? .3 : .46, .014], { plane: 'z', rate: -.35, ...brass, kind: 'gilt', group: 2 });
    for (const [r, axis, rate] of [[.72, [1, .4, 0], 1], [.84, [-.4, 1, .3], -.8]].slice(low ? 1 : 0)) put('hoop', 'spine2', [0, -.1, 0], axis, [r, 1, r], { ...brass, kind: 'gilt', group: 3, spin: [.2, 1, .3, rate] });
  } },
});
