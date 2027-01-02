// What the roads do to a market: stock in every realm of the goods that reach it, filled by the carts of shared/trade.js as
// they arrive and drawn down by the town, and prices that follow it between 0.8 and 1.2. A closed road sends carts the long
// way round with half a load: shelves thin out and prices climb, and nothing a town needs is ever gone. Heroes buy and sell
// with the quartermaster, or from a cart they meet on the road. Carts belong to no side: they cannot be struck or robbed.
import { OATH_BY_ID } from '../oaths.js';
import { MATERIALS } from '../crafting.js';
import { CARTS, COIN, FLOWS, KINDNESSES, LOTS, ROADS, WATCH, cartAt, coins, goodName, inbound, isClosed, journey, priceOf, state } from '../trade.js';
import { allow, count, give, spend } from './wilds.js';

export const id = 'goods'; // `trade` is the exchange between two heroes
const BEAT = 100;          // ticks between two looks at the roads
const REACH = 9;           // m to a cart
const LOAD = .5, ROUND_LOAD = .2; // what one cart adds: two a journey keep a shelf at 1
const seat = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const now = (S) => S.serverTime();

export function init(S) {
  const t = now(S);
  S.trade = { closed: [], stock: new Map(), fed: new Map(), at: t, trips: new Map() };
  for (const f of FLOWS) { S.trade.stock.set(f.n, .85 + ((f.n * 37) % 30) / 100); for (let c = 0; c < CARTS; c++) S.trade.trips.set(f.n * 10 + c, null); }
  /** Regional events speak to the roads through these three. */
  S.closeRoad = (route, until) => { const key = route.join(':'), from = now(S), end = Math.round(S.wall0 + until); S.trade.closed.push({ key, from, until: end }); tellRoad(S, key, 'close', from, end); };
  S.openRoad = (route) => { const key = route.join(':'), t = now(S); for (const c of S.trade.closed) if (c.key === key && c.until >= t) { c.until = t; } tellRoad(S, key, 'open', null, t); };
  S.feedMarket = (oath, ms) => S.trade.fed.set(oath, now(S) + ms);
}
const tellRoad = (S, key, op, from, until) => S.ev({ type: 'road', op, key, from, until }, 0, 0, true);
export const world = (S) => ({ closed: S.trade.closed });

/** Price index of a good in a realm: its own export, or one that reaches it by road. */
export function indexOf(S, oath, good) {
  const T = S.trade;
  if (OATH_BY_ID[oath].index === good) return T.fed.get(oath) > now(S) ? .8 : S.regional?.after.get(oath)?.route ? 1.2 : 1;
  const f = FLOWS.find((x) => x.to === oath && x.good === good); return f ? priceOf(T.stock.get(f.n)) : null;
}
/** The shelf in a realm: its own export first, then what the neighbours send. buy and sell are coins for one. */
export function shelf(S, oath) {
  const own = OATH_BY_ID[oath].index, a = indexOf(S, oath, own);
  return [{ good: own, mat: `res-${own}`, index: a, buy: coins(COIN.own, a), sell: coins(COIN.home, a), own: true },
    ...inbound(oath).map((f) => { const i = indexOf(S, oath, f.good); return { good: f.good, mat: f.mat, index: i, buy: coins(COIN.far, i), sell: coins(f.wanted ? COIN.wanted : COIN.passing, i), from: f.from, road: f.road, wanted: f.wanted }; })];
}

export function tick(S) {
  if (S.tickN % BEAT) return;
  const T = S.trade, t = now(S), dt = t - T.at; T.at = t;
  for (const f of FLOWS) {
    let s = T.stock.get(f.n); s -= s * dt / f.slot; // the dearer it is, the less of it a town uses
    for (let c = 0; c < CARTS; c++) {
      const j = journey(f, c, t, T.closed), k = f.n * 10 + c, in_ = j.gone >= j.ms ? j.k : j.k - 1, was = T.trips.get(k);
      if (was !== null && in_ > was) s += journey(f, c, t - (j.gone >= j.ms ? 0 : f.slot), T.closed).round ? ROUND_LOAD : LOAD * (T.fed.get(f.from) > t ? 1.3 : 1);
      T.trips.set(k, in_);
    }
    T.stock.set(f.n, Math.max(0, Math.min(2, s)));
  }
  if (T.closed.length && T.closed.every((c) => c.until < t - 7.2e6)) T.closed = []; // kept while a cart may still be on the long way round
  for (const p of S.players.values()) if (!p.bot && p.goods && sig(p, S) !== p.sentSystems?.goods) p.youDirty = true;
}

