// Camps, stations, the owner's store and rest (shared/sim/camp.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, CLASSES } from '../../shared/oaths.js';
import { roadInfo } from '../../shared/terrain.js';
import { CAMP_MAX, STORAGE_MAX, STRUCTURES, structureCost } from '../../shared/crafting.js';
import { SAFE_RADIUS } from '../../shared/sim/world.js';
import { applyStatus } from '../../shared/sim/combat.js';
import * as wilds from '../../shared/sim/wilds.js';
import * as camp from '../../shared/sim/camp.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20;
const HEX = 'cd'.repeat(16);
const PARTS = ['fire', 'shelter', 'rack', 'bench', 'foundry'];
const OPENED = ['banner', 'lanterns', 'garden', 'trophy']; // raised from a level on: server/test/unlocks.test.js
const make = (opts = {}) => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, ...opts });
const run = (sim, seconds) => { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...sim.tick(DT)); return out; };
function join(sim, oath = 'oath-09', saved = null, id = 'p1') {
  sim.addPlayer(id, { t: 'hello', name: `Tester ${id}`, oath, cls: 'ninja', token: HEX }, saved);
  return sim._S.players.get(id);
}
const send = (sim, p, m) => { const v = validate(m); assert.ok(v, `validator rejects ${JSON.stringify(m)}`); sim.handle(p.id, v); return texts(sim, p); };
const texts = (sim, p) => run(sim, 0.25).filter((o) => o.to === p.id && o.msg.t === 'ev' && o.msg.e.type === 'system').map((o) => o.msg.e.text);
const deeds = (S) => { const log = [], real = S.deed; S.deed = function (p, d) { log.push(d); return real.call(this, p, d); }; return log; };
/** n separate fit sites in a realm. */
function sites(S, oath, n = 1) {
  const o = OATHS.find((x) => x.id === oath), out = [];
  for (let i = 0; i < 4000 && out.length < n; i++) {
    const a = i * 2.4, d = SAFE_RADIUS + 20 + i * 0.12, x = o.center[0] + Math.cos(a) * d, z = o.center[1] + Math.sin(a) * d;
    if (S.regionOf(x, z) === oath && !camp.groundRefusal(S, x, z) && out.every((s) => Math.hypot(s.x - x, s.z - z) > 60)) out.push({ x, z });
  }
  assert.equal(out.length, n, `${oath} has room for ${n} camps`);
  return out;
}
function pitch(sim, p, at, parts = []) {
  const S = sim._S;
  S.place(p, at.x + 1, at.z, 'test'); p.combatUntil = 0;
  wilds.give(S, p, 'camp-kit', 1);
  send(sim, p, { t: 'camp', op: 'place', kind: 'camp', x: at.x, z: at.z, ry: 1 });
  const rec = p.camp.camps.at(-1);
  assert.ok(rec, 'pitched');
  for (const kind of parts) {
    for (const [m, n] of Object.entries(structureCost(kind, rec.oath))) wilds.give(S, p, m, n);
    send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind });
    assert.ok(rec.parts.includes(kind), kind);
  }
  return rec;
}
const party = (sim) => { sim.handle('p1', { t: 'party', op: 'invite', target: 'p2' }); sim.handle('p2', { t: 'party', op: 'accept', from: 'p1' }); };

