// Creature roster shared by the simulation (stats/AI), the client (model + tint) and the
// creature pipeline (tools/creatures/bosses). Model resolution on the client:
//   an Oath boss  /assets/creatures/bosses/<id>.glb  ->  any animal  /assets/creatures/<archetype>.glb
// One sculpted body serves every Oath that has the animal and is dyed with that creature's `tint` (creature/kinSkin.js).
// GLB contract: Y-up metres, faces +Z, origin at ground; clips idle, walk, run, attack, hit, death (+ roar);
// one material, `sculpt` for a boss painted as it is, `kin` for an animal to be dyed.

export const ARCHETYPES = {
  hound: { label: 'quadruped canine', height: 1.1, speed: 7.5, gait: 'quadruped' },
  boar: { label: 'heavy tusked quadruped', height: 1.3, speed: 6.2, gait: 'quadruped' },
  stag: { label: 'antlered grazer', height: 2.1, speed: 7.8, gait: 'quadruped' },
  raptor: { label: 'bipedal raptor', height: 1.9, speed: 8.0, gait: 'biped' },
  drake: { label: 'winged reptile', height: 2.6, speed: 6.5, gait: 'quadruped', flies: true },
  golem: { label: 'heavy stone/metal humanoid', height: 3.2, speed: 4.2, gait: 'biped' },
  wraith: { label: 'floating cloaked spirit', height: 2.4, speed: 5.4, gait: 'hover' },
  spider: { label: 'eight-legged skitterer', height: 1.2, speed: 7.0, gait: 'multi' },
  serpent: { label: 'coiling serpent', height: 1.4, speed: 5.8, gait: 'slither' },
  construct: { label: 'mechanical walker', height: 2.4, speed: 5.0, gait: 'biped' },
  treant: { label: 'root-and-bark behemoth', height: 3.6, speed: 3.8, gait: 'biped' },
  wisp: { label: 'floating elemental core', height: 1.6, speed: 6.0, gait: 'hover' },
};

