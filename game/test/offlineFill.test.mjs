// The background fill: what it may spend, what it keeps, what it replaces, and that it never repeats itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfflineFill, fillPolicy } from '../src/core/offlineFill.js';
import { offlineWords } from '../src/ui/offlineView.js';

test('a metered, slow or saving line downloads only what is visited', () => {
  assert.equal(fillPolicy({ connection: { saveData: true, effectiveType: '4g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { type: 'cellular', effectiveType: '4g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { effectiveType: '3g' } }), 'visited');
  assert.equal(fillPolicy({ connection: { type: 'wifi', effectiveType: '4g' } }), 'all');
  assert.equal(fillPolicy({}, false), 'all'); assert.equal(fillPolicy({}, true), 'code', 'a telephone that does not say what line it is on');
});

const PLAN = [['assets/codex-aaaaaaaa.js', 100, 'a1'], ['ui/roads/01.webp', 50, 'b1'], ['districts/01.glb', 900, 'c1']];
const body = (size) => new Response(new Uint8Array(size));
/** The browser's shelves, in memory. */
function cabinet(start = {}) {
  const shelves = new Map(), shelf = (name) => { if (!shelves.has(name)) shelves.set(name, new Map()); const s = shelves.get(name), at = (u) => (u.url ?? u); return { match: async (u) => s.get(at(u))?.clone(), put: async (u, r) => void s.set(at(u), r), delete: async (u) => s.delete(at(u)), keys: async () => [...s.keys()].map((url) => ({ url })) }; };
  const store = { keys: async () => [...shelves.keys()], open: async (name) => shelf(name), delete: async (name) => shelves.delete(name), shelves };
  for (const [name, files] of Object.entries(start)) { shelves.set(name, new Map(Object.entries(files).map(([url, size]) => [url, body(size)]))); } return store;
}
function browser({ cached = {}, seen = [], connection = { effectiveType: '4g' }, quota = 1e9, fail = () => false, plan = PLAN, refuse = () => false, store = cabinet({ assets: cached }), ...more } = {}) {
  const asked = [], nav = { onLine: true, connection, serviceWorker: { controller: {} }, storage: { estimate: async () => ({ quota, usage: 0 }), persist: async () => true } };
  const load = async (url) => { asked.push(url); if (fail(url)) throw new Error('offline'); if (url.endsWith('offline.json')) return new Response(JSON.stringify({ files: plan })); const size = plan.find(([u]) => url === '/' + u)?.[1] ?? 1; if (!refuse(url)) await (await store.open('assets')).put(url, body(size)); return body(size); };
  return { asked, store, nav, fill: createOfflineFill({ base: '/', nav, store, load, idle: async () => {}, settle: 0, timing: { getEntriesByType: () => seen.map((name) => ({ name })) }, ...more }) };
}

test('on a good line everything listed arrives once, in order, and what is held is skipped', async () => {
  const b = browser({ cached: { '/districts/01.glb': 900 } }), state = await b.fill.run({ pause: 0 });
  assert.deepEqual(b.asked, ['/offline.json', '/assets/codex-aaaaaaaa.js', '/ui/roads/01.webp']); assert.ok(state.finished && state.complete); assert.equal(state.bytes, 150); assert.equal(state.heldSize, 1050);
  b.asked.length = 0; await b.fill.run({ pause: 0 }); assert.deepEqual(b.asked, ['/offline.json']);
});

test('a new release replaces the files it changed, and no others', async () => {
  const b = browser(); await b.fill.run({ pause: 0 });
  const next = browser({ store: b.store, plan: [PLAN[0], ['ui/roads/01.webp', 50, 'b2'], PLAN[2]] }); await next.fill.run({ pause: 0 }); assert.deepEqual(next.asked, ['/offline.json', '/ui/roads/01.webp'], 'same length, other contents');
  // A copy from before there was a record is known by its length.
  const old = browser({ cached: { '/districts/01.glb': 700, '/ui/roads/01.webp': 50 } }); await old.fill.run({ pause: 0 }); assert.deepEqual(old.asked, ['/offline.json', '/assets/codex-aaaaaaaa.js', '/districts/01.glb']);
});

test('a superseded copy stays when its successor cannot be had', async () => {
  const b = browser({ cached: { '/districts/01.glb': 700 }, fail: (url) => url.endsWith('.glb') }), state = await b.fill.run({ pause: 0 });
  assert.equal((await (await (await b.store.open('assets')).match('/districts/01.glb')).blob()).size, 700); assert.equal(state.complete, false);
});

test('shelves of an earlier release are cleared and do not count', async () => {
  const b = browser({ store: cabinet({ old: { '/districts/01.glb': 900 } }), retired: ['old'] }), state = await b.fill.run({ pause: 0 }); assert.ok(b.asked.includes('/districts/01.glb') && state.complete); assert.ok(!(await b.store.keys()).includes('old'));
});

test('files of this visit that slipped past the service worker are kept even when data is being saved', async () => {
  const b = browser({ connection: { saveData: true }, seen: ['/assets/characters/oath-09-ninja.glb', 'https://elsewhere.example/x.js'] }); await b.fill.run({ pause: 0 });
  assert.deepEqual(b.asked, ['/assets/characters/oath-09-ninja.glb'], 'no list, no strangers');
});

test('a small disk takes what fits, in order, and says how much did not', async () => {
  const b = browser({ quota: 500 }), state = await b.fill.run({ pause: 0 }); assert.deepEqual(b.asked, ['/offline.json', '/assets/codex-aaaaaaaa.js', '/ui/roads/01.webp']); assert.equal(state.short, 900); assert.equal(state.complete, false);
  // The estimate can be wrong: what the worker could not put away is not counted.
  const full = browser({ refuse: (url) => url.endsWith('.glb') }), end = await full.fill.run({ pause: 0 }); assert.equal(end.held, 2); assert.equal(end.complete, false);
});

test('a lost line ends the fill quietly', async () => { const b = browser({ fail: (url) => !url.endsWith('.json') }), state = await b.fill.run({ pause: 0 }); assert.equal(state.finished, false); assert.equal(state.done, 0); });

test('it waits while somebody is fighting', async () => {
  let fighting = true; const b = browser({ busy: () => fighting }), run = b.fill.run({ pause: 0 }); await new Promise((r) => setTimeout(r, 60)); assert.deepEqual(b.asked, ['/offline.json']); fighting = false; assert.ok((await run).complete);
});

test('"download the whole game" brings everything on any line, retries, and can be paused', async () => {
  let blips = 2; const b = browser({ connection: { type: 'cellular' }, fail: (url) => url.endsWith('.glb') && blips-- > 0 }); assert.equal((await b.fill.run({ pause: 0 })).held, 0);
  const quick = b.fill.download(); const state = await quick; assert.ok(state.complete && state.kept);
  const c = browser({ plan: Array.from({ length: 60 }, (_, i) => [`ui/roads/${i}.webp`, 10, 'm' + i]) }), going = c.fill.download(); const off = c.fill.onChange((s) => { if (s.done >= 8) c.fill.pause(); }); assert.ok((await going).held < 30); off(); assert.ok((await c.fill.download()).complete, 'and carried on');
});

test('the survey counts without fetching anything but the list', async () => { const b = browser({ cached: { '/districts/01.glb': 900 } }), s = await b.fill.survey(); assert.deepEqual([s.files, s.held, s.size, s.heldSize], [3, 1, 1050, 900]); assert.deepEqual(b.asked, ['/offline.json']); });

test('the settings say plainly where things stand', () => {
  const s = { size: 600e6, heldSize: 150e6 };
  assert.match(offlineWords(s).text, /150 MB of 600 MB/); assert.equal(offlineWords(s).button, 'Download the rest'); assert.equal(offlineWords({ ...s, heldSize: 0 }).button, 'Download the whole game');
  assert.equal(offlineWords({ ...s, active: true }, { wanted: true }).button, 'Pause'); assert.match(offlineWords({ ...s, short: 40e6 }).text, /Free 40 MB/);
  assert.equal(offlineWords({ ...s, heldSize: 600e6, complete: true }).button, null); assert.equal(offlineWords(s, { online: false }).button, null);
});

test('without a service worker in charge nothing is fetched', async () => { const b = browser(); b.nav.serviceWorker.controller = null; await b.fill.run({ pause: 0 }); assert.deepEqual(b.asked, []); });

test('the title brings the code of the world ahead, and stops the moment Play is pressed', async () => {
  const b = browser(), list = ['assets/world-1.js', 'assets/actors-2.js', 'assets/vfx-3.js'], asked = [];
  const load = async (url) => { asked.push(url); if (url.endsWith('world-1.js')) fill.enter(); return url.endsWith('.json') ? new Response(JSON.stringify({ enter: list, files: [] })) : body(3); };
  const fill = createOfflineFill({ base: '/', nav: b.nav, store: b.store, load, idle: async () => {}, timing: null }); await fill.ahead(); assert.deepEqual(asked, ['/offline.json', '/assets/world-1.js']);
  const saving = createOfflineFill({ base: '/', nav: { connection: { saveData: true } }, load, idle: async () => {}, timing: null }); asked.length = 0; await saving.ahead(); assert.deepEqual(asked, []);
});

test('without a connection the survey still knows what the whole game is', async () => {
  const b = browser(); await b.fill.run({ pause: 0 });
  const away = browser({ store: b.store, fail: () => true }), s = await away.fill.survey(); assert.deepEqual([s.files, s.held, s.complete], [3, 3, true]);
  assert.equal(await browser({ fail: () => true }).fill.survey(), null, 'never having seen the list, it says nothing');
});
