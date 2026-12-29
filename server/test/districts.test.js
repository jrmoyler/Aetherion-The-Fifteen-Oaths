import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { groundRefusal } from '../../shared/sim/camp.js';
import { restore } from '../../shared/sim/districts.js';
import { DISTRICTS } from '../../shared/districts.js';
import { districtStatus, trails, WATCH_MS, SOCIETIES } from '../../shared/district-life.js';
import { migration } from '../../shared/migrations.js';
import { validate } from '../lib/validate.js';

const hello = { name: 'Courier', oath: 'oath-09', cls: 'ninja' };
function world(saved, opts = {}) {
  const sim = createSim({ seed: 15015, now: () => 1700000000000, campsPerRegion: 0, firstEventMs: 1e9,
    riftFirstMs: 1e9, allowSpawnParam: true, ...opts });
  sim.addPlayer('a', hello, saved);
  const S = sim._S, p = S.players.get('a');
  const status = (n) => districtStatus(p.districts, n);
  // Fixture placement is deliberate. These are transaction tests, not a playthrough.
  function visit(n, dx = 0) {
    const d = DISTRICTS[n - 1];
    p.x = d.x + dx; p.z = d.z; p.y = S.groundY(p.x, p.z);
    S.grid.move(p); S.pgrid.move(p);
    for (let i = 0; i < 5; i++) sim.tick();
  }
  function act(n, op, quote = undefined) {
    const m = validate({ t: 'district', n, op, quote });
    assert.ok(m);
    sim.handle('a', m);
  }
  return { sim, S, p, visit, act, status };
}

test('All Roads validates plate numbers, verbs and quotes and discards unauthorised fields', () => {
  for (const n of [-1, 0, 33, 1.2, '1', null, NaN]) assert.equal(validate({ t: 'district', op: 'share', n }), null);
  for (const op of [null, 'constructor', 'add', 'buy']) assert.equal(validate({ t: 'district', n: 1, op }), null);
  const m = { t: 'district', n: 32, op: 'buy', quote: 10 };
  assert.deepEqual(validate({ ...m, gold: 999, cargo: 42, target: 'other' }), m);
  for (const quote of [-1, 1.1, '10', Infinity]) assert.equal(validate({ ...m, quote }), null);
});

test('all 32 gates have two decisions, a changed settlement and an actual departure requirement', () => {
  assert.equal(DISTRICTS.length, 32);
  const prompts = new Set(), outcomes = new Set();
  for (const op of ['keep', 'share']) {
    const { visit, act, status, sim, p } = world();
    for (const [i, d] of DISTRICTS.entries()) {
      const n = d.n;
      assert.equal(n, i + 1);
      assert.equal(status(n).stage, 0);
      visit(n);
      assert.equal(status(n).stage, 1);
      prompts.add(status(n).actions.find((a) => a.op === op).label);
      act(n, op); act(n, op === 'keep' ? 'share' : 'keep');
      assert.equal(status(n).choice, op);
      assert.equal(status(n).trust, op === 'keep' ? 2 : 1);
      act(n, 'return');
      assert.equal(status(n).stage, 2);
      visit(n, 37); act(n, 'return');
      assert.equal(status(n).stage, 2, 'cannot claim from beyond the gate');
      visit(n); act(n, 'return');
      assert.equal(status(n).stage, 3);
      outcomes.add(status(n).description);
    }
    const saved = sim.serialize(p.id);
    assert.deepEqual(restore(saved.districts), p.districts);
    assert.ok(JSON.stringify(saved.districts).length < 5000);
  }
  assert.equal(prompts.size, 64);
  assert.equal(outcomes.size, 64);
});

