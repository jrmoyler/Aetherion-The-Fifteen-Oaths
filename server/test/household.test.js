// Life about a home: kept arrangements, a line in the water, batches made for a purpose, animals, and a hall held in common.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { FISH, WATERS, WATER_FULL, castPlan, finishGear, shedOf } from '../../shared/household.js';
import { HOMES, HOME_PLOTS, outOf, FOOT, refusal, settle } from '../../shared/homes.js';
import { batchPlan, batchOf } from '../../shared/trades.js';
import { heightAt, sampleTerrain, waterLevelAt } from '../../shared/terrain.js';
import { validate } from '../lib/validate.js';

const world = (opts = {}) => { let now = 1.7e12; const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, clock: () => now, ...opts }), S = sim._S; return { sim, S, later: (ms) => { now += ms; }, now: () => now }; };
function hero(w, id, name, saved = null, oath = 'oath-04', token = '') { w.sim.addPlayer(id, { name, oath, cls: 'ninja', token }, saved); const p = w.S.players.get(id); p.lvl = 20; p.gold = 5000; p.hp = p.mhp; return p; }
const say = (w, p, op, m = {}) => { p.wildsBucket = { n: 10, t: w.S.t }; w.sim.handle(p.id, { t: 'home', op, ...m }); };
const put = (w, p, x, z) => w.S.place(p, x, z, 'home');
function settleIn(w, p, oath = 'oath-04') { const [x, z] = HOME_PLOTS[oath].yard; put(w, p, x, z); say(w, p, 'claim', { oath }); const s = w.S.homes.sites.get(p.id).find((q) => q.oath === oath); enter(w, p, s); return s; }
const enter = (w, p, s) => put(w, p, ...outOf(s.plot, HOMES[s.oath].door, 0));
function setDown(w, p, s, kind) { const h = HOMES[s.oath]; for (let x = -6; x <= 6; x += .5) for (let z = -6; z <= 6; z += .5) { const q = settle(kind, x, z, 0); if (!refusal(s.oath, s.rec.pieces, q)) { say(w, p, 'place', { kind, x: q[1], z: q[2], ry: 0 }); return q; } } throw new Error(`no room ${h.form}`); }

test('an arrangement is kept, gone back to, undone and saved, and no piece is made or lost by it', () => {
  const w = world(), p = hero(w, 'p1', 'Kara'), s = settleIn(w, p), total = () => s.rec.pieces.length + Object.values(p.home.store).reduce((a, b) => a + b, 0), all = total();
  for (const k of ['bed', 'rug', 'lamp']) setDown(w, p, s, k); const was = JSON.stringify(s.rec.pieces); say(w, p, 'keep'); assert.equal(s.rec.plans.length, 1);
  say(w, p, 'clear'); setDown(w, p, s, 'chest'); assert.equal(total(), all); say(w, p, 'recall', { n: 0 }); assert.equal(JSON.stringify(s.rec.pieces), was); assert.equal(total(), all);
  say(w, p, 'undo'); assert.deepEqual(s.rec.pieces.map((q) => q[0]), ['chest']); assert.equal(total(), all);
  delete p.home.store.lamp; say(w, p, 'recall', { n: 0 }); assert.equal(s.rec.pieces.length, 2, 'what is no longer owned leaves its place open'); assert.equal(w.S.players.get('p1').home.seen ?? null, p.home.seen ?? null);
  for (let i = 0; i < 6; i++) say(w, p, 'keep'); assert.equal(s.rec.plans.length, 4); say(w, p, 'keep', { n: 1 }); assert.equal(s.rec.plans[1].pieces.length, 2); say(w, p, 'drop', { n: 3 }); assert.equal(s.rec.plans.length, 3);
  const saved = JSON.parse(JSON.stringify(w.sim.serialize('p1'))), v = world(), q = hero(v, 'p2', 'Kara', saved); assert.equal(q.home.homes['oath-04'].plans.length, 3); assert.equal(JSON.stringify(q.home.homes['oath-04'].plans[0].pieces), was);
  say(w, p, 'recall', { n: 99 }); say(w, p, 'recall'); assert.ok(s.rec.pieces);
});

