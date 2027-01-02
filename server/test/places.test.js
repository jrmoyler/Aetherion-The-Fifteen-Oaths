// The forty-five places between the capitals: on good ground, found once, open to anyone, and remembered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { validate } from '../lib/validate.js';
import { PLACES, HISTORY, KINDS, ROADS, roadName, quarterAt } from '../../shared/places.js';
import { ROUTES } from '../../shared/oaths.js';
import { roadInfo, lavaAt, waterLevelAt, heightAt } from '../../shared/terrain.js';
import { landOk } from '../../shared/sim/world.js';

const DT = 1 / TICK_HZ, make = () => createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, riftFirstMs: 1e9 });
let n = 0;
function join(sim, save = null, oath = 'oath-01') { const id = `p${++n}`; sim.addPlayer(id, { name: id, oath, cls: 'ninja' }, save); return sim._S.players.get(id); }
const run = (sim, s) => { const out = []; for (let i = 0; i < s * TICK_HZ; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') out.push(o.msg.e); return out; };
const stand = (S, p, x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); p.hx = NaN; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000; };
const said = (out, type) => out.filter((e) => e?.type === type);
const presser = (sim, p) => (msg) => { const v = validate(msg); assert.ok(v); sim.handle(p.id, v); return said(run(sim, .6), 'npc').at(-1); };

test('every place has its own ground: dry, level, off the road, in its own realm and apart from the rest', () => {
  const S = make()._S; assert.equal(S.places.length, 45); assert.equal(new Set(S.places.map((p) => p.name)).size, 45);
  for (const t of S.places) {
    assert.equal(S.regionOf(t.x, t.z), `oath-${String(t.n).padStart(2, '0')}`, t.name); assert.ok(landOk(t.x, t.z) != null && lavaAt(t.x, t.z) < .1 && waterLevelAt(t.x, t.z) < heightAt(t.x, t.z), t.name); assert.ok(roadInfo(t.x, t.z).d > 16, `${t.name} blocks a road`);
    for (const d of S.dungeonDoors) assert.ok(Math.hypot(d.x - t.x, d.z - t.z) > 30); for (const u of S.places) if (u !== t) assert.ok(Math.hypot(u.x - t.x, u.z - t.z) > 70);
    const host = S.ents.get(`pl-${t.key}`); assert.ok(host && Math.hypot(host.x - t.x, host.z - t.z) < 7);
  }
  assert.equal(HISTORY.length, 13); assert.equal(new Set(HISTORY.map((h) => h.n)).size, 13); for (const h of HISTORY) assert.equal(h.views.length, 2);
});

test('a place is found once, its people answer anyone, and what they give is given once', () => {
  const sim = make(), S = sim._S, p = join(sim, null, 'oath-08'), t = S.places.find((q) => q.key === '1-village');
  stand(S, p, t.x, t.z + 8); let out = run(sim, 1.5); const found = said(out, 'place'); assert.equal(found.length, 1); assert.equal(found[0].name, t.name); assert.equal(found[0].kind, KINDS.village);
  assert.equal(said(run(sim, 2), 'place').length, 0);
  const host = S.ents.get(`pl-${t.key}`); stand(S, p, host.x + 1, host.z); p.hp = 10;
  const press = presser(sim, p);
  const hello = press({ t: 'interact', id: host.id }); assert.ok(hello.text.includes('Ash holds water')); assert.ok(hello.options.some((o) => o.id === 'pl-fed'));
  press({ t: 'interact', id: host.id, option: 'pl-rest' }); assert.ok(p.hp >= p.mhp * .99, 'rest mends');
  const size = () => p.inventory.filter(Boolean).reduce((a, i) => a + (i.qty ?? 1), 0), before = size(); press({ t: 'interact', id: host.id, option: 'pl-fed' }); const fed = size(); assert.ok(fed > before); press({ t: 'interact', id: host.id, option: 'pl-fed' }); assert.equal(size(), fed);
  assert.ok(press({ t: 'interact', id: host.id, option: 'pl-down' }).text, 'an answer that is not on the list is only the greeting again'); assert.ok(Math.hypot(p.x - host.x, p.z - host.z) < 3);
});

test('a wall is read two ways and kept; a watch house walks one down; the record survives a save and nonsense', () => {
  const sim = make(), S = sim._S, p = join(sim), town = S.places.find((q) => q.key === '2-town'), host = S.ents.get('pl-2-town'); stand(S, p, host.x + 1, host.z);
  const press = presser(sim, p);
  assert.ok(press({ t: 'interact', id: host.id, option: 'pl-wall' }).text.startsWith('The seals on the archive')); const a = press({ t: 'interact', id: host.id, option: 'pl-a' }).text, b = press({ t: 'interact', id: host.id, option: 'pl-b' }).text; assert.notEqual(a, b); assert.deepEqual([...p.places.read], ['history-archive-seals']);
  const w = S.ents.get('pl-3-watch'); stand(S, p, w.x + 1, w.z); p.combatUntil = 0; press({ t: 'interact', id: w.id, option: 'pl-down' }); const c = S.sanctuaries[2].center; assert.ok(Math.hypot(p.x - c[0], p.z - c[1]) < 90);
  run(sim, 1); const save = JSON.parse(JSON.stringify(sim.serialize(p.id))); const q = join(make(), save); assert.ok(q.places.read.has('history-archive-seals') && q.places.found.has(town.key));
  for (const bad of [null, 7, 'x', { found: 9, read: ['constructor', 4, '__proto__'], fed: {} }, { found: ['toString', '1-town', '1-town'] }]) { const r = join(make(), { places: bad }); assert.ok(r.places.found.size <= 1 && r.places.read.size === 0); }
});
test('open ground has its name where the herds, the gathering and the guardian already are', () => {
  const sim = make(), S = sim._S; assert.equal(S.grounds.length, 45); for (const g of S.grounds) assert.equal(S.regionOf(g.x, g.z), `oath-${String(parseInt(g.key, 10)).padStart(2, '0')}`, g.key);
  const p = join(sim), g = S.grounds.find((q) => q.key === '6-herds'); stand(S, p, g.x + 4, g.z); const e = said(run(sim, 1.2), 'place').find((q) => q.ground); assert.equal(e?.name, 'Nesting Ledges'); assert.ok(sim.serialize(p.id).places.seen.includes('6-herds'));
});
test('the whole list is well written', () => { for (const t of PLACES) { assert.ok(t.work.length > 40 && t.work.length < 260 && t.two.length > 40 && t.two.length < 260, t.name); } });
test('every road between two capitals has its name, and every capital its quarters', () => {
  assert.equal(Object.keys(ROADS).length, ROUTES.length); for (const [a, b] of ROUTES) { assert.ok(roadName(`${a}:${b}`), `${a} ${b}`); assert.equal(roadName(`${b}:${a}`), roadName(`${a}:${b}`)); } assert.equal(roadName(undefined), '');
  let total = 0; for (let n = 1; n <= 15; n++) { const met = new Set(); for (let a = 0; a < 360; a++) met.add(quarterAt(n, Math.sin(a * Math.PI / 180) * 90, Math.cos(a * Math.PI / 180) * 90, 1)); assert.ok(!met.has('') && !met.has(undefined)); total += met.size; assert.match(quarterAt(n, Math.sin(1) * 90, Math.cos(1) * 90, 1), /Gate|Exchange|Anchor/); } assert.equal(total, 90); assert.equal(quarterAt(1, 2, 2), ''); assert.equal(quarterAt(1, 400, 0), '');
});
test('a place is seen from the road: it stands beside one and turns its face to it', () => {
  for (const t of make()._S.places) { const d = Math.hypot(t.wx - t.x, t.wz - t.z); assert.ok(d < 125, `${t.name} is ${Math.round(d)} m from a road`); assert.ok(roadInfo(t.wx, t.wz).d < 8); assert.ok(Math.sin(t.ry) * (t.wx - t.x) + Math.cos(t.ry) * (t.wz - t.z) > d * .7, `${t.name} looks away`); }
});
test('a place can be walked to from its road: none at the foot of a cliff', () => {
  for (const S of [make()._S, createSim({ seed: 15015, bots: 0, campaign: true })._S]) for (const t of S.places) { const d = Math.hypot(t.wx - t.x, t.wz - t.z), n = Math.ceil(d / 2), y0 = S.groundY(t.wx, t.wz); let last = y0; assert.ok(Math.abs(t.y - y0) <= 18, `${t.name} is ${Math.round(t.y - y0)} m above its road`);
    for (let i = 1; i < n; i++) { const y = S.groundY(t.wx + (t.x - t.wx) * i / n, t.wz + (t.z - t.wz) * i / n); assert.ok(Math.abs(y - last) < d / n * 1.3, `${t.name}: a wall across the way`); last = y; } }
});
