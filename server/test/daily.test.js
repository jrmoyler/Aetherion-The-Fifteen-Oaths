// The day's board (shared/daily.js, shared/sim/daily.js): where a day turns, what a missed one costs, what a clock can and cannot do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { CREATURES } from '../../shared/creatures.js';
import { createMob } from '../../shared/sim/mobs.js';
import { validate } from '../lib/validate.js';
import { createHost } from '../../game/src/net/simHost.js';
import { MENU_MESSAGES } from '../../game/src/net/menuMessages.js';
import { DAY_MS, OFFERS, TASKS, claim, dayOf, giftFor, next, offerOn, read, tasksOn, turn, week, weekday } from '../../shared/daily.js';

const at = (iso) => Date.parse(iso);
const hero = (o = {}) => ({ name: 'Ada', oath: 'oath-09', cls: 'ninja', lvl: 10, tears: 3, ult: true, ...o });
const run = (days) => { const d = read(); for (const x of days) { turn(d, x); claim(d, x, 5); } return d; };

test('a day turns at four in the morning where the player is', () => {
  assert.equal(dayOf(at('2026-03-10T03:59:00Z'), 0) + 1, dayOf(at('2026-03-10T04:00:00Z'), 0));
  assert.equal(dayOf(at('2026-03-10T03:59:00Z'), 60), dayOf(at('2026-03-10T04:00:00Z'), 0), 'an hour east it has turned');
  assert.equal(dayOf(0, 1e9), dayOf(0, 0)); assert.equal(dayOf(0, 1.5), dayOf(0, 0));
  assert.equal(weekday(dayOf(at('2026-03-09T12:00:00Z'), 0)), 0, 'a Monday');
});
test('a run of days, one free rest day in seven, and a gentle start again', () => {
  assert.equal(run([100, 101, 102]).streak, 3);
  const r = run([100, 101, 103]); assert.equal(r.streak, 3); assert.equal(r.rest, 102);
  assert.equal(run([100, 101, 103, 105]).streak, 1, 'a second missed day in the same seven');
  assert.equal(run([100, 101, 103, 104, 105, 106, 107, 108, 110]).streak, 9, 'the next rest day is free again');
  const b = run([100, 101, 102, 103, 110]); assert.equal(b.streak, 1); assert.equal(b.best, 4); assert.equal(b.total, 5);
  assert.equal(next(run([100, 101, 102, 103]), 110).broke, true);
});
test('one gift a day, whatever is asked', () => {
  const d = read(); turn(d, 50); assert.equal(claim(d, 50, 9).gift.text, giftFor(1, 9).text); assert.equal(claim(d, 50, 9), null); assert.equal(d.streak, 1);
  turn(d, 49); assert.equal(d.seen, 50); assert.equal(claim(d, d.seen, 9), null, 'a day back opens nothing');
});
test('a clock set forward and put right again leaves gifts owed, and keeps the run', () => {
  const d = run([100, 101, 102, 130, 131]); // the last two on a clock a month ahead
  const before = d.total; assert.equal(turn(d, 103), 103); assert.equal(d.owed, 2); assert.equal(d.last, 102);
  assert.equal(claim(d, 103, 9).gift, null); turn(d, 104); assert.equal(claim(d, 104, 9).gift, null); turn(d, 105); assert.ok(claim(d, 105, 9).gift);
  assert.equal(d.total, before + 3); assert.equal(d.best >= 3, true);
});
test('a save with anything in it reads as a sound record', () => {
  const blank = read();
  for (const bad of [null, 7, 'x', [], { streak: -4, last: 1.5, past: 'no', tasks: [['rob', 1]], on: 9, tz: 9999 }, { past: [null, {}, NaN, -1], tasks: [['hunt'], 3, null], on: 4 }, { tasks: [['__proto__', 1], ['hunt', 1], ['hand', 1]], on: 4 }, { streak: 1e300, best: '9' }])
    assert.deepEqual(read(bad), blank, JSON.stringify(bad));
  const d = run([100, 101]); assert.deepEqual(read(JSON.parse(JSON.stringify(d))), d);
  assert.equal(read({ last: 5, streak: 3, on: 5, tasks: [['hunt', 999], ['word', -2], ['hand', 1]] }).tasks[0][1], 0, 'a count past the end is no count');
});
test('tasks: three, the same for the same hero and day, fit for the hero, and never two days alike', () => {
  for (let lvl = 1; lvl <= 30; lvl++) for (let day = 0; day < 40; day++) {
    const h = hero({ lvl, tears: lvl > 3 ? 1 : 0, ult: lvl > 8 }), t = tasksOn(day, h);
    assert.equal(new Set(t).size, 3); assert.deepEqual(t, tasksOn(day, h)); for (const k of t) { assert.ok(TASKS[k].when(h)); assert.ok(TASKS[k].text(h).length < 80); }
    if (lvl >= 2) assert.notEqual(t[0], tasksOn(day + 1, h)[0]);
  }
  assert.ok(new Set(Array.from({ length: 12 }, (_, i) => tasksOn(5, hero({ name: `H${i}` })).join())).size > 3);
});
test('every offer comes round again within three days', () => { for (let d = 0; d < 9; d++) assert.deepEqual(new Set([0, 1, 2].map((i) => offerOn(d + i))), new Set(OFFERS)); });
test('the week shows kept, rested, missed, today and ahead', () => {
  const monday = 4 + 7 * 100, d = run([monday, monday + 2]); turn(d, monday + 3);
  assert.deepEqual(week(d, monday + 3).map((x) => x.state), ['kept', 'rest', 'kept', 'today', 'ahead', 'ahead', 'ahead']);
});

