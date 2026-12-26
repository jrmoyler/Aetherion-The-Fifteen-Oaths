// matrix-sync: every castable carries an Oath element and a Matrix school, and has an effect route.
// The taxonomy itself (shared/ability-elements.js) belongs to the ultimates stream; this test reads it when it is
// present and otherwise checks against the table the Eteru import carries, which must be the same table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { OATHS } from '../shared/oaths.js';
import { ABILITY_BY_ID, ABILITIES_BY_OATH, hotbarFor } from '../shared/abilities.js';
import { eteruRows, eteruAbility, ETERU_SCHOOL_ELEMENT, ETERU_SCHOOLS, ETERU_PIN } from '../shared/eteru/index.js';
import { windowRange, artCell, filterRows, schoolCounts } from '../game/src/ui/spellbook/model.js';

const at = (p) => new URL('../' + p, import.meta.url);
const ELEMENTS = OATHS.map((o) => o.element);

test('twenty-three schools, each in one Oath family; the shared taxonomy agrees when it is present', async () => {
  assert.equal(ETERU_SCHOOLS.length, 23);
  for (const s of ETERU_SCHOOLS) assert.ok(ELEMENTS.includes(ETERU_SCHOOL_ELEMENT[s]), s);
  for (const el of ELEMENTS) assert.equal(ETERU_SCHOOL_ELEMENT[el], el, 'a primary school is its own element');
  if (existsSync(at('shared/ability-elements.js'))) {
    const { SCHOOL_ELEMENT } = await import('../shared/ability-elements.js');
    assert.deepEqual({ ...SCHOOL_ELEMENT }, { ...ETERU_SCHOOL_ELEMENT }, 'one school-to-element table, not two');
  }
});

test('every castable has an element (one of 15) and a school (one of 23)', () => {
  const all = [...Object.values(ABILITY_BY_ID), ...eteruRows().map((r) => eteruAbility(r.uid))];
  assert.equal(all.length, 607 + 4930);
  const cross = [];
  for (const a of all) {
    assert.ok(ELEMENTS.includes(a.element), `${a.id}: element ${a.element}`);
    assert.ok(ETERU_SCHOOLS.includes(a.school), `${a.id}: school ${a.school}`);
    if (ETERU_SCHOOL_ELEMENT[a.school] !== a.element) cross.push(a.id);
  }
  assert.deepEqual(cross, [], 'a school belongs to its element\'s family');
  for (const r of eteruRows()) assert.equal(ETERU_SCHOOL_ELEMENT[r.school], r.element, r.uid);
  for (const o of OATHS) for (const cls of ['ninja', 'sorcerer']) assert.ok(hotbarFor(o.id, cls)[0], 'a basic attack exists and takes its wielder\'s element');
});

