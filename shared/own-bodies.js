// The changed animals and the tending machines of the fifteen realms (canon: creature-oNN-altered, creature-oNN-guardian).
// Each stands in a camp in the place of one of the realm's own kinds: `of` is that kind, and a quest, a bounty or a page of
// the book that asks for the kind counts it. It has its own body (tools/creatures/beasts/altered.mjs, guardians.mjs), its
// own name and one marked move that says what it is. Not in creatures.js, because that file is part of the title page, and
// it asks for nothing from there either: whoever holds the table of kinds enrols them in it.

const DEG = Math.PI / 180;
const A = (id, oath, name, of, archetype, tall, move, beat) => ({ id, name, of, oath, archetype, tall, own: true, moves: [move], beat });
const mv = (id, as, label, shape, o) => ({ id, as, label, shape, story: true, ...o });

export const ALTERED = [
  A('cinder-burrower', 'oath-01', 'Cinder-backed Burrower', 'ember-hound', 'boar', 0.95, mv('seam-burst', 'burrow', 'Seam Burst', 'circle', { at: 'target', r: 3, wind: 1.2, cd: 8, dmg: 1.4, range: [0, 12], tired: 1.8 }), 'It opens the ground under you and then lies over the hole to cool. Step off the mark and strike its belly.'),
  A('rime-armored-ungulate', 'oath-02', 'Rime-armored Ungulate', 'rime-wolf', 'boar', 1.9, mv('leaning-charge', 'charge', 'Leaning Charge', 'line', { len: 13, width: 2.4, wind: 1.1, cd: 9, dmg: 1.5, range: [5, 14], rush: true, rot: -9 * DEG, kb: 3, tired: 1.8 }), 'One antler carries more ice than the other, so its charge always runs to that side. Step the other way.'),
  A('charged-crest-runner', 'oath-03', 'Charged Crest Runner', 'static-raptor', 'stag', 1.7, mv('earthing-stamp', 'nova', 'Earthing Stamp', 'circle', { at: 'self', r: 4.6, wind: 1.1, cd: 8, dmg: 1.4, range: [0, 4.5], tired: 2 }), 'Its crest stands up as it fills. Be gone when it stamps, and come back while the plumes are flat.'),
  A('silt-veiled-ray', 'oath-04', 'Silt-veiled Ray', 'reef-serpent', 'hound', 0.9, mv('silt-rise', 'dive', 'Silt Rise', 'circle', { at: 'target', r: 3.2, wind: 1.1, cd: 8, dmg: 1.4, range: [3, 12], leap: true, tired: 1.6 }), 'It goes under its own cloud and comes up where you stood. Leave the mark and it lands on nothing.'),
  A('shard-backed-ram', 'oath-05', 'Shard-backed Ram', 'shale-boar', 'boar', 1.4, mv('lowered-shield', 'slam', 'Lowered Shield', 'cone', { r: 5, angle: 55 * DEG, wind: 1, cd: 7, dmg: 1.5, range: [0, 4.8], kb: 5, tired: 1.2 }), 'It drops its head until it cannot see you, and then it comes. Stand at its light shoulder.'),
  A('whistling-stalker', 'oath-06', 'Whistling Membrane Stalker', 'reed-stag', 'hound', 1.1, mv('whistling-glide', 'dive', 'Whistling Glide', 'circle', { at: 'target', r: 2.8, wind: 1.1, cd: 8, dmg: 1.4, range: [5, 14], leap: true, tired: 1.5 }), 'The sacs on its sides whistle before it lets go of the ground. Listen, then move.'),
  A('root-entangled-browser', 'oath-07', 'Root-entangled Browser', 'thornback-boar', 'boar', 1.9, mv('root-step', 'burrow', 'Root Step', 'circle', { at: 'target', r: 3, wind: 1.3, cd: 9, dmg: 1.1, range: [0, 14], status: ['root', 1.2, 1], tired: 1.5 }), 'It puts down a leg that is half a root. Where the ground lifts, do not be standing.'),
  A('reagent-marsh-hunter', 'oath-08', 'Reagent-fed Marsh Hunter', 'vat-spider', 'hound', 1.9, mv('throat-vapour', 'breath', 'Throat Vapour', 'cone', { r: 7, angle: 36 * DEG, wind: 1.3, cd: 9, dmg: 1.2, range: [0, 7], status: ['poison', 4, 0.2], tired: 1.8 }), 'Its throat swells before it breathes. Get beside it, and strike while the filter hangs empty.'),
  A('prism-sentinel', 'oath-09', 'Prism-crested Sentinel', 'gilded-stag', 'stag', 2, mv('crest-flash', 'nova', 'Crest Flash', 'cone', { r: 8, angle: 48 * DEG, wind: 1.2, cd: 9, dmg: 1.3, range: [0, 8], status: ['weaken', 3, 0.15], tired: 1.4 }), 'It spreads its crest and turns to face you. The flash goes only where it looks.'),
  A('gravity-crawler', 'oath-10', 'Gravity-burdened Crawler', 'void-hound', 'boar', 0.95, mv('dropped-weight', 'slam', 'Dropped Weight', 'circle', { at: 'self', r: 5.2, wind: 1.4, cd: 9, dmg: 1.6, range: [0, 5], tired: 2.2 }), 'The stones round it draw in, and then it lets its whole weight down. It is slow to get up again.'),
  A('gap-prowler', 'oath-11', 'Gap-shadow Prowler', 'shade-hound', 'hound', 1.1, mv('gap-run', 'charge', 'Gap Run', 'line', { len: 11, width: 1.8, wind: 0.9, cd: 8, dmg: 1.4, range: [4, 11], rush: true, tired: 1.5 }), 'Part of its side is missing, but its paws and ears are not. Watch the paws: they point where it will run.'),
  A('pulse-hound', 'oath-12', 'Pulse-bound Hound', 'blood-hound', 'hound', 1.1, mv('pulse-rush', 'charge', 'Pulse Rush', 'line', { len: 10, width: 2, wind: 1, cd: 8, dmg: 1.4, range: [4, 10], rush: true, tired: 1.6 }), 'The lines in its skin brighten three times and then it goes. It has to stop for breath after.'),
  A('mirror-stalker', 'oath-13', 'Mirror-copy Stalker', 'mirror-spider', 'hound', 1, mv('side-feint', 'dive', 'Side Feint', 'circle', { at: 'target', r: 2.8, wind: 1.1, cd: 8, dmg: 1.4, range: [3, 12], leap: true, tired: 1.5 }), 'The outline moves first and the animal second. Believe the mark on the ground.'),
  A('lag-runner', 'oath-14', 'Lag-stepping Runner', 'clockwork-raptor', 'stag', 1.7, mv('late-step', 'slam', 'Late Step', 'circle', { at: 'target', r: 2.8, wind: 1, cd: 8, dmg: 0.9, range: [0, 9], repeat: 2, every: 0.9, tired: 1.5 }), 'Its feet arrive twice. Leave the mark after the first blow and stay away for the second.'),
  A('magnet-burrower', 'oath-15', 'Magnet-drawn Burrower', 'rail-hound', 'boar', 0.9, mv('plate-snap', 'nova', 'Plate Snap', 'circle', { at: 'self', r: 4.4, wind: 1.2, cd: 8, dmg: 1.4, range: [0, 4.5], tired: 1.8 }), 'The plates in its coat lift and point outward before they snap home. Step back, then step in.'),
];