test('a new traveller of any Oath can gather, make a kit, pitch camp and rest in the first ten minutes', () => {
  for (const o of OATHS) {
    const sim = make(), S = sim._S, p = join(sim, o.id), speed = CLASSES[p.cls].moveSpeed;
    let seq = 0;
    const walk = (x, z) => {
      for (let i = 0; i < 6000 && p.alive && Math.hypot(x - p.x, z - p.z) > 2; i++) {
        const d = Math.hypot(x - p.x, z - p.z), step = Math.min(d, speed * DT);
        const nx = p.x + ((x - p.x) / d) * step, nz = p.z + ((z - p.z) / d) * step;
        sim.handle(p.id, { t: 'move', x: nx, y: S.groundY(nx, nz), z: nz, ry: 0, anim: 'run', seq: ++seq });
        sim.tick(DT);
      }
    };
    for (const [mat, need] of [['timber', 4], ['fibre', 4]]) {
      while (wilds.count(p, mat) < need && S.t < 600000) {
        const [node] = S.wilds.nodes.filter((n) => n.uses > 0 && n.pub.sub === mat).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
        walk(node.x, node.z);
        sim.handle(p.id, { t: 'interact', id: node.id });
        run(sim, 0.8);
      }
    }
    sim.handle(p.id, { t: 'wilds', op: 'craft', kind: 'camp-kit' });
    assert.equal(wilds.count(p, 'camp-kit'), 1, o.name);
    const here = { x: p.x, z: p.z };
    for (let i = 0; i < 400 && !p.camp.camps.length; i++) {
      const r = 3 + i * 0.5, x = here.x + Math.sin(i * 2.4) * r, z = here.z + Math.cos(i * 2.4) * r;
      if (camp.groundRefusal(S, x, z)) continue;
      walk(x, z); run(sim, 6);
      sim.handle(p.id, { t: 'camp', op: 'place', x, z });
    }
    assert.equal(p.camp.camps.length, 1, `${o.name}: camp pitched`);
    run(sim, 0.3);
    sim.handle(p.id, { t: 'camp', op: 'rest' });
    assert.ok(p.boons?.rested, `${o.name}: rested`);
    assert.ok(S.t < 600000, `${o.name} took ${Math.round(S.t / 1000)} s`);
  }
});

test('a camp stands only on fit ground, within reach, and refusals cost nothing', () => {
  const sim = make(), S = sim._S, p = join(sim), [at, other] = sites(S, 'oath-09', 2);
  wilds.give(S, p, 'camp-kit', 5);
  const refused = (x, z, from = { x, z }) => {
    S.place(p, from.x, from.z, 'test'); p.combatUntil = 0;
    const said = send(sim, p, { t: 'camp', op: 'place', kind: 'camp', x, z, ry: 0 });
    assert.ok(said.length, 'refusal is spoken');
    assert.equal(wilds.count(p, 'camp-kit'), 5); assert.equal(S.campsites.size, 0);
  };
  const [cx, cz] = OATHS[8].center, c = S.camps.find((q) => q.oath === 'oath-09'), l = S.lairs[8], n = S.wilds.nodes.find((q) => q.oath === 'oath-09');
  refused(cx, cz); refused(cx + SAFE_RADIUS - 4, cz); refused(c.x, c.z); refused(l.x, l.z); refused(n.x, n.z);
  refused(at.x, at.z, { x: at.x + 30, z: at.z });
  refused(90000, 0, at);
  let road = null, wet = null;
  for (let i = 160; i < 900 && !(road && wet); i += 3) for (let a = 0; a < 6.3; a += 0.05) {
    const x = cx + Math.cos(a) * i, z = cz + Math.sin(a) * i;
    if (!road && roadInfo(x, z).d < 3) road = { x, z };
    if (!wet && S.groundY(x, z) < 0) wet = { x, z };
  }
  if (road) refused(road.x, road.z);
  const sea = { x: OATHS[3].center[0] + 30, z: OATHS[3].center[1] - 500 };
  assert.ok(camp.groundRefusal(S, sea.x, sea.z));
  if (wet) refused(wet.x, wet.z);
  S.place(p, at.x, at.z, 'test');
  p.combatUntil = S.t + 5000; send(sim, p, { t: 'camp', op: 'place', x: at.x, z: at.z }); assert.equal(p.camp.camps.length, 0);
  p.combatUntil = 0; send(sim, p, { t: 'camp', op: 'place', x: at.x, z: at.z });
  assert.equal(p.camp.camps.length, 1); assert.equal(wilds.count(p, 'camp-kit'), 4);
  assert.ok(camp.groundRefusal(S, at.x + 10, at.z), 'no camp upon a camp');
  assert.equal(camp.groundRefusal(S, other.x, other.z), null);
});

