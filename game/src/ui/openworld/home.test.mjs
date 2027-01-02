// What the Home and Trades screens say, read from a real world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../../../shared/sim/index.js';
import { HOMES, HOME_PLOTS } from '../../../../shared/homes.js';
import * as home from '../../../../shared/sim/home.js';
import { WORK, batchPlan } from '../../../../shared/trades.js';
import { objectAction } from '../openworldView.js';
import { HINTS, nextHint } from './hints.js';
import { furnishingView, homeNews, homeView, tradesView } from './homeView.js';

function world(lvl = 5) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, clock: () => 1.7e12 }); sim.addPlayer('p1', { t: 'hello', name: 'Rowan', oath: 'oath-04', cls: 'ninja' });
  const S = sim._S, p = S.players.get('p1'); p.lvl = lvl; const [x, z] = HOME_PLOTS['oath-04'].yard; S.place(p, x + 2, z, 'test'); p.combatUntil = 0; for (let i = 0; i < 12; i++) sim.tick(.05);
  const you = () => ({ oath: p.oath, gold: p.gold, level: p.lvl, home: home.view(p, S), wilds: { materials: { ...p.wilds.materials } } }); return { sim, S, p, you, run: (m) => { p.combatUntil = 0; sim.handle('p1', { t: 'home', ...m }); for (let i = 0; i < 12; i++) sim.tick(.05); } };
}
test('before a home: the ground beside the board comes first, with what it asks and why not', () => {
  const w = world(3), v = homeView(w.you(), { pos: w.p, level: 3 }); assert.equal(v.ground.length, 15); assert.equal(v.look.oath, 'oath-04'); assert.ok(v.look.at); assert.match(v.look.why, /level 4/); assert.ok(v.first && v.price === 0);
  w.p.lvl = 4; assert.equal(homeView(w.you(), { pos: w.p, level: 4 }).look.why, ''); assert.match(homeView(w.you(), { pos: w.p, level: 4, chosen: 'oath-11' }).look.why, /\d+ m from here/);
});
test('with a home: where it stands, who may enter, what may be set down and what it lacks', () => {
  const w = world(); w.run({ op: 'claim', oath: 'oath-04' }); let v = homeView(w.you(), { pos: w.p, level: 5, party: [{ id: 'q', name: 'Ash' }, { id: 'p1', name: 'Rowan' }], self: 'p1' });
  assert.equal(v.mine.length, 1); assert.equal(v.pick.form, HOMES['oath-04'].form); assert.ok(!v.pick.here && v.pick.distance > 5); assert.ok(v.pick.wakes); assert.deepEqual(v.friends.map((f) => f.name), ['Ash']); assert.ok(!v.canPlace);
  const f = furnishingView(w.you()), bed = f.rows.find((r) => r.kind === 'bed'); assert.equal(bed.have, 1); assert.match(bed.why, /Short of Timber/); assert.ok(!f.rows.some((r) => r.group === 'mark'), 'what is far off is not paraded');
  const own = furnishingView(w.you(), { realm: 'oath-04' }).rows; assert.match(own.find((r) => r.kind === 'fine-4').why, /friends of/); assert.match(own.find((r) => r.kind === 'mark-4').why, /master/);
});
test('the trades: thirty of them, one at hand, a lesson that lends its goods, and a bench that says each step', () => {
  const w = world(); let v = tradesView(w.you(), { pos: w.p }); assert.equal(v.realms.length * 2, 30); assert.equal(v.at.oath, 'oath-04'); assert.ok(v.at.lesson && v.at.ready); assert.equal(v.at.needs.length, 3);
  for (const n of v.at.needs) assert.ok(n.name && n.from, n.id); assert.ok(!tradesView(w.you(), { pos: w.p, chosen: 'oath-09' }).at.ready);
  w.run({ op: 'begin' }); v = tradesView(w.you(), { pos: w.p }); assert.equal(v.job.step, 0); assert.equal(v.job.lots.length, 3); assert.ok(v.job.near);
  const plan = batchPlan('oath-04', w.p.home.job.seed); w.run({ op: 'lot', n: plan.sound }); v = tradesView(w.you(), { pos: w.p }); assert.equal(v.job.sign, plan.sign); w.run({ op: 'act', n: plan.act }); v = tradesView(w.you(), { pos: w.p }); assert.equal(v.job.calls.length, 3); assert.ok(v.job.reading > 0 && v.job.unit === WORK['oath-04'].unit);
  w.run({ op: 'call', n: plan.call }); v = tradesView(w.you(), { pos: w.p }); assert.equal(v.at.held, 4); assert.equal(v.at.make.xp, 20); assert.ok(!v.at.lesson && !v.at.ready && v.at.make.share > 0); w.run({ op: 'errand' }); assert.equal(tradesView(w.you(), { pos: w.p }).errand.who, WORK['oath-04'].who);
});
test('the prompt at a yard and at a home, and the words that come once', () => {
  const w = world(); w.run({ op: 'claim', oath: 'oath-04' }); const you = w.you();
  assert.equal(objectAction({ k: 'o', obj: 'yard', name: 'Screened Basin' }, you).open, 'trades'); const id = you.home.homes['oath-04'].id; assert.equal(objectAction({ k: 'o', obj: 'home', id, name: 'x' }, you).label, 'Your home'); assert.equal(objectAction({ k: 'o', obj: 'home', id: 'other', name: "Ash's Home" }, you).label, "Ash's Home");
  const calm = { materials: {}, kits: 0, camps: 0, suspicion: 0, foreign: 0, level: 5, homes: 0, lessons: 0, yard: 'oath-04' }, told = new Set(); assert.equal(nextHint(calm, told).id, 'yard-home'); told.add('yard-home'); assert.equal(nextHint(calm, told).id, 'yard-work'); assert.equal(nextHint({ ...calm, yard: null, homes: 1, atHome: true, pieces: 0 }, told).id, 'furnish'); assert.ok(HINTS.length);
});
test('no home, no word from the realm: nothing breaks', () => { for (const y of [null, {}, { home: { homes: {} } }]) { homeView(y); furnishingView(y); tradesView(y); } });
test('good news is told in whole words', () => { for (const e of [{ type: 'trade-rank', trade: '04-a', rank: 1, oath: 'oath-04' }, { type: 'home', op: 'claim', oath: 'oath-09' }]) { const n = homeNews(e); assert.ok(n.title && n.sub && n.kicker); assert.doesNotMatch(JSON.stringify(n), /undefined/); } });
