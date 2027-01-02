// The fifteen regional events and the goods on the roads, played through the real simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, ROUTES } from '../../shared/oaths.js';
import { startEvent, activeEvents } from '../../shared/sim/events.js';
import { siteOf } from '../../shared/sim/regional.js';
import { REGIONAL, REGIONAL_EVENTS, PHASE_MS, jobsIn } from '../../shared/regional.js';
import { CARTS, COIN, FLOWS, coins as coins0, ROADS, cartAt, journey, priceOf } from '../../shared/trade.js';
import { shelf, indexOf, tick as tickTrade } from '../../shared/sim/trade.js';
import { warZoneAt } from '../../shared/sim/world.js';
import { openGround } from '../../shared/sim/wilds.js';

const canon = (f) => JSON.parse(readFileSync(new URL(`../../AETHERION_CANON/${f}`, import.meta.url)));
function world(opts = {}) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now: () => 1.7e12, ...opts }), S = sim._S, heard = [];
  const w = { sim, S, heard, run(ms) { for (let t = 0; t < ms; t += 50) { sim.tick(.05); for (const m of S.out ?? []) heard.push(m); } } };
  return w;
}
function hero(w, id = 'a', saved = null, hello = {}) { w.sim.addPlayer(id, { oath: 'oath-09', cls: 'sorcerer', name: 'Wren', ...hello }, saved); return w.S.players.get(id); }
function at(w, p, e) { p.x = e.x; p.z = e.z; p.y = w.S.groundY(e.x, e.z); w.S.grid.move(p); w.S.pgrid.move(p); p.hp = p.mhp; }
function use(w, p, e) { p.wildsBucket = null; w.S.onInteract(p, { id: e.id }); }
/** Skip a phase without waiting for it. */
function skip(w, ev) { ev.until = w.S.t; w.run(100); }
function begin(w, oath) { const ev = startEvent(w.S, 'surge', oath); skip(w, ev); skip(w, ev); assert.equal(ev.phase, 'response'); ev.waveAt = Infinity; return ev; }
const over = (w, ev) => !w.S.world.active.includes(ev);

test('every realm has a yard of its own beside a real road, on dry level ground, outside the war zones', () => {
  const w = world({ campaign: 'solo' });
  for (const o of OATHS) {
    const s = siteOf(w.S, o.id); assert.ok(s, o.id);
    assert.ok(openGround(s.x, s.z, 6) != null, o.id); assert.equal(warZoneAt(s.x, s.z), null); assert.equal(w.S.inSafe(s.x, s.z), false);
    assert.equal(w.S.regionOf(s.x, s.z), o.id); assert.ok(ROUTES.some((r) => r === s.route));
  }
});

test('the fifteen carry the canon ids, realms, phases and three kinds of job', () => {
  const list = canon('13_WORLD_EVENTS/WORLD_EVENT_REGISTRY.json').records;
  assert.equal(list.length, 15);
  for (const r of list) {
    const e = REGIONAL_EVENTS.find((x) => x.id === r.id); assert.ok(e, r.id); assert.equal(e.oath, r.oath_id);
    assert.equal(e.goals.length, 3); assert.equal(e.posts.length, REGIONAL.posts);
    assert.deepEqual(r.phases.map((p) => p.duration_ms), Object.values(PHASE_MS));
    for (const g of e.goals) if (g.k === 'judge') assert.ok(g.opts.some((o) => o[2]) && g.opts.some((o) => !o[2]));
  }
});

