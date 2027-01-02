// Two ways into an Oath. Every realm keeps a proving ground beyond its ward, where a hero may be received either by work or by
// trial: the same welcome, the same footing, and neither is the lesser. AETHERION_CANON/07 OATH_SYSTEM_PROFILES, oath-01..15.
// Pure data and rules. The simulation: sim/rites.js.
//
//   share  one finite store feeds three places; each place passes one measure on to the next. Fill every mark exactly.
//   order  four things done in the one order that makes sense.
//   carry  three loads, one at a time, each to the place that suits it.
export const WELCOME = Object.freeze({ xp: 100, loyalty: 4, standing: 6, steward: 45, stewardHalf: 1800 }); // steward: what the work is worth again, halving as it is repeated

const share = (title, ask, limit, store, parts, done) => ({ way: 'share', title, ask, limit, store, parts, done });
const order = (title, ask, limit, parts, done) => ({ way: 'order', title, ask, limit, parts, done });
const carry = (title, ask, limit, store, parts, done) => ({ way: 'carry', title, ask, limit, store, parts, done });
export const RITES = Object.freeze({
  'oath-01': share('The Cold Flue', 'A kiln has gone cold on one side. Send heat down all three flues again, and no further than each can bear.', 'The fuel is measured, and a flue passes some of its heat to the next.', 'fuel crib', ['long flue', 'bread oven', 'drying floor'], 'All three flues draw. Somebody will have bread by morning.'),
  'oath-02': order('The Warm Vault', 'A vault of old pages is warming. Settle it, in the right order, before the thaw reaches the shelves.', 'There is cold enough for one good attempt at a time.', ['seal the door', 'drain the meltwater', 'lay the new ice', 'close the shutters over it'], 'The vault is cold and dry. Every page is where it was.'),
  'oath-03': order('The Waiting Messages', 'A relay has stopped with messages still inside it. Bring it back without losing one.', 'The cell holds one charge. Ground it first or the line spits.', ['ground the line', 'charge the cell', 'close the relay', 'let the messages through'], 'The relay clears its throat, and eleven letters go out at once.'),
  'oath-04': share('The Divided Water', 'The high field is flooded and the low one is dry. Share the water out so that each has what it needs.', 'There is only this much water, and every gate lets some of it through to the next.', 'sluice', ['high field', 'mill race', 'low field'], 'The water stands level in three places that had forgotten how.'),
  'oath-05': carry('The Cracked Crossing', 'A crossing people use every day has cracked. Brace it without closing it.', 'Each socket takes one load and no other.', 'brace stack', [['long beam', 'wide span', 'It is made to reach from one side to the other.'], ['stone wedge', 'cracked footing', 'It is cut to be driven into something that has opened.'], ['singing pin', 'loose keystone', 'It hums when it is near the piece that holds the rest.']], 'A woman with a goat walks across before you have put the tools down.'),
  'oath-06': order('The Warning That Drifted', 'The valley warning has slipped out of tune, and nobody heeds a wrong note. Set it right.', 'The air comes in breaths. Wait for it, and do not force it.', ['clear the reeds', 'open the vent', 'tune the low pipe', 'tune the high pipe to it'], 'One clear note goes down the valley, and far off a window opens.'),
  'oath-07': share('The Tired Bed', 'A bed by the path has been asked for too much. Feed it so that it grows and still leaves room to walk.', 'There is one basket of feed, and roots share what they are given.', 'feed basket', ['old orchard', 'seed rows', 'path edge'], 'The bed settles, green to the edge of the path and not a leaf beyond.'),
  'oath-08': order('The Bad Well', 'Something has got into the well. Make the water clean, and make nothing worse on the way.', 'One dose, one filter, and a sealed jar for what comes out.', ['test the water', 'measure the dose', 'pass it through the filter', 'seal away what it caught'], 'You drink first, as the custom is. It tastes of stone and nothing else.'),
  'oath-09': share('The Thin Ward', 'The ward over the wayside is thin in places. Spread what light there is so that no one waits in the dark.', 'A lamp holds only so much, and spills a little on its neighbour. It asks nobody who they are.', 'light store', ['pilgrim bench', 'water trough', 'gate step'], 'The light lies evenly. A tinker nobody knows sits down in it and takes off his boots.'),
  'oath-10': carry('The Heavy Glass', 'The instrument must be moved in parts past people who live here. Carry each part to where it will rest.', 'One part at a time. Put it down if trouble comes.', 'instrument crate', [['great lens', 'sky cradle', 'It wants to look up.'], ['lead counterweight', 'low hook', 'It wants to hang.'], ['brass ring', 'turning post', 'It wants something to go round.']], 'The glass swings, settles, and finds a star in daylight.'),
  'oath-11': carry('The Missing Records', 'Three sealed records were lost on this road. Return each to its place. You need not read them to do it.', 'The seals stay closed. Whoever spoke in private stays private.', 'record chest', [['name without a grave', 'shelf of the absent', 'It is about somebody nobody has buried.'], ['debt already paid', 'closed account', 'It says that something is finished.'], ['promise with no date', 'open drawer', 'It is still waiting.']], 'The Court counts three seals, all whole, and asks you nothing. That is high praise.'),
  'oath-12': share('The Shared Cup', 'A family keeps its vow-night short of hands. Give what is yours to give, and no more than the cups can hold.', 'What you pour is your own strength. It comes back with rest, and nobody else may pay it for you.', 'your own hand', ['elder\'s cup', 'children\'s cup', 'empty place'], 'The cups are full. Nobody thanks you aloud. They move over to make room.'),
  'oath-13': carry('The Rearranged Stage', 'The stage was moved in the night and the ways out are no longer where the signs say. Show people the true ones.', 'Lamps never lie here. It is the one rule of the house.', 'prop box', [['green lamp', 'true door', 'It means a way out.'], ['red lamp', 'painted door', 'It means there is nothing behind.'], ['white lamp', 'hidden stair', 'It means mind your feet.']], 'The house fills, and for once everyone knows how to leave it.'),
  'oath-14': order('The Stalled Crossing', 'The ferry clock has stopped with the ferry halfway. Start it from where it stands. What has passed stays passed.', 'The queue takes one turn at a time. It cannot be run backwards.', ['stop the swinging weight', 'read the hour', 'set the hands', 'let the weight go'], 'The ferry moves as if it had only been thinking.'),
  'oath-15': carry('The Faithful Engine', 'The engine is strong and hurts people. Refit it so that the hand on the lever is always the one in charge.', 'Each part has its rating. Nothing is forced.', 'part rack', [['long lever', 'hand brake', 'It is for somebody to pull.'], ['brass governor', 'main shaft', 'It is for whatever turns too fast.'], ['steel guard', 'open gears', 'It is for keeping fingers out.']], 'The engine runs slower, and the man beside it is whistling.'),
});
/** What the trial asks, in each realm's own matter. `anchor` is what the keeper sets up and the hero must break. */
export const TRIAL = Object.freeze({
  'oath-01': 'banked coal', 'oath-02': 'rime pillar', 'oath-03': 'charge post', 'oath-04': 'tide stone', 'oath-05': 'locked cairn', 'oath-06': 'gale drum', 'oath-07': 'mother root', 'oath-08': 'fume pot', 'oath-09': 'false lamp',
  'oath-10': 'anchor mass', 'oath-11': 'dark frame', 'oath-12': 'oath stake', 'oath-13': 'puppet post', 'oath-14': 'held hour', 'oath-15': 'load ram',
});

/** share: what each place shows after x turns of its gate: two measures a turn, and one passed on by the place before it. */
export const levels = (x) => x.map((n, i) => 2 * n + (x[i - 1] ?? 0));
/** A share's hidden answer and its marks, from a seed: three places, one to three turns each. */
export function shareOf(seed) { const x = [0, 1, 2].map((i) => 1 + ((seed >>> (i * 5)) % 3)); return { store: x[0] + x[1] + x[2], marks: levels(x) }; }
/** A shuffle of n from a seed, never the plain order. */
export function shuffled(seed, n) {
  const a = Array.from({ length: n }, (_, i) => i); let s = seed >>> 0 || 1;
  for (let i = n - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = (s >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.every((v, i) => v === i)) a.push(a.shift());
  return a;
}