test('a camp is raised part by part at its price, up to a foundry of the realm\'s element', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-07'), [at] = sites(S, 'oath-02');
  const rec = pitch(sim, p, at);
  assert.ok(send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: 'fire' })[0].includes('short'));
  assert.ok(send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: 'foundry' })[0].includes('First raise'));
  for (const bad of ['camp', 'constructor', 'moat']) send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: bad });
  assert.deepEqual(rec.parts, []);
  for (const kind of PARTS) {
    for (const [m, n] of Object.entries(structureCost(kind, 'oath-02'))) wilds.give(S, p, m, n);
    send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind });
    for (const m of Object.keys(structureCost(kind, 'oath-02'))) assert.equal(wilds.count(p, m), 0, `${kind} takes its ${m}`);
    if (STRUCTURES[kind].station) assert.ok(camp.stationNear(S, p, STRUCTURES[kind].station));
  }
  const objects = [...S.ents.values()].filter((e) => e.pub?.owner === p.id);
  assert.deepEqual(objects.map((e) => [e.k, e.team, e.pub.obj, e.pub.sub, e.pub.stage]), [['o', 0, 'camp', 'camp', 6], ['o', 0, 'foundry', 'frost', 1]]);
  assert.ok(camp.stationNear(S, p, 'foundry', 'oath-02') && !camp.stationNear(S, p, 'foundry', 'oath-07'));
  const v = camp.view(p, S).camps[0];
  assert.deepEqual([v.kind, v.level, v.oath, v.mine, v.stations.join()], ['foundry', 6, 'oath-02', true, 'fire,rack,bench,foundry']);
  S.place(p, at.x + 40, at.z, 'test');
  assert.ok(!camp.stationNear(S, p, 'fire'));
  send(sim, p, { t: 'camp', op: 'dismantle', id: rec.id });
  assert.equal(p.camp.camps.length, 1, 'not from forty metres away');
  S.place(p, at.x, at.z, 'test');
  send(sim, p, { t: 'camp', op: 'dismantle', id: rec.id });
  assert.equal(p.camp.camps.length, 0);
  assert.equal([...S.ents.values()].filter((e) => e.pub?.owner === p.id).length, 0);
  assert.equal(wilds.count(p, 'camp-kit'), 1);
  assert.equal(S.campsites.size, 0);
});

test('each traveller keeps a bounded number of camps', () => {
  const sim = make(), S = sim._S, p = join(sim), at = sites(S, 'oath-09', CAMP_MAX + 1);
  for (let i = 0; i < CAMP_MAX; i++) pitch(sim, p, at[i]);
  S.place(p, at[CAMP_MAX].x, at[CAMP_MAX].z, 'test'); wilds.give(S, p, 'camp-kit', 1);
  send(sim, p, { t: 'camp', op: 'place', x: at[CAMP_MAX].x, z: at[CAMP_MAX].z });
  assert.equal(p.camp.camps.length, CAMP_MAX);
  assert.equal(wilds.count(p, 'camp-kit'), 1);
});

