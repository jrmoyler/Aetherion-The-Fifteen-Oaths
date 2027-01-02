// The thirty trades of the fifteen realms, and how a batch is worked. Two trades to a realm: one makes its goods at the
// realm's own station (AETHERION_CANON/14: PRODUCTION_RECIPES), the other carries one of those goods to somebody who needs
// it (the realm's service in ECONOMY_REGISTRY). Pure and seeded. Simulation: shared/sim/home.js. Screen: ui/openworld/tradesScreen.js.
//
// A batch is three unhurried steps, none of them timed: inspect the stock, answer what the work shows, check the result
// against its label. Every answer can be read from what is in front of the worker; nobody has to guess.
import { OATHS } from './oaths.js';
import { MATERIALS, RECIPES } from './crafting.js';

const T = (made, station, work, good, bad, faults, [unit, rating], scrap, maker, carrier, service, who, needs) => ({ made, station, work, good, bad, faults, unit, rating, scrap, maker, carrier, service, who, needs });
// faults and needs: [what you see, what answers it] x3. `scrap` is the common stock saved from the offcuts.
const TABLE = [
  T('civic components', 'Furnace and Quench Basin', 'Temper civic components', 'Clean fracture, even grain from skin to core.', ['A dark seam runs through the bar.', 'The grain is coarse on one side only.', 'Green scale flakes off under the thumb.'],
    [['The bar glows unevenly, bright at one end.', 'Turn it and let the heat level'], ['Steam is blanketing the quench.', 'Stir the basin before you lower it'], ['The bar sings when tapped. It is too hard.', 'Draw it back with a gentle second heat']], ['heat', 900], 'ore',
    'Metallurgy', 'Eruption engineering', 'Mend a thermal conduit', 'warden', [['Heat comes through, but only in gusts.', 'Clear the vent before the joint'], ['The joint weeps when the pipe is cold.', 'Seat the sleeve cold and let the heat close it'], ['The wall behind the pipe is too hot to touch.', 'Fit the shield plate behind it']]),
  T('reference reagents', 'Preservation Cabinet', 'Preserve reference reagents', 'Dry crystals that pour like sand.', ['The salts have clumped in the corner of the tray.', 'One jar is a shade yellower than its label.', 'Frost has formed inside the seal.'],
    [['Mist gathers under the lid.', 'Vent it, then seal again'], ['The tray has settled warm on one side.', 'Move the cold blocks to that side'], ['The label ink is running.', 'Rewrite the label before you close the door']], ['days kept', 360], 'stone',
    'Archival conservation', 'Cold-chain logistics', 'Steady a failing archive chamber', 'chronicler', [['The upper shelves drip and the lower ones are dry.', 'Set the salts high, where the warm air is'], ['The seal is sound, yet the room warms each noon.', 'Shade the door and work at night'], ['Two books are already damp.', 'Carry those two out first']]),
  T('relay conductors', 'Grounded Relay Bench', 'Assemble relay conductors', 'Bright wire, the same width along its whole length.', ['The wire thins near the middle of the coil.', 'A green bloom sits under the sheath.', 'The sheath is cracked where it was bent.'],
    [['The needle jumps whenever you touch the frame.', 'Ground the frame before you go on'], ['Two strands cross beneath the sheath.', 'Lay them side by side again'], ['The joint is dull and grainy.', 'Heat it once more and let it flow']], ['load', 240], 'ore',
    'Relay maintenance', 'Electrical instrument making', 'Restore a relay without losing its queue', 'chronicler', [['Forty messages wait behind the break.', 'Bridge the line first, then change the part'], ['It fails only in rain.', 'Fit the drip loop under the joint'], ['Every message arrives twice.', 'Cut the old branch loose']]),
  T('treated water and fiber', 'Screened Basin', 'Treat aqueduct supply', 'Clear to the bottom, smelling of nothing.', ['A film turns on the surface.', 'The fiber slips apart between two fingers.', 'The sample is clear but smells of iron.'],
    [['The basin clouds when you stir it.', 'Let it stand until the silt falls'], ['The outflow is faster than the inflow.', 'Close the lower gate by a hand'], ['The screen bows in the middle.', 'Lift the screen and clear it']], ['measures', 120], 'fibre',
    'Hydraulic craft', 'Seafaring and aquaculture', 'Share the water between flood and field', 'quartermaster', [['The low houses are wet and the high fields are dry.', 'Open the high channel first'], ['The gate has jammed half open.', 'Take the weight off it before you pull'], ['The nets downstream have gone slack.', 'Let a little through for the fish']]),
  T('structural mineral kits', 'Stonecutting and Tuning Bench', 'Cut structural mineral kits', 'One long clear note when struck.', ['It answers with a rattle.', 'A hairline crosses the face from edge to edge.', 'One corner is softer than the rest.'],
    [['The block hums against the clamp.', 'Pad the clamp and start lower'], ['A crack is walking toward the cut.', 'Stop, and drill ahead of it'], ['Dust has hidden the line.', 'Wash the face and mark it again']], ['weight', 600], 'stone',
    'Stonecutting', 'Crystal surveying', 'Brace a crossing and keep it open', 'warden', [['People must pass while you work.', 'Brace one side, then the other'], ['The keystone has dropped by a finger.', 'Lift from below before you wedge it'], ['The bridge hums when carts cross.', 'Set the crystal where it hums loudest']]),
  T('acoustic and sail kits', 'Loom and Tuning Frame', 'Weave acoustic and sail kits', 'Reeds that bend double and spring back.', ['A reed stays bent when you let go.', 'The weave opens where light falls through it.', 'The reeds rattle like dry peas.'],
    [['The cloth pulls toward the left.', 'Ease the left-hand warp'], ['One thread sounds flat.', 'Tighten that thread alone'], ['The selvage is fraying.', 'Bind the edge before you cut']], ['wind', 80], 'fibre',
    'Instrument making', 'Sail and glider craft', 'Tune the warning horns and the glider road', 'trainer', [['The horn is heard in the valley but not on the cliff.', 'Turn its mouth into the wind'], ['Gliders drift toward the tower at dusk.', 'Move the marker sail upwind'], ['The warning frightens the children.', 'Lower the note and lengthen it']]),
  T('food and fiber lots', 'Cultivation Bed', 'Cultivate food and fiber lots', 'Heavy seed that sinks in water.', ['Half the seed floats.', 'Small round holes in the husks.', 'The sack smells sour.'],
    [['Water stands between the rows.', 'Open the drain at the low end'], ['The lower leaves are yellow.', 'Turn in the old stalks as feed'], ['The seedlings lean all one way.', 'Move the shade so that light comes from above']], ['meals', 48], 'herb',
    'Farming and horticulture', 'Animal husbandry', 'Make room for the herd and the houses', 'artisan', [['The herd sleeps on the path to the well.', 'Plant them better ground beside it'], ['The calves will not drink.', 'Move the trough into shade'], ['A fox has found the fence.', 'Mend the gap and leave her the far wood']]),
  T('filters and antidotes', 'Sealed Laboratory', 'Formulate filters and antidotes', 'It settles into three clean layers.', ['It settles into two layers, and the third is missing.', 'The stopper has softened.', 'The liquid warms in the hand by itself.'],
    [['The flask is warming by itself.', 'Lower it into the cold bath'], ['The fumes lean toward you.', 'Open the hood before anything else'], ['The colour turned a drop too early.', 'Stop, and measure again']], ['doses', 24], 'herb',
    'Alchemy', 'Environmental remediation', 'Clean a fouled yard and foul no other', 'quartermaster', [['The stain is creeping toward the drain.', 'Block the drain first'], ['Rain is coming.', 'Cover the ground and wait'], ['The used filter still smokes.', 'Seal it and label it before you carry it']]),
  T('ward and relief kits', 'Optical and Relief Bench', 'Assemble ward and relief kits', 'A window seen through it stays straight.', ['The window bends at one edge.', 'A bubble hangs in the middle of the glass.', 'The linen is stained under the fold.'],
    [['The light gathers to a burning point.', 'Lay the diffuser over it'], ['The mount pinches the glass.', 'Loosen the ring by half a turn'], ['Fingerprints glow on the lens.', 'Clean it with dry linen only']], ['glare', 60], 'fibre',
    'Ward maintenance', 'Relief and restorative craft', 'Shade a public place for everyone in it', 'oathkeeper', [['The bench is in full sun until evening.', 'Angle the lens to throw shade there'], ['An old woman shields her eyes at the gate.', 'Dim that lamp before the others'], ['The ward flares at beggars.', 'Take the judgment out of it and leave the light']]),
  T('navigation instruments', 'Calibration Frame', 'Calibrate navigation instruments', 'The blank balances on one finger.', ['It always comes to rest the same way up.', 'The edge is burred.', 'It rings dull at one point of the rim.'],
    [['The needle hangs low on one side.', 'File the heavy arm, a little at a time'], ['The frame is drifting from the plumb line.', 'Anchor the frame again'], ['The scale reads true only at noon.', 'Mark the error on its card']], ['arc', 180], 'ore',
    'Celestial surveying', 'Precision load handling', 'Move a heavy instrument through the street', 'chronicler', [['The street narrows before the steps.', 'Turn it on end before you reach them'], ['A crowd has gathered under the hoist.', 'Clear the ground, then lift'], ['The load swings at every halt.', 'Shorten the line']]),
  T('sealed record housings', 'Custody Workbench', 'Assemble secure record housings', 'Sheets that lie flat and throw one shadow.', ['One sheet throws two shadows.', 'The corner is worn from handling.', 'A name shows through from the other side.'],
    [['A name is showing through.', 'Lay a blank sheet behind it'], ['The lid closes a moment before you move it.', 'Wait until lid and shadow agree'], ['The seal is smooth where it should be cut.', 'Press it again, in front of a witness']], ['years sealed', 50], 'fibre',
    'Secure archival custody', 'Discreet logistics', 'Return lost records and shield who spoke', 'oathkeeper', [['A witness is named in the margin.', 'Cover the name and keep the page'], ['Somebody asks who sent you.', 'Say what you carry, and not for whom'], ['Two copies differ.', 'Hand over both and say so']]),
  T('ritual implements', 'Ritual Craft Table', 'Make voluntary ritual implements', 'Pigment that wets evenly and smells of earth.', ['Grit drags under the thumb.', 'It beads on the slate like oil.', 'The jar has no maker on it.'],
    [['The edge is sharper than the rite asks.', 'Round it, and say so on the label'], ['The binding hides the release.', 'Move the release to the front'], ['The pigment has set too fast.', 'Warm it in your hands and begin again']], ['uses', 12], 'herb',
    'Ritual craft', 'Recovery provisioning', 'Support a rite and let nobody pay for another', 'trainer', [['One of the circle is shaking.', 'Stop the rite and sit with them'], ['They have begun without a second cup.', 'Bring the cup before the blade'], ['A boy wants to take his father\'s turn.', 'Tell him no, and give him the lamp']]),
  T('stage panels', 'Optical Assembly Bench', 'Build projection stage panels', 'Your hand looks like your hand in it.', ['Your hand comes back a finger short.', 'The silver lifts at the edge.', 'A pale ring hangs in the centre.'],
    [['The picture falls across the way out.', 'Shift the panel until the door shows'], ['The image trembles.', 'Brace the foot of the frame'], ['There are two edges where one should be.', 'Close the gap between the sheets']], ['paces clear', 30], 'stone',
    'Stagecraft', 'Optical fabrication', 'Show the safe way through a changed stage', 'artisan', [['The left door is painted on.', 'Light the real one'], ['Players cross in the dark between scenes.', 'Lay a pale line along the floor'], ['The front row cannot hear.', 'Write it on the curtain as well']]),
  T('timing and transport fittings', 'Braked Motion Bench', 'Assemble timing and transport fittings', 'Teeth that close on a hair without cutting it.', ['One tooth is polished brighter than its neighbours.', 'The wheel wobbles on its pin.', 'There is play between tooth and tooth.'],
    [['The wheel runs on after the brake.', 'Set the brake shoe closer'], ['It ticks unevenly.', 'Level the bed and listen again'], ['The spring is fully wound.', 'Let it down by hand before you reach in']], ['turns', 720], 'ore',
    'Vehicle and mount craft', 'Clockwork maintenance', 'Set a stalled crossing going again', 'warden', [['The bridge starts before the bell.', 'Move the bell, not the people'], ['It stops a pace short of the bank.', 'Add a tooth to the long wheel'], ['A cart is standing on the plate.', 'Lock the drive and clear the plate']]),
  T('modular civic actuators', 'Locked-out Assembly Cell', 'Build modular civic actuators', 'The bearing turns in silence and stops where you leave it.', ['It turns in silence and then rolls back.', 'A blue heat stain marks the race.', 'The rating has been filed off.'],
    [['The drive is still live.', 'Lock it out and keep the key'], ['The arm stops a thumb short.', 'Shim the end stop'], ['The bolt turns without biting.', 'Take the next size up']], ['strain', 450], 'ore',
    'Mechanical engineering', 'Civic reconstruction', 'Mend a line that works its people too hard', 'quartermaster', [['The line never pauses long enough to clear a jam.', 'Give the workers the stop lever'], ['Three people do what the plans say one can.', 'Keep the three, and ease the speed'], ['The guard was removed to save time.', 'Put the guard back first']]),
];

