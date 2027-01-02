// The living country that is not there to be fought: one animal, one way to ride and one borrowed shape for each realm.
// Canon: AETHERION_CANON/12_CREATURES_AND_MOUNTS and 21 REGIONAL_ECOLOGY_PROFILES. Pure tables and questions about them,
// read by the simulation (sim/beasts.js, sim/motion.js), the controller and the screens. Ledger: docs/canon/beasts.md.

const B = (oath, id, name, n, pace, run, does, lines, care, more = {}) => Object.freeze({ oath, id, name, n, pace, run, does: Object.freeze(does), lines: Object.freeze(lines), care: Object.freeze(care), ...more });
/**
 * `n` animals to a band; `pace` and `run` in m/s. `does` says each of the three things worth seeing, `lines` what is written
 * down for it. `care`: what wears on the place, the work that helps, and what is said when it is done.
 */
export const BEASTS = Object.freeze([
  B('oath-01', 'slag-burrower', 'Slag-backed Burrower', 2, .9, 4.6, ['digging for tubers', 'sealed under its own back', 'moving to cooler ground'],
    ['It digs with the front pair and sorts with the middle one. Lichen first, then the tuber under it.', 'When the ash comes down it tucks its feet in and becomes a stone. People have sat on them.', 'They follow cooled terraces. Where they have crossed, the ground is safe to stand on.'],
    { wear: 'Dumped slag has sealed the burrows.', work: 'Clear the burrow mouths', done: 'The burrows breathe again.' }),
  B('oath-02', 'rime-grazer', 'Rime-antler Grazer', 3, 1.2, 7.6, ['sweeping snow off moss', 'lying down in the lee', 'following the snowline'],
    ['The low tines are brooms. One clears, and the others eat what it uncovers.', 'They lie with their backs to the wind, oldest on the outside.', 'The whole band keeps to the edge of the snow, and so to the good moss.'],
    { wear: 'Traffic has narrowed the thaw passage.', work: 'Reopen the marked passage', done: 'The passage stands open, and marked.' }),
  B('oath-03', 'copper-kite', 'Copper-wing Kite', 3, .6, 9, ['picking over the stones', 'folded tight against the storm', 'riding the uplift'],
    ['It turns stones with one foot and eats with the other. It never looks away from the sky.', 'Before lightning they come down and close every blade. An open wing is a rod.', 'They climb without a beat where the wind meets the slope. Glider riders learn to look for them.'],
    { wear: 'Loose relay wire lies among the nests.', work: 'Sleeve the loose wire', done: 'The wire is sleeved, and the nests are quiet.' }, { flies: 9 }),
  B('oath-04', 'reedback-grazer', 'Reedback Estuary Grazer', 3, 1, 5.2, ['grazing the wet bank', 'hidden among its own reeds', 'crossing between hummocks'],
    ['The muzzle is a shovel. It eats the silt-weed that would choke the channel.', 'Lying down, it is a clump of reeds. Herons land on it.', 'They never graze one bank twice running. The Covenant copied its lanes from them.'],
    { wear: 'The bank is grazed bare and silting up.', work: 'Clear the silt and rest this bank', done: 'The bank can rest.' }),
  B('oath-05', 'resonance-mole', 'Resonance Mole', 2, .7, 3.6, ['listening for grubs', 'pressed flat to the rock', 'going round by the berms'],
    ['It sets its jaw on the ground and waits. Then it digs, once, in the right place.', 'When the sky rumbles they lie with their chins down. They hear the fault before the bells do.', 'They keep to the berms, where the machines are faint.'],
    { wear: 'Machines are shaking the tunnels.', work: 'Wedge the vents and pack the drains', done: 'The tunnels are still enough to listen in.' }),
  B('oath-06', 'sail-climber', 'Sail-feather Climber', 3, 1.1, 6.4, ['hunting seeds', 'wrapped in its own sails', 'changing ledges'],
    ['Seeds first, insects if they are slow. The tail does the balancing, so the hands are free.', 'It folds its sails round itself and hums. The reeds answer.', 'They go from shelf to shelf by the fissures, and only cross open ground together.'],
    { wear: 'Glider traffic crosses the nesting ledges.', work: 'Set flags and sow the seed strip', done: 'Flags up. The gliders will go round.' }),
  B('oath-07', 'seed-browser', 'Seed-carrier Browser', 3, 1.2, 7.4, ['browsing the high leaves', 'standing under the canopy', 'carrying seed between glades'],
    ['It eats the top of the thicket and lets light down to the bottom.', 'In rain they stand under the oldest trees with their necks together.', 'Count what is stuck in its coat. That is next year\'s wood, on its way.'],
    { wear: 'The glade is overgrown and eaten low.', work: 'Thin the growth and replant', done: 'There is light on the ground again.' }),
  B('oath-08', 'filter-crawler', 'Filter-shelled Crawler', 3, .6, 2.6, ['filtering the pool edge', 'sealed in its shell', 'looking for cleaner water'],
    ['Water goes in at the front of the shell and comes out clean at the back. Slowly.', 'It shuts every pore at once. You can hear it, like a handful of corks.', 'Where three of them stop, the Guild draws its drinking water.'],
    { wear: 'Shell hunters have stripped the filter bed.', work: 'Lay a new filter bed', done: 'The bed is laid. They will find it.' }),
  B('oath-09', 'prism-courser', 'Prism-backed Courser', 4, 1.4, 9.5, ['cropping the meadow', 'turned away from the glare', 'flashing down the meadow'],
    ['One head is always up. They take it in turns.', 'They lie with their scutes to the ground, so that nothing finds them by the light.', 'When they run, each back signals the one behind. The herd turns like a page.'],
    { wear: 'The wards are too bright for anything to sleep.', work: 'Hood the ward lamps', done: 'It is dark enough here to sleep in now.' }),
  B('oath-10', 'ballast-roostling', 'Ballast-wing Roostling', 5, .4, 7, ['picking at moss', 'roosting in a row', 'following the uplift'],
    ['It hangs by its feet to reach the under side of things. The tail keeps it the right way down.', 'They sit in order of weight. Nobody knows who arranges it.', 'The stone in its tail is how it steers when down is not where it was.'],
    { wear: 'The ground\'s pull shifts under the roosts.', work: 'Rope off the roost', done: 'The roost is roped off. They settle.' }, { flies: 6 }),
  B('oath-11', 'dusk-stalker', 'Dusk-window Stalker', 2, 1.1, 7, ['hunting beetles', 'asleep in the shade', 'keeping to the shade'],
    ['Ears first, then eyes, then one paw. The beetle never hears the paw.', 'It sleeps with its eyes open. What you see in them is the window, not the animal.', 'They travel along the edge of shadows, even small ones. Yours will do.'],
    { wear: 'Lamps have sealed off the dark runs.', work: 'Shade the lamps along the run', done: 'There is a dark way through again.' }),
  B('oath-12', 'ironbrush-herdbeast', 'Ironbrush Herdbeast', 3, 1, 5.8, ['grazing red grass', 'lying together', 'walking to water'],
    ['The horn on its nose turns the sod. The Covenant ploughs the way it does.', 'The calves lie in the middle. The brushes point outward.', 'They know where water will be next. Follow them before you dig.'],
    { wear: 'The pasture is worn out and the trough is dry.', work: 'Mend the trough and rest the pasture', done: 'There is water here again.' }),
  B('oath-13', 'mirror-fox', 'Mirror-mantled Fox', 2, 1.1, 7.2, ['mousing', 'curled behind its tail', 'slipping along the hedge'],
    ['It listens with one ear and looks with the other. They fold separately.', 'Asleep, its coat shows you the hedge behind you.', 'It goes where the scrub is thickest and never the same way home.'],
    { wear: 'Festival feet have flattened the ground.', work: 'Plant cover along the hedge', done: 'There is cover to slip through.' }),
  B('oath-14', 'steppe-longrunner', 'Steppe Longrunner', 4, 1.6, 10.5, ['picking seed heads', 'folded down out of the wind', 'crossing the road'],
    ['It pecks, steps, pecks, and keeps one eye on how far everything is.', 'It folds at every joint until only the ears stand over the grass.', 'They cross the road at the same hours every day. The Road sets its clocks by them.'],
    { wear: 'The road fence has closed their crossing.', work: 'Open the crossing', done: 'The crossing is open.' }),
  B('oath-15', 'scrap-scavenger', 'Scrap-nesting Scavenger', 3, .9, 5.4, ['sorting scrap', 'nested down', 'carrying something home'],
    ['It weighs each piece, and puts back what it does not need. The Foundry has asked how.', 'The nest is warm, dry and made of bolts.', 'The bundle on its back is never the same twice. It trades with its neighbours.'],
    { wear: 'Foul scrap has been tipped on the nests.', work: 'Sort the scrap and cool the nest boxes', done: 'What is left here is worth having.' }),
]);
export const BEAST_OF = Object.freeze(Object.fromEntries(BEASTS.map((b) => [b.oath, b])));
export const BEAST_BY_ID = Object.freeze(Object.fromEntries(BEASTS.map((b) => [b.id, b])));
/** The three things worth seeing, as bits of a note. */
export const SIGHTS = Object.freeze(['feed', 'shelter', 'travel']);
export const ALL_NOTES = 7;
export const notesIn = (bits) => (bits & 1) + (bits >> 1 & 1) + (bits >> 2 & 1);

