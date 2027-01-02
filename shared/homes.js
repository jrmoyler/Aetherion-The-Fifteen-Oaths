// Homes: the fifteen forms of AETHERION_CANON/15_HOUSING, what may be set down in them, and where it may stand.
// Pure. Ground: home-plots.generated.js (tools/world/home-plots.mjs). Simulation: shared/sim/home.js. Shapes: three/homes/.
//
// A home's own space: metres, x to the right of someone facing out of the door, z toward the road, origin at the middle of
// its footing, y 0 at the floor. Everything a player arranges is kept in that space, so a home may stand on any plot of its
// realm and look the same inside.
import { OATHS, OATH_BY_ID } from './oaths.js';
import { FOOT, HOME_PLOTS, into, onPlot, outOf } from './home-ground.js';

export { FOOT, HOME_PLOTS, into, onPlot, outOf };
export const PIECE_MAX = 150, GRID = .25, TURNS = 24, LAMP_MAX = 8;
export const HOME_PRICE = 300;     // the first home is given; each one after it is bought once
export const HOME_LEVEL = 4;
export const FINE_STANDING = 25;   // at which a realm shows its own furnishing; what was learned stays learned

// room: [x0, z0, x1, z1] of the walls' inner faces, or {r, x, z} for an eight-sided one. h: height under the ceiling.
// door: x of the doorway in the front wall. post: [x, z, turn] of the workshop. hearth: [x, z, turn]. gear: where the answer is worked.
const F = (form, room, h, door, post, hearth, gear, shop, answer) => ({ form, room, h, door, post, hearth, gear, shop, answer });
/** answer: {name, rest, set, hour: [from, to], sky, why}. `sky` is what the realm sends; the answer is what this home does about it. */
const A = (name, off, on, hour, sky, why) => ({ name, off, on, hour, sky, why });
const FORMS = [
  F('Refractory courtyard', [-7.2, -6.3, 7.2, -.4], 3.7, -1.5, [5.2, 3.6, -Math.PI / 2], [-4.2, -5.7, 0], [-6.4, 2.6], 'heat-rated quench workshop', A('Vent stacks', 'Close the vents', 'Open the vents', [11, 17], 'ash heat', 'The stacks draw the heat and the ash up and out.')),
  F('Insulated archive apartment', [-6.2, -6.2, 6.2, 2.2], 3.4, 2.5, [-4.6, -3.2, Math.PI / 2], [3.6, -5.6, 0], [-5.4, 4.3], 'dry store and cataloguing desk', A('Storm shutters', 'Fold the shutters back', 'Close the shutters', [20, 6], 'hard frost', 'The double wall keeps one even cold for paper and one even warmth for you.')),
  F('Grounded tower residence', { r: 5.7, x: 0, z: -1.1 }, 4.4, 0, [-3.3, -2.9, .8], [3.2, -4.1, -.65], [6.6, 3.6], 'grounded bench and signal terminal', A('Lightning mast', 'Lower the mast', 'Raise the mast', [15, 21], 'dry lightning', 'The mast takes the strike and the copper carries it to the ground.')),
  F('Canal-side stilt dwelling', [-6.4, -6.2, 6.4, 1.6], 3.4, -2.5, [5.4, 4, -Math.PI / 2], [3.8, -5.6, 0], [-6.6, 4.4], 'cistern and net loft', A('Flood boards', 'Draw the flood boards', 'Drop the flood boards', [3, 9], 'high water', 'The floor stands above the flood mark. The boards keep the wash out of the court.')),
  F('Terraced stone dwelling', [-7, -6.2, 5.6, .4], 3.5, .5, [5.4, 3.8, -Math.PI / 2], [-5, -5.6, 0], [-6.4, 3.4], 'masonry yard and resonance bench', A('Catch fence', 'Lay the fence down', 'Stand the fence up', [5, 11], 'falling rock', 'The fence stops what rolls and leaves the way out clear.')),
  F('Wind-baffled cliff dwelling', [-6.6, -6.2, 6.6, 1.2], 3.5, 3, [-4.8, -3, Math.PI / 2], [4, -5.6, 0], [-6.2, 3.6], 'music room and sail loft', A('Wind baffles', 'Turn the baffles open', 'Turn the baffles to the wind', [13, 20], 'cliff wind', 'The blades break the wind before it reaches the door, and hum low instead of whistling.')),
  F('Living-tree courtyard home', { r: 5.7, x: 0, z: -1.1 }, 3.9, 0, [5.9, 4.4, -Math.PI / 2], [-3.3, -4, .65], [-6.3, 4], 'planters and animal court', A('Growth hoops', 'Loosen the hoops', 'Draw the hoops in', [6, 12], 'root push', 'The hoops ask the tree to grow around the room and never through it.')),
  F('Sealed greenhouse residence', [-6.6, -6.2, 6.6, .8], 3.8, -3, [4.6, -3, -Math.PI / 2], [-1.2, -5.6, 0], [5.8, 3.8], 'vented laboratory and recovery sink', A('Seal and hood', 'Open the seal', 'Seal the house', [18, 24], 'sour mist', 'The mist stays outside and the sink keeps what you spill.')),
  F('Shaded marble dwelling', [-6.8, -6.2, 6.8, -.4], 4, 0, [-4.9, -3.4, Math.PI / 2], [4.6, -5.6, 0], [6.5, 3.4], 'relief bench and shielded lightwell', A('Court awning', 'Furl the awning', 'Spread the awning', [10, 16], 'white glare', 'The awning takes the glare and leaves the light.')),
  F('Anchored observatory residence', { r: 5.7, x: 0, z: -1.1 }, 4.6, 0, [3.4, -3, -.85], [-3.3, -4, .65], [-6.5, 3.6], 'instrument balcony and calibration bench', A('Anchor weights', 'Lift the anchors', 'Lower the anchors', [21, 4], 'light ground', 'The weights hold the house while the ground forgets how heavy it is.')),
  F('Phase-stable courtyard dwelling', [-6.8, -6.2, 6.8, -.2], 3.6, -3.5, [4.8, -3.2, -Math.PI / 2], [0, -5.6, 0], [6.3, 3.5], 'private study and stable vault', A('Phase stones', 'Let the stones turn', 'Set the stones true', [0, 5], 'slipping walls', 'While the stones agree, a door is a door and a wall is a wall.')),
  F('Ritual-courtyard residence', [-6.8, -6.2, 6.8, -.6], 3.7, 1.5, [-5.2, 3.6, Math.PI / 2], [-4.4, -5.6, 0], [6.3, 3.2], 'private recovery room and craft hearth', A('Stopping lamp', 'Put the lamp out', 'Light the stopping lamp', [19, 1], 'long vigils', 'While it burns, any rite in this house stops at one word from anyone.')),
  F('Reconfigurable stage apartment', [-7, -6.2, 7, 1], 4.1, 0, [-5.2, -2.6, Math.PI / 2], [5, -5.6, 0], [6.5, 4], 'modular partitions and costume workshop', A('Truth lights', 'Dim the truth lights', 'Light the true doors', [17, 23], 'false doors', 'Every real way out is lit, whatever the scenery says.')),
  F('Clockwork-road workshop home', [-7, -6.2, 4.2, .6], 3.7, -3, [5.4, .6, -Math.PI / 2], [-5.2, -5.6, 0], [-6.5, 3.8], 'vehicle bay and timing bench', A('Road brake', 'Release the brake', 'Set the brake', [7, 10], 'the morning rush', 'The turntable before the door holds still, so nobody waits and nobody is hurried.')),
  F('Modular industrial dwelling', [-7, -6.2, 7, .2], 3.6, 2, [-5.2, 3.2, Math.PI / 2], [4.8, -5.6, 0], [6.5, 3.4], 'machine shop and lockable tool store', A('Lockout bar', 'Lift the lockout', 'Set the lockout', [8, 18], 'moving plant', 'The bar holds every machine still while there are people on the floor.')),
];
export const HOMES = Object.freeze(Object.fromEntries(OATHS.map((o) => [o.id, Object.freeze({ id: `housing-${String(o.index).padStart(2, '0')}`, oath: o.id, realm: o.index, ...FORMS[o.index - 1] })])));

