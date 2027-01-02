// Small co-op worlds over real WebSockets: hosting, join codes, isolation, the player cap, refusals and
// rate limits, sleep and wake, the shared story, and coming back to the same world and party.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createWorldStore } from '../lib/persistence.js';
import { startServer } from '../app.js';
import { newCode, normalizeCode, createLimiter } from '../lib/worlds.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-worlds-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 5000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleepMs(20)) { const v = fn(); if (v) return v; }
  throw new Error(`timed out: ${label}`);
}
const HERO = { oath: 'oath-09', cls: 'ninja' };

class Client {
  constructor(srv) {
    this.msgs = [];
    this.ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
    this.opened = new Promise((r, j) => { this.ws.once('open', r); this.ws.once('error', j); });
    this.closed = new Promise((r) => this.ws.once('close', r));
    this.ws.on('message', (d) => { const m = JSON.parse(d); this.msgs.push(...(Array.isArray(m) ? m : [m])); });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  got(pred, label = 'message') { return until(() => this.msgs.find(pred), label); }
  /** Send and return the next answer to it. */
  async ask(m) { const n = this.msgs.length; this.send(m); return until(() => this.msgs.slice(n).find((x) => ['welcome', 'error', 'peek'].includes(x.t)), 'answer'); }
  close() { this.ws.close(); return this.closed; }
}
async function join(srv, name, extra = {}) {
  const c = new Client(srv);
  await c.opened;
  c.answer = await c.ask({ t: 'hello', name, ...HERO, ...extra });
  return c;
}
let dirs = 0;
const boot = (over = {}) => startServer({
  port: 0, host: '127.0.0.1', bots: 0, quiet: true, staticDir: tmp, dataDir: path.join(tmp, `d${++dirs}`), graceMs: 150,
  ...over, simOpts: { campsPerRegion: 2, firstEventMs: 1e9, rifts: false, ...over.simOpts },
});
const worldOf = (srv, code) => srv.worlds.find(normalizeCode(code));
const hero = (srv, code, c) => worldOf(srv, code).sim._S.players.get(c.answer.id);

test('codes avoid look-alikes, forgive typing, and do not repeat', () => {
  const seen = new Set();
  for (let i = 0; i < 3000; i++) { const c = newCode(); assert.match(c, /^[CDFGHJKMNPQRTVWXY34679]{8}$/); seen.add(c); }
  assert.equal(seen.size, 3000);
  assert.equal(normalizeCode(' cdfg-hjkm '), 'CDFGHJKM');
  for (const bad of ['', 'CDFG', 'CDFGHJKMN', 'OIL0-1BSZ', null, 7, {}, '../../etc']) assert.equal(normalizeCode(bad), null);
});

test('a limiter spends, refuses and refills per address', () => {
  const l = createLimiter({ burst: 2, refillMs: 100 });
  assert.deepEqual([l.take('a', 0), l.take('a', 0), l.take('a', 0), l.take('b', 0), l.ok('a', 50), l.ok('a', 100)], [true, true, false, true, false, true]);
});

test('worlds are isolated, and an old client lands in the open world', async () => {
  const srv = await boot();
  try {
    const a = await join(srv, 'Host', { host: true });
    const { code, cap, name } = a.answer.world.room;
    assert.match(code, /^\w{4}-\w{4}$/); assert.equal(cap, 8); assert.equal(name, 'Host\'s world');
    const b = await join(srv, 'Friend', { world: code.toLowerCase().replace('-', ' ') });
    const other = await join(srv, 'Other', { host: true });
    const old = await join(srv, 'Old');
    assert.equal(old.answer.t, 'welcome'); assert.equal(old.answer.world.room.code, null);
    assert.equal(b.answer.world.room.code, code); assert.notEqual(other.answer.world.room.code, code);
    assert.deepEqual([worldOf(srv, code).sim._S.players.size, worldOf(srv, other.answer.world.room.code).sim._S.players.size, srv.sim._S.players.size], [2, 1, 1]);
    a.send({ t: 'chat', ch: 'world', text: 'only for us' });
    const said = (m) => m.t === 'ev' && m.e.type === 'chat' && m.e.text === 'only for us';
    await b.got(said, 'chat in the same world');
    await sleepMs(300);
    assert.ok(!other.msgs.some(said) && !old.msgs.some(said));
    await a.got((m) => m.t === 'world' && m.players.length === 2, 'roster');
    assert.ok(!JSON.stringify(a.msgs.filter((m) => m.t === 'world')).includes(b.answer.token), 'the roster never carries tokens');
  } finally { await srv.close(); }
});

test('a full world refuses strangers but takes back its own', async () => {
  const srv = await boot({ worldPlayers: 2, graceMs: 1500 });
  try {
    const a = await join(srv, 'A', { host: true }), code = a.answer.world.room.code;
    const b = await join(srv, 'B', { world: code });
    const c = await join(srv, 'C', { world: code });
    assert.deepEqual([c.answer.t, c.answer.code], ['error', 'world-full']);
    assert.equal((await c.ask({ t: 'peek', world: code })).code, 'world-full');
    await b.close();
    assert.equal((await c.ask({ t: 'peek', world: code })).code, 'world-full', 'a dropped friend keeps their place');
    const back = await join(srv, 'B', { world: code, token: b.answer.token });
    assert.equal(back.answer.resumed, true);
    await join(srv, 'D'); await join(srv, 'E');
    assert.equal((await join(srv, 'F')).answer.code, 'world-full', 'the open world is just as small');
  } finally { await srv.close(); }
});

test('bad codes are refused plainly, limited per address, and never lock members out', async () => {
  const srv = await boot({ joinLimit: { burst: 3, refillMs: 1e9 }, hostLimit: { burst: 2, refillMs: 1e9 } });
  try {
    const a = await join(srv, 'A', { host: true }), code = a.answer.world.room.code;
    const c = new Client(srv); await c.opened;
    for (const world of ['nonsense', 'CDFG-HJKM', 'OOOO-1111']) {
      const r = await c.ask({ t: 'hello', name: 'C', ...HERO, world });
      assert.deepEqual([r.t, r.code], ['error', 'bad-code']); assert.ok(r.msg);
    }
    assert.equal((await c.ask({ t: 'hello', name: 'C', ...HERO, world: code })).code, 'slow-down', 'even a right guess waits');
    assert.equal((await join(srv, 'A', { world: code, token: a.answer.token })).answer.t, 'welcome');
    await join(srv, 'H', { host: true });
    assert.equal((await join(srv, 'I', { host: true })).answer.code, 'slow-down');
    // malformed input never reaches a world
    const rejected = srv.stats().bandwidth.rejected, awake = srv.worlds.awake().length;
    const d = new Client(srv); await d.opened;
    for (const bad of [{ world: 5 }, { world: 'x'.repeat(200) }, { host: 'yes' }, { host: true, world: code }]) d.send({ t: 'hello', name: 'D', ...HERO, ...bad });
    await until(() => srv.stats().bandwidth.rejected >= rejected + 4, 'rejections');
    assert.equal(srv.worlds.awake().length, awake);
  } finally { await srv.close(); }
});

test('an empty world sleeps, is saved, wakes on its code and survives a restart', async () => {
  const dataDir = path.join(tmp, 'restart');
  // A character saved before hosted worlds existed.
  const oldToken = 'a'.repeat(32), oldFile = path.join(dataDir, 'characters', `${oldToken}.json`);
  fs.mkdirSync(path.dirname(oldFile), { recursive: true });
  fs.writeFileSync(oldFile, JSON.stringify({ name: 'Veteran', ...HERO, lvl: 7, gold: 321, token: oldToken }));
  const before = fs.readFileSync(oldFile, 'utf8');
  let srv = await boot({ dataDir, maxWorlds: 2 });
  assert.equal(fs.readFileSync(oldFile, 'utf8'), before, 'old saves are not rewritten at boot');
  const a = await join(srv, 'A', { host: true }), code = a.answer.world.room.code, w = worldOf(srv, code);
  hero(srv, code, a).gold = 777; w.sim._S.beasts.realms['oath-03'].h = { moisture: 90, forage: 20, wear: 60, rest: 0, age: 1 };
  const crowded = await join(srv, 'B', { host: true });
  assert.equal(crowded.answer.code, 'server-busy', 'only two simulations may run');
  await a.close();
  await until(() => !w.sim, 'sleep');
  assert.equal(srv.worlds.awake().length, 1);
  assert.equal((await crowded.ask({ t: 'peek', world: code })).players, 0, 'looking at a sleeping world works');
  assert.equal(w.sim, null, 'and does not wake it');
  const again = await join(srv, 'A', { world: code, token: a.answer.token });
  assert.deepEqual([again.answer.you.gold, again.answer.token], [777, a.answer.token]);
  await srv.close();

  srv = await boot({ dataDir });
  try {
    const third = await join(srv, 'A', { world: code, token: a.answer.token });
    assert.equal(third.answer.you.gold, 777); assert.ok(worldOf(srv, code).sim._S.beasts.realms['oath-03'].h.wear > 50, 'worn ground is still worn');
    const wrongWorld = await join(srv, 'A', { token: a.answer.token });
    assert.notEqual(wrongWorld.answer.you.gold, 777, 'a character belongs to its world');
    const veteran = await join(srv, 'Veteran', { token: oldToken });
    assert.deepEqual([veteran.answer.token, veteran.answer.you.lvl, veteran.answer.you.gold], [oldToken, 7, 321]);
  } finally { await srv.close(); }
});

test('two friends at different steps of the story in one world', async () => {
  const srv = await boot();
  try {
    const a = await join(srv, 'A', { host: true }), code = a.answer.world.room.code;
    const b = await join(srv, 'B', { world: code });
    for (const c of [a, b]) assert.equal(c.answer.you.quests[0].id.includes('oath-09'), true);
    const S = worldOf(srv, code).sim._S, pa = hero(srv, code, a), pb = hero(srv, code, b);
    assert.deepEqual([pa.campaignStep, pb.campaignStep], [1, 1]);
    // A talks to the captain; B has not.
    const npc = [...S.ents.values()].find((e) => e.k === 'n' && e.oath === 'oath-09' && e.role === [...pa.quests.values()][0].role);
    S.place(pa, npc.x + 1, npc.z, 'test');
    a.send({ t: 'interact', id: npc.id });
    await until(() => pa.campaignStep === 2, 'A advances');
    assert.equal(pb.campaignStep, 1);
    const road = S.storyEncounters.find((s) => s.oath === 'oath-09' && s.storyEncounter === 'ambush');
    for (const p of [pa, pb]) { p.hp = p.mhp = 1e6; S.place(p, road.x + 25, road.z, 'test'); }
    const site = await until(() => S.staged.find((s) => s.company === pa.id && s.mobs.length === 2), 'A\'s ambush');
    const ids = new Set(site.mobs.map((m) => m.id));
    await a.got((m) => m.t === 'snap' && m.ents.some((e) => ids.has(e.id)), 'A sees it');
    await sleepMs(300);
    assert.ok(!b.msgs.some((m) => m.t === 'snap' && m.ents.some((e) => ids.has(e.id))), 'B is not shown A\'s chapter');
    for (const m of [...site.mobs]) S.kill(m, pa);
    assert.deepEqual([pa.campaignStep, pb.campaignStep], [3, 1]);
    // B reaches the same chapter afterwards and finds it whole.
    S.place(pb, npc.x + 1, npc.z, 'test');
    b.send({ t: 'interact', id: npc.id });
    await until(() => pb.campaignStep === 2, 'B advances');
    S.place(pb, road.x + 25, road.z, 'test');
    await until(() => S.staged.find((s) => s.company === pb.id && s.mobs.filter((m) => m.alive).length === 2), 'B\'s own ambush');
  } finally { await srv.close(); }
});

test('coming back lands in the same world and party: in the grace window, after it, and after sleep', async () => {
  const srv = await boot({ graceMs: 400 });
  try {
    let a = await join(srv, 'A', { host: true }); const code = a.answer.world.room.code;
    let b = await join(srv, 'B', { world: code });
    a.send({ t: 'party', op: 'invite', target: b.answer.id });
    await b.got((m) => m.t === 'ev' && m.e.type === 'invite', 'invitation');
    b.send({ t: 'party', op: 'accept', from: a.answer.id });
    const together = () => { const pa = hero(srv, code, a), pb = hero(srv, code, b); return pa?.party && pa.party === pb?.party; };
    await until(together, 'party');
    const rejoin = (c, name) => join(srv, name, { world: code, token: c.answer.token });

    await b.close(); b = await rejoin(b, 'B');
    assert.equal(b.answer.resumed, true); assert.ok(together(), 'within the grace window');

    await b.close(); await until(() => worldOf(srv, code).sessions.size === 1, 'B removed');
    b = await rejoin(b, 'B');
    assert.ok(!b.answer.resumed); assert.ok(together(), 'after the grace window');
    await b.got((m) => m.t === 'ev' && m.e.type === 'party', 'B is shown the party');

    await Promise.all([a.close(), b.close()]);
    await until(() => !worldOf(srv, code).sim, 'sleep');
    b = await rejoin(b, 'B'); a = await rejoin(a, 'A');
    assert.ok(together(), 'after the world slept');
  } finally { await srv.close(); }
});

test('a regional event, and what the last one left, are still there when the server comes back', async () => {
  const dataDir = path.join(tmp, 'yards'); let srv = await boot({ dataDir }), id;
  try {
    const w = srv.worlds.create('Yards'); id = w.id; const S = w.sim._S, ev = w.sim.startEvent('surge', 'oath-05'); ev.hands = 2; S.beasts.realms['oath-03'].h.wear = 21;
  } finally { await srv.close(); }
  srv = await boot({ dataDir });
  try {
    const w = srv.worlds.worlds.get(id); assert.ok(w); if (!w.sim) srv.worlds.wake(w);
    const ev = w.sim._S.world.active.find((e) => e.region === 'oath-05'); assert.equal(ev.phase, 'forecast'); assert.equal(ev.hands, 2); assert.ok(ev.until - w.sim._S.t <= 120000); assert.equal(w.sim._S.beasts.realms['oath-03'].h.wear, 21);
  } finally { await srv.close(); }
});

test('sleep retains the newest journal if disk writes fail and retries it on shutdown', async () => {
  const dataDir = path.join(tmp, 'retry');
  const srv = await boot({ dataDir });
  const w = srv.worlds.create('Rime');
  const directory = path.join(dataDir, 'worlds', w.id, 'characters');
  const token = 'a'.repeat(32);
  const file = path.join(directory, token + '.json');
  // A directory at the destination forces rename to fail, even as root.
  fs.mkdirSync(file);
  const store = w.store;
  try {
    const record = { saga: { done: ['rime-1'] } };
    store.save(token, record);
    record.saga.done.push('rime-2');
    store.save(token, record);
    record.saga.done.push('uncommitted');
    assert.ok(srv.worlds.sleep(w));
    await until(() => store.stats().errors >= 3 && !store.stats().inFlight, 'bounded retry');
    assert.equal(w.store, store);
    assert.equal(store.stats().unsaved, 1);
    assert.deepEqual(store.load(token).saga.done, ['rime-1', 'rime-2']);
    assert.deepEqual(fs.readdirSync(directory), [token + '.json']);
  } finally {
    fs.rmdirSync(file);
    await srv.close();
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(file)).saga.done, ['rime-1', 'rime-2']);
});

test('failed world metadata writes are reported and recovery keeps the newest party', async () => {
  const dir = path.join(tmp, 'metadata'), failures = [];
  const store = createWorldStore(dir, { onError: (...msg) => failures.push(msg) });
  const id = 'abcdeffedcba0000', file = path.join(dir, 'worlds', id, 'world.json');
  fs.mkdirSync(file, { recursive: true });
  await store.save({ id, hour: 6, parties: [] });
  const newest = { id, hour: 15, parties: [['rowan', 'river']] };
  await store.save(newest);
  await assert.rejects(store.flush(), /metadata/);
  assert.equal(failures.length, 3);
  fs.rmdirSync(file);
  await store.flush();
  assert.deepEqual(store.loadAll(), [newest]);
});