const M = (id, name, archetype, oath, role, tint, extra = {}) => ({ id, name, archetype, oath, role, tint, ...extra });
// role: 'common' | 'veteran' | 'elite' | 'boss'
export const CREATURES = [
  M('ember-hound', 'Ember Hound', 'hound', 'oath-01', 'common', { body: '#2a2422', accent: '#9a4a2c', glow: '#ff6a1a' }),
  M('slag-golem', 'Slag Golem', 'golem', 'oath-01', 'veteran', { body: '#3a3634', accent: '#6b3a24', glow: '#ff6a1a' }),
  M('cinder-drake', 'Cinder Drake', 'drake', 'oath-01', 'elite', { body: '#2c1f1a', accent: '#9a4a2c', glow: '#ff7a2a' }),
  M('furnace-wyrm-vahl', 'The Furnace Witness', 'drake', 'oath-01', 'boss', { body: '#1c1a19', accent: '#b05a30', glow: '#ff8a3a' }, { scale: 2.4 }),

  M('rime-wolf', 'Rime Wolf', 'hound', 'oath-02', 'common', { body: '#d8dde2', accent: '#4a5058', glow: '#8fdcff' }),
  M('archive-wraith', 'Archive Wraith', 'wraith', 'oath-02', 'veteran', { body: '#2b2e33', accent: '#c9d3da', glow: '#8fdcff' }),
  M('frost-golem', 'Frost Golem', 'golem', 'oath-02', 'elite', { body: '#9fb8c8', accent: '#4a5058', glow: '#bfe8ff' }),
  M('glacier-librarian', 'The Unthawing Custodian', 'golem', 'oath-02', 'boss', { body: '#c8d8e4', accent: '#2b2e33', glow: '#8fdcff' }, { scale: 2.0 }),

  M('static-raptor', 'Static Raptor', 'raptor', 'oath-03', 'common', { body: '#2a3348', accent: '#b8743a', glow: '#b4a2ff' }),
  M('relay-construct', 'Relay Construct', 'construct', 'oath-03', 'veteran', { body: '#3c4048', accent: '#c58a4a', glow: '#b4a2ff' }),
  M('storm-wisp', 'Storm Wisp', 'wisp', 'oath-03', 'elite', { body: '#1e2a44', accent: '#c58a4a', glow: '#c8b8ff' }),
  M('thunderhead-colossus', 'The Unanswered Circuit', 'golem', 'oath-03', 'boss', { body: '#2c3240', accent: '#c58a4a', glow: '#c8b8ff' }, { scale: 2.2 }),

  M('reef-serpent', 'Reef Serpent', 'serpent', 'oath-04', 'common', { body: '#1d3352', accent: '#4fb6c9', glow: '#58d4ff' }),
  M('tideshell-skitterer', 'Tideshell Skitterer', 'spider', 'oath-04', 'veteran', { body: '#e9e1d2', accent: '#1d3352', glow: '#58d4ff' }),
  M('drowned-wraith', 'Drowned Wraith', 'wraith', 'oath-04', 'elite', { body: '#1a2a3a', accent: '#4fb6c9', glow: '#58d4ff' }),
  M('abyssal-maw', 'The Debt Leviathan', 'serpent', 'oath-04', 'boss', { body: '#14243a', accent: '#e9e1d2', glow: '#58d4ff' }, { scale: 2.6 }),

  M('shale-boar', 'Shale Boar', 'boar', 'oath-05', 'common', { body: '#4a4440', accent: '#c8a77a', glow: '#b07cff' }),
  M('canyon-raptor', 'Canyon Raptor', 'raptor', 'oath-05', 'veteran', { body: '#a58a68', accent: '#4a4440', glow: '#b07cff' }),
  M('amethyst-golem', 'Amethyst Golem', 'golem', 'oath-05', 'elite', { body: '#6e5a44', accent: '#9a5cd6', glow: '#b07cff' }),
  M('geode-titan', 'The Buried Adjudicator', 'golem', 'oath-05', 'boss', { body: '#4a4440', accent: '#9a5cd6', glow: '#c89cff' }, { scale: 2.3 }),

  M('reed-stag', 'Reed Stag', 'stag', 'oath-06', 'common', { body: '#c8b49a', accent: '#8a6a4a', glow: '#e8f2ff' }),
  M('echo-wisp', 'Echo Wisp', 'wisp', 'oath-06', 'veteran', { body: '#e6dccb', accent: '#c8402a', glow: '#e8f2ff' }),
  M('cliff-drake', 'Cliff Drake', 'drake', 'oath-06', 'elite', { body: '#9a8a74', accent: '#c8402a', glow: '#e8f2ff' }),
  M('hollow-chorus', 'The Perfect Chorus', 'wraith', 'oath-06', 'boss', { body: '#e6dccb', accent: '#c8402a', glow: '#ffffff' }, { scale: 2.0 }),

  M('thornback-boar', 'Thornback Boar', 'boar', 'oath-07', 'common', { body: '#4a3a28', accent: '#5f7a3a', glow: '#ffc04a' }),
  M('moss-stag', 'Moss Stag', 'stag', 'oath-07', 'veteran', { body: '#5a4a30', accent: '#5f7a3a', glow: '#ffc04a' }),
  M('root-treant', 'Root Treant', 'treant', 'oath-07', 'elite', { body: '#4a3a28', accent: '#5f7a3a', glow: '#ffc04a' }),
  M('elder-graft-behemoth', 'The Unending Orchard', 'treant', 'oath-07', 'boss', { body: '#3a2e20', accent: '#6f8a3a', glow: '#ffd060' }, { scale: 1.8 }),

  M('vat-spider', 'Vat Spider', 'spider', 'oath-08', 'common', { body: '#1e1c1a', accent: '#8a7440', glow: '#c4ff3a' }),
  M('bile-serpent', 'Bile Serpent', 'serpent', 'oath-08', 'veteran', { body: '#2a2a20', accent: '#8a7440', glow: '#c4ff3a' }),
  M('reagent-construct', 'Reagent Construct', 'construct', 'oath-08', 'elite', { body: '#4a4a40', accent: '#9a8048', glow: '#c4ff3a' }),
  M('mother-of-vials', 'The Patient Still', 'spider', 'oath-08', 'boss', { body: '#1e1c1a', accent: '#9a8048', glow: '#d4ff4a' }, { scale: 2.6 }),

  M('gilded-stag', 'Gilded Stag', 'stag', 'oath-09', 'common', { body: '#e8e2d6', accent: '#c8a050', glow: '#fff0b0' }),
  M('lumen-wisp', 'Lumen Wisp', 'wisp', 'oath-09', 'veteran', { body: '#ece4d2', accent: '#c8a050', glow: '#fff0b0' }),
  M('dawn-construct', 'Dawn Construct', 'construct', 'oath-09', 'elite', { body: '#e8e2d6', accent: '#c8a050', glow: '#fff0b0' }),
  M('seraph-last-light', 'The Unblinking Witness', 'wraith', 'oath-09', 'boss', { body: '#f4eee0', accent: '#d8b060', glow: '#fff6c8' }, { scale: 2.0 }),

  M('void-hound', 'Void Hound', 'hound', 'oath-10', 'common', { body: '#1c1f3a', accent: '#a8acb8', glow: '#9a7aff' }),
  M('star-wisp', 'Star Wisp', 'wisp', 'oath-10', 'veteran', { body: '#1c1f3a', accent: '#a8acb8', glow: '#9a7aff' }),
  M('orbit-golem', 'Orbit Golem', 'golem', 'oath-10', 'elite', { body: '#4a4c58', accent: '#8a5ad8', glow: '#9a7aff' }),
  M('gravemass', 'The Unmoored Atlas', 'golem', 'oath-10', 'boss', { body: '#2c2c30', accent: '#8a5ad8', glow: '#b09aff' }, { scale: 2.4 }),

  M('shade-hound', 'Shade Hound', 'hound', 'oath-11', 'common', { body: '#121214', accent: '#2e2e32', glow: '#a070ff' }),
  M('court-wraith', 'Court Wraith', 'wraith', 'oath-11', 'veteran', { body: '#121214', accent: '#a8a8b0', glow: '#a070ff' }),
  M('faceless-sentinel', 'Faceless Sentinel', 'golem', 'oath-11', 'elite', { body: '#2e2e32', accent: '#8a2a30', glow: '#a070ff' }),
  M('absent-magistrate', 'The Nameless Bailiff', 'wraith', 'oath-11', 'boss', { body: '#0c0c0e', accent: '#8a2a30', glow: '#b080ff' }, { scale: 2.2 }),

  M('blood-hound', 'Blood Hound', 'hound', 'oath-12', 'common', { body: '#4a1418', accent: '#5a5048', glow: '#ff2a3a' }),
  M('thorn-serpent', 'Thorn Serpent', 'serpent', 'oath-12', 'veteran', { body: '#6a1e24', accent: '#5a5048', glow: '#ff2a3a' }),
  M('covenant-drake', 'Covenant Drake', 'drake', 'oath-12', 'elite', { body: '#4a1418', accent: '#c8a060', glow: '#ff3a4a' }),
  M('crimson-rite', 'The First Creditor', 'drake', 'oath-12', 'boss', { body: '#3a0e12', accent: '#c8a060', glow: '#ff4a5a' }, { scale: 2.4 }),

  M('mirror-spider', 'Mirror Spider', 'spider', 'oath-13', 'common', { body: '#3a2a3e', accent: '#e8e0d4', glow: '#e070ff' }),
  M('masked-wraith', 'Masked Wraith', 'wraith', 'oath-13', 'veteran', { body: '#3a2a3e', accent: '#c8a050', glow: '#e070ff' }),
  M('folded-construct', 'Folded Construct', 'construct', 'oath-13', 'elite', { body: '#e0d8cc', accent: '#2a3450', glow: '#e070ff' }),
  M('the-unfolded', 'The Unfolded', 'construct', 'oath-13', 'boss', { body: '#e8e0d4', accent: '#3a2a3e', glow: '#f080ff' }, { scale: 2.3 }),

  M('clockwork-raptor', 'Clockwork Raptor', 'raptor', 'oath-14', 'common', { body: '#1e3a40', accent: '#a8844a', glow: '#ffd88a' }),
  M('pendulum-construct', 'Pendulum Construct', 'construct', 'oath-14', 'veteran', { body: '#8a8478', accent: '#b8904a', glow: '#ffd88a' }),
  M('hourglass-golem', 'Hourglass Golem', 'golem', 'oath-14', 'elite', { body: '#1e3a40', accent: '#b8904a', glow: '#ffd88a' }),
  M('escapement-engine', 'The Escapement Engine', 'construct', 'oath-14', 'boss', { body: '#1e3a40', accent: '#b8904a', glow: '#ffe0a0' }, { scale: 2.5 }),

  M('rail-hound', 'Rail Hound', 'hound', 'oath-15', 'common', { body: '#3a3c40', accent: '#f07a20', glow: '#ffa040' }),
  M('impulse-drone', 'Impulse Drone', 'wisp', 'oath-15', 'veteran', { body: '#24262a', accent: '#f07a20', glow: '#ffa040' }),
  M('gantry-construct', 'Gantry Construct', 'construct', 'oath-15', 'elite', { body: '#3a3c40', accent: '#f07a20', glow: '#ffa040' }),
  M('bulwark-prime', 'The Perfect Executor', 'golem', 'oath-15', 'boss', { body: '#3a3c40', accent: '#f07a20', glow: '#ffb050' }, { scale: 2.3 }),
];

