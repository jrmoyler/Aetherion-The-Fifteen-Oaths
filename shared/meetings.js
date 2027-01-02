// Elements that meet. Two elements side by side leave each other alone; only a piece of matter made to answer one does.
// Fifteen such pieces stand about the country, one for each element, and each answers a technique of any of the fifteen in
// its own way: the 120 pairs of AETHERION_CANON/07 INTERACTION_RULES, each with its two directions (a pair with itself has one).
// Pure data. Rules: sim/meetings.js. What a hero reads of it: game/src/ui/openworld/meetingWords.js.
import { ELEMENTS } from './ability-elements.js';

/** The answering piece of each element, in Oath order. r is its footprint in metres. */
export const MATTER = Object.freeze([
  ['hearth', 'coal hearth', .8], ['ice', 'ice block', .9], ['relay', 'relay post', .6], ['cistern', 'stone cistern', 1], ['keystone', 'keyed stone', .9],
  ['harp', 'wind harp', .8], ['graft', 'graft bed', 1], ['still', 'reagent still', .7], ['lamp', 'ward lamp', .6], ['weight', 'hung weight', .9],
  ['veil', 'veil frame', .9], ['bowl', 'vow bowl', .7], ['screen', 'painted screen', .9], ['clock', 'standing clock', .7], ['press', 'press engine', .9],
].map(([sub, name, r], i) => Object.freeze({ sub, name, r, i, element: ELEMENTS[i] })));
export const MATTER_BY_SUB = Object.freeze(Object.fromEntries(MATTER.map((m) => [m.sub, m])));

/**
 * What an answer does, in letters. None adds damage: the canon keeps every pair's multiplier at one.
 *   S screen  L slow  H hold  T stop  P push  U pull  K weaken      (foes)
 *   M mend    Q quicken  G power  C cleanse  W ward  D sooner       (whoever stands by it, on the striker's side)
 */
export const KINDS = Object.freeze({ S: 'screen', L: 'slow', H: 'hold', T: 'stop', P: 'push', U: 'pull', K: 'weaken', M: 'mend', Q: 'quicken', G: 'power', C: 'cleanse', W: 'ward', D: 'sooner' });
/** One row per element that strikes; one letter per piece it strikes, both in Oath order. */
const ANSWERS = [
  /* fire   */ 'MLTSLPCKWPSMKDQ', /* frost  */ 'CSKHTLLDWPKMSLL', /* storm  */ 'TCGTGQMKWUKMSDQ', /* water  */ 'CLGMLSMCMPKMSDQ', /* earth  */ 'WSGSWDMCKUHGSPW',
  /* wind   */ 'PLQSTPMKWQKQKDQ', /* nature */ 'WMCLHSMCWSSMKDQ', /* poison */ 'CQKKLKHGWLKCKDK', /* light  */ 'WTCCKQMCWGKMKGW', /* cosmic */ 'PSUUHLQUGHQWULL',
  /* shadow */ 'SLKKQDSKSQSCKQS', /* blood  */ 'WMGMWQMCWWCGWDQ', /* arcane */ 'KSUKSUKCKKSWSDK', /* time   */ 'DHDPPQDLGLQMKLP', /* tech   */ 'PTGPTPCWWPUQTDP',
];
const AT = Object.freeze(Object.fromEntries(ELEMENTS.map((e, i) => [e, i])));
export const indexOf = (element) => AT[element] ?? -1;
/** The letter for element i striking matter j. */
export const answer = (i, j) => ANSWERS[i][j];
/** A directed meeting as one number, for saves: 0..224. */
export const code = (i, j) => i * 15 + j;
/** Its canon record: interaction-AA-BB, the lower Oath first. */
export const recordOf = (i, j) => `interaction-${[i, j].sort((a, b) => a - b).map((n) => String(n + 1).padStart(2, '0')).join('-')}`;

/** The canon's ceilings for any one answer: 4 m, 10 s, 6 m of movement. Everything here stays inside them. */
export const MEET = Object.freeze({
  r: 4, life: 6000, brief: 1500, rest: 24000, // ms it lasts (brief: answers that act at once), and ms before it can answer again
  screen: 2.2, slow: .3, hold: 1.1, stop: .7, shove: 3, weaken: .15, haste: .2, mend: .015, power: .15, ward: .12, sooner: 1500, toll: .04, // toll: share of their own health a hero of Blood pays to wake a piece
});
