// The balance of coin over thirty days (server/economy.mjs) and the rules that keep it: what comes in is spent, late wealth has
// somewhere to go, work on gear is capped, trade moves coin and never makes it, and a beginner can afford a beginner's things.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runEconomy, runCircles, runWorkshops, band } from '../economy.mjs';
import { createSim } from '../../shared/sim/index.js';
import { gearValue } from '../../shared/sim/items.js';
import { CONSUMABLES } from '../../shared/sim/data.js';
import { GIFTS, giftCost, piecesOf, readGifts } from '../../shared/gifts.js';
import { TOWN_STOCK } from '../../shared/property.js';
import { OATHS } from '../../shared/oaths.js';

const runs = Object.fromEntries(['light', 'normal', 'heavy'].map((who) => [who, runEconomy({ who })]));

test('coin that comes in goes out again, in every stretch of the thirty days', () => {
  for (const [who, r] of Object.entries(runs)) for (const [a, b] of [[1, 3], [4, 7], [8, 14], [15, 21], [22, 30]]) {
    const x = band(r, a, b);
    assert.ok(x.share >= .5 && x.share <= 1.25, `${who} spends ${(x.share * 100).toFixed(0)}% in days ${a} to ${b}`);
  }
});
test('no purse runs away: a month ends within a few hours of income', () => {
  for (const [who, r] of Object.entries(runs)) { const late = band(r, 22, 30); assert.ok(r.purse < late.perHour * 8, `${who} holds ${r.purse} at ${late.perHour.toFixed(0)} an hour`); }
  const without = runEconomy({ who: 'heavy', gifts: false });
  assert.ok(without.purse > runs.heavy.purse * 8, 'the towns are what takes up late wealth');
});
test('income levels off once a hero is full grown', () => {
  const r = runs.heavy; assert.ok(band(r, 22, 30).perHour < band(r, 8, 14).perHour * 1.25);
});
test('work on gear is capped, so old wealth cannot become strength without end', () => {
  for (const r of Object.values(runs)) assert.ok(r.reforged <= r.ceiling);
  const r0 = runs.heavy, spent = (d) => r0.buys.filter((b) => b.day >= d && (b.what === 'reforging' || b.what === 'tempering')).reduce((n, b) => n + b.cost, 0);
  assert.ok(spent(15) < band(r0, 15, 30).earned * .1);
});
test('the board stays a small thing beside play', () => {
  assert.ok(runs.normal.ledger.in['daily board'] < Object.values(runs.normal.ledger.in).reduce((a, b) => a + b) * .05);
});
test('a beginner is not priced out', () => {
  const first = band(runs.light, 1, 1);
  assert.ok(first.perHour > CONSUMABLES.potion.price * 10, `a light player's first day earns ${first.perHour.toFixed(0)} an hour`);
  assert.ok(runs.light.buys.some((b) => b.day <= 3 && b.what === 'tempering'));
  assert.ok(giftCost(GIFTS[0], 0) <= first.perHour, 'the first gift is within an hour of a first day');
});
test('new pieces past level 15 are worth less than before, earlier ones exactly the same, and worth never falls with level', () => {
  for (let l = 1; l <= 30; l++) { assert.ok(gearValue(l, 1) <= 5 + l * 3); if (l <= 15) assert.equal(gearValue(l, 1), 5 + l * 3); if (l > 1) assert.ok(gearValue(l, 2.8) > gearValue(l - 1, 2.8)); }
});

