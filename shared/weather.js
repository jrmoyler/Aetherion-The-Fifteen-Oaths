// The weather of the fifteen realms: one state a realm from the world's seed and the server's clock, so the simulation, the
// sky over every player and the forecast all read the same thing and nothing has to be sent. The shape of a front is
// shared/realm-weather.js; here each realm keeps its own hours, and some fronts are strong while others blow past dry.
// Canon: 21 DYNAMIC_WEATHER_SYSTEM. What falls is never dangerous in itself and never counts as somebody's technique.
import { OATHS, OATH_BY_ID } from './oaths.js';
import { realmWeather } from './realm-weather.js';

export const FRONT_DAY = 2400000;            // ms in which a realm's weather goes round once: four fronts
const HOUR = FRONT_DAY / 24, STEP = 10000, AHEAD = 90;  // the forecast looks a quarter of an hour ahead
export const DRYING = 420000;                // ms wet ground takes to dry after the sky has cleared
/** The flash floods, sea fog and short wet spells the climate records give to the dry realms. */
const RARE = { 'oath-05': 'rain', 'oath-11': 'mist', 'oath-12': 'rain', 'oath-14': 'rain' };
const hash = (a, b) => { let n = Math.imul(a ^ Math.imul(b + 1, 0x9e3779b1), 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

/** [kind, amount 0..1] over a realm at server time t (ms). */
export function weatherAt(seed, oath, t) {
  const o = OATH_BY_ID[oath], n = o.index, hours = t / HOUR + hash(seed, n) * 24;
  const rare = RARE[oath], [kind, k] = realmWeather(rare ? 'forest' : o.biome, hours % 24);
  if (kind === 'clear') return [kind, 0];
  // Which front this is, counted from calm to calm (the same wave realm-weather.js rides).
  const turn = hours * Math.PI / 12, ph = (turn * 4 + 1.8 * Math.sin(turn)) / (2 * Math.PI) + .25;
  // Dry country has weather too, but only one front in four comes to anything.
  if (rare) return hash(seed + 31, n * 4096 + Math.floor(ph) % 4096) < .27 ? [rare, Math.min(1, k * (rare === 'mist' ? .6 : .95))] : ['clear', 0];
  // Each front has its own strength; between two of them one gives way to the other, so the sky never jumps.
  const c = ph - .5, i = Math.floor(c), f = c - i, a = hash(seed + 7, n * 4096 + i % 4096), b = hash(seed + 7, n * 4096 + (i + 1) % 4096), at = .62 + .55 * (a + (b - a) * f * f * (3 - 2 * f));
  const amount = Math.min(1, k * at);
  if (kind === 'rain' || kind === 'storm') return amount < .04 ? ['clear', 0] : [amount > .83 ? 'storm' : 'rain', amount];
  return [kind, amount];
}
const LEVEL = { clear: 0, rain: 1, storm: 2 };
/** Snow, ash and mist never leave their realms: there the change worth telling is thin to thick and back. */
const told = ([kind, k]) => (kind in LEVEL ? kind : k > HEAVY[kind] ? `heavy ${kind}` : kind);
const HEAVY = { snow: .42, ash: .3, mist: .4 };
/** The sky over a realm in a word or two: clear, rain, storm, or how thickly its snow, ash or mist is coming down. */
export const skyOver = (seed, oath, t) => told(weatherAt(seed, oath, t));
/** {now, next, in}: what the sky is, what it will be, and the ms until then; next is null when nothing changes for a while. */
export function forecast(seed, oath, t) {
  const now = told(weatherAt(seed, oath, t));
  for (let i = 1; i <= AHEAD; i++) { const next = told(weatherAt(seed, oath, t + i * STEP)); if (next !== now) return { now, next, in: i * STEP }; }
  return { now, next: null, in: null };
}

// ---------------------------------------------------------------------------------------------- underfoot
/**
 * Where the records say the weather is felt in the feet, and by what. `off`: the share of pace soft ground takes at its
 * worst. Every road, town and hall is paved or swept, which is the way round the canon asks for.
 */
export const GROUND = Object.freeze({
  'oath-01': { kind: 'ash', off: .03, name: 'loose ash' },
  'oath-02': { kind: 'ice', off: .05, name: 'drifted snow' },
  'oath-03': { kind: 'ice', off: .04, name: 'ice on the ridges' },
  'oath-04': { kind: 'mud', off: .04, name: 'mud on the banks' },
  'oath-05': { kind: 'mud', off: .03, name: 'wet canyon floors' },
  'oath-08': { kind: 'mud', off: .05, name: 'standing water', from: .4 },
  'oath-12': { kind: 'mud', off: .04, name: 'flooded pasture' },
  'oath-14': { kind: 'mud', off: .03, name: 'washed verges' },
});
/** How wet, snowed or ashed the ground is, 0..1: what falls now, or what fell and has not dried. */
export function soaked(seed, oath, t) {
  let most = 0;
  for (let ago = 0; ago < DRYING; ago += 60000) { const [kind, k] = weatherAt(seed, oath, t - ago), have = kind === 'clear' ? 0 : k * (1 - ago / DRYING); if (have > most) most = have; }
  return most;
}
const FROM = { mud: .25, ash: .28, ice: .42 };
/** What is left of a walker's pace on soft ground in this realm now, .95..1. Nothing is lost until the ground is well soaked. */
export function paceOn(seed, oath, t) {
  const g = GROUND[oath]; if (!g) return 1;
  return 1 - g.off * Math.max(0, Math.min(1, (soaked(seed, oath, t) - (g.from ?? FROM[g.kind])) / .3));
}
/** One line for the board and the field guide, or '' when the ground is firm. */
export const underfoot = (seed, oath, t) => (paceOn(seed, oath, t) < .99 ? `There is ${GROUND[oath].name}: a little slower off the road, and firm on it.` : '');

/** A whole day of every realm, for tests and the curious. */
export const realms = OATHS.map((o) => o.id);
