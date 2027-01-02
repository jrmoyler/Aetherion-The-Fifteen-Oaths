// Run after Vite and Workbox. Count every title module, including preloads,
// and all emitted JS under assets (workers and review tooling included).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { NOT_THE_GAME, OFFLINE_CACHES } from '../offlineCaches.js';
const dist = new URL('../dist/', import.meta.url);
const read = path => readFileSync(new URL(path, dist));
const markup = read('index.html').toString();
const initial = new Set([...markup.matchAll(/(?:src|href)="\.\/assets\/([^"]+\.js)"/g)].map(m => m[1]));
const modules = readdirSync(new URL('assets/', dist)).filter(name => name.endsWith('.js'));
// The offline copy comes in two parts: what the service worker installs before anybody has pressed Play, and the list
// that core/offlineFill.js works through behind the game. Every file the game can need must be in one of them.
const serviceWorker = read('sw.js').toString();
const plan = JSON.parse(read('offline.json')), later = new Set(plan.files.map(([url]) => url));
const installed = [...new Set([...serviceWorker.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]))];
const offline = (path) => installed.some((url) => url.includes(path)) || [...later].some((url) => url.includes(path));
const terrain = modules.filter(name => name.startsWith('relief-'));
assert.equal(terrain.length, 1);
assert.ok(initial.has(terrain[0]));
const original = await import('../../shared/biome-relief.generated.js');
const shipped = await import(new URL('assets/' + terrain[0], dist));
assert.deepEqual({ ...shipped }, { ...original }, 'every terrain cell and biome must round-trip exactly');
assert.ok(installed.includes('assets/' + terrain[0]), 'the title needs its terrain without a network');
const casts = modules.filter(name => name.startsWith('casts-'));
assert.equal(casts.length, 1);
assert.ok(!initial.has(casts[0]), 'the spellbook table must wait until after the title');
assert.ok(offline(casts[0]), 'offline spellbook rules missing');
const castSample = read('assets/' + casts[0]).subarray(200000, 200200);
for (let i = 1; i <= 15; i++) {
  const sheet = 'assets/icons/oath-' + String(i).padStart(2, '0') + '.webp';
  assert.ok(offline(sheet), 'offline hotbar missing ' + sheet);
}
for (let i = 1; i <= 32; i++) {
  const plate = String(i).padStart(2, '0');
  for (const file of ['districts/' + plate + '.glb', 'ui/roads/' + plate + '.webp', 'ui/roads/sheets/' + plate + '.webp', ...(i === 9 ? [] : ['districts/courts/' + plate + '.glb'])]) {
    assert.ok(offline(file), 'offline district missing ' + file);
  }
}
for (const prefix of ['ability-data-', 'district-gates-', 'district-text-']) {
  const matches = modules.filter(name => name.startsWith(prefix));
  assert.equal(matches.length, 1, 'expected one shared table for ' + prefix);
  const [file] = matches;
  assert.equal(initial.has(file), prefix !== 'district-text-', 'unexpected title dependency ' + file);
  assert.ok(offline(file), 'missing offline table ' + file);
  const worker = modules.find(name => name.startsWith('simWorker-'));
  assert.ok(read('assets/' + worker).includes(file), 'simulation must share ' + file);
}
assert.ok(offline('districts/Craft.glb'), 'missing workshop library');
assert.ok(offline('districts/Canopy.glb'), 'missing canopy library');
for(const name of ['castle_brick_01','grey_roof_tiles','medieval_wood','metal_plate','monastery_stone_floor','quatrefoil_jacquard_fabric']) {
  for(const channel of ['diff','arm','nor_gl']) {
    const path='districts/surfaces/'+name+'_'+channel+'.webp';
    assert.ok(offline(path), 'offline surface missing '+path);
  }
}
const sample = read('assets/' + terrain[0]).subarray(900, 1100);
// A first visit installs the title and nothing else: no world, no models, no effect packs.
const sizeOf = (url) => statSync(new URL(url, dist)).size, install = installed.reduce((sum, url) => sum + sizeOf(url), 0), fill = plan.files.reduce((sum, [, size]) => sum + size, 0);
for (const name of initial) assert.ok(installed.includes('assets/' + name), 'the title cannot start offline without ' + name);
for (const url of ['index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'ui/world-tiles.webp', 'ui/equipment-atlas.webp', 'ui/hero-portraits.webp', 'assets/characters/manifest.json']) assert.ok(installed.includes(url), 'shell without ' + url);
for (const url of installed) assert.ok(!/\.(glb|hdr|ktx2|bin)$/.test(url) && !later.has(url), 'too much for a first visit: ' + url);
for (const [url, size] of plan.files) assert.equal(sizeOf(url), size, 'the fill list names a file that is not there: ' + url);
for (const url of plan.enter) assert.ok(later.has(url), 'fetched ahead of Play but not kept: ' + url);
assert.ok(plan.enter.some((url) => /\/world-/.test(url)), 'the world is not fetched ahead of Play');
assert.ok(modules.filter((name) => /^simWorker-/.test(name)).every((name) => offline(name)), 'offline play needs the simulation');
// Raised from 80 files and 7 MB in January 2027. The owner's rule: what matters is that the game loads and plays on every device.
assert.ok(installed.length <= 90 && install < 8_000_000, `first install is ${installed.length} files, ${install} bytes`);
// The offline copy is the whole game: every built file is installed, or listed, or named as no part of it; and every
// listed one has a shelf in the service worker with room to spare for all of its neighbours and the releases to come.
const built = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.split('/dist/')[1].replace(/^\/+/, ''));
const forgotten = built.filter((url) => !later.has(url) && !installed.includes(url) && !NOT_THE_GAME.some((rule) => rule.test(url)));
assert.deepEqual(forgotten, [], 'offline, the game would miss these files');
const shelves = new Map(OFFLINE_CACHES.map((c) => [c, 0]));
for (const url of later) { const shelf = OFFLINE_CACHES.find((c) => c.urlPattern({ url: new URL(url, 'https://game.example/'), sameOrigin: true })); assert.ok(shelf, 'the service worker would not keep ' + url); shelves.set(shelf, shelves.get(shelf) + 1); }
for (const [{ options }, files] of shelves) assert.ok(files * 1.5 < options.expiration.maxEntries && !options.expiration.maxAgeSeconds, `${options.cacheName} holds ${files} files`);
for (const [url, , mark] of plan.files) assert.match(mark, /^[0-9a-f]{8}$/, url);
// No budget on its size (the owner's decision, December 2026): it is fetched behind the game, or when a player asks for it.
assert.ok(fill < 900_000_000, `the whole offline copy is ${fill} bytes: more than a browser can be expected to keep`);
let largest = 0, all = 0, title = 0, zipped = 0;
for (const name of modules) {
  const data = read('assets/' + name);
  if (/^(simWorker|terrainWorker)-/.test(name)) assert.ok(data.includes(terrain[0]), name);
  if (name !== terrain[0]) assert.ok(!data.includes(sample), 'duplicate terrain in ' + name);
  if (name.startsWith('simWorker-')) assert.ok(data.includes(casts[0]), name);
  if (name !== casts[0]) assert.ok(!data.includes(castSample), 'duplicate spellbook table in ' + name);
  largest = Math.max(largest, data.length);
  all += data.length;
  if (initial.has(name)) { title += data.length; zipped += gzipSync(data).length; }
}
// A lazy module asked for by its source name (`./${oath}.js`) is a 404 in a build: every one must go through a hashed path.
for (let i = 1; i <= 15; i++) {
  const oath = 'oath-' + String(i).padStart(2, '0'), chunk = modules.find((name) => name.startsWith(oath + '-'));
  assert.ok(chunk, 'no ultimate recipe chunk for ' + oath);
  assert.ok(modules.some((name) => name !== chunk && read('assets/' + name).includes(chunk)), 'nothing loads ' + chunk);
}
for (const name of modules) assert.ok(!read('assets/' + name).includes('import.meta.glob'), 'unresolved import.meta.glob in ' + name);
console.log({ install, installFiles: installed.length, fill, fillFiles: later.size, largest, title, titleGzip: zipped, all });
assert.ok(largest < 2_700_000, 'individual JS file exceeds budget');
assert.ok(title < 3_200_000 && zipped < 1_200_000, 'title JS exceeds budget');
// Raised from 24.6 MB for the connect-and-play upgrade (thirty ultimates, fifteen boss scripts, weapons, animals, and 4,930 spellbook casts in on-demand packs); everything added loads after the title (docs/upgrades/CONNECT_AND_PLAY.md).
// The long story (some 63,000 words) is held by the offline realm's worker and by the journal's lazy index.
// Raised from 29.6 MB for the city worker (313 kB with its own copy of three's geometry): towns are built off the main thread, which used to stop the game for up to three seconds. It loads after the title.
// Raised from 29.9 MB, which had 2 kB left, for the Oath signatures (46 kB: fifteen shots, fifteen strikes and what a boss's blow tears up, all drawn by code). They load after the title.
// Raised from 29.95 MB for solid ultimates and finales, the Path, town names, breakable property and townsfolk who take cover (380 kB, all drawn or decided by code). They load after the title.
// Raised from 30.4 MB for the juice-and-light pass (170 kB: footprints, weathering, cloud sea, giants, depth of field, landings, the courier's remarks; docs/upgrades/JUICE_AND_LIGHT.md). All of it drawn or decided by code.
// Raised from 30.7 MB for the second sixteen cards and the effects pass (docs/upgrades/SIXTEEN_MORE.md): help when stuck, the ladder, the day's board, gifts to towns, bent grass, crowns, petals and lit smoke. They load after the title.
// Raised from 30.95 MB for the approved canon (docs/canon: tales, pacts, tidings, hearth, beasts, wars, atlas). Words and rules ship twice, in the page's lazy chunks and in the offline realm's worker. They load after the title.
// Raised from 32.5 MB in January 2027, by the same rule. What a player waits for before the title (above) has not been raised.
assert.ok(all < 34_000_000, 'combined JS exceeds budget');
