// Boss fights as data. BOSS_SCRIPTS holds one script per Oath boss (keyed by creature id): a title, an intro beat,
// two or three phases with their own move sets, one signature mechanic with a counter, a vulnerability window for
// playing it right, and an enrage timer for a party that stalls. Rift Wardens and world-event Heralds get scripts built
// from their archetype (wardenScript, heraldScript). The runtime below runs any script on the move engine (moves.js).
//
// Rules every script keeps (server/test/boss-scripts.test.js checks them):
//   - every move is telegraphed for at least MIN_WIND seconds and names the strike family the client animates (`as`);
//   - no single hit takes a level-matched hero from full health to zero;
//   - more players add health and adds, never damage;
//   - the signature can be answered by any class: by where you stand, what you kill, or how hard you hit in a window.
import { CREATURES, CREATURE_BY_ID, FIGHT, AFFIX_IDS } from '../creatures.js';
import { OATH_BY_ID } from '../oaths.js';
import { applyStatus, removeStatus, hasStatus, heal, dealDamage, hostile, HEIGHT_REACH } from './combat.js';
import { OPS, startMove, cancelCast, spawnAdds } from './moves.js';
import { inScope } from './social.js';

export const MIN_WIND = 0.4;
/** Health for one hero as a share of the old eighteen-fold boss pool, then a multiple per extra player (1-8). */
export const SOLO_HP = 0.42;
export const PARTY_HP = [1, 1.75, 2.5, 3.2, 3.9, 4.5, 5.1, 5.7];
export const ENRAGE_S = 420;
/** A scripted boss attacks far more often than the old one-trick boss did, so each hit carries less: four or five mistakes kill, not one. */
export const BOSS_DMG = 0.4;
const DEG = Math.PI / 180;

const mv = (as, label, shape, o) => ({ as, label, shape, ...o });
const strike = (id, as, o = {}) => ({ id, as, label: 'Strike', shape: 'strike', wind: 0.7, cd: 2.4, dmg: 0.5, ...o });
const circle = (as, label, o) => mv(as, label, 'circle', { at: 'target', ...o });
const ring = (as, label, o) => mv(as, label, 'ring', { at: 'self', ...o });
const cone = (as, label, o) => mv(as, label, 'cone', o);
const line = (as, label, o) => mv(as, label, 'line', o);
const bolt = (as, label, o) => mv(as, label, 'bolt', o);
const self = (as, label, o) => mv(as, label, 'self', o);
const P = (at, name, moves, enter, opts) => ({ at, name, moves, ...(enter && { enter }), ...opts });

