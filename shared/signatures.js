// The signature of each Oath: what the Attack button throws, and how it cuts. An Oath, not a class or a weapon,
// decides both. The weapon in hand still sets rhythm, reach and damage (weapon-classes.js); the Oath sets the thing
// you see. Every hero owns both halves: at arm's length the press is the Oath's strike, past it the Oath's shot.
// Read by the simulation (which half a press is) and by the client (what it looks like, how the body moves).
import { OATHS } from './oaths.js';

/** How far a blade throws its signature, and what it is worth beside a blow landed in person. */
export const SHOT = Object.freeze({ range: 18, power: 0.7, radius: 0.6, turn: 4.5 });
/** How near a caster's target must stand to be struck instead of shot at, in metres past its own body. */
export const STRIKE = Object.freeze({ range: 1.7, radius: 1.6, arcCos: 0.34, targets: 2, falloff: 0.5 });
/** Every melee reach in the simulation runs this far past the listed range. */
const ARM = 0.8;

// shot.name / strike.name: what players may be told. flight: the path (three/signature-flight.js). speed: m/s.
// clips: the body's own three-beat chain. quick: the same for a weapon too fast for the long takes.
// body: how the whole figure moves through a strike (three/signature-flight.js `bodyMotion`).
const S = (shot, flight, speed, strike, body, clips, quick) => Object.freeze({
  shot: Object.freeze({ name: shot, flight, speed }), strike: Object.freeze({ name: strike, body, clips, quick }),
});
const A = 'attack_1', B = 'attack_2', C = 'attack_3', D = 'attack_4', SLAM = 'heavy_slam', DASH = 'dash_strike', PALM = 'cast_release';
const BY_ELEMENT = Object.freeze({
  fire:   S('Kiln Comet',        'comet',  32, 'Furnace Fan',      'stoke',  [B, A, D],       [B, A, B]),
  frost:  S('Rime Lances',       'lances', 44, 'Icebreak',         'plant',  [C, C, SLAM],    [A, C, A]),
  storm:  S('Relay Fork',        'fork',   52, 'Thunder Snap',     'blink',  [DASH, A, DASH], [A, B, DASH]),
  water:  S('Tide Serpent',      'swim',   28, 'Undertow',         'sway',   [B, B, C],       [B, A, B]),
  earth:  S('Choir Stone',       'bound',  26, 'Fault Maul',       'heave',  [SLAM, C, SLAM], [C, A, C]),
  wind:   S('Reed Chakram',      'curve',  40, 'Fourfold Gale',    'whirl',  [B, A, B],       [B, A, B]),
  nature: S('Graft Seed',        'spiral', 30, 'Bramble Lash',     'uncoil', [B, C, B],       [B, A, B]),
  poison: S('Bitterglass Flask', 'lob',    24, 'Viper Bite',       'lunge',  [A, DASH, A],    [A, A, DASH]),
  light:  S('Daybreak Spear',    'spear',  58, 'Dawn Cross',       'rise',   [C, B, D],       [C, B, A]),
  cosmic: S('Bound Moon',        'orbit',  26, 'Orrery Swing',     'float',  [B, D, SLAM],    [B, A, B]),
  shadow: S('Court Raven',       'raven',  34, 'Three Talons',     'stoop',  [DASH, B, C],    [A, B, A]),
  blood:  S('Sanguine Barb',     'barb',   46, 'Harvest Hooks',    'reap',   [A, B, D],       [A, B, A]),
  arcane: S('Folded Hand',       'cards',  34, 'Mirror Blades',    'gesture', [PALM, A, PALM], [A, PALM, A]),
  time:   S('Escapement Wheel',  'tick',   30, 'Stopped Hour',     'stutter', [A, C, D],       [A, B, A]),
  tech:   S('Impulse Slug',      'rail',   60, 'Piston Drive',     'recoil', [C, A, SLAM],    [A, A, C]),
});

export const SIGNATURES = Object.freeze(OATHS.map((o) => Object.freeze({ oath: o.id, element: o.element, ...BY_ELEMENT[o.element] })));
const BY_OATH = Object.freeze(Object.fromEntries(SIGNATURES.map((s) => [s.oath, s])));
/** The signature of an Oath id; an unknown one has none. */
export const signatureOf = (oath) => BY_OATH[oath] ?? null;

/** A weapon class that sets down a helper has no arm to swing or throw with: the helper does its work. */
const owns = (basic) => basic?.kind === 'basic' && basic.form !== 'deploy';

/** The Oath's shot thrown with a melee basic: same rhythm, longer reach, a lighter blow. */
export function signatureShot(basic, oath) {
  const sig = signatureOf(oath); if (!sig || !owns(basic) || basic.shape !== 'melee') return null;
  return { ...basic, name: sig.shot.name, shape: 'projectile', form: 'signature', range: SHOT.range, radius: SHOT.radius, speed: sig.shot.speed, turn: SHOT.turn,
    damage: Math.round(basic.damage * SHOT.power * 100) / 100, targets: 1, clips: ['cast_projectile', 'cast_release'] };
}
/** The Oath's strike made with a basic that shoots: same rhythm, same blow, at arm's length. */
export function signatureStrike(basic, oath) {
  const sig = signatureOf(oath); if (!sig || !owns(basic) || basic.shape !== 'projectile') return null;
  return { ...basic, name: sig.strike.name, shape: 'melee', form: 'signature', ...STRIKE, clips: strikeClips(oath, basic.cooldown) };
}
/** The Oath's own chain of body movements, quick ones for a quick weapon. */
export function strikeClips(oath, cooldown = 1) {
  const s = signatureOf(oath)?.strike; return s ? cooldown < 0.7 ? s.quick : s.clips : null;
}

/**
 * Which half of the signature a press is. `gap` is the distance between the two centres, `radius` the target's body.
 * Returns the basic itself when it already fits. The simulation and the client ask the same question.
 */
export function basicFor(basic, oath, gap, radius = 0.5) {
  if (!owns(basic) || !Number.isFinite(gap)) return basic;
  if (basic.shape === 'melee') return gap > basic.range + ARM + radius ? signatureShot(basic, oath) ?? basic : basic;
  return gap <= STRIKE.range + ARM + radius ? signatureStrike(basic, oath) ?? basic : basic;
}
