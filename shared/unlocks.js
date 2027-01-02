// What a level opens, in one table. Pure data and a few questions about it, read by the simulation that enforces the
// new entries (sim/ladder.js, sim/camp.js) and by the screens that show them. Every entry older than this table is held to
// the system that really opens it by server/test/unlocks.test.js, so the ladder can never promise what the realm refuses.
//
// The first hour pays at nearly every level; after twelve the steps are longer, as the levels themselves are.
// Nothing here is ever taken back, and everything follows from the level alone: an old save has all it is due.
//
//   id, level
//   kind    'power' | 'companion' | 'space' | 'road' | 'mode' | 'place'
//   name    what it is           what  one line on what it is for         how  one line on how to use it
//   go      {label, window} the one button of its card: a window of the interface
//   secret  {name, what} all that the ladder says until the level is reached: a hint, never the thing itself
import { MAX_LEVEL } from './oaths.js';

const U = (level, id, kind, name, what, how, go, secret = null) => Object.freeze({ level, id, kind, name, what, how, go: Object.freeze(go), ...(secret && { secret: Object.freeze(secret) }) });
const LADDER = { label: 'See the road ahead', window: 'ladder' }, CAMP = { label: 'Open Camp', window: 'camp' }, MAP = { label: 'Open the map', window: 'map' };

export const UNLOCKS = Object.freeze([
  U(2, 'familiar', 'companion', 'A familiar', 'A young creature of your element falls in beside you.', 'It keeps out of fights and comes back by itself. Send it home or call it under The road ahead.', LADDER),
  U(3, 'ultimate', 'power', 'Oath Ultimate', 'The greatest thing your Oath can do, once its meter is full.', 'Fight to fill the meter, then press the Ultimate key or its button.', { label: 'See your techniques', window: 'character' }),
  U(3, 'cantrips', 'power', 'Eteru Cantrips', 'Small castings that take a technique slot.', 'Put one in a slot from the Spellbook.', { label: 'Open the Spellbook', window: 'spellbook' }),
  U(4, 'home', 'space', 'A home of your own', 'Ground in any realm that is yours for good: a house in that realm\'s own form, with its workshop.', 'Ask at the steward\'s board in the realm\'s yard, a short walk past the ward. The first is given.', { label: 'Open Home', window: 'home' }),
  U(4, 'banner', 'space', 'Camp: Oath Banner', 'Your colours over your own ground.', 'Raise it at any camp of yours: timber and fibre.', CAMP),
  U(5, 'lanterns', 'space', 'Camp: Lantern Posts', 'Three lamps, so the camp can be seen from the road.', 'Raise them at a camp with a fire.', CAMP),
  U(6, 'garden', 'space', 'Camp: Herb Bed', 'Herbs that grow while you are away.', 'Raise it at a camp with a shelter, then rest there to pick what has come up.', CAMP),
  U(7, 'rift-3', 'road', 'Rifts of the third depth', 'Harder tears, and more shards inside.', 'Violet diamonds on the map. They open by themselves as you travel.', MAP),
  U(8, 'workings', 'power', 'Eteru Workings', 'Castings of the second size.', 'Put one in a slot from the Spellbook.', { label: 'Open the Spellbook', window: 'spellbook' }),
  U(8, 'roads', 'road', 'The roads wake', 'Ambushes and tolls wait for those who walk between towns.', 'Once the first story is told, go on foot. A mount rides past them.', MAP),
  U(9, 'wars', 'mode', 'The war grounds', 'Sieges and field wars, side against side, for whoever wishes.', 'Sign up under War grounds. Adventurers fill the empty places, so you may go alone.', { label: 'See the war grounds', window: 'wars' }),
  U(10, 'trophy', 'space', 'Camp: Trophy Post', 'A mark for every lair you have emptied and every watch you have kept.', 'Raise it at a camp with a workbench. It fills as you do.', CAMP),
  U(10, 'hunters', 'road', 'Hunters on the road', 'Elites follow a name like yours, and veterans come in pairs.', 'Keep a draught on your belt when you walk.', MAP),
  U(11, 'shape', 'power', 'A borrowed shape', 'For a few moments you travel as something else.', 'Choose it under Beasts, then call it as you would a mount. Any real blow ends it.', { label: 'Open Beasts', window: 'beasts' }),
  U(12, 'foreign-2', 'power', 'A second foreign technique', 'Room in your hand for two arts of other Oaths.', 'Know your own element to its second step, then ask a trainer abroad.', { label: 'Open Covenant', window: 'covenant' }),
  U(13, 'rift-5', 'road', 'Rifts of the fifth depth', 'Halfway down. The wardens there know more tricks.', 'Violet diamonds on the map.', MAP),
  U(15, 'great', 'power', 'Great Workings', 'Castings of the third size.', 'Two steps of attunement and one sealed rift, then the Spellbook.', { label: 'Open the Spellbook', window: 'spellbook' }),
  U(16, 'grown', 'companion', 'Your familiar is grown', 'It stands taller now, and its nose is good.', 'Stand still in the wilds and it walks to the nearest thing worth gathering.', LADDER),
  U(18, 'watch', 'mode', 'The Night Watch', 'Three waves come for your own fire, and you hold it.', 'At a camp of yours with a fire, choose Keep the watch.', CAMP),
  U(20, 'foreign-3', 'power', 'A third foreign technique', 'Room for three arts of other Oaths.', 'Know your own element to its third step.', { label: 'Open Covenant', window: 'covenant' }),
  U(22, 'rift-8', 'road', 'Rifts of the eighth depth', 'Few have come back up to describe it.', 'Violet diamonds on the map.', MAP),
  U(24, 'shapes', 'companion', 'Shapes for your familiar', 'It can take the shape of any realm whose shrine you have attuned.', 'Choose its shape under The road ahead.', LADDER),
  U(25, 'eteru-ult', 'power', 'Eteru Ultimates', 'Castings of the last size.', 'Four steps of attunement and three sealed rifts, then the Spellbook.', { label: 'Open the Spellbook', window: 'spellbook' }),
  U(27, 'camp-4', 'space', 'A fourth camp', 'One more patch of ground that is yours.', 'Pitch it with a Camp Kit, as you did the first.', CAMP),
  U(28, 'rift-10', 'road', 'The deepest rifts', 'There is nothing below the tenth depth.', 'Violet diamonds on the map.', MAP),
  U(30, 'old-camp', 'place', 'The old camp', 'Somebody kept a fire before any of the fifteen Oaths. It will burn for you.', 'Look for cold stones in the far west, past the Graft Sanctuary, where no road goes.', MAP,
    { name: 'Something off the road', what: 'They say there is a fire pit in the west that nobody lit. Those who linger find it.' }),
]);
export const UNLOCK_BY_ID = Object.freeze(Object.fromEntries(UNLOCKS.map((u) => [u.id, u])));