/** What is built into each realm's room and no other's: its light, and two things on its walls. Shapes: three/homes/fittings.js. */
export const FITTINGS = Object.freeze(Object.fromEntries(OATHS.map((o) => [o.id, Object.freeze([
  ['Crucible Lamp', 'Tong Rail', 'Glaze Trials'], ['Ice Lantern', 'Card Drawers', 'Snow Almanac'], ['Insulator Lamp', 'Signal Board', 'Earthing Spiral'], ['Float Lamp', 'Tide Board', 'Crossed Oars'], ['Crystal Ring', 'Ringing Stones', 'Cut of the Cliff'],
  ['Kite Lamp', 'Great Pipes', 'Spare Wing'], ['Seed-pod Lamp', 'Growing Wall', 'Drying Branch'], ['Flask Lamp', 'Specimen Frames', 'Herb Rack'], ['Sunburst Lamp', 'Court Mirror', 'Relief Tablet'], ['Orbit Lamp', 'Star Chart', 'Hung Weights'],
  ['Eclipse Lamp', 'Shadow Niches', 'Maze Panel'], ['Candle Wheel', 'House Banner', 'Vow Cords'], ['Stage Lamps', 'Mask Row', 'Dressing Mirrors'], ['Gear Light', 'Long Clock', 'Route Board'], ['Cage Lamp', 'Tool Board', 'Pressure Line'],
][o.index - 1])])));

