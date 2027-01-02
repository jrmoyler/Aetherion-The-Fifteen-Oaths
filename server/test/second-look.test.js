// What the second round of reviews found in the rules, kept fixed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { CLASSES } from '../../shared/oaths.js';
import { spare, makeRoom, BAG_SIZE } from '../../shared/sim/bag.js';
import { ARENA } from '../../shared/sim/mobs.js';
import { easeRift, openRift, riftTier } from '../../shared/sim/rifts.js';
import { ultimateReach, ULTIMATES } from '../../shared/ultimates.js';

const world = (o) => { const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, ...o }), S = sim._S; sim.addPlayer('h', { name: 'H', oath: 'oath-09', cls: 'ninja' }); return { sim, S, p: S.players.get('h') }; };

/** Average speed for a client that claims `k` times walking speed, as a share of walking speed. */
function pace(k, obeys, seconds = 30) {
  const { sim, S, p } = world(), v = CLASSES.ninja.moveSpeed, dt = 0.05;
  let x = p.x, z = p.z, went = 0;
  for (let t = 0; t < seconds - 1e-6; t += dt) {
    x += v * (typeof k === 'function' ? k(t) : k) * dt * (Math.floor(t / 5) % 2 ? -1 : 1);
    const a = p.x, b = p.z;
    sim.handle('h', { t: 'move', x, y: S.groundY(x, z), z, ry: 0, anim: 'run' });
    went += Math.hypot(p.x - a, p.z - b);
    for (const o of sim.tick(dt)) if (obeys && o.msg?.e?.type === 'teleport' && o.msg.e.id === 'h') { x = p.x; z = p.z; }
  }
  return went / seconds / v;
}
test('running faster than a sprint gets a client there later, whether or not it accepts being put back', () => {
  assert.ok(Math.abs(pace(1.6, true, 4) - 1.6) < .02, 'a short burst with jitter is untouched');
  const sprint = pace(t => t < 32 ? 1.45 : 1.28, true, 80);
  assert.ok(Math.abs(sprint - 1.348) < .005, `honest road pace: ${sprint}`);
  for (const k of [1.45, 1.6, 1.7, 2, 2.3, 3]) for (const obeys of [true, false]) assert.ok(pace(k, obeys, 80) < sprint, `${k}x ${obeys ? 'obeying' : 'ignoring'}: ${pace(k, obeys, 80)}`);
});

const gear = (n, rarity, lvl, power) => ({ id: `g${n}`, kind: 'gear', slot: 'weapon', rarity, lvl, name: 'Blade', value: 5, qty: 1, stats: { power } });
test('a pack clogged with outgrown rares and epics opens up, and what is still worth having stays', () => {
  const { S, p } = world();
  p.lvl = 20; p.equipment.weapon = gear('w', 'epic', 20, 60);
  assert.equal(spare(p, gear(1, 'rare', 17, 40)), 2);
  assert.equal(spare(p, gear(2, 'rare', 18, 40)), 0, 'a recent rare is kept');
  assert.equal(spare(p, gear(3, 'epic', 14, 40)), 3);
  assert.equal(spare(p, gear(4, 'epic', 15, 40)), 0, 'a recent epic is kept');
  assert.equal(spare(p, gear(5, 'epic', 10, 61)), 0, 'better than what is worn');
  assert.equal(spare(p, gear(6, 'legendary', 1, 1)), 0, 'a legendary is never broken down');
  const best = gear('best', 'epic', 10, 99);
  p.inventory = [best, ...Array.from({ length: BAG_SIZE - 1 }, (_, i) => gear(i, i % 2 ? 'rare' : 'epic', 8, 20))];
  assert.ok(makeRoom(S, p) > 0);
  assert.ok(p.inventory.length < BAG_SIZE && p.inventory.includes(best));
});

