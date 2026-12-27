// The one rule each hero lives by: thirty heroes, thirty reasons to press a key now rather than later. This file holds the
// numbers and the words side by side; shared/sim/identity.js plays them and the hero picker and tooltips read them.
//   name     what the rule is called
//   rule     the whole rule in one breath, for the hero picker
//   cut      what it adds to the plain attack, for that key's tooltip ('' when nothing)
//   tech     what it adds to a technique
//   power    scale of this hero's techniques, so that a rule worth more is not also paid in raw damage
//   n        the numbers the simulation uses
//   meter    [label, full] when something is held that a player should see
const pct = (n) => `${Math.round(n * 100)}%`;

const make = (name, power, n, words, meter = null) => Object.freeze({ name, power, n: Object.freeze(n), meter, ...words(n) });

export const IDENTITY = Object.freeze({
  'oath-01': {
    ninja: make('Embers', 0.65, { max: 5, each: 9, ms: 10000 }, (n) => ({
      rule: `Every cut leaves an Ember, up to ${['', '', '', 'three', 'four', 'five'][n.max]}; your next technique sets them all off at once.`,
      cut: 'Leaves an Ember on the foe.', tech: 'Sets off every Ember on whoever it strikes.' }), ['Embers', 5]),
    sorcerer: make('Detonation', 0.57, { count: 3, mul: 1.5, r: 5, blast: .4, ms: 12000 }, (n) => ({
      rule: `The third technique to strike the same foe detonates it, half again as hard, and the blast takes everyone within ${n.r} m.`,
      cut: '', tech: 'The third to strike the same foe detonates it.' }), ['Kindled', 3]),
  },
  'oath-02': {
    ninja: make('Shatter', 0.64, { extra: 24, ms: 4000 }, () => ({
      rule: 'A technique freezes its foe for a moment. Cut the ice before it melts and it shatters.',
      cut: 'Shatters a frozen foe.', tech: 'Freezes whoever it strikes, ready for a cut.' }), ['Frozen', 1]),
    sorcerer: make('Deep Freeze', 0.66, { mul: 1.55, r: 4, blast: .35, ms: 6000 }, (n) => ({
      rule: `One technique freezes, the next shatters for ${pct(n.mul - 1)} more. Freeze with a small spell, shatter with a great one.`,
      cut: '', tech: 'Freezes a foe, or shatters one already frozen.' }), ['Frozen', 1]),
  },
  'oath-03': {
    ninja: make('Arc', 1.08, { count: 3, hit: 20, lone: 20, r: 8, max: 3 }, (n) => ({
      rule: `Every third cut throws lightning to ${n.max} more foes nearby. Fight in the thick of them: a lone foe takes less.`,
      cut: 'Every third one arcs to foes nearby.', tech: '' }), ['Arc', 3]),
    sorcerer: make('Static', 0.71, { share: .3, r: 12, max: 6, ms: 8000 }, () => ({
      rule: 'Techniques leave Static. The next one leaps through every foe that carries it, so mark them all first.',
      cut: '', tech: 'Leaps through every foe carrying Static, and leaves it.' }), ['Static', 1]),
  },
  'oath-04': {
    ninja: make('Current', 0.94, { metres: 10, least: 3, max: .7 }, (n) => ({
      rule: `Moving gathers Current. Your next technique spends it for up to ${pct(n.max)} more, so never stand still.`,
      cut: '', tech: 'Spends the Current you gathered by moving.' }), ['Current', 10]),
    sorcerer: make('Returning Tide', 0.75, { mul: 1.25, heal: .05, r: 14, ms: 8000 }, (n) => ({
      rule: `Strike a foe twice and the water comes back as healing for you and your allies; with nobody hurt it strikes ${pct(n.mul - 1)} harder.`,
      cut: '', tech: 'On a foe already soaked, mends you and your allies.' }), ['Soaked', 1]),
  },
  'oath-05': {
    ninja: make('Weight', 1.22, { max: 5, each: .12, sec: 1, slack: 3.5 }, (n) => ({
      rule: `Hold your ground and Weight gathers; your next technique drops it all, up to ${pct(n.max * n.each)} harder. Give ground and half is lost.`,
      cut: '', tech: 'Drops all the Weight you gathered by standing firm.' }), ['Weight', 5]),
    sorcerer: make('Crystal Mail', 0.8, { layers: 3, shield: .05, mul: 1.7, ms: 14000 }, (n) => ({
      rule: `Each technique lays a coat of crystal over you. Keep three whole and the next one hurls them, ${pct(n.mul - 1)} harder.`,
      cut: '', tech: 'Lays a coat of crystal, or hurls three.' }), ['Crystal', 3]),
  },
  'oath-06': {
    ninja: make('Tempo', 0.95, { max: 10, each: .055, ms: 2200 }, (n) => ({
      rule: `Every cut in an unbroken run lands harder than the last, up to ${pct(n.max * n.each)}. Pause for two seconds and it is gone.`,
      cut: 'Adds to your Tempo.', tech: 'Keeps your Tempo, and gains from it.' }), ['Tempo', 10]),
    sorcerer: make('Harmony', 0.73, { mul: 1.35, ms: 12000 }, (n) => ({
      rule: `Answer a line with an area, or an area with a line, and the second lands ${pct(n.mul - 1)} harder.`,
      cut: '', tech: 'Harder when it answers the other shape.' }), ['Harmony', 1]),
  },
  'oath-07': {
    ninja: make('Harvest', 1.06, { ripe: 5, extra: 72, heal: .05, ms: 20000 }, (n) => ({
      rule: `Your first cut plants a seed that ripens over ${n.ripe} seconds. A technique harvests it: the riper, the harder, and it mends you.`,
      cut: 'Plants a seed.', tech: 'Harvests the seed. Wait for it to ripen.' }), ['Ripe', 5]),
    sorcerer: make('Bloom', 0.62, { sec: 3, share: .38, more: .2, max: 3, r: 3.5, hosts: 3 }, (n) => ({
      rule: `Techniques sow a seed that blooms ${n.sec} seconds later. Sow the same foe again before it opens and both grow.`,
      cut: '', tech: 'Sows a seed that blooms after three seconds.' }), ['Seeds', 3]),
  },
  'oath-08': {
    ninja: make('Doses', 0.48, { max: 10, each: .9, ms: 8000, fast: 4000, rush: 2.4 }, (n) => ({
      rule: `Every cut adds a dose, up to ten, and they work while you are away. A technique makes them bite over twice as fast for ${n.fast / 1000} seconds.`,
      cut: 'Adds a dose of venom.', tech: 'Makes every dose bite over twice as fast.' }), ['Doses', 10]),
    sorcerer: make('Contagion', 0.4, { max: 5, each: 1.8, ms: 9000, r: 6 }, (n) => ({
      rule: `Techniques stack a plague. Strike the sick again, or let them die, and it passes whole to everyone within ${n.r} m.`,
      cut: '', tech: 'Adds to the plague, and spreads it.' }), ['Plague', 5]),
  },
  'oath-09': {
    ninja: make('Radiance', 0.78, { above: .75, mul: 1.22, heal: .05 }, (n) => ({
      rule: `Above three quarters of your health every blow lands ${pct(n.mul - 1)} harder; below it your techniques mend you back.`,
      cut: 'Harder while you are nearly unhurt.', tech: 'Harder while nearly unhurt; mends you otherwise.' })),
    sorcerer: make('Far Light', 0.88, { from: 12, mul: 1.28 }, (n) => ({
      rule: `Techniques that land ${n.from} m away or more strike ${pct(n.mul - 1)} harder. Keep your distance.`,
      cut: '', tech: 'Harder at twelve metres or more.' })),
  },
  'oath-10': {
    ninja: make('Mass', 0.93, { full: 8, tech: 2, hit: 62, r: 4, ms: 9000 }, (n) => ({
      rule: `Blows load Mass onto one foe. At ${n.full} it collapses, crushing it and dragging the rest in. Turn to another and it slips away.`,
      cut: 'Loads Mass onto one foe.', tech: 'Loads twice the Mass.' }), ['Mass', 8]),
    sorcerer: make('Well', 0.74, { each: .1, max: 6, boss: 3, r: 6, pull: 2 }, (n) => ({
      rule: `Techniques drag foes together and land ${pct(n.each)} harder for every body caught. Gather first, crush after.`,
      cut: '', tech: 'Drags foes together; harder for each one caught.' })),
  },
  'oath-11': {
    ninja: make('Ambush', 0.75, { mul: 1.85, sec: 3 }, (n) => ({
      rule: `A blow from behind, or the first one after a dodge, lands ${pct(n.mul - 1)} harder. Let them miss, then strike.`,
      cut: 'Harder from behind, or just after a dodge.', tech: 'Harder from behind, or just after a dodge.' })),
    sorcerer: make('Dusk', 0.64, { max: .7, back: 2500 }, (n) => ({
      rule: `Techniques strike harder the nearer a foe is to death, up to ${pct(n.max)}, and a kill gives your techniques back sooner.`,
      cut: '', tech: 'Harder the less health the foe has left.' })),
  },
  'oath-12': {
    ninja: make('Open Vein', 0.85, { max: .5, drink: .12 }, (n) => ({
      rule: `The more health you have lost the harder you hit, up to ${pct(n.max)}. Below half, your cuts drink deep.`,
      cut: 'Harder the more you are hurt; drinks deep below half health.', tech: 'Harder the more you are hurt.' })),
    sorcerer: make('Blood Price', 0.51, { cost: .05, mul: 1.25, back: .05, ms: 8000 }, (n) => ({
      rule: `Techniques cost a little of your own blood and strike ${pct(n.mul - 1)} harder. Hit the same foe again and it is paid back.`,
      cut: '', tech: 'Costs a little blood; paid back on a foe already bled.' }), ['Bled', 1]),
  },
  'oath-13': {
    ninja: make('Phantom Blade', 0.91, { cuts: 3, share: .85 }, () => ({
      rule: 'After a technique a phantom repeats your next three cuts. Technique, three cuts, technique.',
      cut: 'Repeated by a phantom after a technique.', tech: 'Calls a phantom for your next three cuts.' }), ['Phantom', 3]),
    sorcerer: make('Encore', 0.57, { share: .38, ms: 8000 }, () => ({
      rule: 'Cast a different technique and the one before it strikes again. Never play the same note twice.',
      cut: '', tech: 'Repeats the last technique, if it was another.' }), ['Encore', 1]),
  },
  'oath-14': {
    ninja: make('Borrowed Seconds', 1.04, { ms: 420 }, () => ({
      rule: 'Every cut that lands winds your techniques forward. Stay on them and nothing stays spent for long.',
      cut: 'Brings every technique back a little sooner.', tech: '' })),
    sorcerer: make('Again', 0.5, { sec: 3, share: .36, least: 2.5, most: 4 }, (n) => ({
      rule: `Every technique strikes a second time, ${n.sec} seconds later, where it landed. Hold them there.`,
      cut: '', tech: 'Strikes the same place again three seconds later.' })),
  },
  'oath-15': {
    ninja: make('Heat', 0.99, { max: 5, each: .07, mul: 1.6, ms: 9000 }, (n) => ({
      rule: `Techniques heat your blade and your cuts bite harder; at full heat the next technique vents it all, ${pct(n.mul - 1)} harder.`,
      cut: 'Harder the hotter your blade.', tech: 'Heats your blade, or vents it at full heat.' }), ['Heat', 5]),
    sorcerer: make('Spotter', 0.43, { every: 1, sec: 6, hit: 6 }, (n) => ({
      rule: `A small machine at your shoulder fires for ${n.sec} seconds at whatever your techniques last struck. Point it well.`,
      cut: '', tech: 'Points your machine at whoever it strikes.' })),
  },
});

export const identityOf = (oath, cls) => IDENTITY[oath]?.[cls] ?? null;