test('every stand is on dry, level ground with water in reach of its line, and five realms have none', () => {
  assert.equal(Object.keys(WATERS).length, 10); assert.equal(Object.keys(FISH).length, 20);
  for (const [oath, [x, z, ry, down]] of Object.entries(WATERS)) {
    const y = heightAt(x, z), { lava } = sampleTerrain(x, z); assert.ok(lava < .05 && y > waterLevelAt(x, z) + .1, oath); assert.ok([4, 6, 8, 10, 12].some((d) => waterLevelAt(x + Math.sin(ry) * d, z + Math.cos(ry) * d) - heightAt(x + Math.sin(ry) * d, z + Math.cos(ry) * d) > .3), `${oath} looks at water`);
    assert.ok(Math.abs(down - (y - waterLevelAt(x + Math.sin(ry) * 8, z + Math.cos(ry) * 8))) < .6, `${oath} ${y}`);
  }
});

test('fishing is three readings and a choice; its water is shared, rests, and grows back; nothing is lost by a wrong guess', () => {
  const w = world(), p = hero(w, 'p1', 'Kara'), [x, z] = WATERS['oath-03']; say(w, p, 'cast'); assert.equal(p.home.cast, null, 'only at a stand'); put(w, p, x, z + .5);
  const meat = () => p.wilds.materials.meat ?? 0, play = (keep) => { say(w, p, 'cast'); const plan = castPlan('oath-03', p.home.cast.seed); for (const s of plan.steps) say(w, p, 'line', { n: s.act }); assert.equal(p.home.cast.step, 3); say(w, p, 'net', { n: keep }); };
  play(1); assert.equal(meat(), 1); assert.equal(p.home.cast, null); play(0); assert.equal(meat(), 1); assert.equal(w.S.waters['oath-03'].left, WATER_FULL - 1);
  for (let i = 0; i < WATER_FULL + 3; i++) play(1); assert.equal(meat(), WATER_FULL, 'the water gives only what it can spare'); assert.equal(w.S.waters['oath-03'].left, 0); say(w, p, 'net', { n: 0 }); w.later(1800000); say(w, p, 'wind'); play(1); assert.equal(meat(), WATER_FULL + 1); assert.equal(w.S.waters['oath-03'].left, 2);
  say(w, p, 'cast'); const s = castPlan('oath-03', p.home.cast.seed).steps[0]; say(w, p, 'line', { n: (s.act + 1) % 3 }); assert.equal(p.home.cast.step, 0); assert.equal(p.home.cast.clean, false); put(w, p, x + 60, z); say(w, p, 'line', { n: s.act }); assert.equal(p.home.cast, null);
  assert.ok(Object.values(p.home.fish).reduce((a, b) => a + b, 0) > 10);
  const xp = () => p.wilds.xp.gathering; put(w, p, x, z + .5); while (p.home.lines[1] < 12) play(0); const top = xp(); play(0); play(0); assert.equal(xp(), top, 'a day teaches only so much');
});

test('a finish moves worth about inside a piece and never adds any', () => {
  const worth = (s) => (s.power ?? 0) + (s.armor ?? 0) * .9 + (s.hp ?? 0) * .48 + (s.mp ?? 0) * .75, piece = (stats) => ({ name: 'Basalt Helm', stats: { ...stats }, value: 90 });
  for (const stats of [{ power: 40, crit: 4 }, { armor: 30, hp: 70 }, { armor: 30, hp: 70, power: 12 }, { crit: 4, mp: 50 }, { armor: 20, hp: 30, block: 18 }]) for (const f of ['light', 'strong', 'fine']) { const a = piece(stats), b = finishGear(piece(stats), f, 'Kara'); assert.ok(worth(b.stats) <= worth(a.stats) + 1e-9, f); assert.equal(b.value, 90); assert.ok(Object.values(b.stats).every((n) => Number.isInteger(n) && n >= 0)); assert.equal(b.stats.crit, a.stats.crit); }
  assert.match(finishGear(piece({ armor: 30, hp: 70 }), 'fine', 'Kara').name, /by Kara$/);
  const w = world(), p = hero(w, 'p1', 'Kara'); settleIn(w, p); const b = batchOf('oath-04'); p.home.lessons.push('oath-04'); for (const m in b.in) p.wilds.materials[m] = 99;
  const batch = (option) => { say(w, p, 'begin', { option }); const j = p.home.job, plan = batchPlan(j.oath, j.seed); say(w, p, 'lot', { n: plan.sound }); say(w, p, 'act', { n: plan.act }); const had = p.wilds.materials[b.out] ?? 0; say(w, p, 'call', { n: plan.call }); assert.equal((p.wilds.materials[b.out] ?? 0) - had, 4, 'the same yield'); };
  batch('strong'); assert.deepEqual(p.home.finish, {}, 'asked too soon'); p.home.xp['04-a'] = 200; batch('strong'); assert.deepEqual(p.home.finish, { 'oath-04': 'strong' });
});

