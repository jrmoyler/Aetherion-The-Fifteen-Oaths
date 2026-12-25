import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { CREATURES } from '../../shared/creatures.js';
import { heightAt, waterLevelAt, lavaAt } from '../../shared/terrain.js';
import { SWIM_DEPTH, MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { createSim } from '../../shared/sim/index.js';
import { landOk } from '../../shared/sim/world.js';
import * as sagaSystem from '../../shared/sim/saga.js';
import { QUESTS, QUEST_BY_ID, ARCS, MAIN, LOYALTY, ROADS, REVIEW_QUESTS, CHOICES, ENDINGS, siteOf, tally } from '../../shared/saga/index.js';
import { CONDITION_KEYS, test as holds, pick, variants } from '../../shared/saga/rules.js';
import { GOODS } from '../../shared/saga/goods.js';
import { CLAN } from '../../shared/saga/loyalty.js';
import { estimate } from '../../shared/saga/estimate.js';
import { validate } from '../lib/validate.js';
import { campaign } from './playCampaign.js';
import { player } from './playSaga.js';

const NPC_ROLES = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan'];
const REALMS = new Set([...OATHS.map((o) => o.id), 'own']);
const NEEDS_SITE = new Set(['scout', 'camp', 'hold', 'cast', 'rift', 'hunt']);

// ---------- data ----------
function conditions(q) {
  const out = [q.when];
  const line = (l) => { if (Array.isArray(l)) for (const e of l) if (Array.isArray(e)) out.push(e[0]); };
  line(q.offer);
  for (const s of q.steps) { out.push(s.if); line(s.line); line(s.say); line(s.ask); for (const o of Object.values(s.opts ?? {})) { out.push(o.when); line(o.say); } }
  return out.filter(Boolean);
}
function checkCondition(c, where) {
  for (const [k, v] of Object.entries(c)) {
    assert.ok(CONDITION_KEYS.includes(k), `${where}: unknown condition ${k}`);
    if (k === 'done') for (const id of [].concat(v)) assert.ok(QUEST_BY_ID[id], `${where}: no quest ${id}`);
    if (k === 'did') for (const [key, want] of Object.entries(v)) for (const o of [].concat(want)) assert.ok(CHOICES[key]?.opts[o], `${where}: no choice ${key}=${o}`);
    if (k === 'chose') assert.ok(CHOICES[v], `${where}: no choice ${v}`);
    if (k === 'standing') assert.ok(OATH_BY_ID[v[0]]);
    if (k === 'lean') assert.ok(ENDINGS.includes(v[0]));
    if (k === 'any') v.forEach((x) => checkCondition(x, where));
    if (k === 'not') checkCondition(v, where);
  }
}
const texts = (q) => [q.title, ...variants(q.offer), ...q.steps.flatMap((s) => [...variants(s.line), ...variants(s.say), ...variants(s.ask), ...Object.values(s.opts ?? {}).flatMap((o) => [o.label, o.hint, ...variants(o.say)])])].filter(Boolean);

test('every quest refers only to things that exist', () => {
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length);
  assert.deepEqual(ARCS.map((a) => a.oath), OATHS.map((o) => o.id));
  const keys = QUESTS.flatMap((q) => q.steps.filter((s) => s.do === 'choose').map((s) => s.key));
  assert.equal(new Set(keys).size, keys.length, 'a choice is recorded under one key only');
  for (const q of QUESTS) {
    assert.ok(NPC_ROLES.includes(q.giver), q.id);
    assert.ok(REALMS.has(q.realm), q.id);
    assert.ok(q.steps.length && q.lvl >= 1 && q.lvl <= 30 && q.xp > 0, q.id);
    for (const id of [].concat(q.after ?? [])) assert.ok(QUEST_BY_ID[id], `${q.id} follows ${id}`);
    for (const c of conditions(q)) checkCondition(c, q.id);
    for (const s of q.steps) {
      if (s.realm) assert.ok(REALMS.has(s.realm), q.id);
      if (s.npc) assert.ok(NPC_ROLES.includes(s.npc), `${q.id}: ${s.npc}`);
      if (NEEDS_SITE.has(s.do)) for (const o of OATHS) assert.ok(siteOf(q, s.site, o.id)?.name, `${q.id}: ${s.site}`);
      if (s.what && s.what !== 'any') assert.ok(CREATURES.some((c) => c.role === s.what), q.id);
      if (s.mob) assert.ok(CREATURES.some((c) => c.id === s.mob), q.id);
      for (const m of Object.keys(s.need ?? {})) assert.ok(GOODS[m], `${q.id}: ${m}`);
      if (s.do === 'choose') {
        const open = Object.values(s.opts).filter((o) => !o.when);
        assert.ok(open.length >= 2 && Object.keys(s.opts).length <= 6, `${q.id}: ${s.key}`);
        for (const [o, v] of Object.entries(s.opts)) {
          assert.ok(`sg:${q.id}:${o}`.length <= 32);
          assert.ok(v.label.length <= 60, v.label);
          assert.ok(v.hint, `${s.key}.${o}`);
          assert.ok(validate({ t: 'interact', id: 'n-oath-01-oathkeeper', option: `sg:${q.id}:${o}` })?.option);
          if (v.back) assert.ok(q.steps.some((x) => x.key === v.back));
          if (typeof v.d === 'object') for (const oath of Object.keys(v.d)) assert.ok(OATH_BY_ID[oath]);
        }
      }
    }
  }
});