test('a story boss driven off with its hero warns, keeps its wounds, and gives up only when truly left', () => {
  const { sim, S, p } = world();
  const m = S.mobs.find((x) => x.script && x.lair); assert.ok(m);
  m.echo = true; p.hp = p.mhp = 1e9;
  const stand = (x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); };
  const step = (dx, gap) => {
    const said = [];
    for (let i = 0; i < 20; i++) {
      stand(m.home.x + dx, m.home.z);
      if (gap) { m.x = p.x - gap; m.z = p.z; S.grid.move(m); }
      for (const o of sim.tick(0.05)) if (o.msg?.e?.type === 'system') said.push(o.msg.e.text);
    }
    return said;
  };
  stand(m.home.x + 10, m.home.z);
  m.threat.set(p.id, 1e6); m.state = 'chase'; m.tgt = p.id;
  step(10, 12); m.hp = m.mhp * 0.2;
  let said = step(ARENA + 40, 12); // past the old limit, with the boss still at arm's length
  assert.equal(m.state, 'chase'); assert.ok(m.hp < m.mhp * 0.5, 'the wounds stay');
  assert.deepEqual(said.filter((t) => /will not follow/.test(t)), [], 'no nagging while the two are still fighting');
  said = step(ARENA + 40, 37);
  assert.equal(m.state, 'chase');
  assert.ok(said.some((t) => /will not follow/.test(t)), 'and the hero is warned first');
  step(ARENA + 40, 48); // a step too far: time to hear the warning and come back
  assert.equal(m.state, 'chase'); step(ARENA + 40, 30); assert.ok(m.hp < m.mhp * 0.5, 'coming back keeps the wounds');
  for (let i = 0; i < 3; i++) step(ARENA + 40, 48);
  assert.equal(m.state, 'chase', 'the wait starts again each time'); step(ARENA + 40, 48); step(ARENA + 40, 48);
  assert.notEqual(m.state, 'chase', 'but it does not wait for ever');
  for (let i = 0; i < 400 && m.state === 'return'; i++) sim.tick(0.05);
  m.threat.set(p.id, 1e6); m.state = 'chase'; m.tgt = p.id; step(10, 12);
  step(ARENA * 5, 0);
  assert.notEqual(m.state, 'chase', 'a hero who runs away has left the fight');
});

test('the vow answers blows, so it waits for somebody near enough to swing', () => {
  const vow = Object.values(ULTIMATES).find((d) => d.mech === 'vow');
  assert.ok(ultimateReach(vow) <= 9);
});

test('losing rifts makes the next ones gentler, and sealing them brings the strength back', () => {
  const { sim, S, p } = world(); p.lvl = 15;
  const open = () => openRift(S, { x: p.x + 60, z: p.z }, p);
  const full = open(); assert.equal(full.tier, riftTier(15)); assert.equal(full.soft, 1);
  easeRift(p, false); easeRift(p, false);
  const soft = open();
  assert.equal(soft.tier, full.tier - 2); assert.equal(soft.level, 13); assert.ok(soft.soft < 0.9);
  const kept = sim.removePlayer('h'); sim.addPlayer('h', { name: 'H', oath: 'oath-09', cls: 'ninja' }, kept);
  const q = S.players.get('h'); assert.equal(q.riftEase, 2, 'a reload does not forget');
  for (let i = 0; i < 4; i++) easeRift(q, true);
  assert.equal(openRift(S, { x: q.x + 60, z: q.z }, q).tier, riftTier(q.lvl));
  for (let i = 0; i < 40; i++) easeRift(q, false);
  assert.ok(q.riftEase <= 5);
});

test('a fall names its cause, and one at the last fight of the story wakes beside the road to it', () => {
  const { sim, S, p } = world({ campaign: true });
  const by = (src, what) => { p.alive = true; p.hp = 1; S.kill(p, src, what); return sim.tick(0.05).find((o) => o.msg?.e?.type === 'death' && o.msg.e.id === 'h').msg.e.by; };
  assert.equal(by(null, 'the molten ground'), 'the molten ground');
  assert.equal(by(S.mobs[0], ''), S.mobs[0].name);
  const road = S.storyEncounters.find((s) => s.oath === 'oath-09' && s.approach?.origin);
  p.fellAt = { x: road.x, z: road.z, approach: road.approach };
  p.alive = false; S.respawn(p);
  const d = Math.hypot(p.x - road.x, p.z - road.z);
  assert.ok(d > 20 && d < 70, `woke ${d} m away`);
  p.alive = false; S.respawn(p);
  assert.ok(Math.hypot(p.x - road.x, p.z - road.z) !== d, 'only that once');
});

test('the death event says where a fall at the last fight will wake, and that is where the hero wakes', () => {
  const { sim, S, p } = world({ campaign: true });
  const road = S.storyEncounters.find((s) => s.oath === 'oath-09' && s.approach?.origin);
  S.storyEncounters.push({ ...road, storyEncounter: 'return-7', mobs: [] });
  p.quests.set('last', { id: 'last', encounter: 'return-7', kind: 'kill' });
  p.x = road.x + 5; p.z = road.z; p.storyFightUntil = S.t + 2000;
  S.kill(p, null);
  const e = sim.tick(0.05).find((o) => o.msg?.e?.type === 'death' && o.msg.e.id === 'h').msg.e;
  assert.ok(Array.isArray(e.wake)); assert.equal(p.finaleFalls, 1);
  S.respawn(p);
  assert.ok(Math.hypot(p.x - e.wake[0], p.z - e.wake[1]) < 8, 'the screen told the truth');
});