const RAW = {
  // 01 fire: a furnace on four legs. Its channels heat from the rim inward; break the chimney's pressure, or stand in the eye of the burst.
  'furnace-wyrm-vahl': {
    title: 'Keeper of the Banked Fire', intro: 'The pressure gauge locks. Six chimney plates close, and the furnace gets to its feet.',
    signature: 'caldera-burst',
    counter: 'When the chimney holds its breath and the regulator beneath it shows, deal about a thirty-fifth of its health before the burst to break the pressure and lay it open for six seconds, or stand against its legs: the eye of the burst is safe. The channels close one ring at a time from the rim inward, so step out over a ring that has already fired.',
    moves: {
      'cinder-sweep': cone('sweep', 'Slag Rake', { r: 7, angle: 75 * DEG, wind: 1.0, cd: 9, dmg: 1.4, range: [0, 7], h: 'low' }),
      'furnace-breath': cone('breath', 'Furnace Release', { r: 15, angle: 24 * DEG, wind: 1.4, cd: 11, dmg: 1.7, range: [0, 15], linger: { sec: 6, dmg: 0.2 } }),
      'ember-ring': ring('nova', 'Channels Close', { inner: 14, r: 4.5, grow: -4.5, repeat: 3, every: 0.9, wind: 1.7, cd: 14, dmg: 1.1, range: [0, 18] }), // outer ring first, then the next one in
      'tail-lash': cone('breath', 'Hind Vent', { r: 8, angle: 80 * DEG, wind: 0.9, cd: 0, dmg: 1.3, rot: 180 * DEG, keepFacing: true }),
      'strafing-run': line('breath', 'Raked Slag', { len: 26, width: 5, wind: 1.5, cd: 46, range: [0, 40], dmg: 1.5, repeat: 3, every: 2.2, retarget: true, linger: { sec: 5, dmg: 0.2 }, then: 'caldera-burst' }),
      'caldera-burst': ring('nova', 'Chimney Burst', { inner: 5, r: 26, wind: 5, cd: 0, dmg: 2.1, h: 'tall', tired: 3, break: { frac: 0.028, stagger: 6 } }),
      'vent-eruption': circle('bolt', 'Uneven Vents', { r: 3.6, wind: 1.2, cd: 12, dmg: 1.2, range: [0, 28], repeat: 4, every: 0.5, fan: true, scatter: 8, linger: { sec: 4, dmg: 0.2 } }),
    },
    phases: [
      P(1, 'Banked Fire', ['furnace-breath', 'cinder-sweep', 'ember-ring']),
      P(0.7, 'Two Shutters Vented', ['strafing-run', 'furnace-breath', 'cinder-sweep', 'ember-ring'], ['strafing-run']),
      P(0.3, 'Open Vents', ['strafing-run', 'vent-eruption', 'furnace-breath', 'cinder-sweep'], ['strafing-run']),
    ],
    chain: { 1: { 'cinder-sweep': 'tail-lash' }, 2: { 'cinder-sweep': 'tail-lash' } }, // the front, then behind it
  },
  // 02 frost: kill the wardstones before the cast completes.
  'glacier-librarian': {
    dmg: BOSS_DMG * 1.3,
    title: 'Keeper of the Cold Wards', intro: 'One ward aisle closes. The Custodian sets down a staff and says the patient is not to be woken.',
    signature: 'absolute-zero',
    counter: 'Absolute Zero is powered by the wardstones it raises. Each one broken weakens the cast; break them all and the cast shatters, leaving the Custodian cracked open for six seconds.',
    moves: {
      'frost-slam': circle('slam', 'Staff Strike', { r: 5.5, wind: 1.5, cd: 8, dmg: 1.6, range: [0, 14], kb: 4, status: ['chill', 3, 0.4] }),
      'ice-lances': line('bolt', 'Ice Lances', { len: 22, width: 2.6, wind: 1.3, cd: 10, dmg: 1.4, range: [4, 22], repeat: 3, every: 0, fan: true, turn: 28 * DEG, rot: -28 * DEG }),
      'lamp-toll': ring('nova', 'Staff Toll', { inner: 5, r: 15, wind: 1.6, cd: 13, dmg: 1.4, range: [0, 16], status: ['chill', 2, 0.3] }),
      'second-toll': ring('nova', 'Second Toll', { inner: 5, r: 15, wind: 1.2, cd: 0, dmg: 1.4, status: ['chill', 2, 0.3] }),
      'absolute-zero': circle('nova', 'Absolute Zero', { at: 'self', r: 26, wind: 9, cd: 38, dmg: 2.1, h: 'tall', range: [0, 40], status: ['freeze', 1.5, 1], scaleByAdds: true,
        summon: { def: 'frost-golem', n: 3, per: 0.5, hpFrac: 0.015, ring: 9, inert: true, prop: 'wardstone', name: 'Wardstone', scale: 0.45, obj: 'ward', clear: { stagger: 6 } } }),
      'rime-wall': line('sweep', 'Closed Aisle', { len: 24, width: 6, wind: 1.6, cd: 12, dmg: 1.5, range: [0, 24], linger: { sec: 6, dmg: 0.15, status: ['chill', 2, 0.4] } }),
    },
    phases: [
      P(1, 'Closed Aisles', ['rime-wall', 'frost-slam', 'lamp-toll']),
      P(0.66, 'Cold Wards', ['absolute-zero', 'frost-slam', 'ice-lances', 'lamp-toll'], ['absolute-zero']),
      P(0.33, 'The Refusal Stands', ['absolute-zero', 'rime-wall', 'frost-slam', 'ice-lances'], ['absolute-zero']),
    ],
    chain: { 2: { 'frost-slam': 'second-toll' } }, // out of the strike, then in by the staff
  },
  // 03 storm: carry the charge into the boss.
  'thunderhead-colossus': {
    title: 'The Ridge Still Calling', intro: 'Every relay on the ridge calls at once, and nothing answers. Four cables draw tight.',
    signature: 'polarity',
    counter: 'Polarity marks one hero with a charge that follows them. Run it in under the Circuit: within seven metres the charge earths through its spine, you take a third of it and the Circuit hangs open for five seconds. Far from it, you take it all and it grows stronger.',
    moves: {
      'relay-fist': circle('slam', 'Service Foot', { r: 5, wind: 1.4, cd: 8, dmg: 1.6, range: [0, 12], kb: 4 }),
      thunderfall: circle('bolt', 'Thunderfall', { r: 3.4, wind: 1.1, cd: 11, dmg: 1.2, range: [0, 26], repeat: 4, every: 0.8, retarget: true, h: 'tall' }),
      polarity: circle('nova', 'Polarity', { r: 6, wind: 4, cd: 24, dmg: 1.9, range: [0, 40], follow: true, h: 'tall', op: 'polarity' }),
      'arc-sweep': line('sweep', 'Discharge Front', { len: 18, width: 3.4, wind: 1.4, cd: 15, dmg: 1.2, range: [0, 18], repeat: 6, every: 0.42, turn: 20 * DEG, rot: -50 * DEG }),
      'grounding-cross': line('sweep', 'Branching Circuit', { len: 20, width: 3.2, wind: 1.6, cd: 13, dmg: 1.4, range: [0, 20], repeat: 6, every: 0.15, fan: true, turn: 60 * DEG }),
      broadcast: ring('nova', 'Full Broadcast', { inner: 5, r: 20, wind: 2.2, cd: 16, dmg: 1.7, range: [0, 22] }),
    },
    phases: [
      P(1, 'Two Nodes Disagree', ['thunderfall', 'relay-fist', 'grounding-cross']),
      P(0.66, 'Live Circuit', ['polarity', 'thunderfall', 'arc-sweep', 'relay-fist'], ['polarity']),
      P(0.33, 'Full Broadcast', ['polarity', 'broadcast', 'grounding-cross', 'thunderfall', 'arc-sweep', 'relay-fist'], ['polarity']),
    ],
  },
  // 04 water: it dives and hunts from below. Make it breach on empty ground.
  'abyssal-maw': {
    title: 'Guardian of the Nursery Reef', intro: 'The shallows draw back. Something long turns over beneath them.',
    signature: 'undertow',
    counter: 'Its wake runs wide and low: jump it. When the Leviathan dives, a ripple follows one hero and locks a second before it breaches. Keep moving, then step off the locked ripple: a breach that catches nobody leaves it beached for five seconds.',
    moves: {
      'tidal-lash': cone('sweep', 'Tidal Lash', { r: 8, angle: 65 * DEG, wind: 1.0, cd: 8, dmg: 1.4, range: [0, 8], h: 'low', kb: 4 }),
      'brine-spit': bolt('bolt', 'Brine Spit', { wind: 0.8, cd: 6, dmg: 1, range: [8, 24], status: ['soak', 5, 0.15] }),
      'coil-crush': circle('slam', 'Coil Crush', { at: 'self', r: 7.5, wind: 1.4, cd: 12, dmg: 1.5, range: [0, 7], kb: 5 }),
      undertow: circle('burrow', 'Undertow', { r: 6, wind: 3.6, cd: 20, dmg: 2, range: [0, 40], follow: true, lock: 1, op: 'burrow', kb: 6, clean: 5 }),
      'second-breach': circle('burrow', 'Second Breach', { r: 6, wind: 2.6, cd: 0, dmg: 1.8, follow: true, lock: 1, op: 'burrow', kb: 6, clean: 5 }),
      'spawning-shelf': mv('summon', 'Spawning Shelf', 'summon', { wind: 1.2, cd: 40, summon: { def: 'common', n: 2, per: 0.5, hp: 0.6, ring: 7, when: 'hit' } }),
      'tidal-wave': line('sweep', 'Guarding Wake', { len: 28, width: 9, wind: 1.8, cd: 13, dmg: 1.5, range: [0, 28], h: 'low', kb: 6 }),
    },
    phases: [
      P(1, 'The Nursery Enters', ['undertow', 'tidal-wave', 'tidal-lash', 'coil-crush', 'brine-spit']),
      P(0.6, 'Narrowing Tide', ['undertow', 'tidal-wave', 'spawning-shelf', 'tidal-lash', 'brine-spit'], ['spawning-shelf']),
      P(0.3, 'The Last Window', ['undertow', 'tidal-wave', 'coil-crush', 'tidal-lash'], ['undertow']),
    ],
    chain: { 2: { undertow: 'second-breach' } },
  },
  // 05 earth: one safe quarter, then a shockwave to jump.
  'geode-titan': {
    title: 'Surveyor of the Ground', intro: 'The terrace hums like a struck fork. Something blind comes up through it, listening.',
    signature: 'fault-slab',
    counter: 'Fault Slab raises three quarters of the ground and leaves one: behind the Adjudicator the first time, in front of it the next, and so on. Read the paint and stand in the gap; a slab that lifts nobody jams its claws for four seconds. The Ground Survey and the Compacting Stamp run along the ground: jump each wave.',
    moves: {
      'tuning-strike': circle('slam', 'Claw Strike', { r: 5, wind: 1.4, cd: 7, dmg: 1.6, range: [0, 13], kb: 4 }),
      'crystal-spires': circle('burrow', 'Crystal Spires', { r: 3.4, wind: 1.4, cd: 12, dmg: 1.2, range: [0, 24], repeat: 4, every: 0.3, fan: true, scatter: 7 }),
      'shoulder-check': line('charge', 'Shoulder Check', { len: 16, width: 4.6, wind: 1.3, cd: 13, dmg: 1.5, range: [5, 18], rush: true, speed: 20, tired: 1.2, kb: 5 }),
      aftershock: ring('slam', 'Aftershock', { inner: 5, r: 14, wind: 1.2, cd: 0, dmg: 1.3 }),
      'fault-slab': cone('burrow', 'Fault Slab', { r: 22, angle: 135 * DEG, wind: 2.6, cd: 17, dmg: 1.9, range: [0, 22], flip: true, clean: 4, kb: 5 }),
      'compacting-stamp': ring('slam', 'Compacting Stamp', { inner: 0, r: 8, grow: 8, repeat: 3, every: 0.7, wind: 1.8, cd: 15, dmg: 0.9, range: [0, 24], h: 'low' }),
      'shard-volley': bolt('bolt', 'Shard Volley', { wind: 0.9, cd: 8, dmg: 0.8, range: [9, 26], count: 3, spread: 12 * DEG }),
      'ground-survey': ring('burrow', 'Ground Survey', { inner: 0, r: 7, grow: 7, repeat: 3, every: 0.8, wind: 1.6, cd: 17, dmg: 0.7, range: [0, 22], h: 'low', kb: 0 }), // the jaw strikes the ground and listens
    },
    phases: [
      P(1, 'First Anchor', ['ground-survey', 'tuning-strike', 'crystal-spires', 'shoulder-check', 'shard-volley']),
      P(0.66, 'Rising Quadrant', ['fault-slab', 'tuning-strike', 'crystal-spires', 'shoulder-check'], ['fault-slab']),
      P(0.33, 'Canyon Stamp', ['fault-slab', 'compacting-stamp', 'crystal-spires', 'tuning-strike', 'shard-volley'], ['compacting-stamp']),
    ],
    chain: { 1: { 'tuning-strike': 'aftershock' }, 2: { 'tuning-strike': 'aftershock' } }, // out of the claws, then in at its feet
  },
  // 06 wind: four voices sing in order. Step from wedge to wedge.
  'hollow-chorus': {
    title: 'Every Voice but One', intro: 'One voice, then four. The reeds lean toward the stage.',
    signature: 'canon',
    counter: 'The Canon paints four wedges at once but sings them one after another, clockwise from the first. Stand in the last wedge, then step into the first as soon as it has sounded. A canon that catches nobody leaves the Chorus breathless for five seconds.',
    moves: {
      'reed-note': bolt('bolt', 'Reed Note', { wind: 0.7, cd: 7, dmg: 0.6, range: [6, 24], count: 2, spread: 10 * DEG }),
      canon: cone('nova', 'Canon', { r: 15, angle: 40 * DEG, wind: 1.7, cd: 16, dmg: 1.6, range: [0, 16], repeat: 4, every: 0.85, fan: true, turn: 90 * DEG, kb: 5, clean: 5 }),
      crescendo: ring('nova', 'Crescendo', { inner: 4.5, r: 17, wind: 2, cd: 13, dmg: 1.7, range: [0, 18], kb: 6 }),
      'falling-voices': circle('bolt', 'Overlapping Breath', { r: 4.6, wind: 1.4, cd: 12, dmg: 1.1, range: [0, 26], repeat: 4, every: 0.5, fan: true, scatter: 8 }),
      refrain: mv('summon', 'Refrain', 'summon', { wind: 1.2, cd: 45, summon: { def: 'common', n: 2, per: 0.5, hp: 0.6, ring: 8, when: 'hit' } }),
      'phase-step': self('phase', 'Stage Cross', { op: 'blink', wind: 0.6, cd: 16, range: [0, 5], tired: 1.6 }),
    },
    phases: [
      P(1, 'Opening Bars', ['reed-note', 'crescendo', 'falling-voices', 'phase-step']),
      P(0.66, 'The Ensemble Splits', ['canon', 'crescendo', 'refrain', 'reed-note', 'phase-step'], ['canon']),
      P(0.33, 'Final Cadence', ['canon', 'crescendo', 'falling-voices', 'reed-note', 'phase-step'], ['refrain', 'canon']),
    ],
    basic: bolt('bolt', 'Reed Note', { id: 'reed-note-basic', wind: 0.7, cd: 3, dmg: 0.4, ranged: 16 }),
  },
  // 07 nature: prune what it grafts before it blooms.
  'elder-graft-behemoth': {
    title: 'What the Harvest Grew From', hp: 0.34, intro: 'Roots lift the paving. The orchard has decided to walk.',
    signature: 'graft',
    counter: 'The Graft roots three seed chambers that feed the Orchard while they live and heal it again when they bloom at twenty seconds. Cut all three before they bloom and it sags, pruned, for five seconds. Roots lift the paving in straight runs: stand between them. Fire is quick work on them.',
    moves: {
      'root-burst': line('burrow', 'Lifted Paving', { len: 22, width: 3.2, wind: 1.5, cd: 11, dmg: 1.3, range: [0, 24], repeat: 3, every: 0, fan: true, turn: 32 * DEG, rot: -32 * DEG, status: ['root', 1.2, 1] }),
      'canopy-slam': circle('slam', 'Canopy Slam', { at: 'self', r: 7, wind: 1.6, cd: 15, dmg: 1.8, range: [0, 6], kb: 5 }),
      'limb-sweep': cone('sweep', 'Limb Sweep', { r: 9, angle: 65 * DEG, wind: 1.1, cd: 9, dmg: 1.4, range: [0, 9], h: 'low' }),
      'thorn-ring': ring('burrow', 'Thorn Ring', { inner: 5.5, r: 15, wind: 1.3, cd: 0, dmg: 1.3 }),
      graft: mv('summon', 'Graft', 'summon', { wind: 1.4, cd: 48, op: 'objective',
        summon: { def: 'root-treant', n: 3, per: 0.5, hpFrac: 0.012, ring: 10, inert: true, prop: 'pod', name: 'Seed Pod', scale: 0.3, obj: 'pod', when: 'hit', life: 20, persist: true, clear: { stagger: 5 }, aura: { heal: 0.001 }, expire: { heal: 0.015 } } }),
      'bramble-wall': line('sweep', 'Bramble Wall', { len: 24, width: 5, wind: 1.5, cd: 12, dmg: 1.4, range: [0, 24], linger: { sec: 6, dmg: 0.2 } }),
    },
    phases: [
      P(1, 'Roots on the Road', ['root-burst', 'limb-sweep', 'canopy-slam']),
      P(0.7, 'Diverted Growth', ['graft', 'root-burst', 'limb-sweep', 'canopy-slam'], ['graft']),
      P(0.35, 'The Season Turns', ['graft', 'bramble-wall', 'root-burst', 'canopy-slam'], ['graft']),
    ],
    chain: { 2: { 'canopy-slam': 'thorn-ring' } }, // out from under it, then back in
  },
  // 08 poison: a still on stilts. Break the feed flasks before they boil over.
  'mother-of-vials': {
    title: 'The Brewing Dark', intro: 'A feed valve opens. Glass ticks in the dark above you, and something lowers its belly to look.',
    hp: SOLO_HP * 0.82, // half the fight is what boils over
    signature: 'egg-sacs',
    counter: 'It hangs feed flasks that boil over after twelve seconds, and a vat-spider climbs out of each. Break every flask first and the Still loses its draught for five seconds. It breathes its vapour one way only: stand beside it. Sidestep the sealing thread: it roots, and the Still drops on whoever is held.',
    moves: {
      'snare-web': bolt('bolt', 'Sealing Thread', { wind: 0.8, cd: 9, dmg: 0.4, speed: 15, range: [5, 22], status: ['root', 1.6, 1], then: 'pounce' }),
      pounce: circle('dive', 'Lowered Belly', { r: 4, wind: 1.3, cd: 0, dmg: 1.7, leap: true, tired: 1.2, kb: 4 }),
      'needle-legs': line('dive', 'Three Streams', { len: 13, width: 2.4, wind: 1.2, cd: 11, dmg: 1.3, range: [0, 13], repeat: 3, every: 0, fan: true, turn: 38 * DEG, rot: -38 * DEG }),
      'egg-sacs': mv('summon', 'Feed Flasks', 'summon', { wind: 1.4, cd: 44, op: 'objective',
        summon: { def: 'vat-spider', n: 3, per: 0.5, hpFrac: 0.012, ring: 9, inert: true, prop: 'sac', name: 'Feed Flask', scale: 0.7, obj: 'sac', when: 'hit', life: 12, persist: true, clear: { stagger: 5 }, expire: { spawn: { def: 'common', n: 1, hp: 0.3, ring: 1 } } } }),
      'caustic-rain': circle('bolt', 'Caustic Rain', { r: 3.2, wind: 1.1, cd: 12, dmg: 1.1, range: [0, 26], repeat: 5, every: 0.6, retarget: true, linger: { sec: 5, dmg: 0.2 } }),
      'fang-sweep': cone('breath', 'Vapour Plume', { r: 8.5, angle: 60 * DEG, wind: 0.9, cd: 8, dmg: 1.4, range: [0, 6.5] }),
    },
    phases: [
      P(1, 'A Feed Valve Opens', ['snare-web', 'needle-legs', 'fang-sweep']),
      P(0.66, 'Two Filters Spent', ['egg-sacs', 'snare-web', 'caustic-rain', 'fang-sweep'], ['egg-sacs']),
      P(0.33, 'Pressure Lost', ['egg-sacs', 'caustic-rain', 'needle-legs', 'snare-web', 'fang-sweep'], ['egg-sacs']),
    ],
  },
  // 09 light: a beam that sweeps the field, and every hit it lands heals it.
  'seraph-last-light': {
    title: 'The Lens That Judges', intro: 'Six petals open. You are being looked at.',
    signature: 'lens-sweep', leech: 0.012,
    counter: 'The Lens Sweep turns a beam through half the field, one step at a time. Run ahead of it or cross behind it once it has passed. Its Light Planes leave one shelter wedge: behind it the first time, before it the next. Light heals it for every blow it lands, so each dodge is damage kept; a sweep that touches nobody closes its petals for five seconds.',
    moves: {
      'witness-bolt': bolt('bolt', 'Witness Bolt', { wind: 0.7, cd: 7, dmg: 0.6, range: [6, 24] }),
      halo: ring('nova', 'Blinding Halo', { inner: 4, r: 13, wind: 1.6, cd: 11, dmg: 1.5, range: [0, 14] }),
      'lens-sweep': line('breath', 'Lens Sweep', { len: 28, width: 3.4, wind: 1.3, cd: 18, dmg: 1.4, range: [0, 28], repeat: 9, every: 0.36, turn: 20 * DEG, rot: -80 * DEG, h: 'tall', clean: 5 }),
      refraction: cone('breath', 'Light Planes', { r: 20, angle: 142 * DEG, wind: 2.3, cd: 15, dmg: 1.4, range: [0, 20], flip: true }),
      ascension: self('roar', 'Ascension', { op: 'takeoff', wind: 1, cd: 40, alt: 5, aloft: 9, then: 'radiant-rain' }),
      'radiant-rain': circle('bolt', 'Radiant Rain', { r: 3.4, wind: 1.1, cd: 0, dmg: 1.2, repeat: 6, every: 0.7, retarget: true, h: 'tall', then: 'land' }),
      land: self('slam', 'Descends', { op: 'land', wind: 0.6, tired: 3 }),
      'phase-step': self('phase', 'Lightstep', { op: 'blink', wind: 0.6, cd: 12, range: [0, 5], tired: 0.8 }),
    },
    phases: [
      P(1, 'An Alleged Threat', ['halo', 'refraction', 'witness-bolt', 'phase-step']),
      P(0.66, 'Mirrors Align', ['lens-sweep', 'halo', 'witness-bolt', 'phase-step'], ['lens-sweep']),
      P(0.33, 'Permanent Judgment', ['lens-sweep', 'ascension', 'refraction', 'halo', 'witness-bolt', 'phase-step'], ['ascension']),
    ],
    basic: bolt('bolt', 'Witness Bolt', { id: 'witness-basic', wind: 0.7, cd: 3, dmg: 0.4, ranged: 16 }),
  },
  // 10 cosmic: run in, then run out.
  gravemass: {
    title: 'A Colony Passing Over', intro: 'Loose stones tilt and roll uphill. Three great sacs drift over the cliff, and the weight goes with them.',
    signature: 'collapse',
    counter: 'Collapse crushes everything except the ground right under it: run in. Repulse throws back everything near it: run out. In its last phase one follows the other. Ballast Transfer drops three weights where you last stood, so keep walking. Slip both without being touched and it hangs spent for five seconds.',
    moves: {
      'ballast-fist': circle('slam', 'Ballast Transfer', { r: 4.6, wind: 1.4, cd: 10, dmg: 1.1, range: [0, 16], repeat: 3, every: 0.9, retarget: true, kb: 0 }),
      collapse: ring('nova', 'Collapse', { inner: 6, r: 24, wind: 2.8, cd: 18, dmg: 1.9, range: [0, 26], status: ['gravity', 2.5, 0.3], clean: 5 }),
      'collapse-inverting': ring('nova', 'Collapse', { inner: 6, r: 24, wind: 2.8, cd: 18, dmg: 1.8, range: [0, 26], status: ['gravity', 2, 0.3], then: 'repulse-after' }),
      repulse: circle('nova', 'Repulse', { at: 'self', r: 10, wind: 1.7, cd: 12, dmg: 1.6, range: [0, 9], kb: 9 }),
      'repulse-after': circle('nova', 'Repulse', { at: 'self', r: 10, wind: 1.5, cd: 0, dmg: 1.6, kb: 9, clean: 5 }),
      'falling-stars': circle('bolt', 'Falling Stars', { r: 3.6, wind: 1.3, cd: 12, dmg: 1.2, range: [0, 28], repeat: 4, every: 0.5, fan: true, scatter: 8, h: 'tall' }),
    },
    phases: [
      P(1, 'In Instrument Range', ['repulse', 'ballast-fist', 'falling-stars']),
      P(0.66, 'Bunched Sacs', ['collapse', 'repulse', 'falling-stars', 'ballast-fist'], ['collapse']),
      P(0.33, 'Departure Gradient', ['collapse-inverting', 'falling-stars', 'repulse', 'ballast-fist'], ['collapse-inverting']),
    ],
  },
  // 11 shadow: mirror images. Find the real one.
  'absent-magistrate': {
    title: 'Judgment in Absentia', intro: 'A door stands open where there was no door. Court is in session.',
    signature: 'recess',
    counter: 'In Recess it stands as several doorways around the court. Only the true frame presses the floor and turns to follow you, and it keeps the marks you have put on it. Strike it for a fiftieth of its health and the false doors close, opening it for six seconds. Strike a false door and its shadow weakens you.',
    moves: {
      sentence: circle('slam', 'Marked Threshold', { r: 4.6, wind: 1.3, cd: 7, dmg: 1.5, range: [0, 24] }),
      'shadow-volley': bolt('bolt', 'Shadow Volley', { wind: 0.8, cd: 9, dmg: 0.5, range: [5, 24], count: 3, spread: 14 * DEG }),
      gavel: cone('sweep', 'Seal Bar', { r: 8, angle: 55 * DEG, wind: 1, cd: 9, dmg: 1.4, range: [0, 8], status: ['weaken', 4, 0.15] }),
      recess: circle('nova', 'False Doors', { at: 'home', r: 30, wind: 6.5, cd: 30, dmg: 2, h: 'tall', range: [0, 60], op: 'mirror', images: 3, break: { frac: 0.02, stagger: 6 } }),
      'recess-full': circle('nova', 'False Doors', { at: 'home', r: 30, wind: 5.5, cd: 26, dmg: 2, h: 'tall', range: [0, 60], op: 'mirror', images: 5, break: { frac: 0.02, stagger: 6 } }),
      'phase-step': self('phase', 'Threshold', { op: 'blink', wind: 0.6, cd: 11, range: [0, 5], tired: 0.8 }),
    },
    phases: [
      P(1, 'First Threshold', ['sentence', 'shadow-volley', 'phase-step']),
      P(0.66, 'Recess', ['recess', 'sentence', 'gavel', 'shadow-volley', 'phase-step'], ['recess']),
      P(0.33, 'The Record Exposed', ['recess-full', 'sentence', 'gavel', 'shadow-volley', 'phase-step'], ['recess-full']),
    ],
    basic: bolt('bolt', 'Writ', { id: 'writ', wind: 0.7, cd: 3, dmg: 0.4, ranged: 16 }),
  },
  // 12 blood: the second flight fight. It is tethered aloft; break the anchors.
  'crimson-rite': {
    title: 'Bearer of the First Debt', intro: 'The ledger opens. The Creditor shows you the cords, and who is tied to them.',
    signature: 'the-tithe-ascends', leech: 0.012,
    counter: 'It rises on two pact anchors and rains blood from where blades cannot reach. Break both anchors and the cords snap: it crashes and lies open for six seconds. The Tether Sweep runs low: jump it. Blood heals it for every wound it deals, so dodge the rain while you work.',
    moves: {
      'rending-sweep': cone('sweep', 'Tether Sweep', { r: 9, angle: 80 * DEG, wind: 1.1, cd: 9, dmg: 1.4, range: [0, 9], h: 'low' }),
      tithe: circle('slam', 'Tithe', { r: 4.6, wind: 1.3, cd: 7, dmg: 1.5, range: [0, 22] }),
      'open-vein': line('charge', 'Open Vein', { len: 18, width: 4, wind: 1.3, cd: 12, dmg: 1.4, range: [0, 18], status: ['bleed', 4, 0.05] }),
      'the-tithe-ascends': mv('roar', 'The Tithe Ascends', 'summon', { op: 'takeoff', wind: 1.4, cd: 70, alt: 9, aloft: 45, rain: 'blood-rain',
        summon: { def: 'blood-hound', n: 2, per: 0.34, hpFrac: 0.04, ring: 12, at: 'home', inert: true, prop: 'anchor', name: 'Pact Anchor', scale: 0.8, obj: 'anchor', when: 'hit', persist: true, clear: { stagger: 6 } } }),
      'blood-rain': circle('bolt', 'Blood Rain', { r: 3.6, wind: 1.2, cd: 5, dmg: 1.2, range: [0, 40], repeat: 4, every: 0.8, retarget: true, air: 'only', h: 'tall' }),
      'final-tithe': ring('nova', 'Final Tithe', { inner: 4.5, r: 16, wind: 2, cd: 14, dmg: 1.6, range: [0, 18] }),
      'creditors-due': cone('breath', "Creditor's Due", { r: 16, angle: 22 * DEG, wind: 1.3, cd: 10, dmg: 1.7, range: [0, 16], air: true }),
    },
    phases: [
      P(1, 'The Ledger Challenged', ['tithe', 'open-vein', 'rending-sweep']),
      P(0.65, 'Release Requested', ['the-tithe-ascends', 'blood-rain', 'creditors-due', 'open-vein', 'tithe', 'rending-sweep'], ['the-tithe-ascends']),
      P(0.3, 'The Agreed Limit', ['the-tithe-ascends', 'blood-rain', 'final-tithe', 'creditors-due', 'tithe', 'rending-sweep'], ['the-tithe-ascends']),
    ],
  },
  // 13 arcane: the stage folds. Plus, then cross; and it steps behind whoever stands farthest.
  'the-unfolded': {
    title: 'The Unfinished Performance', intro: 'The screens turn their painted sides away. The performance is for you.',
    signature: 'fold-plus',
    counter: 'It folds the stage along a plus, then along a cross. Stand between the arms of the plus, then step onto where an arm just was. Both folds dodged leaves it flat for five seconds. When it steps behind the farthest hero, get out of the sweep.',
    moves: {
      'paper-cuts': bolt('bolt', 'Paper Cuts', { wind: 0.8, cd: 7, dmg: 0.6, range: [5, 24], count: 5, spread: 11 * DEG }),
      'fold-plus': line('sweep', 'First Fold', { len: 24, width: 3.6, wind: 1.6, cd: 17, dmg: 1.5, range: [0, 26], repeat: 4, every: 0, fan: true, turn: 90 * DEG, then: 'fold-cross' }),
      'fold-cross': line('sweep', 'Second Fold', { len: 24, width: 3.6, wind: 1.3, cd: 0, dmg: 1.5, repeat: 4, every: 0, fan: true, turn: 90 * DEG, rot: 45 * DEG, keepFacing: true, clean: 5 }),
      'fold-space': self('phase', 'Fold Space', { op: 'blinkBehind', wind: 0.7, cd: 14, range: [0, 40], then: 'folding-sweep' }),
      'folding-sweep': cone('sweep', 'Folding Sweep', { r: 7, angle: 80 * DEG, wind: 1, cd: 0, dmg: 1.5, tired: 0.8 }),
      'torn-pages': circle('bolt', 'Torn Pages', { r: 3.4, wind: 1.2, cd: 12, dmg: 1.2, range: [0, 28], repeat: 5, every: 0.45, fan: true, scatter: 9 }),
      'stage-press': circle('slam', 'Stage Press', { r: 5, wind: 1.4, cd: 8, dmg: 1.5, range: [0, 12], kb: 4 }),
    },
    phases: [
      P(1, 'An Empty House', ['fold-space', 'stage-press', 'paper-cuts']),
      P(0.66, 'Four Endings', ['fold-plus', 'fold-space', 'stage-press', 'paper-cuts'], ['fold-plus']),
      P(0.33, 'The Last Bow', ['fold-plus', 'torn-pages', 'fold-space', 'stage-press', 'paper-cuts'], ['fold-plus']),
    ],
  },
  // 14 time: it rewinds its own wounds unless you break the winding.
  'escapement-engine': {
    title: 'The Standing Order', intro: 'A gate drops. Somewhere inside it, a second hand starts over.',
    signature: 'rewind',
    counter: 'When the Engine winds back, deal a fortieth of its health before the hand completes its turn, or it takes back up to a tenth of its health. Breaking the winding leaves it overwound for five seconds. Tick strikes in front of it, Tock behind: step through.',
    moves: {
      tick: cone('sweep', 'Tick', { r: 14, angle: 90 * DEG, wind: 1.4, cd: 11, dmg: 1.5, range: [0, 14], then: 'tock' }),
      tock: cone('sweep', 'Tock', { r: 14, angle: 90 * DEG, wind: 1.1, cd: 0, dmg: 1.5, rot: 180 * DEG, keepFacing: true }),
      'gear-toss': bolt('bolt', 'Gear Toss', { wind: 0.8, cd: 7, dmg: 0.7, range: [7, 24], repeat: 3, every: 0.4, quiet: true }),
      'quarter-hour': line('slam', 'Quarter Hour', { len: 20, width: 3.4, wind: 1.5, cd: 13, dmg: 1.4, range: [0, 20], repeat: 4, every: 0, fan: true, turn: 90 * DEG, rot: 45 * DEG }),
      rewind: self('roar', 'Rewind', { op: 'rewind', wind: 4.5, cd: 32, range: [0, 60], break: { frac: 0.025, stagger: 5 } }),
      overtime: ring('nova', 'Overtime', { inner: 5, r: 18, wind: 1.9, cd: 15, dmg: 1.6, range: [0, 20] }),
      'closing-gate': line('slam', 'Closing Gate', { len: 26, width: 5, wind: 1.5, cd: 12, dmg: 1.6, range: [0, 26], kb: 6, status: ['slow', 3, 0.3] }),
    },
    phases: [
      P(1, 'Ninety Years Late', ['tick', 'quarter-hour', 'gear-toss']),
      P(0.66, 'The Stolen Minute', ['rewind', 'tick', 'closing-gate', 'gear-toss'], ['rewind']),
      P(0.33, 'Still Counting', ['rewind', 'overtime', 'quarter-hour', 'tick', 'closing-gate', 'gear-toss'], ['rewind'], { windMul: 0.9 }),
    ],
  },
  // 15 tech: a shield fed by sentries, a force lane, and a bombardment you read in order.
  'bulwark-prime': {
    title: 'The Wall That Walks', intro: 'Six feet lock. A projector turns to find the lane you are standing in.',
    signature: 'deploy-sentries',
    counter: 'While a sentry stands, its hull takes barely a third of every blow. Destroy the sentries and the shield collapses for six seconds. Its service arms set a barrier on either side after the force lane: step forward or back, not sideways. The queued strikes paint all five marks at once and fire them in the order they were painted: walk out of the first, not the nearest.',
    moves: {
      'force-lane': line('breath', 'Force Lane', { len: 30, width: 5, wind: 1.4, cd: 9, dmg: 1.7, range: [0, 30], kb: 8, then: 'set-barriers' }),
      'set-barriers': line('slam', 'Barriers Set', { len: 12, width: 2.4, wind: 1.2, cd: 0, dmg: 1, repeat: 2, every: 0, fan: true, turn: 180 * DEG, rot: 90 * DEG, keepFacing: true, linger: { sec: 5, dmg: 0.15 } }),
      'tool-arm': cone('sweep', 'Service Arm', { r: 7, angle: 70 * DEG, wind: 1, cd: 8, dmg: 1.4, range: [0, 7], h: 'low' }),
      'piston-stamp': circle('slam', 'Piston Stamp', { r: 5, wind: 1.4, cd: 10, dmg: 1.5, range: [0, 14], kb: 4 }),
      'rear-vent': cone('breath', 'Rear Vent', { r: 9, angle: 60 * DEG, wind: 1, cd: 0, dmg: 1.3, rot: 180 * DEG, keepFacing: true }),
      'deploy-sentries': mv('summon', 'Deploy Sentries', 'summon', { wind: 1.4, cd: 48, op: 'objective',
        summon: { def: 'impulse-drone', n: 2, per: 0.5, hpFrac: 0.035, ring: 11, prop: 'sentry', name: 'Sentry Node', scale: 0.8, obj: 'sentry', when: 'hit', speed0: true, fields: { dmgMul: 0.5, noFly: true }, persist: true, clear: { stagger: 6 }, aura: { guard: 0.35 } } }),
      lockdown: ring('slam', 'Lockdown Pulse', { inner: 0, r: 8, grow: 8, repeat: 3, every: 0.7, wind: 1.8, cd: 16, dmg: 0.9, range: [0, 24], h: 'low' }),
      bombardment: circle('bolt', 'Queued Strikes', { r: 4.2, wind: 1.7, cd: 13, dmg: 1.3, range: [0, 30], repeat: 5, every: 0.6, fan: true, scatter: 9, h: 'tall' }),
    },
    phases: [
      P(1, 'Defence Priority', ['force-lane', 'piston-stamp', 'tool-arm']),
      P(0.7, 'Isolated Modules', ['deploy-sentries', 'bombardment', 'force-lane', 'tool-arm'], ['deploy-sentries']),
      P(0.35, 'Total Automation', ['deploy-sentries', 'lockdown', 'bombardment', 'piston-stamp', 'force-lane', 'tool-arm'], ['deploy-sentries', 'bombardment']),
    ],
    chain: { 2: { 'tool-arm': 'rear-vent' } }, // the front, then behind it
  },
  // ---- people of the story (STORY_BOSSES): each is the last fight of an arc, and ends when they give way.
  // The patron of the Fold: painted likenesses of herself, and one pair of feet that can be heard.
  'audience-of-one': {
    dmg: BOSS_DMG * 1.3,
    title: 'Patron of the Finished City', intro: 'One chair in the stalls. She bows to it, and the screens turn round.',
    signature: 'likenesses',
    counter: 'Painted likenesses play her part while she works the trap. Only the true patron turns her feet to follow you: strike her before the scene ends and the screens fall, leaving her open for six seconds. The limelight follows you until it narrows; step out then, and she is left standing in her own light.',
    basic: strike('cane', 'claw', { label: 'Cane', wind: 0.75, cd: 2.6 }),
    moves: {
      'prompt-cards': bolt('bolt', 'Prompt Cards', { wind: 0.9, cd: 8, dmg: 0.6, range: [5, 24], count: 3, spread: 14 * DEG, repeat: 2, every: 0.5 }),
      'painted-flats': line('slam', 'Falling Flats', { len: 20, width: 4, wind: 1.5, cd: 12, dmg: 1.4, range: [0, 22], repeat: 3, every: 0, fan: true, turn: 35 * DEG, rot: -35 * DEG }),
      limelight: circle('nova', 'Limelight', { r: 5, wind: 2.8, cd: 17, dmg: 1.6, range: [0, 32], follow: true, lock: 1, clean: 4 }),
      footlights: ring('sweep', 'Footlights', { inner: 4.5, r: 13, wind: 1.6, cd: 14, dmg: 1.3, range: [0, 14], h: 'low' }),
      'stage-left': self('phase', 'Stage Left', { op: 'blink', wind: 0.6, cd: 13, range: [0, 6], tired: 0.8 }),
      likenesses: circle('nova', 'The Scene Entire', { at: 'home', r: 30, wind: 6.5, cd: 34, dmg: 1.9, h: 'tall', range: [0, 60], op: 'mirror', images: 2, break: { frac: 0.02, stagger: 6 } }),
      curtain: line('sweep', 'Curtain', { len: 26, width: 6, wind: 1.7, cd: 15, dmg: 1.5, range: [0, 26], kb: 5, then: 'bow' }),
      bow: self('roar', 'Takes a Bow', { wind: 0.8, cd: 0, tired: 2.5 }), // habit: she cannot leave a scene without one
    },
    phases: [
      P(1, 'Private Performance', ['painted-flats', 'stage-left', 'prompt-cards']),
      P(0.66, 'Competing Stories', ['likenesses', 'limelight', 'painted-flats', 'prompt-cards'], ['likenesses']),
      P(0.33, 'The Vote', ['likenesses', 'curtain', 'limelight', 'footlights', 'prompt-cards'], ['likenesses']),
    ],
  },
  // The marshal of the relief convoy: safe windows that open and shut, and two signals jammed against each other.
  'final-schedule': {
    title: 'Marshal of the Relief', intro: 'He looks at his watch, not at you. The gates on the Mile begin to close.',
    signature: 'two-convoys',
    counter: 'The gates work by turns: step out when the near ground is painted, then straight back in. While a signal is jammed the harness carries most of every blow for him; free both signals and it runs down, leaving him open for six seconds. The convoy comes through twice on the line you stand on. Let it pass.',
    basic: strike('staff', 'claw', { label: 'Staff', wind: 0.7, cd: 2.4 }),
    moves: {
      'near-gate': circle('slam', 'Near Gate', { at: 'self', r: 7, wind: 1.5, cd: 12, dmg: 1.4, range: [0, 16], then: 'far-gate' }),
      'far-gate': ring('nova', 'Far Gate', { inner: 7, r: 18, wind: 1.5, cd: 0, dmg: 1.4 }),
      'staff-stop': cone('sweep', 'Full Stop', { r: 7, angle: 65 * DEG, wind: 1, cd: 9, dmg: 1.3, range: [0, 7], h: 'low' }),
      'quick-march': line('charge', 'Quick March', { len: 14, width: 2.6, wind: 1, cd: 11, dmg: 1.4, range: [6, 15], rush: true, tired: 1.6 }),
      'convoy-through': line('slam', 'Convoy Through', { len: 30, width: 5.5, wind: 1.8, cd: 16, dmg: 1.5, range: [0, 30], repeat: 2, every: 1.6, retarget: true, kb: 6 }),
      // Three, because a story fight halves what is called: in the Mile there are two.
      'two-convoys': mv('summon', 'Two Convoys', 'summon', { wind: 1.4, cd: 48, op: 'objective',
        summon: { def: 'pendulum-construct', n: 3, per: 0.5, hpFrac: 0.03, ring: 10, inert: true, prop: 'signal', name: 'Jammed Signal', scale: 0.8, obj: 'signal', when: 'hit', persist: true, clear: { stagger: 6 }, aura: { guard: 0.4 } } }),
      'minute-marks': circle('bolt', 'Minute Marks', { r: 3.6, wind: 1.4, cd: 13, dmg: 1.2, range: [0, 30], repeat: 5, every: 0.5, fan: true, scatter: 8 }),
    },
    phases: [
      P(1, 'Alternating Windows', ['near-gate', 'quick-march', 'staff-stop']),
      P(0.66, 'Two Convoys', ['two-convoys', 'convoy-through', 'near-gate', 'quick-march', 'staff-stop'], ['two-convoys']),
      P(0.33, 'The Last Window', ['two-convoys', 'minute-marks', 'convoy-through', 'near-gate', 'staff-stop'], ['two-convoys'], { windMul: 0.9 }),
    ],
  },
};