test('materials carry the ids and names of the crafting tables once those are present', async (t) => {
  const file = new URL('../../shared/crafting.js', import.meta.url);
  if (!existsSync(file)) return t.diagnostic('shared/crafting.js is not in this tree yet');
  const { MATERIALS } = await import(file.href);
  for (const [id, name] of Object.entries(GOODS)) assert.equal(MATERIALS[id]?.name, name, id);
});

test('the text keeps its voice: no dashes, no stray tokens, nothing said twice', () => {
  const seen = new Map();
  for (const q of QUESTS) for (const s of texts(q)) {
    assert.doesNotMatch(s, /[\u2013\u2014]|undefined|\s{2}/, `${q.id}: ${s}`);
    for (const [, k] of s.matchAll(/\{(\w+)\}/g)) assert.ok(['fear', 'habit'].includes(k), `${q.id}: ${k}`);
    if (s.length > 60 && !q.review) { assert.ok(!seen.has(s), `${q.id} repeats ${seen.get(s)}: ${s}`); seen.set(s, q.id); }
  }
  assert.deepEqual(Object.keys(CLAN), OATHS.map((o) => o.id));
});

test('every arc has a dilemma, an aftermath and at least three quests that answer to the past', () => {
  for (const a of ARCS) {
    const answers = a.quests.filter((q) => conditions(q).some(function past(c) { return !!(c.did || c.standing || c.rank || c.any?.some(past) || (c.not && past(c.not))); }));
    assert.ok(answers.length >= 3, `${a.id}: ${answers.length}`);
    assert.ok(a.quests.length >= 6);
    const settle = a.quests.flatMap((q) => q.steps).find((s) => s.key === `set-${a.oath.slice(5)}`);
    assert.deepEqual(Object.values(settle.opts).map((o) => o.lean).sort(), [...ENDINGS].sort(), a.id);
    const last = a.quests.at(-1);
    assert.ok(!last.steps.some((s) => s.do === 'choose'), `${a.id} ends on its aftermath`);
  }
});

