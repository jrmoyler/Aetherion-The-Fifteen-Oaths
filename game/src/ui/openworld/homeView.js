// What the Home and Trades screens say, worked out from the realm's word (shared/sim/home.js view). Pure, no DOM.
import { OATHS, OATH_BY_ID } from '../../../../shared/oaths.js';
import { MATERIALS } from '../../../../shared/crafting.js';
import { FINE_STANDING, FITTINGS, HOMES, HOME_LEVEL, LAMP_MAX, PIECES, PIECE_MAX, realmName } from '../../../../shared/homes.js';
import { CALLS, TRADES, TRADE_RANKS, WORK, batchOf, rankOf, tradeId } from '../../../../shared/trades.js';
import { HOME_PLOTS } from '../../../../shared/home-ground.js';

const num = (v) => (Number.isFinite(v) ? v : 0), near = (x, z, p) => Math.round(Math.hypot(x - num(p?.x), z - num(p?.z)));
const cost = (c, have) => Object.entries(c).map(([id, need]) => ({ id, name: MATERIALS[id]?.name ?? id, need, have: num(have?.[id]), ok: num(have?.[id]) >= need }));
export const DOORS = [['closed', 'Closed', 'Only you, and those you trust to arrange it'], ['party', 'Companions', 'Those you travel with'], ['open', 'Open', 'Anyone who passes']];