function build(id, raw, def) {
  const arch = FIGHT[def.archetype];
  const moves = {};
  for (const [k, m] of Object.entries(raw.moves)) moves[k] = { id: k, ...m };
  const basic = raw.basic ? { ...raw.basic } : { ...arch.basic, dmg: 0.5, cd: 2.4, wind: Math.max(0.7, arch.basic.wind) };
  const phases = raw.phases;
  return { id, element: OATH_BY_ID[def.oath].element, hp: SOLO_HP, dmg: BOSS_DMG, enrage: ENRAGE_S, gap: 1.6, ...raw, basic, moves, phases, flight: 'script' };
}

/** One script per Oath boss and per story boss, keyed by creature id. creature-client reads `title`, and each move's `label`, `shape` and `as`. */
export const BOSS_SCRIPTS = Object.fromEntries(Object.entries(RAW).map(([id, raw]) => [id, build(id, raw, CREATURE_BY_ID[id])]));

const RIFT_MOVES = [
  line('sweep', 'Rift Lances', { id: 'rift-lances', len: 18, width: 2.4, wind: 1.3, cd: 16, dmg: 1.4, range: [0, 18], repeat: 3, every: 0, fan: true, turn: 30 * DEG, rot: -30 * DEG }),
  ring('nova', 'Rift Collapse', { id: 'rift-collapse', inner: 4, r: 13, wind: 1.9, cd: 18, dmg: 1.6, range: [0, 14] }),
  circle('bolt', 'Rift Rain', { id: 'rift-rain', r: 3.2, wind: 1.1, cd: 18, dmg: 1.1, range: [0, 24], repeat: 3, every: 0.7, retarget: true }),
];
const scripted = (list) => Object.fromEntries(list.map((m) => [m.id, m]));

