// The fifteen regional events (canon world-event-01..15 with the Phase II refinements): what gives warning, what there is
// to do, who asks for it and what it leaves behind. Words and rules only; the simulation is shared/sim/regional.js and the
// shapes are game/src/three/openworld/regional.js.
//
// Every event is the same kind of afternoon: a warning, a place, three jobs anyone can do, three posts to read out in the
// country, and raiders who come for the crew. Each of the three roles can carry it alone: reading a post or felling a
// raider frees the crew to do a job themselves. Losing one never closes anything: a road takes a signed way round until it
// is mended, and it is always mended.
import { OATHS } from './oaths.js';

/** ms. `mend` is the reconstruction, `rest` the quiet before the same realm can be troubled again. */
export const PHASE_MS = Object.freeze({ forecast: 120000, ready: 30000, response: 600000, result: 30000, mend: 600000, rest: 900000 });
export const PHASES = Object.keys(PHASE_MS);
export const PHASE_WORDS = { forecast: 'Warning', ready: 'Make ready', response: 'Under way', result: 'The count', mend: 'Rebuilding', rest: 'Quiet' };
/** Most units one hero is credited with, what each kind of help is worth, and the jobs a pair of hands can carry at once. */
export const UNITS = Object.freeze({ most: 10, job: 2, post: 2, raider: 1, mend: 2 });
export const REGIONAL = Object.freeze({
  reach: 5.5, post: 7.5, work: 2600, carry: 2, posts: 3, // work: ms a hero stands at a job before it is done
  wave: 45000, raiders: 3, near: 130,                     // near: m from the site within which raiders come for the crew
  crew: 7000,                                             // ms the crew needs for a job once somebody has freed them
  foul: 1.25,                                             // times slower the crew is under the weather that caused it
  help: 75000,                                            // ms after which the crew manages one job with no help at all
  mendCoins: 25, supply: 900000,                          // what setting a scar right costs; how long a good result feeds the market
});

// k: fix = stand and work, carry = bring it to the post, judge = read the choices and name the right one.
const fix = (n, say, verb, noun, look) => ({ k: 'fix', n, say, verb, noun, look });
const carry = (n, say, verb, noun, look) => ({ k: 'carry', n, say, verb, noun, look });
const judge = (say, verb, look, opts) => ({ k: 'judge', n: opts.filter((o) => o[2]).length, say, verb, noun: 'choice', look, opts });