// Game animals (shared/sim/wilds.js). Kept out of CREATURES so encounter rosters, bounties and bosses never draw
// from them, but in CREATURE_BY_ID so every body, coat and targeting lookup treats them like any other creature.
// Each realm has two: a grazer that bolts, and a second animal that bolts or, when struck, turns to fight.
// `flush`: a ground bird that takes to the air when startled (out of a blade's reach for a few seconds).
// `medium`: 'water' lives in the shallows and never leaves them; 'shore' keeps to the waterline.
const G = (id, name, archetype, oath, temper, scale, body, accent, glow, extra) => M(id, name, archetype, oath, 'game', { body, accent, glow }, { scale, temper, ...extra });
export const WILDLIFE = [
  G('cinderhoof', 'Cinderhoof', 'stag', 'oath-01', 'skittish', .82, '#4a3a32', '#8a4a30', '#c86a3a'),
  G('ashback-boar', 'Ashback Boar', 'boar', 'oath-01', 'stubborn', .85, '#3e3834', '#7a4a36', '#b85a30'),
  G('rime-elk', 'Rime Elk', 'stag', 'oath-02', 'skittish', 1, '#c4ccd2', '#6a727a', '#a8d8ec'),
  G('tundra-tusker', 'Tundra Tusker', 'boar', 'oath-02', 'stubborn', 1, '#8c949a', '#4a5058', '#a8d8ec'),
  G('crag-stag', 'Crag Stag', 'stag', 'oath-03', 'skittish', .9, '#5a5e6c', '#a87848', '#a8a0d8'),
  G('slate-runner', 'Slate Runner', 'raptor', 'oath-03', 'skittish', .6, '#4a5264', '#b8743a', '#a8a0d8', { flush: true }),
  G('dune-stag', 'Dune Stag', 'stag', 'oath-04', 'skittish', .8, '#cdbb98', '#7a6a4e', '#8ccadc'),
  G('tidepool-crab', 'Tidepool Crab', 'spider', 'oath-04', 'stubborn', .6, '#b0705a', '#e9e1d2', '#8ccadc', { medium: 'shore' }),
  G('mesa-stag', 'Mesa Stag', 'stag', 'oath-05', 'skittish', .85, '#a88660', '#5a4a3c', '#a884cc'),
  G('quill-runner', 'Quill Runner', 'raptor', 'oath-05', 'skittish', .6, '#8a6e52', '#c8a77a', '#a884cc', { flush: true }),
  G('cliff-runner', 'Cliff Runner', 'raptor', 'oath-06', 'skittish', .62, '#c8b898', '#c8402a', '#dce6f0', { flush: true }),
  G('reedbed-boar', 'Reedbed Boar', 'boar', 'oath-06', 'stubborn', .85, '#8a765c', '#d2c4aa', '#dce6f0'),
  G('fallow-stag', 'Fallow Stag', 'stag', 'oath-07', 'skittish', .85, '#8a6440', '#d8c49a', '#d8b060'),
  G('acorn-boar', 'Acorn Boar', 'boar', 'oath-07', 'stubborn', .8, '#5c4630', '#7a8a4a', '#d8b060'),
  G('fen-stag', 'Fen Stag', 'stag', 'oath-08', 'skittish', .8, '#5a5a44', '#8a7440', '#a8c04a'),
  G('marsh-eel', 'Marsh Eel', 'serpent', 'oath-08', 'stubborn', .6, '#3a4034', '#8a8a5a', '#a8c04a', { medium: 'water' }),
  G('meadow-stag', 'Meadow Stag', 'stag', 'oath-09', 'skittish', .85, '#b48a5a', '#ece4d2', '#e8d8a0'),
  G('furrow-boar', 'Furrow Boar', 'boar', 'oath-09', 'stubborn', .8, '#7a6248', '#c8b48a', '#e8d8a0'),
  G('highland-elk', 'Highland Elk', 'stag', 'oath-10', 'skittish', 1, '#6a6474', '#a8acb8', '#a894d8'),
  G('heath-runner', 'Heath Runner', 'raptor', 'oath-10', 'skittish', .6, '#54506a', '#a8acb8', '#a894d8', { flush: true }),
  G('dusk-stag', 'Dusk Stag', 'stag', 'oath-11', 'skittish', .85, '#3c3a3e', '#8a8a90', '#9a84c0'),
  G('dust-boar', 'Dust Boar', 'boar', 'oath-11', 'stubborn', .85, '#5a5452', '#8a5a54', '#9a84c0'),
  G('redhoof', 'Redhoof', 'stag', 'oath-12', 'skittish', .85, '#7a4038', '#c8a060', '#c86a6a'),
  G('briar-boar', 'Briar Boar', 'boar', 'oath-12', 'stubborn', .85, '#5a3a34', '#7a6a5a', '#c86a6a'),
  G('terrace-stag', 'Terrace Stag', 'stag', 'oath-13', 'skittish', .85, '#a8908a', '#5a4260', '#cc90d8'),
  G('painted-runner', 'Painted Runner', 'raptor', 'oath-13', 'skittish', .6, '#5a4260', '#e8c090', '#cc90d8', { flush: true }),
  G('plateau-elk', 'Plateau Elk', 'stag', 'oath-14', 'skittish', .95, '#8a7c66', '#3e5a5e', '#e0c890'),
  G('burrow-boar', 'Burrow Boar', 'boar', 'oath-14', 'stubborn', .8, '#6a5e4e', '#a8844a', '#e0c890'),
  G('verge-stag', 'Verge Stag', 'stag', 'oath-15', 'skittish', .85, '#7c746a', '#b87840', '#e0a870'),
  G('yard-boar', 'Yard Boar', 'boar', 'oath-15', 'stubborn', .85, '#4c4a48', '#b87840', '#e0a870'),
];