/**
 * Rift Warden: its archetype's whole kit plus one to three rift moves, and a call for help below half. `turn` picks which
 * rift moves and affixes this one carries; without it they follow the tier.
 */
export function wardenScript(def, tier, turn = tier) {
  const arch = FIGHT[def.archetype];
  const own = arch.moves.filter((m) => m.air !== 'dive');
  const rift = [0, 1, 2].slice(0, tier >= 7 ? 3 : tier >= 4 ? 2 : 1).map((k) => RIFT_MOVES[(turn + k) % 3]);
  const call = mv('summon', 'Rift Call', 'summon', { id: 'rift-call', wind: 1.2, cd: 60, summon: { def: 'common', n: 1, per: 0.5, hp: 0.6, ring: 6, when: 'hit' } });
  const ids = [...rift, ...own].map((m) => m.id);
  return {
    id: `warden-${def.id}-${tier}${turn === tier ? '' : `-${turn}`}`, title: 'Rift Warden', intro: null, element: OATH_BY_ID[def.oath].element, gap: 4.5, basic: arch.basic,
    moves: scripted([...rift, ...own, call]), flight: 'archetype', warden: true,
    phases: [P(1, 'Sealed', ids), P(0.5, 'Torn', ids, tier >= 3 ? ['rift-call'] : [])],
  };
}
/** Affixes a warden of this tier carries: one, two from tier 4, three from tier 8, rotating so no two tiers read alike. */
export const wardenAffixes = (tier, turn = tier) => { const pool = AFFIX_IDS.filter((a) => a !== 'linked' && a !== 'shielded'); /* a tear is on a clock: nothing that only stalls */ return Array.from({ length: tier >= 8 ? 3 : tier >= 4 ? 2 : 1 }, (_, k) => pool[(turn + k) % pool.length]); };