// ---------------------------------------------------------------------------------------------- buying and selling
const watch = (S) => Math.floor(now(S) / WATCH);
function left(S, p, side) { const g = p.goods; if (g.watch !== watch(S)) { g.watch = watch(S); g.buy = g.sell = g.kind = 0; } return Math.max(0, LOTS - g[side]); }
/** The roads remember a good turn, a few times a watch: standing, never coin. */
function thank(S, p, oath, weight) { left(S, p, 'buy'); if (p.goods.kind >= KINDNESSES) return false; p.goods.kind++; S.deed(p, { kind: 'aid', oath, x: p.x, z: p.z, weight }); return true; }
function buy(S, p, mat, n, each, move) {
  const room = Math.min(n, left(S, p, 'buy'), Math.floor(p.gold / each));
  if (left(S, p, 'buy') < 1) return 'That is all I can let one traveller have this watch. Leave some for the town.';
  if (room < 1) return 'Come back with more coin.';
  const got = give(S, p, mat, room); if (!got) return 'You cannot carry more of that.';
  p.gold -= got * each; p.goods.buy += got; move?.(-got); p.saveDirty = true; p.youDirty = true;
  return `${got} ${MATERIALS[mat].name.toLowerCase()}, ${got * each} gold.`;
}
function sell(S, p, mat, n, each, move) {
  if (p.trade) return 'Finish your trade first.';
  const some = Math.min(n, left(S, p, 'sell'), count(p, mat));
  if (left(S, p, 'sell') < 1) return 'I have bought all I can from one traveller this watch.';
  if (some < 1 || !spend(p, { [mat]: some })) return 'You have none of that with you.';
  p.gold += some * each; p.goods.sell += some; move?.(some); p.saveDirty = true; p.youDirty = true;
  return `${some} ${MATERIALS[mat].name.toLowerCase()}. ${some * each} gold, and welcome.`;
}
const nudge = (S, oath, good) => (n) => { const f = FLOWS.find((x) => x.to === oath && x.good === good); if (f) S.trade.stock.set(f.n, Math.max(0, Math.min(2, S.trade.stock.get(f.n) + n * .02))); };

function page(S, p, who, said) {
  const list = shelf(S, who.oath), shut = S.trade.closed.filter((c) => isClosed([c], c.key, now(S)) && c.key.split(':').includes(who.oath)).map((c) => ROADS.find((r) => r.key === c.key));
  const news = shut.length ? ` The ${shut.map((r) => r.name).join(' and the ')} is broken: carts are coming round by ${seat(shut[0].via)} with half a load.` : '';
  const short = list.filter((r) => !r.own && r.index >= 1.04).sort((a, b) => b.index - a.index)[0];
  const text = said ?? `"What the carts bring, and what we send.${news}${short ? ` ${MATERIALS[short.mat].name}: ${state(short.index)}.` : ''}" You carry ${p.gold} gold.`;
  const options = [];
  for (const r of list) { const have = count(p, r.mat); if (have && !r.own) options.push({ id: `goods:s:${r.good}`, label: `Sell ${Math.min(have, LOTS)} ${goodName(r.good)} (${r.sell}g each)`, hint: `You have ${have}. Here it is ${state(r.index)}.` }); }
  for (const r of list) options.push({ id: `goods:b:${r.good}`, label: `Buy ${goodName(r.good)} (${r.buy}g)`, hint: r.own ? `Made here. Others are waiting for it where the carts go. You have ${count(p, r.mat)}.` : `From ${seat(r.from)}, ${state(r.index)}. You have ${count(p, r.mat)}.` });
  S.evTo(p, { type: 'npc', id: p.id, npc: who.id, name: who.name, role: 'Goods from the roads', text, options: [...options.slice(0, 8), { id: 'bye', label: 'Farewell' }] });
}
export const options = (S, p, n) => (n.role === 'quartermaster' ? [{ id: 'goods', label: 'Goods from the roads' }] : null);
export function choose(S, p, n, opt) {
  if (n.role !== 'quartermaster' || !opt.startsWith('goods')) return null;
  const [, op, g] = opt.split(':'), row = shelf(S, n.oath).find((r) => r.good === Number(g));
  const said = !row ? null : op === 'b' ? buy(S, p, row.mat, 1, row.buy, nudge(S, n.oath, row.good)) : op === 's' && !row.own ? sell(S, p, row.mat, LOTS, row.sell, nudge(S, n.oath, row.good)) : null;
  // A workshop was waiting for it: that is worth a good word.
  const kind = op === 's' && row?.wanted && said?.endsWith('welcome.') && thank(S, p, n.oath, .3);
  page(S, p, n, said && `"${said}${kind ? ' There is a workshop waiting on that. They will hear who carried it.' : ''}"`); return true;
}