// ---------------------------------------------------------------------------------------------- what may be set down
// w, d: footprint. flat: others may stand on it. lamp: gives light. cost in materials (shared/crafting.js).
const P = (name, w, d, cost, more = {}) => ({ name, w, d, cost, ...more });
export const PIECES = {
  bed: P('Bed', 1.2, 2.2, { timber: 4, fibre: 4 }, { solid: .7 }),
  table: P('Long Table', 2.25, 1, { timber: 4 }, { solid: .85 }),
  round: P('Round Table', 1.25, 1.25, { timber: 3 }, { solid: .8 }),
  chair: P('Chair', .5, .5, { timber: 1 }, { solid: .6 }),
  stool: P('Stool', .45, .45, { timber: 1 }, { solid: .5 }),
  settle: P('Settle', 1.75, .6, { timber: 3, fibre: 1 }, { solid: .6 }),
  desk: P('Writing Desk', 1.5, .75, { timber: 3, fibre: 1 }, { solid: .85 }),
  shelf: P('Bookshelf', 1.75, .5, { timber: 4 }, { solid: 2 }),
  chest: P('Chest', 1, .65, { timber: 3, ore: 1 }, { solid: .7 }),
  rack: P('Arms Rack', 1.5, .5, { timber: 2, ore: 1 }, { solid: 1.6 }),
  screen: P('Folding Screen', 2, .5, { timber: 2, fibre: 2 }, { solid: 1.9 }),
  wall: P('Low Partition', 2, .25, { timber: 3 }, { solid: 1.2 }),
  rug: P('Rug', 2.5, 1.75, { fibre: 4 }, { flat: true }),
  runner: P('Runner', 3, 1, { fibre: 3 }, { flat: true }),
  cushion: P('Floor Cushion', .75, .75, { fibre: 2 }),
  lamp: P('Standing Lamp', .5, .5, { ore: 1, fibre: 1 }, { solid: 1.7, lamp: 1.62 }),
  brazier: P('Brazier', .75, .75, { stone: 2, ore: 1 }, { solid: 1, lamp: 1.05 }),
  planter: P('Planter', 1, .5, { stone: 2, herb: 2 }, { solid: .6 }),
  tree: P('Potted Tree', 1, 1, { stone: 3, herb: 3 }, { solid: 2 }),
  barrel: P('Barrel', .75, .75, { timber: 2 }, { solid: .95 }),
  basket: P('Basket', .5, .5, { fibre: 2 }, { solid: .4 }),
  standard: P('Oath Standard', .75, .5, { timber: 1, fibre: 3 }, { solid: 2.4 }),
};
/** Each realm's own furnishing: shown to friends of the realm, or to a journeyman of its making trade. */
const FINE = ['Ember Bowl', 'Reading Lantern', 'Signal Glass', 'Shell Fountain', 'Singing Stone', 'Wind Harp', 'Nursery Bough', 'Specimen Case', 'Sun Lens', 'Orrery', 'Quiet Box', 'Shared Cup', 'Honest Mirror', 'Hall Clock', 'Helping Arm'];
for (const o of OATHS) {
  PIECES[`fine-${o.index}`] = P(FINE[o.index - 1], 1, 1, { [`res-${o.index}`]: 2, timber: 1 }, { solid: 1.5, oath: o.id, fine: true, ...([1, 2, 12].includes(o.index) && { lamp: 1.1 }) });
  PIECES[`mark-${o.index}`] = P(`Master's Mark of ${o.name.replace(/^The /, 'the ')}`, 1, .75, { [`res-${o.index}`]: 6, stone: 4 }, { solid: 1.9, oath: o.id, mark: true });
}
export const pieceKnown = (kind) => typeof kind === 'string' && Object.hasOwn(PIECES, kind);