/**
 * The finale of the opening story: the realm guardian's own script, and one thing that must be answered. The hand closes on
 * where the hero stands: slow, wide, painted for three seconds. Walk out and the echo has spent itself (it staggers);
 * stand in it and a third of the hero's health is gone, whatever their level.
 */
export const HAND_SHARE = 0.42;
const finales = new Map();
export function finaleScript(sc) {
  if (!finales.has(sc.id)) {
    const hand = circle('nova', 'The Closing Hand', { id: 'closing-hand', r: 6.5, wind: 3, cd: 12, dmg: 1, range: [0, 60], op: 'hand', clean: 4 });
    finales.set(sc.id, { ...sc, moves: { ...sc.moves, 'closing-hand': hand },
      phases: sc.phases.map((ph) => ({ ...ph, moves: ['closing-hand', ...ph.moves], enter: ['closing-hand', ...(ph.enter ?? [])] })) });
  }
  return finales.get(sc.id);
}

/** Herald: a roaming world boss built on its archetype, with a quake to jump and a call that scales with the crowd. */
export function heraldScript(def) {
  const arch = FIGHT[def.archetype];
  const own = arch.moves.filter((m) => m.air !== 'dive');
  const quake = ring('slam', "Herald's Tread", { id: 'herald-tread', inner: 0, r: 7, grow: 7, repeat: 3, every: 0.8, wind: 1.7, cd: 14, dmg: 1, range: [0, 20], h: 'low' });
  const call = mv('summon', "Herald's Call", 'summon', { id: 'herald-call', wind: 1.4, cd: 50, summon: { def: 'veteran', n: 1, per: 0.5, hp: 0.7, ring: 7, when: 'hit' } });
  const decree = circle('nova', 'Decree', { id: 'herald-decree', r: 5.5, wind: 2.4, cd: 18, dmg: 1.7, range: [0, 30], follow: true, lock: 0.9 });
  const ids = ['herald-tread', ...own.map((m) => m.id)];
  return {
    id: `herald-${def.id}`, title: `Herald of ${OATH_BY_ID[def.oath].name}`, intro: 'The road goes quiet. The Herald has seen you.', element: OATH_BY_ID[def.oath].element,
    hp: 0.45, dmg: 0.5, enrage: 600, gap: 1.8, basic: { ...arch.basic, dmg: 0.5 }, moves: scripted([quake, call, decree, ...own]), flight: 'archetype', herald: true,
    phases: [P(1, 'The Road', ids), P(0.5, 'The Reckoning', ['herald-decree', ...ids], ['herald-call'])],
  };
}