test('camps, store and rest leave with their owner and come back whole', () => {
  let sim = make(), S = sim._S, p = join(sim), at = sites(S, 'oath-05', 2);
  pitch(sim, p, at[0], PARTS); pitch(sim, p, at[1], ['fire']);
  wilds.give(S, p, 'ore', 30);
  send(sim, p, { t: 'camp', op: 'store', kind: 'ore', n: 25 });
  send(sim, p, { t: 'camp', op: 'rest' }); run(sim, 60);
  const before = p.camp.camps.map(({ id, ...r }) => r);
  const saved = JSON.parse(JSON.stringify(sim.removePlayer('p1')));
  assert.equal([...S.ents.values()].filter((e) => ['camp', 'foundry'].includes(e.pub?.obj) && e.id !== 'old-camp').length, 0, 'gone from the world with their owner');
  // Another traveller settles on the same ground meanwhile: neither is evicted.
  const q = join(sim, 'oath-05', null, 'p2'); pitch(sim, q, at[0]);
  p = join(sim, 'oath-09', saved);
  assert.deepEqual(p.camp.camps.map(({ id, ...r }) => r), before);
  assert.equal([...S.ents.values()].filter((e) => e.pub?.obj === 'camp' && e.id !== 'old-camp').length, 3);
  assert.equal([...S.ents.values()].filter((e) => e.pub?.obj === 'foundry').length, 1);
  assert.equal(q.camp.camps.length, 1);
  assert.deepEqual(p.camp.storage, { ore: 25 });
  assert.ok(p.camp.wake === p.camp.camps[1]);
  const left = p.boons.rested.until - S.t; // fire: 15 minutes, one of them spent
  assert.ok(left > 13.8 * 60000 && left < 14.1 * 60000, String(left));
  assert.deepEqual(JSON.parse(JSON.stringify(sim.serialize('p1'))).camp.camps, saved.camp.camps);
});

test('a damaged save never breaks the join or conjures anything', () => {
  const base = make(); join(base); const saved = JSON.parse(JSON.stringify(base.removePlayer('p1')));
  const junk = [null, 3, 'x', [], { camps: 'x', storage: [], told: 4, wake: 'a', rested: 'z' }, {
    camps: [null, 5, {}, { x: 'a', z: 1 }, { x: 1e9, z: 0 }, { x: 500, z: 300, ry: null, parts: ['foundry', 'bench', 'moat', 7] }, { x: 520, z: 300, parts: 'fire' }, { x: 540, z: 300 }, { x: 560, z: 300 }],
    storage: { ore: 1e12, stone: 9e9, nope: 4, timber: -1, constructor: 1 }, told: [1, 'x', 'oath-01:camp'], wake: 99, rested: 1e15,
  }];
  for (const c of junk) {
    const sim = make(), S = sim._S, p = join(sim, 'oath-09', { ...saved, camp: c });
    run(sim, 0.5);
    assert.ok(p.camp.camps.length <= CAMP_MAX);
    for (const r of p.camp.camps) assert.deepEqual(r.parts, []);
    assert.ok(Object.values(p.camp.storage).reduce((a, b) => a + b, 0) <= STORAGE_MAX);
    assert.ok(!p.boons?.rested || p.boons.rested.until - S.t <= 45 * 60000);
    assert.doesNotThrow(() => JSON.stringify(sim.serialize('p1')));
  }
});

test('companions share the fire and the tools; the store and the camp itself stay the owner\'s', () => {
  const sim = make(), S = sim._S, a = join(sim), b = join(sim, 'oath-07', null, 'p2'), [at] = sites(S, 'oath-09');
  const rec = pitch(sim, a, at, PARTS);
  wilds.give(S, a, 'ore', 20); send(sim, a, { t: 'camp', op: 'store', kind: 'ore', n: 20 });
  S.place(b, at.x + 2, at.z, 'test'); b.hp = 10;
  // a stranger
  assert.ok(!camp.stationNear(S, b, 'fire'));
  send(sim, b, { t: 'interact', id: rec.id });
  assert.ok(!b.boons?.rested);
  assert.deepEqual(camp.view(b, S).camps, []);
  party(sim); run(sim, 0.6);
  // a companion
  assert.ok(camp.stationNear(S, b, 'foundry', 'oath-09'));
  const v = camp.view(b, S);
  assert.deepEqual([v.camps.length, v.camps[0].mine, v.nearCamp], [1, false, rec.id]);
  assert.deepEqual(v.storage, {}, 'the owner\'s goods are not even listed');
  wilds.give(S, b, 'meat', 1); wilds.give(S, b, 'timber', 1);
  send(sim, b, { t: 'wilds', op: 'craft', kind: 'roast' });
  assert.equal(wilds.count(b, 'roast'), 1);
  send(sim, b, { t: 'camp', op: 'take', kind: 'ore', n: 20 });
  send(sim, b, { t: 'camp', op: 'dismantle', id: rec.id });
  send(sim, b, { t: 'camp', op: 'upgrade', id: rec.id, kind: 'fire' });
  assert.equal(wilds.count(b, 'ore'), 0); assert.deepEqual(a.camp.storage, { ore: 20 }); assert.equal(a.camp.camps.length, 1);
  send(sim, b, { t: 'interact', id: rec.id });
  assert.ok(b.boons.rested && b.hp === b.mhp);
  assert.equal(b.camp.wake, null, 'only one\'s own camp is a place to wake');
  sim.handle('p2', { t: 'party', op: 'leave' }); run(sim, 0.6);
  assert.deepEqual(camp.view(b, S).camps, []);
});

