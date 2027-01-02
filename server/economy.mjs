// The purse, measured: a hero plays thirty days through the real rules (S.kill, tears, quests, vendors, the board), and
// every coin in or out is written down by where it came from. Only the fighting and walking are replaced, by the times
// the story estimate uses (shared/saga/estimate.js). No clock, no sockets: the same seed gives the same ledger.
//   node server/economy.mjs            every kind of player, 30 days
//   node server/economy.mjs --json     the same as data
import { pathToFileURL } from 'node:url';
import { createSim } from '../shared/sim/index.js';
import { createMob } from '../shared/sim/mobs.js';
import { armoryChoose, kitOffer, reforgeOffer, vendorStock, REFORGE_MAX, SHOP_MARKUP, rarityRank } from '../shared/sim/armory.js';
import { giveQuestLoot, computeStats } from '../shared/sim/items.js';
import { openRift, tickRifts } from '../shared/sim/rifts.js';
import { addQuest, advance, makeBounty } from '../shared/sim/quests.js';
import { startEvent, tickEvents } from '../shared/sim/events.js';
import { finish as finishJob } from '../shared/sim/regional.js';
import { REGIONAL } from '../shared/regional.js';
import { FLOWS, LOTS, WATCH } from '../shared/trade.js';
import { batchOf } from '../shared/trades.js';
import { choose as goodsChoose, shelf } from '../shared/sim/trade.js';
import { CREATURES } from '../shared/creatures.js';
import { OATHS, OATH_BY_ID } from '../shared/oaths.js';
import { choose as giftChoose } from '../shared/sim/gifts.js';
import { tick as dailyTick } from '../shared/sim/daily.js';
import { RATES } from '../shared/saga/estimate.js';
import { QUESTS } from '../shared/saga/index.js';
import { reward } from '../shared/saga/rules.js';
import { trialFor } from '../shared/ward-trials.js';
import { DISTRICTS } from '../shared/districts.js';
import { CLUE_GOLD } from '../shared/district-clues.js';
import { learnRequirements, oathOfAbility } from '../shared/covenant.js';
import { GIFTS, finished, giftCost } from '../shared/gifts.js';
import { ABILITIES_BY_OATH } from '../shared/abilities.js';

/** Minutes a day, and how a player of that kind fights and spends. `lessons`: techniques of other realms they come to want. */
export const PLAYERS = Object.freeze({
  light: { minutes: 20, lessons: 2, rank: 1 },
  normal: { minutes: 60, lessons: 5, rank: 2 },
  heavy: { minutes: 240, lessons: 10, rank: 3 },
});
/** s a hero spends in a yard for five jobs: to each some thirty metres at a run and the work itself, one real choice, one talk. */
const YARD = (5 * (REGIONAL.work / 1000 + 30 / 6.4) + RATES.decide + RATES.talk) * RATES.drift;
const HOME = 'oath-09', WALK = 40; // s between two things to do, on a road already opened
const TOWN_EVERY = 1200;           // s between two calls on the vendors
const score = (i) => (i?.stats?.power ?? 0) * 2 + (i?.stats?.hp ?? 0) + (i?.stats?.armor ?? 0) * 2 + ((i?.stats?.crit ?? 0) + (i?.stats?.haste ?? 0)) * 3;

const keeper = (S, oath) => S.npcs.find((n) => n.role === 'quartermaster' && n.oath === oath);
/** One way with full hands, through the real counter: what `from` makes is bought there and sold at the other end. Coins earned. */
function haul(S, p, f) {
  const was = p.gold;
  for (let i = 0; i < LOTS; i++) goodsChoose(S, p, keeper(S, f.from), `goods:b:${f.good}`);
  goodsChoose(S, p, keeper(S, f.to), `goods:s:${f.good}`);
  return p.gold - was;
}
/**
 * Could somebody live on the carts? There and back on every road, a fresh allowance each leg, with shelves set as kindly as
 * they ever get: bare where they sell, full where they buy. {best, worst}: coins one round of any road leaves them.
 */
