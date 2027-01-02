// Two arcs that end against a person, the swearing, and the errands between realms: what old saves keep, and that each can
// be walked from its offer to its reward.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import * as sagaSystem from '../../shared/sim/saga.js';
import { QUEST_BY_ID, QUESTS, VOWS, BETWEEN } from '../../shared/saga/index.js';
import { CREATURES, CREATURE_BY_ID, STORY_BOSSES } from '../../shared/creatures.js';
import { OATHS } from '../../shared/oaths.js';
import { player } from './playSaga.js';

const world = (campaign = true) => { const sim = createSim({ seed: 15015, bots: 0, campaign }); return { sim, S: sim._S, run: (n) => { for (let i = 0; i < n; i++) sim.tick(0.05); } }; };
const hero = (w, id, oath, saved) => { w.sim.addPlayer(id, { name: 'H', oath, cls: 'ninja' }, saved); const p = w.S.players.get(id); p.invuln = true; p.invulnUntil = 1e15; return p; };
const save = (oath, saga, lvl = 20, extra = {}) => ({ token: 's'.repeat(24), oath, cls: 'ninja', lvl, quests: [], chainStep: 9, ...extra, saga });
const view = (w, p) => sagaSystem.view(p, w.S);
/** Say an option to an NPC, standing in front of them. */
function say(w, p, role, option = null, oath = p.oath) {
  const n = w.S.npcs.find((x) => x.oath === oath && x.role === role);
  Object.assign(p, { x: n.x + 1, z: n.z, y: n.y }); w.S.grid.move(p); w.S.pgrid.move(p); w.run(2);
  let heard = null; const to = w.S.evTo; w.S.evTo = (q, e) => { if (q === p && e.type === 'npc') heard = e; return to.call(w.S, q, e); };
  w.sim.handle(p.id, { t: 'interact', id: n.id, ...(option && { option }) }); w.S.evTo = to; w.run(30);
  return heard;
}

test('two arcs end against the living person the canon names, and the older boss keeps its place before them', () => {
  for (const [arc, old, last] of [['mask', 'the-unfolded', 'audience-of-one'], ['clock', 'escapement-engine', 'final-schedule']]) {
    const bosses = QUESTS.filter((q) => q.arc === arc).flatMap((q) => q.steps.filter((s) => s.what === 'boss').map((s) => s.mob ?? CREATURES.find((c) => c.oath === q.realm && c.role === 'boss').id));
    assert.deepEqual(bosses, [old, last]);
    assert.deepEqual([].concat(QUEST_BY_ID[`${arc}-6b`].after), [`${arc}-6`]); assert.deepEqual([].concat(QUEST_BY_ID[`${arc}-7`].after), [`${arc}-6b`]);
    assert.ok(CREATURE_BY_ID[last].person && !CREATURES.some((c) => c.id === last), 'no lair, no echo and no bestiary page of a person');
    const S = world().S; assert.ok(S.lairs.some((l) => l.boss === old));
  }
  assert.equal(STORY_BOSSES.length, 2); assert.equal(CREATURES.filter((c) => c.role === 'boss').length, 15);
});

test('a save in the middle of either arc, or past its end, keeps everything and is offered the new fight', () => {
  for (const [arc, oath] of [['mask', 'oath-13'], ['clock', 'oath-14']]) {
    const before = QUESTS.filter((q) => q.arc === arc && !/-(6b|7|8)$/.test(q.id)).map((q) => q.id);
    const cases = {
      offered: { done: before, active: {} },
      running: { done: before, active: { [`${arc}-7`]: { step: 1, n: 0, got: {} } } },
      finished: { done: [...before, `${arc}-7`, `${arc}-8`], active: {}, choices: { [`set-${oath.slice(5)}`]: Object.keys(QUEST_BY_ID[`${arc}-7`].steps.find((s) => s.key)?.opts ?? {})[0] } },
    };
    for (const [name, saga] of Object.entries(cases)) {
      const w = world(), p = hero(w, 'a', 'oath-09', save('oath-09', saga, 22)); w.run(41);
      const v = view(w, p), what = `${arc} ${name}`;
      assert.ok(saga.done.every((q) => v.done.includes(q)), what);
      for (const [q, a] of Object.entries(saga.active)) assert.equal(v.active.find((x) => x.id === q)?.step, a.step, `${what}: the step is kept`);
      assert.ok(v.available.some((q) => q.id === `${arc}-6b`), `${what}: the last fight is offered`);
      assert.deepEqual(v.choices, saga.choices ?? {}, what);
      const offer = (Array.isArray(QUEST_BY_ID[`${arc}-6b`].offer) && QUEST_BY_ID[`${arc}-6b`].offer[0][1]); assert.ok(offer);
      w.sim.handle('a', { t: 'saga', op: 'accept', id: `${arc}-6b` }); w.run(2);
      assert.ok(p.saga.active.has(`${arc}-6b`), what);
    }
  }
});