test('all six trails allow out-of-order discovery and pay once for an ordered resolution', () => {
  const { visit, act, p, sim } = world();
  const before = p.gold;
  const routes = trails(p.districts);
  assert.deepEqual(routes.map((t) => t.steps), [[13, 14, 31], [26, 28, 32], [24, 16, 5], [27, 7, 10], [1, 4, 23], [22, 29, 30]]);
  for (const [i, { steps }] of routes.entries()) {
    for (const n of steps.slice().reverse()) { visit(n); act(n, 'keep'); }
    assert.equal(trails(p.districts)[i].progress, 1);
    for (const n of steps.slice(1)) { visit(n); act(n, 'trace'); act(n, 'trace'); act(n, 'share'); }
    assert.equal(trails(p.districts)[i].progress, 3);
    assert.equal(p.gold, before + (i + 1) * 24);
  }
  const next = world(JSON.parse(JSON.stringify(sim.serialize(p.id))));
  assert.ok(trails(next.p.districts).every((t) => t.progress === 3));
});

test('co-op visitors keep independent decisions and receive private deltas and persistent society discounts', () => {
  const { visit, act, p, sim, S, status } = world(null, { campaign: 'shared' });
  visit(1);
  sim.addPlayer('b', { ...hello, name: 'Guest', spawn: DISTRICTS[0] });
  const guest = S.players.get('b'), npc = { oath: 'oath-08' };
  const standing = p.covenant.standing['oath-07'], oldPrice = S.price(p, npc, 100), oldRemote = status(4).price;
  const start = sim.resume('a').you.districts;
  act(1, 'share'); act(1, 'join');
  assert.equal(status(1).member, false);
  assert.ok(p.covenant.standing['oath-07'] > standing);
  assert.equal(start.visits[1].choice, null);
  assert.equal(S.youState(p, true).districts.visits[1].choice, 'share');
  assert.equal(S.youState(p, true).districts, undefined);
  assert.equal(guest.districts.visits[1].choice, null);
  visit(1, 40); visit(1); act(1, 'return'); act(1, 'join'); act(1, 'join');
  assert.equal(p.districts.members.length, 1);
  assert.ok(status(4).price < oldRemote);
  assert.ok(S.price(p, npc, 100) < oldPrice);
  assert.equal(S.price(guest, npc, 100), oldPrice);
  assert.ok(status(4).member);
  sim.disconnected('a');
  assert.deepEqual(sim.resume('a').you.districts.members, [0]);
  const after = world(sim.removePlayer('a'));
  assert.ok(after.status(4).member);
});

test('cargo survives disconnect, rejects stale prices, double purchase, remote sales and replay', () => {
  const { visit, act, p, sim, status } = world();
  visit(1);
  const { price, stock, next } = status(1), before = p.gold;
  p.trade = 'trading'; act(1, 'buy', price); p.trade = null;
  p.combatUntil = 1e9; act(1, 'buy', price); p.combatUntil = 0;
  p.alive = false; act(1, 'buy', price); p.alive = true;
  act(1, 'buy', price + 1);
  assert.equal(p.gold, before);
  p.gold = 0; act(1, 'buy', price); assert.equal(p.districts.cargo, null);
  p.gold = before;
  act(1, 'buy', price); act(1, 'buy', price); act(next, 'deliver');
  assert.equal(p.gold, before - price);
  assert.equal(p.districts.cargo, 1);
  assert.equal(status(1).stock, stock - 1);
  const saved = sim.removePlayer('a');
  const w = world(JSON.parse(JSON.stringify(saved)));
  assert.equal(w.p.districts.cargo, 1);
  w.visit(7); w.act(7, 'deliver');
  assert.equal(w.p.districts.cargo, 1);
  w.visit(next);
  const { payout, stock: destinationSupply } = w.status(next);
  w.act(next, 'deliver'); w.act(next, 'deliver');
  assert.equal(w.p.gold, before - price + payout);
  assert.equal(w.status(next).stock, destinationSupply + 1);
  assert.equal(w.status(next).trust, 1);
  assert.equal(w.p.districts.cargo, null);
});

test('watch clock and migration change market supply across a save with no wall-clock drift', () => {
  const { visit, status, sim } = world();
  visit(2);
  const first = status(2);
  assert.equal(migration(2, 0).inbound, true);
  sim.tick(25);
  const before = sim.serialize('a');
  const w = world(before);
  const a = w.sim.resume('a').you.districts;
  assert.equal(w.sim.serverTime() - a.watchStart, before.districts.elapsed);
  w.sim.tick((WATCH_MS - before.districts.elapsed) / 1000);
  const b = w.sim.resume('a').you.districts;
  assert.equal(b.watch, 1);
  assert.equal(b.watchStart, w.sim.serverTime());
  assert.equal(migration(2, 1).inbound, false);
  assert.ok(w.status(2).stock < first.stock);
  assert.ok(w.status(2).price > first.price);
});

