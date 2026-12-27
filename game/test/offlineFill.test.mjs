// The background fill: what it may spend, what it keeps, and that it never repeats itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfflineFill, fillPolicy } from '../src/core/offlineFill.js';

test('a metered, slow or saving line downloads only what is visited', () => {
  assert.equal(fillPolicy({ connection: { saveData: true, effectiveType: '4g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { type: 'cellular', effectiveType: '4g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { effectiveType: '3g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { type: 'wifi', effectiveType: '4g' } }), 'all');
  assert.equal(fillPolicy({}, false), 'all'); assert.equal(fillPolicy({}, true), 'code', 'a telephone that does not say what line it is on');
});

const plan = [['assets/codex-aaaaaaaa.js', 100], ['districts/01.glb', 900], ['ui/roads/01.webp', 50]];
function browser({ cached = [], seen = [], connection = { effectiveType: '4g' }, quota = 1e9, fail = () => false } = {}) {
  const asked = [], held = new Set(cached), nav = { onLine: true, connection, serviceWorker: { controller: {} }, storage: { estimate: async () => ({ quota, usage: 0 }) } };
  const load = async (url) => { asked.push(url); if (fail(url)) throw new Error('offline'); held.add(url); return { ok: true, json: async () => ({ files: plan }), arrayBuffer: async () => {} }; };
  return { asked, held, nav, fill: createOfflineFill({ base: '/', nav, store: { match: async (url) => held.has(url) || undefined }, load, idle: async () => {}, timing: { getEntriesByType: () => seen.map((name) => ({ name })) } }) };
}

test('on a good line everything listed arrives once, in order, and what is held is skipped', async () => {
  const b = browser({ cached: ['/districts/01.glb'] }), state = await b.fill.run({ pause: 0 });
  assert.deepEqual(b.asked, ['/offline.json', '/assets/codex-aaaaaaaa.js', '/ui/roads/01.webp']); assert.ok(state.finished); assert.equal(state.bytes, 150);
  b.asked.length = 0; await b.fill.run({ pause: 0 }); assert.deepEqual(b.asked, ['/offline.json']);
});

test('files of this visit that slipped past the service worker are kept even when data is being saved', async () => {
  const b = browser({ connection: { saveData: true }, seen: ['/assets/characters/oath-09-ninja.glb', 'https://elsewhere.example/x.js'] }); await b.fill.run({ pause: 0 });
  assert.deepEqual(b.asked, ['/assets/characters/oath-09-ninja.glb'], 'no list, no strangers');
});

test('a full disk or a lost line ends the fill quietly', async () => {
  const small = browser({ quota: 500 }); assert.equal((await small.fill.run({ pause: 0 })).policy, 'full'); assert.deepEqual(small.asked, ['/offline.json']);
  const lost = browser({ fail: (url) => !url.endsWith('.json') }), state = await lost.fill.run({ pause: 0 }); assert.equal(state.finished, false); assert.equal(state.done, 0);
});

test('without a service worker in charge nothing is fetched', async () => { const b = browser(); b.nav.serviceWorker.controller = null; await b.fill.run({ pause: 0 }); assert.deepEqual(b.asked, []); });

test('the title brings the code of the world ahead, and stops the moment Play is pressed', async () => {
  const b = browser(), list = ['assets/world-1.js', 'assets/actors-2.js', 'assets/vfx-3.js'], asked = [];
  const load = async (url) => { asked.push(url); if (url.endsWith('world-1.js')) fill.enter(); return { ok: true, json: async () => ({ enter: list, files: [] }), arrayBuffer: async () => {} }; };
  const fill = createOfflineFill({ base: '/', nav: b.nav, store: b.store, load, idle: async () => {}, timing: null }); await fill.ahead(); assert.deepEqual(asked, ['/offline.json', '/assets/world-1.js']);
  const saving = createOfflineFill({ base: '/', nav: { connection: { saveData: true } }, load, idle: async () => {}, timing: null }); asked.length = 0; await saving.ahead(); assert.deepEqual(asked, []);
});
