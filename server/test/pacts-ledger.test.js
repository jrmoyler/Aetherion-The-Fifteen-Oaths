// Every record of AETHERION_CANON/07 has its row in docs/canon/pacts.md, and the links to techniques hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ABILITIES_BY_OATH, ABILITY_BY_ID } from '../../shared/abilities.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const records = (f) => JSON.parse(read(`AETHERION_CANON/07_GAMEPLAY_SYSTEMS/${f}.json`)).records;
const STATES = new Set(['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER']);

test('every record has one row, with a state', () => {
  const rows = read('docs/canon/pacts.md').split('\n').filter((l) => /^\| [a-z]/.test(l) && !l.startsWith('| id ')).map((l) => l.split(' | '));
  const seen = new Map(rows.map((r) => [r[0].slice(2), r[1]])); assert.equal(seen.size, rows.length, 'no id twice');
  for (const s of seen.values()) assert.ok(STATES.has(s), s);
  const ids = ['INTERACTION_RULES', 'OATH_SYSTEM_PROFILES', 'CASTABLE_WORLD_LINKS'].flatMap((f) => records(f).map((r) => r.id));
  assert.equal(ids.length, 235); for (const id of ids) assert.ok(seen.has(id), `${id} is not in the ledger`);
});
test('every linked technique is in the game, with its own element, name and Oath', () => {
  for (const r of records('CASTABLE_WORLD_LINKS')) {
    const a = ABILITY_BY_ID[r.source_uid]; assert.ok(a, r.source_uid); assert.equal(a.element, r.source_element_id); assert.equal(a.name, r.source_name);
    assert.ok(ABILITIES_BY_OATH[r.oath_id].some((k) => k.id === r.source_uid), `${r.source_uid} under ${r.oath_id}`);
  }
});
