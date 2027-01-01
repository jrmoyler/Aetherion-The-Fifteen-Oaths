// The day's board: one press for the day's gift, at most three small tasks, one vendor working at a better price, and what
// tomorrow brings. Pure rules; the simulation around them is sim/daily.js, the board itself game/src/ui/daily.js.
//
// A day turns at four in the morning by the player's own clock, so a late evening is still the same day. The time always comes
// from whoever runs the world (the server online, the player's machine offline) and is handed in; nothing here reads a clock.
// The days go one way: the latest day seen is kept, so turning a clock back never opens a day again.
import { OATH_BY_ID, OATHS } from './oaths.js';

export const DAY_MS = 86400000, TURN_MS = 4 * 3600000, TASKS_A_DAY = 3;
/** Minutes east of Greenwich, as the client says them; anything odd is Greenwich. */
export const zone = (tz) => (Number.isInteger(tz) && Math.abs(tz) <= 840 ? tz : 0);
export const dayOf = (clock, tz) => Math.floor((clock + zone(tz) * 60000 - TURN_MS) / DAY_MS);
/** Monday 0 to Sunday 6. Day 0 was a Thursday. */
export const weekday = (day) => (((day + 3) % 7) + 7) % 7;

// ---------------------------------------------------------------------------------------------- the day's gift
export const coinsFor = (lvl) => 10 + lvl * 2;
/** What a run of days brings, seven and round again. Small on purpose: server/economy.mjs puts the whole board at about a twentieth of a light player’s income, less for anyone else. */
const ROUND = [
  (l) => ({ gold: coinsFor(l), text: `${coinsFor(l)} coins` }),
  () => ({ item: 'potion', n: 2, text: 'two potions' }),
  () => ({ mats: { timber: 3, fibre: 3 }, text: 'timber and fibre' }),
  (l) => ({ gold: Math.round(coinsFor(l) * 1.5), text: `${Math.round(coinsFor(l) * 1.5)} coins` }),
  () => ({ item: 'ether', n: 2, text: 'two ethers' }),
  () => ({ mats: { ingot: 1, leather: 1 }, text: 'an ingot and a hide of leather' }),
  (l) => ({ gold: coinsFor(l) * 3, text: `${coinsFor(l) * 3} coins` }),
];
export const giftFor = (streak, lvl) => ROUND[(Math.max(1, streak) - 1) % 7](lvl);

// ---------------------------------------------------------------------------------------------- one vendor a day
/** Each comes round every third day, and the board says so. It works through the price the vendor already asks. */
export const OFFERS = Object.freeze([
  { role: 'quartermaster', who: 'quartermaster', text: 'The quartermaster sells at a tenth off.' },
  { role: 'artisan', who: 'artisan', text: 'The artisan works at a tenth off.' },
  { role: 'oathkeeper', who: 'oathkeeper', text: 'Gifts to the town cost a tenth less.' },
]);
export const OFFER_RATE = .9;
export const offerOn = (day) => OFFERS[((day % 3) + 3) % 3];

/** When all three tasks are done the back of the notice can be read: a page on one of the fifteen realms, the next one tomorrow. */
export const pageOn = (day) => OATHS[((day % OATHS.length) + OATHS.length) % OATHS.length];
export const pageText = (o) => `${o.architecture}. They build with ${o.materials.slice(0, -1).join(', ')} and ${o.materials.at(-1)}.`;

// ---------------------------------------------------------------------------------------------- tasks
const own = (h) => OATH_BY_ID[h.oath]?.elementLabel?.toLowerCase() ?? '';
/**
 * n: how many; when: a hero it suits; text: what the board says; why: what it is good for. All of them happen on the way to
 * something else, and none needs another player.
 */
export const TASKS = Object.freeze({
  hunt: { n: 6, when: () => true, text: () => 'Fell six creatures.', why: 'Any road outside the walls.' },
  camp: { n: 1, when: (h) => h.lvl >= 2, text: () => 'Secure a camp.', why: 'Clear every creature in it and it pays a bounty.' },
  fierce: { n: 2, when: (h) => h.lvl >= 5, text: () => 'Fell two veterans, or stronger.', why: 'Break their stance first: they hit hard and drop well.' },
  tear: { n: 1, when: (h) => h.tears >= 1, text: () => 'Seal one Fracture Rift.', why: 'They open near you while you walk the wilds.' },
  gather: { n: 3, when: () => true, text: () => 'Gather three times.', why: 'Timber, herbs, stone: camps and the bench want them.' },
  word: { n: 1, when: () => true, text: () => 'Speak with a chronicler.', why: 'They know where creatures of your strength gather.' },
  bounty: { n: 1, when: (h) => h.lvl >= 4, text: () => 'Finish a warden’s bounty.', why: 'Any warden will give you one.' },
  hand: { n: 4, when: () => true, text: (h) => `Use each of your four ${own(h)} techniques.`, why: 'A full hand breaks a stance sooner than one blow repeated.' },
  clean: { n: 3, when: (h) => h.lvl >= 2, text: (h) => (h.cls === 'sorcerer' ? 'Fell three creatures while little hurt: keep your distance.' : 'Fell three creatures while little hurt: step aside from the blow.'), why: 'Counts while you have most of your health.' },
  ult: { n: 1, when: (h) => h.ult, text: () => 'Release your ultimate once.', why: 'Fighting fills it. Spend it on something worth it.' },
});
/** One from each: something to fight, something in the world, something for the hand. */
const KINDS = [['hunt', 'camp', 'fierce', 'tear'], ['gather', 'word', 'bounty'], ['hand', 'clean', 'ult']];
export function seedOf(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }
/** The same hero on the same day always reads the same three; no slot repeats yesterday's while it has another to offer. */
export function tasksOn(day, hero) {
  const seed = seedOf(`${hero.name}|${hero.oath}|${hero.cls}`);
  return KINDS.map((list, i) => { const fit = list.filter((k) => TASKS[k].when(hero)); return fit[(day + (seed >>> (i * 5))) % fit.length]; });
}