test('the store conserves what is put in it', () => {
  const sim = make(), S = sim._S, p = join(sim), [at] = sites(S, 'oath-09');
  pitch(sim, p, at);
  wilds.give(S, p, 'stone', 700);
  const total = () => wilds.count(p, 'stone') + (p.camp.storage.stone ?? 0);
  for (const [op, n] of [['store', 100], ['take', 30], ['store', 999], ['take', 999], ['take', 1], ['store', 0]]) { send(sim, p, { t: 'camp', op, kind: 'stone', n }); assert.equal(total(), 700); assert.ok((p.camp.storage.stone ?? 0) <= STORAGE_MAX); }
  for (const kind of ['constructor', 'nope']) send(sim, p, { t: 'camp', op: 'take', kind, n: 1 });
  sim.handle(p.id, { t: 'camp', op: 'store', kind: 'stone', n: -5 }); sim.handle(p.id, { t: 'camp', op: 'store', kind: 'stone', n: 1.5 }); sim.handle(p.id, { t: 'camp', op: 'place', x: NaN, z: {} });
  assert.equal(total(), 700);
  S.place(p, at.x + 60, at.z, 'test');
  send(sim, p, { t: 'camp', op: 'store', kind: 'stone', n: 10 });
  assert.deepEqual(p.camp.storage, {});
});

test('rest heals, lifts what hinders, keeps what helps, and fades without a debt', () => {
  const sim = make(), S = sim._S, p = join(sim), [at] = sites(S, 'oath-09');
  const plain = { mhp: p.mhp, mmp: p.mmp, stats: { ...p.stats } };
  pitch(sim, p, at);
  p.hp = 20; p.mp = 3;
  applyStatus(S, p, 'chill', 60, 0.4); applyStatus(S, p, 'haste', 60, 0.2);
  p.combatUntil = S.t + 4000;
  send(sim, p, { t: 'camp', op: 'rest' });
  assert.ok(!p.boons?.rested, 'not in a fight');
  p.combatUntil = 0;
  send(sim, p, { t: 'camp', op: 'rest' });
  assert.ok(p.hp >= p.mhp && p.mhp > plain.mhp && p.mp >= p.mmp - 1);
  assert.deepEqual(p.st.map((s) => s.id), ['haste']);
  assert.ok(camp.view(p, S).rested > S.serverTime());
  p.boons.rested.until = S.t; run(sim, 1.2);
  assert.deepEqual({ mhp: p.mhp, mmp: p.mmp, stats: p.stats }, plain, 'the unrested are as they always were');
  assert.equal(camp.view(p, S).rested, 0);
  S.place(p, at.x + 50, at.z, 'test'); run(sim, 31);
  send(sim, p, { t: 'camp', op: 'rest' });
  assert.ok(!p.boons.rested);
});

