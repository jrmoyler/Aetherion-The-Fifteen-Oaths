// Oath Ultimates: thirty charged techniques, one for each Oath and discipline.
//
// These are not hotbar abilities. Slot 5 of the hotbar keeps whatever signature technique the player put
// there; an Oath Ultimate is a separate action, paid for with a charge meter that fills from fighting
// (shared/sim/ultimates.js), and fired with its own message {t:'ult'}. That keeps the campaign's slot
// budgets and every saved loadout exactly as they were.
//
// This file is data. Each entry has the same `id / name / element / school / kind / shape` fields as a
// catalogue entry, so shared/ability-elements.js, tooltips and filters read it without a special case.
// `mech` names the rule set in shared/sim/ultimates.js and `n` holds every number that rule set uses,
// as multiples of ULT_UNIT where it is damage. `perform` is the hero clip sequence, `camera` the beats the
// client asks the camera for, `telegraph` what everyone else is shown before it lands.
//
// Voice: AETHERION_CANON/04_OATH_DOSSIERS, section 15 of each dossier. Every design keeps that dossier's
// limits: finite footprints, no permanent terrain, no unlimited healing, control that ends.

/** Base damage of the hotbar's sixth slot (tools/generate-mmo-abilities.mjs). Ultimate numbers are multiples of it. */
export const ULT_UNIT = 95;
/** A full meter. */
export const ULT_CHARGE_MAX = 100;
/** Level at which the Oath Ultimate opens; one cleared rift, or the road to the opening chapter's last battle, opens it early. */
export const ULT_UNLOCK_LEVEL = 3;
/** The step of an Oath's chain that sends a hero against the lair boss: nobody fights it without their ultimate. */
export const ULT_UNLOCK_STEP = 7;

const def = (oath, cls, element, school, name, mech, d) => Object.freeze({
  id: `ultimate/${oath}-${cls}`, oath, cls, name, element, school, kind: 'ultimate', mech,
  windup: 0.6, range: 0, radius: 0, ...d,
  n: Object.freeze(d.n ?? {}), perform: Object.freeze(d.perform ?? []), camera: Object.freeze(d.camera ?? []),
  telegraph: Object.freeze(d.telegraph ?? { shape: 'self' }),
});