/** TRADES[id] = {id, realm, oath, side:'make'|'serve', name}. Ids follow the canon: profession-NN-a and -b become NN-a and NN-b. */
export const TRADES = Object.freeze(Object.fromEntries(OATHS.flatMap((o) => {
  const t = TABLE[o.index - 1], nn = String(o.index).padStart(2, '0');
  return [['a', 'make', t.maker], ['b', 'serve', t.carrier]].map(([s, side, name]) => [`${nn}-${s}`, Object.freeze({ id: `${nn}-${s}`, realm: o.index, oath: o.id, side, name })]);
})));
export const WORK = Object.freeze(Object.fromEntries(OATHS.map((o) => [o.id, Object.freeze({ ...TABLE[o.index - 1], index: o.index, oath: o.id })])));
export const tradeId = (oath, side) => `${oath.slice(5)}-${side === 'make' ? 'a' : 'b'}`;
/** What one batch takes and gives: the canon's recipe, two local bundles and two neighbours' goods for four. */
export const batchOf = (oath) => { const r = RECIPES[`trade-${WORK[oath].index}`]; return { in: r.in, out: `res-${WORK[oath].index}`, n: 4, raw: `raw-${WORK[oath].index}`, imports: Object.keys(r.in).filter((m) => m.startsWith('res-')) }; };