test('animals come to a home that knows them, leave a handful, want nothing, and are never harmed by absence', () => {
  const w = world(), p = hero(w, 'p1', 'Kara'), s = settleIn(w, p); p.wilds.materials.herb = 20; say(w, p, 'herd', { oath: 'oath-04', n: 1 }); assert.equal(s.rec.herd, null, 'strangers stay away');
  p.beasts.notes['oath-04'] = 7; for (let i = 0; i < 5; i++) say(w, p, 'herd', { oath: 'oath-04', n: 1 }); assert.equal(s.herd.length, 3); assert.ok(s.herd.every((e) => w.S.ents.get(e.id) === e && e.pub.obj === 'beast'));
  const h = s.rec.herd, t = w.now(); assert.equal(shedOf(h, t + 3600000 * 2), 2); assert.equal(shedOf(h, t + 3600000 * 9999), 4); assert.equal(shedOf({ n: 1, at: t, fed: t - 2 * 86400000 }, t + 3600000 * 2), 1);
  w.later(400 * 86400000); const had = p.wilds.materials.fibre ?? 0; say(w, p, 'comb', { oath: 'oath-04' }); assert.equal((p.wilds.materials.fibre ?? 0) - had, 4); assert.equal(s.rec.herd.n, 3);
  say(w, p, 'feed', { oath: 'oath-04' }); assert.equal(s.rec.herd.fed, w.now()); const ids = s.herd.map((e) => e.id); w.sim.removePlayer('p1'); assert.ok(ids.every((i) => !w.S.ents.has(i)));
});

