// docs/canon/beasts.md must answer for every creature, mount, morph and regional profile the owner approved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
test('every record has one row with a known state', () => {
  const ids = [JSON.parse(read('AETHERION_CANON/12_CREATURES_AND_MOUNTS/CREATURE_MOUNT_MORPH_REGISTRY.json')), JSON.parse(read('AETHERION_CANON/21_WORLD_CONSTRUCTION_PHASE_II/REGIONAL_ECOLOGY_PROFILES.json'))].flatMap((f) => f.records ?? f.profiles ?? f).map((r) => r.id);
  assert.equal(ids.length, 109);
  const rows = new Map(); for (const line of read('docs/canon/beasts.md').split('\n')) { const c = line.split('|').map((s) => s.trim()); if (/^(creature-|p2-)/.test(c[1] ?? '')) { assert.ok(!rows.has(c[1]), `${c[1]} twice`); rows.set(c[1], c); } }
  for (const id of ids) { const c = rows.get(id); assert.ok(c, `${id} is not in the ledger`); assert.ok(['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER'].includes(c[3]), id); assert.ok(c[3] === 'MISSING' || c[4], `${id} says nowhere`); }
  assert.equal(rows.size, ids.length);
});
