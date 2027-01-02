// Life about a home: the waters where a line may be let down, the care an advanced batch is made with, the animals that keep
// company with a house, and what each rank of a shared hall may do. Tables and pure rules only; the truth of each is kept in
// shared/sim/household.js. Canon: 14_LIFE_SKILLS (decisions, never quick hands; renewable quotas; no animal dies of absence).
import { OATHS } from './oaths.js';

// ---------------------------------------------------------------------------------------------- waters
/** Where the line is let down: [x, z, ry facing the water, metres down to it]. Five realms have no open water of their own. */
export const WATERS = Object.freeze({
  'oath-01': [-1794.7, 670.8, 3.14, 3.1], 'oath-02': [-2115.6, 1552.9, 0, 13.1], 'oath-03': [-190.6, 1310.7, 3.14, 1.6], 'oath-04': [-1412.1, -1759.6, 3.14, 11.9], 'oath-06': [1078.8, 1634.6, 1.57, 8.5],
  'oath-07': [-2335.1, -835.5, 4.19, .9], 'oath-08': [-456.9, -347.5, 3.67, .6], 'oath-10': [2403.6, 867.4, 1.57, 18.6], 'oath-11': [2414.8, -962, 2.09, 6.7], 'oath-15': [2013.7, -1487.3, 1.57, 1.8],
});
const KINDS = { 1: ['Cinder Perch', 'Slag Bream'], 2: ['Glass Cod', 'Slow Char'], 3: ['Ohm Trout', 'Storm Dace'], 4: ['Moonback Mullet', 'Tide Ray'], 6: ['Kite Herring', 'Gale Bass'], 7: ['Mossback Carp', 'Root Eel'], 8: ['Mist Tench', 'Alembic Eel'], 10: ['Star Pike', 'Weightless Smelt'], 11: ['Dusk Sole', 'Blind Lantern'], 15: ['Pipe Roach', 'Copper Gudgeon'] };
export const FISH = Object.freeze(Object.fromEntries(Object.entries(KINDS).flatMap(([n, names]) => names.map((name, i) => [`${n}-${i}`, { id: `${n}-${i}`, name, oath: OATHS[n - 1].id }]))));
export const WATER_FULL = 8, WATER_BACK_MS = 600000; // what a water can spare, and how soon one grows back. Everybody shares it.
const WHERE = [['Small rings open and close, all in the slack behind the rocks.', 'Let down in the slack behind the rocks'], ['A dark line runs under the surface, and nothing stirs beside it.', 'Let down where the deep water begins'], ['Weed leans in the shallows with no wind and no current to lean it.', 'Let down along the edge of the weed']];
const BAIT = [['Spent wings lie on the water, and one by one they vanish.', 'A tuft of feather, kept on the surface'], ['Mud lifts from the bottom in puffs, as if something is digging.', 'A grub, sunk to the bottom'], ['A cloud of fry bursts apart, and a shadow follows it.', 'A bright shell, drawn slowly']];
const LINE = [['The line runs out fast and hums. It is stronger than it is tired.', 'Give it line'], ['The line is heavy and still. It has gone to the bottom and waits.', 'Hold, and lean a little'], ['The line comes slack and the fish shows its side.', 'Bring it in to the net']];
export const CAST_STEPS = Object.freeze(['Read the water', 'Choose the bait', 'Mind the line']);
/** One cast: three signs, each with three answers. The same seed always gives the same water. */
export function castPlan(oath, seed) {
  let s = (seed >>> 0) || 1; const next = (n) => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0; return (s >>> 4) % n; }, n = Number(oath.slice(5));
  const steps = [WHERE, BAIT, LINE].map((t) => { const need = next(3), turn = next(3); return { sign: t[need][0], acts: [0, 1, 2].map((i) => t[(i + turn) % 3][1]), act: (need - turn + 3) % 3 }; });
  return { steps, fish: `${n}-${next(3) ? 0 : 1}` };
}

// ---------------------------------------------------------------------------------------------- advanced batches
/** From Journeyman on a batch may be made for a purpose. It gives the same goods; the next attuned piece made from them carries it. */
export const FINISHES = Object.freeze({
  light: { name: 'Light', text: 'Less armour or power, more mana.' },
  strong: { name: 'Stout', text: 'Less health, mana or power, more armour.' },
  fine: { name: 'Fine', text: 'A little less of its best. It carries your name.' },
});
/** Move worth from one line of a piece to another. Exchange rates follow what a level gives of each (sim/items.js makeGear), rounded against the maker, so that no finish is simply better. */
const WORTH = { power: 1, armor: .9, hp: .48, mp: .75 };
export function finishGear(item, finish, maker = '') {
  const s = item?.stats; if (!s || !Object.hasOwn(FINISHES, finish)) return item; const shift = (from, to, part) => { const out = Math.floor((s[from] ?? 0) * part); if (out < 1) return false; s[from] -= out; const more = Math.floor(out * WORTH[from] / WORTH[to]); if (more > 0) s[to] = (s[to] ?? 0) + more; return true; };
  const best = ['armor', 'power', 'hp', 'mp'].find((k) => s[k] > 0);
  const did = finish === 'light' ? shift(s.armor ? 'armor' : 'power', 'mp', .18) : finish === 'strong' ? shift(s.hp ? 'hp' : s.mp ? 'mp' : 'power', 'armor', .18) : !!best;
  if (!did) return item; if (finish === 'fine') { s[best] -= Math.max(1, Math.round(s[best] * .05)); item.name = `${item.name}, by ${maker || 'a careful hand'}`.slice(0, 72); } else item.name = `${FINISHES[finish].name} ${item.name}`.slice(0, 72);
  item.finish = finish; return item;
}

// ---------------------------------------------------------------------------------------------- animals about the house
export const HERD_MAX = 3, HERD_COST = { herb: 2 }, FEED_COST = { herb: 1 }, SHED_MS = 3600000, SHED_MAX = 4, FED_MS = 86400000;
/** What they leave on the fence: wool, down, moss. Fed they leave it each hour, left alone every second hour, and never more than a handful. */
export const shedOf = (herd, now) => { if (!herd?.n) return 0; const end = herd.fed + FED_MS, fed = Math.max(0, Math.min(now, end) - herd.at), rest = Math.max(0, now - Math.max(herd.at, end)); return Math.max(0, Math.min(SHED_MAX, Math.floor((fed + rest / 2) / SHED_MS))); };

// ---------------------------------------------------------------------------------------------- a hall held in common
export const HALL_MEMBERS = 24, HALL_STORE = 300, HALL_DAY = 10, HALL_LOG = 20, HALL_LEVEL_TEXT = 'Found it from a home of your own.';
/** Least to most. What each may do is said here once, and both the realm and the screen read it. */
export const HALL_RANKS = Object.freeze([
  { id: 'member', name: 'Member', take: HALL_DAY, can: [], text: `Comes in, uses the workshop, gives to the store, and takes up to ${HALL_DAY} things a day.` },
  { id: 'keeper', name: 'Keeper', take: Infinity, can: ['ask', 'arrange'], text: 'Also asks others in, takes what is needed, and arranges the room.' },
  { id: 'founder', name: 'Founder', take: Infinity, can: ['ask', 'arrange', 'rank', 'send', 'close'], text: 'Also gives and takes back ranks, sends members away, hands the hall on, or closes it once its store is empty.' },
]);
export const hallRank = (id) => HALL_RANKS.find((r) => r.id === id) ?? HALL_RANKS[0];
export const hallMay = (rank, what) => hallRank(rank).can.includes(what);
