// Two ways into an Oath (shared/rites.js, shared/sim/rites.js): by work and by trial, for the same welcome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS } from '../../shared/oaths.js';
import { RITES, TRIAL, WELCOME, levels, shareOf, shuffled } from '../../shared/rites.js';
import { blast } from '../../shared/sim/property.js';
import { foreignTier } from '../../shared/sim/covenant.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20, HEX = 'cd'.repeat(16), OPEN = { seed: 15015, bots: 0, firstEventMs: 1e12 };
function enter(oath, home = 'oath-01', saved = null, sim = createSim(OPEN), id = 'p1') {
  sim.addPlayer(id, { t: 'hello', name: 'Tester', oath: home, cls: 'sorcerer', token: HEX }, saved);
  const S = sim._S, p = S.players.get(id), n = S.npcs.find((k) => k.oath === oath && k.role === 'trainer'), y = S.rites.yards.get(oath);
  const ask = (option) => { S.place(p, n.x + 1, n.z, 'test'); sim.handle ? sim.handle(id, { t: 'dialog', npc: n.id, option }) : S.handle(id, { t: 'dialog', npc: n.id, option }); };
  const use = (k) => { const e = k === 0 ? y.store : y.parts[k - 1]; S.place(p, e.x + .5, e.z, 'test'); S.t += 400; S.handle(id, { t: 'interact', id: e.id }); };
  return { sim, S, p, n, y, ask, use };
}
/** Plays the work the way a reader of its labels would. */
function work({ p, use }, oath) {
  const def = RITES[oath], r = () => p.rite;
  if (def.way === 'order') for (let k = 0; k < 4; k++) use(r().show.indexOf(k) + 1);
  else if (def.way === 'carry') for (let k = 0; k < 3; k++) { use(0); use(r().load + 1); }
  else { const m = r().marks, x = []; x[0] = m[0] / 2; x[1] = (m[1] - x[0]) / 2; x[2] = (m[2] - x[1]) / 2; x.forEach((n, i) => { for (let k = 0; k < n; k++) use(i + 1); }); }
}

