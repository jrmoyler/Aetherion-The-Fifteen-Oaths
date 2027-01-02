import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OATHS, OATH_BY_ID, xpForLevel, wildXp, WILD_XP } from '../../shared/oaths.js';
import { CREATURE_BY_ID, CREATURES } from '../../shared/creatures.js';
import { heightAt, waterLevelAt, lavaAt } from '../../shared/terrain.js';
import { SWIM_DEPTH, MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { createSim } from '../../shared/sim/index.js';
import { hostile } from '../../shared/sim/combat.js';
import { landOk } from '../../shared/sim/world.js';
import { makeGear, makeConsumable } from '../../shared/sim/items.js';
import { makeRng } from '../../shared/sim/util.js';
import { openRift, findRiftSpot } from '../../shared/sim/rifts.js';
import * as sagaSystem from '../../shared/sim/saga.js';
import { QUESTS, QUEST_BY_ID, ARCS, MAIN, LOYALTY, ROADS, COMPANY, BETWEEN, VOWS, REVIEW_QUESTS, CHOICES, ENDINGS, siteOf, tally } from '../../shared/saga/index.js';
import { CONDITION_KEYS, test as holds, pick, variants, reward } from '../../shared/saga/rules.js';
import { GOODS } from '../../shared/saga/goods.js';
import { CLAN } from '../../shared/saga/loyalty.js';
import { estimate } from '../../shared/saga/estimate.js';
import { validate } from '../lib/validate.js';
import { campaign } from './playCampaign.js';
import { player } from './playSaga.js';

const NPC_ROLES = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan', 'wayfarer', 'handler'];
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
      if (s.mob) assert.ok(CREATURE_BY_ID[s.mob], q.id);
      if (s.do === 'check') {
        assert.equal(Object.values(s.opts).filter((o) => o.right).length, 1, `${q.id}: one reading holds`);
        for (const [o, v] of Object.entries(s.opts)) { assert.ok(v.label.length <= 60 && v.hint && v.say, v.label); assert.ok(validate({ t: 'interact', id: 'n-oath-01-oathkeeper', option: `sg:${q.id}:${o}` })?.option); }
      }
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
      if (s.do !== 'choose') { for (const c of states) { const cx = { ...ctx, choices: c }; if (holds(s.if, cx)) assert.ok(pick(s.do === 'check' ? s.ask : s.say, cx), `${q.id} falls silent`); } continue; }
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

test('the company of the road: every choice is answered for later, and none closes what it opens', () => {
  assert.deepEqual(COMPANY.map((c) => c.quests.length), [2, 2, 3, 2]);
  for (const c of COMPANY) {
    const had = [].concat(...c.quests.map((q) => q.after ?? [])).filter((id) => !c.quests.some((q) => q.id === id));
    const keys = c.quests.flatMap((q) => q.steps).filter((s) => s.do === 'choose').map((s) => s.key), all = QUESTS.flatMap(conditions);
    for (const k of keys) assert.ok(all.some((x) => x.did?.[k]), `${k} is forgotten`);
    for (const base of STANDINGS) assert.equal(explore(c.quests, { ...base, had }, (done) => assert.equal(done.size, c.quests.length + new Set(had).size)), 2 ** keys.length);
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

test('all 287 quests have a reachable offer and their dependencies are acyclic', () => {
  assert.equal(QUESTS.length, 287); // 253, nine of the company, two last fights, fifteen vows and eight errands between realms
  const visited = new Set(), visiting = new Set();
  function visit(id) {
    if (visited.has(id)) return;
    assert.ok(!visiting.has(id), 'cycle through ' + id);
    visiting.add(id);
    const q = QUEST_BY_ID[id];
    const check = c => {
      if (!c) return;
      for (const dep of [].concat(c.done ?? [])) visit(dep);
      for (const key of Object.keys(c.did ?? {})) visit(CHOICES[key].quest);
      if (c.chose) visit(CHOICES[c.chose].quest);
      c.any?.forEach(check);
      check(c.not);
    };
    for (const dep of [].concat(q.after ?? [])) visit(dep);
    check(q.when);
    visiting.delete(id);
    visited.add(id);
  }
  for (const q of QUESTS) visit(q.id);
  const reached = new Set();
  const record = done => done.forEach(id => reached.add(id));
  for (const a of ARCS) for (const base of STANDINGS) explore(a.quests, base, record);
  for (const r of ROADS) {
    for (const prerequisite of [].concat(r.after)) assert.ok(reached.has(prerequisite), prerequisite);
    explore(r.quests, { had: [].concat(r.after) }, record);
  }
  for (const c of COMPANY) explore(c.quests, { had: ['graft-1', 'storm-1', 'm3-5'] }, record);
  for (const b of BETWEEN) {
    for (const prerequisite of [].concat(b.after)) assert.ok(reached.has(prerequisite), prerequisite);
    explore(b.quests, { had: [].concat(b.after) }, record);
  }
  for (const q of VOWS) explore([q], { oath: q.realm }, record);
  for (const base of STANDINGS) {
    explore(LOYALTY, base, record);
    explore(MAIN, base, record);
  }
  for (const q of REVIEW_QUESTS) explore([q], { had: ['m2-1'] }, record);
  assert.deepEqual(QUESTS.filter(q => !reached.has(q.id)).map(q => q.id), []);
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

test('party members nearby share scouting; decisions stay personal', () => {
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

test('kills, techniques and stands are shared by a party on the same step', () => {
  const { sim, S, add, run, stand } = world();
  const a = add('a'), b = add('b'), c = add('c');
  const put = (p, at) => { stand(p, at); S.grid.move(p); S.pgrid.move(p); };
  const at = (p, q) => p.saga.active.get(q);
  for (const p of [a, b, c]) { p.lvl = 12; p.invuln = true; p.invulnUntil = 1e15; }
  run(2);
  sim.handle('a', { t: 'party', op: 'invite', target: 'b' }); run(1);
  sim.handle('b', { t: 'party', op: 'accept', from: 'a' }); run(1);
  assert.ok(a.party && a.party === b.party && !c.party);
  const on = (q, step) => { for (const p of [a, b, c]) sagaSystem.join(S, p, { saga: { active: { [q]: { step } } } }); };
  // kill: one blow by a, counted for a and for b who stands off; not for the stranger beside them
  on('kiln-1', 1);
  const den = S.camps.find((x) => x.oath === 'oath-01' && !x.storyEncounter && x.mobs.some((m) => m.alive)), prey = den.mobs.find((m) => m.alive);
  put(a, prey); put(b, { x: prey.x + 40, z: prey.z }); put(c, { x: prey.x + 5, z: prey.z });
  S.kill(prey, a);
  assert.deepEqual([a, b, c].map((p) => at(p, 'kiln-1').n), [1, 1, 0]);
  // hunt: a creature the story brought belongs to the step, whichever of the two brings it down
  on('fault-4a', 0);
  const steps = S.sagaSites.get('oath-05:steps');
  put(a, steps); put(b, { x: steps.x + 40, z: steps.z }); put(c, S.sanctuaries[8].spawn); run(10);
  S.kill(S.mobs.find((m) => m.saga && m.alive), b);
  assert.deepEqual([a, b, c].map((p) => at(p, 'fault-4a').n), [1, 1, 0]);
  // cast: one technique shown, both have shown it
  on('m2-2', 0);
  const ridge = S.sagaSites.get('main:ridge');
  put(a, ridge); put(b, { x: ridge.x + 40, z: ridge.z }); run(1);
  sim.handle('a', { t: 'cast', slot: 1, aim: { x: a.x + 5, y: a.y, z: a.z }, dir: { x: 1, z: 0 } }); run(60);
  assert.deepEqual([a, b, c].map((p) => at(p, 'm2-2').n), [1, 1, 0]);
  // hold: a stand is kept by those standing in it. Company does not hurry it, and nobody keeps it from down the road.
  on('m2-3a', 0);
  const copy = S.sagaSites.get('main:copy');
  put(a, copy); put(b, { x: copy.x + 10, z: copy.z }); run(20 * 20);
  assert.ok(Math.abs(at(a, 'm2-3a').n - 20) <= 1, `${at(a, 'm2-3a').n}`);
  assert.equal(at(a, 'm2-3a').n, at(b, 'm2-3a').n);
  put(b, { x: copy.x + 60, z: copy.z });
  const kept = at(b, 'm2-3a').n; run(20 * 5);
  assert.equal(at(b, 'm2-3a').n, kept); assert.ok(at(a, 'm2-3a').n > kept + 4);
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

test('a saved rift requires a local clear, not a change in lifetime totals', () => {
  const { S, add, run } = world({ rifts: true, riftFirstMs: 1e12 });
  const p = add('a', 'oath-09', { token: 'r'.repeat(24), oath: 'oath-09', cls: 'ninja', lvl: 10, riftClears: 4, saga: { active: { 'm2-2': { step: 1 } } } });
  run(10);
  assert.equal(p.saga.active.get('m2-2').step, 1);
  p.riftClears++; run(10);
  const { x, z } = S.sagaSites.get('main:ridge');
  S.deed(p, { kind: 'riftClear', x: x + 151, z });
  assert.equal(p.saga.active.get('m2-2').step, 1);
  S.deed(p, { kind: 'riftClear', x, z });
  assert.equal(p.saga.active.get('m2-2').step, 2);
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
test('two companies at the same saga boss see and scale only their own fight', () => {
  const { sim, S, add, run } = world({ campaign: 'shared' });
  const q = QUEST_BY_ID['dawn-6'], step = q.steps.findIndex(s => s.what === 'boss');
  const site = S.sagaSites.get(siteOf(q, q.steps[step].site, 'oath-09').key);
  const [a, b, c] = ['a', 'b', 'c'].map(id => add(id, 'oath-09', {
    oath: 'oath-09', cls: 'ninja', lvl: 10, saga: { active: { [q.id]: { step } } },
  }));
  sim.handle('a', { t: 'party', op: 'invite', target: 'b' });
  sim.handle('b', { t: 'party', op: 'accept', from: 'a' });
  assert.ok(a.party && a.party === b.party);
  for (const p of [a, b, c]) S.place(p, site.x + 30, site.z, 'test');
  run(12);
  const bosses = S.mobs.filter(m => m.saga && m.role === 'boss');
  assert.equal(bosses.length, 2);
  const pair = bosses.find(m => hostile(m, a)), solo = bosses.find(m => hostile(m, c));
  assert.ok(pair && solo && pair !== solo);
  assert.ok(Math.abs(pair.mhp - 1.5 * solo.mhp) <= 1);
  for (const p of [a, b, c]) {
    assert.equal(p.known.has(pair), p !== c);
    assert.equal(p.known.has(solo), p === c);
    assert.equal(hostile(p, solo), p === c);
    assert.equal(hostile(pair, p), p !== c);
  }
  S.ev({ type: 'cast', src: a.id, target: pair.id }, site.x, site.z);
  const viewers = run(2).filter(o => o.msg.e?.target === pair.id).map(o => o.to);
  assert.deepEqual(viewers.sort(), ['a', 'b']);
});

test('company does not multiply time at camp, and partial progress survives JSON', () => {
  const { sim, S, add, run } = world({ campaign: 'shared' });
  const q = QUEST_BY_ID['m4-2'], step = q.steps.findIndex(s => s.do === 'camp');
  const site = S.sagaSites.get('main:chamber');
  const [a, b] = ['a', 'b'].map(id => add(id, 'oath-09', {
    oath: 'oath-09', cls: 'ninja', lvl: 20, saga: { active: { [q.id]: { step, n: 2.25, ease: 4 } } },
  }));
  sim.handle('a', { t: 'party', op: 'invite', target: 'b' });
  sim.handle('b', { t: 'party', op: 'accept', from: 'a' });
  assert.ok(a.party && a.party === b.party);
  for (const p of [a, b]) S.place(p, site.x, site.z, 'test');
  run(20);
  for (const p of [a, b]) assert.equal(p.saga.active.get(q.id).n, 3.25);
  const copy = JSON.parse(JSON.stringify(sim.removePlayer(a.id)));
  const restored = add('again', 'oath-09', copy).saga.active.get(q.id);
  assert.equal(restored.n, 3.25);
  assert.equal(restored.ease, 4);
});

test('a confirmed decision is saved on the next tick and detaches from later edits', () => {
  const saves = [];
  const { sim, add, run, stand, npc } = world({ persistence: { save: (_, data) => saves.push(data) } });
  const p = add('a', 'oath-09', { oath: 'oath-09', cls: 'ninja', lvl: 24,
    saga: { active: { 'm4-3': { step: 0 } } } });
  stand(p, npc('oath-09', 'oathkeeper'));
  const pick = option => { sim.handle('a', { t: 'saga', op: 'choose', id: 'm4-3', option }); run(1); };
  pick('dominion');
  const provisional = saves.at(-1);
  pick('back');
  assert.equal(provisional.saga.choices['m-ending'], 'dominion');
  assert.equal(saves.at(-1).saga.choices['m-ending'], undefined);
  pick('restoration'); pick('sure');
  assert.ok(saves.at(-1).saga.done.includes('m4-3'));
  assert.equal(saves.at(-1).saga.choices['m-ending'], 'restoration');
});

// One hero, three sittings: each picks up the save the last one left, as a player would.
const HERO = { name: 'Traveler', oath: 'oath-09', cls: 'sorcerer' };
const DECIDE = { 'm-offer': 'accept', 'm-window': 'secret', 'm-ending': 'liberation', 'm-sure': ['back', 'sure'], 'dawn-lamp': 'none', 'fault-rule': 'survey' };
const twoArcs = (q) => q.arc === 'dawn' || q.arc === 'fault';
let told = null;
function sitting(until) {
  assert.ok(told, 'the sitting before this one was finished');
  const bot = player(HERO, { saved: told, decide: DECIDE });
  const open = (f) => bot.saga().available.map((x) => QUEST_BY_ID[x.id]).filter(f);
  const here = () => bot.S.regionOf(bot.p.x, bot.p.z);
  // A realm is settled by its arc in two cases, and by the short review in the rest.
  const settleNext = () => {
    const next = open(twoArcs)[0] ?? open((q) => q.review && !['oath-09', 'oath-05'].includes(q.realm)).sort((a, b) => (b.realm === here()) - (a.realm === here()))[0];
    assert.ok(next, 'someone still has a question to be answered');
    bot.play(next.id);
  };
  for (let q; (q = until(open));) bot.play(q.id, settleNext);
  assert.equal(bot.p.violations, 0);
  // Played with ordinary care, nothing on the main road is a wall for one person.
  assert.ok(bot.log.deaths <= 3, `${bot.log.deaths} deaths: ${JSON.stringify(bot.log.falls)}`);
  told = bot.sim.serialize('c1');
  return bot;
}
test('a new hero finishes the opening and settles two realms the long way', { timeout: 240000 }, () => {
  told = campaign(HERO.oath, HERO.cls, 'relief', { checkpointAtEnd: true }).saved;
  const bot = player(HERO, { saved: told });
  bot.send({ t: 'interact', id: 'n-oath-09-oathkeeper' });
  for (let i = 0; i < 30; i++) bot.tick();
  told = bot.sim.serialize('c1');
  const v = sitting((open) => open(twoArcs)[0]).saga();
  for (const id of ['dawn-8', 'fault-8']) assert.ok(v.done.includes(id), id);
});
test('the same hero walks Acts II and III', { timeout: 240000 }, () => {
  const bot = sitting((open) => open((x) => x.act && x.act < 4)[0]), v = bot.saga();
  assert.ok(v.done.includes('m3-4a') && v.done.includes('m3-5'));
  assert.ok(bot.p.lvl >= 17, `level ${bot.p.lvl} at the end of Act III`);
});
test('and Act IV to an ending, at a level fit for it', { timeout: 240000 }, () => {
  const bot = sitting((open) => open((x) => x.act)[0]), v = bot.saga();
  assert.equal(v.ending, 'liberation'); assert.equal(v.act, 5);
  for (const id of ['m4-4l', 'm4-5']) assert.ok(v.done.includes(id), id);
  assert.equal(v.choices['m-sure'], 'sure');
  assert.ok(bot.p.lvl >= 23, `level ${bot.p.lvl} at the ending`);
});

/** A geared solo player set down before one step of one quest; plays it out and reports. */
function alone(cls, oath, questId, step) {
  const lvl = QUEST_BY_ID[questId].lvl, rng = makeRng(7);
  const bot = player({ name: 'Alone', oath, cls }, { saved: { token: 't'.repeat(24), oath, cls, lvl, saga: { active: { [questId]: { step } } } } });
  const { p, S } = bot;
  for (const slot of ['weapon', 'head', 'chest', 'hands', 'legs', 'feet', 'trinket']) S.giveItem(p, makeGear(rng, { oath, cls, lvl, slot, rarity: 'uncommon' }));
  S.giveItem(p, makeConsumable(rng, 'potion', 6));
  const at = bot.saga().active[0].waypoint;
  p.x = at.x + 20; p.z = at.z; p.y = S.groundY(p.x, p.z); S.grid.move(p); S.pgrid.move(p);
  const t0 = S.t;
  bot.followStep(questId);
  return { secs: (S.t - t0) / 1000, deaths: bot.log.deaths, low: Math.round(bot.log.low * 100) / 100, drunk: bot.log.drunk };
}
test('bosses, stands and rifts can be beaten alone at their own level, and are not walked through', { timeout: 240000 }, (t) => {
  const boss = (id) => [id, QUEST_BY_ID[id].steps.findIndex((s) => s.what === 'boss')], find = (id, kind) => [id, QUEST_BY_ID[id].steps.findIndex((s) => s.do === kind)];
  for (const [cls, oath] of [['ninja', 'oath-05'], ['sorcerer', 'oath-09']]) for (const [id, step] of [boss('dawn-6'), boss('reed-6'), boss('tidal-6'), boss('gear-6'), boss('mask-6b'), boss('clock-6b'), find('stop-4', 'hold'), find('m2-2', 'rift'), find('star-3', 'rift'), find('gear-5b', 'rift')]) {
    const r = alone(cls, oath, id, step), what = `${cls} ${id} ${JSON.stringify(r)}`;
    t.diagnostic(what);
    assert.ok(r.deaths <= 1, what);
    assert.ok(r.secs < 480, what);
    assert.ok(r.low < 0.75, what);
  }
});
test('a tear is thinner for one than for company, and a story creature is stouter', () => {
  const riftOf = (n) => {
    const { S, add, run, stand } = world({ rifts: true, riftFirstMs: 1e12 });
    const ps = Array.from({ length: n }, (_, i) => add(`p${i}`));
    for (const p of ps) { p.lvl = 20; p.invuln = true; p.invulnUntil = 1e15; stand(p, S.sagaSites.get('oath-09:ward')); S.grid.move(p); S.pgrid.move(p); }
    const r = openRift(S, findRiftSpot(S, ps[0]), ps[0]);
    for (const p of ps) { stand(p, r); S.grid.move(p); S.pgrid.move(p); }
    run(2);
    return r.mobs;
  };
  const one = riftOf(1), three = riftOf(3);
  assert.ok(one.length < three.length);
  assert.ok(one[0].mhp < three[0].mhp * 0.7);
  const bossOf = (n) => {
    const { S, add, run, stand } = world();
    const site = S.sagaSites.get(siteOf(QUEST_BY_ID['dawn-6'], QUEST_BY_ID['dawn-6'].steps.find((s) => s.what === 'boss').site, 'oath-09').key);
    for (let i = 0; i < n; i++) {
      const p = add(`p${i}`); p.lvl = 9; p.invuln = true; p.invulnUntil = 1e15;
      if (!i) sagaSystem.join(S, p, { saga: { active: { 'dawn-6': { step: QUEST_BY_ID['dawn-6'].steps.findIndex((s) => s.what === 'boss') } } } });
      stand(p, site); S.grid.move(p); S.pgrid.move(p);
    }
    run(10);
    return S.mobs.find((m) => m.saga && m.role === 'boss').mhp;
  };
  assert.equal(bossOf(3) / bossOf(1), 2);
});
test('what the wilds teach eases off, the main road carries a hero up to it, and no save loses a level', () => {
  assert.equal(wildXp(1), 1); assert.equal(wildXp(8), 1); assert.equal(wildXp(30), WILD_XP);
  for (let l = 1; l < 30; l++) assert.ok(wildXp(l + 1) <= wildXp(l));
  const main = QUEST_BY_ID['m4-1'], side = REVIEW_QUESTS[0];
  assert.ok(reward(main, 14) > reward(main, 23), 'far behind, further carried');
  assert.ok(reward(main, 14) < Array.from({ length: 9 }, (_, i) => xpForLevel(14 + i)).reduce((a, b) => a + b));
  assert.ok(reward(side, 30) < reward(side, 10), 'small errands teach a great hero less');
  const { S, add } = world();
  for (const [lvl, xp] of [[8, 1900], [17, 6000], [29, 14000], [30, 0]]) {
    const p = add(`s${lvl}`, 'oath-09', { token: `s${lvl}`.padEnd(24, 't'), oath: 'oath-09', cls: 'ninja', lvl, xp });
    assert.equal(p.lvl, lvl); assert.equal(p.xp, xp);
    S.giveXp(p, 1); assert.ok(p.lvl >= lvl);
  }
});

test('one telling of the story is over twenty hours of play, and carries a hero to the last levels', (t) => {
  const e = estimate();
  t.diagnostic(e.report);
  assert.ok(e.hours > 20, e.report);
  assert.ok(e.level >= 29, e.report);
  // The last level belongs near the end of the telling, not the middle of it.
  assert.ok(e.last / e.quests > 0.75 && e.last / e.quests < 0.92, `level 30 at quest ${e.last} of ${e.quests}`);
  assert.ok(estimate({ roads: false }).level >= 28);
});

test('Rime chooses one route even when standing changes mid-quest or after a reload', () => {
  for (const [first, second, standing] of [['rime-5a', 'rime-5b', 16], ['rime-5b', 'rime-5a', 14]]) {
    const { add, sim, S, run } = world();
    const p = add('a', 'oath-09', { oath: 'oath-09', cls: 'ninja', lvl: 16,
      saga: { done: ['rime-4'] }, covenant: { standing: { 'oath-02': standing } } });
    sim.handle('a', { t: 'saga', op: 'accept', id: first });
    assert.ok(p.saga.active.has(first));
    S.deed(p, { kind: standing > 15 ? 'harm' : 'restore', oath: 'oath-02' });
    run(25);
    assert.equal(p.saga.offers.includes(second), false);
    const saved = JSON.parse(JSON.stringify(sim.removePlayer('a')));
    const again = add('a', 'oath-09', saved);
    sim.handle('a', { t: 'saga', op: 'accept', id: second });
    assert.ok(again.saga.active.has(first) && !again.saga.active.has(second));
  }
});