// shape: how it is aimed. 'self' needs nothing, 'zone' a ground point, 'line' a direction, 'target' an enemy.
// input: what a second press does while it runs (null when nothing): 'steer' is fed by aim updates instead.
export const ULTIMATES = Object.freeze([
  // ------------------------------------------------------------------ 01 Kiln Oath · fire
  def('oath-01', 'ninja', 'fire', 'fire', 'Tempering Run', 'dashes', {
    shape: 'line', range: 9, windup: 0.35, duration: 2.1, input: 'steer',
    tagline: 'Three passes through the work, then the quench.',
    lore: 'A Kiln smith does not strike once. The blade goes through the heat three times and every pass leaves a seam; the quench decides what the seams were worth.',
    hook: 'Each dash follows your aim at the moment it starts. Cross your own seams over an enemy: a target under two seams takes the quench half again as hard.',
    counter: 'The seams glow for a full second before the quench. Step off them.',
    n: { dashes: 3, length: 9, gap: 0.42, width: 1.7, pass: 0.5, quenchDelay: 0.65, quench: 1.0, crossed: 1.5, seamRadius: 1.9 },
    telegraph: { shape: 'line', length: 9, width: 1.7 },
    perform: [[0, 'dash_strike'], [0.42, 'dash_strike'], [0.84, 'dash_strike'], [1.5, 'heavy_slam']],
    camera: [[0, 'kick', 0.5], [0.42, 'kick', 0.5], [0.84, 'kick', 0.6], [1.5, 'shake', 0.9]],
  }),
  def('oath-01', 'sorcerer', 'fire', 'fire', 'Cindervault Unsealed', 'caldera', {
    shape: 'zone', range: 22, radius: 7, windup: 0.9, duration: 8.6,
    tagline: 'Open the caldera. Leave a causeway.',
    lore: 'Cindervault stands on a rim that once was a throat of fire. The vault-wardens can ask it to speak one more time, on the condition that what cools afterward is of use to someone.',
    hook: 'It lands 2.6 s after you place it. Enemies that are slowed, rooted or stunned when it erupts take a quarter more, so place it under control, not instead of it.',
    counter: 'The ground bulges and the ring fills for 2.6 s. The cooled causeway that follows shields the caster’s allies, not you.',
    n: { fuse: 2.6, eruption: 2.3, pinned: 1.25, field: 6, burn: 0.16, ward: 0.06 },
    telegraph: { shape: 'circle', radius: 7, fuse: 2.6 },
    perform: [[0, 'cast_channel'], [0.9, 'cast_aoe'], [3.2, 'victory']],
    camera: [[0.9, 'kick', 0.4], [3.5, 'shake', 1.0], [3.5, 'kick', 0.9]],
  }),

  // ------------------------------------------------------------------ 02 Rime Archive · frost
  def('oath-02', 'ninja', 'frost', 'frost', 'Winter Keeps the Count', 'rimestance', {
    shape: 'self', windup: 0.4, duration: 10,
    tagline: 'Every cut is entered. The fourth is the verdict.',
    lore: 'The Archive’s blades are filing instruments. Nothing they touch is lost; it is counted, and the count is eventually read back.',
    hook: 'For ten seconds every basic attack throws a crescent of rime. Four entries on one enemy freeze it and shatter the record. Spread the count or stack it: your choice of target is the whole ultimate.',
    counter: 'The count shows above the target. A frozen enemy cannot be frozen again for a few seconds.',
    n: { crescent: 0.17, reach: 6.5, arc: 0.5, entries: 4, verdict: 0.5, freeze: 1.4, brittle: 0.2 },
    perform: [[0, 'cast_buff']],
    camera: [[0, 'kick', 0.4]],
  }),
  def('oath-02', 'sorcerer', 'frost', 'frost', 'The Sealed Stacks', 'cage', {
    shape: 'zone', range: 20, radius: 9, windup: 0.8, duration: 6.4,
    tagline: 'Shelve them. Read them later.',
    lore: 'A reading room of ice rises around the page that must not leave. The archivists argue about whether this is preservation or theft. Then they close the door.',
    hook: 'A ring of shelves holds ordinary enemies inside for six seconds and wards allies who stand in it. Everything still inside when the stacks fall is frozen: the longer you keep them shelved, the more of them pay.',
    counter: 'The walls are visible from the first frame and fall on a timer. Bosses walk through them.',
    n: { hold: 6, chill: 0.5, tick: 0.5, frostbite: 0.14, ward: 0.05, collapse: 1.4, freeze: 1.5 },
    telegraph: { shape: 'ring', radius: 9 },
    perform: [[0, 'cast_channel'], [0.8, 'cast_aoe'], [6.6, 'heavy_slam']],
    camera: [[0.8, 'shake', 0.5], [6.8, 'shake', 0.9], [6.8, 'kick', 0.6]],
  }),

  // ------------------------------------------------------------------ 03 Storm Relay · storm
  def('oath-03', 'ninja', 'storm', 'storm', 'Relay Break', 'chain', {
    shape: 'target', range: 16, windup: 0.3, duration: 1.4,
    tagline: 'One message. Every station.',
    lore: 'A Relay runner carries the charge between towers on foot when the lines are down. The trick, they say, is that you never stop at a tower. You arrive already leaving.',
    hook: 'You become the arc: up to six jumps, each one a quarter stronger than the last, and you finish standing where the last one landed. The route is the nearest unvisited enemy within nine metres, so the order you find them in is yours to arrange.',
    counter: 'A relay with one station is three jumps, each weaker. Spread out and it has nowhere to go.',
    n: { jumps: 6, hop: 9, beat: 0.17, strike: 0.75, growth: 0.12, lone: 3, again: 0.7 },
    telegraph: { shape: 'target', range: 16 },
    perform: [[0, 'dash_strike'], [1.1, 'attack_4']],
    camera: [[0, 'kick', 0.7], [1.1, 'shake', 0.7]],
  }),
  def('oath-03', 'sorcerer', 'storm', 'storm', 'Answering Sky', 'beam', {
    shape: 'zone', range: 22, radius: 2.6, windup: 0.7, duration: 4.2, input: 'steer',
    tagline: 'Ask. Then hold the line open.',
    lore: 'A message has value only if someone can answer. The Relay’s oldest working is a question put to the sky with both hands, and held open for as long as the caster can stand to listen.',
    hook: 'A column of lightning that walks after your aim at eight metres a second for four seconds. Hold still to hold the line: three metres of movement closes it. Soaked enemies fork the column to their neighbours.',
    counter: 'It moves slower than a run. The caster cannot move, and stunning them ends it.',
    n: { hold: 4, speed: 8, tick: 0.25, bolt: 0.17, fork: 0.5, forkReach: 6, leash: 3 },
    telegraph: { shape: 'circle', radius: 2.6 },
    perform: [[0, 'cast_channel'], [4.2, 'cast_release']],
    camera: [[0.7, 'shake', 0.5], [0.7, 'kick', 0.5]],
  }),

  // ------------------------------------------------------------------ 04 Tidal Covenant · water
  def('oath-04', 'ninja', 'water', 'water', 'Undertow', 'undertow', {
    shape: 'line', range: 14, windup: 0.35, duration: 1.3,
    tagline: 'What the current takes, it delivers.',
    lore: 'Covenant ferrymen say water is received, used and passed onward. Their fighters apply the rule to people.',
    hook: 'A fourteen-metre rip that carries every ordinary enemy it crosses to its far end, then breaks over them. Aim it at your party, at a cliff of crystal, at another ultimate. You choose where the fight happens next. It cannot carry a boss, so it breaks over the boss instead.',
    counter: 'A lane of white water shows the path. Bosses are struck but not carried.',
    n: { length: 14, width: 2.5, drag: 8, pass: 0.7, breakDelay: 0.55, breaker: 1.35, breakRadius: 5 },
    telegraph: { shape: 'line', length: 14, width: 2.5 },
    perform: [[0, 'dash_strike'], [0.6, 'heavy_slam']],
    camera: [[0, 'kick', 0.8], [0.9, 'shake', 0.8]],
  }),
  def('oath-04', 'sorcerer', 'water', 'water', 'What the Tide Returns', 'rescue', {
    shape: 'self', radius: 16, windup: 0.7, duration: 1.6,
    tagline: 'Nobody is owed to the sea today.',
    lore: 'The Covenant’s first clause is that what the tide took by accident it must give back. A tide-speaker can invoke the clause once, loudly.',
    hook: 'One wave through the whole party: a third of everyone’s health, every poison, burn and chain washed off, and a breath of safety for anyone under thirty percent. It is the only ultimate that is strongest when things have already gone wrong. Hold it for that.',
    counter: 'It heals what is alive. It does not raise the fallen, and it washes enemies only eight metres back.',
    n: { mend: 0.33, ward: 0.12, wardTime: 6, brink: 0.3, breath: 1.5, wash: 0.7, washRadius: 8, shove: 6 },
    telegraph: { shape: 'circle', radius: 16 },
    perform: [[0, 'cast_channel'], [0.7, 'cast_buff'], [1.3, 'victory']],
    camera: [[0.7, 'kick', 0.5], [0.9, 'shake', 0.4]],
  }),

  // ------------------------------------------------------------------ 05 Fault Choir · earth, crystal
  def('oath-05', 'ninja', 'earth', 'earth', 'Faultline Verdict', 'fault', {
    shape: 'line', range: 22, windup: 0.5, duration: 6.4,
    tagline: 'The ground was always going to move here.',
    lore: 'The Choir teaches that a structure survives by admitting movement. Their duellists find the place where the ground has been holding its breath, and give it permission.',
    hook: 'A fault opens along twenty-two metres after a short breath, throws what stands on it and leaves a hedge of crystal for five seconds. Cut a fight in half with it: the hedge keeps wounding what crosses.',
    counter: 'A hairline crack runs the full length 0.7 s before it opens.',
    n: { fuse: 0.7, length: 22, width: 1.7, heave: 1.9, stun: 1.2, hedge: 5, hedgeTick: 0.14, hedgeWidth: 2 },
    telegraph: { shape: 'line', length: 22, width: 1.7, fuse: 0.7 },
    perform: [[0, 'heavy_slam']],
    camera: [[0.5, 'kick', 0.4], [1.2, 'shake', 1.0]],
  }),
  def('oath-05', 'sorcerer', 'earth', 'crystal', 'The Choir Stands', 'colossus', {
    shape: 'zone', range: 14, radius: 5, windup: 0.9, duration: 16,
    tagline: 'A promise should bear weight.',
    lore: 'Every keystone in Keystone Hall has a singer assigned to it. When all of them hold one note the stone remembers that it used to stand up by itself.',
    hook: 'A colossus of fault-crystal stands for sixteen seconds, draws ordinary enemies onto itself and brings both fists down every 2.6 s. It is a second front line: fight beside it and its slams root what you are hitting.',
    counter: 'Each slam is a visible raise of both arms. Kill it, or walk away: it does not chase far.',
    n: { stand: 16, health: 1.6, strike: 0.15, slamEvery: 2.6, slam: 0.4, slamRadius: 5, root: 1.2, taunt: 9, arrival: 0.7 },
    telegraph: { shape: 'circle', radius: 5 },
    perform: [[0, 'cast_channel'], [0.9, 'heavy_slam']],
    camera: [[0.9, 'shake', 0.9], [0.9, 'kick', 0.6]],
  }),

  // ------------------------------------------------------------------ 06 Reed Resonance · wind, sound
  def('oath-06', 'ninja', 'wind', 'wind', 'Fourfold Cadence', 'cadence', {
    shape: 'self', radius: 5.5, windup: 0.3, duration: 3.4, input: 'beat',
    tagline: 'Four bars. Play them or waste them.',
    lore: 'Reed fighters are trained as musicians first. The form has four bars and a rest, and the masters can tell from across a valley who rushed the third.',
    hook: 'Four ring-cuts fall on a strict beat while you keep moving. Press the ultimate again on each beat (the ring flashes) and that bar hits forty percent harder and staggers. Land all four and a fifth bar you did not have to play finishes the phrase.',
    counter: 'The beat is audible and visible to everyone. Stay outside five metres on the count.',
    n: { bars: 4, beat: 0.55, window: 0.15, bar: 0.5, trueBar: 1.4, crescendo: 1.25, crescendoRadius: 8.5 },
    telegraph: { shape: 'circle', radius: 5.5 },
    perform: [[0, 'attack_2'], [0.55, 'attack_3'], [1.1, 'attack_2'], [1.65, 'attack_4'], [2.2, 'attack_3'], [2.75, 'heavy_slam']],
    camera: [[0.55, 'kick', 0.3], [1.1, 'kick', 0.3], [1.65, 'kick', 0.3], [2.2, 'kick', 0.4]],
  }),
  def('oath-06', 'sorcerer', 'wind', 'sound', 'Standing Wave', 'wave', {
    shape: 'zone', range: 20, radius: 10, windup: 0.7, duration: 2.6,
    tagline: 'Three breaths out. One in.',
    lore: 'A chorus owns no singer, the Reed say, but a note held by enough of them owns the room. Three swells push the room apart and the rest pulls it back together.',
    hook: 'Three rings throw ordinary enemies outward, then the rest drags them all back to the centre and silences them. Whoever was at the edge travels furthest: it is a regroup for your enemies, on your terms.',
    counter: 'The rings are slow enough to count. Bosses are struck, not moved.',
    n: { swells: 3, every: 0.5, swell: 0.45, shove: 3, rest: 1.05, restHit: 1.0, pull: 7, silence: 0.9 },
    telegraph: { shape: 'circle', radius: 10 },
    perform: [[0, 'cast_channel'], [0.7, 'cast_aoe'], [2.2, 'cast_release']],
    camera: [[0.7, 'kick', 0.3], [1.2, 'kick', 0.3], [1.7, 'kick', 0.3], [2.4, 'shake', 0.9]],
  }),

  // ------------------------------------------------------------------ 07 Graft Sanctuary · nature
  def('oath-07', 'ninja', 'nature', 'nature', 'Graftwound', 'seeds', {
    shape: 'line', range: 9, windup: 0.35, duration: 3.2,
    tagline: 'Every wound is a place to plant.',
    lore: 'Sanctuary wardens graft living wood into what is broken. The knife-schools learned the same cut and a different patience.',
    hook: 'One sweep seeds up to six enemies. The grafts bloom 2.4 s later, rooting them and mending allies who stand close. Kill a seeded enemy early and its graft blooms at once and jumps to a neighbour: the right first kill sets off the whole bed.',
    counter: 'A seeded enemy carries a visible bud. Blooms are small: stand apart.',
    n: { reach: 9, arc: 0.64, marks: 6, cut: 0.35, grow: 2.4, bloom: 1.25, splash: 0.45, bloomRadius: 3.5, root: 1.6, mend: 0.08, mendRadius: 5, jump: 6 },
    telegraph: { shape: 'cone', length: 9, arc: 100 },
    perform: [[0, 'attack_4'], [2.6, 'cast_release']],
    camera: [[0, 'kick', 0.4], [2.75, 'shake', 0.6]],
  }),
  def('oath-07', 'sorcerer', 'nature', 'nature', 'Sanctuary Entire', 'grove', {
    shape: 'self', radius: 10, windup: 0.9, duration: 10.6,
    tagline: 'For ten breaths, this ground is ours.',
    lore: 'The Sanctuary’s boundary stones are not walls. They mark where the forest has agreed to be on your side.',
    hook: 'A grove rises where you stand: allies inside mend three percent a second, enemies are rooted once on entering and pricked while they stay. It does not move. Choosing the ground is the skill, and leaving it gives everything back.',
    counter: 'The root holds once per enemy. The grove is ten metres and ten seconds: wait outside it.',
    n: { stand: 10, mend: 0.03, thorn: 0.12, root: 1.5, bloomMend: 0.12, bloom: 0.8 },
    telegraph: { shape: 'circle', radius: 10 },
    perform: [[0, 'cast_channel'], [0.9, 'cast_buff'], [10.4, 'cast_release']],
    camera: [[0.9, 'kick', 0.4], [10.6, 'shake', 0.5]],
  }),

  // ------------------------------------------------------------------ 08 Bitterglass Guild · poison
  def('oath-08', 'ninja', 'poison', 'poison', 'Assay', 'assay', {
    shape: 'line', range: 8, windup: 0.35, duration: 1.2,
    tagline: 'Tested. Found wanting.',
    lore: 'The Guild holds that a substance is neither good nor evil until it is tested. An assayer’s vial tests everything already in the blood at once.',
    hook: 'A fan of glass that envenoms, then calls every burn, bleed and poison already on each enemy due in one instant, at a quarter over. Alone it is modest. After your party has been stacking afflictions it is the hardest single hit in the game.',
    counter: 'It reads what is on you. Cleanse first and the assay finds nothing.',
    n: { reach: 8, arc: 0.6, vial: 0.6, stacks: 3, venom: 0.05, due: 1.25, cap: 2.4, delay: 0.45 },
    telegraph: { shape: 'cone', length: 8, arc: 106 },
    perform: [[0, 'cast_projectile'], [0.45, 'attack_4']],
    camera: [[0, 'kick', 0.4], [0.45, 'shake', 0.7]],
  }),
  def('oath-08', 'sorcerer', 'poison', 'poison', 'Distillation Column', 'column', {
    shape: 'line', range: 16, radius: 5, windup: 0.8, duration: 6.8,
    tagline: 'It rises. It separates. It moves on.',
    lore: 'A Bitterglass still does not hurry. The fraction you want comes off when it is ready, and the apprentices learn to stand upwind.',
    hook: 'A wall of vapour walks sixteen metres down your aim over six seconds, stacking venom on everything it passes. Whatever dies inside feeds it: the column widens and lasts longer. Aim it down the corridor the fight is about to move through.',
    counter: 'It moves at a walk in a straight line. Go around, or go through quickly.',
    n: { walk: 6, speed: 2.6, tick: 0.5, vapour: 0.3, grow: 0.5, maxRadius: 8, extend: 0.5 },
    telegraph: { shape: 'line', length: 16, width: 10 },
    perform: [[0, 'cast_channel'], [0.8, 'cast_projectile']],
    camera: [[0.8, 'kick', 0.4]],
  }),

  // ------------------------------------------------------------------ 09 Oath of Daybreak · light, holy
  def('oath-09', 'ninja', 'light', 'holy', 'Vow at First Light', 'vow', {
    shape: 'self', radius: 14, windup: 0.4, duration: 6.4,
    tagline: 'Strike them and answer to me.',
    lore: 'Daybreak’s wardens swear at dawn, aloud, with the people they guard listening, so that the protected can hold them to it.',
    hook: 'Every ally within fourteen metres is sworn for six seconds: shielded now, and every blow that lands on them is answered by a lance from you, up to eight times. Cast it as the enemy commits: the more they swing, the more it costs them.',
    counter: 'Each attacker is answered at most once every half second. Stop hitting the sworn and the vow is only a shield.',
    n: { sworn: 6, ward: 0.18, answer: 0.48, answers: 8, perAttacker: 0.5, opening: 0.7 },
    telegraph: { shape: 'circle', radius: 14 },
    perform: [[0, 'cast_buff']],
    camera: [[0, 'kick', 0.5]],
  }),
  def('oath-09', 'sorcerer', 'light', 'light', 'Meridian', 'meridian', {
    shape: 'line', range: 20, windup: 0.8, duration: 2.4,
    tagline: 'Noon arrives all at once.',
    lore: 'The Daybreak calendar marks one instant a day when no shadow in the realm points anywhere. Their sorcerers borrow it.',
    hook: 'A blade of noon sweeps a hundred and twenty degrees in front of you over two seconds. It burns and exposes each enemy once and mends each ally once. Face it so the sweep ends on your wounded: the last thing it touches is the freshest heal and the freshest exposure.',
    counter: 'The sweep always runs left to right at a fixed pace. Cross behind it.',
    n: { length: 20, arc: 2.1, sweep: 2.0, steps: 12, width: 1.6, noon: 1.9, expose: 5, mend: 0.14 },
    telegraph: { shape: 'cone', length: 20, arc: 120 },
    perform: [[0, 'cast_channel'], [0.8, 'cast_aoe']],
    camera: [[0.8, 'kick', 0.5], [2.8, 'shake', 0.5]],
  }),

  // ------------------------------------------------------------------ 10 Tidal Observatory · cosmic, gravity
  def('oath-10', 'ninja', 'cosmic', 'gravity', 'Perigee', 'well', {
    shape: 'zone', range: 16, radius: 8, windup: 0.45, duration: 3.4,
    tagline: 'Closest approach.',
    lore: 'The Observatory’s field agents carry a plumb-weight cut from a fallen star. It still knows which way down was.',
    hook: 'A thrown anchor opens a well that drags ordinary enemies inward for 2.6 s, then closes. The collapse hits eight percent harder for each body it caught, up to six. Throw it into a scattered pack and let it do the gathering for someone else’s ultimate.',
    counter: 'The pull is a brisk walk. Bosses are not moved; the collapse still lands on them.',
    n: { hold: 2.6, pull: 4.5, tick: 0.4, tide: 0.13, collapse: 1.4, perBody: 0.08, bodies: 6, slow: 2.5 },
    telegraph: { shape: 'circle', radius: 8, fuse: 2.6 },
    perform: [[0, 'cast_projectile'], [3.0, 'heavy_slam']],
    camera: [[0, 'kick', 0.4], [3.05, 'shake', 1.0], [3.05, 'kick', 0.7]],
  }),
  def('oath-10', 'sorcerer', 'cosmic', 'cosmic', 'Predicted Impact', 'meteor', {
    shape: 'zone', range: 26, radius: 6.5, windup: 0.8, duration: 7.2, input: 'steer',
    tagline: 'The model said here. The model is rarely wrong.',
    lore: 'Observatory calculators publish the fall of every stone a season ahead. A sorcerer may revise one prediction, once, while it is still in the air.',
    hook: 'The reticle follows your aim for 1.6 s, then locks, and the stone arrives 1.2 s after that. The inner two metres take three units; the rest take under two. Lead a moving target and the eye of it is yours.',
    counter: 'Once the reticle locks it does not move again. You have 1.2 s.',
    n: { steer: 1.6, speed: 9, fall: 1.2, eye: 2.2, eyeHit: 3.1, rim: 1.8, crater: 4, slow: 0.3 },
    telegraph: { shape: 'circle', radius: 6.5, fuse: 2.8 },
    perform: [[0, 'cast_channel'], [2.4, 'cast_aoe']],
    camera: [[3.6, 'shake', 1.0], [3.6, 'kick', 1.0]],
  }),

  // ------------------------------------------------------------------ 11 The Missing Court · shadow, void
  def('oath-11', 'ninja', 'shadow', 'shadow', 'No Witnesses', 'execute', {
    shape: 'self', radius: 14, windup: 0.3, duration: 1.8,
    tagline: 'The record will show nobody was here.',
    lore: 'The Court keeps a list of things that did not happen. Its knives are how the list is kept accurate.',
    hook: 'Four steps, each behind the weakest enemy you have visited least. An ordinary enemy under a fifth of its health is removed outright, and every removal adds another step, up to seven. Count health bars before you press: started at the right moment it clears the room.',
    counter: 'It goes weakest first, always. Bosses cannot be removed, only cut deeper below a fifth.',
    n: { steps: 4, most: 7, beat: 0.22, cut: 0.85, threshold: 0.2, bossBonus: 1.6, veil: 1.0 },
    telegraph: { shape: 'circle', radius: 14 },
    perform: [[0, 'dash_strike'], [0.44, 'attack_3'], [0.88, 'attack_4']],
    camera: [[0, 'kick', 0.6], [0.44, 'kick', 0.4], [0.88, 'kick', 0.5]],
  }),
  def('oath-11', 'sorcerer', 'shadow', 'void', 'The Court Adjourns', 'adjourn', {
    shape: 'zone', range: 20, radius: 9, windup: 0.8, duration: 6.6,
    tagline: 'Proceedings will resume. Sentences will be read.',
    lore: 'When the Missing Court rises, the lamps go out and nobody inside can swear afterwards to what they saw. The clerks, however, were writing.',
    hook: 'Six seconds of dark that blunts and slows every enemy inside. When the lamps return each of them is handed forty percent of the damage it took in the dark. It makes a burst window, then doubles it: bring your party’s cooldowns to it.',
    counter: 'Leaving the dark ends the tally for you. The sentence is capped.',
    n: { session: 6, weaken: 0.3, slow: 0.25, expose: 0.12, sentence: 0.4, cap: 1.7, gavel: 1.0 },
    telegraph: { shape: 'circle', radius: 9 },
    perform: [[0, 'cast_channel'], [0.8, 'cast_aoe'], [6.6, 'cast_release']],
    camera: [[0.8, 'kick', 0.4], [6.85, 'shake', 0.9]],
  }),

  // ------------------------------------------------------------------ 12 Sanguine Covenant · blood
  def('oath-12', 'ninja', 'blood', 'blood', 'Debt Called Due', 'ledger', {
    shape: 'target', range: 14, windup: 0.3, duration: 6.4,
    tagline: 'I paid first. Now you.',
    lore: 'A Sanguine pact is entered by the one who offers, in their own blood, before the other party has agreed to anything. That is what makes it binding.',
    hook: 'You pay a quarter of your current health to open an account on one enemy. Six seconds later it is charged fifty-five percent of everything you did to it in that time. If it dies with the account open, your payment comes back with interest. Pick the target you can actually finish.',
    counter: 'The mark is visible. Six seconds of not being hit by that one fighter and the debt is small.',
    n: { stake: 0.25, open: 0.9, term: 6, rate: 0.55, cap: 2.9, refund: 0.2 },
    telegraph: { shape: 'target', range: 14 },
    perform: [[0, 'cast_buff'], [0.3, 'dash_strike'], [6.3, 'attack_4']],
    camera: [[0.3, 'kick', 0.6], [6.4, 'shake', 0.9]],
  }),
  def('oath-12', 'sorcerer', 'blood', 'blood', 'Open Covenant', 'veins', {
    shape: 'self', radius: 12, windup: 0.6, duration: 10.4,
    tagline: 'A gift matters because it can be refused.',
    lore: 'The oldest Sanguine rite has no victim. The speaker opens their own account to the room and anyone who wishes may draw on it.',
    hook: 'For ten seconds you bleed two and a half percent a second and thirty percent of every hit you land mends the whole party. When it closes, a nova pays out in proportion to what you gave. You may end it early by pressing again: the nova is smaller, and you are alive.',
    counter: 'The speaker is hurting themselves. Pressure them and they must close it early.',
    n: { open: 10, drain: 0.025, floor: 0.1, share: 0.3, sharePerSecond: 0.08, nova: 0.9, gift: 1.6, giftAt: 0.22, novaRadius: 8 },
    telegraph: { shape: 'circle', radius: 12 },
    input: 'close',
    perform: [[0, 'cast_buff'], [10.2, 'cast_aoe']],
    camera: [[0, 'kick', 0.4], [10.4, 'shake', 0.9]],
  }),

  // ------------------------------------------------------------------ 13 Folded Theatre · arcane, illusion
  def('oath-13', 'ninja', 'arcane', 'illusion', 'Understudies', 'understudies', {
    shape: 'self', windup: 0.35, duration: 8.4,
    tagline: 'Everyone knows the part.',
    lore: 'No Folded Theatre production has ever been cancelled for want of a lead. Three people in the wings have always learned the role, and they are always a half-beat behind.',
    hook: 'Three understudies shadow you for eight seconds. Every hit you land is repeated twice, a half-beat late, at a fifth of its strength. They copy what you do: a slow heavy rotation gives them little, a fast one gives them a great deal.',
    counter: 'The understudies stand where the caster stood. Their strikes always arrive late and can be walked out of when the lead is out of reach.',
    n: { run: 8, echoes: 2, late: 0.28, share: 0.2, cap: 3.2, expose: 3 },
    perform: [[0, 'cast_buff']],
    camera: [[0, 'kick', 0.4]],
  }),
  def('oath-13', 'sorcerer', 'arcane', 'arcane', 'The Fourth Wall', 'mirror', {
    shape: 'self', radius: 7, windup: 0.4, duration: 4.5,
    tagline: 'Applaud, and it comes back to you.',
    lore: 'The audience is safe because of a wall nobody can see. The Theatre can put that wall anywhere, and decide which side the audience is on.',
    hook: 'A dome wards every ally inside for four seconds and keeps what it absorbs. When it folds, everything it took is thrown back, plus a fifth. Raise it empty and it is a small ward. Raise it one beat before the boss’s slam and it is the slam, returned.',
    counter: 'It returns only what was thrown at it. Stop attacking the dome and it folds with nothing to give.',
    n: { stand: 4, ward: 0.35, base: 0.7, returned: 1.2, cap: 2.6, foldRadius: 9 },
    telegraph: { shape: 'circle', radius: 7 },
    perform: [[0, 'cast_buff'], [4.1, 'cast_aoe']],
    camera: [[0, 'kick', 0.4], [4.4, 'shake', 0.9], [4.4, 'kick', 0.7]],
  }),

  // ------------------------------------------------------------------ 14 Escapement Road · time, motion
  def('oath-14', 'ninja', 'time', 'motion', 'Borrowed Second', 'overclock', {
    shape: 'self', radius: 5, windup: 0.25, duration: 8.2,
    tagline: 'Spend it now. The Road collects later.',
    lore: 'Road couriers are allowed to borrow against the journey’s end. The clerks who keep those accounts have never forgiven a debt.',
    hook: 'A cut that opens six seconds in which your cooldowns run three times as fast and you move like the hands of a clock. Then the debt: two seconds slowed. Nothing else in the game rewards knowing your own rotation this much.',
    counter: 'When the six seconds end the courier is slow and has nothing left. That is your window.',
    n: { cut: 1.0, reach: 5, borrowed: 6, rate: 3, haste: 0.35, debt: 2, debtSlow: 0.3 },
    perform: [[0, 'dash_strike'], [0.3, 'cast_buff']],
    camera: [[0, 'kick', 0.7]],
  }),
  def('oath-14', 'sorcerer', 'time', 'time', 'As It Was', 'rewind', {
    shape: 'self', radius: 10, windup: 0.5, duration: 5.6, input: 'recall',
    tagline: 'Mark the moment. Come back to it.',
    lore: 'The Road allows second chances and is strict about their size. One place, a handful of people, five seconds. Nothing anyone else chose is undone.',
    hook: 'You set a mark on yourself and every ally within ten metres. Five seconds later, or sooner if you press again, everyone marked returns to where they stood, with whatever health they had then if it was more, and the place they left behind is struck. Mark before the dangerous thing, recall after it.',
    counter: 'The mark is a visible clock on the ground. Whoever returns, returns exactly there.',
    n: { span: 5, earliest: 1, echo: 1.6, echoRadius: 10, slow: 3, leash: 60 },
    telegraph: { shape: 'circle', radius: 10 },
    perform: [[0, 'cast_buff'], [5.2, 'cast_release']],
    camera: [[0, 'kick', 0.3], [5.5, 'kick', 0.8]],
  }),

  // ------------------------------------------------------------------ 15 Impulse Foundry · tech, force
  def('oath-15', 'ninja', 'tech', 'force', 'Hammerfall Protocol', 'barrage', {
    shape: 'line', range: 15, radius: 3.6, windup: 0.4, duration: 2.4,
    tagline: 'Five strokes. The last one is the weld.',
    lore: 'The Foundry’s drop-hammers are rated in strokes per shift. A field crew can borrow one for exactly five.',
    hook: 'Five piston strikes walk down your aim a third of a second apart, sundering armour, and the fifth is half again as large. Each enemy takes later strokes at sixty percent, so one long line through many bodies beats five strokes on one.',
    counter: 'The strokes are evenly spaced in time and distance. Step sideways once and you are out of all of them.',
    n: { strokes: 5, first: 3, spacing: 3, every: 0.33, stroke: 1.0, repeat: 0.6, weld: 1.6, stagger: 0.8 },
    telegraph: { shape: 'line', length: 15, width: 7.2 },
    perform: [[0, 'cast_aoe'], [1.3, 'heavy_slam']],
    camera: [[0.4, 'shake', 0.5], [0.73, 'shake', 0.5], [1.06, 'shake', 0.6], [1.39, 'shake', 0.6], [1.72, 'shake', 1.0]],
  }),
  def('oath-15', 'sorcerer', 'tech', 'tech', 'Railbreaker', 'rail', {
    shape: 'line', range: 30, windup: 0.3, duration: 3.6, input: 'release',
    tagline: 'Hold. Hold. Now.',
    lore: 'Foundry engineers keep a brass gauge on every capacitor, with a green band painted on by hand and a red one after it that nobody has had to repaint.',
    hook: 'It charges while you hold your nerve. Press again to fire: more charge, more damage, and a release inside the narrow green band overcharges it by a fifth. Wait past the band and it vents at sixty percent. One shot, thirty metres, through everything.',
    counter: 'The gauge is visible to everyone. Break line of fire before the green band.',
    n: { full: 2.2, green: 0.35, vent: 3.0, least: 0.25, shot: 3.3, overcharge: 1.2, vented: 0.6, length: 30, width: 1.4, pierce: 0.85, floor: 0.55 },
    telegraph: { shape: 'line', length: 30, width: 1.4 },
    perform: [[0, 'cast_channel']],
    camera: [],
  }),
]);