test('every castable has an effect route', () => {
  const adapter = readFileSync(at('game/src/three/source-abilities.js'), 'utf8');
  const packs = new Set([...adapter.matchAll(/^\s*'?([\w-]+)'?: \(\) => import\('\.\/source-packs\//gm)].map((m) => m[1]));
  const aliases = Object.fromEntries([...(/const ALIASES = \{([^}]+)\}/.exec(adapter)?.[1] ?? '').matchAll(/'?([\w-]+)'?: '([\w-]+)'/g)].map((m) => [m[1], m[2]]));
  assert.equal(aliases.eteru, 'sandbox', 'Eteru casts route through the sandbox session');
  for (const list of Object.values(ABILITIES_BY_OATH)) for (const a of list) {
    if (a.kind === 'mechanic' || a.kind === 'foundry') continue; // drawn by matrix-additions.js
    const pack = a.id.split('/')[0];
    assert.ok(packs.has(aliases[pack] ?? pack) || pack.startsWith('vfx-shots'), `${a.id}: no source pack`);
  }
  const additions = readFileSync(at('game/src/three/matrix-additions.js'), 'utf8');
  for (const a of Object.values(ABILITY_BY_ID)) if (a.kind === 'mechanic' || a.kind === 'foundry') assert.ok(a.family || a.kind === 'foundry', a.id), assert.ok(additions.length > 0);
  // Eteru: the imported visual accepts exactly ids 1..4930, and the vendored renderer carries a record for each.
  const visual = readFileSync(at('runtime/ability-matrix/packs/sandbox/src/eteru/EteruVisual.js'), 'utf8');
  assert.match(visual, /id < 1 \|\| id > 4930/);
  assert.ok(existsSync(at('game/src/three/source-packs/eteru.js')));
  assert.ok(existsSync(at('game/public/licenses/eteru.txt')), 'the Eteru licence travels with the build');
});

test('only casts that passed the in-world check are playable, and the generated files are current', () => {
  const verified = JSON.parse(readFileSync(at('docs/upgrades/eteru-verified.json')));
  assert.equal(verified.commit, ETERU_PIN);
  const passed = new Set(verified.passed);
  for (const r of eteruRows()) assert.equal(r.playable, passed.has(r.n), r.uid);
  for (const n of Object.keys(verified.failed)) assert.ok(!passed.has(Number(n)));
  execFileSync('node', ['tools/build-eteru-catalog.mjs', '--check'], { cwd: at('.'), stdio: 'pipe' });
  execFileSync('node', ['tools/audit-ability-elements.mjs', '--check'], { cwd: at('.'), stdio: 'pipe' });
});

test('spellbook model: a window over 5,000 rows, thumbnails, filters', () => {
  assert.deepEqual(windowRange(0, 600, 60, 5537, 6), { first: 0, last: 16, before: 0, after: (5537 - 16) * 60 });
  const mid = windowRange(150000, 600, 60, 5537, 6);
  assert.ok(mid.last - mid.first <= 23 && mid.before + (mid.last - mid.first) * 60 + mid.after === 5537 * 60);
  assert.deepEqual(windowRange(1e9, 600, 60, 10), { first: 10, last: 10, before: 600, after: 0 });
  assert.deepEqual(artCell(1), { sheet: 0, x: 0, y: 0 }); assert.deepEqual(artCell(400), { sheet: 0, x: 100, y: 100 }); assert.equal(artCell(401).sheet, 1); assert.equal(artCell(4930).sheet, 12);
  const rows = eteruRows();
  assert.equal(filterRows(rows, {}).length, 4930);
  assert.deepEqual(filterRows(rows, { text: '#4926' }).map((i) => rows[i].label), ['Angel Strike']);
  assert.equal(filterRows(rows, { school: 'holy' }).length, 80);
  assert.equal(filterRows(rows, { element: 'light' }).length, 275 + 80);
  assert.equal(filterRows(rows, { tier: 3 }).length, 18);
  assert.ok(filterRows(rows, { text: 'lightning' }).length >= 366);
  assert.equal(filterRows(rows, { open: true }, () => false).length, 0);
  const counts = schoolCounts(rows, { school: 'fire', shape: 'self' });
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 1183);
  const t0 = performance.now(); for (let i = 0; i < 20; i++) filterRows(rows, { text: 'sword storm', shape: 'zone' });
  assert.ok(performance.now() - t0 < 2000, 'filtering stays interactive');
});

test('spellbook order: carried, ready, own element by tier, then the rest; locks read short', async () => {
  const { orderRows, shortLock } = await import('../game/src/ui/spellbook/model.js');
  const rows = [{ uid: 'far', element: 'frost', tier: 0 }, { uid: 'late', element: 'fire', tier: 2 }, { uid: 'soon', element: 'fire', tier: 0 }, { uid: 'ok', element: 'fire', tier: 1 }, { uid: 'held', element: 'fire', tier: 1 }];
  const got = orderRows(rows, [0, 1, 2, 3, 4], { carried: ['held'], isOpen: (r) => r.uid === 'ok' || r.uid === 'held', element: 'fire' });
  assert.deepEqual(got.map((i) => rows[i].uid), ['held', 'ok', 'soon', 'late', 'far']);
  assert.equal(shortLock('Reach level 8.'), 'Level 8'); assert.equal(shortLock('Close 1 rift.'), '1 rift');
});