// ---------------------------------------------------------------------------------------------- what answers the call
/** The stag every traveller has. A trait a mount does not name is the stag's. */
export const STAG = Object.freeze({
  trot: 9.2, gallop: 14.5, accel: 7.5, turnSlow: 4.2, turnFast: 1.65, jump: 8.4, hit: .08, width: .7,
  slope: 0, step: 0, wade: 0, float: false, road: 1, snow: 1, land: 1, water: 1, fall: 0, crust: 0, quiet: 1, anchor: false,
});
const M = (oath, id, name, what, how, traits) => Object.freeze({ ...STAG, oath, id, name, what, how, ...traits });
export const MOUNTS = Object.freeze([
  Object.freeze({ ...STAG, oath: null, id: 'stag', name: 'Road Stag', what: 'The stag every traveller can call.', how: 'Good at everything, best at nothing.' }),
  M('oath-01', 'kiln-strider', 'Kiln-strider', 'A walking kiln with a saddle on it.', 'Steps over molten crust for six seconds. Slower on a road.', { gallop: 13, trot: 8.6, crust: 6000, turnFast: 1.5 }),
  M('oath-02', 'archive-sled', 'Insulated Archive Sled', 'Two runners and a box of warm books.', 'Fast on snow and ice, slow off it.', { trot: 9, gallop: 13, snow: 1.28, land: .88, accel: 6, turnFast: 1.3 }),
  M('oath-03', 'cable-runner', 'Grounded Cable Runner', 'A low carriage that drags its own earth wire.', 'Fast along roads. Slower in open country.', { gallop: 13.8, road: 1.22, land: .9, turnFast: 1.35, jump: 6 }),
  M('oath-04', 'tidal-skimmer', 'Tidal Skimmer', 'A shallow hull that does not mind where the water ends.', 'Crosses deep water. Slower on land.', { trot: 8, gallop: 12.4, float: true, water: 1.12, jump: 5.5, accel: 5.5 }),
  M('oath-05', 'terrace-ram', 'Terrace Ram', 'Broad hooves and no opinion of cliffs.', 'Climbs steep ground and jumps high. A short gallop.', { gallop: 13, slope: 12, jump: 10, step: .25 }),
  M('oath-06', 'reedwing-glider', 'Reedwing Glider', 'A reed frame that would rather be in the air.', 'Falls slowly for up to eight seconds after a leap. It does not climb.', { gallop: 12.8, trot: 8.4, jump: 10.4, fall: 8, turnFast: 1.4 }),
  M('oath-07', 'rootpath-hart', 'Rootpath Hart', 'Its antlers are roots, and the saddle is growing.', 'Slips between trees and turns quickly.', { gallop: 13.9, width: .42, turnFast: 2.2, turnSlow: 5 }),
  M('oath-08', 'marsh-walker', 'Sealed Marsh Walker', 'Four sealed stilts and a splash screen.', 'Wades water that would stop anything else. Slow on a road.', { trot: 8.6, gallop: 12.6, wade: 1.5, step: .35, road: .95 }),
  M('oath-09', 'road-courser', 'Warded Road Courser', 'Long legs, light tack, and the road ahead.', 'The best gallop on a road. Easily unsettled.', { gallop: 14.2, road: 1.2, hit: .05 }),
  M('oath-10', 'ballast-platform', 'Ballast Platform', 'A floating stone with a rail to hold.', 'Rides up over ledges. No gallop to speak of.', { trot: 9.6, gallop: 12, step: .7, turnFast: 2, jump: 7 }),
  M('oath-11', 'shadow-courser', 'Shadow-trace Courser', 'Soft feet, and a mane that arrives after it.', 'Animals hardly hear it coming.', { gallop: 14, quiet: .45, hit: .06 }),
  M('oath-12', 'redland-packhorn', 'Redland Packhorn', 'It carries the house, and you on top of it.', 'Takes a heavy blow without throwing you. Slow to start.', { trot: 8.8, gallop: 13, hit: .16, accel: 5 }),
  M('oath-13', 'foldscreen-litter', 'Foldscreen Litter', 'A seat, four folded legs, and a painted screen.', 'Turns in its own length. No great speed.', { trot: 9, gallop: 12.4, turnSlow: 7, turnFast: 3.2, accel: 9 }),
  M('oath-14', 'flywheel-mount', 'Flywheel Road Mount', 'The wheel in the middle never stops.', 'The fastest of all once it is wound up. Winding takes time, and so does turning.', { gallop: 16.6, trot: 9, accel: 2.7, turnFast: 1.1, jump: 6 }),
  M('oath-15', 'cargo-crawler', 'Kinetic Cargo Crawler', 'Six legs under somebody else\'s delivery.', 'Walks up slopes and over ledges. Slow everywhere.', { trot: 8.6, gallop: 12, slope: 8, step: .45, hit: .12 }),
]);
const S = (oath, id, name, what, how, traits) => Object.freeze({ ...STAG, turnSlow: 6, turnFast: 2.6, hit: .03, width: .5, seconds: 12, oath, id, name, what, how, morph: true, ...traits });
/** Borrowed shapes: a way to travel for a few moments. Everyone sees them, anything can strike them, and a blow ends them. */
export const SHAPES = Object.freeze([
  S('oath-01', 'ember-skimmer', 'Ember-skimmer', 'Small, scaled and quick on hot ground.', 'Skims molten crust for three seconds.', { gallop: 13.5, crust: 3000 }),
  S('oath-02', 'frost-runner', 'Frost-runner', 'Ice for claws.', 'Keeps its feet on steep and frozen ground.', { gallop: 13, slope: 14, snow: 1.15 }),
  S('oath-03', 'arc-stepper', 'Arc-stepper', 'Two legs, copper fins.', 'Long, low leaps along the ground.', { gallop: 13.2, jump: 9.8, accel: 10 }),
  S('oath-04', 'stream-form', 'Stream-form', 'A finned swimmer.', 'Swims deep water as fast as others run.', { trot: 7.4, gallop: 10.5, float: true, water: 1.35, seconds: 15 }),
  S('oath-05', 'stone-shell', 'Stone-shell', 'Squat, plated, patient.', 'Cannot be pushed, and takes a heavier blow before it breaks.', { trot: 6.8, gallop: 9.5, hit: .14, anchor: true }),
  S('oath-06', 'gust-form', 'Gust-form', 'Mostly wing.', 'Leaps, then comes down slowly for up to six seconds.', { gallop: 12, jump: 10.4, fall: 6 }),
  S('oath-07', 'vine-strider', 'Vine-strider', 'Thin as a runner bean, and it climbs like one.', 'Walks up what others walk round.', { gallop: 11.5, slope: 22, step: .6 }),
  S('oath-08', 'mist-form', 'Mist-sheathed Form', 'Gills, webbed feet, no hurry.', 'Wades and swims until its filter is full.', { gallop: 11, wade: 2.2, water: 1.1, float: true, seconds: 10 }),
  S('oath-09', 'beacon-form', 'Beacon-form', 'Enamel scales and a bright vane.', 'Runs well by day and can be found by friends at night.', { gallop: 13.8, road: 1.1 }),
  S('oath-10', 'lowgravity-form', 'Low-gravity Form', 'A ray that swims in air.', 'High, slow bounds. Three seconds of float in each.', { gallop: 11.5, jump: 11, fall: 3, step: .5 }),
  S('oath-11', 'veil-form', 'Veil-form', 'A dark mantle with its feet showing.', 'Animals do not look up. People still see you.', { gallop: 12.5, quiet: .35 }),
  S('oath-12', 'pulse-form', 'Pulse-form', 'A hound in a harness that beats.', 'Starts at once and runs hard.', { gallop: 14.4, accel: 15 }),
  S('oath-13', 'mirror-form', 'Mirror-double Form', 'Folded from one sheet.', 'Turns like paper. A reflection runs a step behind it.', { gallop: 13, turnFast: 4, turnSlow: 9 }),
  S('oath-14', 'afterimage-form', 'Afterimage Form', 'Two legs and the place where they just were.', 'The quickest start of any shape.', { gallop: 14, accel: 20, seconds: 9 }),
  S('oath-15', 'impulse-shell', 'Impulse-shell', 'Six legs and a seat inside.', 'Fast and hard to stop, but it overheats in eight seconds.', { gallop: 15.5, hit: .08, seconds: 8, step: .3 }),
]);
export const SHAPE_REST_MS = 40000;
const RIDES = Object.freeze(Object.fromEntries([...MOUNTS, ...SHAPES].map((m) => [m.id, m])));
/** What `id` can do. Anything unknown is the stag. */
export const rideOf = (id) => (typeof id === 'string' && Object.hasOwn(RIDES, id) ? RIDES[id] : RIDES.stag);
export const isShape = (id) => !!rideOf(id).morph;
export const mountFor = (oath) => MOUNTS.find((m) => m.oath === oath) ?? MOUNTS[0];
export const shapeFor = (oath) => SHAPES.find((m) => m.oath === oath) ?? null;
/** How much of its pace a ride keeps on this ground: {road, snow, water} are what is under its feet. */
export const footing = (ride, g) => (g.water ? ride.water : g.snow && ride.snow !== 1 ? ride.snow : g.road ? ride.road : ride.land);
/** The most any ground can give it. */
export const bestPace = (ride) => ride.gallop * Math.max(ride.road, ride.snow, ride.land, ride.water);
/** Where snow lies. */
export const snowy = (biome, h = 0) => biome === 'glacial' || (biome === 'alpine' && h > 26);