for (const c of ALTERED) { c.role = 'common'; c.beastly = true; } // an animal first: see isSettled in sim/mobs.js

export const GUARDIANS = [
  A('furnace-sentinel', 'oath-01', 'Furnace Sentinel', 'slag-golem', 'construct', 1.5, mv('ash-rake', 'sweep', 'Ash Rake', 'cone', { r: 6, angle: 75 * DEG, wind: 1.2, cd: 7, dmg: 1.6, range: [0, 5.5], h: 'low' }), 'It clears a floor whether or not you are standing on it. The rake is low: jump it.'),
  A('vault-construct', 'oath-02', 'Vault Preservation Construct', 'archive-wraith', 'construct', 1.4, mv('shelf-clamp', 'sweep', 'Shelf Clamp', 'cone', { r: 5.5, angle: 24 * DEG, wind: 1.2, cd: 8, dmg: 1.5, range: [0, 5.5], status: ['root', 1.2, 1] }), 'It is trying to put you back on a shelf. The jaws are narrow: step to either side.'),
  A('relay-custodian', 'oath-03', 'Relay Line Custodian', 'relay-construct', 'construct', 1.8, mv('live-line', 'sweep', 'Live Line', 'line', { len: 14, width: 2, wind: 1.1, cd: 8, dmg: 1.1, range: [0, 14], repeat: 2, every: 0.7, retarget: true }), 'It lays one live line and then another. Cross the first after it has gone dark.'),
  A('aqueduct-guardian', 'oath-04', 'Aqueduct Shell Guardian', 'tideshell-skitterer', 'golem', 1.4, mv('water-pulse', 'nova', 'Water Pulse', 'ring', { at: 'self', inner: 3, r: 7.5, wind: 1.3, cd: 9, dmg: 1.5, range: [0, 7], kb: 3, h: 'low' }), 'The lid of its shell lifts before the water goes out. Stand against the shell, or jump.'),
  A('load-bearer', 'oath-05', 'Load-bearing Construct', 'canyon-raptor', 'golem', 2.4, mv('set-slab', 'slam', 'Set Slab', 'line', { len: 9, width: 4.5, wind: 1.7, cd: 9, dmg: 2, range: [0, 9], kb: 3, tired: 1.5 }), 'It sets a slab down with great care. You have time to walk out from under it.'),
  A('resonator-guardian', 'oath-06', 'Resonator Guardian', 'echo-wisp', 'construct', 2.3, mv('horn-array', 'nova', 'Horn Array', 'ring', { at: 'self', inner: 0, r: 3, grow: 3, repeat: 3, every: 0.7, wind: 1.3, cd: 10, dmg: 1, range: [0, 9], h: 'low' }), 'Three notes go out from it along the ground, each wider than the last. Jump them.'),
  A('orchard-symbiont', 'oath-07', 'Orchard Symbiont', 'moss-stag', 'golem', 2.2, mv('tending-sweep', 'sweep', 'Tending Sweep', 'cone', { r: 6, angle: 95 * DEG, wind: 1.3, cd: 8, dmg: 1.6, range: [0, 5.5] }), 'It gathers in everything in front of its hands. Be behind the trellis.'),
  A('containment-automaton', 'oath-08', 'Containment Automaton', 'bile-serpent', 'construct', 1.7, mv('filter-vent', 'nova', 'Filter Vent', 'circle', { at: 'self', r: 5, wind: 1.3, cd: 9, dmg: 1.4, range: [0, 5], status: ['poison', 4, 0.2], tired: 1.5 }), 'The bell fills, and then the filter has to be emptied. Let it empty into the air and not into you.'),
  A('sanctuary-ward', 'oath-09', 'Sanctuary Ward Construct', 'lumen-wisp', 'golem', 2, mv('ward-light', 'nova', 'Ward Light', 'ring', { at: 'self', inner: 3.5, r: 9, wind: 1.5, cd: 9, dmg: 1.6, range: [0, 9] }), 'Its petals close on whatever they were set to shelter. That could be you: stand under them.'),
  A('balance-construct', 'oath-10', 'Orbital Balance Construct', 'star-wisp', 'golem', 2.3, mv('three-masses', 'slam', 'Three Masses', 'circle', { at: 'target', r: 2.8, wind: 1.2, cd: 9, dmg: 1, range: [0, 14], repeat: 3, every: 0.8, retarget: true }), 'It drops its three masses one after another where you last stood. Keep walking.'),
  A('threshold-custodian', 'oath-11', 'Threshold Custodian', 'court-wraith', 'golem', 2.5, mv('threshold-bar', 'slam', 'Threshold Bar', 'line', { len: 6, width: 5, wind: 1.4, cd: 8, dmg: 1.7, range: [0, 6], tired: 1.4 }), 'The bar comes down across the front of it. Nothing at all happens behind a door.'),
  A('vessel-guardian', 'oath-12', 'Ancestral Vessel Guardian', 'thorn-serpent', 'golem', 1.9, mv('horn-measure', 'sweep', 'Horn Measure', 'cone', { r: 5.5, angle: 60 * DEG, wind: 1.3, cd: 8, dmg: 1.7, range: [0, 5], kb: 5 }), 'It lowers its horns to measure what it is carrying against what it is facing. Go round to the ribs.'),
  A('stage-geometry', 'oath-13', 'Stage Geometry Construct', 'masked-wraith', 'construct', 1.9, mv('crossing-lines', 'sweep', 'Crossing Lines', 'line', { len: 8, width: 2, wind: 1.3, cd: 8, dmg: 1.4, range: [0, 8], repeat: 4, every: 0, fan: true, turn: 90 * DEG, rot: 45 * DEG }), 'It marks the stage in a cross laid corner to corner. Stand straight in front of it.'),
  A('interval-construct', 'oath-14', 'Interval-maintenance Construct', 'pendulum-construct', 'construct', 2.3, mv('measured-beats', 'sweep', 'Measured Beats', 'cone', { r: 6, angle: 80 * DEG, wind: 1.2, cd: 8, dmg: 1.1, range: [0, 6], repeat: 2, every: 0.9, turn: 180 * DEG }), 'One beat in front and one behind, always in that order. Step through it between them.'),
  A('maintenance-automaton', 'oath-15', 'Maintenance Automaton', 'impulse-drone', 'golem', 1.8, mv('marked-works', 'slam', 'Marked Works', 'circle', { at: 'target', r: 4, wind: 1.6, cd: 8, dmg: 1.9, range: [0, 12], kb: 3, tired: 1.2 }), 'It marks the place first, as the rules require. Read the mark and leave.'),
];
for (const c of GUARDIANS) c.role = 'veteran';
export const OWN_BODIES = Object.freeze([...ALTERED, ...GUARDIANS]);
export const OWN_BY_ID = Object.freeze(Object.fromEntries(OWN_BODIES.map((c) => [c.id, c])));
/** Whoever looks a creature up by id finds these too, in the colour of the kind they stand for; the lists of kinds stay as they were. */
export function enrol(byId) { for (const c of OWN_BODIES) { c.tint = byId[c.of].tint; byId[c.id] = c; } }

/**
 * Who stands in the `j`th place of camp number `n` of a realm: its member, or the changed animal or the machine that has
 * taken that place. The first camp a new hero meets and the camps of the story keep their own. No dice: the same everywhere.
 */
export function standIn(camp, defId, j, n) {
  if (camp.starter || camp.storyEncounter) return defId;
  if (camp.members.indexOf(defId) !== j) return defId;
  return (n % 2 ? GUARDIANS : ALTERED).find((c) => c.of === defId)?.id ?? defId;
}
