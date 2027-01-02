// What each Oath runs on, and what it costs to run dry (AETHERION_CANON/07 OATH_SYSTEM_PROFILES, cost_or_tradeoff). Every
// technique draws one measure. Nothing is ever refused: a hero who has run dry pays the Oath's own small price until it
// comes back. Played by shared/sim/upkeep.js; read on the strip above the techniques, in the spellbook and in a first hint.
//   every   seconds for one measure to come back by itself
//   back    what brings it back sooner: rest (nothing released for 3 s), still, move, cut (each plain strike that lands), step (a dodge)
//   dry     the price: bare (take more for 4 s), dear (more power), slow (longer recovery), weak (lighter blows), own (own health)
export const DRY = Object.freeze({ bare: .08, dear: .25, slow: .12, weak: .07, own: .015 });
const c = (name, max, every, back, dry, how, price) => Object.freeze({ name, max, every, back, dry, text: `Each technique uses one of ${max}. ${how} ${price}` });
export const COSTS = Object.freeze({
  'oath-01': c('Fuel', 5, 5, 'rest', 'bare', 'It builds again quickest when you hold your fire.', 'With none left you stand open while you cool, and take 8% more for 4 seconds.'),
  'oath-02': c('Cold', 4, 4.5, 'rest', 'dear', 'It gathers again, faster when you wait.', 'With none left things thaw, and a technique takes a quarter more power.'),
  'oath-03': c('Charge', 5, 6, 'still', 'slow', 'Stand still to ground yourself and it fills faster.', 'With none left a technique is an eighth slower to return.'),
  'oath-04': c('Clean water', 6, 4, '', 'weak', 'It runs back at its own pace.', 'With none left the pressure falls, and techniques strike 7% lighter.'),
  'oath-05': c('Sockets', 4, 6, 'still', 'slow', 'They free up with time, faster if you hold your ground.', 'With every one loaded a technique is an eighth slower to return.'),
  'oath-06': c('Air', 5, 6, 'move', 'dear', 'Keep moving and it comes back faster.', 'With none left a technique takes a quarter more power.'),
  'oath-07': c('Nutrients', 5, 6, 'cut', 'weak', 'Plain strikes feed it.', 'With none left techniques strike 7% lighter.'),
  'oath-08': c('Reagents', 5, 7, 'cut', 'dear', 'Plain strikes gather more.', 'With none left a technique takes a quarter more power.'),
  'oath-09': c('Coverage', 4, 5, 'still', 'bare', 'Hold your ground and it closes faster.', 'With none left there is a gap in your ward, and you take 8% more for 4 seconds.'),
  'oath-10': c('Anchors', 4, 5, '', 'slow', 'They come loose again with time.', 'With none left a technique is an eighth slower to return.'),
  'oath-11': c('Passages', 4, 6, 'step', 'bare', 'A dodge opens another.', 'With none left you are seen, and take 8% more for 4 seconds.'),
  'oath-12': c('Reserve', 4, 5, 'rest', 'own', 'It recovers when you let it.', 'With none left a technique takes a little of your own health, never the last of it and never anyone else\'s.'),
  'oath-13': c('Images', 5, 5, '', 'dear', 'They fade, and you may make more.', 'With none left a technique takes a quarter more power.'),
  'oath-14': c('Queue', 3, 4, '', 'slow', 'A place clears every 4 seconds, and nothing hurries it.', 'With it full a technique is an eighth slower to return.'),
  'oath-15': c('Force', 5, 7, 'cut', 'weak', 'Plain strikes, done by hand, wind it up again.', 'With none left techniques strike 7% lighter.'),
});
/** What any technique of a realm's element is good for when nobody is fighting (shared/sim/arts.js). */
export const workText = (land) => `At work in the land of ${land}: release it beside a spent gathering place to draw out one more working, beside a broken thing to do one round of the mending, at the trade bench to answer what a batch asks, or at the proving ground to do one right step. Once for each, and not in a fight.`;