test('a hall: rights by rank, a store that conserves, a daily share, and a record that outlives the session', () => {
  let saved = 0; const w = world({ halls: null, onHalls: () => { saved++; } }), a = hero(w, 'p1', 'Kara'), b = hero(w, 'p2', 'Oren'), c = hero(w, 'p3', 'Stray'), s = settleIn(w, a); say(w, a, 'door', { oath: 'oath-04', option: 'closed' });
  say(w, a, 'hall-found', { oath: 'oath-04' }); const hall = w.sim.halls()[0]; assert.ok(hall && s.rec.hall && saved);
  w.sim.handle('p1', { t: 'party', op: 'invite', target: 'p2' }); w.sim.handle('p2', { t: 'party', op: 'accept', from: 'p1' }); if (!a.party) throw new Error('party');
  say(w, a, 'hall-ask', { id: 'p2' }); say(w, c, 'hall-join'); assert.equal(hall.members.length, 1); say(w, b, 'hall-join'); assert.equal(hall.members.length, 2);
  enter(w, b, s); enter(w, c, s); for (let i = 0; i < 12; i++) w.sim.tick(.05); const inside = (p) => Math.hypot(p.x - s.plot[0], p.z - s.plot[1]) < 8; assert.ok(inside(b) && !inside(c), 'its members come in where the door is closed to others');
  a.wilds.materials.timber = 50; say(w, a, 'hall-lay', { kind: 'timber', n: 30 }); assert.equal(hall.store.timber, 30); assert.equal(a.wilds.materials.timber, 20);
  const had = b.wilds.materials.timber ?? 0; say(w, b, 'hall-draw', { kind: 'timber', n: 8 }); say(w, b, 'hall-draw', { kind: 'timber', n: 8 }); assert.equal(b.wilds.materials.timber - had, 10); assert.equal(hall.store.timber, 20); say(w, c, 'hall-draw', { kind: 'timber', n: 8 }); assert.equal(hall.store.timber, 20);
  say(w, b, 'hall-rank', { n: 0, option: 'member' }); assert.equal(hall.members[0].rank, 'founder'); setDown(w, a, s, 'rug'); say(w, b, 'lift', { n: 0 }); assert.equal(s.rec.pieces.length, 1, 'a member does not move things'); say(w, a, 'hall-rank', { n: 1, option: 'keeper' }); say(w, b, 'lift', { n: 0 }); assert.equal(s.rec.pieces.length, 0);
  say(w, b, 'hall-draw', { kind: 'timber', n: 19 }); assert.equal(hall.store.timber, 1); say(w, a, 'hall-close'); assert.equal(w.sim.halls().length, 1, 'not while its store holds anything'); say(w, a, 'hall-leave'); assert.equal(hall.members.length, 2);
  const kept = JSON.parse(JSON.stringify(w.sim.halls())), v = world({ halls: kept }), d = hero(v, 'p9', 'Kara', JSON.parse(JSON.stringify(w.sim.serialize('p1'))), 'oath-04', a.token); assert.ok(d.home.homes['oath-04'].hall); assert.equal(v.sim.halls()[0].store.timber, 1); assert.ok(v.sim.halls()[0].log.length > 3);
  const you = JSON.stringify(v.S.players.get('p9').home) + JSON.stringify(v.sim.halls()); assert.ok(!you.includes(a.token), 'no token is kept');
  const o = world(), e = hero(o, 'p1', 'Kara'); settleIn(o, e); say(o, e, 'hall-found', { oath: 'oath-04' }); assert.equal(o.sim.halls().length, 0, 'not in a world of one');
  for (const junk of [undefined, null, 5, 'x', [null, 5, {}, { id: 'hall-aaaa', oath: '__proto__', members: [{}] }, { id: 'hall-aaaa', oath: 'oath-01', members: [{ key: 'abcd', name: 'x' }], store: { timber: 1e9, nope: 4 }, log: [5] }]]) { const j = world({ halls: junk }); assert.ok(Array.isArray(j.sim.halls())); }
});

test('odd messages and odd saves are harmless', () => {
  const w = world({ halls: null }), ops = ['keep', 'recall', 'drop', 'cast', 'line', 'net', 'wind', 'herd', 'feed', 'comb', 'hall-found', 'hall-ask', 'hall-join', 'hall-no', 'hall-rank', 'hall-send', 'hall-leave', 'hall-lead', 'hall-close', 'hall-lay', 'hall-draw'];
  const p = hero(w, 'p1', 'Kara', { oath: 'oath-04', cls: 'ninja', home: { fish: { '3-0': 1e9, x: 4 }, finish: { 'oath-01': 'toString', 'oath-02': 'light' }, homes: { 'oath-04': { pieces: [], plans: [5, {}, { pieces: 'x' }, { pieces: [['bed', 0, 0, 0], ['__proto__', 1, 1, 1]] }], herd: { n: 99, at: 'x', fed: 1e99 }, hall: 'yes' } } } });
  assert.deepEqual(p.home.finish, { 'oath-02': 'light' }); assert.equal(p.home.fish['3-0'], 9999); assert.equal(p.home.homes['oath-04'].herd.n, 3); assert.equal(p.home.homes['oath-04'].hall, false);
  const fires = (m) => { const v = validate({ t: 'home', ...m }); if (v) say(w, p, v.op, v); };
  for (let round = 0; round < 2; round++) { for (const op of ops) for (const m of [{}, { n: 0 }, { n: 999 }, { oath: '__proto__', n: 1 }, { oath: 'oath-04', kind: 'constructor', n: 3 }, { id: 'nobody', option: 'founder', n: 0 }]) fires({ op, ...m }); settleIn(w, p, 'oath-03'); }
  for (let i = 0; i < 40; i++) w.sim.tick(.05); assert.ok(JSON.stringify(w.sim.serialize('p1')).length < 60000);
});