// ------------------------------------------------------------------------------------------------ runtime
const view = (m) => ({ id: m.id, name: m.name, title: m.script.title, phase: m.bs ? m.bs.phase + 1 : 1, phases: m.script.phases.length, ...(m.echo && { echo: true }) });
const bossEv = (S, m, op, extra) => S.ev({ type: 'boss', op, ...view(m), ...extra }, m.x, m.z);

function setPhase(S, m, i) {
  const sc = m.script, ph = sc.phases[i];
  m.bs.phase = i;
  m.moves = ph.moves.map((id) => sc.moves[id]).filter(Boolean);
  m.windMul = ph.windMul ?? 1;
  m.pow = (1 + 0.1 * i) * (m.bs.enraged ? 1.5 : 1);
  const chain = sc.chain?.[i];
  m.bs.chain = chain ?? null;
  for (const id of ph.enter ?? []) if (sc.moves[id]) m.bs.forced.push(sc.moves[id]);
}

/** Seconds a guardian stands warded while one phase turns into the next: a breath for both, and the mark of a new fight. */
export const TURN_S = 2.6;
/** Health a scripted creature cannot be taken below in one phase: every phase is met, however hard the blow. Method of the creature. */
export function phaseFloor() {
  const next = this.script.phases[(this.bs?.phase ?? 0) + 1];
  return next ? Math.floor(next.at * this.mhp) : 0;
}
/** Who comes second: one that walks. A thing that circles overhead only draws a melee hero away from the fight. */
function secondOf(m, want) {
  const kin = (want > 1 ? ['veteran', 'common', 'elite'] : ['common', 'veteran', 'elite']).map((role) => CREATURES.find((c) => c.oath === m.oath && c.role === role));
  return (kin.find((c) => c && !(FIGHT[c.archetype].hover > 0) && !FIGHT[c.archetype].fly) ?? kin[0]).id;
}
function turn(S, m, on) {
  m.bs.turnUntil = on ? S.t + (m.script.warden ? TURN_S / 2 : TURN_S) * 1000 : 0;
  if (m.bs.guard < 1) return; // its own ward is already showing
  m.pub = { ...m.pub, shielded: on };
  S.ev({ type: 'boss', op: 'shield', on, ...view(m) }, m.x, m.z);
}