// ---------------------------------------------------------------------------------------------- mastery
export const TRADE_RANKS = Object.freeze([
  { name: 'Newcomer', at: 0, gives: 'The first lesson in every realm lends you the goods from abroad.' },
  { name: 'Hand', at: 60, gives: 'You catch one wrong turn in every batch before it costs anything.' },
  { name: 'Journeyman', at: 200, gives: 'You may make this realm\'s own furnishing for your home.' },
  { name: 'Adept', at: 450, gives: 'With a home in this realm, a prentice gathers its stock while you are away.' },
  { name: 'Master', at: 900, gives: 'You may raise a master\'s mark, and those who work beside you learn faster.' },
].map(Object.freeze));
export const rankOf = (xp) => { let r = 0; for (let i = 1; i < TRADE_RANKS.length; i++) if (xp >= TRADE_RANKS[i].at) r = i; return r; };
export const CLEAN_XP = 20, SERVICE_XP = 30;
/** The same batch again teaches less, never nothing; another trade, or half an hour, clears the head. */
export const freshness = (again) => Math.max(.25, 1 - Math.max(0, again - 2) * .2);

// ---------------------------------------------------------------------------------------------- a batch
/** The three steps of one batch, decided by its seed: what is on the table, what the work shows, what the gauge reads. */
export function batchPlan(oath, seed) {
  const w = WORK[oath]; let s = (seed >>> 0) || 1; const next = (n) => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0; return s % n; };
  const sound = next(3), skip = next(3), bad = w.bad.filter((_, i) => i !== skip), lots = [0, 1, 2].map((i) => (i === sound ? w.good : bad[i < sound ? i : i - 1])), fault = next(3), turn = next(3);
  const call = next(3), part = [1.02 + next(18) / 100, .9 + next(9) / 100, .52 + next(30) / 100][call];
  return { lots, sound, sign: w.faults[fault][0], acts: [0, 1, 2].map((i) => w.faults[(i + turn) % 3][1]), act: (fault - turn + 3) % 3, rating: w.rating, reading: Math.round(w.rating * part), call };
}
/** The verdicts of the last step: as labelled, at the lower mark (down to nine tenths), or back to the bench. */
export const CALLS = Object.freeze(['It holds. Label it at full rating', 'It falls a little short. Label it at the lower mark', 'It falls far short. Send it back to the bench']);
export function servicePlan(oath, seed) {
  const w = WORK[oath], need = (seed >>> 3) % 3, turn = (seed >>> 7) % 3;
  return { sign: w.needs[need][0], acts: [0, 1, 2].map((i) => w.needs[(i + turn) % 3][1]), act: (need - turn + 3) % 3 };
}
export const goodsName = (id) => MATERIALS[id]?.name ?? id;