// People who are fought only inside a story, as the last fight of their arc. No lair, no bounty, no roster: a quest names
// them (`mob` in shared/saga). They are living men and women: `person` is the body they wear, and they yield, never die.
export const STORY_BOSSES = [
  M('audience-of-one', 'The Audience of One', 'construct', 'oath-13', 'boss', { body: '#3a2a3e', accent: '#c8a050', glow: '#f080ff' }, { scale: 1.3, person: 'oath-13-sorcerer' }),
  M('final-schedule', 'The Final Schedule', 'construct', 'oath-14', 'boss', { body: '#1e3a40', accent: '#b8904a', glow: '#ffe0a0' }, { scale: 1.3, person: 'oath-14-ninja' }),
];

export const CREATURE_BY_ID = Object.fromEntries([...CREATURES, ...WILDLIFE, ...STORY_BOSSES].map((c) => [c.id, c]));

/** Stat template by role (scaled by level in the simulation). */
export const ROLE_STATS = {
  game: { hpMul: 0.55, dmgMul: 0.6, xpMul: 0.5, aggro: 0 }, // wildlife never starts a fight
  common: { hpMul: 1, dmgMul: 1, xpMul: 1, aggro: 14 },
  veteran: { hpMul: 1.6, dmgMul: 1.25, xpMul: 1.8, aggro: 16 },
  elite: { hpMul: 3.5, dmgMul: 1.6, xpMul: 4, aggro: 18 },
  boss: { hpMul: 18, dmgMul: 2.4, xpMul: 30, aggro: 24 },
};