test('a new hero is asked to swear once the road has been walked a little; the question can be asked, put off and answered', () => {
  // Without the opening campaign: while that runs, the chronicler has his own business with a hero first.
  for (const o of OATHS) {
    const w = world(false), id = `vow-${o.id.slice(5)}`, p = hero(w, 'a', o.id, null);
    p.lvl = 4; w.run(41); assert.ok(!view(w, p).available.some((q) => q.id === id), 'not before the shrine');
    p.chainStep = 4; p.saga.v++; w.run(41);
    assert.ok(view(w, p).available.some((q) => q.id === id), id);
    assert.ok(!view(w, p).available.some((q) => q.id.startsWith('vow-') && q.id !== id), 'nobody is asked by a neighbour');
    w.sim.handle('a', { t: 'saga', op: 'accept', id }); w.run(2);
    say(w, p, 'chronicler'); say(w, p, 'quartermaster'); assert.equal(p.saga.active.get(id)?.step, 2, id);
    const gates = JSON.stringify([view(w, p).available, [...p.discovered], p.hotbar.map((a) => a.id)]);
    for (const k of ['what', 'leave', 'later', 'later']) {
      const h = say(w, p, 'oathkeeper', `sg:${id}:${k}`);
      assert.ok(h?.text, `${id} ${k}`); assert.equal(p.saga.active.get(id).step, 2); assert.equal(p.saga.choices[id], undefined);
    }
    assert.equal(JSON.stringify([view(w, p).available, [...p.discovered], p.hotbar.map((a) => a.id)]), gates, 'putting it off closes nothing');
    const kept = JSON.parse(JSON.stringify(w.sim.removePlayer('a'))), q = hero(w, 'a', o.id, kept); w.run(2);
    assert.equal(q.saga.active.get(id)?.step, 2, 'the question is still there after a reload');
    say(w, q, 'oathkeeper', `sg:${id}:${+o.id.slice(5) % 2 ? 'plain' : 'other'}`); assert.ok(q.saga.choices[id]);
    say(w, q, 'quartermaster'); assert.ok(q.saga.done.has(id), id);
  }
});

test('heroes from before the swearing was written count as sworn, and their record is not touched', () => {
  const w = world(), saga = { done: ['kiln-1'], active: {}, choices: {}, ending: null, tracked: null, favor: {} };
  const p = hero(w, 'a', 'oath-01', save('oath-01', saga)); w.run(41);
  assert.ok(!view(w, p).available.some((q) => q.id.startsWith('vow-')));
  assert.deepEqual(JSON.parse(JSON.stringify(w.sim.removePlayer('a'))).saga, saga);
  for (const vow of [0, 'yes', {}, [1], -1]) { const q = hero(w, 'a', 'oath-01', save('oath-01', { ...saga, vow })); w.run(3); assert.equal(q.saga.vow, false); w.sim.removePlayer('a'); }
});

test('nothing in the game waits for the swearing', () => {
  const ids = new Set(VOWS.map((q) => q.id));
  const asks = (c) => !!c && (Object.keys(c.did ?? {}).some((k) => ids.has(k)) || ids.has(c.chose) || [].concat(c.done ?? []).some((k) => ids.has(k)) || (c.any ?? []).some(asks) || asks(c.not));
  for (const q of QUESTS) { assert.ok(![].concat(q.after ?? []).some((k) => ids.has(k)), q.id); assert.ok(!asks(q.when), q.id); }
});

test('each errand between two realms is played from offer to reward, in both of them', { timeout: 240000 }, () => {
  for (const b of BETWEEN) {
    const q = b.quests[0], realms = new Set([q.realm, ...q.steps.map((s) => s.realm)]);
    assert.ok(realms.size >= 2, q.id);
    const bot = player({ name: 'E', oath: 'oath-09', cls: 'ninja' }, { saved: save('oath-09', { active: { [q.id]: { step: 0 } }, done: [].concat(q.after) }, Math.min(30, q.lvl + 2), { oath: 'oath-09', discovered: [...realms] }) }); // the errand is what is tested, not 4 km on foot past the lairs
    bot.p.invuln = true; bot.p.invulnUntil = 1e15;
    for (let i = 0; i < q.steps.length && !bot.p.saga.done.has(q.id); i++) bot.followStep(q.id);
    assert.ok(bot.p.saga.done.has(q.id), `${q.id} stands at step ${bot.p.saga.active.get(q.id)?.step}`);
  }
});