// ---------------------------------------------------------------------------------------------- a cart on the road
const cartId = /^car-(\d{1,2})-([01])$/;
function cart(S, p, eid) {
  const m = cartId.exec(eid), f = m && FLOWS[Number(m[1])]; if (!f) return null;
  const at = cartAt(f, Number(m[2]), now(S), S.trade.closed);
  if (!at || (at.x - p.x) ** 2 + (at.z - p.z) ** 2 > REACH * REACH) { S.sysTo(p, 'The cart has moved on.'); return null; }
  return { f, at };
}
function hail(S, p, eid, said) {
  const c = cart(S, p, eid); if (!c) return;
  const { f, at } = c, t = now(S), rest = Math.max(1, Math.round((journey(f, Number(eid.slice(-1)), t, S.trade.closed).ms - journey(f, Number(eid.slice(-1)), t, S.trade.closed).gone) / 60000));
  const text = said ?? `"${MATERIALS[f.mat].name}, out of ${seat(f.from)} for ${seat(f.to)}. ${at.round ? `The straight road is broken, so it is round by ${seat(f.via)} and half a load.` : f.wanted ? 'They have a workshop waiting on it.' : 'We take what the road wants taken.'} ${rest} minute${rest > 1 ? 's' : ''} yet, if the wheel holds."`;
  S.evTo(p, { type: 'npc', id: p.id, npc: eid, name: 'The carter', role: 'On the road', text, options: [{ id: 'cart:1', label: `Buy one (${COIN.cart}g)` }, { id: 'cart:4', label: `Buy four (${COIN.cart * 4}g)` }, { id: 'cart:mend', label: 'Put a shoulder to the cart' }, { id: 'bye', label: 'Safe road' }] });
}
export function interact(S, p, eid) { if (!eid.startsWith('car-')) return false; if (allow(S, p)) hail(S, p, eid); return true; }
/** An answer to something that is no person of the town (index.js onInteract). */
export function answer(S, p, eid, opt) {
  if (!eid.startsWith('car-')) return false;
  if (opt === 'bye' || !allow(S, p) || !p.alive) return true;
  const c = cart(S, p, eid); if (!c) return true;
  if (opt === 'cart:mend') {
    const key = `${eid}:${c.at.trip}`;
    if (p.goods.pushed === key || !thank(S, p, c.f.from, .15)) { hail(S, p, eid, '"You have done your share, friend. It is rolling."'); return true; }
    p.goods.pushed = key; S.ev({ type: 'gather', id: p.id, node: eid, obj: 'work', sub: 'cart', oath: c.f.from }, p.x, p.z);
    if (count(p, c.f.mat) < 40) give(S, p, c.f.mat, 1);
    hail(S, p, eid, `"That does it. Here, one off the top, and nobody counts it."`); return true;
  }
  const n = opt === 'cart:1' ? 1 : opt === 'cart:4' ? 4 : 0;
  if (n) hail(S, p, eid, `"${buy(S, p, c.f.mat, n, COIN.cart)}"`);
  return true;
}

// ---------------------------------------------------------------------------------------------- saves and views
const int = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, LOTS) : 0);
export function join(S, p, saved) { const g = saved?.goods; p.goods = { watch: Number.isInteger(g?.watch) ? g.watch : 0, buy: int(g?.buy), sell: int(g?.sell), kind: int(g?.kind), pushed: typeof g?.pushed === 'string' ? g.pushed.slice(0, 40) : null }; }
export const save = (p) => ({ ...p.goods });
const here = (S, p) => S.regionOf(p.x, p.z);
export const sig = (p, S) => (p.goods ? `${here(S, p)}|${p.goods.watch}|${p.goods.buy}|${p.goods.sell}|${shelf(S, here(S, p)).map((r) => Math.round(r.index * 50)).join()}` : '');
/** Prices where the hero stands: [good, index, buy, sell, from|null]. */
export const view = (p, S) => (p.goods ? { at: here(S, p), rows: shelf(S, here(S, p)).map((r) => [r.good, Math.round(r.index * 100) / 100, r.buy, r.sell, r.from ?? null]), left: [left(S, p, 'buy'), left(S, p, 'sell')] } : null);
