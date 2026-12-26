// How each weapon is carried. Pure tables and arithmetic (no three.js), so the rules are tested against the GLB
// files themselves (holds.test.mjs).
//
// A weapon's own `grip.primary` node says where the hand closes (the node stores a `matrix`; none of the 75 is
// rotated). The hand sockets of every hero share one frame, measured on the rigs:
//   +Y  out of the top of the fist: where a blade points
//   -Z  along the knuckles, the way the forearm points: where a cutting edge, an arrow or a barrel faces
//   +X  out of the back of the right hand (the left hand's back is -X)
// A plan maps the weapon's own axes onto that frame. `basis` rows are where the weapon's X, Y and Z go.

/** Node name as GLTFLoader leaves it (PropertyBinding strips `[].:/` and turns spaces into underscores). */
export const loaderName = (name) => String(name).replace(/\s/g, '_').replace(/[[\].:/]/g, '');

// Weapon axis -> socket axis, as [x, y, z] rows in the socket frame.
export const BASIS = Object.freeze({
  /** Blade up the fist, edge (weapon +X) to the knuckles. */
  edge: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  /** Barrel (weapon +Z) up the fist where a blade would point, the weapon's top (+Y) to the back of the wrist. */
  muzzle: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  /** A bow in the bow hand: limbs up the fist, the arrow (weapon +X) leaving along the knuckles. */
  bow: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  /** Worn on the right forearm: the sleeve's axis runs to the fist, its top (weapon +Z) over the back of the hand. */
  wornR: [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
  wornL: [[0, 1, 0], [0, 0, -1], [-1, 0, 0]],
  /** Strapped to the left arm: face (weapon +Z) away from the body. */
  shield: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  /** Hanging from the fist: the piece's top is at the grip and the rest falls along the knuckles. */
  hang: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
});

// mode: right | left | dual (one in each hand) | fists (a copy on each fist) | forearm | shield | shoulder | belt
const F = (mode, basis, extra = {}) => Object.freeze({ mode, basis, ...extra });
export const FAMILY_HOLD = Object.freeze({
  swords: F('right', 'edge'), short_blades: F('right', 'edge'), polearms: F('right', 'edge', { twoHanded: true }),
  heavy_impact: F('right', 'edge', { twoHanded: true }), archery: F('left', 'bow', { twoHanded: true }),
  casting_implements: F('right', 'edge'), ritual: F('right', 'muzzle'), martial: F('fists', 'wornR'),
  flexible: F('right', 'edge'), thrown: F('right', 'edge'), tech_ranged: F('right', 'muzzle'),
  integrated: F('forearm', 'wornR'), shields: F('shield', 'shield'), manifested: F('right', 'edge'),
  deployables: F('belt', null),
});
// Pieces whose authored grip or shape needs something other than their family's rule. `nudge` is metres in the
// weapon's own frame, added to the grip point; `grip` replaces it outright.
export const HOLD_OVERRIDE = Object.freeze({
  'arsenal:short_blades/twin-shortblade': { mode: 'dual' },
  'arsenal:short_blades/punch-dagger': { basis: 'wornR', grip: [0, .07, 0], note: 'push dagger: the blade leaves the fist along the knuckles' },
  'arsenal:archery/crossbow': { mode: 'right', basis: 'muzzle', twoHanded: true },
  'arsenal:archery/repeating-crossbow': { mode: 'right', basis: 'muzzle', twoHanded: true },
  'arsenal:tech_ranged/sidearm': { twoHanded: false },
  'arsenal:tech_ranged/pulse-rifle': { twoHanded: true }, 'arsenal:tech_ranged/railgun': { twoHanded: true },
  'arsenal:tech_ranged/beam-projector': { twoHanded: true }, 'arsenal:tech_ranged/grenade-launcher': { twoHanded: true },
  'arsenal:ritual/grimoire': { basis: 'edge', note: 'held by the spine, pages to the knuckles' },
  'arsenal:ritual/relic-orb': { basis: 'edge' },
  'arsenal:ritual/talisman-array': { basis: 'hang' },
  'arsenal:thrown/chakram': { basis: 'hang' },
  'arsenal:martial/arm-blade': { mode: 'forearm' },
  'arsenal:integrated/shoulder-mount': { mode: 'shoulder' },
  'arsenal:manifested/void-disc': { mode: 'shield', basis: 'shield' },
  'arsenal:polearms/war-lance': { note: 'couched: gripped near the butt as authored' },
});
// Code-built kinds follow the family rule, except pairs.
export const KIND_HOLD = Object.freeze({ daggers: { mode: 'dual' }, catalyst: { basis: 'edge' }, focus: { basis: 'edge' }, shield: { mode: 'shield', basis: 'shield' }, bow: { mode: 'left', basis: 'bow' } });

/** The carry plan of a weapon record: `{ mode, basis, twoHanded, grip, nudge }`. `hand` is the class's, when known. */
export function holdPlan(id, entry, hand = null) {
  const family = FAMILY_HOLD[entry?.family];
  // A family this table has never seen is carried the way its class says.
  const byHand = { right: F('right', 'edge'), both: F('right', 'edge', { twoHanded: true }), off: F('shield', 'shield'), worn: F('forearm', 'wornR'), placed: F('belt', null) }[hand];
  const plan = { twoHanded: false, grip: null, nudge: null, ...(family ?? byHand ?? F('right', 'edge')), ...(KIND_HOLD[entry?.build?.kind] ?? null), ...(HOLD_OVERRIDE[id] ?? null) };
  plan.held = plan.mode !== 'belt' && plan.mode !== 'shoulder';
  return plan;
}

const column = (node) => (node?.matrix ? [node.matrix[12], node.matrix[13], node.matrix[14]] : node?.translation ? [...node.translation] : [0, 0, 0]);
/** The authored socket points of a weapon, from the JSON chunk of its GLB: `{ 'grip.primary': [x, y, z], … }`. */
export function socketsOfGlb(json) {
  const out = {};
  for (const node of json.nodes ?? []) if (node.mesh == null && /^(grip|edge|vfx|holster)/.test(node.name ?? '')) out[node.name] = column(node);
  return out;
}
/** Where the hand closes, in the weapon's frame. */
export function gripPoint(plan, sockets) {
  const base = plan.grip ?? sockets['grip.primary'] ?? [0, 0, 0];
  const n = plan.nudge ?? [0, 0, 0];
  return [base[0] + n[0], base[1] + n[1], base[2] + n[2]];
}
/** Blade length for trails and reach: authored edge base to edge tip, metres. */
export function reachOf(sockets) {
  const a = sockets['edge.base'], b = sockets['edge.tip'];
  return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) : 0;
}
/** Apply a basis to a weapon-frame vector: the same vector in the socket frame. */
export function toSocket(basisName, v) {
  const b = BASIS[basisName] ?? BASIS.edge;
  return [v[0] * b[0][0] + v[1] * b[1][0] + v[2] * b[2][0], v[0] * b[0][1] + v[1] * b[1][1] + v[2] * b[2][1], v[0] * b[0][2] + v[1] * b[1][2] + v[2] * b[2][2]];
}