export function runCircles({ seed = 15015, rounds = 3 } = {}) {
  const S = createSim({ seed, bots: 0, now: () => 1.7e12, clock: () => 1.7e12 })._S; S.addPlayer('c', { name: 'Carter', oath: HOME, cls: 'ninja' });
  const p = S.players.get('c'), made = [];
  for (const f of FLOWS) {
    const back = FLOWS.find((x) => x.from === f.to && x.to === f.from); p.gold = 1000;
    for (let i = 0; i < rounds; i++) for (const leg of [f, back]) { S.t += WATCH; S.trade.stock.set(leg.n, 0); S.feedMarket(leg.from, WATCH); haul(S, p, leg); S.evq.length = S.out.length = 0; }
    made.push((p.gold - 1000) / rounds);
  }
  return { best: Math.max(...made), worst: Math.min(...made) };
}

/**
 * Or on a workshop? For every realm's batch: the two goods from abroad bought through the counter wherever they are cheapest,
 * worked by hand into four, and sold wherever they are dearest. The realm's own bundles are counted as free, which they are
 * not. {best, worst}: coins one batch leaves.
 */
export function runWorkshops({ seed = 15015 } = {}) {
  const S = createSim({ seed, bots: 0, now: () => 1.7e12, clock: () => 1.7e12 })._S; S.addPlayer('c', { name: 'Maker', oath: HOME, cls: 'ninja' });
  const p = S.players.get('c'), made = [], bag = p.wilds.materials, one = (oath, side, good) => goodsChoose(S, p, keeper(S, oath), `goods:${side}:${good}`);
  for (const o of OATHS) {
    const b = batchOf(o.id); p.gold = 1000; S.t += WATCH; for (const k of Object.keys(bag)) delete bag[k];
    for (const mat of b.imports) { // at its maker's while the sheds are full, or off the realm's own shelf when that is cheaper
      const good = Number(mat.slice(4)), maker = OATHS[good - 1].id, road = FLOWS.find((f) => f.from === maker && f.to === o.id); S.feedMarket(maker, WATCH); if (road) S.trade.stock.set(road.n, 2);
      const from = [maker, ...(road ? [o.id] : [])].sort((x, y) => shelf(S, x).find((r) => r.good === good).buy - shelf(S, y).find((r) => r.good === good).buy)[0]; one(from, 'b', good);
    }
    if (!b.imports.every((m) => bag[m] >= 1)) throw new Error(`no goods for ${o.id}`);
    for (const m of b.imports) bag[m]--; bag[b.out] = (bag[b.out] ?? 0) + b.n;
    const out = FLOWS.filter((f) => f.from === o.id); for (const f of out) S.trade.stock.set(f.n, 0);
    const to = out.sort((x, y) => shelf(S, y.to).find((r) => r.good === o.index).sell - shelf(S, x.to).find((r) => r.good === o.index).sell)[0].to; one(to, 's', o.index);
    made.push(p.gold - 1000); S.evq.length = S.out.length = 0;
  }
  return { best: Math.max(...made), worst: Math.min(...made) };
}