test('all fifteen can be finished by hand, by one hero who never fights, and leave their mark', () => {
  const w = world(), p = hero(w);
  for (const o of OATHS) {
    const ev = begin(w, o.id), gold = p.gold, xp = p.xp + p.lvl * 1e6;
    assert.ok(w.S.ents.get(ev.lead.id), 'somebody is there to ask');
    for (let guard = 0; guard < 60 && !over(w, ev); guard++) {
      const j = ev.jobs.find((x) => x.state === 'open' && (x.act !== 'judge' || x.opt[2]));
      if (j) { at(w, p, j.e); use(w, p, j.e); if (j.act === 'judge' && !p.regional.work) use(w, p, j.e); if (j.act !== 'carry') w.run(REGIONAL.work + 300); }
      if (p.regional.load.length >= 2 || !j) { at(w, p, ev.post); w.run(300); }
    }
    assert.ok(over(w, ev), `${o.id} ends`);
    assert.equal(w.S.regional.marks.get(o.id).ok, true); assert.equal(w.S.regional.hearts.get(o.id).pub.stage, 'mended');
    assert.ok(p.gold > gold && p.xp + p.lvl * 1e6 > xp, 'thanked'); assert.ok(p.wilds.materials[`res-${o.index}`] >= 1);
    assert.equal([...w.S.ents.values()].filter((e) => e.pub?.ev === ev.id).length, 0, 'nothing left lying about');
  }
  assert.equal(p.pvpEff, 0); assert.equal(!!p.pvp, false);
});

test('felling the raiders is enough, and so is reading the posts with a little help', () => {
  const w = world(), p = hero(w), ev = begin(w, 'oath-09');
  ev.waveAt = w.S.t; at(w, p, { x: ev.x, z: ev.z });
  for (let i = 0; i < 9000 && !over(w, ev); i++) { w.run(50); p.hp = p.mhp; for (const id of ev.mobs) { const m = w.S.ents.get(id); if (m?.alive) w.S.kill(m, p); } }
  assert.equal(w.S.regional.marks.get('oath-09').ok, true, 'combat alone');
  const e2 = begin(w, 'oath-04');
  for (const r of e2.read) { at(w, p, r.e); use(w, p, r.e); }
  assert.equal(e2.hands >= 3, true);
  w.run(PHASE_MS.response);
  assert.ok(over(w, e2)); assert.equal(w.S.regional.marks.get('oath-04').ok, true, 'the posts free the crew to finish eight jobs');
});

test('left alone it fails: the road closes to carts only, a detour is signed, and the deadline opens it again', () => {
  const w = world(), p = hero(w), ev = begin(w, 'oath-01'), s = siteOf(w.S, 'oath-01'), key = s.route.join(':');
  assert.ok(jobsIn(REGIONAL_EVENTS[0]) > PHASE_MS.response / REGIONAL.help, 'the crew cannot do it all unasked');
  w.run(PHASE_MS.response + 200);
  assert.ok(over(w, ev)); assert.equal(w.S.regional.hearts.get('oath-01').pub.stage, 'scarred');
  assert.ok(w.S.ents.get('reg-1-sign')); assert.equal(w.S.trade.closed.length, 1); assert.equal(w.S.trade.closed[0].key, key);
  assert.equal(indexOf(w.S, 'oath-01', 1), 1.2);
  w.run(PHASE_MS.result + PHASE_MS.mend + 1500);
  assert.equal(w.S.ents.get('reg-1-sign'), undefined); assert.ok(w.S.trade.closed.every((c) => c.until <= w.S.serverTime()));
  // The scar shows until somebody sets it right, and then it is gone.
  const heart = w.S.regional.hearts.get('oath-01'); p.gold = 200; at(w, p, heart);
  for (let i = 0; i < 3; i++) use(w, p, heart);
  assert.equal(heart.pub.stage, 'mended'); assert.equal(p.gold, 200 - 3 * REGIONAL.mendCoins); assert.equal(p.regional.marks['oath-01'].ok, true);
});