function world(saved, clock = { at: at('2026-03-10T12:00:00Z') }, tz = 0) {
  const disk = new Map(), sim = createSim({ seed: 3, bots: 0, now: () => 1e12, clock: () => clock.at, persistence: { load: () => null, save: (t, d) => disk.set(t, JSON.parse(JSON.stringify(d))) } });
  sim.addPlayer('a', { name: 'Ada', oath: 'oath-09', cls: 'ninja', tz }, saved);
  const S = sim._S, p = S.players.get('a');
  const beat = (n = 12) => { const said = []; for (let i = 0; i < n; i++) for (const o of sim.tick(.05)) if (o.msg.t === 'ev') said.push(o.msg.e ?? o.msg); return said; };
  return { sim, S, p, clock, beat, disk, say: (op, more) => S.handle('a', { t: 'daily', op, ...more }), file: () => { sim.saveAll(); return disk.get(p.token); } };
}
test('claiming twice, or for another day, pays once', () => {
  const w = world(), had = w.p.gold; w.say('claim'); const paid = w.p.gold - had; assert.ok(paid > 0);
  for (let i = 0; i < 20; i++) w.say('claim', { day: 99999, clock: 1e15 }); assert.equal(w.p.gold - had, paid); assert.equal(w.p.daily.streak, 1);
  w.clock.at += DAY_MS; w.say('claim'); assert.equal(w.p.daily.streak, 2); w.say('nothing'); w.say('__proto__');
});
test('validation lets through three words and nothing else', () => {
  assert.deepEqual(validate({ t: 'daily', op: 'claim', day: 5 }), { t: 'daily', op: 'claim' });
  for (const bad of [{ op: 'grant' }, { op: null }, {}, { op: ['claim'] }]) assert.ok(!validate({ t: 'daily', ...bad }));
  assert.equal(validate({ t: 'hello', name: 'A', oath: 'oath-01', cls: 'ninja', tz: 120 }).tz, 120);
  for (const tz of [1e9, 'x', 1.5, null, {}]) { const m = validate({ t: 'hello', name: 'A', oath: 'oath-01', cls: 'ninja', tz }); assert.ok(m && m.tz === undefined, 'an odd zone is dropped, the hero still enters'); }
});
test('two sessions from one save: each holds one gift, and the save that lands last has taken one', () => {
  const first = world(), saved = first.file(), a = world(saved), b = world(saved); a.say('claim'); b.say('claim');
  assert.equal(a.p.gold, b.p.gold); const last = world(b.file()), had = last.p.gold; last.say('claim'); assert.equal(last.p.gold, had); assert.equal(last.p.daily.total, 1);
});
test('the day turns in a world left running, and while it is paused', () => {
  const w = world(); w.say('claim'); w.beat(); const day = w.p.daily.on; w.clock.at += DAY_MS; w.beat();
  assert.equal(w.p.daily.on, day + 1); assert.equal(w.S.youState(w.p).daily.taken, false);
  assert.ok(MENU_MESSAGES.has('daily'));
  const sent = [], host = createHost({ bots: 0, frameDriven: true, emit: (b) => sent.push(...b) });
  host.receive({ t: 'hello', name: 'Ada', oath: 'oath-09', cls: 'ninja', tz: 60 }); host.receive({ t: '__pause', paused: true }); host.receive({ t: 'daily', op: 'claim' });
  assert.equal(sent.filter((m) => m.t === 'you').at(-1).you.daily.taken, true); assert.ok(sent.some((m) => m.t === '__save')); host.stop();
});
test('after a break the first words are a welcome, and nothing held is lost', () => {
  const w = world(); w.say('claim'); w.clock.at += DAY_MS; w.say('claim'); const saved = w.file();
  const back = world(saved, { at: w.clock.at + 9 * DAY_MS }), said = back.beat(70).filter((e) => e.type === 'system').map((e) => e.text);
  assert.match(said[0], /^Welcome back, Ada/); assert.equal(back.p.gold, w.p.gold); assert.equal(back.S.youState(back.p).daily.best, 2);
  const soon = world(saved, { at: w.clock.at + DAY_MS }).beat(70).filter((e) => /Welcome back/.test(e.text ?? '')); assert.equal(soon.length, 0);
});
test('work done in the world fills the tasks and pays at once, once', () => {
  const w = world(), { S, p } = w; p.daily.tasks = [['hunt', 0], ['word', 0], ['hand', 0]];
  const id = CREATURES.find((c) => c.role === 'common').id, had = p.gold;
  for (let i = 0; i < 9; i++) { const m = createMob(S, id, p.x, p.z, 1, { fields: { respawnMs: 0 } }); S.kill(m, p); }
  assert.equal(p.daily.tasks[0][1], 6); assert.ok(p.gold > had);
  const n = S.npcs.find((x) => x.role === 'chronicler' && x.oath === 'oath-09'); p.x = n.x; p.z = n.z; S.grid.move(p); S.pgrid.move(p);
  const before = p.gold, pay = 10 + p.lvl * 2; S.handle('a', { t: 'interact', id: n.id }); S.handle('a', { t: 'dialog', npc: n.id, option: 'where' }); assert.equal(p.gold - before, pay);
  w.say('read'); assert.equal(p.daily.read, 0, 'the page waits for all three'); p.daily.tasks[2][1] = 4; w.say('read'); assert.ok(S.youState(p).daily.page.text);
});
test('the day’s vendor asks a tenth less, and only that one', () => {
  const w = world(); for (let d = 0; d < 3; d++) { w.beat(); const role = offerOn(w.p.daily.on).role; assert.equal(w.S.price(w.p, w.S.npcs.find((n) => n.role === role), 1000) >= 1000, true, 'not before the gift is taken'); w.say('claim'); for (const o of OFFERS) assert.equal(w.S.price(w.p, w.S.npcs.find((n) => n.role === o.role), 1000) < 1000 === (o.role === role), true); w.clock.at += DAY_MS; }
});
