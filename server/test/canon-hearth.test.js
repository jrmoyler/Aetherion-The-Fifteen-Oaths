// Every housing profile, production recipe, profession and rule section has a row in docs/canon/hearth.md, and the recipes
// the game uses are the canon's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES } from '../../shared/crafting.js';
import { HOMES } from '../../shared/homes.js';
import { TRADES } from '../../shared/trades.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'), json = (p) => JSON.parse(read(p)), dir = 'AETHERION_CANON/14_LIFE_SKILLS_AND_ECONOMY';
const rows = new Map([...read('docs/canon/hearth.md').matchAll(/^\| ([\w:-]+) \| ([A-Z ]+) \|/gm)].map((m) => [m[1], m[2]]));
const homes = json('AETHERION_CANON/15_HOUSING/HOUSING_PROFILES.json').records, recipes = json(`${dir}/PRODUCTION_RECIPES.json`).records, professions = [...read(`${dir}/ECONOMY_REGISTRY.json`).matchAll(/"id": "(profession-[\w-]+)"/g)].map((m) => m[1]);
const sections = (p, tag) => [...read(p).matchAll(/^## (.+)$/gm)].map((m) => `${tag}:${m[1].toLowerCase().replace(/[^a-z]+/g, '-')}`).map((s) => s.replace('housing:prototype-budgets-and-accessibility', 'housing:budgets-and-accessibility'));

test('every record of mine is in the ledger with a known state', () => {
  const ids = [...homes.map((r) => r.id), ...recipes.map((r) => r.id), ...new Set(professions), ...sections('AETHERION_CANON/15_HOUSING/HOUSING.md', 'housing'), ...sections(`${dir}/LIFE_SKILLS_AND_ECONOMY.md`, 'life')];
  assert.equal(homes.length + recipes.length, 30); assert.equal(new Set(professions).size, 30);
  for (const id of ids) assert.ok(['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER'].includes(rows.get(id)), id);
  for (const id of rows.keys()) assert.ok(id === 'Record' || ids.includes(id), `${id} is no record of the canon`);
});
test('homes, professions and recipes carry the canon\'s own numbers', () => {
  for (const r of homes) assert.equal(HOMES[r.oath_id].id, r.id);
  for (const id of professions) assert.ok(TRADES[id.slice(11)], id);
  for (const r of recipes) { const n = Number(r.id.slice(7)), mine = RECIPES[`trade-${n}`]; assert.equal(mine.in[`raw-${n}`], r.local_raw_input.quantity); assert.equal(mine.out.mat[`res-${n}`], r.output.quantity); assert.deepEqual(Object.keys(mine.in).filter((k) => k.startsWith('res-')).sort(), r.imported_inputs.map((i) => `res-${Number(i.resource_id.slice(9))}`).sort(), r.id); }
});