// ---------- choice graph ----------
/** Play every combination of choices through a set of quests. Order within a step of the graph does not matter, so states are merged by record. */
function explore(quests, base, atEnd) {
  const seen = new Set(), stack = [{ done: [], choices: {} }];
  let ends = 0;
  while (stack.length) {
    const st = stack.pop(), key = `${[...st.done].sort()}|${JSON.stringify(Object.entries(st.choices).sort())}`;
    if (seen.has(key)) continue;
    seen.add(key);
    assert.ok(seen.size < 60000, 'The graph has run away');
    const done = new Set([...st.done, ...(base.had ?? [])]), t = tally(st.choices);
    const ctx = { lvl: 30, oath: 'oath-01', done: (q) => done.has(q), choices: st.choices, standing: () => 0, rank: 3, suspicion: 0, foreign: 0, accords: 0, ward: null, finished: true, ...t, settled: 15, ...base };
    const q = quests.find((x) => !done.has(x.id) && [].concat(x.after ?? []).every(ctx.done) && holds(x.when, ctx));
    if (!q) { ends++; atEnd(done, st.choices); continue; }
    assert.ok(pick(q.offer, ctx), q.id);
    // one quest: branch over each of its decisions
    let states = [st.choices];
    for (const s of q.steps) {
      if (s.do !== 'choose') { for (const c of states) { const cx = { ...ctx, choices: c }; if (holds(s.if, cx)) assert.ok(pick(s.say, cx), `${q.id} falls silent`); } continue; }
      states = states.flatMap((c) => {
        const cx = { ...ctx, choices: c }, open = Object.entries(s.opts).filter(([, o]) => holds(o.when, cx));
        assert.ok(open.length >= 2 && pick(s.ask, cx), `${q.id}: ${s.key}`);
        return open.filter(([, o]) => !o.back).map(([k, o]) => { assert.ok(pick(o.say, cx)); return { ...c, [s.key]: k }; });
      });
    }
    for (const c of states) stack.push({ done: [...st.done, q.id], choices: c });
  }
  return ends;
}

const STANDINGS = [{}, { standing: () => -100, rank: 0, suspicion: 100 }, { standing: () => 100, rank: 7, foreign: 4, accords: 3 }];
test('no choice, standing or rank leads an arc into a dead end', () => {
  for (const a of ARCS) for (const base of STANDINGS) {
    const settle = `set-${a.oath.slice(5)}`, last = a.quests.at(-1).id;
    const outcomes = new Set();
    const ends = explore(a.quests, base, (done, choices) => { assert.ok(done.has(last), `${a.id} stops after ${[...done].at(-1)}`); outcomes.add(choices[settle]); });
    assert.ok(ends >= 6, `${a.id} has ${ends} outcomes`);
    assert.equal(outcomes.size, 3);
  }
});

test('no choice breaks a road, and every road carries its choice to its last page', () => {
  assert.equal(ROADS.length, 15);
  for (const r of ROADS) {
    assert.ok(new Set(r.quests.flatMap((q) => [q.realm, ...q.steps.map((s) => s.realm).filter(Boolean)])).size >= 2, `${r.id} never leaves home`);
    for (const q of r.quests) for (const s of q.steps) assert.ok(REALMS.has(s.realm), `${q.id}: ${s.do}`);
    const key = r.quests.flatMap((q) => q.steps).find((s) => s.do === 'choose').key;
    const later = r.quests.slice(r.quests.findIndex((q) => q.steps.some((s) => s.key === key)) + 1);
    assert.ok(later.flatMap(conditions).filter((c) => c.did?.[key]).length >= 2, `${r.id} forgets`);
    for (const base of STANDINGS) assert.equal(explore(r.quests, { ...base, had: [].concat(r.after) }, (done) => assert.equal(done.size, r.quests.length + [].concat(r.after).length)), 2);
  }
});

test('every road through Acts II to IV reaches every ending, whatever the player\'s standing', () => {
  for (const base of STANDINGS) {
    const endings = new Set(), seized = new Set();
    explore(MAIN, { ...base, ward: 'relief' }, (done, choices) => {
      assert.ok(done.has('m4-5'));
      assert.equal(done.has('m3-4a'), choices['m-offer'] === 'accept' && choices['m-window'] === 'secret', 'only a broken promise is answered');
      endings.add(choices['m-ending']); seized.add(done.has('m3-4a'));
    });
    assert.equal(endings.size, 3); assert.equal(seized.size, 2);
  }
});