// ---------------------------------------------------------------------------------------------- where it may stand
const snap = (v) => Math.round(v / GRID) * GRID;
/** Put a wish on the grid: [kind, x, z, r] with r in 24ths of a turn. */
export const settle = (kind, x, z, r) => [kind, snap(x), snap(z), (((Math.round(r) % TURNS) + TURNS) % TURNS)];
/** A piece across the middle line of its home's room, turned as a mirror turns it. */
export function mirrored(oath, [kind, x, z, r]) { const h = HOMES[oath], mid = Array.isArray(h.room) ? (h.room[0] + h.room[2]) / 2 : h.room.x; return settle(kind, 2 * mid - x, z, TURNS - r); }
/** Corners of a footprint, half extents hw and hd turned by a. */
function corners(x, z, hw, hd, a) { const c = Math.cos(a), s = Math.sin(a); return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); }
const pieceCorners = ([kind, x, z, r], slack = 0) => corners(x, z, PIECES[kind].w / 2 - slack, PIECES[kind].d / 2 - slack, r / TURNS * Math.PI * 2);
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Two convex outlines touch unless some edge keeps them apart. */
function touch(a, b) {
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const [px, pz] = poly[i], [qx, qz] = poly[(i + 1) % poly.length], nx = qz - pz, nz = px - qx;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of a) { const d = x * nx + z * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, z] of b) { const d = x * nx + z * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false;
  }
  return true;
}
export const WALL = .35;           // thickness of a home's walls
export const DOOR_W = 2;           // wide enough for two, or for a chair on wheels
/** The front face of the room: where the doorway is. */
export const frontOf = (h) => (Array.isArray(h.room) ? h.room[3] : h.room.z + h.room.r * Math.cos(Math.PI / 8));
/** Corners of an eight-sided room's inner face, flat side to the front. */
export const octagon = ({ r, x, z }) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; });
export const inRoom = (h, x, z, m = 0) => (Array.isArray(h.room) ? x > h.room[0] + m && x < h.room[2] - m && z > h.room[1] + m && z < h.room[3] - m
  : octagon(h.room).every(([px, pz], i, all) => { const [qx, qz] = all[(i + 1) % 8], L = Math.hypot(qx - px, qz - pz); return ((x - px) * (qz - pz) - (z - pz) * (qx - px)) / L > m; }));

