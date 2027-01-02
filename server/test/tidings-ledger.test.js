// The ledger of world events and trade (docs/canon/tidings.md) has a row for every record, and the game keeps to the
// numbers those records fix: counts, phases, detours, cargo and what each realm needs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHASE_MS, REGIONAL_BY_OATH } from '../../shared/regional.js';
import { FLOWS, ROADS, goodName } from '../../shared/trade.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const records = (p) => JSON.parse(read(`AETHERION_CANON/${p}`)).records;
const num = (id) => Number(id.slice(-2));
const EVENTS = records('13_WORLD_EVENTS/WORLD_EVENT_REGISTRY.json'), FIXED = records('21_WORLD_CONSTRUCTION_PHASE_II/WORLD_EVENT_REGISTRY.json');
const ROUTES = records('03_GEOGRAPHY/TRADE_ROUTES.json'), CARGO = records('14_LIFE_SKILLS_AND_ECONOMY/WORLD_RESOURCE_FLOWS.json'), REALMS = records('14_LIFE_SKILLS_AND_ECONOMY/ECONOMY_REGISTRY.json');

test('every record has a row with a state', () => {
  const rows = new Map(read('docs/canon/tidings.md').split('\n').filter((l) => l.startsWith('| ')).map((l) => l.split('|').map((c) => c.trim())).map((c) => [c[1], c[2]]));
  const states = new Set(['IN', 'BUILT NOW', 'PART', 'MISSING', 'DIFFERS', 'NEEDS OWNER']);
  for (const r of [...EVENTS, ...FIXED, ...ROUTES, ...CARGO, ...REALMS]) assert.ok(states.has(rows.get(r.id)), `${r.id} has no row`);
});

test('regional events keep the recorded phases and counts', () => {
  for (const e of FIXED) {
    const def = REGIONAL_BY_OATH[e.oath_id], left = e.success_predicate.split(' AND ').map((c) => (c.endsWith('true') ? (c.startsWith('refuge_audit') ? 2 : 1) : Number(c.split('== ')[1]))); // that audit is of two refuges, by the record's own goal
    for (const g of [...def.goals].sort((a, b) => (a.k === 'judge') - (b.k === 'judge'))) { // where the record counts what is compared (three doorways, three plans), the game shows that many and asks for the true one
      const i = left.includes(g.opts?.length) ? left.indexOf(g.opts.length) : left.indexOf(g.n);
      assert.ok(i >= 0, `${e.id}: ${g.say}`); left.splice(i, 1);
    }
    assert.equal(left.length, 0, e.id);
    assert.deepEqual(e.phases.map((p) => p.duration_ms), Object.values(PHASE_MS), e.id);
  }
  // A broken road is open again before another event could run its course and break a second one.
  assert.ok(PHASE_MS.result + PHASE_MS.mend < PHASE_MS.forecast + PHASE_MS.ready + PHASE_MS.response);
});

test('roads, detours, cargo and needs are the recorded ones', () => {
  for (const r of ROUTES) {
    const ends = [num(r.from_region_id), num(r.to_region_id)], road = ROADS.find((x) => ends.includes(num(x.a)) && ends.includes(num(x.b)));
    assert.equal(num(road.via), num(r.alternate_region_path[1]), r.id);
  }
  for (const f of CARGO) {
    const flow = FLOWS.find((x) => num(x.from) === num(f.origin_region_id) && num(x.to) === num(f.destination_region_id));
    assert.equal(flow.good, num(f.resource_id), f.id); assert.equal(num(flow.via), num(f.fallback_route[1]), f.id);
  }
  for (const e of REALMS) {
    assert.equal(goodName(num(e.export_resource.id)), e.export_resource.name);
    const needs = e.production_inputs.filter((i) => i.startsWith('resource-')).map(num).sort(), got = FLOWS.filter((f) => f.wanted && num(f.to) === num(e.oath_id)).map((f) => f.good).sort();
    assert.deepEqual(got, needs, e.id);
  }
});