// ---------------------------------------------------------------------------------------------- what a player has earned
const bitsOf = (rec, oath) => (Number.isInteger(rec?.notes?.[oath]) ? rec.notes[oath] & ALL_NOTES : 0);
/** Of a realm's four kindnesses (three sights and one piece of work) how many are done. */
export const known = (rec, oath) => notesIn(bitsOf(rec, oath)) + (rec?.tended?.[oath] ? 1 : 0);
/** The mounts that answer: the stag, your own realm's, and every realm you know three things about. */
export const mountsOf = (rec, oath) => MOUNTS.filter((m) => !m.oath || m.oath === oath || known(rec, m.oath) >= 3).map((m) => m.id);
/** The shapes you may borrow: your own Oath's, and those of realms you know all four things about. */
export const shapesOf = (rec, oath) => SHAPES.filter((m) => m.oath === oath || known(rec, m.oath) >= 4).map((m) => m.id);

// ---------------------------------------------------------------------------------------------- how a place fares
export const HABITAT_MS = 60000, CATCH_UP = 24 * 60, WEAR_MAX = 60, WEAR_EVERY = 36; // minutes between one wearing and the next
const whole = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
export const freshHabitat = (i) => ({ moisture: 50, forage: 60, wear: i % 3 ? 0 : 36, rest: 0, age: (i * 7) % WEAR_EVERY });
/**
 * One minute of a realm's country, in whole numbers. `wet` is 0 to 100. Wear comes by itself and goes by itself: with no one
 * there at all every place recovers. Work on it only makes that quick.
 */