const lanes = new Map();
/** Floor that must stay clear: the way in from the ramp, the doorway, and room to work at the post, the hearth and the gear. */
export function lanesOf(oath) {
  if (lanes.has(oath)) return lanes.get(oath);
  const h = HOMES[oath], f = frontOf(h), at = ([x, z, a], d, hw, hd) => corners(x + Math.sin(a) * d, z + Math.cos(a) * d, hw, hd, a), out = [
    { poly: box(h.door - DOOR_W / 2, f - 1.5, h.door + DOOR_W / 2, FOOT.hd), why: 'Leave the way in clear.' },
    { poly: at(h.post, 0, 1.25, .7), why: 'The workshop stands there.' }, { poly: at(h.post, 1.3, .9, .65), why: 'Leave room to work at the bench.' },
    { poly: at(h.hearth, .1, 1.05, .55), why: 'The hearth is there.' }, { poly: at(h.hearth, .95, .7, .4), why: 'Nothing may stand so near the fire.' },
    { poly: box(h.gear[0] - .7, h.gear[1] - .7, h.gear[0] + .7, h.gear[1] + .7), why: `${h.answer.name} must stay within reach.` },
  ];
  lanes.set(oath, out); return out;
}
/** Why a piece may not stand there, in the player's words, or null. `but` is the index of the piece being moved. */
export function refusal(oath, pieces, piece, but = -1) {
  const [kind, x, z] = piece, h = HOMES[oath];
  if (!h || !pieceKnown(kind) || ![x, z, piece[3]].every(Number.isFinite)) return 'Nobody here knows how to set that down.';
  if (but < 0 && pieces.length >= PIECE_MAX) return `A home holds ${PIECE_MAX} pieces, and this one is full.`;
  const poly = pieceCorners(piece, .01), inside = poly.every(([u, v]) => inRoom(h, u, v, .02)), def = PIECES[kind];
  if (!poly.every(([u, v]) => onPlot(u, v, -.3))) return 'That is past the edge of your ground.';
  if (!inside) {
    const room = Array.isArray(h.room) ? box(h.room[0] - WALL, h.room[1] - WALL, h.room[2] + WALL, h.room[3] + WALL) : octagon({ ...h.room, r: h.room.r + WALL });
    if (touch(poly, room)) return 'A wall is in the way.';
  }
  if (!def.flat) {
    for (const l of lanesOf(oath)) if (touch(poly, l.poly)) return l.why;
    for (let i = 0; i < pieces.length; i++) if (i !== but && !PIECES[pieces[i][0]].flat && touch(poly, pieceCorners(pieces[i], .01))) return `The ${PIECES[pieces[i][0]].name} is in the way.`;
  }
  if (def.lamp && pieces.reduce((n, q, i) => n + (i !== but && PIECES[q[0]].lamp ? 1 : 0), 0) >= LAMP_MAX) return `${LAMP_MAX} lights are as many as a home needs.`;
  return null;
}
/** Read an arrangement from a save: what still fits is kept in order, the rest goes back to the owner's store. */
export function readPieces(oath, raw) {
  const pieces = [], loose = [], lost = [];
  for (const r of Array.isArray(raw) ? raw.slice(0, PIECE_MAX * 2) : []) {
    if (!Array.isArray(r) || typeof r[0] !== 'string') continue;
    if (!pieceKnown(r[0])) { if (/^[a-z0-9-]{1,24}$/.test(r[0])) lost.push(r.slice(0, 4).map((v, i) => (i && !Number.isFinite(v) ? 0 : v))); continue; } // from a newer world: kept aside untouched
    const p = settle(r[0], Number(r[1]), Number(r[2]), Number(r[3])); if (refusal(oath, pieces, p)) loose.push(r[0]); else pieces.push(p);
  }
  return { pieces, loose, lost };
}
/** The arrangement as one short line for the wire. */
export const writeKit = (pieces) => pieces.map((p) => p.join(',')).join(';');
export const readKit = (s) => (s ? String(s).split(';').map((t) => { const [k, x, z, r] = t.split(','); return [k, +x, +z, +r]; }).filter((p) => pieceKnown(p[0])) : []);

// ---------------------------------------------------------------------------------------------- on the map
/** The safe return point: at the foot of the ramp, facing the door. */
export const gateOf = (plot, oath) => outOf(plot, HOMES[oath].door, FOOT.hd + plot[4] + 1);
/** Is the realm's hardship abroad at this hour (0 to 24)? */
export function abroad(oath, hour) { const [a, b] = HOMES[oath].answer.hour; return a < b ? hour >= a && hour < b : hour >= a || hour < b; }
export const realmName = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