test('the clan thread opens on what a player has done, and closes for every answer', () => {
  const last = (base) => { const all = []; explore(LOYALTY, base, (done) => all.push(done)); return all; };
  for (const d of last({})) assert.ok(d.has('loy-7') && !d.has('loy-2') && !d.has('loy-6'));
  for (const d of last({ suspicion: 90, rank: 0 })) assert.ok(d.has('loy-2') && d.has('loy-6') && d.has('loy-7') && ['a', 'b', 'c'].some((x) => d.has(`loy-3${x}`)));
  for (const d of last({ foreign: 2, rank: 6, accords: 1 })) assert.ok(d.has('loy-2') && d.has('loy-4') && d.has('loy-5'));
});

test('main story quests ask for no level, rank or standing', () => {
  const gated = (c) => !!c && (c.lvl || c.rank || c.standing || c.suspicion || c.foreign || c.accords || c.any?.some(gated) || gated(c.not));
  for (const q of [...MAIN, ...REVIEW_QUESTS]) assert.ok(!gated(q.when), q.id);
  assert.equal(REVIEW_QUESTS.length, 15);
});

// ---------- the ground ----------
test('every named place is dry, open, quiet and can be walked to from its shrine', () => {
  const CELL = 6, reach = new Map();
  /** Flood outward from a sanctuary over ground a player can walk: no deep water, no molten rock, no slope past the controller's limit. */
  const flood = (oath) => {
    if (reach.has(oath)) return reach.get(oath);
    const [cx, cz] = OATH_BY_ID[oath].center, seen = new Set(['0,0']), h = new Map(), queue = [[0, 0]];
    const height = (i, j) => { const k = `${i},${j}`; if (!h.has(k)) { const x = cx + i * CELL, z = cz + j * CELL, y = heightAt(x, z); h.set(k, waterLevelAt(x, z) - y > SWIM_DEPTH || lavaAt(x, z) > MOLTEN_THRESHOLD ? null : y); } return h.get(k); };
    while (queue.length) {
      const [i, j] = queue.pop(), y = height(i, j);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = i + a, v = j + b, k = `${u},${v}`;
        if (seen.has(k) || Math.hypot(u, v) * CELL > 640) continue;
        const n = height(u, v);
        if (n == null || Math.abs(n - y) > CELL * Math.tan(44 * Math.PI / 180)) continue;
        seen.add(k); queue.push([u, v]);
      }
    }
    reach.set(oath, (x, z) => { for (const i of [0, 1]) for (const j of [0, 1]) if (seen.has(`${Math.floor((x - cx) / CELL) + i},${Math.floor((z - cz) / CELL) + j}`)) return true; return false; });
    return reach.get(oath);
  };
  for (const options of [{ seed: 15015, campaign: true }, { seed: 7, campaign: false }]) {
    const S = createSim({ ...options, bots: 0 })._S;
    assert.equal(S.sagaSites.size, ARCS.reduce((n, a) => n + Object.keys(a.sites).length, 0) + 8 + 30);
    for (const [key, s] of S.sagaSites) {
      assert.ok(landOk(s.x, s.z) != null, `${key} is wet or steep`);
      assert.equal(S.regionOf(s.x, s.z), s.oath, key);
      assert.ok(Math.min(...S.camps.map((c) => Math.hypot(c.x - s.x, c.z - s.z))) >= 60, `${key} lies in a creature camp`);
      assert.ok(Math.min(...S.lairs.map((c) => Math.hypot(c.x - s.x, c.z - s.z))) >= 110, `${key} lies in a lair`);
      assert.ok(flood(s.oath)(s.x, s.z), `${key} cannot be reached`);
    }
  }
});