function town(oath = 'oath-09') {
  const disk = new Map(), sim = createSim({ seed: 7, bots: 0, now: () => 1e12, clock: () => 1e12, persistence: { load: (t) => disk.get(t) ?? null, save: (t, d) => disk.set(t, JSON.parse(JSON.stringify(d))) } });
  const S = sim._S; sim.addPlayer('a', { name: 'Ada', oath, cls: 'ninja' });
  const p = S.players.get('a'), n = S.npcs.find((x) => x.role === 'oathkeeper' && x.oath === oath);
  p.x = n.x; p.z = n.z; p.y = n.y; S.grid.move(p); S.pgrid.move(p);
  return { sim, S, p, n, disk, pick: (option) => { S.out.length = 0; S.evq.length = 0; S.handle('a', { t: 'dialog', npc: n.id, option }); } };
}
test('trade moves coin from one purse to the other and makes none', () => {
  const { S, p } = town(); S.addPlayer('b', { name: 'Bo', oath: 'oath-09', cls: 'sorcerer' });
  const q = S.players.get('b'); q.x = p.x + 1; q.z = p.z; q.y = p.y; S.grid.move(q); S.pgrid.move(q); p.gold = 500; q.gold = 80;
  const say = (who, msg) => { for (let i = 0; i < 10; i++) S.tick(.05); S.handle(who, { t: 'trade', ...msg }); };
  say('a', { op: 'request', target: 'Bo' }); say('b', { op: 'accept', from: 'a' });
  for (const bad of [-50, 1e9, 2.5, NaN, '40']) say('a', { op: 'offer', items: [], gold: bad });
  say('a', { op: 'offer', items: [], gold: 120 }); say('b', { op: 'offer', items: [], gold: 30 });
  for (const op of ['lock', 'confirm']) for (const who of ['a', 'b']) say(who, { op });
  assert.equal(p.gold + q.gold, 580); assert.deepEqual([p.gold, q.gold], [410, 170]);
});

test('no round with the carts makes coin, on any road, at the kindest prices there are', () => {
  const c = runCircles(); assert.ok(c.best <= 0, `a round leaves ${c.best} more`); assert.ok(c.worst > -60, 'and it is no ruin either');
  assert.ok((runs.heavy.ledger.in['goods by cart road'] ?? 0) <= runs.heavy.ledger.out['goods by cart road']);
});

test('nor does a workshop: goods bought, worked into more and sold again never bring back what they cost', () => {
  const w = runWorkshops(); assert.ok(w.best <= 0, `a batch leaves ${w.best}`); assert.ok(w.worst > -20);
});

test('every town has floor for every gift, clear of what already stands there', () => {
  for (const o of OATHS) for (const g of GIFTS) {
    const list = piecesOf(o.id, g.id); assert.ok(list.length >= g.pieces[0][1], `${o.id} ${g.id}`);
    for (const e of list) assert.ok(Math.hypot(e.x - o.center[0], e.z - o.center[1]) < 64 && e.name);
  }
  assert.ok(Object.keys(TOWN_STOCK).every((id) => piecesOf(id, 'nothing').length === 0));
});
test('a gift is paid once, stands at once, and is there again for an old save', () => {
  const { S, p, pick, disk, sim, n } = town(); p.gold = 2000;
  pick('gift:lamps'); assert.equal(p.gold, 2000 - S.price(p, n, 400)); assert.equal(S.ents.get(piecesOf('oath-09', 'lamps')[0].id).pub.sub, 'lantern');
  const left = p.gold; pick('gift:lamps'); pick('gift:shrine'); pick('gift:__proto__'); assert.equal(p.gold, left, 'not twice, and only the next one');
  p.gold = 3; pick('gift:green'); assert.equal(p.gold, 3); assert.equal(p.gifts['oath-09'].size, 1);
  sim.saveAll(); const saved = disk.get(p.token); assert.deepEqual(saved.gifts, { 'oath-09': ['lamps'] });
  const again = town(); again.S.addPlayer('c', { name: 'Ada', oath: 'oath-09', cls: 'ninja', token: p.token }, saved);
  assert.ok(again.S.ents.has(piecesOf('oath-09', 'lamps')[0].id), 'the giver brings it into another world');
});
test('a save with nonsense for gifts gives nothing and breaks nothing', () => {
  for (const bad of [undefined, null, 4, 'x', [], { 'oath-09': 'lamps' }, { 'oath-99': ['lamps'] }, { 'oath-09': [null, {}, 'crown'] }]) assert.deepEqual(readGifts(bad), {});
  assert.deepEqual([...readGifts({ 'oath-01': ['green', 'green', 'lamps'] })['oath-01']], ['lamps', 'green']);
});