export function habitatMinute(h, wet) {
  const age = (h.age + 1) % WEAR_EVERY, rest = Math.max(0, h.rest - 1);
  const wear = age === 0 && !rest ? WEAR_MAX : Math.max(0, h.wear - 3), moisture = whole(h.moisture + (wet > h.moisture ? 2 : -1), 20, 100);
  const aim = whole(70 + (moisture - 50) / 4 - wear * .6, 10, 100), forage = whole(h.forage + Math.sign(aim - h.forage) * 2, 0, 100);
  return { moisture, forage, wear, rest, age };
}
/** A habitat as it is written down: five whole numbers. Anything else is refused, and the country starts from its own beginning. */
export const packHabitat = (h) => [h.moisture, h.forage, h.wear, h.rest, h.age];
export function readHabitat(a) {
  if (!Array.isArray(a) || a.length !== 5 || !a.every((v) => Number.isInteger(v) && v >= 0 && v <= 100)) return null;
  const [moisture, forage, wear, rest, age] = a; return wear <= WEAR_MAX && age < WEAR_EVERY ? { moisture, forage, wear, rest, age } : null;
}
/** How many of a band of `n` the country feeds. */
export const bandSize = (n, h) => whole(n * (.55 + h.forage / 130), 1, n + 1);
/** The work is done: the wear is gone and stays away for two rounds. */
export const mend = (h) => ({ ...h, wear: 0, rest: WEAR_EVERY * 2, forage: whole(h.forage + 20, 0, 100) });
export const fares = (h) => (h.wear > 30 ? 'worn' : h.wear > 0 ? 'mending' : h.forage > 62 ? 'thriving' : 'steady');
