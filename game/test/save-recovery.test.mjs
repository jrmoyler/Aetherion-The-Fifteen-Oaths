// What a damaged save becomes when its hero is taken up again, through the real client and the real simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Bus } from '../src/core/bus.js';
import { OATH_BY_ID } from '../../shared/oaths.js';

const moduleURL = new URL('../src/net/index.js', import.meta.url);
let source = await readFile(moduleURL, 'utf8');
for (const name of ['./localServer.js', './saves.js', './social.js', './menuMessages.js']) source = source.replace(`'${name}'`, JSON.stringify(new URL(name, moduleURL).href));
source = source.replace("'@shared/protocol.js'", JSON.stringify(new URL('../../shared/protocol.js', import.meta.url).href));
const { init } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const hero = { oath: 'oath-09', cls: 'ninja', name: 'Dana' };

const box = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => box.get(k) ?? null, setItem: (k, v) => { box.set(k, String(v)); }, removeItem: (k) => { box.delete(k); },
  get length() { return box.size; }, key: (i) => [...box.keys()][i] ?? null,
} });
async function play(then = () => {}) {
  const bus = new Bus(), told = []; bus.on('net:save', (e) => told.push(e));
  const net = await init({ bus, params: new URLSearchParams('bots=0') });
  try { const w = await net.connect(hero); await then(net); return { you: w.you, token: w.token, told }; } finally { net.disconnect(); }
}

test('a damaged save is recovered from its backup at the level it had, and the player is told', async () => {
  const { token } = await play();
  const data = JSON.parse(box.get('aeth.save.' + token)); data.lvl = 10; data.campaignStep = 8; data.chainStep = 3; data.quests = [];
  box.set('aeth.back.' + token, JSON.stringify(data)); box.set('aeth.save.' + token, '{"v":1,"tok');
  const again = await play();
  assert.equal(again.you.level ?? again.you.lvl, 10); assert.equal(again.token, token);
  assert.equal(again.told.length, 1); assert.equal(again.told[0].recovered, true); assert.equal(again.told[0].at, data.savedAt);
  assert.equal(JSON.parse(box.get('aeth.save.' + token)).lvl, 10);
  assert.ok([...box.values()].includes('{"v":1,"tok'), 'the damaged text is kept');
});
test('with no readable copy the damaged one is kept and the player is told, never a silent new hero', async () => {
  for (const k of [...box.keys()]) if (k.startsWith('aeth.kept.')) box.delete(k);
  const token = box.get('aeth.tok.offline.local.Dana|oath-09|ninja');
  box.set('aeth.save.' + token, '{"lvl":10,'); box.set('aeth.back.' + token, '');
  const again = await play();
  assert.deepEqual(again.told, [{ lost: true }]); assert.notEqual(again.token, token);
  assert.equal(box.get('aeth.save.' + token), '{"lvl":10,'); assert.ok([...box].some(([k, v]) => k.startsWith('aeth.kept.Dana|') && v === '{"lvl":10,'));
});
// Junk that parses now falls back to the spare copy (net/saves.test.mjs), so the refusal is what is left for a fault in the simulation itself.
test('a save the simulation cannot open is refused in words and left as it was', async (t) => {
  const token = box.get('aeth.tok.offline.local.Dana|oath-09|ninja');
  const text = box.get('aeth.save.' + token);
  const oath = OATH_BY_ID[hero.oath], put = (d) => Object.defineProperty(OATH_BY_ID, hero.oath, { configurable: true, enumerable: true, ...d });
  put({ get() { if (/addPlayer/.test(new Error().stack)) throw new TypeError('a fault while the hero is placed'); return oath; } }); t.after(() => put({ value: oath, writable: true }));
  await assert.rejects(play(), (e) => e.plain && /could not be opened/.test(e.message));
  assert.equal(box.get('aeth.save.' + token), text);
});
test('a worker that falls silent is reported, and reported again when it answers', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  let worker, answers = true; const health = [];
  globalThis.Worker = class { constructor() { worker = this; } terminate() {} postMessage(m) { if (m.t === '__boot') queueMicrotask(() => this.onmessage({ data: [{ t: '__ready' }] })); else if (m.t === '__alive' && answers) this.onmessage({ data: [{ t: '__alive' }] }); } };
  const { createLocalServer } = await import('../src/net/localServer.js');
  const got = [], server = await createLocalServer({ onBatch: (b) => got.push(b), onHealth: (alive) => health.push(alive) });
  try {
    t.mock.timers.tick(60_000); assert.deepEqual(health, []);
    answers = false; t.mock.timers.tick(9_000); assert.deepEqual(health, []); t.mock.timers.tick(7_000); assert.deepEqual(health, [false]);
    answers = true; t.mock.timers.tick(5_000); assert.deepEqual(health, [false, true]);
    answers = false; worker.onerror({ message: 'x' }); t.mock.timers.tick(9_000); assert.deepEqual(health, [false, true, false], 'after an error it is given less time');
    assert.deepEqual(got, [], 'the pulse is not passed on');
  } finally { server.close(); delete globalThis.Worker; }
});