test('only a lone offline sleeper passes the night, and no timer moves with the sky', () => {
  const night = (opts, others = 0) => {
    const sim = make({ startHour: 22, ...opts }), S = sim._S, p = join(sim), [at] = sites(S, 'oath-09');
    for (let i = 0; i < others; i++) join(sim, 'oath-01', null, `q${i}`);
    pitch(sim, p, at);
    const t = S.t, next = S.world.nextAt;
    send(sim, p, { t: 'camp', op: 'rest' });
    assert.ok(S.t - t < 1000 && S.world.nextAt === next);
    return S.timeOfDay();
  };
  assert.ok(Math.abs(night({ allowSpawnParam: true }) - 6) < 0.1);
  assert.ok(night({ allowSpawnParam: true }, 1) > 21);
  assert.ok(night({}) > 21);
  assert.ok(Math.abs(night({ allowSpawnParam: true, startHour: 2 }) - 6) < 0.1);
  assert.ok(Math.abs(night({ allowSpawnParam: true, startHour: 12 }) - 12) < 0.1);
});

test('the fallen wake at the camp they slept in when it is nearer than the shrine; /stuck still leads home', () => {
  const sim = make(), S = sim._S, p = join(sim), at = sites(S, 'oath-09', 2);
  pitch(sim, p, at[0]);
  const die = () => { p.invuln = false; S.kill(p, null); run(sim, 1.6); sim.handle(p.id, { t: 'respawn' }); };
  S.place(p, at[0].x + 15, at[0].z, 'test'); die();
  assert.ok(p.alive && S.inSafe(p.x, p.z), 'without having slept there, the shrine');
  S.place(p, at[0].x + 1, at[0].z, 'test'); p.combatUntil = 0; send(sim, p, { t: 'camp', op: 'rest' });
  S.place(p, at[0].x + 15, at[0].z, 'test'); die();
  assert.ok(p.alive && Math.hypot(p.x - at[0].x, p.z - at[0].z) < 4);
  p.combatUntil = 0; S.respawn(p, true);
  assert.ok(S.inSafe(p.x, p.z));
  die();
  assert.ok(S.inSafe(p.x, p.z), 'the shrine when it is nearer');
  S.place(p, at[0].x, at[0].z, 'test'); p.combatUntil = 0;
  send(sim, p, { t: 'camp', op: 'dismantle' }); die();
  assert.ok(S.inSafe(p.x, p.z), 'a struck camp is no bed');
});

test('raising a camp or foundry is told once per realm', () => {
  const sim = make(), S = sim._S, p = join(sim), log = deeds(S), [at] = sites(S, 'oath-05');
  const rec = pitch(sim, p, at, PARTS);
  assert.deepEqual(log.map((d) => [d.kind, d.oath, d.detail.structure]), [['build', 'oath-05', 'camp'], ['build', 'oath-05', 'foundry']]);
  send(sim, p, { t: 'camp', op: 'dismantle', id: rec.id });
  pitch(sim, p, at);
  assert.equal(log.length, 2);
});

test('camp messages and views reach the client through the you message', () => {
  const sim = make(), S = sim._S, p = join(sim), [at] = sites(S, 'oath-09');
  pitch(sim, p, at, ['fire']);
  S.place(p, at.x + 100, at.z, 'test');
  const views = (out) => out.filter((o) => o.to === p.id && o.msg.t === 'you' && o.msg.you.camp).map((o) => o.msg.you.camp);
  assert.equal(views(run(sim, 1)).at(-1).nearCamp, null);
  run(sim, 1);
  assert.equal(views(run(sim, 2)).length, 0, 'nothing changes, nothing is sent');
  S.place(p, at.x, at.z, 'test');
  const v = views(run(sim, 1)).at(-1);
  assert.equal(v.nearCamp, p.camp.camps[0].id);
  assert.deepEqual(v.stations, ['fire']);
});

test('the offline /camp helper raises a whole camp; online it does nothing', () => {
  const off = make({ allowSpawnParam: true }), p = join(off);
  off.handle(p.id, { t: 'chat', text: '/camp all' });
  assert.deepEqual(p.camp.camps[0].parts, [...PARTS, ...OPENED]);
  const on = make(), q = join(on);
  on.handle(q.id, { t: 'chat', text: '/camp all' });
  assert.equal(q.camp.camps.length, 0);
});