test('a wrong answer costs a moment; a load put down by leaving can be taken up again; help survives a broken connection', () => {
  const w = world(), p = hero(w), ev = begin(w, 'oath-01');
  const bad = ev.jobs.find((j) => j.act === 'judge' && !j.opt[2]); at(w, p, bad.e); use(w, p, bad.e); use(w, p, bad.e); w.run(REGIONAL.work + 200);
  assert.equal(bad.state, 'open'); assert.ok(p.regional.hush > w.S.t); assert.equal(ev.tally[2], 0);
  const c = ev.jobs.find((j) => j.act === 'carry'); at(w, p, c.e); use(w, p, c.e); assert.equal(c.state, 'held');
  at(w, p, { x: ev.x + 300, z: ev.z }); w.run(300); assert.equal(c.state, 'open'); assert.deepEqual(p.regional.load, []);
  at(w, p, c.e); use(w, p, c.e); at(w, p, ev.post); w.run(300); assert.equal(c.state, 'done');
  const saved = w.sim.removePlayer('a');
  ev.until = w.S.t; w.run(200); assert.ok(over(w, ev));
  const back = hero(w, 'b', saved, { token: saved.token });
  assert.equal(back.regional.helped[1], 1, 'thanked on return');
});

test('no single hero is credited past the cap and the jobs do not grow with the crowd', () => {
  const w = world(); for (let i = 0; i < 12; i++) hero(w, `p${i}`);
  const ev = begin(w, 'oath-06'); assert.equal(ev.jobs.length, jobsIn(REGIONAL_EVENTS[5]));
  const p = w.S.players.get('p0'); for (const r of ev.read) { at(w, p, r.e); use(w, p, r.e); use(w, p, r.e); }
  assert.ok([...ev.helpers.values()][0].units <= 10);
});

test('saves: old, empty and nonsense all load; a kept mark comes back with its hero', () => {
  for (const bad of [undefined, null, 7, 'x', [], { marks: 4, helped: [] }, { marks: { 'oath-01': 3, 'oath-99': { ok: 1, at: 5 }, 'oath-02': { ok: true, at: 'x' } }, helped: { 1: -4, 2: 1e99 } }]) {
    const w = world(), p = hero(w, 'a', { oath: 'oath-09', cls: 'sorcerer', regional: bad, goods: bad }); assert.deepEqual(p.regional.marks, {}); assert.deepEqual(p.goods.buy, 0); JSON.stringify(w.S.serialize(p));
  }
  const w = world(); hero(w, 'a', { oath: 'oath-09', cls: 'sorcerer', regional: { marks: { 'oath-03': { ok: false, at: 1.6e12 } }, helped: { 3: 2 } } });
  assert.equal(w.S.regional.hearts.get('oath-03').pub.stage, 'scarred');
});

test('what is running is told to those present and to late joiners, phase by phase', () => {
  const w = world(); hero(w); const ev = begin(w, 'oath-12'), [e] = activeEvents(w.S);
  assert.equal(e.phase, 'response'); assert.equal(e.name, 'The Open Hearth Vigil'); assert.deepEqual(e.done, [0, 0, 0]); assert.ok(e.until > w.S.serverTime()); assert.equal(ev.id, e.id);
});

// ------------------------------------------------------------------------------------------------ goods on the roads
test('thirty roads and sixty flows, with the canon way round for each', () => {
  const routes = canon('03_GEOGRAPHY/TRADE_ROUTES.json').records, flows = canon('14_LIFE_SKILLS_AND_ECONOMY/WORLD_RESOURCE_FLOWS.json').records;
  assert.equal(ROADS.length, 30); assert.equal(FLOWS.length, 60);
  for (const r of routes) { const k = r.id.slice(6).split('-').map((n) => `oath-${n}`), road = ROADS.find((x) => x.a === k[0] && x.b === k[1]); assert.ok(road, r.id); assert.equal(road.via, r.alternate_region_path[1].replace('region', 'oath'), r.id); assert.equal(road.name, r.name); }
  for (const f of flows) { const [a, b] = f.id.slice(5).split('-').map((n) => `oath-${n}`), x = FLOWS.find((y) => y.from === a && y.to === b); assert.ok(x, f.id); assert.equal(x.mat, `res-${Number(f.resource_id.slice(-2))}`); assert.equal(x.wanted, f.demand_class === 'RECIPE_INPUT_DEMAND', f.id); assert.equal(x.via, f.fallback_route[1].replace('region', 'oath')); }
});