test('fifteen Oaths, each with work, a limit, a trial and a proving ground beyond its ward', () => {
  assert.equal(Object.keys(RITES).length, 15); const S = createSim(OPEN)._S;
  for (const o of OATHS) {
    const d = RITES[o.id], y = S.rites.yards.get(o.id); assert.ok(d.ask && d.limit && d.done && TRIAL[o.id]); assert.equal(d.parts.length, d.way === 'order' ? 4 : 3);
    const far = Math.hypot(y.x - o.center[0], y.z - o.center[1]); assert.ok(far > 155 && far < 260, `${o.id} ${far}`);
    for (const e of [y.store, ...y.parts]) assert.ok(!S.camps.some((c) => Math.hypot(c.x - e.x, c.z - e.z) < 30));
  }
});
test('a share always has an answer the store can just pay for, and a shuffle is never the plain order', () => {
  for (let s = 1; s < 4000; s += 7) { const { store, marks } = shareOf(s); let n = 0; for (let a = 0; a <= store; a++) for (let b = 0; a + b <= store; b++) if (levels([a, b, store - a - b]).every((v, i) => v === marks[i])) n++; assert.equal(n, 1); assert.notDeepEqual(shuffled(s, 4), [0, 1, 2, 3]); }
});
for (const o of OATHS) test(`${o.name}: the work can be done from first word to welcome, without a blow struck`, () => {
  const home = o.id === 'oath-01' ? 'oath-07' : 'oath-01', s = enter(o.id, home), { S, p } = s;
  assert.equal(foreignTier(p, o.id), 0);
  s.ask('rite-ways'); assert.equal(p.rite, null, 'hearing of it begins nothing'); s.ask('bye'); assert.equal(p.rite, null, 'and it can be refused');
  s.ask('rite-work'); assert.equal(p.rite.oath, o.id); const before = p.covenant.standing[o.id];
  const v = S.rites && p.rite; assert.ok(v);
  work(s, o.id);
  assert.equal(p.rites.done[o.id], 'work'); assert.equal(p.rite, null); assert.equal(foreignTier(p, o.id), 1); assert.ok(p.covenant.standing[o.id] > before);
  assert.ok(p.covenant.attune[o.id] >= 100 && p.covenant.attune[o.id] < 101, 'the first footing and no more');
});
test('a wrong step resets that work alone: nothing is spent, lost or closed', () => {
  const s = enter('oath-03'), { p } = s; s.ask('rite-work'); const gold = p.gold, bag = p.inventory.length;
  s.use(p.rite.show.indexOf(0) + 1); assert.equal(p.rite.step, 1); s.use(p.rite.show.indexOf(3) + 1);
  assert.equal(p.rite.step, 0); assert.equal(p.rite.tries, 1); assert.equal(p.gold, gold); assert.equal(p.inventory.length, bag);
  work(s, 'oath-03'); assert.equal(p.rites.done['oath-03'], 'work');
});
function trial(s, oath) {
  const { S, p, sim } = s; s.ask('rite-trial'); p.invuln = true; s.use(0); const r = p.rite, m = r.mob; assert.ok(m?.alive);
  const k = m.mhp; dealDamage(S, p, m, 1, null, 'x', { fixed: true }); m.hp = Math.round(k * .6); sim.tick(DT); assert.ok(r.anchor, 'the keeper leans on something');
  const hp = m.hp, hit = () => { const was = m.hp; dealDamage(S, p, m, 30, null, 'x', { noCrit: true }); return was - m.hp; }, soft = hit();
  for (let i = 0; i < 4 && r.anchor; i++) blast(S, p, r.anchor.x, r.anchor.z, 1, 1, null, p.basic.id);
  assert.equal(r.anchor, null, 'a few plain blows break it'); assert.ok(hit() > soft * 4); assert.ok(m.hp < hp);
  m.hp = Math.round(k * .3); sim.tick(DT); assert.ok(r.anchor, 'once more'); blast(S, p, r.anchor.x, r.anchor.z, 1, 4, null, 'y'); blast(S, p, r.anchor.x, r.anchor.z, 1, 4, null, 'y');
  m.hp = 1; dealDamage(S, p, m, 500, null, 'x'); sim.tick(DT); assert.equal(p.rites.done[oath], 'trial');
}
test('the trial: what the keeper leans on must go first, and it earns exactly what the work earns', () => {
  const a = enter('oath-05'), b = enter('oath-05'); trial(a, 'oath-05'); a.ask('rite-work'); assert.ok(a.p.rite, 'the work stays open to whoever chose the trial'); b.ask('rite-work'); work(b, 'oath-05');
  assert.equal(foreignTier(a.p, 'oath-05'), 1); assert.equal(foreignTier(b.p, 'oath-05'), 1);
  assert.ok(Math.abs(a.p.covenant.attune['oath-05'] - b.p.covenant.attune['oath-05']) < 5);
  assert.equal(a.S.rites.trials.size, 0); assert.ok(![...a.S.ents.values()].some((e) => (e.keeper && e.alive) || e.anchorOf));
});
test('walking away, falling or leaving ends a trial cleanly and holds nothing against the hero', () => {
  const s = enter('oath-08'), { S, p, sim } = s; s.ask('rite-trial'); s.use(0); const m = p.rite.mob;
  S.place(p, s.y.x + 120, s.y.z, 'test'); sim.tick(DT); assert.ok(!S.ents.has(m.id)); assert.equal(p.rite.stage, 'call'); assert.equal(S.rites.trials.size, 0);
  s.use(0); const n = p.rite.mob; assert.ok(n && n !== m); sim.removePlayer('p1'); sim.tick(DT); assert.ok(!S.ents.has(n.id)); assert.equal(S.rites.trials.size, 0);
});
test('a hero\'s own Oath: practice and trust, and the work again teaches less each time', () => {
  const s = enter('oath-01', 'oath-01'), { p } = s, x0 = p.covenant.attune['oath-01'], l0 = p.covenant.loyalty; s.ask('rite-work'); work(s, 'oath-01');
  const gain = p.covenant.attune['oath-01'] - x0; assert.ok(Math.abs(gain - WELCOME.xp) < 1); assert.ok(p.covenant.loyalty > l0);
  const more = []; for (let i = 0; i < 3; i++) { const was = p.covenant.attune['oath-01']; s.ask('rite-work'); work(s, 'oath-01'); more.push(p.covenant.attune['oath-01'] - was); }
  assert.ok(more[0] <= WELCOME.steward + 1 && more[1] < more[0] && more[2] < more[1] && more[2] > 0, more.join());
});
test('a load is put down when trouble comes', () => {
  const s = enter('oath-10'), { S, p, sim } = s; s.ask('rite-work'); s.use(0); assert.notEqual(p.rite.load, null); p.combatUntil = S.t + 5000; for (let i = 0; i < 12; i++) sim.tick(DT); assert.equal(p.rite.load, null); assert.equal(p.rite.todo.length, 3);
});
test('the work cannot be had from afar, by another realm\'s yard, or by a made-up option', () => {
  const s = enter('oath-03'), { S, p } = s; s.ask('rite-work'); const step = p.rite.step; S.place(p, s.y.x + 40, s.y.z, 'test'); S.t += 500; S.handle('p1', { t: 'interact', id: s.y.parts[0].id }); assert.equal(p.rite.step, step);
  const q = S.rites.yards.get('oath-07'); S.place(p, q.store.x, q.store.z, 'test'); S.t += 500; S.handle('p1', { t: 'interact', id: q.store.id }); assert.equal(p.rite.oath, 'oath-03');
  for (const option of ['rite-', 'rite-constructor', 'rite-again', 'rite-__proto__']) s.ask(option); assert.equal(p.rites.done['oath-03'], undefined);
  assert.ok(validate({ t: 'interact', id: s.y.store.id }));
});
test('what was done is kept; garbage and saves from before load clean', () => {
  const s = enter('oath-02'); s.ask('rite-work'); work(s, 'oath-02'); const saved = JSON.parse(JSON.stringify(s.sim.serialize('p1'))); assert.equal(saved.rites.done['oath-02'], 'work'); assert.equal(saved.rite, undefined);
  assert.equal(enter('oath-02', 'oath-01', saved).p.rites.done['oath-02'], 'work');
  for (const raw of [undefined, null, 4, [], { done: 5 }, { done: { 'oath-02': 'x', 'oath-16': 'work', __proto__: 1 }, again: { 'oath-02': 'z' } }]) assert.deepEqual(enter('oath-02', 'oath-01', { ...saved, rites: raw }).p.rites.done, {});
});
test('what the keeper leans on can be struck by hand, by the hero and by company, but not by strangers or all at once', () => {
  const s = enter('oath-05'), { S, p, sim } = s; s.ask('rite-trial'); p.invuln = true; s.use(0); const m = p.rite.mob; m.hp = Math.round(m.mhp * .6); sim.tick(DT); const a = p.rite.anchor; assert.ok(a);
  sim.addPlayer('p2', { t: 'hello', name: 'Other', oath: 'oath-02', cls: 'ninja', token: 'ef'.repeat(16) }); const q = S.players.get('p2'); S.place(q, a.x + 1, a.z, 'test'); S.handle('p2', { t: 'interact', id: a.id }); assert.equal(a.wear, 0);
  const strike = () => S.handle('p1', { t: 'interact', id: a.id }); S.place(p, a.x + 1.5, a.z, 'test');
  strike(); strike(); assert.equal(a.wear, 1, 'one hand, one blow'); S.t += 700; strike(); S.t += 700; assert.ok(p.rite.anchor); strike(); assert.equal(p.rite.anchor, null);
});