function partySize(S, m) {
  let n = 0;
  S.pgrid.forEachNear(m.x, m.z, 55, (p) => { if (p.alive && (p.x - m.x) ** 2 + (p.z - m.z) ** 2 < 55 * 55 && (!m.scope || inScope(m.scope, p)) && hostile(m, p)) n++; });
  for (const id of m.threat.keys()) { const e = S.ents.get(id); if (e?.k === 'p' && (e.x - m.x) ** 2 + (e.z - m.z) ** 2 >= 55 * 55) n++; }
  return Math.max(1, Math.min(8, n));
}

function scaleTo(m, n) {
  const bs = m.bs;
  if (n <= bs.n || !bs.scales) { bs.n = Math.max(bs.n, n); return; }
  const frac = m.hp / m.mhp;
  bs.n = n;
  m.mhp = Math.round(bs.hp1 * PARTY_HP[n - 1]);
  m.hp = Math.max(1, Math.round(m.mhp * frac));
}

/** Solo health for a scripted lair or world boss (before anyone engages it). */
export function soloHealth(m) {
  if (!m.script?.hp || !(m.lair || m.worldBoss)) return;
  m.mhp = m.hp = Math.round(m.mhp * m.script.hp);
}

/** A scripted creature takes notice: the intro beat, party scaling, phase one. */
/** The opening finale teaches, it does not wall anyone in: each time it has felled this hero it comes back with less, down to THIN_LEAST. */
export const THIN = 0.2, THIN_LEAST = 0.4;
function thin(S, m, t) {
  const falls = t?.finaleFalls ?? 0, left = Math.max(THIN_LEAST, 1 - THIN * falls);
  m.whole ??= m.mhp; m.thin = left; m.dmgMul = left;
  m.mhp = m.hp = Math.round(m.whole * left);
  if (falls) S.sysTo(t, 'The echo is thinner than it was. Step out when the ground is marked.');
}
export function bossStart(S, m, t) {
  const sc = m.script;
  if (m.finale) thin(S, m, t);
  const story = !!m.camp?.storyEncounter || !!sc.warden; // short beats where a clock is running
  m.bs = { phase: 0, n: 1, hp1: m.mhp, scales: !!(m.lair || m.worldBoss), started: S.t, enrageAt: sc.enrage && !story ? S.t + sc.enrage * 1000 : Infinity, enraged: false, forced: [], hist: [], nextSec: 0, obj: null, guard: 1, turnUntil: 0, aloft: false };
  setPhase(S, m, 0);
  scaleTo(m, partySize(S, m));
  bossEv(S, m, 'intro', { text: sc.intro ?? null, marks: sc.phases.slice(1).map((p) => p.at), ...(Number.isFinite(m.bs.enrageAt) && { enrageIn: Math.round((m.bs.enrageAt - S.t) / 1000) }) });
  m.gcd = S.t + (story ? 1500 : 3000);
  startMove(S, m, { id: 'intro', as: 'roar', label: sc.title, shape: 'self', wind: story ? 1 : 1.8 }, t);
}

/** Stagger: the vulnerability window. The creature drops what it is doing (and out of the sky) and takes more damage. */
export function stagger(S, m, sec, why) {
  if (m.casting) cancelCast(S, m, 'broken');
  const hover = m.fight?.hover ?? 0;
  if (m.alt > hover + 0.5) { m.altGoal = hover; m.fallen = true; }
  if (m.bs) { m.bs.aloft = false; m.bs.forced.length = 0; }
  if (m.fl === 'air') { m.fl = 'ground'; m.flAt = S.t + (sec + (m.fight.fly?.ground ?? 4)) * 1000; }
  applyStatus(S, m, 'expose', sec, 0.35, null);
  m.strikeUntil = S.t + sec * 1000;
  m.gcd = Math.max(m.gcd, S.t + sec * 1000 + 600);
  m.anim = 'hit';
  if (m.script) bossEv(S, m, 'break', { sec, why });
}

function clearObjective(S, m, won) {
  const o = m.bs.obj;
  m.bs.obj = null; m.bs.guard = 1;
  if (o.aura?.guard) { m.pub = { ...m.pub, shielded: false }; S.ev({ type: 'boss', op: 'shield', on: false, ...view(m) }, m.x, m.z); }
  if (won && o.clear) stagger(S, m, o.clear.stagger, 'cleared');
}

