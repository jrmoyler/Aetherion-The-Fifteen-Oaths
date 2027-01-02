// Gifts to the towns (shared/gifts.js): asked for and paid at the oathkeeper, set out in the square at once, kept in the giver's
// save. In a shared world every gift of everyone who has been here since the world woke stands for all to see.
//   you.gifts   {given: {oath: [gift id]}}
//   dialogue    oathkeeper: 'gift' shows what the town would welcome, 'gift:<id>' gives it
import { OATH_BY_ID } from '../oaths.js';
import { GIFTS, GIFT_BY_ID, giftCost, finished, piecesOf, readGifts } from '../gifts.js';
import { raise } from './property.js';

export const id = 'gifts';
export function init(S) { S.gifts = new Set(); }
function setOut(S, oath, gift) {
  const key = `${oath}:${gift}`;
  if (S.gifts.has(key)) return;
  S.gifts.add(key);
  for (const piece of piecesOf(oath, gift)) raise(S, piece);
}
export function join(S, p, saved) {
  p.gifts = readGifts(saved?.gifts);
  for (const [oath, set] of Object.entries(p.gifts)) for (const g of set) setOut(S, oath, g);
}
export const save = (p) => Object.fromEntries(Object.entries(p.gifts).map(([oath, set]) => [oath, [...set]]));
export const sig = (p) => Object.entries(p.gifts).map(([oath, set]) => oath + set.size).join();
export const view = (p) => ({ given: save(p) });

const realm = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const nextFor = (p, oath) => GIFTS.find((g) => !p.gifts[oath]?.has(g.id));
export const costFor = (S, p, npc, gift) => S.price(p, npc, giftCost(gift, finished(p.gifts)));

export function options(S, p, npc) {
  if (npc.role !== 'oathkeeper') return [];
  const g = nextFor(p, npc.oath);
  if (!g) return [{ id: 'gift', label: 'What have I given this town?' }];
  return p.giftPage === npc.id ? [{ id: `gift:${g.id}`, label: `Give: ${g.name} (${costFor(S, p, npc, g)}g)` }] : [{ id: 'gift', label: 'Give something to the town' }];
}
export function choose(S, p, npc, opt) {
  if (npc.role !== 'oathkeeper' || !/^gift(:|$)/.test(opt)) { p.giftPage = null; return null; }
  const g = nextFor(p, npc.oath), had = [...(p.gifts[npc.oath] ?? [])].map((x) => GIFT_BY_ID[x].name.toLowerCase());
  if (opt === 'gift') {
    p.giftPage = npc.id;
    const so = had.length ? `From your hand we have: ${had.join(', ')}. ` : '';
    return g ? `"${so}${S.gifts.has(`${npc.oath}:${g.id}`) ? `${g.name} already stand here by another's kindness; your name can stand beside theirs.` : `We would be glad of this: ${g.name.toLowerCase()}.`} It buys you nothing but the sight of it. You carry ${p.gold} gold."`
      : `"${so}There is nothing left to ask of you. Walk the square and look at it."`;
  }
  // Only the next one, and only from the page that names its price.
  if (!g || opt !== `gift:${g.id}`) return '"That one already stands. Thank you."';
  const cost = costFor(S, p, npc, g);
  if (p.gold < cost) return `"That would take ${cost} gold. There is no hurry; the square will still be here."`;
  p.gold -= cost;
  (p.gifts[npc.oath] ??= new Set()).add(g.id);
  setOut(S, npc.oath, g.id);
  S.ev({ type: 'townGift', id: p.id, name: p.name, oath: npc.oath, gift: g.id }, npc.x, npc.z);
  p.checkpoint = true;
  const all = !nextFor(p, npc.oath);
  if (all) S.system(`${p.name} has given ${realm(npc.oath)} everything it asked for.`, npc.x, npc.z, 200);
  return `"${g.done} ${all ? 'That was the last thing we lacked.' : 'Go and look.'}"`;
}
