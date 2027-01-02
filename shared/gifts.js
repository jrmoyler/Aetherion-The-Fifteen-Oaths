// What a hero may give a town with coins of their own: six works, each a handful of pieces that then stand in its square
// for good (shared/property.js says what each piece is). A gift brings no strength and no discount: it is only to be seen.
// It is the one thing in the game whose price follows wealth, so a full purse always has somewhere worth going
// (server/economy.mjs measures it). Where the pieces stand: gift-spots.js, made by tools/world/town-property.mjs.
import { GIFT_SPOTS } from './gift-spots.js';
import { nameOf, TOWN_STOCK } from './property.js';

/** In the order a town asks for them: what is set out, and what the first town pays. */
export const GIFTS = Object.freeze([
  { id: 'lamps', name: 'Lamps for the square', cost: 400, pieces: [['lantern', 4]], plain: 'square lamp', done: 'Four lamps burn round the square.' },
  { id: 'green', name: 'Planters in bloom', cost: 1200, pieces: [['planter', 4]], plain: 'flower planter', done: 'The square is in flower.' },
  { id: 'colours', name: 'Festival banners', cost: 3000, pieces: [['banner', 4]], plain: 'festival banner', done: 'Banners fly from every side of the square.' },
  { id: 'market', name: 'A market corner', cost: 6000, pieces: [['stall', 1], ['baskets', 2]], plain: 'market stall', done: 'A new trader has set up, with a stall of their own.' },
  { id: 'wagon', name: 'A wagon for the road', cost: 10000, pieces: [['cart', 1], ['crates', 2]], plain: 'road wagon', done: 'A wagon stands loaded for whoever must travel.' },
  { id: 'shrine', name: 'A wayside shrine', cost: 16000, pieces: [['shrine', 1], ['lantern', 2]], plain: 'wayside shrine', done: 'A shrine stands by the road, with a lamp on either side.' },
].map(Object.freeze));
export const GIFT_BY_ID = Object.freeze(Object.fromEntries(GIFTS.map((g) => [g.id, g])));
/** Every town already finished adds this much of the first price to the next: one town is for anyone, all fifteen are a life's work. */
export const GIFT_RISE = .35;
export const giftCost = (gift, finished) => Math.round(gift.cost * (1 + GIFT_RISE * finished) / 10) * 10;

/** {oath: Set of gift ids} from a save; anything that is not a town or a gift is left out. */
export function readGifts(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const oath of Object.keys(TOWN_STOCK)) {
    const list = Object.hasOwn(raw, oath) && Array.isArray(raw[oath]) ? GIFTS.filter((g) => raw[oath].includes(g.id)).map((g) => g.id) : [];
    if (list.length) out[oath] = new Set(list);
  }
  return out;
}
export const finished = (given) => Object.values(given).filter((s) => s.size === GIFTS.length).length;

/** The pieces of one gift in one town: {id, sub, oath, name, x, y, z, ry}. */
export function piecesOf(oath, giftId) {
  const flat = GIFT_SPOTS[oath] ?? [], out = [];
  for (let i = 0; i < flat.length; i += 6) {
    if (flat[i] !== giftId) continue;
    const sub = flat[i + 1], own = TOWN_STOCK[oath].some((s) => s[0] === sub);
    out.push({ id: `gift-${oath.slice(5)}-${i / 6}`, sub, oath, name: own ? nameOf(oath, sub) : sub === GIFT_BY_ID[giftId].pieces[0][0] ? GIFT_BY_ID[giftId].plain : sub, x: flat[i + 2], y: flat[i + 3], z: flat[i + 4], ry: flat[i + 5] });
  }
  return out;
}
