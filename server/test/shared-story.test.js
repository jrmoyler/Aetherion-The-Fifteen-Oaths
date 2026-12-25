// The campaign in a co-op world: every company meets its own copy of each roadside encounter, so
// players at different steps never clear, spoil or block one another, and companions share credit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { hostile } from '../../shared/sim/combat.js';
import { campaign } from './playCampaign.js';

const OATH = 'oath-09';
const hero = { oath: OATH, cls: 'ninja' };
const world = (opts = {}) => createSim({ campaign: 'shared', bots: 0, campsPerRegion: 2, firstEventMs: Infinity, rifts: false, ...opts });
const at = (campaignStep, extra = {}) => ({ ...hero, lvl: 4, campaignStep, wardDecision: campaignStep > 4 ? 'relief' : undefined, ...extra });
const add = (sim, id, saved, over = {}) => { sim.addPlayer(id, { ...hero, name: `Hero ${id}`, ...over }, saved); return sim._S.players.get(id); };
const road = (sim, kind) => sim._S.storyEncounters.find((s) => s.oath === OATH && s.storyEncounter === kind);
const stand = (sim, p, spot, dx = 30) => sim._S.place(p, spot.x + dx, spot.z, 'test');
/** Tick, returning everything sent to each player. */
function run(sim, n = 6) {
  const got = {};
  for (let i = 0; i < n; i++) for (const { to, msg } of sim.tick(1 / 20)) (got[to] ??= []).push(msg);
  return got;
}
const copy = (sim, p) => sim._S.staged.find((s) => s.company === (p.party ?? p.id));
const quest = (p) => [...p.quests.values()].find((q) => q.encounter);
const party = (sim, a, b) => { sim.handle(a.id, { t: 'party', op: 'invite', target: b.id }); sim.handle(b.id, { t: 'party', op: 'accept', from: a.id }); assert.ok(a.party && a.party === b.party); };
const known = (p) => new Set([...p.known.keys()].map((e) => e.id));

for (const [oath, cls, choice] of [['oath-09', 'ninja', 'evidence'], ['oath-04', 'sorcerer', 'relief']]) {
  test(`the whole campaign plays through in a shared world: ${oath} ${cls} ${choice}`, () => campaign(oath, cls, choice, { mode: 'shared' }));
}

test('two heroes of one Oath at different steps each keep their own road', () => {
  const sim = world(), S = sim._S;
  const a = add(sim, 'a', at(2)), b = add(sim, 'b', at(8, { chainStep: 2 }));
  assert.equal(quest(a).encounter, 'ambush');
  assert.equal(quest(b).encounter, 'return-2');
  for (const p of [a, b]) stand(sim, p, road(sim, 'ambush'));
  run(sim);
  const ca = copy(sim, a), cb = copy(sim, b);
  assert.deepEqual([ca.storyEncounter, cb.storyEncounter, ca.mobs.length, cb.mobs.length], ['ambush', 'return-2', 2, 2]);
  assert.ok(ca.mobs.every((m) => known(a).has(m.id) && !known(b).has(m.id)), 'A alone sees the first ambush');
  assert.ok(cb.mobs.every((m) => known(b).has(m.id) && !known(a).has(m.id)), 'B alone sees the later pair');
  assert.ok(hostile(a, ca.mobs[0]) && !hostile(b, ca.mobs[0]) && !hostile(ca.mobs[0], b));

  // Nothing of B's fight reaches A.
  S.kill(cb.mobs[0], b);
  const got = run(sim, 2);
  const deaths = (id) => (got[id] ?? []).filter((m) => m.e?.type === 'death').length;
  assert.deepEqual([deaths('a'), deaths('b')], [0, 1]);
  assert.equal(quest(a).progress, 0);
  S.kill(cb.mobs[1], b);
  run(sim);
  assert.equal(b.chainStep, 3);
  assert.equal(copy(sim, b), undefined, 'B is done here');
  assert.ok(ca.mobs.every((m) => m.alive), 'A still has a road to clear');
  for (const m of [...ca.mobs]) S.kill(m, a);
  assert.equal(a.campaignStep, 3);

  // A third hero starting from the beginning finds everything in place.
  const c = add(sim, 'c', at(2));
  stand(sim, c, road(sim, 'ambush'));
  run(sim);
  assert.equal(copy(sim, c).mobs.filter((m) => m.alive).length, 2);
});

test('companions share credit nearby, strangers and distant companions do not', () => {
  const sim = world(), S = sim._S;
  const [a, b, far, stranger] = ['a', 'b', 'far', 's'].map((id) => add(sim, id, at(2)));
  party(sim, a, b);
  sim.handle('a', { t: 'party', op: 'invite', target: 'far' }); sim.handle('far', { t: 'party', op: 'accept', from: 'a' });
  for (const p of [a, b, stranger]) stand(sim, p, road(sim, 'ambush'));
  run(sim);
  assert.equal(S.staged.length, 2, 'one copy for the party, one for the stranger');
  const mine = copy(sim, a);
  S.kill(mine.mobs[0], a);
  assert.deepEqual([a, b, far, stranger].map((p) => quest(p).progress), [1, 1, 0, 0]);
  S.kill(mine.mobs[1], b);
  assert.deepEqual([a, b, far, stranger].map((p) => p.campaignStep), [3, 3, 2, 2]);
  run(sim);
  assert.equal(copy(sim, stranger).mobs.filter((m) => m.alive).length, 2);
  // The one who was away arrives later and the road is staged for them, companions helping.
  // (the fallen pair take up to 12 s to return if the late companion was already within earshot)
  stand(sim, far, road(sim, 'ambush'));
  for (let i = 0; i < 20 * 13; i++) { for (const p of [a, b, far, stranger]) p.hp = p.mhp; sim.tick(1 / 20); }
  const again = copy(sim, far);
  assert.equal(again.storyEncounter, 'ambush');
  for (const m of [...again.mobs]) S.kill(m, a);
  assert.equal(far.campaignStep, 3);
  assert.equal(a.campaignStep, 3, 'helping never moves the helper backwards');
});