test('carts keep to the road, leave and arrive, and go round when it is closed', () => {
  const f = FLOWS[0]; let seen = 0, last = null;
  for (let t = 0; t < f.slot * 2; t += 1000) { const c = cartAt(f, 0, 1.7e12 + t, []); if (!c) { last = null; continue; } seen++; if (last && last.trip === c.trip) assert.ok(Math.hypot(c.x - last.x, c.z - last.z) < 2.3); last = { ...c }; }
  assert.ok(seen > 100);
  const t0 = journey(f, 0, 1.7e12, []).left + f.slot, shut = [{ key: f.road, from: t0 - 1000, until: t0 + 1000 }];
  assert.equal(journey(f, 0, t0 + 5000, shut).round, true); assert.equal(journey(f, 0, t0 + 5000, []).round, false); assert.ok(f.slow > f.ms);
});

test('prices follow supply between 0.8 and 1.2, and a closed road is felt at the far end', () => {
  assert.equal(priceOf(0), 1.2); assert.equal(priceOf(9), .8); assert.ok(Math.abs(priceOf(1) - 1) < 1e-9);
  const w = world(), S = w.S, f = FLOWS.find((x) => x.from === 'oath-01' && x.to === 'oath-07'), mean = (S_, ms) => { let sum = 0, n = 0; for (let t = 0; t < ms; t += 20000) { S_.t += 20000; S_.tickN = 0; tickTrade(S_); sum += S_.trade.stock.get(f.n); n++; } return sum / n; };
  mean(S, f.slot * 3); const open = mean(S, f.slot * 4);
  S.closeRoad(['oath-01', 'oath-07'], S.t + 1e9); mean(S, f.slot * 2); const shut = mean(S, f.slot * 3);
  assert.ok(open > .75 && open < 1.25, `open ${open}`); assert.ok(shut < open * .6, `shut ${shut} open ${open}`); assert.ok(shut > 0, 'never empty');
  assert.ok(indexOf(S, 'oath-07', 1) > 1.1);
  for (let i = 0; i < CARTS; i++) assert.ok(journey(f, i, S.serverTime(), S.trade.closed).round);
});

test('a hero buys at the source and sells where it is wanted, a few lots a watch, for thanks and never for gain', () => {
  const w = world(), S = w.S, p = hero(w);
  for (const o of OATHS) for (const r of shelf(S, o.id)) assert.ok(r.buy > r.sell, 'no profit in one town');
  assert.ok(coins0(COIN.wanted, 1.2) <= coins0(COIN.own, .8) && COIN.passing <= COIN.wanted && COIN.home <= COIN.wanted && COIN.cart >= COIN.own, 'nowhere pays more than anywhere asks');
  const q = S.npcs.find((n) => n.oath === 'oath-09' && n.role === 'quartermaster'); at(w, p, q); p.gold = 500;
  for (let i = 0; i < 12; i++) S.onDialog(p, { npc: q.id, option: 'goods:b:9' });
  assert.equal(p.wilds.materials['res-9'], 8); const spent = 500 - p.gold; assert.ok(spent >= 8 * 5 && spent <= 8 * 7);
  const q2 = S.npcs.find((n) => n.oath === 'oath-06' && n.role === 'quartermaster'); at(w, p, q2); S.onDialog(p, { npc: q2.id, option: 'goods:s:9' });
  assert.ok(!p.wilds.materials['res-9']); assert.ok(p.gold <= 500 && p.gold > 460, `${p.gold}`); assert.equal(p.goods.kind, 1, 'and the workshop is told');
  S.onDialog(p, { npc: q2.id, option: 'goods:b:__proto__' }); S.onDialog(p, { npc: q2.id, option: 'goods:s:' });
});