test('old and malformed saves cannot invent cargo, trail completion, memberships or a return', () => {
  const fresh = restore();
  assert.deepEqual(restore({ watch: NaN, visits: { 99: { seen: true }, 1: [] }, progress: [3], cargo: 2, members: [0, 99] }), fresh);
  const malformed = restore({ visits: { 1: { seen: true, choice: 'fraud', returned: true, deliveries: 900 } }, members: [0] });
  assert.equal(districtStatus(malformed, 1).stage, 1);
  assert.equal(districtStatus(malformed, 1).trust, 0);
  assert.ok(SOCIETIES.length >= 2);
});

test('a paused local journal can discover a gate and decide before the next proximity tick', async () => {
  const { createHost } = await import('../../game/src/net/simHost.js');
  const out = [], host = createHost({ frameDriven: true, bots: 0, emit: (batch) => out.push(...batch) });
  try {
    host.receive({ t: 'hello', ...hello });
    const w = out.find((m) => m.t === 'welcome'), p = host.sim._S.players.get(w.id);
    const gate = DISTRICTS[0];
    host.receive({ t: '__pause', paused: true });
    host.receive({ t: 'district', op: 'visit', n: gate.n });
    assert.equal(p.districts.visits[gate.n], undefined);
    p.x = gate.x; p.z = gate.z; p.y = gate.y;
    host.receive({ t: 'district', op: 'visit', n: gate.n });
    const book = out.findLast((m) => m.t === 'you').you.districts;
    assert.ok(districtStatus(book, gate.n).seen);
    host.receive({ t: 'district', op: 'keep', n: gate.n });
    assert.equal(out.findLast((m) => m.t === '__save').data.districts.visits[1].choice, 'keep');
    assert.equal(host.sim.serverTime(), w.serverTime);
  } finally { host.stop(); }
});

test('markets form one profitable 32-stop circuit with an invitation at every society', () => {
  const { p, visit, status, act } = world();
  const reached = new Set();
  let n = 1;
  visit(n);
  while (!reached.has(n)) {
    reached.add(n);
    act(n, 'share');
    if (status(n).favor >= 3) act(n, 'join');
    const { price, next } = status(n), before = p.gold;
    act(n, 'buy', price);
    assert.equal(p.districts.cargo, n);
    n = next;
    visit(n);
    act(n, 'deliver');
    assert.ok(p.gold > before);
  }
  assert.equal(reached.size, 32);
  assert.equal(n, 1);
  assert.deepEqual(p.districts.members.slice().sort(), [0, 1, 2, 3]);
  assert.ok(trails(p.districts).every((t) => t.progress === 3));
});

test('both border chroniclers recall the chosen outcome and point to a buyer for active cargo', () => {
  const { sim, S, visit, act, status, p } = world();
  visit(1); act(1, 'keep'); visit(1, 40); visit(1); act(1, 'return');
  function ask(oath) {
    const npc = S.npcs.find((q) => q.oath === oath && q.role === 'chronicler');
    p.x = npc.x; p.y = npc.y; p.z = npc.z;
    S.grid.move(p); S.pgrid.move(p);
    sim.handle(p.id, validate({ t: 'dialog', npc: npc.id, option: 'road-news' }));
    const reply = S.out.findLast((o) => o.to === p.id && o.msg.e?.type === 'npc').msg.e;
    assert.ok(reply.options.some((o) => o.id === 'road-news'));
    return reply.text;
  }
  for (const oath of ['oath-04', 'oath-07']) assert.ok(ask(oath).includes(status(1).outcome));
  visit(1); act(1, 'buy', status(1).price);
  assert.ok(ask('oath-04').includes(DISTRICTS[status(1).next - 1].name));
});