/** NPC roles placed at sanctuary npcSpots. */
export const NPC_ROLES = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan'];

// ------------------------------------------------------------------------------------------ how each archetype fights
// Data for shared/sim/mobs.js and the move engine in shared/sim/moves.js. A move is plain data:
//   id       name of the move (sent as `move` on its cast event)      as    which of the thirteen strike families
//                                                                         the client animates it with
//   shape    'strike' one target in a frontal arc | 'circle' | 'ring' (safe inside `inner`) | 'cone' | 'line'
//            | 'bolt' (a travelling shot) | 'summon' | 'self'
//   wind     seconds from the telegraph to the hit                    cd    seconds before it can be used again
//   dmg      multiple of the creature's strike damage                 range [nearest, farthest] target distance to start it
//   at       'target' | 'self' | 'home' centre of a circle or ring    r, inner, angle (half-angle, rad), len, width
//   h        'low' reaches 0.6 m (jump it) | 'tall' reaches any height; otherwise 2.5 m
//   rush     the creature runs the line; leap: it jumps to the circle
//   tired    seconds it cannot act afterwards; a miss also opens a counter
//   kb       knockback in metres for players struck                   status [id, seconds, magnitude] applied on a hit
//   repeat, every, turn, retarget, fan   a sequence of the same shape (see moves.js)
//   air      true: usable aloft and on the ground | 'only': aloft | 'dive': how a flier comes down
//   min      lowest role that knows it ('common' when absent)         story: also used by the story's champions
const DEG = Math.PI / 180;
export const FIGHT = {
  hound: {
    style: 'flank', pack: 1.25,
    basic: { id: 'bite', as: 'bite', shape: 'strike', wind: 0.45, cd: 1.7, dmg: 1 },
    moves: [{ id: 'lunge', as: 'charge', label: 'Lunge', shape: 'line', len: 7, width: 1.8, wind: 0.7, cd: 9, dmg: 1.4, range: [4.5, 8], rush: true, tired: 1.2, min: 'veteran' }],
    beat: 'Circles to your flank while its packmate holds your eye; bites land harder together. Fight with your back to something, or kill one fast.',
  },
  boar: {
    style: 'charger',
    basic: { id: 'gore', as: 'claw', shape: 'strike', wind: 0.55, cd: 1.8, dmg: 1 },
    moves: [{ id: 'charge', as: 'charge', label: 'Charge', shape: 'line', len: 15, width: 2.4, wind: 1.0, cd: 8, dmg: 1.8, range: [6, 16], rush: true, kb: 4, tired: 1.8, story: true }],
    beat: 'Paws the ground, then charges in a straight line. Sidestep and it overruns, winded, with its flank open.',
  },
  stag: {
    style: 'skirmish',
    basic: { id: 'hoof', as: 'claw', shape: 'strike', wind: 0.5, cd: 1.7, dmg: 1 },
    moves: [
      { id: 'antler-sweep', as: 'sweep', label: 'Antler Sweep', shape: 'cone', r: 4.6, angle: 65 * DEG, wind: 0.8, cd: 7, dmg: 1.5, range: [0, 4], kb: 3, story: true },
      { id: 'bound', as: 'charge', label: 'Bounding Rush', shape: 'line', len: 11, width: 2, wind: 0.75, cd: 9, dmg: 1.4, range: [6, 11], rush: true, tired: 1 },
    ],
    beat: 'Strikes, springs away and rushes back. Its antlers sweep only in front: stay at its shoulder and punish the rush.',
  },
  raptor: {
    style: 'swoop', fly: { alt: 4.5, air: 2.6, ground: 6, climb: 8, orbit: 6, volleys: 0 },
    basic: { id: 'claw', as: 'claw', shape: 'strike', wind: 0.35, cd: 1.3, dmg: 0.85 },
    moves: [
      { id: 'pounce', as: 'dive', label: 'Pounce', shape: 'circle', at: 'target', r: 2.6, wind: 0.9, cd: 0, dmg: 1.5, air: 'dive', leap: true, tired: 1 },
      { id: 'rake', as: 'sweep', label: 'Rake', shape: 'cone', r: 3.8, angle: 50 * DEG, wind: 0.7, cd: 8, dmg: 1.4, range: [0, 3.5], min: 'veteran', story: true },
    ],
    beat: 'Springs into the air and pounces on where you stand. Step off the mark; it lands off balance and stays down for six seconds.',
  },
  drake: {
    style: 'fly', fly: { alt: 8, air: 9, ground: 7, climb: 6, orbit: 11, volleys: 2 },
    basic: { id: 'bite', as: 'bite', shape: 'strike', wind: 0.55, cd: 1.9, dmg: 1 },
    moves: [
      { id: 'breath', as: 'breath', label: 'Breath', shape: 'cone', r: 12, angle: 26 * DEG, wind: 1.1, cd: 5, dmg: 1.6, range: [0, 13], air: true },
      { id: 'spit', as: 'bolt', label: 'Spit', shape: 'bolt', wind: 0.6, cd: 2.6, dmg: 0.9, range: [5, 22], air: 'only' },
      { id: 'dive', as: 'dive', label: 'Dive', shape: 'circle', at: 'target', r: 4, wind: 1.2, cd: 0, dmg: 2, air: 'dive', leap: true, kb: 5, tired: 1.2 },
      { id: 'tail-sweep', as: 'sweep', label: 'Tail Sweep', shape: 'cone', r: 5, angle: 80 * DEG, wind: 0.9, cd: 8, dmg: 1.5, range: [0, 4.5], h: 'low', story: true },
    ],
    beat: 'Takes wing, circles and breathes, then dives. Shoot it aloft or stun it out of the sky; blades reach it for seven seconds after it lands.',
  },
  golem: {
    style: 'slow', turn: 1.5, guard: { arc: 70 * DEG, mul: 0.65 },
    basic: { id: 'fist', as: 'claw', shape: 'strike', wind: 0.7, cd: 2.2, dmg: 1.15 },
    moves: [{ id: 'slam', as: 'slam', label: 'Ground Slam', shape: 'circle', at: 'target', r: 5, wind: 1.5, cd: 9, dmg: 2.2, range: [0, 14], kb: 4, min: 'veteran', story: true }],
    beat: 'Its front shrugs off a third of every blow and it turns slowly. Walk out of the slam and strike it from behind.',
  },
  wraith: {
    style: 'kite', hover: 0.5, band: [8, 13],
    basic: { id: 'hex', as: 'bolt', shape: 'bolt', wind: 0.7, cd: 2.1, dmg: 1, ranged: 15 },
    moves: [
      { id: 'phase', as: 'phase', label: 'Phase Step', shape: 'self', op: 'blink', wind: 0.5, cd: 7, range: [0, 4.5], tired: 0.9 },
      { id: 'wail', as: 'nova', label: 'Wail', shape: 'cone', r: 8, angle: 40 * DEG, wind: 1.0, cd: 9, dmg: 1.5, range: [0, 8], status: ['weaken', 4, 0.15], min: 'veteran', story: true },
    ],
    beat: 'Hexes from range and steps through the dark when you close. A stun stops the step; it is helpless for a breath where it reappears.',
  },
  spider: {
    style: 'melee',
    basic: { id: 'bite', as: 'bite', shape: 'strike', wind: 0.45, cd: 1.6, dmg: 1 },
    moves: [
      { id: 'web', as: 'bolt', label: 'Web', shape: 'bolt', wind: 0.7, cd: 9, dmg: 0.4, speed: 15, range: [5, 14], status: ['root', 1.6, 1] },
      { id: 'leap', as: 'dive', label: 'Leap', shape: 'circle', at: 'target', r: 2.6, wind: 0.85, cd: 7, dmg: 1.5, range: [4, 12], leap: true, tired: 1, story: true },
    ],
    beat: 'Spits a slow web that roots, then leaps on whoever is caught. Sidestep the web or let something else take it.',
  },
  serpent: {
    style: 'reach', band: [3.2, 6],
    basic: { id: 'strike', as: 'bite', shape: 'line', len: 7, width: 1.3, wind: 0.8, cd: 2.3, dmg: 1.25, tired: 0.7 },
    moves: [{ id: 'coil-lash', as: 'sweep', label: 'Coil Lash', shape: 'circle', at: 'self', r: 3.6, wind: 0.8, cd: 7, dmg: 1.4, range: [0, 3], kb: 4, h: 'low', story: true }],
    beat: 'Coils, then strikes long and straight from six metres. Sidestep the strike and close while it is stretched out.',
  },
  construct: {
    style: 'slow', turn: 2.2, guard: { arc: 60 * DEG, mul: 0.7 }, vent: { after: 3, sec: 2.5, mag: 0.5 },
    basic: { id: 'piston', as: 'claw', shape: 'strike', wind: 0.6, cd: 2, dmg: 1 },
    moves: [
      { id: 'saw-sweep', as: 'sweep', label: 'Saw Sweep', shape: 'cone', r: 5.2, angle: 90 * DEG, wind: 1.1, cd: 7, dmg: 1.6, range: [0, 5], h: 'low', story: true },
      { id: 'rivet', as: 'bolt', label: 'Rivet', shape: 'bolt', wind: 0.7, cd: 5, dmg: 1, range: [8, 18], min: 'veteran' },
    ],
    beat: 'Armoured in front; its saw sweeps low enough to jump. After three attacks it vents heat and takes half again as much damage.',
  },
  treant: {
    style: 'slow', turn: 1.2,
    basic: { id: 'bough', as: 'claw', shape: 'strike', wind: 0.8, cd: 2.4, dmg: 1.2 },
    moves: [
      { id: 'root-burst', as: 'burrow', label: 'Root Burst', shape: 'circle', at: 'target', r: 3.4, wind: 1.3, cd: 6, dmg: 1.4, range: [5, 22], status: ['root', 1.5, 1], story: true },
      { id: 'canopy-slam', as: 'slam', label: 'Canopy Slam', shape: 'circle', at: 'self', r: 6, wind: 1.5, cd: 10, dmg: 2, range: [0, 5], kb: 4, min: 'veteran' },
    ],
    beat: 'Slow, but its roots burst under you from twenty metres. Keep moving at range, or stay close and leave when the canopy rises.',
  },
  wisp: {
    style: 'orbit', hover: 1.2, rise: 4.2, band: [8, 12],
    basic: { id: 'spark', as: 'bolt', shape: 'bolt', wind: 0.6, cd: 4.6, dmg: 0.5, ranged: 15, repeat: 3, every: 0.28 },
    moves: [
      { id: 'flare', as: 'nova', label: 'Flare', shape: 'circle', at: 'self', r: 5, wind: 1.0, cd: 8, dmg: 1.5, range: [0, 3.5], air: true, story: true },
      { id: 'flit', as: 'phase', label: 'Flit', shape: 'self', op: 'blink', wind: 0.4, cd: 8, range: [0, 3.5], air: true, tired: 0.6, min: 'veteran' },
    ],
    beat: 'Floats up out of reach to fire three sparks, then sinks to recharge. Strafe the volley and hit it while it is low.',
  },
};