export const ULTIMATE_BY_ID = Object.freeze(Object.fromEntries(ULTIMATES.map((u) => [u.id, u])));
/** Oath id -> discipline -> ultimate id. The integrator's hook for kits and pickers. */
export const ULTIMATE_BY_KIT = Object.freeze(Object.fromEntries(
  [...new Set(ULTIMATES.map((u) => u.oath))].map((oath) => [oath, Object.freeze(Object.fromEntries(ULTIMATES.filter((u) => u.oath === oath).map((u) => [u.cls, u.id])))]),
));
/** The Oath Ultimate of a hero. */
export const ultimateFor = (oath, cls) => ULTIMATE_BY_ID[ULTIMATE_BY_KIT[oath]?.[cls]] ?? null;
export const isUltimateId = (id) => typeof id === 'string' && Object.hasOwn(ULTIMATE_BY_ID, id);
/** Look an id up in the ultimates first, then in whatever catalogue the caller has (ABILITY_BY_ID). */
export const abilityOrUltimate = (id, catalogue = null) => ULTIMATE_BY_ID[id] ?? catalogue?.[id] ?? null;

/** Metres from the hero within which an ultimate can find its first enemy. A second or two of walking is allowed for stances. */
export function ultimateReach(def) {
  const n = def.n;
  switch (def.mech) {
    case 'dashes': return n.length * n.dashes;
    case 'undertow': return n.length + n.breakRadius;
    case 'column': return 3 + n.speed * n.walk + def.radius;
    case 'barrage': return n.first + n.spacing * (n.strokes - 1) + def.radius;
    case 'rimestance': return n.reach + 6;
    case 'cadence': return n.crescendoRadius;
    case 'vow': return 9; // it answers blows: somebody has to be near enough to swing
    case 'rescue': return n.washRadius;
    case 'veins': return n.novaRadius + 6;
    case 'understudies': return 14;
    case 'overclock': return n.reach;
    case 'mirror': return n.foldRadius;
    case 'rewind': return n.echoRadius;
    default: return (def.shape === 'zone' ? def.range : 0) + (n.length ?? n.reach ?? def.radius) || def.range;
  }
}
/** These also mend or guard people, so they may be spent on a wounded friend with no enemy near. */
export const MENDS = new Set(['rescue', 'grove', 'vow', 'mirror', 'veins', 'rewind']);

