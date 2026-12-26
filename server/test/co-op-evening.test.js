// One evening for two friends, over real sockets: a hosted world joined by its code, a company, a rift fought side by
// side with one of them dropping out in the middle of it, a trade, and the next evening everything still there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../app.js';
import { normalizeCode } from '../lib/worlds.js';
import { openRift } from '../../shared/sim/rifts.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-evening-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 6000) {
  for (const end = Date.now() + ms; Date.now() < end; await pause(20)) { const v = fn(); if (v) return v; }
  throw new Error(`timed out: ${label}`);
}
class Client {
  constructor(srv) {
    this.msgs = [];
    this.ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
    this.opened = new Promise((r, j) => { this.ws.once('open', r); this.ws.once('error', j); });
    this.closed = new Promise((r) => this.ws.once('close', r));
    this.ws.on('message', (d) => { const m = JSON.parse(d); this.msgs.push(...(Array.isArray(m) ? m : [m])); });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  got(pred, label) { return until(() => this.msgs.find(pred), label); }
  ev(type, pred = () => true, label = type) { return this.got((m) => m.t === 'ev' && m.e.type === type && pred(m.e), label).then((m) => m.e); }
  close() { this.ws.close(); return this.closed; }
}
async function join(srv, hello) {
  const c = new Client(srv);
  await c.opened;
  c.send({ t: 'hello', oath: 'oath-09', cls: 'ninja', ...hello });
  c.hello = await c.got((m) => m.t === 'welcome' || m.t === 'error', 'an answer to hello');
  assert.equal(c.hello.t, 'welcome', c.hello.msg);
  return c;
}

test('two friends: a code, a company, a rift survived through a dropped line, a trade, and the next evening', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1', bots: 0, quiet: true, staticDir: tmp, dataDir: path.join(tmp, 'd'), graceMs: 400, simOpts: { campsPerRegion: 2, firstEventMs: 1e9 } });
  try {
    // ---- the code
    const a = await join(srv, { name: 'Kestrel', host: true });
    const { code } = a.hello.world.room;
    assert.ok(normalizeCode(code), `a code to read out: ${code}`);
    let b = await join(srv, { name: 'Marrow', cls: 'sorcerer', world: code.toLowerCase() });
    const w = srv.worlds.find(normalizeCode(code)), S = w.sim._S, A = () => S.players.get(a.hello.id), B = () => S.players.get(b.hello.id);
    assert.ok(A() && B(), 'both stand in the same world');

    // ---- the company
    a.send({ t: 'party', op: 'invite', target: 'Marrow' });
    await b.ev('invite', (e) => e.kind === 'party' && e.state === 'open');
    b.send({ t: 'party', op: 'accept', from: a.hello.id });
    await a.ev('party', (e) => e.party?.members.length === 2);

    // ---- one rift, two heroes
    const c = S.sanctuaries.find((s) => s.oathId === 'oath-09').center;
    const stand = (p, x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); p.corrGrace = S.t + 1e6; S.grid.move(p); S.pgrid.move(p); };
    stand(A(), c[0] + 330, c[1] + 40); stand(B(), c[0] + 333, c[1] + 40);
    const r = openRift(S, { x: A().x, z: A().z }, A());
    for (const f of [a, b]) await f.ev('riftStart', (e) => e.id === r.id);
    assert.deepEqual([...r.participants].sort(), [a.hello.id, b.hello.id].sort());
    const before = { a: A().mastery.shards, b: B().mastery.shards };

    // The line drops mid-fight; the same token takes the same hero back into the same fight.
    const token = b.hello.token;
    await b.close();
    b = await join(srv, { name: 'Marrow', cls: 'sorcerer', world: code, token });
    assert.equal(b.hello.resumed, true, 'back inside the grace window');
    assert.equal(b.hello.you.party ?? B().party, A().party, 'still in the company');
    assert.ok(r.participants.has(b.hello.id), 'still in the rift');
    assert.ok(b.hello.world.rifts.some((x) => x.id === r.id && x.active), 'and told that it is running');

    const seal = Date.now() + 25000;
    let turn = 0;
    while (S.rifts.list.includes(r) && Date.now() < seal) {
      for (const p of [A(), B()]) p.hp = p.mhp;
      for (const m of [...r.mobs]) if (m.alive && !m.riftDead) S.kill(m, turn++ % 2 ? A() : B());
      await pause(40);
    }
    for (const [f, had, p] of [[a, before.a, A], [b, before.b, B]]) {
      const clear = await f.ev('riftClear', (e) => e.id === r.id, 'both are paid');
      assert.ok(clear.shards > 0 && clear.items.length > 0);
      assert.ok(p().mastery.shards >= had + clear.shards);
      assert.equal(p().riftClears, 1);
    }

    // ---- a trade: the sorcerer's coin for a piece of the ninja's rift loot
    const piece = A().inventory.find((i) => i.kind === 'gear'), gold = B().gold;
    assert.ok(piece, 'the rift left something to trade');
    a.send({ t: 'trade', op: 'request', target: 'Marrow' });
    await b.ev('invite', (e) => e.kind === 'trade' && e.state === 'open');
    b.send({ t: 'trade', op: 'accept', from: a.hello.id });
    await a.ev('trade', (e) => e.state === 'open');
    a.send({ t: 'trade', op: 'offer', items: [piece.id], gold: 0 });
    b.send({ t: 'trade', op: 'offer', items: [], gold: 9 });
    await a.ev('trade', (e) => e.them?.gold === 9 && e.you.items.length === 1, 'both offers shown');
    for (const op of ['lock', 'confirm']) { a.send({ t: 'trade', op }); b.send({ t: 'trade', op }); if (op === 'lock') await b.ev('trade', (e) => e.you?.locked && e.them?.locked, 'both locked'); }
    await b.ev('trade', (e) => e.state === 'done');
    assert.equal(B().gold, gold - 9);

    // ---- the next evening: the world slept, and one code and two tokens bring all of it back
    const was = [A, B].map((p) => ({ shards: p().mastery.shards, gold: p().gold, clears: p().riftClears, rifts: JSON.stringify(p().records.rifts), ach: Object.keys(p().records.ach).sort().join(), lvl: p().lvl }));
    const tokens = [a.hello.token, token];
    await a.close(); await b.close();
    await until(() => !w.sim, 'the empty world goes to sleep', 8000);
    const back = [await join(srv, { name: 'Kestrel', world: code, token: tokens[0] }), await join(srv, { name: 'Marrow', cls: 'sorcerer', world: code, token: tokens[1] })];
    const T = w.sim._S, heroes = back.map((f) => T.players.get(f.hello.id));
    heroes.forEach((p, i) => assert.deepEqual({ shards: p.mastery.shards, gold: p.gold, clears: p.riftClears, rifts: JSON.stringify(p.records.rifts), ach: Object.keys(p.records.ach).sort().join(), lvl: p.lvl }, was[i]));
    assert.ok([...heroes[1].inventory, ...Object.values(heroes[1].equipment)].some((i) => i?.id === piece.id), 'the traded piece is still the buyer\'s');
    assert.ok(heroes[0].party && heroes[0].party === heroes[1].party, 'and they are still a company');
    for (const f of back) await f.close();
  } finally { await srv.close(); }
});