/** One modifier for veterans and elites of level five and above; Rift Wardens carry one to three by tier. */
export const AFFIXES = {
  shielded: { label: 'Shielded', beat: 'Wears a ward worth a fifth of its health that re-forms twelve seconds after it breaks. Burst it down.' },
  volatile: { label: 'Volatile', beat: 'Bursts a moment after it dies, hurting friend and foe within 4.5 m. Step away from the body.' },
  hasted: { label: 'Hasted', beat: 'Moves and attacks a fifth faster. Slows cancel it.' },
  linked: { label: 'Linked', beat: 'Takes half damage while its tethered partner lives within 14 m. Pull them apart or kill the partner.' },
  frenzied: { label: 'Frenzied', beat: 'Below a third of its health it hits a third harder and moves faster. Finish it quickly.' },
};
export const AFFIX_IDS = Object.keys(AFFIXES);

/** Body for each summoning ability: [creature id, scale]. Anything unlisted takes the common creature of its element's realm. */
export const PET_MODELS = {
  'foundry/crown-nursery': ['root-treant', 0.42],
  'foundry/masque-of-doors': ['masked-wraith', 0.7],
  'foundry/court-of-eaves': ['shade-hound', 0.85],
  'handcast/monowheel': ['gantry-construct', 0.42],
  'handcast/drone': ['impulse-drone', 0.7],
};
const PET_BY_ELEMENT = { fire: 'ember-hound', frost: 'rime-wolf', storm: 'static-raptor', water: 'reef-serpent', earth: 'shale-boar', wind: 'reed-stag', nature: 'thornback-boar', poison: 'vat-spider', light: 'gilded-stag', cosmic: 'void-hound', shadow: 'shade-hound', blood: 'blood-hound', arcane: 'mirror-spider', time: 'clockwork-raptor', tech: 'rail-hound' };
/** [creature id, scale] for a summon ability `{ id, element }` cast by an owner of `oath`. Always a creature the client can draw. */
export function petModel(ab, oath) {
  const fixed = PET_MODELS[ab?.id];
  if (fixed) return fixed;
  const byElement = PET_BY_ELEMENT[ab?.element];
  if (byElement) return [byElement, 0.7];
  return [(CREATURES.find((c) => c.oath === oath && c.role === 'common') ?? CREATURES[0]).id, 0.7];
}
