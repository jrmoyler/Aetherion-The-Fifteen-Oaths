// Run after Vite and Workbox. Count every title module, including preloads,
// and all emitted JS under assets (workers and review tooling included).
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const dist = new URL('../dist/', import.meta.url);
const read = path => readFileSync(new URL(path, dist));
const markup = read('index.html').toString();
const initial = new Set([...markup.matchAll(/(?:src|href)="\.\/assets\/([^"]+\.js)"/g)].map(m => m[1]));
const modules = readdirSync(new URL('assets/', dist)).filter(name => name.endsWith('.js'));
const terrain = modules.filter(name => name.startsWith('relief-'));
assert.equal(terrain.length, 1);
assert.ok(initial.has(terrain[0]));
assert.ok(read('sw.js').includes(terrain[0]), 'offline terrain missing');
const casts = modules.filter(name => name.startsWith('casts-'));
assert.equal(casts.length, 1);
assert.ok(!initial.has(casts[0]), 'the spellbook table must wait until after the title');
assert.ok(read('sw.js').includes(casts[0]), 'offline spellbook rules missing');
const castSample = read('assets/' + casts[0]).subarray(200000, 200200);
const serviceWorker = read('sw.js').toString();
for (let i = 1; i <= 15; i++) {
  const sheet = 'assets/icons/oath-' + String(i).padStart(2, '0') + '.webp';
  assert.ok(serviceWorker.includes(sheet), 'offline hotbar missing ' + sheet);
}
for (let i = 1; i <= 32; i++) {
  const plate = String(i).padStart(2, '0');
  for (const file of ['districts/' + plate + '.glb', 'ui/roads/' + plate + '.webp']) {
    assert.ok(serviceWorker.includes(file), 'offline district missing ' + file);
  }
}
for (const prefix of ['ability-data-', 'district-gates-', 'district-text-']) {
  const matches = modules.filter(name => name.startsWith(prefix));
  assert.equal(matches.length, 1, 'expected one shared table for ' + prefix);
  const [file] = matches;
  assert.equal(initial.has(file), prefix !== 'district-text-', 'unexpected title dependency ' + file);
  assert.ok(serviceWorker.includes(file), 'missing offline table ' + file);
  const worker = modules.find(name => name.startsWith('simWorker-'));
  assert.ok(read('assets/' + worker).includes(file), 'simulation must share ' + file);
}
assert.ok(serviceWorker.includes('districts/Craft.glb'), 'missing workshop library');
assert.ok(serviceWorker.includes('districts/Canopy.glb'), 'missing canopy library');
for(const name of ['castle_brick_01','grey_roof_tiles','medieval_wood','metal_plate','monastery_stone_floor','quatrefoil_jacquard_fabric']) {
  for(const channel of ['diff','arm','nor_gl']) {
    const path='districts/surfaces/'+name+'_'+channel+'.webp';
    assert.ok(serviceWorker.includes(path), 'offline surface missing '+path);
  }
}
const sample = read('assets/' + terrain[0]).subarray(900, 1100);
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
console.log({ largest, title, titleGzip: zipped, all });
assert.ok(largest < 2_700_000, 'individual JS file exceeds budget');
assert.ok(title < 3_200_000 && zipped < 1_200_000, 'title JS exceeds budget');
// Raised from 24.6 MB for the connect-and-play upgrade (thirty ultimates, fifteen boss scripts, weapons, animals, and 4,930 spellbook casts in on-demand packs); everything added loads after the title (docs/upgrades/CONNECT_AND_PLAY.md).
// The long story (some 63,000 words) is held by the offline realm's worker and by the journal's lazy index.
assert.ok(all < 29_600_000, 'combined JS exceeds budget');