test('new camp construction keeps all 32 gate approaches clear without erasing existing camps', () => {
  const { x, z } = DISTRICTS[0];
  const camp = { camps: [{ x, z, ry: 0, parts: [] }], storage: { ore: 3 } };
  const { S, sim } = world({ ...hello, camp });
  for (const d of DISTRICTS) {
    assert.ok(groundRefusal(S, d.x, d.z));
    assert.ok(groundRefusal(S, (d.x + d.from[0]) / 2, (d.z + d.from[1]) / 2));
  }
  const restored = sim.serialize('a').camp;
  assert.deepEqual(restored.camps, camp.camps);
  assert.deepEqual(restored.storage, camp.storage);
});

import { wards } from '../../shared/ward-plan.js';
test('128 shifts require a local player, survive reconnect and pay once per counter',()=>{
  const {S,sim,p,visit,act}=world();
  for(const {site,rooms} of wards){
    const n=site.n;
    visit(n);
    act(n,'keep');
    const before=p.gold;
    act(n,'work');
    assert.equal(p.gold,before);
    for(const room of rooms){
      p.x=room.x;p.z=room.z;p.y=S.groundY(p.x,p.z);
      S.grid.move(p);S.pgrid.move(p);
      const msg=validate({t:'district',n,op:'work',reward:900,i:999});
      assert.deepEqual(msg,{t:'district',op:'work',n});
      sim.handle('a',msg);
      act(n,'work');
      assert.equal(p.gold,before+[2,4,6,15][room.i]);
    }
    assert.equal(p.districts.visits[n].work,15);
  }
  const saved=sim.serialize('a');
  const next=world(saved);
  for(const {site,rooms} of wards){
    next.p.x=rooms[3].x;next.p.z=rooms[3].z;
    const gold=next.p.gold;
    next.act(site.n,'work');
    assert.equal(next.p.gold,gold);
    assert.equal(next.p.districts.visits[site.n].work,15);
  }
});

test('the clue of each plate is found in its court, once, and only by somebody standing there', async () => {
  const { clueAt, CLUE_GOLD } = await import('../../shared/district-clues.js');
  const { STORIES } = await import('../../shared/district-stories.js');
  const { p, S, act, visit, sim, status } = world();
  const heard = []; const tell = S.sysTo; S.sysTo = (who, text) => { heard.push(text); return tell.call(S, who, text); };
  const stand = (n) => { const c = clueAt(n); p.x = c.x; p.z = c.z; p.y = S.groundY(p.x, p.z); S.grid.move(p); S.pgrid.move(p); };
  stand(4); act(4, 'look'); assert.equal(p.districts.visits[4]?.found ?? false, false, 'a stranger has nothing to look for');
  for (const d of DISTRICTS) {
    visit(d.n); const gold = p.gold;
    act(d.n, 'look'); assert.equal(p.gold, gold, 'not from the gate of ' + d.name);
    act(d.n, 'keep'); assert.ok(!heard.some((t) => t.includes(STORIES[d.n].secret)), 'the decision does not give it away');
    stand(d.n); const before = p.gold; act(d.n, 'look'); act(d.n, 'look');
    assert.equal(p.gold, before + CLUE_GOLD); assert.ok(status(d.n).found);
    assert.equal(heard.filter((t) => t.includes(STORIES[d.n].secret)).length, 1);
  }
  const saved = sim.serialize(p.id);
  assert.deepEqual(restore(saved.districts), p.districts);
  assert.ok(JSON.stringify(saved.districts).length < 5000);
});

test('a save from before the clues keeps the details it had already been told', () => {
  const old = restore({ visits: { 1: { seen: true, choice: 'keep' }, 2: { seen: true, choice: null }, 3: { seen: true, choice: 'share', found: false } } });
  assert.deepEqual([1, 2, 3].map((n) => old.visits[n].found), [true, false, false]);
});

test('two trails set out from the estates the atlas names', async () => {
  const { ESTATES } = await import('../../shared/estates.js');
  const at = trails(null).filter((t) => t.start).map((t) => { const e = ESTATES.find((x) => x.id === t.start); return [t.steps[0], e.label, e.x, e.z]; });
  assert.deepEqual(at, [[26, 'The Empty Approach', 1410, 45], [24, 'Heliotrope Gardens', 100, 340]]);
});