const whole = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(MAX_LEVEL, Math.floor(v))) : 0);
/** Has this level opened `id`? Unknown ids are never open. */
export const opens = (id, level) => Object.hasOwn(UNLOCK_BY_ID, id) && whole(level) >= UNLOCK_BY_ID[id].level;
/** What opened after level `from`, up to and including level `to`. */
export const openedBetween = (from, to) => UNLOCKS.filter((u) => u.level > whole(from) && u.level <= whole(to));
/** The next things to open: all of one level, or [] at the top. */
export function nextUnlocks(level) { const next = UNLOCKS.find((u) => u.level > whole(level)); return next ? UNLOCKS.filter((u) => u.level === next.level) : []; }
/** What a screen may say of an entry: the secret keeps its name until its level. */
export const spoken = (u, level) => (u.secret && whole(level) < u.level ? { name: u.secret.name, what: u.secret.what } : { name: u.name, what: u.what });
/** One quiet line for the experience bar, '' at the top. */
export function nextLine(level) { const [u] = nextUnlocks(level); return u ? `Next: ${spoken(u, level).name} at level ${u.level}` : ''; }
/** The whole ladder for a level: [{...entry, state: 'open'|'next'|'locked', togo, name, what}]. */
export function ladder(level) {
  const at = whole(level), next = nextUnlocks(at)[0]?.level;
  return UNLOCKS.map((u) => ({ ...u, ...spoken(u, at), state: u.level <= at ? 'open' : u.level === next ? 'next' : 'locked', togo: Math.max(0, u.level - at) }));
}
/** How many camps a traveller of this level may keep. */
export const campsFor = (level, base) => base + (opens('camp-4', level) ? 1 : 0);