test('every waypoint of every step points at a real place for every Oath', () => {
  const sim = createSim({ seed: 15015, campaign: true, bots: 0 }), S = sim._S;
  sim.addPlayer('a', { name: 'A', oath: 'oath-03', cls: 'ninja' });
  const p = S.players.get('a');
  for (const q of QUESTS) for (let i = 0; i < q.steps.length; i++) {
    sagaSystem.join(S, p, { saga: { active: { [q.id]: { step: i } } } });
    for (let t = 0; t < 21; t++) sagaSystem.tick(Object.assign(S, { tickN: t }));
    const a = sagaSystem.view(p, S).active.find((x) => x.id === q.id);
    if (!a || a.step !== i) continue; // a wait that was already met
    assert.ok(a.objective && Number.isFinite(a.waypoint?.x) && Number.isFinite(a.waypoint?.z), `${q.id} step ${i}`);
    assert.ok(a.need >= 1 && a.progress <= a.need);
  }
});

// ---------- the live simulation ----------
const world = (options = {}) => {
  const sim = createSim({ seed: 15015, campaign: true, bots: 0, rifts: false, ...options }), S = sim._S;
  const add = (id, oath = 'oath-09', saved) => { sim.addPlayer(id, { name: id, oath, cls: 'ninja', token: saved?.token }, saved); return S.players.get(id); };
  const run = (n) => { const out = []; for (let i = 0; i < n; i++) out.push(...sim.tick(1 / 20)); return out; };
  const npc = (oath, role) => S.ents.get(`n-${oath}-${role}`);
  const stand = (p, at) => { p.x = at.x; p.z = at.z; p.y = S.groundY(at.x, at.z); };
  return { sim, S, add, run, npc, stand };
};

test('campaign conversation keeps first claim on its witnesses', () => {
  const { sim, S, add, run, npc, stand } = world();
  const p = add('a');
  p.lvl = 6; run(21);
  assert.ok(sagaSystem.view(p, S).available.some((x) => x.id === 'dawn-1'));
  const n = npc('oath-09', 'chronicler');
  stand(p, n);
  sim.handle('a', { t: 'interact', id: n.id });
  const e = run(1).map((o) => o.msg?.e).find((x) => x?.type === 'npc');
  assert.ok(!e.options.some((o) => o.id.startsWith('sg:')), 'the opening is not interrupted');
});

test('party members nearby share scouting, keeping and casting; decisions stay personal', () => {
  const { sim, S, add, run, npc, stand } = world();
  const a = add('a'), b = add('b'), far = add('far');
  for (const p of [a, b, far]) p.lvl = 6;
  run(21);
  const site = S.sagaSites.get('oath-09:ward');
  for (const p of [a, b, far]) sim.handle(p.id, { t: 'saga', op: 'accept', id: 'dawn-1' });
  sim.handle('a', { t: 'party', op: 'invite', target: 'b' }); run(1);
  sim.handle('b', { t: 'party', op: 'accept', from: 'a' }); run(1);
  assert.ok(a.party && a.party === b.party, 'the party formed');
  stand(a, site); stand(b, { x: site.x + 60, z: site.z }); run(6);
  assert.equal(a.saga.active.get('dawn-1').step, 1);
  assert.equal(b.saga.active.get('dawn-1').step, 1, 'a friend sixty metres off has seen it too');
  assert.equal(far.saga.active.get('dawn-1').step, 0);
  // decisions
  for (const p of [a, b]) sagaSystem.join(S, p, { saga: { done: ['dawn-1'], active: { 'dawn-3': { step: 2 } } } });
  const n = npc('oath-09', 'quartermaster');
  stand(a, n); stand(b, n);
  sim.handle('a', { t: 'saga', op: 'choose', id: 'dawn-3', option: 'hang' }); run(1);
  assert.equal(a.saga.choices['dawn-lamp'], 'hang');
  assert.equal(b.saga.choices['dawn-lamp'], undefined);
  assert.ok(b.saga.active.has('dawn-3'));
});

