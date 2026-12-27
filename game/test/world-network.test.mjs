// The client's side of co-op worlds against a real server: ask, host, join, drop and come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Bus } from '../src/core/bus.js';
import { startServer } from '../../server/app.js';

const moduleURL = new URL('../src/net/index.js', import.meta.url);
let source = await fs.promises.readFile(moduleURL, 'utf8');
for (const [name, url] of [['@shared/protocol.js', '../../../shared/protocol.js'], ['./localServer.js', './localServer.js'], ['./social.js', './social.js'], ['./saves.js', './saves.js'], ['./menuMessages.js', './menuMessages.js']]) {
  source = source.replace(`'${name}'`, JSON.stringify(new URL(url, moduleURL).href));
}
const { init } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const hero = { oath: 'oath-09', cls: 'ninja', name: 'Rowan' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-net-'));
const saved = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) } });
test.after(() => { delete globalThis.localStorage; fs.rmSync(dir, { recursive: true, force: true }); });

const boot = () => startServer({ port: 0, host: '127.0.0.1', bots: 0, quiet: true, staticDir: dir, dataDir: path.join(dir, 'data'), graceMs: 200, simOpts: { campsPerRegion: 2, rifts: false } });
const client = async (srv) => { const bus = new Bus(); const net = await init({ bus, params: new URLSearchParams(`server=ws://127.0.0.1:${srv.port}/ws`) }); return { bus, net }; };
const next = (bus, name, pred = () => true) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`no ${name}`)), 8000);
  bus.on(name, (v) => { if (pred(v)) { clearTimeout(t); resolve(v); } });
});

test('host, join by code, and return to the same world after a drop and after it slept', async () => {
  const srv = await boot();
  const a = await client(srv), b = await client(srv);
  try {
    assert.equal((await a.net.peek()).ok, true);
    a.net.selectWorld({ host: true }); a.net.selectMode('online');
    const first = await a.net.connect(hero), code = a.net.world.code, token = first.token;
    assert.equal(a.net.lastWorld, code);
    assert.deepEqual((({ ok, players }) => ({ ok, players }))(await b.net.peek(code)), { ok: true, players: 1 });
    assert.equal((await b.net.peek('nope')).code, 'bad-code');
    b.net.selectWorld({ code }); b.net.selectMode('online');
    await b.net.connect({ ...hero, name: 'Friend' });
    assert.deepEqual([b.net.world.code, b.net.world.players.length], [code, 2]);
    b.net.disconnect();

    const w = [...srv.worlds.worlds.values()].find((x) => x.code);
    const back = next(a.bus, 'net:welcome');
    [...w.conns.values()][0].ws.terminate();
    const again = await back;
    assert.equal(again.token, token); assert.equal(a.net.world.code, code);

    a.net.disconnect();
    for (let i = 0; w.sim && i < 100; i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(w.sim, null);
    const later = await client(srv);
    later.net.selectWorld({ code: later.net.lastWorld }); later.net.selectMode('online');
    assert.equal((await later.net.connect(hero)).token, token, 'the same character, from a new page');
    later.net.disconnect();
  } finally { a.net.disconnect(); b.net.disconnect(); await srv.close(); }
});

test('a world that refuses at the last moment gives way to the local story, with the reason', async () => {
  const srv = await boot();
  const { net, bus } = await client(srv);
  try {
    const why = next(bus, 'net:story-fallback');
    net.selectWorld({ code: 'CDFG-HJKM' }); net.selectMode('online');
    await net.connect(hero);
    assert.equal((await why).msg, 'No world answers to that code.');
    assert.equal(net.mode, 'offline'); assert.equal(net.world, null);
  } finally { net.disconnect(); await srv.close(); }
});

test('with no server the client says so and nothing else changes', async () => {
  const srv = await boot(); const { net } = await client(srv); await srv.close();
  const r = await net.peek();
  assert.deepEqual([r.ok, r.code], [false, 'offline']);
  assert.match(r.msg, /No server can be reached/);
});
