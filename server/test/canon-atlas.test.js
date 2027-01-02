// Every geography, place, route, dungeon, history and dossier record of the canon has a row, with a state, in docs/canon/atlas.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../../', import.meta.url), FOLDERS = ['02_HISTORY_AND_COSMOLOGY', '03_GEOGRAPHY', '04_OATH_DOSSIERS', '21_WORLD_CONSTRUCTION_PHASE_II'];
const STATES = ['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER', 'N/A'];
test('no record of the atlas folders is left out of the ledger', () => {
  const state = new Map();
  for (const line of readFileSync(new URL('docs/canon/atlas.md', root), 'utf8').split('\n')) { const c = line.split('|').map((s) => s.trim()); if (c.length < 7 || c[1] === 'id' || c[1].startsWith('---')) continue; assert.ok(STATES.includes(c[3]), line); assert.ok(c[5], line); for (const id of c[1].split(' ')) { assert.ok(!state.has(id), `${id} twice`); state.set(id, c[3]); } }
  let n = 0; const left = new Set();
  for (const f of FOLDERS) for (const file of readdirSync(new URL(`AETHERION_CANON/${f}/`, root))) { if (!file.endsWith('.json')) continue;
    const j = JSON.parse(readFileSync(new URL(`AETHERION_CANON/${f}/${file}`, root), 'utf8')); for (const list of Object.values(j)) if (Array.isArray(list)) for (const r of list) if (r && typeof r.id === 'string') { n++; if (!state.has(r.id)) left.add(r.id); } }
  assert.ok(n > 900, `${n} records read`); assert.deepEqual([...left], []);
});
