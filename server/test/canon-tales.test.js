// Every canon record of the tales and their people has its line in docs/canon/tales.md, and the lines point at things that exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHOICES, QUEST_BY_ID } from '../../shared/saga/index.js';

const at = (p) => new URL(`../../${p}`, import.meta.url), records = (p) => JSON.parse(readFileSync(at(`AETHERION_CANON/${p}`))).records;
const SOURCES = ['01_WORLD_BIBLE/CANON_CLAIMS.json', '05_FACTIONS_AND_CHARACTERS/CHARACTER_REGISTRY.json', '05_FACTIONS_AND_CHARACTERS/CHARACTER_ROLE_COVERAGE.json', '05_FACTIONS_AND_CHARACTERS/CHARACTER_SERVICE_REGISTRY.json',
  '05_FACTIONS_AND_CHARACTERS/FACTION_REGISTRY.json', '05_FACTIONS_AND_CHARACTERS/RELATIONSHIP_GRAPH.json', '06_NARRATIVE/ENDING_PREREQUISITES.json', '06_NARRATIVE/QUEST_REGISTRY.json'];
const STATES = new Set(['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER']);
const rows = readFileSync(at('docs/canon/tales.md'), 'utf8').split('\n').filter((l) => /^\| [a-z]+-/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

test('every record of mine is in the ledger once, with a state and a reason', () => {
  const ids = SOURCES.flatMap((p) => records(p).map((r) => r.id));
  assert.deepEqual(rows.map((r) => r[0]).sort(), [...ids].sort());
  for (const [id, state, where, note] of rows) { assert.ok(STATES.has(state), `${id}: ${state}`); assert.ok(note, id); if (!['MISSING', 'NEEDS OWNER'].includes(state)) assert.ok(where, id); }
});

test('what the ledger points at is there', () => {
  for (const [id, , where, note] of rows) {
    for (const [, path] of where.matchAll(/`((?:shared|game|server)\/[^`]+)`/g)) assert.ok(existsSync(at(path)), `${id}: ${path}`);
    for (const [q] of `${where} ${note}`.matchAll(/\b(?:kiln|rime|storm|tidal|fault|reed|graft|glass|dawn|star|court|blood|mask|clock|gear|rev|m[234]|rule|hesk|play|wen|hart|copy|box|sums|hour|gate|low|stop|way|care|proof|una|vow|clamps|vale|rows|nurses|tides|founders|drill|crate)-\d+[a-z]?\b/g)) assert.ok(QUEST_BY_ID[q] || QUEST_BY_ID[`${q}r`], `${id}: ${q}`);
    for (const [, key] of where.matchAll(/`([a-z]+-[a-z0-9]+)`/g)) assert.ok(CHOICES[key], `${id}: ${key}`);
  }
});

test('a tale never names a person whose name each world makes up for itself', async () => {
  const { createSim } = await import('../../shared/sim/index.js'), made = new Map(), kept = new Set();
  for (const seed of [1, 2, 15015]) for (const n of createSim({ campaign: true, bots: 0, seed })._S.npcs) made.set(n.id, (made.get(n.id) ?? new Set()).add(n.name));
  for (const names of made.values()) if (names.size === 1) for (const name of names) kept.add(name);
  const all = JSON.stringify(Object.values(QUEST_BY_ID));
  for (const names of made.values()) if (names.size > 1) for (const name of names) if (!kept.has(name)) assert.ok(!all.includes(name), `${name} has another name in another world`);
  for (const first of ['Zaron', 'Wenwyn']) assert.ok(!new RegExp(`\\b${first}\\b`).test(all), first);
});