test('a cart can be met on the road, and cannot be reached from anywhere else', () => {
  const w = world(), S = w.S, p = hero(w), f = FLOWS.find((x) => cartAt(x, 0, S.serverTime(), [])), c = cartAt(f, 0, S.serverTime(), []), id = `car-${f.n}-0`;
  p.gold = 100; S.onInteract(p, { id, option: 'cart:4' }); assert.equal(p.gold, 100, 'too far');
  at(w, p, c); S.onInteract(p, { id, option: 'cart:4' }); assert.equal(p.wilds.materials[f.mat], 4); assert.ok(p.gold < 100);
  p.wildsBucket = null; S.onInteract(p, { id, option: 'cart:mend' }); S.onInteract(p, { id, option: 'cart:mend' }); assert.equal(p.wilds.materials[f.mat], 5, 'one thanks a journey');
  for (const bad of ['car-99-0', 'car-1-7', 'car-', 'car-1-0x']) S.onInteract(p, { id: bad, option: 'cart:1' });
});

test('nobody stands in two places: a deputy runs the yard while the named one keeps to town', () => {
  const S = createSim({ seed: 15015, bots: 0 })._S;
  for (const def of REGIONAL_EVENTS) {
    const ev = startEvent(S, 'surge', def.oath);
    for (let i = 0; i < 20 * 200 && ev.phase !== 'response'; i++) S.tick(1 / 20);
    const names = [...S.npcs.values?.() ?? S.npcs].map((n) => n.name);
    assert.ok(ev.lead, def.name); assert.ok(!names.includes(ev.lead.name) || names.filter((n) => n === ev.lead.name).length === 1, ev.lead.name);
    assert.notEqual(ev.lead.name, def.lead); ev.until = S.t;
    for (let i = 0; i < 40; i++) S.tick(1 / 20);
  }
});

test('a restart finds every yard as it was: the jobs done, the hands that did them, the scar, the closed road and the thanks still owed', () => {
  const keep = (w) => JSON.parse(JSON.stringify(w.sim.regional())), now = (w) => () => w.S.serverTime() + 20000;
  for (const o of ['oath-03', 'oath-07', 'oath-13']) { // a judging yard, a planting one and a stage
    const a = world(), p = hero(a), ev = begin(a, o), fix = ev.jobs.find((j) => j.act === 'fix');
    at(a, p, fix.e); use(a, p, fix.e); a.run(REGIONAL.work + 300); use(a, p, ev.read[0].e);
    at(a, p, ev.read[0].e); use(a, p, ev.read[0].e); const carried = ev.jobs.find((j) => j.act === 'carry'); if (carried) { at(a, p, carried.e); use(a, p, carried.e); at(a, p, ev.post); a.run(300); }
    const token = p.token, tally = [...ev.tally], left = ev.until - a.S.t, where = ev.jobs.map((j) => ({ x: j.e.x, z: j.e.z, s: j.state }));
    const b = world({ now: now(a), regional: keep(a) }), again = b.S.world.active[0];
    assert.equal(again.phase, 'response', o); assert.deepEqual(again.tally, tally); assert.ok(Math.abs(again.until - b.S.t - left) < 2);
    again.jobs.forEach((j, i) => { assert.equal(j.state, where[i].s); assert.ok(Math.hypot(j.e.x - where[i].x, j.e.z - where[i].z) < .1, `${o} job ${i}`); }); assert.ok(again.read[0].done);
    assert.ok(again.jobs.every((j) => !j.opt || j.e.name === j.opt[0]));
    again.jobs.filter((j) => !j.opt || j.opt[2]).forEach((j) => { j.state = 'done'; }); again.tally = [99, 99, 99]; b.run(200);
    assert.ok(over(b, again)); assert.equal(b.S.regional.owed.size, 1, 'whoever helped is away');
    const c = world({ now: now(b), regional: keep(b) }); assert.equal(c.S.regional.owed.size, 1); assert.equal(c.S.regional.hearts.get(o).pub.stage, 'mended');
    const back = hero(c, 'x', { token }, { token }); if (back.token === token) { assert.ok(back.regional.helped[REGIONAL_EVENTS.find((e) => e.oath === o).n] === 1); assert.equal(c.S.regional.owed.size, 0); }
  }
  const w = world(), ev = begin(w, 'oath-01'); skip(w, ev); const key = siteOf(w.S, 'oath-01').route.join(':'); assert.equal(w.S.regional.marks.get('oath-01').ok, false);
  const r = world({ now: now(w), regional: keep(w) }); assert.equal(r.S.regional.hearts.get('oath-01').pub.stage, 'scarred'); assert.ok(r.S.ents.get('reg-1-sign'));
  assert.ok(r.S.trade.closed.some((c) => c.key === key && c.until > r.S.serverTime())); r.run(PHASE_MS.result + PHASE_MS.mend); assert.ok(!r.S.ents.get('reg-1-sign'), 'and the road opens on time');
});