/** Your homes, the ground you could still take, and the one that is looked at. */
export function homeView(you, { chosen = null, pos = null, level = 1, party = [], self = null } = {}) {
  const h = you?.home; if (!h) return null; const here = h.here ?? {}, gold = num(you.gold ?? you.g);
  const mine = Object.entries(h.homes ?? {}).map(([oath, r]) => ({ oath, realm: realmName(oath), form: HOMES[oath].form, accent: OATH_BY_ID[oath].accent, ...r, here: !!here.site?.mine && here.site.oath === oath, board: here.yard === oath, distance: r.x == null ? null : near(r.x, r.z, pos), wakes: h.wake === oath }));
  const ground = OATHS.filter((o) => !h.homes?.[o.id]).map((o) => { const [x, z] = HOME_PLOTS[o.id].yard; return { oath: o.id, realm: realmName(o.id), form: HOMES[o.id].form, shop: HOMES[o.id].shop, answer: HOMES[o.id].answer, accent: o.accent, distance: near(x, z, pos), at: here.yard === o.id, x, z }; }).sort((a, b) => b.at - a.at || a.distance - b.distance);
  const pick = mine.find((m) => m.oath === chosen) ?? (ground.some((g) => g.oath === chosen) ? null : mine.find((m) => m.here) ?? mine[0]) ?? null, look = pick ? null : ground.find((g) => g.oath === chosen) ?? ground[0] ?? null;
  const site = here.site ?? null, guest = site && !site.mine ? { who: site.who, realm: realmName(site.oath), edit: site.edit, enter: site.enter, work: here.post?.by === 'guest' } : null;
  return {
    mine, ground, guest, price: num(h.price), first: !mine.length, level, open: level >= HOME_LEVEL, pick: pick && { ...pick, answer: HOMES[pick.oath].answer, fittings: FITTINGS[pick.oath], shopName: HOMES[pick.oath].shop, station: WORK[pick.oath].station, abroad: !!site && site.abroad && pick.here, tend: cost({ timber: 2, [batchOf(pick.oath).raw]: 1 }, you.wilds?.materials) },
    look: look && { ...look, why: level < HOME_LEVEL ? `The stewards give ground from level ${HOME_LEVEL}.` : !look.at ? `Ask at the steward's board in ${look.realm}, ${look.distance} m from here.` : gold < num(h.price) ? `It asks ${h.price} gold, once. You carry ${gold}.` : '' },
    editors: h.editors ?? [], friends: party.filter((m) => m.id !== self && !(h.editors ?? []).includes(m.name)).map((m) => ({ id: m.id, name: m.name })), canPlace: !!site?.edit, site,
  };
}
/** Everything that can be made or set down, in the order a house wants it. */
export function furnishingView(you, { realm = null } = {}) {
  const h = you?.home; if (!h) return null; const have = you.wilds?.materials, site = h.here?.site, store = site?.store ?? h.store ?? {}, bench = !!h.here?.post || !!you.camp?.stations?.includes?.('bench');
  const rows = Object.entries(PIECES).map(([kind, d]) => {
    const rank = d.oath ? rankOf(num(h.xp?.[tradeId(d.oath, 'make')])) : 0, known = !d.oath || (d.mark ? rank >= 4 : rank >= 2 || (h.fine ?? []).includes(d.oath)), needs = cost(d.cost, have), short = needs.filter((n) => !n.ok);
    return { kind, name: d.name, size: `${d.w} by ${d.d} m`, have: num(store[kind]), known, needs, lamp: !!d.lamp, oath: d.oath ?? null, group: d.mark ? 'mark' : d.fine ? 'fine' : 'common',
      why: !known ? (d.mark ? `For a master of ${TRADES[tradeId(d.oath, 'make')].name}` : `For friends of ${realmName(d.oath)} (standing ${FINE_STANDING}) and its journeymen`) : !bench ? 'Made at a workbench' : short.length ? `Short of ${short.map((n) => n.name).join(', ')}` : '' };
  });
  return { rows: rows.filter((r) => r.have || r.group === 'common' || r.known || r.oath === realm), bench, most: PIECE_MAX, lamps: LAMP_MAX, theirs: !!site?.store };
}
/** The thirty trades, two to a realm, and the work at the station in reach. */
export function tradesView(you, { chosen = null, pos = null } = {}) {
  const h = you?.home; if (!h) return null; const post = h.here?.post ?? null, have = you.wilds?.materials;
  const trade = (id) => { const xp = num(h.xp?.[id]), rank = rankOf(xp), next = TRADE_RANKS[rank + 1]; return { id, name: TRADES[id].name, xp, rank, title: TRADE_RANKS[rank].name, next: next ? { name: next.name, left: next.at - xp, gives: next.gives } : null, share: next ? (xp - TRADE_RANKS[rank].at) / (next.at - TRADE_RANKS[rank].at) : 1 }; };
  const realms = OATHS.map((o) => { const [x, z] = HOME_PLOTS[o.id].yard; return { oath: o.id, realm: realmName(o.id), accent: o.accent, make: trade(tradeId(o.id, 'make')), serve: trade(tradeId(o.id, 'serve')), here: post?.oath === o.id, distance: near(x, z, pos), x, z }; });
  const at = realms.find((r) => r.oath === (h.job?.oath ?? chosen)) ?? realms.find((r) => r.here) ?? realms.find((r) => r.oath === you.oath) ?? [...realms].sort((a, b) => a.distance - b.distance)[0], w = WORK[at.oath], b = batchOf(at.oath), lesson = !(h.lessons ?? []).includes(at.oath), needs = cost(b.in, have);
  const from = (id) => realmName(`oath-${id.slice(4).padStart(2, '0')}`);
  return {
    realms, post, job: h.job && { ...h.job, calls: CALLS, unit: w.unit, station: w.station, work: w.work, good: w.good, near: post?.oath === h.job.oath }, errand: h.errand && { oath: h.errand.oath, realm: realmName(h.errand.oath), service: WORK[h.errand.oath].service, who: WORK[h.errand.oath].who },
    at: { ...at, station: w.station, work: w.work, lesson, needs: needs.map((n) => ({ ...n, from: n.id.startsWith('res-') ? from(n.id) : 'gathered here' })), gives: MATERIALS[b.out]?.name ?? b.out, out: b.out, held: num(have?.[b.out]), ready: at.here && (lesson || needs.every((n) => n.ok)), service: w.service, who: w.who,
      why: !at.here ? `Done at the ${w.station}, ${at.distance} m from here${Object.hasOwn(h.homes ?? {}, at.oath) ? ', or in your home there' : ''}.` : lesson ? 'Your first batch here is a lesson. The steward lends everything.' : needs.every((n) => n.ok) ? '' : 'You are short of what it takes.' },
    teacher: h.here?.teacher ?? null, whose: post?.by ?? null,
  };
}
/** What is said when a trade is risen in, or ground is given. */
export const homeNews = (e) => (e.type === 'trade-rank' ? { kind: 'quest', kicker: TRADES[e.trade]?.name ?? 'Your trade', title: TRADE_RANKS[e.rank]?.name ?? '', sub: TRADE_RANKS[e.rank]?.gives ?? '' } : { kind: 'chapter', kicker: 'A home of your own', title: HOMES[e.oath].form, sub: `In ${realmName(e.oath)}. It is yours for good.` });