/** The weather each record blames (trigger.weather_link), in the words of shared/weather.js, and what people say of it. */
const sky = (when, why) => ({ when, why });
const SKY = [
  sky(['heavy ash'], 'Ash has been coming down thick, and the cracks are choked with it.'),
  sky(['heavy snow'], 'The whiteouts have kept the crews indoors.'),
  sky(['heavy snow'], 'Ice is hanging on the wires.'),
  sky(['rain', 'storm'], 'Rain has filled the upper pool.'),
  sky(['rain'], 'There is rain running down the canyon.'),
  sky(['rain', 'storm'], 'The front is pushing wind through the gap.'),
  sky(['rain', 'storm'], 'It has rained, and everything is growing at once.'),
  sky(['heavy mist'], 'The air is not moving, and the mist is sitting on the fen.'),
  sky(['rain', 'storm'], 'In this murk the lamps burn twice as fast.'),
  sky(['clear'], 'The sky is clear, so there is time to chart it.'),
  sky(['mist'], 'Mist has come up out of the caves.'),
  sky(['clear'], 'It is dry, and the wells are low.'),
  sky(['rain', 'storm'], 'The damp has swollen the timbers.'),
  sky(['rain'], 'Water is coming down the dry channels.'),
  sky(['rain', 'storm'], 'Rain has got into the housings.'),
];
export const REGIONAL_EVENTS = [
  { name: 'The Ashbridge Vents', lead: 'Mara Venn', hand: 'Ivo Serr', refuge: 'the cool court',
    sign: 'Pressure is climbing in three service vents.',
    goals: [fix(3, 'Brace the vents', 'Brace', 'vent', 'vent'), carry(6, 'Lead families to the cool court', 'Lead', 'family', 'folk'),
      judge('Choose the spillway', 'Open', 'sluice', [
        ['East spillway', 'The model runs downhill past the kiln sheds and the sheds are still full.', 0],
        ['Quarry spillway', 'The model runs downhill into the old quarry. Nobody works there now.', 1],
        ['Road spillway', 'The model runs to the road and stops there, and so would everything else.', 0]])],
    posts: ['a steam crack', 'a warm spring', 'a tilted marker'],
    ok: 'The vents are cold. A mineral pocket has opened where the heat was.', bad: 'The flow crossed the road. It is cooling now, and the way round is signed.' },
  { name: 'The Meltgate Chamber', lead: 'Nemi Or', hand: 'Nemi Or', refuge: 'the dry store',
    sign: 'A regulator is drifting and there is meltwater on the chamber step.',
    goals: [fix(3, 'Seal the coolant joints', 'Seal', 'joint', 'valve'), carry(4, 'Move the crates to the dry store', 'Lift', 'crate', 'crate'), fix(4, 'Match labels to the index', 'Match', 'label', 'board')],
    posts: ['a cracked inlet', 'a frost line', 'a dripping cistern'],
    ok: 'The chamber holds its cold, and the public collection is open.', bad: 'The chamber warmed. The collection is safe in a reading room while it is rebuilt.' },
  { name: 'The Grounding Reach Relay', lead: 'Oda Kesh', hand: 'Oda Kesh', refuge: 'the relay hut',
    sign: 'Storm shutters have tripped and the relay is carrying too much.',
    goals: [fix(3, 'Ground the conductors', 'Ground', 'conductor', 'rod'), carry(2, 'Bring the repair teams in', 'Lead', 'repair team', 'folk'), carry(1, 'Carry the message queue across', 'Take', 'sealed queue', 'satchel')],
    posts: ['a singing wire', 'a scorched mast', 'a storm gauge'],
    ok: 'The relay is speaking again, and the carts run to the hour.', bad: 'The relay is down. Couriers are walking the messages round by the next road.' },
  { name: 'The Brackensluice Gate', lead: 'Kavi Sen', hand: 'Kavi Sen', refuge: 'the freshwater pens',
    sign: 'The tide has gone out and a sluice has not.',
    goals: [fix(3, 'Clear the screens', 'Clear', 'screen', 'screen'),
      judge('Choose the gate order', 'Turn', 'sluice', [
        ['Upper gate first', 'The gauge says the upper pool is over its line. Opening it first drains it onto the lower gate.', 0],
        ['Lower gate first', 'The gauge says the lower pool has room to spare. Open it, and the upper pool has somewhere to go.', 1],
        ['Both together', 'The gauge card says: never both.', 0]]),
      carry(4, 'Move the nursery baskets', 'Lift', 'nursery basket', 'basket')],
    posts: ['a tide staff', 'a silted bend', 'an overflow lip'],
    ok: 'The water runs true. The trade lock is open.', bad: 'The channel broke its bank. The way round is signed, and the water is free.' },
  { name: 'The Talus Steps Crossing', lead: 'Pella Ust', hand: 'Pella Ust', refuge: 'the quarry yard',
    sign: 'The needles at the crossing have gone past the amber band.',
    goals: [fix(3, 'Read the fault gauges', 'Read', 'gauge', 'gauge'), carry(2, 'Fit the bracing', 'Lift', 'brace', 'beam'), carry(4, 'Walk people round the fault', 'Lead', 'group', 'folk')],
    posts: ['a humming stone', 'a fresh crack', 'a survey pin'],
    ok: 'The crossing is quiet. The safe face of the quarry is open.', bad: 'The crossing split. There is a signed path round while it is set again.' },
  { name: 'The Hush Vale Festival', lead: 'Amri Fell', hand: 'Amri Fell', refuge: 'the green room',
    sign: 'A crosswind has turned the festival banners inside out.',
    goals: [fix(3, 'Tune the stations', 'Tune', 'station', 'banner'), carry(2, 'Move the baffles', 'Lift', 'baffle', 'baffle'), fix(1, 'Post the ground route', 'Post', 'notice', 'board')],
    posts: ['a wind sock', 'a whistling gap', 'an echo wall'],
    ok: 'The wind has a tune again. The festival plays on.', bad: 'The stage is down. The programme is posted in writing and the players walk their songs round.' },
  { name: 'The Gleaning Margin Overgrowth', lead: 'Tovin Hale', hand: 'Tovin Hale', refuge: 'the seed beds',
    sign: 'Roots have reached the public path since this morning.',
    goals: [fix(3, 'Prune the tagged growth', 'Prune', 'growth', 'patch'), carry(4, 'Move the habitat plugs', 'Lift', 'plug', 'plug'), fix(2, 'Mark the seed refuges, and leave them be', 'Mark', 'seed refuge', 'nest')],
    posts: ['a root front', 'a bee stand', 'a split fence'],
    ok: 'The path is clear and the cut growth is feeding the farms.', bad: 'The growth has the path. There are raised boards round it, and the staples are being carried in.' },
  { name: 'The Clearfen Spill', lead: 'Bram Ilex', hand: 'Bram Ilex', refuge: 'the clinic',
    sign: 'The containment gauges at the fen say something is leaking.',
    goals: [fix(2, 'Shut the valves', 'Shut', 'valve', 'valve'), carry(3, 'Bring the filter cartridges', 'Lift', 'cartridge', 'canister'), fix(2, 'Take clean samples downstream', 'Take', 'sample', 'jars')],
    posts: ['a stained reed bed', 'a culvert', 'a frog pool'],
    ok: 'The water tests clean. The reagent garden is open.', bad: 'The fen is fenced while it clears. There is a dry crossing, and the clinic is open all night.' },
  { name: 'The Lantern Ward', lead: 'Sorin Kes', hand: 'Sorin Kes', refuge: 'the low-light shelter',
    sign: 'The ward bank is falling and nobody has touched it.',
    goals: [carry(3, 'Bring the power modules', 'Lift', 'power module', 'canister'), fix(4, 'Answer requests, the coldest first', 'Answer', 'request', 'board'), fix(2, 'Check the shelter lamps', 'Check', 'shelter lamp', 'lamp')],
    posts: ['a dim ward stone', 'a broken lead', 'a dark window'],
    ok: 'The ward is bright. The sanctuary is back to full service.', bad: 'The ward went out. The shelter is staffed and lit by hand until it is relit.' },
  { name: 'The Ballast Haven Fall', lead: 'Cal Ro', hand: 'Cal Ro', refuge: 'the observing ground',
    sign: 'A fall is charted for the empty basin.',
    goals: [fix(3, 'Confirm the boundary', 'Confirm', 'boundary post', 'gauge'), carry(2, 'Bring the roost watchers in', 'Lead', 'watch team', 'folk'), fix(4, 'Catalogue the cooled pieces', 'Catalogue', 'fragment', 'fragment')],
    posts: ['a sighting stake', 'a roost ledge', 'a star table'],
    ok: 'The fall is charted and the samples are out on the table.', bad: 'The fall went wide. The road goes round the crater, and the other observatories are open.' },
  { name: 'The Witness Ford Passage', lead: 'Rell An', hand: 'Rell An', refuge: 'the registry',
    sign: 'A doorway no longer agrees with its own label.',
    goals: [judge('Find the door that is where it says', 'Name', 'door', [
        ['The first door', 'The label says north. Your shadow in the frame says otherwise.', 0],
        ['The second door', 'The label says west. The light through it is the light outside.', 1],
        ['The third door', 'The label says it is the second door.', 0]]),
      carry(2, 'Set the anchors', 'Lift', 'anchor', 'anchor'), carry(4, 'Walk people out by the fixed exit', 'Lead', 'group', 'folk')],
    posts: ['a repeated stone', 'a missing step', 'a quiet corner'],
    ok: 'The passage stays put. A lost wing has come back with it.', bad: 'The passage is shut in both places. The registry is staffed outside it.' },
  { name: 'The Open Hearth Vigil', lead: 'Oren Sol', hand: 'Oren Sol', refuge: 'the long table',
    sign: 'The support ledger says the keepers of the vigil are past their rest.',
    goals: [carry(4, 'Bring food and water', 'Lift', 'bundle', 'basket'), fix(3, 'Take a turn at the watch', 'Stand', 'watch', 'lamp'), fix(1, 'Witness the choice to stop', 'Witness', 'decision', 'board')],
    posts: ['a cold hearth', 'a well', 'an empty bench'],
    ok: 'Everyone has eaten and slept. The hearth is open to all.', bad: 'The vigil was ended early, by choice. Nobody gave more than they had, and the table is still laid.' },
  { name: 'The Plainmarket Stage', lead: 'Seli Dorn', hand: 'Seli Dorn', refuge: 'the front steps',
    sign: 'The rooms behind the stage no longer match their plan.',
    goals: [judge('Find the plan that is true', 'Hang', 'board', [
        ['The painted plan', 'Lovely work. It shows four doors. You count three.', 0],
        ['The pencil plan', 'Three doors, and the draught comes from the one it says.', 1],
        ['The printed plan', 'Three doors, all on the wrong side of the stage.', 0]]),
      fix(2, 'Lock the room modules', 'Lock', 'module', 'brake'), fix(1, 'Post the way out', 'Post', 'route map', 'board')],
    posts: ['a flat that leads nowhere', 'a painted horizon', 'a stage door'],
    ok: 'The rooms have settled. There is a puzzle left standing, for whoever likes one.', bad: 'The stage has folded up. The exits are fixed and marked, and the plain road goes round.' },
  { name: 'The Restmile Corridor', lead: 'Tessa Wren', hand: 'Tessa Wren', refuge: 'the waiting room',
    sign: 'The schedule has missed its own safe hour.',
    goals: [fix(3, 'Set the brakes', 'Set', 'brake', 'brake'),
      judge('Find the two clocks that agree', 'Set by', 'clock', [
        ['The gate clock', 'Ten past. Its pendulum keeps step with your pulse.', 1],
        ['The tower clock', 'Ten past, and then ten past again.', 0],
        ['The platform clock', 'Ten past. It keeps step with the gate.', 1]]),
      fix(1, 'Open the wildlife crossing', 'Open', 'crossing gate', 'screen')],
    posts: ['a stopped sundial', 'a deer path', 'a late signal'],
    ok: 'The corridor runs to time.', bad: 'The corridor is stopped. Ground service is running and the waiting room is warm.' },
  { name: 'The Handshift Engine', lead: 'Una Brin', hand: 'Una Brin', refuge: 'the tool shed',
    sign: 'An actuator has shut itself down, which is what it should do.',
    goals: [fix(3, 'Inspect the modules', 'Inspect', 'module', 'valve'), carry(2, 'Bring the new parts', 'Lift', 'part', 'crate'), fix(1, 'Run it dry behind the barriers', 'Start', 'dry run', 'brake')],
    posts: ['a seized bearing', 'an oil trail', 'a bent rail'],
    ok: 'The engine turns. Industrial service is back.', bad: 'The engine is in pieces. The work is being done by hand, and the footpath is open.' },
].map((e, i) => ({ ...SKY[i], n: i + 1, id: `world-event-${String(i + 1).padStart(2, '0')}`, oath: OATHS[i].id, ...e }));
export const REGIONAL_BY_OATH = Object.fromEntries(REGIONAL_EVENTS.map((e) => [e.oath, e]));

const plural = (w) => (/(s|folk)$/.test(w) ? w : /y$/.test(w) ? `${w.slice(0, -1)}ies` : /ch$/.test(w) ? `${w}es` : `${w}s`);
/** "Brace the vents 1/3": one line per job, for the prompt on screen. */
export const goalLines = (event, done) => event.goals.map((g, i) => `${g.say} ${Math.min(g.n, done?.[i] ?? 0)}/${g.n}`);
export const jobsIn = (event) => event.goals.reduce((n, g) => n + g.n, 0);
export { plural };