// ---------------------------------------------------------------------------------------------- the record
const LATEST = 200000; // a day no honest clock will name
const int = (v, lo, hi, or) => (Number.isInteger(v) && v >= lo && v <= hi ? v : or);
const PAST = 14;
/**
 * seen   the latest day this hero has been met on          last   the last day the gift was taken
 * streak days in a row, `best` the longest, `total` in all  rest   the last missed day that was forgiven
 * past   the last days taken, for the week's page           owed   gifts already taken on days that had not come yet
 * tasks  [[kind, done]] of day `on`, `paid` how many were paid, `hand` which techniques were used
 */
export function read(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = {
    seen: int(r.seen, 0, LATEST, 0), last: int(r.last, 0, LATEST, 0), streak: int(r.streak, 0, LATEST, 0), best: int(r.best, 0, LATEST, 0), total: int(r.total, 0, LATEST, 0),
    rest: int(r.rest, 0, LATEST, 0), owed: int(r.owed, 0, PAST, 0), tz: zone(r.tz), hand: int(r.hand, 0, 15, 0),
    past: Array.isArray(r.past) ? [...new Set(r.past.filter((x) => int(x, 1, LATEST, 0)))].sort((a, b) => a - b).slice(-PAST) : [],
    on: int(r.on, 0, LATEST, 0), tasks: [], read: int(r.read, 0, LATEST, 0),
  };
  const list = Array.isArray(r.tasks) ? r.tasks.slice(0, TASKS_A_DAY) : [];
  if (d.on && list.length === TASKS_A_DAY && list.every((t) => Array.isArray(t) && typeof t[0] === 'string' && Object.hasOwn(TASKS, t[0]))) d.tasks = list.map(([k, n]) => [k, int(n, 0, TASKS[k].n, 0)]);
  else d.on = 0;
  if (!d.last) d.streak = 0;
  d.best = Math.max(d.best, d.streak); d.total = Math.max(d.total, d.past.length, d.streak);
  d.seen = Math.max(d.seen, d.last, d.on);
  return d;
}

/**
 * Move the record to the clock's day. Returns the day in force. A clock a day behind is a traveller's: the later day stands.
 * One further behind was wrong before and has been put right: the record comes back with it, and gifts taken on days that
 * have not come yet are owed, so setting a clock forward buys nothing that lasts.
 */
export function turn(d, today) {
  if (d.seen && today < d.seen - 1) {
    d.owed = Math.min(PAST, d.owed + d.past.filter((x) => x > today).length);
    d.past = d.past.filter((x) => x <= today);
    if (d.last > today) d.last = d.past.at(-1) ?? today - 1;
    if (d.rest > today) d.rest = 0;
    if (d.read > today) d.read = 0;
    d.seen = today; d.on = 0; d.tasks = []; d.hand = 0;
  }
  d.seen = Math.max(d.seen, today);
  return d.seen;
}
/** What taking today's gift would do to the run: {streak, rested: the missed day forgiven or 0, broke}. */
export function next(d, day) {
  const gap = d.last ? day - d.last - 1 : 0;
  if (!d.last) return { streak: 1, rested: 0, broke: false };
  if (gap <= 0) return { streak: d.streak + 1, rested: 0, broke: false };
  // One missed day in any seven is a rest day and costs nothing.
  if (gap === 1 && (!d.rest || day - 1 - d.rest >= 7)) return { streak: d.streak + 1, rested: day - 1, broke: false };
  return { streak: 1, rested: 0, broke: d.streak > 1 };
}
export const claimed = (d, day) => d.last >= day;
/** Take the day's gift. Null when it has been taken; otherwise {streak, gift|null}: no gift while earlier ones are owed. */
export function claim(d, day, lvl) {
  if (claimed(d, day)) return null;
  const n = next(d, day);
  d.streak = n.streak; if (n.rested) d.rest = n.rested;
  d.last = day; d.best = Math.max(d.best, d.streak); d.total++;
  d.past = [...d.past, day].slice(-PAST);
  if (d.owed) { d.owed--; return { ...n, gift: null }; }
  return { ...n, gift: giftFor(d.streak, lvl) };
}
/** The week round a day, Monday first: {day, state: 'kept'|'rest'|'missed'|'today'|'done'|'ahead'|'before'}. */
export function week(d, day) {
  const monday = day - weekday(day), first = d.past[0] ?? day;
  return Array.from({ length: 7 }, (_, i) => {
    const at = monday + i, kept = d.past.includes(at);
    return { day: at, state: at === day ? (kept ? 'done' : 'today') : at > day ? 'ahead' : kept ? 'kept' : at === d.rest ? 'rest' : at < first ? 'before' : 'missed' };
  });
}