/** `gifts: false` leaves the towns out, to show what the purse does without them. */
export function runEconomy({ gifts = true,  who = 'normal', days = 30, seed = 15015, oath = HOME, cls = 'ninja' } = {}) {
  let today = 0;
  const kind = PLAYERS[who], S = createSim({ seed, bots: 0, campaign: true, now: () => 1.7e12, clock: () => 1.7e12 + today * 864e5 })._S;
  S.addPlayer('e1', { name: 'Ledger', oath, cls });
  const p = S.players.get('e1'), ledger = { in: {}, out: {} }, daily = [], buys = [];
  let purse = p.gold, why = 'start', day = null;
  Object.defineProperty(p, 'gold', { enumerable: true, configurable: true, get: () => purse, set(v) {
    const d = v - purse, side = d > 0 ? 'in' : 'out';
    if (d) { ledger[side][why] = (ledger[side][why] ?? 0) + Math.abs(d); if (day) { day[side] += Math.abs(d); day.by[why] = (day.by[why] ?? 0) + d; } }
    purse = v;
  } });
  const as = (name, fn) => { const was = why; why = name; try { return fn(); } finally { why = was; } };
  // The board pays for work done inside other work: book it under the board.
  const evTo = S.evTo.bind(S);
  S.evTo = (to, e) => { if (e.type === 'daily' && e.op !== 'claim' && e.gold && why !== 'daily board') { ledger.in[why] -= e.gold; ledger.in['daily board'] = (ledger.in['daily board'] ?? 0) + e.gold; } evTo(to, e); };
  const npc = (role, at = oath) => S.npcs.find((n) => n.role === role && n.oath === at);
  let left = 0, town = 0;
  const spend = (s) => { left -= s; town += s; S.t += s * 1000; S.evq.length = 0; S.out.length = 0; S.corpses.length = 0; };
  const roster = (role, o = oath) => CREATURES.find((c) => c.oath === o && c.role === role);

  function wear() {
    for (let i = p.inventory.length; i--;) {
      const it = p.inventory[i], slot = it?.slot;
      if (it?.kind !== 'gear' || it.lvl > p.lvl + 2 || score(it) <= score(p.equipment[slot])) continue;
      const old = p.equipment[slot]; p.equipment[slot] = it;
      if (old) p.inventory[i] = old; else p.inventory.splice(i, 1);
    }
    computeStats(p);
  }
  function fell(role, lvl, fields = {}) {
    const m = createMob(S, roster(role).id, p.x, p.z, Math.max(1, Math.min(30, lvl)), { fields: { respawnMs: 0, ...fields } });
    if (role === 'boss') p.prowess?.fights.set(m.id, { start: 0, at: [0, 0, 0, 0, 0].map((_, i) => (i === kind.rank ? 9 : 0)) });
    as(role === 'boss' ? 'bosses' : 'creatures', () => S.kill(m, p));
    if (S.ents.has(m.id)) S.despawnMob(m);
    spend(RATES.fight[role] * (1 + RATES.fall));
  }
  function camp(roles = ['common', 'common', 'common', 'veteran']) {
    spend(WALK);
    const lvl = Math.max(1, p.lvl - 1), c = { level: lvl, mobs: [], cleared: false, x: p.x, z: p.z, oath };
    roles.forEach((role, i) => {
      const m = createMob(S, roster(role).id, p.x, p.z, lvl, { fields: { respawnMs: 0 } });
      c.mobs.push(m); m.camp = c;
      const last = i === roles.length - 1;
      as('creatures', () => S.kill(m, p));
      if (last) { /* the camp pays inside the same call */ }
      if (S.ents.has(m.id)) S.despawnMob(m);
      spend(RATES.fight[role] * (1 + RATES.fall));
    });
  }
  function tear() {
    spend(WALK);
    const back = [p.x, p.z]; // tears open in the wilds: the hero stands in this one
    as('rifts', () => {
      const r = openRift(S, { x: p.x, z: p.z, y: p.y, oath }, p);
      for (let i = 0; i < 40 && S.rifts.list.includes(r); i++) {
        tickRifts(S);
        for (const m of [...r.mobs]) if (m.alive) as('creatures', () => S.kill(m, p));
        S.t += 1000; S.evq.length = 0; S.out.length = 0;
      }
    });
    [p.x, p.z] = back;
    spend(RATES.rift);
  }
  function surge() {
    spend(WALK * 2);
    const ev = startEvent(S, 'surge', oath);
    p.x = ev.x; p.z = ev.z; S.grid.move(p); S.pgrid.move(p);
    for (let i = 0; i < 2; i++) { ev.until = S.t; tickEvents(S); } // the warning and the muster
    // Five jobs by this pair of hands, the crew at the rest, and a few of the raiders who came for it.
    as('events', () => { ev.jobs.filter((j) => !j.opt || j.opt[2]).forEach((j, i) => finishJob(S, ev, j, i < 5 ? p : null)); });
    for (let i = 0; i < 3; i++) fell('common', p.lvl);
    as('events', () => tickEvents(S));
    spend(YARD);
  }
  const jobs = {
    chain() { // the opening campaign and its second act, step by step through the real quest code
      const q = [...p.quests.values()].find((x) => x.campaignIndex || x.step);
      if (!q) return false;
      spend(420); for (let i = 0; i < 3; i++) as('creatures', () => fell('common', p.lvl));
      as('quests', () => advance(S, p, q, q.goal));
      return true;
    },
    saga() {
      const q = tale.find((x) => !told.has(x.id) && x.lvl <= p.lvl);
      if (!q) return false;
      told.add(q.id); spend(240); for (let i = 0; i < 5; i++) fell('common', p.lvl); fell('veteran', p.lvl);
      as('quests', () => { giveQuestLoot(S, p, { gold: q.gold, rarity: q.gear }); S.giveXp(p, reward(q, p.lvl, p.xp)); });
      return true;
    },
    bounty() {
      const q = addQuest(S, p, makeBounty(S, p, oath));
      if (!q) return false;
      spend(WALK * 2);
      const role = CREATURES.find((c) => c.id === q.targets[0]).role;
      for (let i = 0; i < q.goal; i++) fell(role, p.lvl);
      as('bounties', () => { if (p.quests.has(q.id)) advance(S, p, q, q.goal); });
      return true;
    },
    lair() { spend(WALK * 3); fell('boss', Math.min(p.lvl, 24)); return true; },
    district() {
      const d = DISTRICTS[seen]; if (!d) return false;
      seen++; spend(240); const c = trialFor(d.n);
      as('districts', () => { p.gold += c.reward; p.gold += c.goldBonus; p.gold += CLUE_GOLD; p.gold += 15; if (seen % 5 === 0) p.gold += 24; });
      return true;
    },
    caravan() { spend(150); as('districts', () => { if (p.gold >= 9) { as('cargo', () => { p.gold -= 9; }); p.gold += 23; } }); return true; },
    haul() { // there and back along one of home's own roads
      const out = FLOWS.filter((f) => f.from === oath)[hauls++ % FLOWS.filter((f) => f.from === oath).length], home = FLOWS.find((f) => f.from === out.to && f.to === oath);
      as('goods by cart road', () => { for (const f of [out, home]) { spend(150); haul(S, p, f); } }); return true;
    },
  };
  const tale = QUESTS.filter((q) => !q.review).sort((a, b) => a.lvl - b.lvl).slice(0, 212), told = new Set();
  let seen = 0, turn = 0, learned = 0, hauls = 0, hauled = -1;

  // ---------- what a player does with a purse, in the order most of them want it
  const note = (what, cost) => { if (cost > 0) buys.push({ day: daily.length, lvl: p.lvl, what, cost }); };
  const counter = (role, opt, label) => { const n = npc(role), was = purse, r = as(label, () => armoryChoose(S, p, n, opt)); note(label, was - purse); return r; };
  function market() {
    town = 0; spend(60); wear();
    const q = npc('quartermaster'), a = npc('artisan');
    p.shopPage = null;
    counter('quartermaster', 'sell', 'gear sold');
    for (const it of p.inventory.filter((i) => i.kind === 'gear')) counter('quartermaster', `sell:${it.id}`, 'gear sold');
    counter('quartermaster', 'sell-mats', 'materials sold');
    const bottles = p.inventory.find((i) => i.key === 'potion')?.qty ?? 0;
    for (let i = bottles; i < 5 && purse > S.price(p, q, 20) * 3; i++) as('potions', () => { p.gold -= S.price(p, q, 20); const it = p.inventory.find((x) => x.key === 'potion'); if (it) it.qty++; });
    if (kitOffer(S, p, a).steps) counter('artisan', 'temper-kit', 'tempering');
    // Lessons of other realms, as the level allows them.
    while (learned < kind.lessons) {
      const open = OATHS.filter((o) => o.id !== oath).flatMap((o) => ABILITIES_BY_OATH[o.id] ?? []).filter((x) => oathOfAbility(x.id) && !p.covenant.learned.includes(x.id))
        .map((x) => ({ x, r: learnRequirements(oath, x.id) })).filter(({ r }) => r && r.level <= p.lvl && !r.ultimate && r.gold <= purse * .6).sort((m, n) => n.r.depth - m.r.depth || m.r.gold - n.r.gold)[0];
      if (!open) break;
      as('lessons', () => { p.gold -= open.r.gold; }); note('lessons', open.r.gold); p.covenant.learned.push(open.x.id); learned++;
    }
    p.wilds.materials.ingot = p.wilds.materials.leather = 60; // the road gives more metal and hide than the bench asks
    const shelf = vendorStock(S, p, q).map((l, i) => ({ ...l, i })).filter((l) => !l.sold && l.item.slot && score(l.item) > score(p.equipment[l.item.slot]) * 1.12 && S.price(p, q, l.item.value * SHOP_MARKUP) <= purse * .7)[0];
    if (shelf) { counter('quartermaster', `buy:${shelf.i}`, 'vendor gear'); wear(); }
    for (const slot of Object.keys(p.equipment)) for (;;) { // only work that will last: rare or better
      const o = reforgeOffer(S, p, a, slot);
      if (!o || rarityRank(o.it) < 2 || o.gold > purse * .5) break;
      counter('artisan', `reforge:${slot}`, 'reforging');
    }
    computeStats(p);
    // What is left over goes to the towns, home first. Nobody empties their purse for a planter: half of it at most.
    for (const oathId of gifts ? [oath, ...OATHS.map((o) => o.id).filter((o) => o !== oath)] : []) {
      const k = npc('oathkeeper', oathId);
      for (;;) {
        const g = GIFTS.find((x) => !p.gifts[oathId]?.has(x.id));
        if (!g || S.price(p, k, giftCost(g, finished(p.gifts))) > purse * .5) break;
        const was = purse; as('town gifts', () => { giftChoose(S, p, k, `gift:${g.id}`); }); note('town gifts', was - purse);
      }
      if (!p.gifts[oathId] || p.gifts[oathId].size < GIFTS.length) break; // one town at a time
    }
  }

  for (let d = 0; d < days; d++) {
    day = { day: d + 1, in: 0, out: 0, by: {} };
    today = d; S.t += 1000; S.tickN = 0; // the board: gift first, and the day's three tasks come in as the play does them
    as('daily board', () => { dailyTick(S); S.handle('e1', { t: 'daily', op: 'claim' }); });
    left += kind.minutes * 60; let drank = 0;
    while (left > 0) {
      // A turn of the wheel: story while there is any, and the open world between its pages.
      const t = turn++;
      if (!(t % 2 === 0 && (jobs.chain() || jobs.saga()))) {
        const k = Math.floor(t / 2) % 8;
        if (k === 0 || k === 3 || k === 6) tear();
        else if (k === 1) jobs.bounty();
        else if (k === 2) camp();
        else if (k === 4) surge();
        else if (k === 5) jobs.district() || (hauled < daily.length ? (hauled = daily.length, jobs.haul()) : jobs.caravan());
        else if (p.lvl >= 8) jobs.lair(); else camp();
      }
      wear();
      if (Math.floor((kind.minutes * 60 - left) / 420) > drank) { drank++; const b = p.inventory.find((i) => i.key === 'potion'); if (b && --b.qty <= 0) p.inventory.splice(p.inventory.indexOf(b), 1); } // a draught every seven minutes
      if (town > TOWN_EVERY || left <= 0) market();
    }
    day.lvl = p.lvl; day.purse = purse; daily.push(day);
  }
  const towns = finished(p.gifts);
  const worn = Object.values(p.equipment).filter((i) => i?.stats);
  return { who, days, hours: days * kind.minutes / 60, ledger, daily, buys, lvl: p.lvl, purse, towns, given: Object.values(p.gifts).reduce((n, s) => n + s.size, 0), reforged: worn.reduce((n, i) => n + (i.ref ?? 0), 0), ceiling: worn.length * REFORGE_MAX };
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
/** Coins earned and spent between two days, and what share of the income was spent. */
export function band(run, from, to) {
  const list = run.daily.slice(from - 1, to), earned = list.reduce((a, d) => a + d.in, 0), spent = list.reduce((a, d) => a + d.out, 0);
  return { earned, spent, share: earned ? spent / earned : 0, perHour: earned / (run.hours * list.length / run.days) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const t0 = performance.now(), runs = Object.keys(PLAYERS).map((who) => runEconomy({ who }));
  if (process.argv.includes('--json')) console.log(JSON.stringify(runs.map(({ buys, ...r }) => r)));
  else for (const r of runs) {
    console.log(`\n${r.who}: ${r.hours} h over ${r.days} days, level ${r.lvl}, purse ${r.purse} (kept and given ${r.purse + (r.ledger.out["town gifts"] ?? 0)}), in ${sum(r.ledger.in)}, out ${sum(r.ledger.out)}, reforged ${r.reforged}/${r.ceiling}, ${r.given} gifts, ${r.towns} towns finished`);
    for (const side of ['in', 'out']) console.log(`  ${side === 'in' ? 'earned' : 'spent '} an hour: ${Object.entries(r.ledger[side]).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / r.hours).toFixed(0)}`).join(', ')}`);
    for (const [a, b] of [[1, 3], [4, 7], [8, 14], [15, 21], [22, 30]]) { const x = band(r, a, b), d = r.daily[b - 1]; console.log(`  days ${a} to ${b}: ${x.perHour.toFixed(0)} an hour, ${(x.share * 100).toFixed(0)}% spent, then level ${d.lvl} with ${d.purse}`); }
  }
  const c = runCircles(); console.log(`\na round of any road with the carts, at the best prices there are: ${c.best.toFixed(1)} to ${c.worst.toFixed(1)} coins`);
  const w = runWorkshops(); console.log(`a batch worked from bought goods and sold, at the same: ${w.best} to ${w.worst} coins`);
  console.log(`\n${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