test('a decision needs its listener, an honest option, and reports standing as a story deed', () => {
  const { sim, S, add, run, npc, stand } = world();
  const p = add('a'), deeds = [];
  p.lvl = 10;
  const deed = S.deed; S.deed = function (q, d) { deeds.push(d); return deed.call(this, q, d); };
  sagaSystem.join(S, p, { saga: { active: { 'fault-3': { step: 2 } } } });
  const said = () => run(1).filter((o) => o.to === 'a').map((o) => JSON.stringify(o.msg)).join();
  sim.handle('a', { t: 'saga', op: 'choose', id: 'fault-3', option: 'tell' });
  assert.match(said(), /face to face/);
  stand(p, npc('oath-05', 'trainer'));
  sim.handle('a', { t: 'saga', op: 'choose', id: 'fault-3', option: 'constructor' });
  assert.match(said(), /not one of the choices/);
  run(21);
  assert.equal(sagaSystem.view(p, S).active[0].choice.options.length, 2);
  sim.handle('a', { t: 'saga', op: 'choose', id: 'fault-3', option: 'tell' }); run(1);
  assert.deepEqual(deeds, [{ kind: 'story', oath: 'oath-05', detail: { delta: 4, quest: 'fault-3', choice: 'fault-rule', option: 'tell' } }]);
  assert.ok(p.saga.done.has('fault-3'));
  run(21);
  const offers = sagaSystem.view(p, S).available.map((x) => x.id);
  assert.ok(!offers.includes('fault-4b'), 'the road not taken is closed');
  assert.match((sim.handle('a', { t: 'saga', op: 'accept', id: 'fault-4b' }), said()), /Nobody has asked/);
  for (const m of [{ op: 'accept', id: '__proto__' }, { op: 'track', id: 'fault-1' }, { op: 'fly', id: 'fault-1' }, {}]) { sim.handle('a', { t: 'saga', ...m }); assert.ok(said().length > 2, 'never silent'); }
});

test('thinking again before the last word leaves nothing decided', () => {
  const { sim, S, add, run, npc, stand } = world();
  const p = add('a');
  sagaSystem.join(S, p, { saga: { active: { 'm4-3': { step: 0 } } } });
  stand(p, npc('oath-09', 'oathkeeper'));
  const pickIt = (option) => { sim.handle('a', { t: 'saga', op: 'choose', id: 'm4-3', option }); run(1); };
  pickIt('dominion'); pickIt('back');
  assert.equal(p.saga.choices['m-ending'], undefined);
  assert.equal(p.saga.ending, null);
  pickIt('liberation'); pickIt('sure');
  assert.equal(p.saga.choices['m-ending'], 'liberation');
  assert.ok(p.saga.done.has('m4-3'));
});