test('a fallen defender returns only for the companion who still needs it', () => {
  const sim = world(), S = sim._S;
  const a = add(sim, 'a', at(2)), b = add(sim, 'b', at(2));
  party(sim, a, b);
  stand(sim, a, road(sim, 'ambush'));
  run(sim);
  S.kill(copy(sim, a).mobs[0], a); // b is still at the plaza
  stand(sim, b, road(sim, 'ambush'));
  sim.handle('a', { t: 'target', id: null });
  for (let i = 0; i < 20 * 16; i++) { a.hp = a.mhp; b.hp = b.mhp; sim.tick(1 / 20); }
  const site = copy(sim, b);
  assert.deepEqual(site.mobs.filter((m) => m.alive).map((m) => m.storyMember).sort(), [0, 1]);
  S.kill(site.mobs.find((m) => m.storyMember === 1), b);
  assert.deepEqual([a.campaignStep, b.campaignStep], [3, 2]);
  S.kill(site.mobs.find((m) => m.storyMember === 0), b);
  assert.equal(b.campaignStep, 3);
});

test('companions on different chapters meet the earlier one first, then the later', () => {
  const sim = world(), S = sim._S;
  const young = add(sim, 'y', at(3)), old = add(sim, 'o', at(8, { chainStep: 7 }));
  party(sim, old, young);
  for (const p of [young, old]) stand(sim, p, road(sim, 'breach'));
  run(sim);
  assert.equal(copy(sim, old).storyEncounter, 'breach', 'no guardian echo stands over a level-two fight');
  S.kill(copy(sim, old).mobs[0], old);
  assert.equal(young.campaignStep, 4, 'the companion on that chapter is credited');
  assert.equal(old.chainStep, 7);
  run(sim);
  const echo = copy(sim, old);
  assert.equal(echo.storyEncounter, 'return-7');
  assert.ok(known(young).has(echo.mobs[0].id), 'the younger companion can help');
  S.kill(echo.mobs[0], young);
  assert.equal(old.chainStep, 8);
});

test('forming or leaving a party carries the current fight along', () => {
  const sim = world(), S = sim._S;
  const a = add(sim, 'a', at(3)), b = add(sim, 'b', at(5));
  stand(sim, a, road(sim, 'breach')); stand(sim, b, road(sim, 'breach'));
  run(sim);
  const boss = copy(sim, a).mobs[0];
  boss.hp *= .5;
  party(sim, a, b);
  run(sim);
  assert.equal(copy(sim, a).mobs[0], boss);
  assert.ok(known(b).has(boss.id));
  sim.handle('b', { t: 'party', op: 'leave' });
  run(sim);
  assert.equal(copy(sim, a).mobs[0], boss);
  assert.ok(!known(b).has(boss.id));
  assert.ok(S.mobs.includes(boss));
});

test('an old online save keeps its chain; a new hero starts the story', () => {
  const sim = world();
  const veteran = add(sim, 'v', { ...hero, lvl: 9, chainStep: 4, quests: [{ id: `chain-${OATH}-4`, step: 4, kind: 'kill', targets: ['x'], goal: 1, progress: 0 }] });
  assert.equal(veteran.campaignStep, null);
  assert.deepEqual([...veteran.quests.keys()], [`chain-${OATH}-4`]);
  assert.equal(add(sim, 'n', null).campaignStep, 1);
});

test('a company is remembered across a drop and a sleeping world, and forgotten when someone leaves', () => {
  let sim = world({ bonds: [] });
  const a = add(sim, 'a', null), b = add(sim, 'b', null);
  party(sim, a, b);
  const saved = [sim.removePlayer('b'), sim.removePlayer('a')];
  const bonds = JSON.parse(JSON.stringify(sim.bonds()));
  assert.deepEqual(bonds, [{ leader: a.token, members: [a.token, b.token] }]);
  sim = world({ bonds });
  const back = saved.map((s, i) => add(sim, `r${i}`, s, { token: s.token }));
  assert.ok(back[0].party && back[0].party === back[1].party);
  assert.equal(sim._S.social.parties.get(back[0].party).leader, 'r1', 'the leader leads again');
  sim.handle('r0', { t: 'party', op: 'leave' });
  assert.deepEqual(sim.bonds(), []);
  assert.equal(world({ bonds: [{ members: 'x' }, null, { members: [1, 2] }] }).bonds().length <= 1, true);
});