/** The most an ultimate's weighted blows come to on one boss, in ULT_UNITs. */
export const BOSS_WORTH = 8.5;
/** How much harder each ultimate's blows land on a boss, so that against one lone boss every hero's is worth a little over three
 *  of that hero's own signature. Measured, not guessed: after changing an ultimate or a hero's signature, run
 *  server/test/ultimates.test.js with ULT_REPORT=1 and move the weight by what it prints. */
export const BOSS_WEIGHT = Object.freeze({
  'ultimate/oath-01-ninja': 1.27, 'ultimate/oath-01-sorcerer': 1.33, 'ultimate/oath-02-ninja': 1, 'ultimate/oath-02-sorcerer': 1.45,
  'ultimate/oath-03-ninja': 2.05, 'ultimate/oath-03-sorcerer': 1.64, 'ultimate/oath-04-ninja': 2.69, 'ultimate/oath-04-sorcerer': 6.8,
  'ultimate/oath-05-ninja': 2.47, 'ultimate/oath-05-sorcerer': 1.76, 'ultimate/oath-06-ninja': 1, 'ultimate/oath-06-sorcerer': 1.72,
  'ultimate/oath-07-ninja': 3.5, 'ultimate/oath-07-sorcerer': 2.24, 'ultimate/oath-08-ninja': 2.57, 'ultimate/oath-08-sorcerer': 1.99,
  'ultimate/oath-09-ninja': 7.6, 'ultimate/oath-09-sorcerer': 3.2, 'ultimate/oath-10-ninja': 1.89, 'ultimate/oath-10-sorcerer': 1.94,
  'ultimate/oath-11-ninja': 1.15, 'ultimate/oath-11-sorcerer': 2.21, 'ultimate/oath-12-ninja': 2.47, 'ultimate/oath-12-sorcerer': 2.21,
  'ultimate/oath-13-ninja': 5.7, 'ultimate/oath-13-sorcerer': 4.95, 'ultimate/oath-14-ninja': 6.84, 'ultimate/oath-14-sorcerer': 1.93,
  'ultimate/oath-15-ninja': 2.61, 'ultimate/oath-15-sorcerer': 1.19,
});