/** Once per tick for an engaged scripted creature: party size, phase changes, objectives, the enrage. */
export function bossTick(S, m) {
  const bs = m.bs, sc = m.script;
  if (S.t >= bs.nextSec) {
    bs.nextSec = S.t + 1000;
    scaleTo(m, partySize(S, m));
    bs.hist.push(m.hp); if (bs.hist.length > 10) bs.hist.shift();
    if (bs.obj?.aura?.heal) { const live = bs.obj.adds.filter((a) => a.alive).length; if (live) heal(S, m, m, m.mhp * bs.obj.aura.heal * live); }
  }
  if (bs.obj) {
    const live = bs.obj.adds.some((a) => a.alive);
    if (!live) clearObjective(S, m, bs.obj.adds.every((a) => !a.expired));
  }
  const frac = m.hp / m.mhp;
  let want = bs.phase;
  if (bs.turnUntil && S.t >= bs.turnUntil) turn(S, m, false);
  if (want + 1 < sc.phases.length && frac <= sc.phases[want + 1].at) want++; // one at a time
  if (want > bs.phase) {
    setPhase(S, m, want);
    bossEv(S, m, 'phase', { text: sc.phases[want].name });
    S.system(`${m.name}: ${sc.phases[want].name}.`, m.x, m.z, 400, m.scope);
    turn(S, m, true);
    // An echo in a story does not come alone twice: a second attacker answers each change of phase.
    if (m.echo && !(sc.phases[want].enter ?? []).some((id) => sc.moves[id]?.summon)) spawnAdds(S, m, { def: secondOf(m, want), n: 2, hp: want > 1 ? 1 : 1.5, ring: 8 });
  }
  if (!bs.enraged && S.t >= bs.enrageAt) {
    bs.enraged = true;
    m.pow *= 1.5;
    applyStatus(S, m, 'haste', 3600, 0.3, m);
    bossEv(S, m, 'enrage');
    S.system(`${m.name} is out of patience.`, m.x, m.z, 400, m.scope);
  }
  if (bs.aloft && S.t >= bs.aloftUntil && !m.casting && !bs.forced.length) {
    // Nobody brought it down: it lands of its own accord, winded but not broken.
    bs.aloft = false; m.altGoal = m.fight?.hover ?? 0; m.strikeUntil = S.t + 3000;
    if (bs.obj) { for (const a of bs.obj.adds) if (a.alive) { a.expired = true; S.despawnMob(a); } }
  }
}

/** Leash reset or respawn: the fight is forgotten. */
export function bossReset(S, m) {
  if (!m.bs) return;
  const was = m.bs;
  m.bs = null;
  if (was.scales) m.mhp = was.hp1;
  if (m.pub?.shielded) m.pub = { ...m.pub, shielded: false };
  m.windMul = 1; m.moves = [];
  if (m.alive) S.ev({ type: 'boss', op: 'reset', ...view(m) }, m.x, m.z);
}
export const bossDown = (S, m) => { if (m.script) { bossEv(S, m, 'down', { ms: m.bs ? Math.round(S.t - m.bs.started) : 0 }); m.bs = null; } };

/** Called by the move engine when a scripted creature's cast has fully resolved. */
export function scriptMoveDone(S, m, cast) {
  const mv = cast.mv, bs = m.bs;
  if (!bs) return;
  if (cast.adds && mv.summon?.persist) {
    bs.obj = { adds: cast.adds, clear: mv.summon.clear, aura: mv.summon.aura };
    if (mv.summon.aura?.guard) { bs.guard = mv.summon.aura.guard; m.pub = { ...m.pub, shielded: true }; S.ev({ type: 'boss', op: 'shield', on: true, ...view(m) }, m.x, m.z); }
  }
  if (mv.clean && cast.hits === 0 && cast.near && S.ents.get(cast.tgt)?.alive) { stagger(S, m, mv.clean, 'clean'); return; }
  const next = bs.chain?.[mv.id] ?? mv.then;
  if (next && m.script.moves[next]) bs.forced.unshift(m.script.moves[next]);
}
/** Called when a break bar fills or the last objective add of a cast dies. */
export function scriptBroken(S, m, cast) {
  const b = cast.mv.break ?? cast.mv.summon?.clear;
  stagger(S, m, b?.stagger ?? 5, 'broken');
}

// ------------------------------------------------------------------------------------------------ signature hooks
OPS.takeoff = {
  hit(S, m, it) { if (m.echo || !m.bs) return; const mv = it.cast.mv; m.altGoal = mv.alt ?? 8; m.bs.aloft = true; m.bs.aloftUntil = S.t + (mv.aloft ?? 30) * 1000; },
};
OPS.land = { hit(S, m) { m.altGoal = m.fight?.hover ?? 0; if (m.bs) m.bs.aloft = false; } };
OPS.objective = {};
OPS.hand = { pre(S, m, it, tgt) { if (tgt?.mhp) it.amount = tgt.mhp * HAND_SHARE * (m.thin ?? 1); } };
OPS.polarity = {
  pre(S, m, it, tgt) { if (tgt?.alive && Math.hypot(tgt.x - m.x, tgt.z - m.z) <= 7) { it.amount *= 0.35; it.cast.grounded = true; } },
  done(S, m, cast) { if (cast.grounded) stagger(S, m, 5, 'grounded'); else applyStatus(S, m, 'empower', 14, 0.15, m); },
};
OPS.burrow = {
  start(S, m) { m.invuln = true; m.sub = true; },
  pre(S, m, it) { const t = it.tele; m.x = t.x; m.z = t.z; m.y = S.groundY(m.x, m.z) + (m.alt || 0); S.grid.move(m); m.invuln = false; m.sub = false; },
  cancel(S, m) { m.invuln = false; m.sub = false; },
};
OPS.rewind = {
  hit(S, m) {
    const best = Math.max(m.hp, ...(m.bs?.hist ?? []));
    const back = Math.min(best - m.hp, m.mhp * 0.1);
    if (back > 0) { m.hp += back; S.ev({ type: 'heal', src: m.id, dst: m.id, amount: Math.round(back), rewind: true }, m.x, m.z); }
  },
};
OPS.blinkBehind = {
  hit(S, m) {
    // Step behind whoever stands farthest away.
    let far = null, fd = -1;
    for (const id of m.threat.keys()) { const e = S.ents.get(id); if (!e?.alive) continue; const d = Math.hypot(e.x - m.x, e.z - m.z); if (d > fd) { fd = d; far = e; } }
    if (!far) return;
    const back = (far.ry ?? 0) + Math.PI;
    m.x = far.x + Math.sin(back) * 4; m.z = far.z + Math.cos(back) * 4; m.y = S.groundY(m.x, m.z) + (m.alt || 0);
    m.ry = Math.atan2(far.x - m.x, far.z - m.z);
    m.threat.set(far.id, Math.max(...m.threat.values()) + 1);
    S.grid.move(m);
  },
};
OPS.mirror = {
  start(S, m, cast) {
    const n = cast.mv.images ?? 3, slots = n + 1, r = 11, a0 = S.rng() * Math.PI * 2, mine = Math.floor(S.rng() * slots);
    const at = (k) => { const a = a0 + (k / slots) * Math.PI * 2; return [m.home.x + Math.cos(a) * r, m.home.z + Math.sin(a) * r]; };
    cast.images = [];
    for (let k = 0; k < slots; k++) {
      const [x, z] = at(k);
      if (k === mine) { m.x = x; m.z = z; m.y = S.groundY(x, z) + (m.alt || 0); S.grid.move(m); continue; }
      const img = spawnAdds(S, m, { def: m.def.id, n: 1, per: 0, ring: 0, inert: true, name: m.name, scale: 1, lvl: 0, fields: { image: true } })[0];
      img.x = x; img.z = z; img.y = S.groundY(x, z) + (m.alt || 0); img.alt = m.alt; img.altGoal = m.altGoal;
      img.mhp = m.mhp; img.hp = img.hp0 = m.hp; img.ry = Math.atan2(m.home.x - x, m.home.z - z); img.anim = 'cast';
      img.pub = { ...img.pub, ...m.pub };
      S.grid.move(img);
      cast.images.push(img);
    }
    cast.startHp = m.hp;
  },
  tick(S, m, cast) { const t = S.ents.get(cast.tgt); if (t?.alive) m.ry = Math.atan2(t.x - m.x, t.z - m.z); },
  done(S, m, cast) { for (const i of cast.images ?? []) if (S.ents.has(i.id)) S.despawnMob(i); },
  cancel(S, m, cast) { for (const i of cast.images ?? []) if (S.ents.has(i.id)) S.despawnMob(i); },
};
/** A struck mirror image bursts: its shadow weakens whoever cut it. */
export function popImage(S, img) {
  let who = null, top = -1;
  for (const [id, v] of img.threat) { const e = S.ents.get(id); if (e?.alive && v > top) { top = v; who = e; } }
  S.ev({ type: 'cast', src: img.id, ability: 'mob/phase', move: 'image-burst', as: 'phase', wind: 0, slot: -1, castTime: 0, aim: { x: img.x, y: img.y, z: img.z }, dir: { x: 0, z: 1 }, element: img.element }, img.x, img.z);
  if (who) { applyStatus(S, who, 'weaken', 5, 0.2, null); dealDamage(S, null, who, 6 + img.lvl * 2, 'shadow', 'mob/phase', { dot: true }); }
  S.despawnMob(img);
}
export { HEIGHT_REACH };
