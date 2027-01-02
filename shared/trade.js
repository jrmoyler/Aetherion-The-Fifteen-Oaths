// Goods on the roads: the thirty covenant roads (canon route-AA-BB), the sixty flows of each realm's export to its
// neighbours (flow-AA-BB), and the carts that carry them. Pure functions of server time and of which roads are closed, so
// the simulation and every client put the same cart in the same place without a message. Stock and prices: shared/sim/trade.js.
import { OATHS, OATH_BY_ID, ROUTES } from './oaths.js';
import { RESOURCES, SEATS } from './sim/data.js';

/** The realm each road's carts go round by when the road is closed: TRADE_ROUTES alternate_region_path, in road order. */
const VIA = [5, 2, 5, 5, 1, 2, 9, 5, 8, 7, 1, 7, 3, 3, 13, 9, 4, 5, 9, 8, 6, 6, 13, 10, 13, 14, 9, 13, 11, 11];
/** Flows a workshop at the far end is waiting for (RECIPE_INPUT_DEMAND); the rest pass through, and pay a little less. */
const WANTED = new Set('1-2 1-5 2-1 3-2 3-6 4-7 4-8 5-1 5-3 5-8 5-9 6-3 6-10 7-4 8-4 8-5 8-7 8-12 9-6 9-12 10-13 11-15 12-9 13-10 13-11 13-14 14-13 14-15 15-11 15-14'.split(' '));
const num = (oath) => OATH_BY_ID[oath].index;
export const GATE = 140, PACE = 2.1, CARTS = 2, UNLOAD = 90000, CITY = 60000; // m from a town's heart; m/s; carts a flow; ms
/**
 * Coins for one, at an even price. The dearest sale anywhere (wanted at 1.2) is never above the cheapest purchase anywhere
 * (own at .8), so no round of buying and selling can make coin. Nor can a workshop: a batch turns two
 * bought goods into four (shared/trades.js), and four at the dearest bring less than two at the cheapest cost. What hauling earns is the thanks of the town that waited.
 */
export const COIN = Object.freeze({ own: 6, far: 12, wanted: 2, passing: 2, home: 2, cart: 9 });
export const KINDNESSES = 3; // how often in one watch the roads thank the same traveller
export const WATCH = 600000, LOTS = 8; // a hero may buy this many and sell this many from the roads in one watch

export const ROADS = ROUTES.map(([a, b], i) => ({ i, a, b, key: `${a}:${b}`, via: OATHS[VIA[i] - 1].id, name: `${SEATS[num(a) - 1]}–${SEATS[num(b) - 1]} road` }));
export const roadOf = (a, b) => ROADS.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) ?? null;
const leg = (a, b) => { const A = OATH_BY_ID[a].center, B = OATH_BY_ID[b].center, L = Math.hypot(B[0] - A[0], B[1] - A[1]); return { x: A[0], z: A[1], ux: (B[0] - A[0]) / L, uz: (B[1] - A[1]) / L, L, run: L - 2 * GATE }; };
export const FLOWS = ROADS.flatMap((r) => [[r.a, r.b], [r.b, r.a]].map(([from, to], k) => {
  const straight = [leg(from, to)], round = [leg(from, r.via), leg(r.via, to)], ms = (legs) => legs.reduce((t, l) => t + l.run / PACE * 1000, (legs.length - 1) * CITY);
  return { n: r.i * 2 + k, road: r.key, from, to, via: r.via, good: num(from), mat: `res-${num(from)}`, wanted: WANTED.has(`${num(from)}-${num(to)}`), straight, round, ms: ms(straight), slow: ms(round), slot: ms(round) + UNLOAD };
}));
export const goodName = (n) => RESOURCES[n - 1];
export const inbound = (oath) => FLOWS.filter((f) => f.to === oath);

/** closed: [{key, from, until}] in server ms. */
export const isClosed = (closed, key, t) => (closed ?? []).some((c) => c.key === key && c.from <= t && c.until > t);
/** The journey a cart of this flow is on at time t: when it left, which way, and how far along it is. */
export function journey(f, cart, t, closed) {
  const gap = f.slot / CARTS, shift = ((f.n * 7919) % 997) / 997 * f.slot + cart * gap, k = Math.floor((t - shift) / f.slot), left = k * f.slot + shift;
  const round = isClosed(closed, f.road, left); // a cart already on its way when a road breaks is waved through
  return { k, left, round, ms: round ? f.slow : f.ms, gone: t - left };
}
/** Where that cart is, or null while it is being unloaded in a town. Carts keep to the right of the crown of the road. */
export function cartAt(f, cart, t, closed, out = {}) {
  const j = journey(f, cart, t, closed); let m = j.gone / 1000 * PACE;
  if (j.gone >= j.ms) return null;
  for (const l of j.round ? f.round : f.straight) {
    if (m < l.run) {
      const d = GATE + m; out.x = l.x + l.ux * d + l.uz * 2.1; out.z = l.z + l.uz * d - l.ux * 2.1; out.yaw = Math.atan2(l.ux, l.uz); out.round = j.round; out.trip = j.k;
      out.end = Math.min(m, l.run - m); return out;
    }
    m -= l.run + CITY / 1000 * PACE;
    if (m < 0) return null;
  }
  return null;
}
/** 0.8 when the sheds are full, 1.2 when they are bare, 1 when things are as they should be. */
export const priceOf = (supply) => Math.max(.8, Math.min(1.2, 1.4 - .4 * supply));
export const coins = (base, index) => Math.max(1, Math.round(base * index));
export const state = (index) => (index >= 1.12 ? 'scarce' : index >= 1.04 ? 'running short' : index <= .88 ? 'plentiful' : index <= .96 ? 'well stocked' : 'steady');