test('a yard left for hours goes to its mending, and nonsense in the kept world is left out', () => {
  const w = world(); begin(w, 'oath-02'); const kept = JSON.parse(JSON.stringify(w.sim.regional()));
  const late = world({ now: () => w.S.serverTime() + 6 * 36e5, regional: kept }); assert.equal(late.S.world.active.length, 0); late.run(1100); assert.ok(!late.S.regional.after.get('oath-02')?.route, 'no road stays shut');
  for (const bad of [null, 7, 'x', [], { v: 2 }, { v: 1 }, { ...kept, active: [{ oath: '__proto__' }, { oath: 'oath-02', phase: 'response', jobs: [{ x: 'a' }], order: 3, helpers: [[1], ['k', { units: -1 }]] }], marks: { 'oath-99': {}, 'oath-01': 4 }, after: [], owed: 'no', trade: { closed: [{ key: 'x:y', from: 1, until: 2 }], stock: [1], fed: { z: 1 } } }]) {
    const b = world({ now: () => w.S.serverTime() + 1000, regional: bad }); b.run(500); assert.ok(b.S.world.active.length <= 1); assert.equal(b.S.trade.closed.length, 0);
  }
});

test('an event touches the country: won it mends the realm\'s habitat, lost it wears it, and both outlive a restart', async () => {
  const { WEAR_MAX, bandSize } = await import('../../shared/beasts.js'), { finishEvent } = await import('../../shared/sim/regional.js');
  const now = () => 1.79e12, sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now }), S = sim._S;
  for (const [oath, ok] of [['oath-02', true], ['oath-07', false]]) {
    const r = S.beasts.realms[oath]; r.h = { ...r.h, wear: 30, rest: 0, forage: 50 }; const ev = startEvent(S, 'surge', oath);
    S.world.active.splice(S.world.active.indexOf(ev), 1); finishEvent(S, ev, ok);
    assert.equal(r.h.wear, ok ? 0 : WEAR_MAX); assert.equal(r.care.pub.stage, ok ? 'well' : 'worn'); assert.equal(r.h.forage, ok ? 70 : 50);
    assert.ok(bandSize(3, r.h) >= 1 && bandSize(3, { ...r.h, forage: 0 }) >= 1, 'never to nothing');
  }
  const kept = JSON.parse(JSON.stringify(sim.lands())), T = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now, lands: { of: kept, away: 0 } })._S; // the country is saved with the animals
  for (const o of ['oath-02', 'oath-07']) assert.deepEqual(T.beasts.realms[o].h, S.beasts.realms[o].h);
  const U = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, now, lands: { of: { ...kept, 'oath-02': [1, 'x'], 'oath-07': [500, 0, 0, 0, 0] }, away: 'long' } })._S;
  assert.ok(Object.values(U.beasts.realms).every((r) => r.h.forage <= 100 && Number.isInteger(r.h.wear)));
});