test('the journal survives a save, and rubbish in a save does no harm', () => {
  const { sim, S, add, run } = world();
  const p = add('a');
  p.lvl = 12;
  const saga = { done: ['kiln-1', 'kiln-2'], active: { 'kiln-3': { step: 1, n: 12, got: {} }, 'kiln-5': { step: 0, n: 0, got: { hide: 2 } } }, choices: { 'dawn-lamp': 'none' }, ending: null, tracked: 'kiln-5', favor: { 'oath-01': 9 } };
  sagaSystem.join(S, p, { saga });
  run(3);
  const saved = JSON.parse(JSON.stringify(sim.removePlayer('a')));
  assert.deepEqual(saved.saga, saga);
  const again = add('a', 'oath-09', saved);
  assert.deepEqual(JSON.parse(JSON.stringify(sagaSystem.save(again))), saga);
  sim.removePlayer('a');
  const junk = [null, 7, 'x', [], { done: 5, active: [], choices: 'no' }, { done: [{}, 'nope', '__proto__'], active: { 'kiln-1': null, __proto__: { step: 1 }, nope: { step: 2 }, 'kiln-2': { step: 99, n: 1e9, got: { gold: 5, ore: -2, timber: 1e9 } }, 'kiln-3': { step: 1.5, n: NaN, got: [] } }, choices: { 'dawn-lamp': 'constructor', toString: 'x', 'm-ending': 3 }, ending: 'victory', tracked: {}, favor: { 'oath-01': 1e9, 'oath-02': 'x' } }];
  for (const saga of junk) {
    const q = add('j', 'oath-04', { ...saved, saga });
    q.lvl = 12; run(41);
    const v = sagaSystem.view(q, S);
    assert.deepEqual(v.choices, {}); assert.equal(v.ending, null); assert.equal(v.tracked, null);
    for (const a of v.active) assert.ok(a.need >= a.progress && a.waypoint);
    assert.deepEqual(JSON.parse(JSON.stringify(sagaSystem.save(q))), JSON.parse(JSON.stringify(sim.removePlayer('j'))).saga);
  }
});

test('creatures the story brings are cleared away once nobody is there', () => {
  const { S, add, run, stand } = world();
  const p = add('a');
  p.lvl = 10; p.invuln = true;
  sagaSystem.join(S, p, { saga: { active: { 'fault-4a': { step: 0 } } } });
  stand(p, S.sagaSites.get('oath-05:steps')); run(10);
  assert.equal(S.mobs.filter((m) => m.saga).length, 2);
  stand(p, S.sanctuaries[8].spawn); run(20 * 60);
  assert.equal(S.mobs.filter((m) => m.saga).length, 0);
  assert.equal(S.sagaScenes.size, 0);
});

// ---------- played ----------
test('a new hero walks the main story to an ending, with two realms settled the long way', { timeout: 480000 }, () => {
  const hello = { name: 'Traveler', oath: 'oath-09', cls: 'sorcerer' };
  const { saved } = campaign(hello.oath, hello.cls, 'relief', { checkpointAtEnd: true });
  const decide = { 'm-offer': 'accept', 'm-window': 'secret', 'm-ending': 'liberation', 'm-sure': ['back', 'sure'], 'dawn-lamp': 'none', 'fault-rule': 'survey' };
  const bot = player(hello, { saved, decide });
  bot.send({ t: 'interact', id: 'n-oath-09-oathkeeper' });
  for (let i = 0; i < 30; i++) bot.tick();
  const open = (f) => bot.saga().available.map((x) => QUEST_BY_ID[x.id]).filter(f);
  const arcs = (q) => q.arc === 'dawn' || q.arc === 'fault';
  const here = () => bot.S.regionOf(bot.p.x, bot.p.z);
  // A realm is settled by its arc in two cases, and by the short review in the rest.
  const settleNext = () => {
    const next = open(arcs)[0] ?? open((q) => q.review && !['oath-09', 'oath-05'].includes(q.realm)).sort((a, b) => (b.realm === here()) - (a.realm === here()))[0];
    assert.ok(next, 'someone still has a question to be answered');
    bot.play(next.id);
  };
  while (open(arcs).length) bot.play(open(arcs)[0].id);
  for (let q; (q = open((x) => x.act)[0]);) bot.play(q.id, settleNext);
  const v = bot.saga();
  assert.equal(v.ending, 'liberation'); assert.equal(v.act, 5);
  for (const id of ['dawn-8', 'fault-8', 'm3-4a', 'm4-4l', 'm4-5']) assert.ok(v.done.includes(id), id);
  assert.equal(v.choices['m-sure'], 'sure');
  assert.equal(bot.p.violations, 0);
});

test('one telling of the story is over twenty hours of play, and carries a hero to the last levels', (t) => {
  const e = estimate();
  t.diagnostic(e.report);
  assert.ok(e.hours > 20, e.report);
  assert.ok(e.level >= 29, e.report);
});
